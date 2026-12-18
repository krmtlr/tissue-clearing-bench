const CB = require('../src/engine_en.js');
const NEW = process.argv[2] === 'new';
const ids = CB.SIM.map(p => p.id); const iNew = ids.indexOf('audisco');
let bad = 0, n = 0; const rows = [];
for (const p of CB.SIM) {
  if (NEW && ids.indexOf(p.id) < iNew) continue;
  for (const t of CB.TISSUES) {
    const su = p.suit[t.id][0]; if (su === 'uygunsuz') continue;
    for (const goal of ['none', 'ab', 'fp']) {
      const ctx = { tissue: t, goal, opts: { perfused: t.perf, goal, fpType: 'gfp' } };
      let steps; try { steps = CB.referenceSteps(p.id, ctx); } catch (e) { console.log('ERR', p.id, t.id, goal, e.message); continue; }
      const S = CB.newState(t, ctx.opts); steps.forEach(s => CB.applyStep(S, s));
      const r = CB.evaluate(S, steps, ctx); n++;
      if (r.proto.id !== p.id) { bad++; console.log('ALIGN', p.id, t.id, goal, '->', r.proto.id); }
      rows.push([p.id, t.id, goal, su, r.verdict, r.T.toFixed(2), r.signal.toFixed(2), (r.m ? r.m.integ : 0).toFixed(2)]);
    }
  }
}
console.log('runs', n, 'misaligned', bad);
if (process.argv[3] === 'v') rows.forEach(r => console.log(r.join(' ')));
