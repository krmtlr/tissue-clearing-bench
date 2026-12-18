const CB = require('../src/engine_en.js'); require('../src/mix.js');
const stocks = {}; CB.stockLookup = id => stocks[id];
const mk = (tid, goal = 'none', fp = 'gfp') => { const t = CB.TISSUE[tid]; return { tissue: t, goal, opts: { perfused: t.perf, goal, fpType: fp } }; };
const run = (ctx, steps) => { const S = CB.newState(ctx.tissue, ctx.opts); const ev = steps.map(s => CB.applyStep(S, Object.assign({ agit: true, hood: true, taped: true, reps: 1 }, s))); return { S, ev: ev.flat(), r: CB.evaluate(S, steps.map(s => Object.assign({ agit: true, hood: true, reps: 1 }, s)), ctx) }; };
const ref = (pid, ctx) => run(ctx, CB.referenceSteps(pid, ctx));
const msgs = x => x.ev.map(e => e.text).join(' | ');
const out = (name, ok, detail) => console.log((ok ? 'PASS ' : 'FAIL ') + name.padEnd(58), detail || '');
// 1 methanol quenches GFP; FDISCO keeps it better than 3DISCO
let a = ref('idiscoplus', mk('mouse_brain', 'fp')), b = ref('fdisco', mk('mouse_brain', 'fp')), c = ref('3disco', mk('mouse_brain', 'fp'));
out('iDISCO+ (methanol) loses GFP', a.S.fp < 0.3, 'fp ' + a.S.fp.toFixed(2));
out('FDISCO keeps more GFP than 3DISCO', b.S.fp > c.S.fp, `FDISCO ${b.S.fp.toFixed(2)} vs 3DISCO ${c.S.fp.toFixed(2)}`);
// 2 size: CUBIC swells, uDISCO shrinks, SDS-hydrogel expands
const u = ref('udisco', mk('mouse_brain')), cu = ref('cubic', mk('mouse_brain')), cl = ref('clarity', mk('mouse_brain'));
out('uDISCO shrinks (< 0.8)', u.S.size < 0.8, 'size ' + u.S.size.toFixed(2));
out('CUBIC does not shrink (≥ 1)', cu.S.size >= 1, 'size ' + cu.S.size.toFixed(2));
out('CLARITY expands (> 1.05)', cl.S.size > 1.05, 'size ' + cl.S.size.toFixed(2));
// 3 melting / boiling
const ctx = mk('brain_slice');
let x = run(ctx, [{ rid: 'pfa4', t: 24, temp: '4' }, { rid: 'eci', t: 12, temp: '4' }]);
out('ECi at 4 °C solidifies', /solidifies/.test(msgs(x)), msgs(x).match(/ECi solidifies[^|]*/)?.[0]);
x = run(ctx, [{ rid: 'pfa4', t: 24, temp: '4' }, { rid: 'meoh', conc: 100, t: 1, temp: 'RT' }, { rid: 'dcm', t: 1, temp: '37' }]);
out('DCM at 37 °C is a boiling hazard', x.S.safety.some(s => /boils/.test(s.text)), (x.S.safety.find(s => /boils/.test(s.text)) || {}).text);
x = run(ctx, [{ rid: 'pfa4', t: 24, temp: '4' }, { rid: 'meoh', conc: 100, t: 1, temp: '70' }]);
out('Methanol at 60–80 °C is a boiling hazard', x.S.safety.some(s => /boils/.test(s.text)));
x = run(ctx, [{ rid: 'pfa4', t: 24, temp: '4' }, { rid: 'meoh', conc: 40, t: 1, temp: '50' }]);
out('40% methanol at 50 °C is not flagged as boiling', !x.S.safety.some(s => /boils/.test(s.text)));
stocks.d = { id: 'd', name: 'Neat DMSO', base: 'dmso', rows: [] };
const dm = CB.resolveStock(stocks.d);
x = run(ctx, [{ rid: 'pfa4', t: 24, temp: '4' }, { rid: dm.rid, t: 2, temp: '4' }]);
out('Neat DMSO at 4 °C freezes (m.p. 18.5 °C)', /solidifies/.test(msgs(x)), 'mp ' + CB.R[dm.rid].mp);
x = run(ctx, [{ rid: 'pfa4', t: 24, temp: '4' }, { rid: dm.rid, t: 2, temp: 'RT' }]);
out('Neat DMSO at RT stays liquid', !/solidifies/.test(msgs(x)));
// 4 phase mismatch: water-wet tissue straight into DBE
x = run(ctx, [{ rid: 'pfa4', t: 24, temp: '4' }, { rid: 'dbe', t: 12, temp: 'RT' }]);
out('Aqueous tissue into DBE stays opaque', x.r.T < 0.5, 'T ' + x.r.T.toFixed(2));
// 5 SDS without hydrogel loses proteins
x = run(ctx, [{ rid: 'pfa4', t: 24, temp: '4' }, { rid: 'sds', conc: 8, t: 72, temp: '37' }]);
out('SDS without hydrogel: protein loss warning', /proteins are washed out/.test(msgs(x)));
// 6 FOCMS on a thin slice: fast, GFP kept, small size change
const f = ref('focms', mk('thin_slice', 'fp'));
out('FOCMS clears a 300 µm slice and keeps GFP', f.r.T > 0.85 && f.S.fp > 0.9, `T ${f.r.T.toFixed(2)} fp ${f.S.fp.toFixed(2)} size ${f.S.size.toFixed(2)} total ${CB.fmtTotal(f.r.totalH)}`);
x = run(mk('thin_slice', 'none'), [{ rid: 'pfa4', t: 24, temp: '4' }, { rid: 'focms', t: 5 / 60, temp: 'RT' }]);
out('FOCMS 5 min gives transparency ≥ 0.8', x.r.T >= 0.8, 'T ' + x.r.T.toFixed(2));
// 7 recognition and mixture physics
const id = st => CB.identify(st);
let k = id({ name: 'x', base: 'dmso', rows: [{ chem: 'urea', amt: 30, unit: 'w' }] });
out('30% urea in DMSO = FOCMS', k.status === 'match' && k.rid === 'focms', `n ${k.props.ri.toFixed(3)}`);
k = id({ name: 'x', base: 'pbs', rows: [{ chem: 'urea', amt: 30, unit: 'w' }] });
out('30% urea in PBS is not FOCMS', k.rid !== 'focms', `${k.status} n ${k.props.ri.toFixed(3)}`);
k = id({ name: 'x', base: 'dmso', rows: [{ chem: 'urea', amt: 30, unit: 'w' }, { chem: 'dh2o', amt: 20, unit: 'v' }] });
out('FOCMS with 20% water is a deviation', k.status !== 'match', k.nearText);
k = id({ name: 'x', base: 'dcm', rows: [{ chem: 'azide', amt: 0.05, unit: 'w' }] });
out('Azide + DCM flagged', k.issues.some(i => /diazidomethane/.test(i)));
k = id({ name: 'x', base: 'dh2o', rows: [{ chem: 'boric', amt: 10, unit: 'w' }] });
out('10% boric acid exceeds solubility', k.issues.some(i => /solubility/.test(i)));
k = id({ name: 'x', base: 'dh2o', rows: [{ chem: 'fructose', amt: 100, unit: 'w' }, { chem: 'urea', amt: 48, unit: 'w' }] });
out('100% fructose + 8 M urea cannot dissolve', k.issues.some(i => /too much solid/.test(i)));
k = id({ name: 'x', base: 'pb', rows: [{ chem: 'histodenz', amt: 80, unit: 'w' }] });
out('80% Nycodenz n ≈ 1.463 (manufacturer formula)', Math.abs(k.props.ri - 1.4646) < 0.004 && k.rid === 'rims', `n ${k.props.ri.toFixed(4)} ρ ${k.props.rho.toFixed(3)} → ${k.label || k.status}`);
k = id({ name: 'x', base: 'dh2o', rows: [{ chem: 'sucrose', amt: 30, unit: 'w' }] });
out('30% (w/v) sucrose n ≈ 1.3758 (CRC 97: 300 g/L)', Math.abs(k.props.ri - 1.3758) < 0.004, `n ${k.props.ri.toFixed(4)} ρ ${k.props.rho.toFixed(3)}`);
k = id({ name: 'x', base: 'dh2o', rows: [{ chem: 'urea', amt: 48, unit: 'w' }] });
out('8 M urea n ≈ 1.399', Math.abs(k.props.ri - 1.3995) < 0.004, `n ${k.props.ri.toFixed(4)}`);
k = id({ name: 'x', base: 'dh2o', rows: [{ chem: 'sorbitol', amt: 80, unit: 'w' }] });
out('sRIMS (80% sorbitol) n ≈ 1.43', Math.abs(k.props.ri - 1.43) < 0.01, `n ${k.props.ri.toFixed(4)}`);
k = id({ name: 'x', base: 'omnipaque', rows: [{ chem: 'saponin', amt: 2, unit: 'w' }] });
out('Omnipaque 350 + 2% saponin = SeeDB2G, n 1.46', k.label === 'SeeDB2G' && Math.abs(k.props.ri - 1.46) < 0.006, `${k.label} n ${k.props.ri.toFixed(3)}`);
k = id(CB.recipeStock('cubicR'));
out('CUBIC-R+ by weight: n 1.522, ρ ≈ 1.18', Math.abs(k.props.ri - 1.522) < 0.004, `n ${k.props.ri.toFixed(3)} ρ ${k.props.rho.toFixed(2)} visc ${k.props.visc.toFixed(1)}`);
k = id(CB.recipeStock('cubic2'));
out('CUBIC-2 by weight: n 1.48–1.49', k.props.ri > 1.478 && k.props.ri < 1.496, `n ${k.props.ri.toFixed(3)}`);
k = id({ name: 'x', base: 'pbs', rows: [{ chem: 'glycerol', amt: 80, unit: 'v' }] });
out('80% (v/v) glycerol: n ≈ 1.448 and η > 75 mPa·s (CRC 97: 83.5% w/w, n 1.448, η 93)', Math.abs(k.props.ri - 1.448) < 0.004 && k.props.eta > 75, `n ${k.props.ri.toFixed(3)} eta ${k.props.eta.toFixed(0)} mPa·s visc ${k.props.visc.toFixed(1)}`);
k = id({ name: 'x', base: 'balc', rows: [{ chem: 'bbenz', amt: 66.7, unit: 'v' }] });
out('BABB 1:2 n ≈ 1.559', Math.abs(k.props.ri - 1.559) < 0.003 && k.rid === 'babb', `n ${k.props.ri.toFixed(3)}`);
