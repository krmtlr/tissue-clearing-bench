// v13: rat variants of organ samples + antibody panel additions
const CB = require('../src/engine_en.js');
let pass = 0, fail = 0; const out = (n, ok, d = '') => { ok ? pass++ : fail++; if (!ok || process.argv[2] === 'v') console.log((ok ? 'PASS ' : 'FAIL ') + n.padEnd(62) + d); };
function run(tis, goal, pid, mod) {
  const ctx = { tissue: tis, goal, opts: { perfused: tis.perf, goal, fpType: 'gfp' } };
  let steps = CB.referenceSteps(pid, ctx); if (mod) steps = mod(steps);
  const S = CB.newState(tis, ctx.opts); steps.forEach(s => CB.applyStep(S, s));
  return { r: CB.evaluate(S, steps, ctx), S, steps };
}
const goals = ['none', 'ab', 'fp'];
let n = 0, crash = 0, unexpected = [];
for (const id of CB.SPECIES_TIS) {
  const m = CB.TISSUE[id], rt = CB.TISSUE[id + '.sican'];
  for (const p of CB.SIM) for (const g of goals) {
    if (g === 'fp' && !p.fp) continue;
    let a, b;
    try { a = run(m, g, p.id); b = run(rt, g, p.id); n++; } catch (e) { crash++; console.log('CRASH', p.id, id, g, e.message); continue; }
    const su = CB.suitFor(p, rt)[0];
    if (['brain_slice', 'thin_slice'].includes(id) && a.r.verdict !== b.r.verdict && !(g === 'ab' && b.r.verdict)) unexpected.push(`${p.id}/${id}/${g}: mouse ${a.r.verdict} rat ${b.r.verdict}`);
    if (su === 'uygunsuz' && b.r.verdict === 'basarili') unexpected.push(`${p.id}/${id}.sican/${g}: unsuitable but successful`);
    if ((su === 'ideal' || su === 'uygun') && b.r.verdict === 'basarisiz' && a.r.verdict !== 'basarisiz') unexpected.push(`${p.id}/${id}.sican/${g}: ${su} but failed (${b.r.fatal[0]})`);
  }
}
out(`rat variants run without errors (${n} runs)`, crash === 0, `crashes ${crash}`);
out('rat slices behave like mouse slices; suitable rat organs succeed', unexpected.length === 0, unexpected.slice(0, 6).join(' | '));
// times scale with size
const k = run(CB.TISSUE.kidney, 'none', 'cubic'), kr = run(CB.TISSUE['kidney.sican'], 'none', 'cubic');
out('rat kidney: CUBIC reference chain is longer than for mouse', kr.r.totalH > k.r.totalH * 1.5, `${CB.fmtTotal(k.r.totalH)} vs ${CB.fmtTotal(kr.r.totalH)}`);
const sl = run(CB.TISSUE.brain_slice, 'none', 'idiscoplus'), slr = run(CB.TISSUE['brain_slice.sican'], 'none', 'idiscoplus');
out('rat brain slice: same times as mouse slice', Math.abs(sl.r.totalH - slr.r.totalH) < 0.01, `${CB.fmtTotal(sl.r.totalH)} vs ${CB.fmtTotal(slr.r.totalH)}`);
// mouse timing applied to a rat organ: too short
const short = run(CB.TISSUE['heart.sican'], 'none', 'cubic', () => CB.referenceSteps('cubic', { tissue: CB.TISSUE.heart, goal: 'none', opts: { perfused: true, goal: 'none' } }));
out('mouse heart times on a rat heart: transparency drops', short.r.T < kr.r.T || short.r.T < 0.9, 'T ' + short.r.T.toFixed(2));
// albino rat eye: no melanin, no bleaching needed
const e = run(CB.TISSUE['eye.sican'], 'none', 'cubic');
out('albino rat eye clears with CUBIC (no melanin)', e.r.T > 0.75 && e.S.zones.c.mel >= 0, `T ${e.r.T.toFixed(2)} suit ${CB.suitFor(CB.PROTO.cubic, CB.TISSUE['eye.sican'])[0]}`);
const em = run(CB.TISSUE.eye, 'none', 'cubic');
out('pigmented mouse eye stays darker with CUBIC', em.r.T < e.r.T, `mouse ${em.r.T.toFixed(2)} rat ${e.r.T.toFixed(2)}`);
// suitability rule
out('rat cerebellum uses rat-brain validation where it exists', ['uygun', 'sinirli'].includes(CB.suitFor(CB.PROTO.idiscoplus, CB.TISSUE['cerebellum.sican'])[0]));
out('unsuitable mouse rating stays unsuitable for rat', CB.suitFor(CB.PROTO.scale, CB.TISSUE['kidney.sican'])[0] === 'uygunsuz');
// clone / restore keeps the rat sample
const S0 = CB.newState(CB.TISSUE['heart.sican'], { perfused: true, goal: 'none' });
out('snapshot restores the rat variant', CB.restore(CB.clone(S0)).tissue.key === 'heart.sican');
// reference panel on rat tissue has no rat primary
const ep = run(CB.TISSUE['eye.sican'], 'ab', 'idiscoplus');
out('reference antibody panel on rat eye avoids a rat primary', !ep.steps.some(s => (s.entries || []).some(e => e.host === 'sican')), JSON.stringify(ep.steps.find(s => s.rid === 'primary').entries));
// panel: hosts and cross-reactivity
const base = CB.referenceSteps('idiscoplus', { tissue: CB.TISSUE.mouse_brain, goal: 'ab', opts: { perfused: true, goal: 'ab' } });
function panel(prim, sec, tis = CB.TISSUE.mouse_brain) {
  const steps = base.map(s => s.rid === 'primary' ? Object.assign({}, s, { entries: prim }) : s.rid === 'secondary' ? Object.assign({}, s, { entries: sec }) : s);
  const ctx = { tissue: tis, goal: 'ab', opts: { perfused: true, goal: 'ab' } };
  const S = CB.newState(tis, ctx.opts); steps.forEach(s => CB.applyStep(S, s)); return CB.evaluate(S, steps, ctx);
}
let r = panel([{ target: 'th', host: 'koyun' }], [{ anti: 'koyun', raised: 'esek', fluor: 'af647' }]);
out('sheep ChAT + donkey anti-sheep: no host error', !r.fatal.some(x => /sheep/i.test(x)), r.fatal.join(' | ').slice(0, 160));
r = panel([{ target: 'th', host: 'koyun' }], [{ anti: 'keci', raised: 'esek', fluor: 'af647' }]);
out('sheep primary + anti-goat secondary: cross-reaction warning', r.warn.some(x => /cross-reaction/.test(x)) && !r.fatal.some(x => /no anti-sheep/.test(x)), r.warn.filter(x => /cross/.test(x)).join(' | ').slice(0, 160));
r = panel([{ target: 'th', host: 'koyun' }, { target: 'cgrp', host: 'keci' }], [{ anti: 'koyun', raised: 'esek', fluor: 'af647' }, { anti: 'keci', raised: 'esek', fluor: 'af555' }]);
out('goat + sheep primaries together: signals cannot be separated', r.fatal.some(x => /goat and sheep/.test(x)), r.fatal.join(' | ').slice(0, 160));
r = panel([{ target: 'th', host: 'koyun' }, { target: 'gfap', host: 'tavsan' }], [{ anti: 'koyun', raised: 'esek', fluor: 'af647' }, { anti: 'tavsan', raised: 'keci', fluor: 'af555' }]);
out('secondary raised in goat with an anti-sheep secondary: cross-reaction', r.fatal.some(x => /raised in goat/.test(x)), r.fatal.join(' | ').slice(0, 160));
r = panel([{ target: 'lyve1', host: 'sican' }], [{ anti: 'sican', raised: 'esek', fluor: 'af647' }], CB.TISSUE['kidney.sican']);
out('rat LYVE-1 primary on rat kidney: host restriction', r.fatal.some(x => /Host restriction/.test(x)));
r = panel([{ target: 'lyve1', host: 'sican' }], [{ anti: 'sican', raised: 'esek', fluor: 'af647' }], CB.TISSUE.kidney);
out('rat LYVE-1 primary on mouse kidney: allowed (info)', !r.fatal.some(x => /Host restriction/.test(x)));
r = panel([{ target: 'oxt', host: 'tavsan' }], [{ anti: 'tavsan', raised: 'esek', fluor: 'af647' }], CB.TISSUE.cerebellum);
out('oxytocin in the cerebellum: not an expected target', r.warn.some(x => /not an expected target/.test(x)));
// nanobodies
const vctx = { tissue: CB.TISSUE.mouse_brain, goal: 'fp', opts: { perfused: true, goal: 'fp', fpType: 'gfp' } };
function nbrun(nb) {
  const steps = CB.referenceSteps('vdisco', vctx).map(s => s.rid === 'nanobody' ? Object.assign({}, s, { entries: [{ fp: CB.NB[nb].fp, nb }] }) : s);
  const S = CB.newState(vctx.tissue, vctx.opts); steps.forEach(s => CB.applyStep(S, s)); return CB.evaluate(S, steps, vctx);
}
const n1 = nbrun('gba647n'), n2 = nbrun('gba488'), n3 = nbrun('rba594');
out('GFP-Booster Atto 647N: good result', n1.verdict === 'basarili', n1.verdict + ' sig ' + n1.signal.toFixed(2));
out('GFP-Booster Atto 488: weak-signal warning', n2.warn.some(x => /very weak/i.test(x)), n2.verdict);
out('RFP booster on a GFP mouse: no target', n3.fatal.some(x => /No fluorescent protein/.test(x)));
console.log(`${pass} PASS, ${fail} FAIL`);
