const CB = require('../src/engine_en.js'); require('../src/mix.js');
let bad = 0;
const seen = new Set();
CB.RECIPES.forEach((rx, i) => {
  const idx = CB.RECIPES.filter(x => x.rid === rx.rid).indexOf(rx);
  const st = CB.recipeStock(rx.rid, idx);
  const id = CB.identify(st);
  const ok = id.status === 'match' && id.rid === rx.rid;
  if (!ok) bad++;
  console.log((ok ? 'ok ' : 'XX ') + rx.rid.padEnd(10), '→', id.status, id.rid || '', id.conc ?? '', '|', CB.fmtStock(st).slice(0, 90), ok ? '' : ' || ' + (id.nearText || '') + ' ' + id.issues.join(' '));
});
console.log('mismatches', bad);
// a few custom tests
const tests = [
  { name: 'PTx 2%', base: 'pbs', rows: [{ chem: 'triton', amt: 2, unit: 'v' }] },
  { name: 'MeOH 40', base: 'dh2o', rows: [{ chem: 'methanol', amt: 40, unit: 'v' }] },
  { name: 'MeOH 50', base: 'dh2o', rows: [{ chem: 'methanol', amt: 50, unit: 'v' }] },
  { name: 'DBE/ECi', base: 'dbe', rows: [{ chem: 'eci', amt: 50, unit: 'v' }] },
  { name: 'azide+formic', base: 'dh2o', rows: [{ chem: 'formic', amt: 10, unit: 'v' }, { chem: 'azide', amt: 0.02, unit: 'w' }] },
  { name: 'PFA from 16%', base: 'pbs', rows: [{ chem: 'pfa16', amt: 25, unit: 'v' }] },
  { name: 'CUBIC-1 25% in PBS', base: 'pbs', rows: [{ chem: 'urea', amt: 6.25, unit: 'w' }, { chem: 'quadrol', amt: 6.25, unit: 'v' }, { chem: 'triton', amt: 3.75, unit: 'v' }] },
  { name: 'water+DCM', base: 'dh2o', rows: [{ chem: 'dcm', amt: 30, unit: 'v' }] },
  { name: 'pure methanol', base: 'methanol', rows: [] },
  { name: 'pure triton', base: 'triton', rows: [] },
];
for (const t of tests) { const r = CB.resolveStock(t); const id = r.ident; console.log(t.name.padEnd(20), id.status, r.rid, r.conc ?? '', '|', id.status !== 'match' ? id.nearText : id.label, id.issues.join(' '), r.custom ? `n=${CB.R[r.rid].ri.toFixed(3)} ph=${CB.R[r.rid].phase} wash=${CB.R[r.rid].wash}` : ''); }
console.log(CB.prepLines(CB.recipeStock('permsol'), 500));
console.log(CB.prepLines(CB.recipeStock('wabbuf'), 50));
