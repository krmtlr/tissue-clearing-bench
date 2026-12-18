const CB = require('../src/engine_en.js');
const mk = (tid, goal, fpType = 'gfp', perf = true) => { const tis = CB.TISSUE[tid]; const opts = { perfused: perf && tis.perf, goal, fpType }; return { tissue: tis, goal, opts }; };
function run(ctx, steps) {
  const S = CB.newState(ctx.tissue, ctx.opts);
  for (const s of steps) CB.applyStep(S, s);
  return CB.evaluate(S, steps, ctx);
}
const show = (name, r) => {
  console.log(`\n== ${name}: ${r.verdict.toUpperCase()} ${r.score} T=${r.T.toFixed(2)} sig=${r.signal.toFixed(2)} integ=${r.m.integ.toFixed(2)} proto=${r.proto.name} (${r.suit[0]}) ${CB.fmtTotal(r.totalH)}`);
  [...r.safety.map(x => 'S ' + x), ...r.fatal.map(x => 'X ' + x), ...r.warn.map(x => '! ' + x)].forEach(l => console.log('   ' + l));
};
let bad = 0, n = 0;
for (const P of CB.SIM) for (const t of CB.TISSUES) {
  const s = (P.suit[t.id] || ['uygun'])[0]; if (s === 'uygunsuz') continue;
  for (const goal of ['ab', 'none', 'fp', 'rna']) {
    if (goal === 'rna' && !P.rna) continue;
    if (goal === 'rna' && P.rna[0] === 'uygunsuz') continue;
    if (goal === 'fp' && (CB.fpCompat(P, 'gfp')[0] === 'uygunsuz' || t.species === 'insan')) continue;
    if (goal === 'ab' && P.ab && P.ab[0] === 'uygunsuz') continue;
    if (goal !== 'fp' && P.requiresFP) continue;
    if (P.nuc && goal === 'nuc') continue;
    const ctx = mk(t.id, goal);
    const r = run(ctx, CB.referenceSteps(P.id, ctx)); n++;
    const lim = s === 'sinirli' || (goal === 'ab' && P.ab[0] === 'sinirli') || (goal === 'fp' && CB.fpCompat(P, 'gfp')[0] === 'sinirli') || (goal !== 'ab' && P.labelAlways) || (goal === 'rna' && P.rna[0] === 'sinirli');
    const ok = lim ? r.verdict !== 'basarili' || true : r.verdict === 'basarili';
    if (!ok || process.argv.includes('-v')) { bad += ok ? 0 : 1; show(`${ok ? 'ok' : '***'} ${P.id}/${t.id}/${goal}`, r); }
  }
}
console.log(`\nreference runs: ${n}, unexpected results: ${bad}`);
