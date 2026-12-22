const CB = require('../src/engine_en.js');
let pass = 0, fail = 0;
const ok = (name, v) => { v ? pass++ : fail++; console.log(`${v ? 'PASS' : 'FAIL'} ${name}`); };
const ctxOf = (tid, goal) => { const t = CB.TISSUE[tid]; return { tissue: t, goal, opts: { perfused: t.perf, goal, fpType: 'gfp' } }; };
const run = (ctx, steps) => { const S = CB.newState(ctx.tissue, ctx.opts); steps.forEach(s => CB.applyStep(S, s)); return CB.evaluate(S, steps, ctx); };
const c = ctxOf('brain_slice', 'none');
// every reagent that gives off harmful vapors needs a fume hood
for (const id of ['pfa4', 'fa1', 'seestarfix', 'hydrogel', 'hydrogelSS', 'switchOff', 'switchOn', 'formamide', 'formpeg', 'rtf', 'thf', 'thf9', 'dcm', 'dbe', 'babb']) ok(`${id} needs a fume hood`, CB.R[id].hood === true);
for (const id of ['rtf', 'cleart', 'clarity']) ok(`${id} without a fume hood fails`, run(c, CB.referenceSteps(id, c).map(s => ({ ...s, hood: false }))).verdict === 'basarisiz');
// diluted THF must not be heated to its boiling point
ok('50% THF at 60-80 °C is a safety violation', run(c, CB.referenceSteps('ezclear', c).map(s => s.rid === 'thf' ? { ...s, temp: '70' } : s)).safety.length > 0);
// flowchart recommendations agree with the suitability ratings
const RK = CB.SUIT_RANK; let unsuitable = 0, order = 0, noBetter = 0;
for (const t of CB.TISSUES) for (const g of ['ab', 'none', 'fp', 'rna', 'nuc']) {
  const f = CB.flowchart(ctxOf(t.id, g)); const r = f.rec.map(id => RK[CB.suitFor(CB.PROTO[id], t)[0]]);
  if (r.includes(3)) unsuitable++;
  if (r.some((x, i) => i && x < r[i - 1])) order++;
  if (f.alt.some(id => RK[CB.suitFor(CB.PROTO[id], t)[0]] > 1 || f.rec.includes(id))) noBetter++;
}
ok('no unsuitable method is recommended', unsuitable === 0);
ok('best-rated methods come first', order === 0);
ok('alternatives are ideal or suitable and not repeated', noBetter === 0);
console.log(`${pass} PASS, ${fail} FAIL`); process.exitCode = fail ? 1 : 0;
