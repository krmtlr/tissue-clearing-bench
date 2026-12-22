/* ===== Tissue Clearing Bench: simulation engine ===== */
(function (G) {
'use strict';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const sq = x => x * x;
const val = (x, c) => (typeof x === 'function' ? x(c) : x);

/* ---------- Temperature ---------- */
const TEMPS = {
  '4':  { label: '4 °C',  short: '4°', c: 4, diff: 0.7,  rx: 0.35, ab: 0.45, fixTau: 10 },
  'RT': { label: 'RT', short: 'RT', c: 22, diff: 1.0,  rx: 1.0,  ab: 1.0,  fixTau: 5 },
  '30': { label: '28–30 °C', short: '30°', c: 29, diff: 1.1, rx: 1.5, ab: 1.2, fixTau: 4 },
  '37': { label: '37 °C', short: '37°', c: 37, diff: 1.25, rx: 2.2,  ab: 1.5,  fixTau: 3 },
  '50': { label: '50–55 °C', short: '50°', c: 52, diff: 1.4,  rx: 3.2,  ab: 0.3,  fixTau: 2 },
  '70': { label: '60–80 °C', short: '70°', c: 70, diff: 1.6, rx: 5.0, ab: 0.05, fixTau: 1.5 },
};
const TEMP_ORDER = ['4', 'RT', '30', '37', '50', '70'];

/* ---------- Tissues ---------- */
const NEURAL = ['mouse_brain', 'cerebellum', 'rat_brain', 'brain_slice', 'thin_slice', 'spinal_cord', 'human_block'];
const TISSUES = [
  { id: 'mouse_brain', name: 'Mouse brain', sub: 'Whole brain · C57BL/6', species: 'fare', L: 3.0, lipid: 1.0, heme: [0.05, 0.6], ca: 0, mel: 0, frag: 0.5, perf: true, shape: 'brain', dims: '≈ 13 × 10 × 6 mm',
    note: 'High lipid load from myelin; whole brains need delipidation.' },
  { id: 'cerebellum', name: 'Cerebellum', sub: 'Whole cerebellum · C57BL/6', species: 'fare', L: 1.5, lipid: 1.1, heme: [0.05, 0.6], ca: 0, mel: 0, frag: 0.5, perf: true, shape: 'cerebellum', dims: '≈ 6 × 4 × 3 mm', tsOverride: 0.7,
    note: 'Arbor vitae white matter is lipid-dense. Calbindin and parvalbumin are good Purkinje cell targets.' },
  { id: 'rat_brain', name: 'Rat brain', sub: 'Whole brain · Wistar / Sprague-Dawley', species: 'sican', L: 5.0, lipid: 1.0, heme: [0.06, 0.6], ca: 0, mel: 0, frag: 0.45, perf: true, shape: 'brain', dims: '≈ 22 × 15 × 10 mm',
    note: 'About 4–5× the volume of a mouse brain (≈ 2 g vs ≈ 0.45 g); diffusion time scales with the square of thickness.' },
  { id: 'brain_slice', name: 'Brain slice', sub: '1 mm coronal slice · mouse', species: 'fare', L: 0.5, lipid: 1.0, heme: [0.05, 0.5], ca: 0, mel: 0, frag: 0.65, perf: true, shape: 'slice', dims: '≈ 10 × 6 × 1 mm',
    note: 'Thin sample: equilibrates quickly with short incubations.' },
  { id: 'thin_slice', name: 'Thin brain slice', sub: '300 µm vibratome slice · mouse', species: 'fare', L: 0.15, lipid: 1.0, heme: [0.05, 0.5], ca: 0, mel: 0, frag: 0.7, perf: true, shape: 'slice', dims: '≈ 10 × 6 × 0.3 mm',
    note: 'Section for confocal imaging; solvents exchange within minutes.' },
  { id: 'spinal_cord', name: 'Spinal cord', sub: 'Lumbar segment · mouse', species: 'fare', L: 1.0, lipid: 1.4, heme: [0.05, 0.5], ca: 0, mel: 0, frag: 0.5, perf: true, shape: 'cord', dims: '≈ 8 × 2 mm',
    note: 'Very high proportion of white matter (myelin).' },
  { id: 'organoid', name: 'Brain organoid', sub: 'Ø ≈ 2 mm · culture', species: null, L: 1.0, lipid: 0.25, heme: [0, 0], ca: 0, mel: 0, frag: 0.9, perf: false, shape: 'organoid', dims: 'Ø ≈ 2 mm',
    note: 'No vessels, blood or myelin; very fragile and prone to shrinkage.' },
  { id: 'embryo', name: 'Embryo', sub: 'E13.5 · mouse', species: 'fare', L: 2.0, lipid: 0.2, heme: [0.12, 0.12], ca: 0, mel: 0.02, frag: 0.8, perf: false, shape: 'embryo', dims: '≈ 10 mm',
    note: 'No myelin; blood cannot be removed by perfusion. The retinal pigment epithelium of the eye contains melanin.' },
  { id: 'eye', name: 'Eye', sub: 'Dissected adult eye · mouse', species: 'fare', L: 1.6, lipid: 0.3, heme: [0.3, 0.7], ca: 0, mel: 1, frag: 0.6, perf: true, shape: 'eye', dims: 'Ø ≈ 3.3 mm',
    note: 'Melanin in the retinal pigment epithelium and choroid resists standard bleaching; H₂O₂ assisted by light or heat is needed.' },
  { id: 'kidney', name: 'Kidney', sub: 'Whole kidney · mouse', species: 'fare', L: 2.2, lipid: 0.35, heme: [0.25, 1.6], ca: 0, mel: 0, frag: 0.4, perf: true, shape: 'kidney', dims: '≈ 10 × 6 × 4 mm',
    note: 'Dense vascular network; heme pigment is the main obstacle.' },
  { id: 'liver', name: 'Liver', sub: 'Single lobe · mouse', species: 'fare', L: 2.0, lipid: 0.5, heme: [0.6, 2.0], ca: 0, mel: 0, frag: 0.4, perf: true, shape: 'liver', dims: '≈ 14 × 10 × 4 mm',
    note: 'One of the highest heme and cytochrome loads; dark even after perfusion.' },
  { id: 'heart', name: 'Heart', sub: 'Whole heart · mouse', species: 'fare', L: 2.5, lipid: 0.3, heme: [0.45, 1.6], ca: 0, mel: 0, frag: 0.35, perf: true, shape: 'heart', dims: '≈ 8 × 6 × 5 mm',
    note: 'Myoglobin is not removed by perfusion; decolorization is needed.' },
  { id: 'femur', name: 'Femur', sub: 'Whole bone · mouse', species: 'fare', L: 1.2, lipid: 0.5, heme: [0.4, 1.0], ca: 1, mel: 0, frag: 0.3, perf: true, shape: 'femur', dims: '≈ 15 × 2 mm',
    note: 'Calcified matrix + bone marrow: decalcification and decolorization are required.' },
  { id: 'adipose', name: 'Adipose tissue', sub: 'Inguinal fat pad · mouse', species: 'fare', L: 1.5, lipid: 3.0, heme: [0.15, 0.5], ca: 0, mel: 0, frag: 0.5, perf: true, shape: 'fat', dims: '≈ 15 × 8 × 3 mm',
    note: 'Lipid droplets saturate the solvent quickly; repeated fresh DCM is needed.' },
  { id: 'human_block', name: 'Human brain block', sub: 'Postmortem cortex · formalin-fixed', species: 'insan', L: 5.0, lipid: 1.0, heme: [0.12, 0.12], ca: 0, mel: 0, frag: 0.4, perf: false, prefixed: true, lipofuscin: true, shape: 'block', dims: '≈ 10 × 10 × 10 mm',
    note: 'Long formalin fixation and lipofuscin autofluorescence. No perfusion; blood remains in the tissue.' },
  { id: 'whole_body', name: 'Whole mouse body', sub: 'Adult C57BL/6 · skin removed', species: 'fare', L: 6.0, optL: 4.0, lipid: 0.8, heme: [0.35, 1.4], ca: 0.35, mel: 0.01, frag: 0.3, perf: true, vasc: true, shape: 'body', dims: '≈ 90 × 25 × 22 mm (without tail)', tsOverride: 2,
    note: 'Every organ, muscle, fat and the skeleton together. By immersion alone the reagents need weeks to reach the inner organs: whole-body methods pump each solution through the heart (perfusion or recirculation), so it reaches every organ from the vessels. Bones need decalcification.' },
];
TISSUES.forEach(t => { t.ts = t.tsOverride || clamp(sq(t.L / 3), 0.15, 3); });
const TISSUE = Object.fromEntries(TISSUES.map(t => [t.id, t]));
const ALLTIS = TISSUES.map(t => t.id);

/* ---------- Species: the same organ from a rat (Wistar / Sprague-Dawley) ----------
   Mouse is the base sample. A rat organ is larger, so diffusion-limited steps take longer (time ∝ thickness²);
   slices keep their thickness, so their times do not change. Wistar and Sprague-Dawley rats are albino. */
const SPECIES_TIS = ['cerebellum', 'brain_slice', 'thin_slice', 'spinal_cord', 'eye', 'kidney', 'liver', 'heart', 'femur', 'adipose'];
const SLICES = ['brain_slice', 'thin_slice'];
const RAT_ORGAN = {
  cerebellum: { L: 3.0, dims: '≈ 12 × 7 × 6 mm', sub: 'Whole cerebellum · Wistar / Sprague-Dawley', note: 'About five times the mass of a mouse cerebellum; the arbor vitae white matter is lipid-dense. Calbindin and parvalbumin are good Purkinje cell targets.' },
  brain_slice: { dims: '≈ 15 × 10 × 1 mm', sub: '1 mm coronal slice · rat', note: 'Same 1 mm thickness as a mouse slice, so exchange times are the same; the section is larger in area.' },
  thin_slice: { dims: '≈ 15 × 10 × 0.3 mm', sub: '300 µm vibratome slice · rat', note: 'Same 300 µm thickness as a mouse slice; solvents exchange within minutes.' },
  spinal_cord: { L: 1.6, dims: '≈ 10 × 3.5 mm', sub: 'Lumbar segment · rat', note: 'Wider than the mouse cord (≈ 3.5 mm against ≈ 2 mm); very high proportion of white matter (myelin).' },
  eye: { L: 3.0, mel: 0, dims: 'Ø ≈ 6 mm', sub: 'Dissected adult eye · albino rat', note: 'Wistar and Sprague-Dawley rats are albino: the retinal pigment epithelium and choroid contain no melanin, so no melanin bleaching is needed. The eye is about twice the size of a mouse eye (axial length ≈ 6–7 mm).' },
  kidney: { L: 4.5, dims: '≈ 20 × 12 × 9 mm', sub: 'Whole kidney · rat', note: 'About 1 g in a 250–300 g rat; dense vascular network, heme pigment is the main obstacle.' },
  liver: { L: 3.5, dims: '≈ 30 × 20 × 7 mm', sub: 'Single lobe · rat', note: 'One of the highest heme and cytochrome loads; dark even after perfusion.' },
  heart: { L: 4.5, dims: '≈ 15 × 11 × 9 mm', sub: 'Whole heart · rat', note: 'About 1 g; myoglobin is not removed by perfusion, so decolorization is needed.' },
  femur: { L: 2.2, dims: '≈ 35 × 4 mm', sub: 'Whole bone · rat', note: 'Calcified matrix + bone marrow: decalcification and decolorization are required; the thicker bone takes longer to decalcify.' },
  adipose: { L: 3.0, dims: '≈ 40 × 25 × 6 mm', sub: 'Inguinal fat pad · rat', note: 'Lipid droplets saturate the solvent quickly; repeated fresh DCM is needed.' },
};
{
  const MB = TISSUE.mouse_brain, RB = TISSUE.rat_brain;
  for (const id of SPECIES_TIS) {
    const b = TISSUE[id]; const o = RAT_ORGAN[id];
    const v = Object.assign({}, b, { key: id + '.sican', base: id, species: 'sican', name: b.name + ' (rat)', sub: o.sub, dims: o.dims, note: o.note });
    if (o.L) v.L = o.L;
    if (o.mel != null) v.mel = o.mel;
    v.ts = SLICES.includes(id) ? b.ts : b.tsOverride ? clamp(b.tsOverride * RB.ts / MB.ts, 0.15, 3) : clamp(sq(v.L / 3), 0.15, 3);
    v.ttScale = SLICES.includes(id) ? 1 : v.ts / b.ts;
    TISSUE[v.key] = v;
  }
}

/* ---------- Reagents ---------- */
const CATS = [
  { id: 'fix', name: 'Fixation and buffers' },
  { id: 'dehyd', name: 'Dehydration series' },
  { id: 'delip', name: 'Delipidation and permeabilization' },
  { id: 'bleach', name: 'Bleaching and decolorization' },
  { id: 'decal', name: 'Decalcification' },
  { id: 'gel', name: 'Hydrogel and tissue stabilization' },
  { id: 'label', name: 'Labeling' },
  { id: 'kit', name: 'Commercial kits (MACS)' },
  { id: 'rim', name: 'RI matching media' },
];
const R = {};
const HFRUIT_RI = [1.380, 1.394, 1.422, 1.451, 1.480, 1.500]; // volume-additive mixture model of the six published solutions
const reg = o => { R[o.id] = Object.assign({ rho: 1.0, visc: 1, size: 1, kL: 0, kH: 0, kC: 0, kM: 0, fp: 0, ag: 0, cap: 0.3, haz: [] }, o); };
const AQ = 'aq';

reg({ id: 'pfa4', cat: 'fix', name: '4% PFA', full: '4% paraformaldehyde (in PBS)', phase: AQ, hood: true, ri: 1.34, rho: 1.01, haz: ['toxic'],
  desc: 'Cross-links proteins through methylene bridges. Used for post-fixation after perfusion or for immersion fixation.' });
reg({ id: 'pbs', cat: 'fix', name: 'PBS', full: 'Phosphate-buffered saline (1×)', phase: AQ, ri: 1.335, rho: 1.005, wash: true, desc: 'Aqueous wash and storage buffer.' });
reg({ id: 'ptx', cat: 'fix', name: 'PTx.2', full: 'PBS + 0.2% Triton X-100', phase: AQ, ri: 1.335, rho: 1.005, wash: true, kL: 0.0015, cap: 1, desc: 'Detergent wash buffer; mild permeabilization.' });
reg({ id: 'fawash', cat: 'fix', name: 'Formamide wash buffer', full: '50% formamide, 5× SSC, 9 mM citric acid (pH 6.0), 0.1% Tween-20, 50 µg/mL heparin, PVSA', phase: AQ, comp: { w: 0.5, a: 0.5, h: 0 }, ri: 1.40, rho: 1.11, wash: true, ssc: true, softJump: true, hood: true, haz: ['reproductive toxicant'],
  desc: 'isHCR wash buffer (TRISCO). Methanol-treated samples are kept in it until they sink, and it washes out unbound probe at 37 °C.' });
reg({ id: 'hybbuf', cat: 'fix', name: 'Hybridization buffer', full: '50% formamide, 5× SSC, 9 mM citric acid, 1× Denhardt\'s, 0.1% Tween-20, 50 µg/mL heparin, 10% dextran sulfate, PVSA', phase: AQ, comp: { w: 0.5, a: 0.5, h: 0 }, ri: 1.415, rho: 1.16, ssc: true, softJump: true, hood: true, block: true, haz: ['reproductive toxicant'],
  desc: 'Pre-hybridization (blocking) overnight at 37 °C, then probe diluent.' });
reg({ id: 'ampbuf', cat: 'fix', name: 'Amplification buffer', full: '5× SSC, 0.1% Tween-20, 10% dextran sulfate, PVSA', phase: AQ, ri: 1.358, rho: 1.10, ssc: true,
  desc: 'Equilibration overnight at 4 °C, then hairpin diluent.' });
reg({ id: 'ssct', cat: 'fix', name: '5× SSCT', full: '5× SSC + 0.1% Tween-20', phase: AQ, ri: 1.342, rho: 1.05, wash: true, ssc: true,
  desc: 'Wash after hybridization and amplification. Its salt clouds solvent-cleared tissue unless it is washed out with Tris-HCl.' });
reg({ id: 'trishcl', cat: 'fix', name: 'Tris-HCl 500 mM', full: '500 mM Tris-HCl, pH 7.0', phase: AQ, ri: 1.343, rho: 1.02, wash: true,
  desc: 'TRISCO bridge wash: replaces SSC before methanol, so the cleared organ stays transparent and keeps the HCR signal.' });
reg({ id: 'b1n', cat: 'fix', name: 'B1N', full: 'Water + 0.1% Triton X-100 + 0.3 M glycine', phase: AQ, ri: 1.337, rho: 1.01, wash: true, kL: 0.0005, cap: 1, desc: 'B1N buffer of the Adipo-Clear delipidation as used by Luong et al., 2021, for the methanol series and washes.' });
reg({ id: 'ptxwh', cat: 'fix', name: 'PTxwH', full: 'PBS + 0.1% Triton X-100 + 0.05% Tween-20 + 2 µg/mL heparin', phase: AQ, ri: 1.335, rho: 1.005, wash: true, kL: 0.0005, cap: 1, desc: 'Adipo-Clear wash and antibody buffer (Chi et al., 2018): PBS + 0.1% Triton X-100 + 0.05% Tween-20 + 2 µg/mL heparin; delipidated samples keep in it at 4 °C for up to 1 year.' });
reg({ id: 'pbst', cat: 'fix', name: 'PBST', full: 'PBS + 0.1% Triton X-100', phase: AQ, ri: 1.334, rho: 1.005, wash: true, kL: 0.001, cap: 1, desc: 'Antibody diluent and wash buffer of FOCMS (0.01 M PBS with 0.1% Triton X-100).' });
reg({ id: 'ptwh', cat: 'fix', name: 'PTwH', full: 'PBS + 0.2% Tween-20 + 10 µg/mL heparin', phase: AQ, ri: 1.335, rho: 1.005, wash: true, desc: 'Buffer for antibody incubations and the washes between them (iDISCO).' });
reg({ id: 'dh2o', cat: 'fix', name: 'Distilled water', full: 'Distilled water (dH₂O)', phase: AQ, ri: 1.333, rho: 1.0, wash: true, desc: 'Salt-free aqueous wash.' });
reg({ id: 'pbsazide', cat: 'fix', name: 'PBS + NaN₃', full: 'PBS + 0.02% sodium azide (storage)', phase: AQ, ri: 1.335, rho: 1.005, wash: true, azide: true, haz: ['acutely toxic'],
  desc: 'Prevents microbial growth in long-term storage and antibody buffers. Releases toxic HN₃ gas on contact with acids.' });

reg({ id: 'meoh', cat: 'dehyd', name: 'Methanol', full: 'Methanol (series diluted in PBS/water)', phase: 'alc', concs: [20, 25, 40, 50, 60, 75, 80, 100], meoh: true, bp: 64.5, bpMin: 0.7,
  ri: c => lerp(1.333, 1.329, c), rho: c => lerp(1, 0.79, c), kL: c => 0.025 * c * c, cap: 0.4, fp: c => 0.08 * c, size: c => 1 - 0.07 * c, haz: ['toxic', 'flammable'],
  desc: 'Graded dehydration and rehydration. Partly dissolves lipids; denatures endogenous fluorescent proteins and damages some epitopes.' });
reg({ id: 'etoh', cat: 'dehyd', name: 'Ethanol', full: 'Ethanol series', phase: 'alc', concs: [25, 30, 50, 70, 80, 90, 96, 100], bp: 78.2, bpMin: 0.7,
  ri: c => lerp(1.333, 1.361, c), rho: c => lerp(1, 0.79, c), kL: c => 0.05 * c * c, cap: 0.5, fp: c => 0.012 * c, size: c => 1 - 0.08 * c, haz: ['flammable'],
  desc: 'Ethanol dehydration (BABB, SHANEL, EBDE; with 2% Tween in the MACS Clearing Kit).' });
reg({ id: 'propanol', cat: 'dehyd', name: '1-Propanol', full: '1-Propanol series (pH 9, triethylamine)', phase: 'alc', concs: [30, 50, 70, 100], bp: 97.0, bpMin: 0.7,
  ri: c => lerp(1.333, 1.385, c), rho: c => lerp(1, 0.80, c), kL: c => 0.06 * c * c, cap: 0.6, fp: c => 0.004 * c, size: c => 1 - 0.08 * c, haz: ['flammable'],
  desc: '2ECi dehydration; basic pH preserves fluorescent proteins better than ECi.' });
reg({ id: 'thf', cat: 'dehyd', name: 'THF', full: 'Tetrahydrofuran (diluted in water)', phase: 'alc', concs: [30, 50, 70, 80, 90, 96, 100], hood: true, bp: 66, bpMin: 0.3,
  ri: c => lerp(1.333, 1.407, c), rho: c => lerp(1, 0.89, c), kL: c => 0.15 * Math.pow(c, 0.3), cap: 0.9, fp: c => 0.004 + 0.008 * c, size: c => 1 - 0.12 * c,
  haz: ['toxic', 'flammable', 'peroxide former'], desc: 'Dehydrates and delipidates. Forms peroxides; use fresh and in a fume hood.' });
reg({ id: 'thf9', cat: 'dehyd', name: 'THF (basic, 4 °C)', full: 'THF series at pH 9.0 with triethylamine (FDISCO; Fast 3D Clear also adds BHT)', phase: 'alc', concs: [50, 70, 80, 90, 100], hood: true, bp: 66, bpMin: 0.3,
  ri: c => lerp(1.333, 1.407, c), rho: c => lerp(1, 0.89, c), kL: c => 0.13 * Math.pow(c, 0.3), cap: 0.9, fp: c => 0.0008 * c, size: c => 1 - 0.12 * c,
  haz: ['toxic', 'flammable', 'peroxide former'], desc: 'FDISCO: pH 9.0 and 4 °C slow the quenching of fluorescent proteins (Qi et al., 2019).' });
reg({ id: 'tb', cat: 'dehyd', name: 'tert-Butanol', full: 'tert-Butanol (tB) series', phase: 'alc', concs: [30, 50, 70, 80, 90, 96, 100], bp: 82.3, bpMin: 0.7,
  ri: c => lerp(1.333, 1.387, c), rho: c => lerp(1, 0.78, c), kL: c => 0.05 * c * c, cap: 0.8, fp: () => 0.0007, size: c => 1 - 0.2 * c, haz: ['flammable'],
  desc: 'Melting point 25.8 °C; 100% tB solidifies at room temperature. Used in uDISCO, FluoClearBABB and PEGASOS.' });
reg({ id: 'tbpeg', cat: 'dehyd', name: 'tB-PEG', full: '70% tB + 27% PEG-MMA 500 + 3% Quadrol', phase: 'alc', comp: { w: 0, a: 1, h: 0 },
  ri: 1.41, rho: 0.87, visc: 2, kL: 0.06, cap: 0.8, fp: 0.001, size: 0.88, bp: 82.3, haz: ['flammable'], desc: 'PEGASOS dehydration solution.' });

reg({ id: 'dcm_meoh', cat: 'delip', name: 'DCM / Methanol', full: '66% dichloromethane / 33% methanol', phase: 'hyd', comp: { w: 0, a: 0.33, h: 0.67 }, meoh: true, hood: true,
  ri: 1.392, rho: 1.15, kL: 0.12, cap: 1.0, fp: 0.03, size: 0.9, bp: 38, haz: ['toxic', 'volatile'], desc: 'Strong delipidation of methanol-dehydrated tissue.' });
reg({ id: 'dcm', cat: 'delip', name: 'DCM', full: 'Dichloromethane (100%)', phase: 'hyd', ri: 1.424, rho: 1.33, bp: 39.8, kL: 0.5, cap: 1.2, fp: 0.02, size: 0.88, haz: ['toxic', 'volatile'], hood: true,
  desc: 'Removes residual alcohol and lipids. Immiscible with water; exchange is complete when the tissue sinks.' });
reg({ id: 'cubic1', basic: true, cat: 'delip', name: 'CUBIC-1', full: '25% urea + 25% Quadrol + 15% Triton X-100 (ScaleCUBIC-1)', phase: AQ, concs: [25, 50, 100],
  ri: c => lerp(1.333, 1.43, c), rho: c => lerp(1, 1.09, c), visc: c => 1 + c, kL: c => 0.007 * c, cap: 1, kH: c => 0.015 * c, fp: 0.0003, size: c => 1 + 0.25 * c, harsh: true,
  desc: 'Urea hydrates the tissue, Triton draws lipids into micelles, Quadrol dissolves heme (classic CUBIC, vDISCO).' });
reg({ id: 'cubicL', basic: true, cat: 'delip', name: 'CUBIC-L', full: '10% N-butyldiethanolamine + 10% Triton X-100', phase: AQ, concs: [50, 100],
  ri: c => lerp(1.333, 1.362, c), rho: 1.01, kL: c => 0.009 * c, cap: 1, kH: c => 0.012 * c, fp: 0.0003, size: c => 1 + 0.12 * c, harsh: true,
  desc: 'Amino alcohol + detergent: delipidation and decolorization together (CUBIC-L/R+). Takes days at 37 °C.' });
reg({ id: 'chaps', cat: 'delip', name: 'CHAPS / NMDEA', full: '10% CHAPS + 25% N-methyldiethanolamine (SHANEL)', phase: AQ, ri: 1.38, rho: 1.04, kL: 0.008, cap: 1, kH: 0.02, perm: true, harsh: true,
  desc: 'Small micelles penetrate large, dense tissue; NMDEA removes heme.' });
reg({ id: 'sds', cat: 'delip', name: 'SDS', full: 'SDS (borate or PBS buffer)', phase: AQ, concs: [4, 8], ri: 1.34, rho: 1.01, kL: 0.0035, cap: 1, kH: 0.0008, fp: 0.0003, harsh: true, sds: true,
  desc: 'Lipid removal with an ionic detergent. Proteins must be held by a hydrogel or epoxide.' });
reg({ id: 'aqperm', cat: 'delip', name: 'Aqueous permeabilization', full: 'PBS + 0.2% Triton X-100 + 20% DMSO', phase: AQ, ri: 1.364, rho: 1.02, kL: 0.003, cap: 1, perm: true,
  desc: 'Methanol-free iDISCO pretreatment: eases antibody access to the tissue.' });
reg({ id: 'multidet', cat: 'delip', name: 'Multi-detergent', full: 'PBS + Triton X-100 + Tween-20 + deoxycholate + NP-40 + DMSO', phase: AQ, ri: 1.364, rho: 1.02, kL: 0.006, cap: 1, perm: true,
  desc: 'Methanol-free iDISCO pretreatment: increases tissue permeability.' });

reg({ id: 'h2o2_meoh', cat: 'bleach', name: 'H₂O₂ / Methanol', full: '5% H₂O₂ in methanol (iDISCO: + DMSO)', phase: 'alc', comp: { w: 0.05, a: 0.95, h: 0 }, meoh: true, h2o2: true, bp: 64.5,
  ri: 1.335, rho: 0.82, kL: 0.025, cap: 0.4, kH: 0.5, kM: 0.0005, fp: 0.6, ag: 0.003, size: 0.93, haz: ['oxidizer', 'gas pressure'],
  desc: 'Bleaches heme pigment (iDISCO, iDISCO+): chilled, fresh 5% H₂O₂ in methanol, overnight at 4 °C (iDISCO+ bench protocol, Dec 2016). H₂O₂ decomposes into water and oxygen, so a closed tube builds pressure: open it slowly (safety data sheets for 30% H₂O₂ ask for containers that let internal pressure escape).' });
reg({ id: 'h2o2_meoh11', cat: 'bleach', name: 'H₂O₂ 11% / Methanol', full: '11% H₂O₂ in methanol, under warm white LED light (EyeDISCO)', phase: 'alc', comp: { w: 0.11, a: 0.89, h: 0 }, meoh: true, h2o2: true, bp: 64.5, melBleach: true,
  ri: 1.335, rho: 0.84, kL: 0.025, cap: 0.4, kH: 0.5, kM: 0.0012, fp: 0.6, ag: 0.0006, size: 0.93, haz: ['oxidizer', 'gas pressure', 'flammable', 'toxic'],
  desc: 'EyeDISCO depigmentation (Vigouroux et al., 2020): dehydrated samples in methanol with 11% H₂O₂, at 70 rpm under an 11 W warm white LED (3000 K). E12–E16 embryos overnight; E16–P7 about 2 days and adult eyes about 5 days, refreshing the solution twice a day.' });
reg({ id: 'h2o2aq', cat: 'bleach', name: 'H₂O₂ (aqueous)', full: '3–10% H₂O₂ in PBS', phase: AQ, ri: 1.335, rho: 1.01, kH: 0.1, kM: 0.006, fp: 0.5, ag: 0.004, h2o2: true, haz: ['oxidizer', 'gas pressure'],
  desc: 'Bleaches heme and, more slowly, melanin; light speeds up melanin bleaching (EyeDISCO). Multiwell CUBIC bleaches eyes in 3% H₂O₂ at 37 °C for 3–28 days, refreshed every 2 days. Vigouroux et al., 2020 note that aqueous H₂O₂ at 55 °C forms microbubbles that can detach the retina. EyeCi (Henning et al., 2019) bleaches whole eyes in 10% H₂O₂ in PBS for 3 h at 55 °C in 5 mL tubes with a small hole cut into the lid, so the oxygen can escape.' });
reg({ id: 'quadrol', basic: true, cat: 'bleach', name: '25% Quadrol', full: '25% N,N,N′,N′-tetrakis(2-hydroxypropyl)ethylenediamine', phase: AQ, ri: 1.37, rho: 1.03,
  kL: 0.004, cap: 1, kH: 0.03, fp: 0.0003, harsh: true, desc: 'Amino alcohol: decolorizes by dissolving heme (PEGASOS, Bone CLARITY, vDISCO).' });

reg({ id: 'edta', cat: 'decal', name: 'EDTA', full: '10–20% EDTA (pH 7–8)', phase: AQ, ri: 1.35, rho: 1.04, kC: 0.0015, kH: 0.003, desc: 'Slow, antigen-friendly decalcification by chelating calcium.' });
reg({ id: 'formic', cat: 'decal', name: 'Formic acid', full: '10% formic acid', phase: AQ, ri: 1.34, rho: 1.02, kC: 0.02, fp: 0.3, ag: 0.01, harsh: true, acid: true, haz: ['corrosive'], desc: 'Rapid acid decalcification.' });

reg({ id: 'hydrogel', cat: 'gel', name: 'Hydrogel A4P4', full: '4% acrylamide, 0.05% bis, 4% PFA, 0.25% VA-044 (CLARITY)', phase: AQ, hood: true, ri: 1.345, rho: 1.01, visc: 2.5, gel: true, haz: ['toxic'],
  desc: 'Infused into the tissue at 4 °C and polymerized by heat; links proteins into a mesh.' });
reg({ id: 'hydrogelP0', cat: 'gel', name: 'Hydrogel A4P0', full: '4% acrylamide, 0.25% VA-044, no PFA (PACT)', phase: AQ, ri: 1.343, rho: 1.01, visc: 2, gel: true, haz: ['toxic'],
  desc: 'Looser mesh; faster SDS and antibody diffusion.' });
reg({ id: 'a4p0s', cat: 'gel', name: 'A4P0 (no initiator)', full: '4% acrylamide in 0.1 M PBS, no initiator (psPACT, mPACT)', phase: AQ, ri: 1.342, rho: 1.01, visc: 2, gel: true, noInit: true, haz: ['toxic'],
  desc: 'Woo et al., 2016 (mPACT) infuse the monomer alone, 24 h at 37 °C, and add the VA-044 initiator in a separate step, so the warm incubation cannot start polymerization early. Acrylamide is a neurotoxin.' });
reg({ id: 'va044pbs', cat: 'gel', name: '0.25% VA-044', full: '0.25% VA-044 in 0.1 M PBS (initiator for psPACT, mPACT)', phase: AQ, ri: 1.335, rho: 1.005, initiator: true,
  desc: 'Heat-activated azo initiator. In mPACT it diffuses into the monomer-loaded tissue at RT (6–24 h, Woo et al., 2016); the gel forms once the oxygen is removed and the sample is warmed to 37 °C.' });
reg({ id: 'n2embed', cat: 'gel', name: 'Vacuum / N₂ embedding', full: 'Oxygen removed under vacuum and nitrogen; polymerization at 37 °C', phase: 'proc',
  desc: 'Oxygen stops radical polymerization, so the tube is degassed and filled with nitrogen. Woo et al., 2020 keep embryos in the VA-044 solution under vacuum and N₂ for 1 h at 37 °C (at RT for E7.5–E9.5 embryos on a glass slide); Woo et al., 2016 flush with nitrogen for 10 min and go straight into the 37 °C clearing bath.' });
reg({ id: 'polymerize', cat: 'gel', name: 'Polymerization', full: 'Heat polymerization (O₂-free, vacuum/N₂)', phase: 'proc', desc: 'Turns the infused hydrogel monomer into a mesh inside the tissue.' });
reg({ id: 'etc', cat: 'gel', name: 'ETC', full: 'Electrophoretic tissue clearing (in SDS buffer)', phase: 'proc', desc: 'An electric field drives SDS micelles rapidly through the tissue.' });
reg({ id: 'switchOff', cat: 'gel', name: 'SWITCH-off', full: 'pH 3 buffer (PBS / HCl / KHP) + 4–10% glutaraldehyde', phase: AQ, hood: true, ri: 1.34, rho: 1.01, haz: ['toxic'], switchOff: true,
  desc: 'Low pH suppresses the glutaraldehyde reaction so the reagent spreads evenly through the tissue.' });
reg({ id: 'switchOn', cat: 'gel', name: 'SWITCH-on', full: 'PBS pH 7.4 + 1–4% glutaraldehyde', phase: AQ, hood: true, ri: 1.335, rho: 1.005, haz: ['toxic'], switchOn: true,
  desc: 'At neutral pH a glutaraldehyde–protein network forms (tissue gel).' });
reg({ id: 'shieldOff', cat: 'gel', name: 'SHIELD-OFF', full: 'P3PE (GE38) polyepoxide in ice-cold PBS (4 °C)', phase: AQ, ri: 1.34, rho: 1.01, haz: ['irritant'], shieldOff: true,
  desc: 'The polyepoxide spreads into the tissue without reacting at low temperature.' });
reg({ id: 'shieldOn', cat: 'gel', name: 'SHIELD-ON', full: '0.1 M sodium carbonate buffer, pH 10 (37 °C)', phase: AQ, ri: 1.34, rho: 1.01, shieldOn: true,
  desc: 'Epoxy cross-linking starts; proteins and FP are preserved.' });

reg({ id: 'permsol', cat: 'label', name: 'Permeabilization', full: 'PTx.2 + 20% DMSO + 0.3 M glycine', phase: AQ, ri: 1.367, rho: 1.02, kL: 0.003, cap: 1, perm: true,
  desc: 'Glycine quenches free aldehydes; DMSO and Triton increase permeability.' });
reg({ id: 'block', cat: 'label', name: 'Blocking', full: 'PTx.2 + 6% donkey serum + 10% DMSO', phase: AQ, ri: 1.345, rho: 1.01, block: true, desc: 'Serum reduces non-specific binding.' });
reg({ id: 'pbsgt', cat: 'label', name: 'PBSGT', full: 'PBS + 0.2% gelatin + 0.5% Triton X-100', phase: AQ, ri: 1.337, rho: 1.01, kL: 0.002, cap: 1, perm: true, block: true,
  desc: '3DISCO+Abs: blocking, permeabilization and antibody buffer in one.' });
reg({ id: 'primary', cat: 'label', name: 'Primary antibody', full: 'Primary antibody cocktail', phase: 'ab', desc: 'Choose the target antigen and the host species.' });
reg({ id: 'secondary', cat: 'label', name: 'Secondary antibody', full: 'Fluorophore-conjugated secondary antibody', phase: 'ab', desc: 'Recognizes the host species of the primary and carries the fluorophore. Filter through 0.2 µm and incubate in the dark.' });
reg({ id: 'nanobody', cat: 'label', name: 'Nanobody (VHH)', full: 'Dye-conjugated anti-GFP / anti-RFP nanobody (Atto 647N, Alexa Fluor 647, Atto 594 or Atto 488)', phase: 'ab', desc: 'vDISCO: small (~15 kDa) nanobodies boost the FP signal by shifting it to the far red.' });
reg({ id: 'hcrprobe', cat: 'label', name: 'HCR probes', full: 'Split-initiator DNA probes in 50% formamide hybridization buffer', phase: 'ab', desc: 'Probe pairs bind next to each other on the target RNA and together carry an HCR initiator (B1–B5). Hybridize at 37 °C.' });
reg({ id: 'hcramp', cat: 'label', name: 'HCR amplifier', full: 'Snap-cooled, fluorophore-labeled DNA hairpins (H1/H2) in amplification buffer', phase: 'ab', desc: 'Hairpins polymerize on the initiator. At 4 °C they penetrate deeper and label more evenly, with less amplification (TRISCO). Keep in the dark.' });
reg({ id: 'nucdye', cat: 'label', name: 'Small dye', full: 'Nuclear dyes, vascular labels, calcium stain or lipophilic tracer', phase: 'ab', desc: 'Small-molecule, lectin or lipophilic labeling. Lipophilic tracers (DiI) need lipid-preserving clearing; Alizarin red S marks calcium deposits (Bozycki et al., 2018).' });

reg({ id: 'macsPerm', cat: 'kit', name: 'MACS permeabilization', full: 'MACS Clearing Kit permeabilization solution', phase: AQ, ri: 1.35, rho: 1.02, kL: 0.004, cap: 1, kH: 0.004, perm: true,
  desc: 'For smaller tissue samples (kit content: 100 mL).' });
reg({ id: 'macsDeepPerm', cat: 'kit', name: 'MACS Deep permeabilization', full: 'MACS Deep Clearing Kit: Deep Permeabilization Solution (ready to use)', phase: AQ, ri: 1.35, rho: 1.02, kL: 0.007, cap: 1, kH: 0.006, perm: true, azide: true,
  desc: 'Ready-to-use permeabilization solution of the Deep kit (100 mL per kit, contains 0.09% sodium azide): 5 mL per hemisphere or whole brain, at least 24 h at RT with slow rotation (Miltenyi application protocol).' });
reg({ id: 'macsDeepAb', cat: 'kit', name: 'MACS Deep antibody staining solution (1×)', full: 'Deep Antibody Staining Solution (8×) diluted 1:8 in PBS: 1 mL + 7 mL (prepare fresh)', phase: AQ, ri: 1.336, rho: 1.01, block: true, perm: true, azide: true,
  desc: 'Diluent and wash buffer for antibodies in the Deep kit; the 8× concentrate contains 0.09% sodium azide (never mix with acid). If the concentrate precipitated in the cold, mix it well before diluting.' });
reg({ id: 'macsDeepClear', cat: 'kit', name: 'MACS Deep clearing', full: 'MACS Deep Clearing Kit: Deep Clearing Solution (n 1.556–1.562)', phase: 'hyd', ri: 1.559, rho: 1.05, visc: 1.5, kL: 0.15, cap: 0.6, fp: 0.001, size: 0.88, rim: true,
  desc: 'Ready-to-use non-toxic organic solvent for RI matching (n 1.556–1.562). Not compatible with all plastics: use polypropylene tubes. May freeze at 2–8 °C, so store it in aliquots and warm to RT before use; keep cleared samples at RT in the dark (several months), never in the cold.' });
reg({ id: 'macsClear', cat: 'kit', name: 'MACS clearing', full: 'MACS Clearing Kit clearing solution (n 1.556–1.562)', phase: 'hyd', ri: 1.559, rho: 1.05, visc: 1.5, kL: 0.15, cap: 0.6, fp: 0.001, size: 0.88, rim: true,
  desc: 'Hydrophobic RI matching and imaging medium.' });

reg({ id: 'dbe', cat: 'rim', name: 'DBE', full: 'Dibenzyl ether', phase: 'hyd', ri: 1.562, rho: 1.04, visc: 2, kL: 0.15, cap: 0.6, fp: 0.006, size: 0.85, rim: true, hood: true, haz: ['irritant', 'peroxide former'],
  desc: 'n = 1.562. Final and imaging medium of DISCO chains.' });
reg({ id: 'sdbe', cat: 'rim', name: 'Stabilized DBE', full: 'DBE purified over basic aluminium oxide + 0.4% propyl gallate (sDISCO)', phase: 'hyd', ri: 1.562, rho: 1.04, visc: 2, kL: 0.15, cap: 0.6, fp: 0.0002, size: 0.85, rim: true, hood: true, haz: ['irritant'],
  desc: 'Hahn et al., 2019: column chromatography over basic aluminium oxide removes peroxides, aldehydes and water, and 0.4% propyl gallate (dissolves within minutes at RT) keeps new peroxides from forming. EGFP signal stayed almost constant for a month (it fell to 24% in purified DBE without propyl gallate) and brains could still be imaged after 22 months. Propyl gallate reacts with the iron of leftover blood and labels vessels, so perfuse well; it tints the medium slightly yellow.' });
reg({ id: 'babb', cat: 'rim', name: 'BABB', full: 'Benzyl alcohol : benzyl benzoate (1:2)', phase: 'hyd', ri: 1.559, rho: 1.1, visc: 2, kL: 0.15, cap: 0.6, fp: 0.01, size: 0.86, rim: true, hood: true, haz: ['irritant'],
  desc: 'n = 1.559. Murray\'s method; final medium of vDISCO and wildDISCO.' });
reg({ id: 'babb95', cat: 'rim', name: 'BABB (pH 9.5)', full: 'BABB at pH 9.5 with triethylamine (FluoClearBABB)', phase: 'hyd', ri: 1.559, rho: 1.1, visc: 2, kL: 0.12, cap: 0.6, fp: 0.0015, size: 0.86, rim: true, hood: true, haz: ['irritant'],
  desc: 'Basic BABB preserves fluorescent proteins and dyes.' });
reg({ id: 'babbd4', cat: 'rim', name: 'BABB-D4', full: 'BABB + diphenyl ether (4:1) + 0.4% vitamin E', phase: 'hyd', ri: 1.56, rho: 1.1, visc: 2, kL: 0.15, cap: 0.6, fp: 0.0008, size: 0.72, sizeNoTb: 0.93, rim: true, hood: true, haz: ['irritant'],
  desc: 'n ≈ 1.56. Final uDISCO medium; contains an antioxidant. After tert-butanol (uDISCO) brains shrink strongly; after methanol and DCM, fat pads lost about 20% of their volume, less than in DBE (37%) (Luong et al., 2021).' });
reg({ id: 'eci', cat: 'rim', name: 'ECi', full: 'Ethyl cinnamate', phase: 'hyd', ri: 1.558, rho: 1.05, mp: 6.5, visc: 1.5, kL: 0.15, cap: 0.6, fp: 0.003, size: 0.88, rim: true,
  desc: 'n = 1.558. Low-toxicity food additive.' });
reg({ id: 'bbpeg', cat: 'rim', name: 'BB-PEG', full: '75% benzyl benzoate + 22% PEG-MMA + 3% Quadrol', phase: 'hyd', ri: 1.543, rho: 1.1, visc: 3, kL: 0.1, cap: 0.6, fp: 0.0008, size: 0.88, rim: true,
  desc: 'n = 1.543. Final PEGASOS medium.' });
reg({ id: 'cubic2', cat: 'rim', name: 'CUBIC-2', full: '50% sucrose + 25% urea + 10% triethanolamine', phase: AQ, concs: [50, 100], ri: c => (c < 0.75 ? 1.41 : 1.485), rho: c => 1 + 0.33 * c, visc: 6, fp: 0.0003, size: c => 1.1 - 0.08 * c, rim: c => c > 0.75,
  desc: 'n ≈ 1.48–1.49. Classic CUBIC RI matching medium.' });
reg({ id: 'cubicR', cat: 'rim', name: 'CUBIC-R+', full: '45% antipyrine + 30% nicotinamide + 0.5% N-butyldiethanolamine', phase: AQ, concs: [50, 100],
  ri: c => (c < 0.75 ? 1.43 : 1.522), rho: c => 1 + 0.18 * c, visc: 6, kL: 0.002, fp: 0.0003, size: c => 1 - 0.03 * c, rim: c => c > 0.75,
  mp: 10, mpMin: 0.75, mpNote: 'CUBIC-R+ crystallizes when kept at 4 °C (Akiyama et al., 2025); keep it at room temperature.',
  desc: 'n = 1.522. Aqueous high-RI medium; used after a 50% dilution step. Do not keep it at 4 °C: it crystallizes.' });
reg({ id: 'rims', cat: 'rim', name: 'RIMS', full: 'Histodenz (iohexol) in 0.02 M phosphate buffer, 40 g per 30 mL', phase: AQ, ri: 1.465, rho: 1.44, visc: 8, size: 1.03, rim: true, desc: 'n ≈ 1.46. Aqueous RI medium for hydrogel–tissue hybrids.' });
reg({ id: 'protos', cat: 'rim', name: 'Protos-based medium', full: 'Iohexol 125 g + diatrizoic acid 3 g + N-methyl-D-glucamine 5 g in 100 mL water, diluted to n 1.458', phase: AQ, ri: 1.458, rho: 1.42, visc: 7, size: 1.0, rim: true,
  desc: 'Aqueous immersion medium of the SHIELD paper (Park et al., 2019): 125 g iohexol, 3 g diatrizoic acid and 5 g N-methyl-D-glucamine dissolved in 100 mL water, then water added until n = 1.458.' });
reg({ id: 'easyindex', cat: 'rim', name: 'EasyIndex', full: 'EasyIndex (LifeCanvas, n 1.52)', phase: AQ, ri: 1.52, rho: 1.4, visc: 7, size: 1.0, rim: true, desc: 'Aqueous RI matching after SHIELD and SWITCH.' });
reg({ id: 'fructose', cat: 'rim', name: 'Fructose / SeeDB', full: 'Fructose series (w/v) and SeeDB (80.2% w/w + 0.5% α-thioglycerol)', phase: AQ, concs: [20, 40, 60, 80, 100, 115],
  ri: c => (c > 1.05 ? 1.49 : lerp(1.333, 1.47, c)), rho: c => 1 + 0.38 * c, visc: c => 2 + 4 * Math.min(1, c), size: 0.98, rim: c => c > 1.05,
  desc: 'RI matching with saturated fructose; no delipidation. The tissue may brown.' });
reg({ id: 'fruit', cat: 'rim', name: 'FRUIT', full: 'Fructose series (35–100% w/v) with urea (8 M where it dissolves) and 0.5% α-thioglycerol', phase: AQ, concs: [35, 40, 60, 80, 100],
  ri: c => (c <= 0.6 ? lerp(1.445, 1.475, (c - 0.35) / 0.25) : lerp(1.475, 1.48, (c - 0.6) / 0.4)), rho: c => 1.15 + 0.28 * c, visc: c => 2 + 4 * c, size: 1.02, kL: 0.0008, rim: c => c > 0.95, desc: 'Urea improves fructose penetration; n ≈ 1.48.' });
reg({ id: 'seedb2', cat: 'rim', name: 'SeeDB2', full: 'Iohexol + 2% saponin: 1/3 and 1/2 Omnipaque 350, SeeDB2G (Omnipaque 350, n 1.46), SeeDB2S (Histodenz in Tris-EDTA, n 1.52)', phase: AQ, concs: [33, 50, 100, 150],
  ri: c => (c > 1.2 ? 1.518 : c > 0.9 ? 1.46 : c > 0.45 ? 1.398 : 1.375), rho: c => (c > 1.2 ? 1.6 : lerp(1.0, 1.41, c)), visc: c => (c > 1.2 ? 6 : 4), size: 1.0, perm: true, rim: c => c > 0.9,
  desc: 'SeeDB2G (n 1.46) suits glycerol objectives, SeeDB2S (n 1.52) oil objectives. Preserves fine structures; prolonged saponin damages thin slices.' });
reg({ id: 'formpeg', cat: 'rim', name: 'Formamide / PEG', full: 'Formamide + PEG (ClearT2): 25%/10% and 50%/20%', phase: AQ, hood: true, concs: [25, 50],
  ri: c => (c > 0.4 ? 1.42 : 1.375), rho: 1.08, visc: 2, fp: 0.002, kL: 0.002, hyper: c => 0.5 * c, size: 1.0, rim: c => c > 0.4, haz: ['toxic', 'reproductive toxicant'],
  desc: 'ClearT2 (Kuwajima et al., 2013): formamide mixed 1:1 with 40% (w/v) PEG 8000 in water gives 50% formamide / 20% PEG; diluted 1:1 again for the 25%/10% step. PEG stabilizes protein conformation, so GFP and antibody labels survive the formamide.' });
reg({ id: 'rtf', cat: 'rim', name: 'RTF', full: 'Triethanolamine / formamide / water: R1 30:40:30, R2 60:25:15, R3 70:15:15 (v/v)', phase: AQ, hood: true, concs: [1, 2, 3],
  ri: c => [1.424, 1.453, 1.457][Math.round(c * 100) - 1] || 1.457, rho: 1.1, visc: 3, kL: 0.004, cap: 1, fp: 0.002, size: 1.0, rim: c => c > 0.025, haz: ['toxic'],
  desc: 'Fast aqueous clearing; GFP is preserved.' });
reg({ id: 'scaleA2', cat: 'rim', name: 'ScaleA2', full: '4 M urea + 10% glycerol + 0.1% Triton X-100', phase: AQ, ri: 1.38, rho: 1.08, visc: 2, kL: 0.0012, cap: 1, size: 1.35, rim: true,
  desc: 'Slow; expands the tissue, low transparency.' });
reg({ id: 'imes', cat: 'rim', name: 'IMES', full: 'Omnipaque 350 + 20% MEA, 2% saponin, 0.1% Triton X-100, 5% sorbitol, 2.5 mM EDTA', phase: AQ, concs: [33, 50, 100], ri: c => 1.335 + 0.13 * c, rho: c => 1 + 0.35 * c, visc: 5, kL: 0.003, cap: 1, size: 1.0, rim: true,
  desc: 'For early and mid-gestation embryos; preserves size.' });
reg({ id: 'deep2', cat: 'rim', name: 'DEEP-Clear S2', full: 'Meglumine diatrizoate (~50% w/w) in PBS, pH 9–9.3 (n 1.45)', phase: AQ, ri: 1.45, rho: 1.38, visc: 6, size: 1.0, rim: true, desc: 'Solution-2 of DEEP-Clear (Pende et al., 2020): about 50% (w/w) meglumine diatrizoate in PBS, adjusted to n 1.45; FlyClear ends in the same meglumine diatrizoate medium.' });
reg({ id: 'mxda50', cat: 'delip', basic: true, name: '50% MXDA', full: '50% (v/v) m-xylylenediamine in water (pretreatment before immunostaining)', phase: AQ, ri: 1.477, rho: 1.02, visc: 1.7, hyper: 1, perm: true, kH: 0.05, fp: 0.0004, size: 1.12, haz: ['corrosive'],
  desc: 'MACS pretreatment: 1–2 days, then several PBS washes. Hyperhydration opens the tissue, so antibodies reach deeper (Zhu et al., 2020). No detergent or solvent: membranes and DiI stay.' });
reg({ id: 'macsR0', cat: 'rim', basic: true, name: 'MACS-R0', full: 'MACS-R0: 20% (v/v) m-xylylenediamine (MXDA) + 15% (w/v) D-sorbitol in water (n 1.40)', phase: AQ, ri: 1.40, rho: 1.06, visc: 2.1, hyper: 0.5, kH: 0.02, fp: 0.0003, size: 1.12,
  haz: ['corrosive'], desc: 'First MACS step (Zhu et al., 2020): half the strength of MACS-R1, so it enters a large sample quickly, hyperhydrates and swells it, and makes it permeable for the next steps.' });
reg({ id: 'macsR1', cat: 'rim', basic: true, name: 'MACS-R1', full: 'MACS-R1: 40% (v/v) MXDA + 30% (w/v) D-sorbitol in PBS (n 1.48)', phase: AQ, ri: 1.48, rho: 1.12, visc: 3.2, hyper: 1, osmo: true, kH: 0.04, fp: 0.0003, size: 1.06,
  haz: ['corrosive'], desc: 'Second MACS step: high RI and strong hyperhydration. On its own it clears 1 mm slices within about 30 min but not a whole brain.' });
reg({ id: 'macsR2', cat: 'rim', basic: true, name: 'MACS-R2', full: 'MACS-R2: 40% (v/v) MXDA + 50% (w/v) D-sorbitol in water (n 1.51)', phase: AQ, ri: 1.51, rho: 1.19, visc: 4.2, hyper: 1, osmo: true, kH: 0.04, fp: 0.0003, size: 1.04, rim: true,
  haz: ['corrosive'], desc: 'Final MACS step and imaging medium (n 1.51, low viscosity). The tissue returns close to its original size; extra sorbitol raises the RI toward 1.52 for oil objectives.' });
reg({ id: 'fast3d', cat: 'rim', name: 'Fast 3D Clear solution', full: '96% (w/v) Histodenz, 20% urea, 1.2% diatrizoic acid, 2% N-methyl-D-glucamine in water (n 1.512–1.515)', phase: AQ,
  ri: 1.513, rho: 1.58, visc: 7, fp: 0.0003, size: 1.15, rim: true,
  desc: 'Aqueous iohexol-based clearing and imaging solution (Kosmidis et al., 2021). Overnight at 37 °C; image in Cargille type A immersion oil (n 1.515). Urea keeps the expansion from the water washes. Without urea (n 1.553) it is used after antibody staining.' });
reg({ id: 'hfruit', cat: 'rim', name: 'hFRUIT', full: 'hFRUIT steps 1–6: urea 0.24 g/mL with fructose, sucrose and α-thioglycerol rising from 0.04/0.04/0.02 to 0.385/0.37/0.2 g/mL', phase: AQ, concs: [10, 20, 40, 60, 80, 100],
  ri: c => HFRUIT_RI[[0.1, 0.2, 0.4, 0.6, 0.8, 1].findIndex(x => Math.abs(x - c) < 0.05)] || lerp(1.369, 1.499, c), rho: c => 1.06 + 0.33 * c, visc: c => 2 + 4.4 * c, fp: 0.0003, size: 1.0, rim: c => c > 0.95,
  desc: 'Six steps at room temperature over 12 days for 5 mm human brain slabs; final n 1.49–1.50 (Hildebrand et al., 2020). Dissolve the sugars and thioglycerol at 60–70 °C, cool, then add urea. Keeps lipids, so DiI labeling survives.' });
reg({ id: 'focm', cat: 'rim', name: 'FOCM (sections)', full: '30% (w/v) urea + 20% (w/v) D-sorbitol + 5% (w/v) glycerol in DMSO', phase: AQ, ri: 1.495, rho: 1.21, visc: 2.5, fp: 0.0005, size: 1.02, rim: true,
  desc: 'Zhu et al., 2019 (PNAS): clears 300 µm brain slices in under 2 min (1–5 min depending on thickness) at RT; final n 1.495 at 25 °C; 2.12% linear expansion; keeps for months at RT. Density estimated from the component volumes.' });
reg({ id: 'focmO', cat: 'rim', name: 'FOCM (whole organ)', full: '20% (w/v) urea + 30% (w/v) D-sorbitol + 5% (w/v) glycerol in DMSO', phase: AQ, ri: 1.495, rho: 1.22, visc: 2.8, fp: 0.0005, size: 1.02, rim: true,
  desc: 'Whole-organ or hemibrain formulation of FOCM (Zhu et al., 2019): 3 days at 25 °C and 65 rpm, 30 mL in a 50 mL glass tube. Density estimated from the component volumes.' });
reg({ id: 'ptwhDs5', cat: 'label', name: 'PTwH + 5% donkey serum', full: 'PTwH + 5% donkey serum (0.22 µm filtered)', phase: AQ, ri: 1.337, rho: 1.01, block: true,
  desc: 'Secondary antibody diluent of sciDISCO (Buxton et al., 2025).' });
reg({ id: 'focms', cat: 'rim', name: 'FOCMS', full: '30% (w/v) urea in DMSO', phase: AQ, ri: 1.487, rho: 1.15, visc: 1.6, fp: 0.0005, size: 0.93, rim: true,
  desc: 'Ultrafast clearing of 300 µm slices in 3–10 min (Xu et al., 2022). Slices shrink to about 64% of their area at 3 min and then recover to within 15%. GFP and immunofluorescence are kept.' });
reg({ id: 'glycerol', cat: 'rim', name: '80% Glycerol', full: '80% glycerol (in PBS)', phase: AQ, ri: 1.446, rho: 1.21, visc: 5, size: 0.93, rim: true, desc: 'n ≈ 1.45. Simple, inexpensive RI medium.' });

reg({ id: 'etohTw', cat: 'dehyd', name: 'Ethanol + 2% Tween-20', full: 'Ethanol series containing 2% Tween-20 (MACS Clearing Kit)', phase: 'alc', concs: [30, 50, 70, 90, 100], bp: 78.2, bpMin: 0.7,
  ri: c => lerp(1.333, 1.361, c), rho: c => lerp(1, 0.79, c), kL: c => 0.055 * c * c, cap: 0.55, fp: c => 0.012 * c, size: c => 1 - 0.08 * c, haz: ['flammable'],
  desc: 'MACS dehydration: 30%, 50% 4 h; 70% overnight; 90% 4 h; 100% 4 h + overnight. Adjust 30–90% to pH 9 for endogenous FP; dry 100% ethanol over 3 Å molecular sieves.' });
reg({ id: 'hexane', cat: 'dehyd', name: 'Hexane', full: 'n-Hexane (100%)', phase: 'hyd', ri: 1.375, rho: 0.66, bp: 68.7, kL: 0.3, cap: 0.9, fp: 0.004, size: 0.88, hood: true, haz: ['flammable', 'toxic'],
  desc: 'Last dehydration step before BABB in FluoClearBABB (1 h).' });
reg({ id: 'cubicQ', basic: true, cat: 'bleach', name: 'CUBIC (Quadrol + Triton)', full: '25% (w/v) Quadrol + 15% (w/v) Triton X-100 in PBS; used diluted to 25%', phase: AQ, concs: [25, 100],
  ri: c => lerp(1.335, 1.39, c), rho: 1.04, kL: c => 0.008 * c + 0.002, cap: 1, kH: c => 0.04 * Math.sqrt(c), fp: 0.0003, size: c => 1 + 0.1 * c, harsh: true,
  desc: 'wildDISCO decolorization solution (urea-free). Make it without sodium azide.' });
reg({ id: 'vperm', cat: 'label', name: 'vDISCO perm./staining solution', full: 'PBS + 1.5% goat serum + 0.5% Triton X-100 + 0.5 mM methyl-β-cyclodextrin + 0.2% trans-1-acetyl-4-hydroxy-L-proline + 0.05% NaN₃', phase: AQ,
  ri: 1.337, rho: 1.01, kL: 0.003, cap: 1, perm: true, block: true, cd: true, azide: true, desc: 'Permeabilization (2 d, 37 °C) and diluent for the nanobooster (12–14 d at 37 °C for a brain).' });
reg({ id: 'vwash', cat: 'label', name: 'vDISCO washing solution', full: 'PBS + 1.5% goat serum + 0.5% Triton X-100 + 0.05% NaN₃', phase: AQ, ri: 1.336, rho: 1.01, kL: 0.002, cap: 1, wash: true, perm: true, block: true, azide: true,
  desc: 'Washes after nanobooster incubation (2 h × 3 + overnight, then PBS).' });
reg({ id: 'wblock', cat: 'label', name: 'wildDISCO blocking buffer', full: 'PBS + 10% goat serum + 2% Triton X-100 (no azide)', phase: AQ, ri: 1.34, rho: 1.01, kL: 0.004, cap: 1, perm: true, block: true,
  desc: 'Permeabilization/blocking for 12 h before the primary antibody.' });
reg({ id: 'wabbuf', cat: 'label', name: 'wildDISCO antibody buffer', full: 'PBS + 10% CHAPS + 2% Triton X-100 + 10% DMSO + 1% CD5 + 3% goat serum', phase: AQ, ri: 1.369, rho: 1.03, kL: 0.006, cap: 1, kH: 0.004, perm: true, block: true, cd: true,
  desc: 'Diluent for primary and secondary IgG (7 d each). CD5 (heptakis(2,6-di-O-methyl)-β-cyclodextrin) lets IgG penetrate without aggregating; 1% HPCD is a cheaper substitute.' });
reg({ id: 'bsa2', cat: 'label', name: '2% BSA', full: '2% BSA in 0.1 M PBS', phase: AQ, ri: 1.339, rho: 1.01, block: true, desc: 'Blocking solution (6 h) and secondary antibody diluent of mPACT (Woo et al., 2016).' });
reg({ id: 'pbstw', cat: 'fix', name: 'PBST (Tween)', full: '0.1 M PBS + 0.1% Tween-20', phase: AQ, ri: 1.335, rho: 1.005, wash: true, desc: 'Wash buffer of mPACT (Woo et al., 2016): three washes of 2 h after the antibodies.' });
reg({ id: 'nrims', cat: 'rim', name: 'nRIMS', full: '0.8 g/mL Nycodenz in 0.1 M PBS + 0.1% Tween-20 + 0.01% NaN₃, pH 7.5 (n 1.46)', phase: AQ, ri: 1.46, rho: 1.43, visc: 8, size: 1.03, rim: true, azide: true,
  desc: 'Nycodenz-based RI matching solution of mPACT (Woo et al., 2016): tissues stay in it for 2–10 days at RT until transparent; Woo et al., 2020 match small embryos in 500 µL for 3 h in the dark. Density from the partial specific volume of iohexol.' });
reg({ id: 'ptwhAb', cat: 'label', name: 'iDISCO primary diluent', full: 'PTwH + 5% DMSO + 3% donkey serum', phase: AQ, ri: 1.34, rho: 1.01, block: true, perm: true, desc: 'Primary antibody diluent of iDISCO+ (Renier, bench protocol Dec 2016).' });
reg({ id: 'ptwhAb2', cat: 'label', name: 'iDISCO secondary diluent', full: 'PTwH + 3% donkey serum', phase: AQ, ri: 1.336, rho: 1.01, block: true, desc: 'Secondary antibody diluent of iDISCO+.' });
reg({ id: 'macsAb', cat: 'kit', name: 'MACS antibody staining solution (1×)', full: 'MACS 10× Antibody Staining Solution diluted 1:10 in sterile dH₂O (prepare fresh)', phase: AQ, ri: 1.336, rho: 1.01, block: true, perm: true, azide: true,
  desc: 'Diluent and wash buffer for antibodies in the MACS Clearing Kit; contains sodium azide (never mix with acid).' });
reg({ id: 'cubicRM', cat: 'rim', name: 'CUBIC-R+(M)', full: '45% antipyrine + 30% N-methylnicotinamide + 0.5% N-butyldiethanolamine', phase: AQ, concs: [50, 100],
  ri: c => (c < 0.75 ? 1.43 : 1.522), rho: c => 1 + 0.18 * c, visc: 6, kL: 0.002, fp: 0.0001, size: c => 1 - 0.03 * c, rim: c => c > 0.75,
  desc: 'n = 1.522. Same as CUBIC-R+(N) but N-methylnicotinamide retains fluorescent-protein signal better (Matsumoto et al., 2019).' });
reg({ id: 'ezview', cat: 'rim', name: 'EZ View', full: '80% (w/v) Nycodenz + 7 M urea in 0.02 M phosphate buffer', phase: AQ, ri: 1.518, rho: 1.5, visc: 7, size: 1.0, rim: true,
  desc: 'n = 1.518. Aqueous RI-matching and imaging solution of EZ Clear; sample size stays constant (Hsu et al., 2022).' });

/* ===== Reagents of the methods added in December 2026 (sources in each protocol entry) ===== */
// a-uDISCO
reg({ id: 'babbd49', cat: 'rim', name: 'BABB-D4 (pH 9.5)', full: 'BABB-D4 (benzyl alcohol : benzyl benzoate : diphenyl ether 4:8:3) + 0.4% vitamin E, brought to pH 9–9.5 with triethylamine', phase: 'hyd', ri: 1.56, rho: 1.1, visc: 2, kL: 0.15, cap: 0.6, fp: 0.0002, size: 0.72, sizeNoTb: 0.93, rim: true, hood: true, haz: ['irritant'],
  desc: 'a-uDISCO final medium (Li et al., 2018): at pH 9–9.5 about 80% of the GFP signal is left after 3 days, against under 7% in neutral BABB-D4. More triethylamine (pH 10.5–11) lowers transparency.' });
// TESOS / miniTESOS
reg({ id: 'tbq', cat: 'dehyd', name: 'tB + 5% Quadrol', full: 'tert-Butanol series (30, 50, 70% v/v) with 5% (w/v) Quadrol, pH > 9.5', phase: 'alc', concs: [30, 50, 70], bp: 82.3, bpMin: 0.7,
  ri: c => lerp(1.342, 1.39, c), rho: c => lerp(1.01, 0.82, c), kL: c => 0.05 * c * c + 0.004, cap: 0.8, kH: 0.004, fp: () => 0.0005, size: c => 1 - 0.2 * c, haz: ['flammable'],
  desc: 'TESOS delipidation (Yi et al., 2024): the Quadrol keeps the pH above 9.5, which protects fluorescent proteins. 1–2 days at room temperature for organs.' });
reg({ id: 'tbqd', cat: 'dehyd', name: 'tB-Q', full: '70% (v/v) tert-butanol + 30% (w/v) Quadrol', phase: 'alc', comp: { w: 0, a: 1, h: 0 }, ri: 1.42, rho: 0.9, visc: 4, kL: 0.06, cap: 0.8, fp: 0.0006, size: 0.88, bp: 82.3, haz: ['flammable'],
  desc: 'TESOS dehydration before BB-BED (1–2 days for organs, 3 days by recirculation for a whole body).' });
reg({ id: 'bbbed', cat: 'rim', name: 'BB-BED', full: '47% (v/v) benzyl benzoate + 48% (v/v) bisphenol-A ethoxylate diacrylate + 5% (w/v) Quadrol + 2% (w/v) Irgacure 2959 (n 1.552)', phase: 'hyd', ri: 1.552, rho: 1.12, visc: 8, kL: 0.1, cap: 0.6, fp: 0.0006, size: 0.88, rim: true, hood: true, haz: ['irritant', 'sensitizer'],
  desc: 'TESOS clearing medium (Yi et al., 2024; n 1.552). It carries a UV photoinitiator, so keep it dark until curing: brief UV light on ice then turns the cleared sample into a transparent solid block.' });
reg({ id: 'uvcure', cat: 'gel', name: 'UV curing', full: 'UV polymerization of BB-BED (~50 mW/cm², 5–10 min on ice; about 30 min for a whole body)', phase: 'proc', rim: true,
  desc: 'TESOS: polymerizes the BB-BED inside and around the cleared sample into a solid, transparent block that can be handled, stored or cut on a microtome. Keep it on ice: the reaction gives off heat, and the sample must stay below 50 °C.' });
reg({ id: 'tesosBleach', cat: 'bleach', name: 'TESOS melanin bleach', full: '1–3% H₂O₂ + 15% (w/v) urea in 0.05 M Tris, pH 10 (solutions A and B)', phase: AQ, ri: 1.36, rho: 1.04, kH: 0.08, kM: 0.02, melBleach: true, fp: 0.12, ag: 0.002, h2o2: true, basic: true, haz: ['oxidizer'],
  desc: 'TESOS depigmentation: solution A (1% H₂O₂) at 37 °C for about 6 h, then solution B (3% H₂O₂) for 2 h; recirculated through a whole body. Urea and pH 10 speed up melanin bleaching; YFP drops by about a quarter.' });
// FlyClear
reg({ id: 'fly1', basic: true, cat: 'delip', name: 'FlyClear Solution-1', full: '8% (w/w) THEED + 5% (w/w) Triton X-100 + 25% (w/w) urea in water', phase: AQ, ri: 1.385, rho: 1.07, visc: 1.6, kL: 0.008, cap: 1, kH: 0.02, kM: 0.002, hyper: 0.3, fp: 0.0008, size: 1.0, harsh: true,
  desc: 'FlyClear delipidation and depigmentation (Pende et al., 2018): 37 °C for 3–5 days. It removes the screening pigments of the insect compound eye; weak GFP signals can fade.' });
// X-FaCT
reg({ id: 'fbhri', cat: 'rim', name: 'fbHRI', full: 'Fructose-based high-RI solution: 90% fructose (n 1.457) and 85% DMSO (n 1.457) mixed 4:1 (v/v), in 0.2× PBS + 0.002% NaN₃', phase: AQ, concs: [50, 100],
  ri: c => lerp(1.335, 1.457, c), rho: c => lerp(1.0, 1.32, c), visc: c => 2 + 8 * c, fp: 0.0003, size: 0.97, rim: c => c > 0.95,
  desc: 'X-FaCT (Affaticati et al., 2018): 50% fbHRI for at least 6 h, then 100% for at least 12 h; made for Xenopus tadpole brains and heads under 0.5 mm. No delipidation.' });
reg({ id: 'xbleach', cat: 'bleach', name: 'Xenopus bleach', full: '5% formamide + 0.5× SSC + 3% H₂O₂, under bright light', phase: AQ, ri: 1.34, rho: 1.01, kH: 0.05, kM: 0.01, melBleach: true, fp: 0.4, ag: 0.003, h2o2: true, haz: ['oxidizer'],
  desc: 'Depigmentation used by X-FaCT: 1 h pre-incubation, then 45 min (brains) to 2 h (larvae) under bright light; rinse in PBST for at least 4 h.' });
// FLUID
reg({ id: 'fluid', cat: 'rim', name: 'FLUID', full: '30% (w/v) urea + 15% (w/v) D-sorbitol + 20% (w/v) iohexol in 50% (v/v) DMSO', phase: AQ, ri: 1.49, rho: 1.22, visc: 3, hyper: 0.4, fp: 0.0003, size: 1.02, rim: true,
  desc: 'FLUID (Wang et al., 2024): fast, lipid-preserving aqueous clearing at room temperature (300 µm in 5 min, 500 µm in 1 h, 1 mm in 6 h) with almost no size change. Membranes stay intact, so DiI/DiO and YFP survive; reversible in PBS.' });
// miCDaL
reg({ id: 'micdalD', basic: true, cat: 'delip', name: 'CHAPS / NMDEA (miCDaL)', full: '5% (w/v) CHAPS + 12.5% (v/v) N-methyldiethanolamine in water', phase: AQ, ri: 1.36, rho: 1.02, kL: 0.006, cap: 1, kH: 0.018, perm: true, harsh: true,
  desc: 'First miCDaL step (Wang et al., 2024): delipidation and decolorization, 24 h at room temperature; half the strength of the SHANEL CHAPS solution.' });
reg({ id: 'micperm', cat: 'label', name: 'miCDaL permeabilization', full: 'PBS + 0.2% Triton X-100 + 0.1% deoxycholic acid + 100 mM glycine + 100 mM EDTA + 10% DMSO + 1% CD5', phase: AQ, ri: 1.356, rho: 1.03, kL: 0.004, cap: 1, perm: true, cd: true,
  desc: 'Overnight at room temperature after rehydration; cyclodextrin and deoxycholate open the tissue for dyes and antibodies.' });
// MASH
reg({ id: 'k2s2o5', cat: 'label', name: '50% Potassium disulfite', full: '50% (w/v) potassium disulfite (K₂S₂O₅) in water, freshly filtered', phase: AQ, ri: 1.405, rho: 1.3, ag: 0.001, haz: ['irritant'],
  desc: 'MASH pretreatment before the small-molecule dyes (Hildebrand et al., 2019): 1 h at room temperature, then 1 h in distilled water. Releases SO₂ with acids: ventilated place.' });
reg({ id: 'wgoca', cat: 'rim', name: 'MASH RIMS (WGO/CA)', full: '72% methyl salicylate (wintergreen oil) + 28% trans-cinnamaldehyde (n 1.56)', phase: 'hyd', ri: 1.56, rho: 1.1, visc: 2.5, kL: 0.12, cap: 0.6, fp: 0.2, size: 0.88, rim: true, hood: true, haz: ['irritant', 'sensitizer'],
  desc: 'MASH refractive index matching solution: less corrosive to plastics than DBE or BABB (high-density polyethylene tubes work). Overnight at room temperature; mix until no streaks remain.' });
reg({ id: 'tdeca', cat: 'rim', name: 'MASH RIMS (TDE/CA)', full: '62% 2,2′-thiodiethanol + 38% trans-cinnamaldehyde (n 1.56)', phase: 'hyd', ri: 1.56, rho: 1.15, visc: 6, kL: 0.08, cap: 0.6, fp: 0.05, size: 0.9, rim: true, hood: true, haz: ['irritant', 'sensitizer'],
  desc: 'Second MASH RI matching solution, also n 1.56.' });
// PRIAMOS
reg({ id: 'dtg', cat: 'rim', name: 'Dithioglycerol + tributylamine', full: '94.3% (w/w) 2,3-dimercapto-1-propanol (dithioglycerol) + 5.4% (w/w) tributylamine (n 1.563, pH ≈ 7.1)', phase: 'hyd', ri: 1.563, rho: 1.22, visc: 6, kL: 0.08, cap: 0.6, fp: 0.0006, size: 0.88, rim: true, hood: true, haz: ['toxic', 'stench'],
  desc: 'PRIAMOS embedding medium (2025): the highly polarizable thiols reach the RI of BABB, and the amine sets the pH near 7 so YFP stays fluorescent (the acidic thiol alone quenches it). 1 h per mm of sample.' });
reg({ id: 'mtg', cat: 'rim', name: 'Monothioglycerol', full: '1-Thioglycerol (3-mercapto-1,2-propanediol), neat (n 1.52)', phase: AQ, ri: 1.52, rho: 1.25, visc: 8, fp: 0.003, size: 0.95, rim: true, hood: true, haz: ['toxic', 'stench'],
  desc: 'PRIAMOS: water-miscible, so aqueous CLARITY samples go straight in (hours to 1 day). Mixed with dithioglycerol it tunes n between 1.52 and 1.57.' });
// ClearT
reg({ id: 'formamide', cat: 'rim', name: 'Formamide', full: 'Formamide in PBS (v/v): 20, 40, 80, 95% (ClearT)', phase: AQ, concs: [20, 40, 80, 95],
  ri: c => lerp(1.335, 1.447, c), rho: c => lerp(1.0, 1.13, c), visc: c => 1 + 2.3 * c, kL: 0.001, cap: 1, hyper: c => 0.5 * c, fp: c => 0.03 * c, size: 1.04, abStrip: true, rim: c => c > 0.9, hood: true, haz: ['reproductive toxicant'],
  desc: 'ClearT (Kuwajima et al., 2013): detergent- and solvent-free; an E14.5 embryo clears in about a day. Like urea, formamide is an amide that breaks hydrogen bonds and hydrates proteins, which lowers scattering. It keeps DiI and CTB tracing, but weakens GFP and disrupts immunolabeling (ClearT2 adds PEG to protect them).' });
// ScaleS, AbScale, ChemScale, ScaleSF
reg({ id: 'scaleS0', cat: 'delip', name: 'ScaleS0', full: '20% D-sorbitol + 5% glycerol + 1 mM methyl-β-cyclodextrin + 1 mM γ-cyclodextrin + 1% N-acetyl-L-hydroxyproline + 3% DMSO in PBS', phase: AQ, ri: 1.37, rho: 1.09, visc: 1.8, kL: 0.0015, cap: 1, perm: true, cd: true, size: 0.98,
  desc: 'ScaleS permeabilization (Hama et al., 2015) at 37 °C: cyclodextrins extract cholesterol and acetyl-hydroxyproline loosens collagen, without dissolving the membranes.' });
reg({ id: 'scaleS', cat: 'rim', name: 'ScaleS', full: 'S1: 20% sorbitol, 5% glycerol, 4 M urea, 0.2% Triton X-100 · S2: 27% sorbitol, 2.7 M urea, 0.1% Triton X-100, 8.3% DMSO · S3: 36.4% sorbitol, 2.7 M urea, 9.1% DMSO', phase: AQ, concs: [1, 2, 3],
  ri: c => [1.395, 1.40, 1.41][Math.round(c * 100) - 1] || 1.41, rho: 1.12, visc: 2.5, kL: 0.0015, cap: 1, hyper: 0.6, fp: 0.0002, size: c => [1.12, 1.08, 1.03][Math.round(c * 100) - 1] || 1.03,
  desc: 'Sequential urea–sorbitol steps of ScaleS at 37 °C: urea hyperhydrates the tissue while sorbitol limits the swelling.' });
reg({ id: 'scaleS4', cat: 'rim', name: 'ScaleS4', full: '40% D-sorbitol + 10% glycerol + 4 M urea + 0.2% Triton X-100 + 20% DMSO in water (n 1.437)', phase: AQ, ri: 1.437, rho: 1.18, visc: 3, kL: 0.0015, cap: 1, hyper: 0.6, fp: 0.0002, size: 1.04, rim: true,
  desc: 'Final ScaleS clearing and mounting medium (n 1.437). Hyperhydration without lipid extraction keeps membranes, lipophilic dyes and EM ultrastructure.' });
reg({ id: 'scaleS4d', cat: 'rim', name: 'ScaleS4 (25% DMSO)', full: '40% D-sorbitol + 10% glycerol + 4 M urea + 0.2% Triton X-100 + 25% (v/v) DMSO in water', phase: AQ, ri: 1.44, rho: 1.18, visc: 3, kL: 0.0015, cap: 1, hyper: 0.6, fp: 0.0002, size: 1.025, rim: true,
  desc: 'ScaleSF final step (Furuta et al., 2022): 8–12 h at 37 °C for 1 mm slices; final linear size about 102.5%. Glutaraldehyde-fixed slices also clear, so the sample can go on to electron microscopy.' });
reg({ id: 'descale', cat: 'fix', name: 'deScale solution', full: 'deScale wash solution (urea-free; SCALEVIEW-S kit), 4 °C', phase: AQ, ri: 1.336, rho: 1.005, wash: true,
  desc: 'Washes the urea out of a Scale sample at 4 °C before labeling and before ScaleS4 (2 × 3 h for 1–2 mm sections).' });
reg({ id: 'scaleB4', cat: 'delip', name: 'ScaleB4(0)', full: '8 M urea in water (no detergent)', phase: AQ, ri: 1.394, rho: 1.12, visc: 1.6, hyper: 0.8, size: 1.2, ag: 0.0005, fp: 0.0003,
  desc: 'AbScale/ChemScale permeabilization (12 h at 37 °C, between two ScaleA2 steps): strong urea hyperhydration opens the tissue for antibodies and dyes.' });
reg({ id: 'abscale', cat: 'label', name: 'AbScale solution', full: '0.33 M urea + 0.1% (w/v) Triton X-100 in PBS', phase: AQ, ri: 1.339, rho: 1.01, kL: 0.0008, cap: 1, perm: true,
  desc: 'Antibody diluent and rinse buffer of AbScale (Hama et al., 2015).' });
// CUBIC-cancer, CUBIC-X, CUBIC-P, CUBIC-HistoVIsion
reg({ id: 'cubicRN', cat: 'rim', name: 'CUBIC-R (N)', full: '45% (w/w) antipyrine + 30% (w/w) nicotinamide in water (n 1.52)', phase: AQ, concs: [50, 100],
  ri: c => (c < 0.75 ? 1.43 : 1.52), rho: c => 1 + 0.18 * c, visc: 6, kL: 0.002, fp: 0.0004, size: c => 1 - 0.03 * c, rim: c => c > 0.75,
  mp: 10, mpMin: 0.75, mpNote: 'CUBIC-R (N) is close to saturation and precipitates in a cold room; keep it at 18–26 °C.',
  desc: 'RI medium of the CUBIC-cancer protocol (Takahashi et al., 2020): 50% for more than 6 h, then 100% overnight at 18–26 °C in the dark. Not compatible with Alexa 488 or DyLight 488; image in oil matched to n 1.52.' });
reg({ id: 'cubicstain', cat: 'label', name: 'CUBIC 3D staining buffer', full: 'PBS + 0.25% casein + 0.5% Triton X-100 + 0.01% NaN₃', phase: AQ, ri: 1.336, rho: 1.01, kL: 0.001, cap: 1, perm: true, block: true, azide: true,
  desc: 'Antibody buffer of CUBIC-cancer: dye-conjugated primaries 1:100–1:400 for 3 days at 22 °C, in a round-bottom tube.' });
reg({ id: 'cubicX1', cat: 'rim', name: 'CUBIC-X1', full: '20% imidazole in water', phase: AQ, ri: 1.37, rho: 1.03, visc: 1.3, hyper: 1, xpand: true, size: 2.15, fp: 0.0015, basic: true, haz: ['corrosive', 'reproductive toxicant'],
  desc: 'CUBIC-X expansion (Murakami et al., 2018): a delipidated brain swells about 10-fold in volume (about 2.15× per axis) in 2.5 days without distortion. Use 4 °C for fluorescent-protein brains to limit quenching.' });
reg({ id: 'cubicX2', cat: 'rim', name: 'CUBIC-X2', full: '5% (w/v) imidazole + 55% (w/v) antipyrine in water (n 1.467)', phase: AQ, ri: 1.467, rho: 1.12, visc: 4, hyper: 1, xpand: true, size: 2.0, fp: 0.0005, rim: true, haz: ['harmful'],
  desc: 'RI matching of the expanded brain (n 1.467): 1.5 days at room temperature, refreshed every 12 h; embed in 2% agarose dissolved in CUBIC-X2.' });
reg({ id: 'cubicP', basic: true, cat: 'delip', name: 'CUBIC-P', full: '5% (w/w) 1-methylimidazole + 10% (w/w) N-butyldiethanolamine + 5% (w/w) Triton X-100 in water', phase: AQ, ri: 1.36, rho: 1.01, kL: 0.006, cap: 1, kH: 0.03, fp: 0.0003, size: 1.08, harsh: true,
  desc: 'Optional perfusion cocktail of advanced CUBIC (Tainaka et al., 2018): after 15 mL PBS, 20 mL 4% PFA and 15 mL PBS, 100 mL are perfused from the left ventricle in 10 min. The N-alkylimidazole decolorizes heme; the amine and Triton start delipidation from inside the vessels.' });
reg({ id: 'cubicB', cat: 'decal', name: 'CUBIC-B', full: '10% (w/w) EDTA + 15% (w/w) imidazole in water', phase: AQ, ri: 1.37, rho: 1.07, kC: 0.0028, kH: 0.006, size: 1.06, basic: true, haz: ['corrosive', 'reproductive toxicant'],
  desc: 'CUBIC decalcification cocktail (Tainaka et al., 2018): 37 °C for 5–7 days, refreshed at least once. In their screen EDTA decalcified faster at higher pH, and imidazole was the best base to pair with it, so the mineral dissolves at neutral pH. HYBRiD uses the same mixture at 4 °C for 4 days.' });
reg({ id: 'cubic1a', basic: true, cat: 'delip', name: 'ScaleCUBIC-1A', full: '10% (w/w) Triton X-100 + 5% (w/w) Quadrol + 10% (w/w) urea + 25 mM NaCl in water', phase: AQ, ri: 1.375, rho: 1.04, visc: 1.6, kL: 0.007, cap: 1, kH: 0.01, fp: 0.0002, size: 1.12, harsh: true,
  desc: 'CUBIC-HistoVIsion delipidation for large brains and human tissue (Susaki et al., 2020): milder than ScaleCUBIC-1; a mouse brain needs about 10 days at 37 °C, a 1 cm³ human block about 9 weeks.' });
reg({ id: 'cubicNuc', cat: 'label', name: 'CUBIC nuclear staining buffer', full: 'ScaleCUBIC-1A + 500 mM NaCl', phase: AQ, ri: 1.38, rho: 1.06, kL: 0.004, cap: 1, perm: true,
  desc: 'Diluent for 3D nuclear dyes in CUBIC-HV (SYTOX-G, BOBO-1, RedDot2, PI): 3–5 days at 37 °C. The salt stops cationic dyes from binding unspecifically.' });
reg({ id: 'hepestsc', cat: 'label', name: 'HEPES-TSC', full: '10 mM HEPES pH 7.5 + 10% (v/v) Triton X-100 + 200 mM NaCl + 0.5% (w/v) casein', phase: AQ, ri: 1.35, rho: 1.02, kL: 0.004, cap: 1, perm: true, block: true,
  desc: 'CUBIC-HV 3D immunostaining buffer: one-step staining with dye-conjugated primaries or primary–Fab complexes at 32 °C for 3–5 days, then 4 °C. A separate secondary reaches the core poorly.' });
reg({ id: 'fa1', cat: 'fix', name: '1% Formaldehyde', full: '1% formaldehyde in 0.1 M phosphate buffer (post-fixation of stained tissue)', phase: AQ, hood: true, ri: 1.336, rho: 1.005, fixer: true, haz: ['toxic'],
  desc: 'Post-fixation after staining (CUBIC-HV: 5–24 h at 25 °C) so that the antibodies stay bound during RI matching.' });
// Ce3D
reg({ id: 'ce3d', cat: 'rim', name: 'Ce3D clearing solution', full: '22% (w/v) N-methylacetamide + 86% (w/v) Histodenz + 0.1% Triton X-100 + 0.5% 1-thioglycerol (n 1.495–1.505)', phase: AQ, ri: 1.50, rho: 1.45, visc: 9, kL: 0.0015, cap: 1, fp: 0.0003, size: 1.0, rim: true, hood: true, haz: ['reproductive toxicant'],
  desc: 'Ce3D (Li et al., 2017; 2019): blotted samples go straight in and clear at room temperature, most in 12–24 h; not at 37 °C (discoloration). Keeps fluorescent proteins and dye-conjugated antibodies. N-methylacetamide is a presumed reproductive toxicant: fume hood.' });
reg({ id: 'ce3dwash', cat: 'fix', name: 'Ce3D washing buffer', full: 'PBS + 0.3% Triton X-100 + 0.5% 1-thioglycerol', phase: AQ, ri: 1.336, rho: 1.005, kL: 0.0012, cap: 1, wash: true,
  desc: 'Ce3D wash buffer: before blocking, and after staining (37 °C for 8–14 h, then 1–4 days at room temperature).' });
reg({ id: 'ce3dblock', cat: 'label', name: 'Ce3D blocking buffer', full: 'PBS + 0.3% Triton X-100 + 1% BSA + 1% normal mouse serum', phase: AQ, ri: 1.337, rho: 1.01, kL: 0.0012, cap: 1, perm: true, block: true,
  desc: 'Blocking (37 °C, 8–24 h) and antibody diluent of Ce3D: antibodies 1:100–1:200 for 3–4 days at 34–37 °C.' });
// OPTIClear, UbasM, TDE, FocusClear, Iodixanol, MAX, HyClear, AKS, Seebest
reg({ id: 'opticlear', cat: 'rim', name: 'OPTIClear', full: '20% (w/v) N-methyl-D-glucamine + 25% (w/v) 2,2′-thiodiethanol + 32% (w/v) iohexol in water, pH ≈ 7.5 (n 1.47–1.48)', phase: AQ, ri: 1.475, rho: 1.25, visc: 4, kL: 0.001, cap: 1, hyper: 0.3, fp: 0.0004, size: 1.0, rim: true,
  desc: 'OPTIClear (Lai et al., 2018): RI homogenization for fresh and archival human brain. A 1 mm piece clears in 6 h without delipidation; SDS delipidation first gives more transparency. Reversible in PBST. Iohexol weakens xanthene dyes (fluorescein, Alexa 488): prefer far-red.' });
reg({ id: 'ub1', basic: true, cat: 'delip', name: 'UbasM-1', full: '25% (w/w) meglumine + 25% (w/w) urea + 20% (w/w) 1,3-dimethyl-2-imidazolidinone + 0.2% Triton X-100 (n ≈ 1.45)', phase: AQ, ri: 1.45, rho: 1.13, visc: 2.5, kL: 0.004, cap: 1, kH: 0.01, hyper: 0.8, fp: 0.0003, size: 1.3,
  desc: 'First UbasM reagent (Chen et al., 2017): the amino sugar meglumine helps remove lipids; the tissue swells to about 120–160%. Slices 1–2 h at room temperature, organs 3–5 days at 30 °C.' });
reg({ id: 'ub2', cat: 'rim', name: 'UbasM-2', full: '25% (w/w) urea + 20% (w/w) 1,3-dimethyl-2-imidazolidinone + 40% (w/w) sucrose (n 1.47–1.48)', phase: AQ, ri: 1.475, rho: 1.22, visc: 6, hyper: 0.5, fp: 0.0003, size: 1.05, rim: true,
  desc: 'Second UbasM reagent: after a PBS wash (12 h at 4 °C) the tissue returns to about 95–115% of its size and the RI is matched; 3–5 days at 30 °C for organs. Membranes stay intact, so DiI is kept.' });
reg({ id: 'tde', cat: 'rim', name: 'TDE', full: '2,2′-Thiodiethanol diluted in PBS (v/v): 20, 30, 47, 60, 63, 97%', phase: AQ, concs: [20, 30, 47, 60, 63, 97],
  ri: c => lerp(1.335, 1.521, c), rho: c => lerp(1.005, 1.18, c), visc: c => 1 + 20 * c * c, fp: c => (c > 0.9 ? 0.02 : 0.0002), size: c => 1 - 0.1 * Math.min(1, c / 0.47), rim: c => c >= 0.45,
  desc: 'TDE clearing (Aoyagi et al., 2015; Costantini et al., 2015): a low-viscosity aqueous medium whose RI is set by dilution (47% n ≈ 1.42, 63% n ≈ 1.45, 97% n ≈ 1.52). Stepwise increases limit shrinkage (about 10% linear at 47%); 95–97% TDE quenches fluorescent proteins.' });
reg({ id: 'focusclear', cat: 'rim', name: 'FocusClear', full: 'FocusClear (CelExplorer; proprietary aqueous medium, n ≈ 1.45)', phase: AQ, ri: 1.454, rho: 1.3, visc: 5, fp: 0.0004, size: 0.97, rim: true,
  desc: 'Commercial RI medium described for confocal imaging of thick whole-mount tissue (Liu & Chiang, 2003), later the original CLARITY imaging medium. Small samples clear in minutes to hours; it removes no lipid, so thick lipid-rich tissue stays opaque. The composition is not disclosed and it is expensive; 63% TDE has the same RI.' });
reg({ id: 'iodix', cat: 'rim', name: 'Iodixanol (OptiPrep)', full: 'Iodixanol diluted from the 60% (w/v) OptiPrep stock (n 1.429) in buffer or medium: 10–60%', phase: AQ, concs: [10, 20, 30, 40, 60],
  ri: c => lerp(1.333, 1.429, Math.min(1, c / 0.6)), rho: c => lerp(1.0, 1.32, Math.min(1, c / 0.6)), visc: c => 1 + 10 * c, size: 1.0, rim: c => c >= 0.3,
  desc: 'RI tuning for live specimens (Boothe et al., 2017): non-toxic and iso-osmotic, it lowers the RI mismatch around cells, but at most n ≈ 1.43 it cannot match a fixed tissue in toto.' });
reg({ id: 'imax', cat: 'rim', name: 'iMAX', full: '30% m-xylylenediamine + 40% iodixanol (n 1.47)', phase: AQ, ri: 1.47, rho: 1.25, visc: 3, hyper: 0.6, kH: 0.02, fp: 0.0003, size: 1.0, rim: true, abStrip: true, haz: ['corrosive'],
  desc: 'MAX (2022): single-step MXDA-based RI solution; skin clears in 3 h, brain and liver overnight. No delipidation, so DiI and CM-DiI stay. iMAX loosens antibody–epitope binding: post-fix stained samples first.' });
reg({ id: 'smax', cat: 'rim', name: 'sMAX', full: '30% m-xylylenediamine + 45% sucrose (n 1.47)', phase: AQ, ri: 1.47, rho: 1.22, visc: 4, hyper: 0.6, kH: 0.02, fp: 0.0003, size: 1.0, rim: true, haz: ['corrosive'],
  desc: 'Sucrose version of MAX; the better choice after antibody staining (some quenching: raise the secondary titer).' });
reg({ id: 'hyclear', cat: 'rim', name: 'HyClear', full: '0.78 g/mL hyperbranched polyglycerol (HPG, 1 kDa) + 30% (v/v) DMSO + 6.4 M urea in PBS (n 1.47, 12.7 cP)', phase: AQ, ri: 1.47, rho: 1.25, visc: 12.7, hyper: 0.5, fp: 0.0002, size: 0.97, rim: true,
  desc: 'HyClear (Nasseri et al., 2022): one-step clearing of spheroids and organoids in multiwell plates, imaged after 20 min; whole organs overnight. HPG protects fluorescent proteins from DMSO, urea limits shrinkage.' });
reg({ id: 'aks', cat: 'rim', name: 'AKS', full: '20% (v/v) DMSO + 40% (v/v) TDE + 20% (w/v) D-sorbitol + 0.5 M Tris base in water (pH 10.5, n 1.47)', phase: AQ, ri: 1.47, rho: 1.16, visc: 4, fp: 0.0002, size: 0.93, rim: true, basic: true,
  desc: 'AKS (Shan et al., 2022): ultrafast clearing of slices (100 µm in 2 min, 300 µm in 5 min, 1 mm in 1 h). The slice first shrinks to about 81% (linear) and settles at about 93%. FP signals get brighter; reversible for longitudinal imaging.' });
reg({ id: 'seebest', cat: 'rim', name: 'Seebest', full: '20% (w/v) polyethyleneimine (PEI, MW 600) + 8 M urea, pH adjusted with HCl (typically 8.5)', phase: AQ, ri: 1.44, rho: 1.15, visc: 3, hyper: 0.8, kH: 0.02, fp: 0.0004, size: 1.0, rim: true,
  desc: 'Seebest (2020): detergent-free, pH-adjustable clearing that keeps membranes and lipid ultrastructure (DiI-labeled vessels imaged over 1 mm deep). 37 °C for 1 day; prepare fresh, as urea crystallizes. ZsGreen is stable at pH 7–9 and fades above pH 10. Antibodies do not bind in the solution itself: wash it out first.' });
// InVision
reg({ id: 'dispase', cat: 'delip', name: 'Dispase II', full: '2.5% Dispase II in HBSS (enzymatic digestion of the fresh eye)', phase: AQ, ri: 1.337, rho: 1.01, perm: true, ag: 0.004, size: 1.02,
  desc: 'InVision (2021): 30–45 min at 37 °C on the freshly enucleated eye, before fixation. It digests collagen in sclera and cornea so antibodies can enter the intact eye; longer digestion damages the tissue.' });
// InVision blocking buffer
reg({ id: 'ivblock', cat: 'label', name: 'InVision blocking buffer', full: 'PBS + 2% Triton X-100 + 2% normal donkey serum', phase: AQ, ri: 1.337, rho: 1.01, kL: 0.004, cap: 1, perm: true, block: true,
  desc: 'InVision permeabilization and blocking of the whole eye (1–2 h at room temperature); also the primary antibody diluent (Gurdita et al., 2021).' });
// LiverClear
reg({ id: 'nh4oh', cat: 'bleach', name: '5% Ammonium hydroxide', full: '5% ammonium hydroxide in water (from 25% NH₄OH)', phase: AQ, ri: 1.336, rho: 0.99, kH: 0.03, fp: 0.003, ag: 0.001, basic: true, hood: true, haz: ['corrosive'],
  desc: 'LiverClear decolorization (2022): 24–72 h at 30–37 °C after ETC, changed every 12–24 h; followed by 3% H₂O₂.' });
reg({ id: 'swoff', cat: 'label', name: 'SWITCH-OFF IHC buffer', full: 'PBS + 0.5% BSA + 0.1% Triton X-100 + 0.5 mM SDS (up to 10 mM) + 0.02% NaN₃', phase: AQ, ri: 1.336, rho: 1.01, kL: 0.001, cap: 1, perm: true, block: true, azide: true,
  desc: 'A little SDS keeps antibodies from binding while they spread through the tissue (4–7 days); the SDS-free SWITCH-ON buffer then lets them bind evenly (LiverClear, after Murray et al., 2015).' });
reg({ id: 'swon', cat: 'label', name: 'SWITCH-ON IHC buffer', full: 'PBS + 0.5% BSA + 0.1% Triton X-100 + 0.02% NaN₃ (no SDS)', phase: AQ, ri: 1.336, rho: 1.01, kL: 0.001, cap: 1, wash: true, block: true, azide: true,
  desc: 'Removes the SDS so that the spread antibodies bind: 24 h, then 3 × 2 h washes.' });
// OptiMuS-prime
reg({ id: 'optimusP', cat: 'delip', name: 'OptiMuS-prime', full: '10% (w/v) sodium cholate + 10% (w/v) D-sorbitol + 4 M urea in 100 mM Tris / 0.34 mM EDTA, pH 7.5', phase: AQ, ri: 1.39, rho: 1.09, visc: 1.8, kL: 0.008, cap: 1.2, kH: 0.006, hyper: 0.7, perm: true, fp: 0.0002, size: 1.0,
  desc: 'OptiMuS-prime (Kim et al., 2025): sodium cholate is a non-denaturing detergent with small micelles that wash out easily; urea speeds delipidation without expansion. 37 °C: 1 mm in 18 h, a whole mouse brain in 4–5 days, a rat brain in 7 days.' });
reg({ id: 'optimus', cat: 'rim', name: 'OptiMuS', full: '75% (w/v) Histodenz + 10% (w/v) D-sorbitol + 4 M urea in Tris-EDTA, pH 7.5 (n 1.47)', phase: AQ, ri: 1.47, rho: 1.38, visc: 7, hyper: 0.6, fp: 0.0002, size: 1.0, rim: true,
  desc: 'OptiMuS RI matching solution: 1 h (slices) to 1 day (whole organs) at 37 °C; stored at 4 °C.' });
reg({ id: 'omstain', cat: 'label', name: 'OptiMuS staining buffer', full: 'PBS + 3% BSA + 2% Triton X-100', phase: AQ, ri: 1.338, rho: 1.01, kL: 0.002, cap: 1, perm: true, block: true,
  desc: 'Antibody buffer of OptiMuS-prime (whole organs: primary 4–5 days, secondary 3–4 days at 37 °C, refreshed every 48 h). Human tissue: 2% sodium cholate + 3% BSA instead.' });
// SynAtlas
reg({ id: 'synD', cat: 'delip', name: 'SynAtlas-Delipidation', full: '10% (v/v) 1,2-hexanediol + 24% (w/v) urea in water', phase: AQ, ri: 1.37, rho: 1.05, kL: 0.008, cap: 1.1, kH: 0.006, hyper: 0.6, perm: true, fp: 0.0002, size: 1.02,
  desc: 'SynAtlas low-osmolality delipidation (2026): 24 h at 37 °C for whole organs. 1,2-Hexanediol extracts lipids and urea hydrates proteins; low toxicity.' });
reg({ id: 'synDC', cat: 'delip', name: 'SynAtlas-Decolorization', full: '10% (v/v) 1,2-hexanediol + 24% (w/v) urea + 20% (v/v) N-butyldiethanolamine in water', phase: AQ, ri: 1.40, rho: 1.04, kL: 0.009, cap: 1.1, kH: 0.03, hyper: 0.6, perm: true, fp: 0.0003, size: 1.04, basic: true,
  desc: 'SynAtlas module for heme-rich samples (liver, kidney, spleen, heart, whole body): the amine adds decolorization; 24 h at 37 °C.' });
reg({ id: 'synatlas', cat: 'rim', name: 'SynAtlas', full: '10% (v/v) 1,2-hexanediol + 24% (w/v) urea + 60% (w/v) iohexol in water', phase: AQ, ri: 1.48, rho: 1.33, visc: 5, kL: 0.004, cap: 1, hyper: 0.6, fp: 0.0002, size: 1.0, rim: true,
  desc: 'One-step clearing of sections (100 µm in 2 min, 2 mm in 24 h) and RI matching of whole organs after the delipidation module (a whole brain in 2 days). Brightens YFP; compatible with antibodies, FISH and storage at −80 °C.' });
// MYOCLEAR, FASTClear, FxClear, ACT
reg({ id: 'glyc88', cat: 'rim', name: '88% Glycerol', full: '88% glycerol in water', phase: AQ, ri: 1.458, rho: 1.23, visc: 8, size: 0.93, rim: true,
  desc: 'MYOCLEAR RI matching (Williams et al., 2019): at least 24 h at room temperature, after the detergent has been washed out with distilled water.' });
reg({ id: 'sorb70', cat: 'rim', name: '70% Sorbitol', full: '70% (w/v) D-sorbitol in 0.1 M phosphate buffer', phase: AQ, ri: 1.42, rho: 1.26, visc: 6, size: 0.96, rim: true,
  desc: 'FASTClear RI matching for samples that became transparent during SDS delipidation (the alternative is 47% TDE).' });
reg({ id: 'etcfx', cat: 'gel', name: 'ETC (hydrogel-free)', full: 'Electrophoretic clearing of PFA-fixed tissue in 2% SDS + 200 mM boric acid, pH 8.5 (1.2 A, 37 °C; FxClear)', phase: 'proc',
  desc: 'FxClear (Choi et al., 2019): no acrylamide. PFA cross-links alone hold the tissue at the lower SDS concentration; 3 h for a 1 mm slice, 12 h for an embryo, 28 h for a whole brain. Expands less than ACT.' });
reg({ id: 'cubicmount', cat: 'rim', name: 'CUBIC-mount', full: '50% (w/v) sucrose + 25% (w/v) urea + 25% (w/v) Quadrol', phase: AQ, ri: 1.48, rho: 1.25, visc: 8, fp: 0.0003, size: 1.0, rim: true,
  desc: 'RI matching after ACT or FxClear (Lee et al., 2016; Choi et al., 2019): the SDS-induced swelling returns to the original size.' });
// FLASH
reg({ id: 'flash2', cat: 'delip', name: 'FLASH Reagent 2', full: '250 g/L urea + 80 g/L Zwittergent 3-10 in 200 mM borate, pH 7', phase: AQ, ri: 1.385, rho: 1.07, kL: 0.006, cap: 1, hyper: 0.6, perm: true, fp: 0.004, size: 1.08,
  desc: 'FLASH antigen retrieval for embryos, embryonic organs and subcellular imaging (Messal et al., 2021): 1 h at room temperature, then overnight at 54 °C (up to 24 h). Adult organs use Reagent 1 (4% SDS in 200 mM borate, at most 16 h).' });
reg({ id: 'flashblock', cat: 'label', name: 'FLASH blocking buffer', full: 'PBT (PBS + 0.2% Triton X-100) + 10% FBS + 1% BSA + 5% DMSO + 0.02% NaN₃, filtered', phase: AQ, ri: 1.34, rho: 1.01, kL: 0.0015, cap: 1, perm: true, block: true, azide: true,
  desc: 'FLASH blocking (≥ 1 h at RT) and antibody diluent: antibodies about 1:100 for at least 2 nights at room temperature on a nutator.' });
reg({ id: 'msal', cat: 'rim', name: 'Methyl salicylate', full: 'Methyl salicylate in methanol: 25, 50, 75, 100% (FLASH)', phase: 'hyd', concs: [25, 50, 75, 100],
  comp: c => ({ w: 0, a: 1 - c, h: c }), ri: c => lerp(1.329, 1.536, c), rho: c => lerp(0.79, 1.17, c), visc: 2, kL: 0.12, cap: 0.6, fp: 0.15, size: 0.9, rim: c => c > 0.95, hood: true, haz: ['harmful'],
  desc: 'FLASH clearing: 30 min per step from 100% methanol until the sample sinks (n 1.536). Keep cleared samples at room temperature in the dark; cold makes them cloudy. Quenches fluorescent proteins.' });
// PAA/PSS, HEMA-AAm, See-Star
reg({ id: 'hydrogelSS', cat: 'gel', name: 'PAA/PSS monomer', full: '0.56 M acrylamide and/or sodium styrenesulfonate + bis-acrylamide / divinylbenzenesulfonate cross-linkers + 7.7 mM VA-044 + 4% PFA in PBS', phase: AQ, hood: true, ri: 1.35, rho: 1.03, visc: 2, gel: true, ssGel: true, fixer: true, haz: ['toxic'],
  desc: 'One-shot double-network hydrogel (2019): 4 °C for 24 h, then 37 °C for 24 h. The anionic styrenesulfonate network swells strongly and opens the pores, so SDS removes lipids faster than in an acrylamide-only gel.' });
reg({ id: 'eglycol', cat: 'rim', name: 'Ethylene glycol', full: 'Ethylene glycol, neat (n 1.431)', phase: AQ, ri: 1.431, rho: 1.11, visc: 16, size: 0.95, rim: true, haz: ['harmful'],
  desc: 'Final RI adjustment of the PAA/PSS-cleared tumor slices (1 h).' });
reg({ id: 'atptde', cat: 'rim', name: 'Antipyrine / TDE solution', full: 'Antipyrine : 2,2′-thiodiethanol : water ≈ 35 : 45 : 20 (w/w)', phase: AQ, ri: 1.505, rho: 1.18, visc: 10, fp: 0.0004, size: 0.97, rim: true, hood: true,
  desc: 'HEMA-AAm protocol (2025): stained tissue is cleared in it for 24 h at 37 °C. Keep the water content at 20–25% and the room humidity below 60%. TDE is volatile and irritating: fume hood.' });
reg({ id: 'hemaaam', cat: 'rim', name: 'HEMA-AAm embedding', full: 'Prepolymer: HEMA : PEGDA 700 (15:1 mol) + acrylamide in the antipyrine/TDE solution, + VA-044; 37 °C for 24 h', phase: AQ, ri: 1.505, rho: 1.2, visc: 12, fp: 0.0004, size: 0.97, rim: true, embed: true, haz: ['toxic', 'sensitizer'],
  desc: 'Polymerizes into a tough, high-RI copolymer around and through the cleared tissue (tissue–gel co-clearing); the block can be imaged in 3D and then cryosectioned.' });
reg({ id: 'seestarfix', cat: 'fix', name: 'See-Star fixative', full: '4% PFA + 30% acrylamide in 3× PBS (no initiator)', phase: AQ, hood: true, ri: 1.39, rho: 1.06, fixer: true, haz: ['toxic'],
  desc: 'See-Star fixation (Clarke et al., 2024): overnight at 4 °C. The high acrylamide concentration binds into the proteins and keeps fragile, calcified animals intact through decalcification.' });

const concLabel = (rid, conc) => {
  if (conc == null) return '';
  if (rid === 'fructose' && conc === 115) return 'SeeDB';
  if (rid === 'rtf') return 'R' + conc;
  if (rid === 'seedb2') return conc === 150 ? 'SeeDB2S' : conc === 100 ? 'SeeDB2G' : conc === 50 ? '1/2' : '1/3';
  if (rid === 'formpeg') return conc === 25 ? '25%/10%' : '50%/20%';
  if (['cubicL', 'cubicR', 'cubicRM', 'cubic1', 'cubic2', 'cubicQ', 'cubicRN', 'fbhri'].includes(rid)) return conc === 100 ? '' : conc + '%';
  if (rid === 'scaleS') return 'S' + conc;
  return conc + '%';
};
const stepLabel = s => {
  const r = R[s.rid]; const cl = concLabel(s.rid, s.conc);
  if (s.rid === 'fructose' && s.conc === 115) return 'SeeDB';
  if (s.rid === 'seedb2' && cl.startsWith('SeeDB2')) return cl;
  if (s.rid === 'seedb2' || s.rid === 'rtf') return `${r.name} ${cl}`;
  if (s.rid === 'scaleS') return 'ScaleS' + s.conc;
  return (cl ? cl + ' ' : '') + r.name;
};

/* ---------- Antibody panel ---------- */
const HOSTS = { tavsan: 'Rabbit', fare: 'Mouse', tavuk: 'Chicken', keci: 'Goat', sican: 'Rat', koyun: 'Sheep' };
// goat and sheep IgG are closely related: anti-goat secondaries bind sheep IgG and the reverse
const IGFAM = { koyun: 'keci' };
const igFam = h => IGFAM[h] || h;
const sameIg = (a, b) => a === b || igFam(a) === igFam(b);
const RAISED = { esek: 'Donkey', keci: 'Goat' };
const notOrg = ALLTIS.filter(x => x !== 'organoid');
// Examples come from: wildDISCO protocol (Nat Protoc 2026, Table 1); Mai et al., 2024 (Nat Biotechnol); uDISCO (Pan et al., 2016);
// Kirst et al., 2020 (Cell); multiwell CUBIC (Nat Protoc 2024); Habart et al., 2023 (STAR Protoc, iDISCO+).
const HYPO = ['mouse_brain', 'rat_brain', 'brain_slice', 'thin_slice', 'human_block'];
const LYMPH = ['kidney', 'liver', 'heart', 'adipose', 'embryo', 'whole_body'];
const ORGANS = ['eye', 'kidney', 'liver', 'heart', 'femur', 'adipose', 'whole_body'];
const asFibers = Object.fromEntries(ORGANS.map(x => [x, 'fibers']));
// sources of the antibody examples (each entry below was checked against the text of its source)
const AB_SRC = {
  wild26: 'Mai et al., 2026, Nat Protoc 21:4939, Table 1 (wildDISCO, whole mouse)',
  kirst: 'Kirst et al., 2020, Cell 180:780 (iDISCO+, whole mouse brain)',
  udisco: 'Pan et al., 2016, Nat Methods 13:859 (uDISCO)',
  akiyama: 'Akiyama et al., 2025, Nat Protoc 20:967 (CUBIC in multiwell plates; amounts per mouse brain in 500 µL)',
  habart: 'Habart et al., 2023, STAR Protoc 4:101968 (iDISCO+, mouse brain)',
  ez: 'Hsu et al., 2022, eLife 11:e77419 (EZ Clear)',
  cai: 'Cai et al., 2019, Nat Neurosci 22:317 (vDISCO)',
  gurdita: 'Gurdita et al., 2021, iScience 24:102905 (InVision, intact mouse eye)',
  phillips: 'Phillips et al., 2016, Sci Rep 6:26013 (passive CLARITY, 250 µm mouse cerebellum slices)',
  chuang: 'Chuang et al., 2021, eNeuro 8:ENEURO.0342-20.2020 (CUBIC, E12.5–E14.5 mouse embryos)',
  neckel: 'Neckel et al., 2016, Sci Rep 6:34331 (CLARITY/PACT, mouse intestine)',
  fuller: 'Fuller-Jackson et al., 2021, eNeuro 8:ENEURO.0364-21.2021 (iDISCO, intact adult rat spinal cord)',
  sowoidnich: 'Sowoidnich et al., 2026, Acta Neuropathol Commun 14:182 (RapiClear 1.49, whole P4 mouse spinal cord)',
  caputi: 'Caputi et al., 2026, Poult Sci 105:107669 (Ce3D, full-thickness chicken intestine)',
  bossolani: 'Bossolani et al., 2019, Neurogastroenterol Motil 31:e13560 (Ce3D, mouse ileum)',
  idisco: 'Renier lab, iDISCO validated-antibody list (idisco.info; methanol protocol)',
};
const TARGETS = [
  { grp: 'Neurons', id: 'neun', name: 'NeuN', desc: 'Neuronal nuclei', where: [...NEURAL, 'organoid', 'embryo'], pattern: 'nuclei', abs: [{ h: 'Mouse', v: 'Merck', clone: 'A60', dil: '7.5 µg per brain', src: 'akiyama', note: 'Pre-mixed with an Fcγ-specific Fab secondary (Jackson ImmunoResearch) at 2/3 of the primary amount; a mouse primary on mouse tissue needs this Fab approach.' }, { h: 'Mouse', v: 'Merck', clone: 'A60', dil: 'not given (antibody failed)', src: 'habart', note: 'No staining after the methanol pretreatment of iDISCO+.' }] },
  { grp: 'Neurons', id: 'tubb3', name: 'βIII-tubulin (Tuj1)', desc: 'Neurons and their axons', where: ALLTIS, pattern: 'neurons', patternBy: asFibers, abs: [{ h: 'Mouse', v: 'BioLegend', dil: '1:5,000', src: 'wild26', note: 'Alexa Fluor 647 conjugate.' }, { h: 'Rabbit', v: 'Abcam', dil: '1:5,000', src: 'wild26', note: 'Alexa Fluor 647 conjugate.' }, { h: 'Rabbit', v: 'Abcam', dil: '1:200', src: 'ez' }] },
  { grp: 'Neurons', id: 'huc', name: 'HuC/D', desc: 'Pan-neuronal (cell bodies)', where: [...NEURAL, 'organoid', 'embryo', 'eye'], pattern: 'cells', abs: [{ h: 'Mouse', v: 'Molecular Probes', dil: '1:50', src: 'neckel', note: 'Enteric neurons in cleared mouse intestine: 37 °C for up to 1 week, fresh antibody added after 4 days.' }] },
  { grp: 'Neurons', id: 'pgp95', name: 'PGP9.5', desc: 'Pan-neuronal; nerve fibers in organs', where: ALLTIS, pattern: 'neurons', patternBy: asFibers, abs: [{ h: 'Rabbit', v: 'Abcam', dil: '1:10,000', src: 'wild26' }] },
  { grp: 'Neurons', id: 'calb', name: 'Calbindin', desc: 'Purkinje cells', where: [...NEURAL, 'embryo'], pattern: 'purkinje', abs: [{ h: 'Mouse IgG1', v: 'Swant', dil: '1:100', src: 'phillips' }] },
  { grp: 'Neurons', id: 'pv', name: 'Parvalbumin', desc: 'Interneurons, Purkinje cells', where: [...NEURAL], pattern: 'cells', abs: [{ h: 'Rabbit', v: 'Abcam', clone: 'EPR13091', dil: '1.0 µg per brain', src: 'akiyama', note: 'Pre-mixed with an Fc-specific anti-rabbit Fab secondary (Jackson ImmunoResearch) at 2/3 of the primary amount.' }, { h: 'Mouse IgG1', v: 'Swant', dil: '1:100', src: 'phillips' }, { v: 'Swant', dil: '1:100 (adult brain)', src: 'idisco' }] },
  { grp: 'Neurons', id: 'th', name: 'TH', desc: 'Tyrosine hydroxylase, catecholaminergic fibers', where: [...NEURAL, 'heart', 'kidney', 'embryo', 'adipose', 'eye', 'whole_body'], pattern: 'fibers', abs: [{ h: 'Rabbit', v: 'Millipore', dil: '1:10,000', src: 'wild26' }, { v: 'Millipore', dil: '1:1,000 to 1:100', src: 'idisco' }] },
  { grp: 'Neurons', id: 'chat', name: 'ChAT', desc: 'Cholinergic neurons (motor neurons, basal forebrain)', where: ['mouse_brain', 'rat_brain', 'brain_slice', 'thin_slice', 'spinal_cord', 'human_block'], pattern: 'sparse', abs: [{ h: 'Goat', v: 'Millipore', dil: '1:500', src: 'fuller', note: '10 days at 37 °C with 0.1% saponin; cleared with DBE and imaged in ethyl cinnamate.' }, { h: 'Goat', v: 'Millipore', dil: '1:100', src: 'sowoidnich', note: '4 days at 4 °C. Host inferred from the anti-goat secondary.' }] },
  { grp: 'Neurons', id: 'nnos', name: 'nNOS', desc: 'Nitrergic neurons; cerebellar granule and basket cells', where: [...NEURAL], pattern: 'sparse', patternBy: { cerebellum: 'dense' }, abs: [{ h: 'Rabbit', v: 'Invitrogen', dil: '1:100', src: 'caputi', note: 'Stained before Ce3D clearing. Host inferred from the anti-rabbit secondary.' }, { h: 'Goat', v: 'Abcam', dil: '1:1,000', src: 'bossolani', note: 'Reported as compatible with Ce3D; images not shown.' }] },
  { grp: 'Neurons', id: 'oxt', name: 'Oxytocin', desc: 'Magnocellular neurons of the PVN and SON', where: HYPO, pattern: 'sparse', abs: [{ h: 'Rabbit', v: 'Phoenix Pharmaceuticals', dil: '1:400', src: 'habart' }, { h: 'Mouse', v: 'Merck Millipore', clone: 'PS38', dil: '1:500', src: 'habart', note: 'Against oxytocin-neurophysin I.' }, { h: 'Rabbit', v: 'Immunostar', dil: 'not given in the paper', src: 'habart', note: 'Listed as validated for iDISCO+.' }, { h: 'Rabbit', v: 'Merck', dil: 'not given in the paper', src: 'habart', note: 'Low signal.' }] },
  { grp: 'Neurons', id: 'avp', name: 'Vasopressin', desc: 'Magnocellular neurons of the PVN, SON and SCN', where: HYPO, pattern: 'sparse', abs: [{ h: 'Rabbit', v: 'Phoenix Pharmaceuticals', dil: '1:400', src: 'habart' }, { h: 'Mouse', v: 'Merck Millipore', clone: 'PS41', dil: '1:500', src: 'habart', note: 'Against vasopressin-neurophysin II.' }, { h: 'Rabbit', v: 'Immunostar', dil: 'not given in the paper', src: 'habart', note: 'Listed as validated for iDISCO+.' }] },
  { grp: 'Neurons', id: 'cfos', name: 'c-Fos', desc: 'Activity-dependent nuclei', where: [...NEURAL, 'organoid'], pattern: 'sparse', abs: [{ h: 'Mouse', v: 'Abcam', clone: '2H2', dil: '1.0 µg per brain', src: 'akiyama', note: 'Pre-mixed with an Fcγ-specific Fab secondary (Jackson ImmunoResearch) at 2/3 of the primary amount; a mouse primary on mouse tissue needs this Fab approach.' }, { v: 'Santa Cruz', dil: '1:200', src: 'idisco' }] },
  { grp: 'Neurons', id: 'syn1', name: 'Synapsin 1', desc: 'Presynaptic terminals', where: ALLTIS, pattern: 'puncta', abs: [{ h: 'Rabbit', v: 'Cell Signaling', dil: '1:10,000', src: 'wild26' }] },
  { grp: 'Neurons', id: 'periph', name: 'Peripherin', desc: 'Peripheral neurons and their axons', where: ['spinal_cord', 'kidney', 'liver', 'heart', 'femur', 'adipose', 'embryo', 'whole_body'], pattern: 'fibers', abs: [{ h: 'Rabbit', v: 'Merck Millipore', dil: '1:5,000', src: 'wild26' }] },
  { grp: 'Neurons', id: 'cgrp', name: 'CGRP', desc: 'Peptidergic sensory nerve fibers', where: notOrg, pattern: 'fibers', abs: [{ h: 'Goat', v: 'Abcam', dil: '1:5,000', src: 'wild26' }] },
  { grp: 'Neurons', id: 'gap43', name: 'GAP43', desc: 'Growing and regenerating axons', where: [...NEURAL, 'organoid', 'embryo', 'eye'], pattern: 'fibers', abs: [{ h: 'Rabbit', v: 'Novus Biologicals', dil: '1:5,000', src: 'wild26' }] },
  { grp: 'Neurons', id: 'brn3a', name: 'Brn3a', desc: 'Retinal ganglion cells', where: ['eye', 'embryo'], pattern: 'nuclei', abs: [{ h: 'Goat', v: 'Santa Cruz', dil: '1:100', src: 'gurdita', note: 'Stained retinal ganglion cells in the intact eye.' }] },
  { grp: 'Axons and myelin', id: 'nfm', name: 'Neurofilament-M', desc: 'Axons of mature neurons', where: ALLTIS, pattern: 'fibers', abs: [{ h: 'Rabbit', v: 'Covance', dil: '1:5,000', src: 'wild26' }, { v: 'Covance', dil: '1:200 (embryos)', src: 'idisco', note: 'Now sold by BioLegend.' }] },
  { grp: 'Axons and myelin', id: 'mbp', name: 'MBP', desc: 'Myelin', where: [...NEURAL], pattern: 'tracts', abs: [{ h: 'Rat', v: 'Sigma-Aldrich', dil: '1:5,000', src: 'wild26', note: 'A rat primary is not used on rat tissue.' }] },
  { grp: 'Glia', id: 'gfap', name: 'GFAP', desc: 'Astrocytes', where: [...NEURAL, 'organoid', 'eye'], pattern: 'astro', abs: [{ h: 'Rabbit', v: 'Dako', dil: '1:350', src: 'udisco' }, { h: 'Rat', v: 'Invitrogen', dil: '1:200', src: 'ez' }] },
  { grp: 'Glia', id: 'iba1', name: 'Iba1', desc: 'Microglia and macrophages', where: notOrg, pattern: 'micro', abs: [{ h: 'Rabbit', v: 'Wako', dil: '1:350', src: 'udisco' }, { h: 'Rabbit', v: 'FUJIFILM Wako', dil: '1:10,000', src: 'wild26' }, { v: 'Wako', dil: '1:200 (adult brain)', src: 'idisco' }] },
  { grp: 'Glia', id: 's100b', name: 'S100β', desc: 'Astrocytes and Schwann cells', where: notOrg, pattern: 'astro', patternBy: asFibers, abs: [{ h: 'Rabbit', v: 'Abcam', dil: '1:5,000', src: 'wild26' }] },
  { grp: 'Glia', id: 'vim', name: 'Vimentin', desc: 'Radial glia, reactive astrocytes, endothelium, mesenchymal cells', where: ALLTIS, pattern: 'cells', abs: [{ v: 'Chromotek', dil: 'not given in the main text', src: 'cai', note: 'Atto 488 anti-vimentin nanobooster.' }] },
  { grp: 'Vessels', id: 'cd31', name: 'CD31', desc: 'Endothelium, vessels', where: notOrg, pattern: 'vessels', abs: [{ h: 'Goat', v: 'R&D Systems', dil: '1:300', src: 'kirst' }, { h: 'Goat', v: 'R&D Systems', dil: '10 µg per brain', src: 'akiyama' }, { h: 'Rat', v: 'BD Biosciences', dil: '1:200', src: 'ez' }] },
  { grp: 'Vessels', id: 'podxl', name: 'Podocalyxin', desc: 'Endothelium, capillaries', where: notOrg, pattern: 'vessels', abs: [{ h: 'Goat', v: 'R&D Systems', dil: '1:1,500', src: 'kirst' }, { h: 'Rat', v: 'R&D Systems', dil: '1:1,000', src: 'kirst' }] },
  { grp: 'Vessels', id: 'col4', name: 'Collagen IV', desc: 'Basement membrane, vessels', where: notOrg, pattern: 'vessels', abs: [{ h: 'Goat', v: 'SouthernBiotech', dil: '1:650', src: 'udisco' }, { h: 'Rabbit', v: 'Abcam', dil: '1:5,000', src: 'wild26' }] },
  { grp: 'Vessels', id: 'asma', name: 'α-SMA', desc: 'Smooth muscle, arterioles', where: notOrg, pattern: 'arteries', abs: [{ h: 'Goat', v: 'Abcam', dil: '1:1,500', src: 'kirst' }, { h: 'Rabbit', v: 'Abcam', dil: '1:1,000', src: 'kirst' }, { h: 'Rabbit', v: 'Abcam', dil: '1:5,000', src: 'wild26' }, { h: 'Mouse', v: 'Sigma-Aldrich', dil: '2.0 µg per brain', src: 'akiyama', note: 'Pre-mixed with an Fcγ-specific Fab secondary (Jackson ImmunoResearch) at 2/3 of the primary amount.' }, { h: 'Mouse', v: 'Sigma-Aldrich', dil: '1:200', src: 'ez', note: 'Cy3 conjugate.' }] },
  { grp: 'Lymphatics', id: 'lyve1', name: 'LYVE-1', desc: 'Lymphatic vessels; also liver sinusoids', where: LYMPH, pattern: 'vessels', abs: [{ h: 'Rat', v: 'Thermo Fisher', dil: '1:10,000', src: 'wild26', note: 'A rat primary is not used on rat tissue.' }] },
  { grp: 'Lymphatics', id: 'pdpn', name: 'Podoplanin', desc: 'Lymphatic endothelium; also kidney podocytes', where: LYMPH, pattern: 'vessels', abs: [{ h: 'Rabbit', v: 'Thermo Fisher', dil: '1:5,000', src: 'wild26' }] },
  { grp: 'Lymphatics', id: 'prox1', name: 'Prox1', desc: 'Lymphatic endothelial nuclei; also dentate gyrus granule cells', where: [...LYMPH, ...HYPO], pattern: 'nuclei', abs: [{ h: 'Rabbit', v: 'Abcam', dil: '1:5,000', src: 'wild26' }, { h: 'Rabbit', v: 'Millipore', dil: '1:5,000', src: 'wild26' }] },
  { grp: 'Immune cells', id: 'cd45', name: 'CD45', desc: 'All leukocytes', where: notOrg, pattern: 'sparse', abs: [{ h: 'Rabbit', v: 'Abcam', dil: '1:5,000', src: 'wild26' }, { h: 'Rat', v: 'BD Biosciences', dil: '1:5,000', src: 'wild26' }] },
  { grp: 'Immune cells', id: 'cd68', name: 'CD68', desc: 'Macrophages', where: notOrg, pattern: 'cells', abs: [{ h: 'Rabbit', v: 'Abcam', dil: '1:5,000', src: 'wild26' }] },
  { grp: 'Immune cells', id: 'cd3', name: 'CD3', desc: 'T cells', where: notOrg, pattern: 'sparse', abs: [{ h: 'Rabbit', v: 'Abcam', dil: '1:5,000', src: 'wild26', note: 'The source lists two different rabbit antibodies from this supplier.' }] },
  { grp: 'Immune cells', id: 'cd8', name: 'CD8', desc: 'Cytotoxic T cells', where: notOrg, pattern: 'sparse', abs: [{ h: 'Rabbit', v: 'Thermo Fisher', dil: '1:5,000', src: 'wild26' }] },
  { grp: 'Immune cells', id: 'cd19', name: 'CD19', desc: 'B cells', where: notOrg, pattern: 'sparse', abs: [{ h: 'Rat', v: 'Thermo Fisher', dil: '1:5,000', src: 'wild26' }] },
  { grp: 'Proliferation and stem cells', id: 'ki67', name: 'Ki-67', desc: 'Proliferating cells', where: ALLTIS, pattern: 'sparse', patternBy: { organoid: 'nuclei', embryo: 'nuclei' }, abs: [{ h: 'Rabbit', v: 'Abcam', dil: '1:10,000', src: 'wild26' }] },
  { grp: 'Proliferation and stem cells', id: 'sox2', name: 'Sox2', desc: 'Neural stem and progenitor cells; also astrocytes', where: [...NEURAL, 'organoid', 'embryo', 'eye'], pattern: 'sparse', patternBy: { organoid: 'nuclei', embryo: 'nuclei' }, abs: [{ h: 'Rabbit', v: 'Cell Signaling', dil: '1:5,000', src: 'wild26' }, { v: 'Cell Signaling', dil: '1:500 (adult brain); 1:1,000 (E12 embryos)', src: 'idisco' }] },
  { grp: 'Proliferation and stem cells', id: 'pax6', name: 'Pax6', desc: 'Neural progenitors; retina; cerebellar granule cells', where: [...NEURAL, 'organoid', 'embryo', 'eye'], pattern: 'sparse', patternBy: { organoid: 'nuclei', embryo: 'nuclei', cerebellum: 'dense' }, abs: [{ h: 'Rabbit', v: 'Eurogentec (as listed)', dil: '1:100', src: 'chuang', note: 'The same antibody is now sold by BioLegend; the dilution is from the antibody table of the paper.' }] },
  { grp: 'Proliferation and stem cells', id: 'nestin', name: 'Nestin', desc: 'Neural progenitors (radial glia fibers)', where: [...NEURAL, 'organoid', 'embryo'], pattern: 'sparse', patternBy: { organoid: 'fibers', embryo: 'fibers' }, abs: [{ h: 'Mouse', v: 'Santa Cruz', dil: '1:5,000', src: 'wild26' }] },
  { grp: 'Fluorescent protein boost', id: 'agfp', name: 'anti-GFP', desc: 'Boosts endogenous GFP', where: [], fpBoost: 'gfp', pattern: 'neurons', abs: [{ h: 'Rabbit', v: 'Invitrogen', dil: '1:500', src: 'udisco', note: 'Alexa Fluor 647 conjugate.' }, { v: 'Aves', dil: '1:2,000 for sparse AAV-GFP (depends on expression)', src: 'idisco' }] },
  { grp: 'Fluorescent protein boost', id: 'arfp', name: 'anti-RFP', desc: 'Boosts endogenous tdTomato', where: [], fpBoost: 'tdt', pattern: 'neurons', abs: [{ v: 'Rockland', dil: '1:1,000 to 1:200 (depends on expression)', src: 'idisco', note: 'Detects tdTomato and mCherry.' }] },
];
const TARGET = Object.fromEntries(TARGETS.map(t => [t.id, t]));
// RNA targets for in situ HCR (TRISCO: Li et al., 2026, Nat Protoc; Kanatani et al., 2024)
const BRAIN = ['mouse_brain', 'rat_brain', 'brain_slice', 'thin_slice', 'human_block', 'embryo'];
const RNAS = [
  { id: 'slc17a7', name: 'Slc17a7 (Vglut1)', desc: 'glutamatergic neurons', where: [...BRAIN, 'cerebellum'], pattern: 'cells' },
  { id: 'gad1', name: 'Gad1', desc: 'GABAergic neurons', where: [...NEURAL, 'embryo', 'organoid'], pattern: 'cells' },
  { id: 'th', name: 'Th', desc: 'catecholaminergic neurons', where: BRAIN, pattern: 'sparse' },
  { id: 'slc6a3', name: 'Slc6a3 (Dat)', desc: 'midbrain dopaminergic neurons', where: BRAIN, pattern: 'sparse' },
  { id: 'slc6a4', name: 'Slc6a4 (Sert)', desc: 'serotonergic raphe neurons', where: BRAIN, pattern: 'sparse' },
  { id: 'fos', name: 'Fos', desc: 'activity-induced immediate early gene', where: [...NEURAL, 'organoid'], pattern: 'sparse' },
  { id: 'pecam1', name: 'Pecam1', desc: 'endothelial cells', where: ALLTIS.filter(x => x !== 'organoid'), pattern: 'vessels' },
  { id: 'actb', name: 'Actb', desc: 'housekeeping transcript, all cells', where: ALLTIS, pattern: 'dense' },
];
const RNA = Object.fromEntries(RNAS.map(t => [t.id, t]));
const INITIATORS = ['B1', 'B2', 'B3', 'B4', 'B5'];
const FLUORS = [
  { id: 'af488', name: 'Alexa Fluor 488', ch: '488', em: 519 },
  { id: 'af546', name: 'Alexa Fluor 546', ch: '561', em: 573 },
  { id: 'af555', name: 'Alexa Fluor 555', ch: '561', em: 565 },
  { id: 'cy3', name: 'Cy3', ch: '561', em: 570 },
  { id: 'af568', name: 'Alexa Fluor 568', ch: '561', em: 603 },
  { id: 'af594', name: 'Alexa Fluor 594', ch: '594', em: 617 },
  { id: 'af647', name: 'Alexa Fluor 647', ch: '640', em: 668 },
  { id: 'cy5', name: 'Cy5', ch: '640', em: 666 },
  { id: 'af790', name: 'Alexa Fluor 790', ch: '785', em: 814 },
  { id: 'af350', name: 'Alexa Fluor 350', ch: '405', em: 442, secOnly: true },
];
const DYES = [
  { id: 'dapi', name: 'DAPI', ch: '405', em: 461, pattern: 'dense' },
  { id: 'sytox', name: 'SYTOX Green', ch: '488', em: 523, pattern: 'dense' },
  { id: 'diyo1', name: 'DIYO-1', ch: '488', em: 509, pattern: 'dense' },
  { id: 'pi', name: 'Propidium iodide (PI)', ch: '594', em: 617, pattern: 'dense' },
  { id: 'topro3', name: 'TO-PRO-3', ch: '640', em: 661, pattern: 'dense' },
  { id: 'lectin', name: 'Lectin–DyLight 649', ch: '640', em: 670, pattern: 'vessels', vascular: true },
  { id: 'dextran', name: 'Dextran–Texas Red', ch: '594', em: 615, pattern: 'vessels', vascular: true },
  { id: 'wga', name: 'WGA–Alexa 594 (perfused)', ch: '594', em: 617, pattern: 'vessels', vascular: true },
  { id: 'evans', name: 'Evans blue (perfused)', ch: '640', em: 680, pattern: 'arteries', vascular: true },
  { id: 'draq5', name: 'DRAQ5', ch: '640', em: 697, pattern: 'dense' },
  { id: 'reddot2', name: 'RedDot 2', ch: '640', em: 694, pattern: 'dense' },
  { id: 'syto16', name: 'SYTO 16', ch: '488', em: 518, pattern: 'dense' },
  { id: 'alizarin', name: 'Alizarin red S (calcium)', ch: '561', em: 610, pattern: 'puncta', calcium: true },
  { id: 'dii', name: 'DiI (lipophilic tracer)', ch: '561', em: 565, pattern: 'fibers', lipophilic: true },
  { id: 'diiv', name: 'DiI vessel painting (perfused)', ch: '561', em: 565, pattern: 'vessels', lipophilic: true, vascular: true },
  { id: 'fitcdex', name: 'FITC-dextran (i.v.)', ch: '488', em: 520, pattern: 'vessels', vascular: true },
  { id: 'ao', name: 'Acridine orange (MASH)', ch: '488', em: 525, pattern: 'cells' },
  { id: 'nr', name: 'Neutral red (MASH)', ch: '561', em: 640, pattern: 'cells' },
  { id: 'mb', name: 'Methylene blue (MASH)', ch: '640', em: 690, pattern: 'cells' },
  { id: 'mg', name: 'Methyl green (MASH)', ch: '640', em: 677, pattern: 'dense' },
  { id: 'bgt', name: 'α-Bungarotoxin–Alexa 647 (synapses)', ch: '640', em: 668, pattern: 'puncta' },
  { id: 'hoechst', name: 'Hoechst 33342', ch: '405', em: 461, pattern: 'dense' },
];
const FPS = { gfp: { id: 'gfp', name: 'GFP (endogenous)', ch: '488', em: 509 }, tdt: { id: 'tdt', name: 'tdTomato (endogenous)', ch: '561', em: 581 } };
const FLUOR = Object.fromEntries([...FLUORS, ...DYES, FPS.gfp, FPS.tdt, { id: 'atto647n', name: 'Atto 647N (nanobody)', ch: '640', em: 664 },
  { id: 'atto594', name: 'Atto 594 (nanobody)', ch: '594', em: 627 }, { id: 'atto488', name: 'Atto 488 (nanobody)', ch: '488', em: 523 }].map(f => [f.id, f]));
// nanobody boosters tested with vDISCO (Cai et al., 2023, Nat Protoc 18:1197, Table 1): k = relative brightness, pen = relative core penetration
const NANOBODIES = [
  { id: 'gba647n', fp: 'gfp', name: 'GFP-Booster Atto 647N (Chromotek)', fid: 'atto647n', k: 1, pen: 1, note: 'Very bright, good penetration; the standard vDISCO booster. Mouse brain 1:500–1:700 (1.1–1.8 µg/mL), whole mouse 1:7,000 (0.08–0.14 µg/mL).' },
  { id: 'gb2af647', fp: 'gfp', name: 'GFP-Booster Alexa Fluor 647 (Chromotek)', fid: 'af647', k: 1, pen: 1, note: 'Bright, good penetration in passive mild-vDISCO. Mouse brain 1:400–1:800 (0.6–2.5 µg/mL).' },
  { id: 'n0304', fp: 'gfp', name: 'FluoTag-X4 anti-GFP Alexa Fluor 647 (NanoTag)', fid: 'af647', k: 1, pen: 0.75, note: 'Very bright; incubate more than 30% longer than with the Chromotek boosters. Mouse brain 1:300–1:500 (stock 1.25 µM).' },
  { id: 'gba594', fp: 'gfp', name: 'GFP-Booster Atto 594 (Chromotek)', fid: 'atto594', k: 0.95, pen: 1, note: 'Bright, good penetration. Mouse brain 1:500–1:700 (1.1–1.8 µg/mL).' },
  { id: 'gba488', fp: 'gfp', name: 'GFP-Booster Atto 488 (Chromotek)', fid: 'atto488', k: 0.3, pen: 1, note: 'Very weak signal in the mouse brain in the vDISCO tests. Mouse brain 1:500–1:700.' },
  { id: 'rba647n', fp: 'tdt', name: 'RFP-Booster Atto 647N (Chromotek)', fid: 'atto647n', k: 1, pen: 1, note: 'Bright, good penetration (whole mouse). Mouse brain 1:500–1:700, whole mouse 1:7,000.' },
  { id: 'rba594', fp: 'tdt', name: 'RFP-Booster Atto 594 (Chromotek)', fid: 'atto594', k: 1, pen: 1, note: 'Bright, good penetration (whole mouse). Mouse brain 1:500–1:700, whole mouse 1:7,000.' },
];
const NB = Object.fromEntries(NANOBODIES.map(n => [n.id, n]));
const CH_COLOR = { '405': '#6f8dff', '488': '#4ade80', '561': '#fbbf24', '594': '#fb7185', '640': '#e879f9', '785': '#a78bfa' };
const CH_NAME = { '405': '405 nm', '488': '488 nm', '561': '561 nm', '594': '594 nm', '640': '640 nm', '785': '785 nm' };

/* ---------- State ---------- */
const ZONES = { e: { dl: 0.3 }, c: { dl: 1 } };
function newState(tissue, opts) {
  const fix0 = tissue.prefixed ? 1 : opts.perfused ? 0.65 : 0;
  const zone = () => ({ w: 1, a: 0, h: 0, ri: 1.335, rho: 1.005, lip: 1, heme: 1, ca: 1, mel: 1, fix: fix0, hyd: 0, sds: 0, ssc: 0, hh: 0, unb: 0, az: 0, p: 1 });
  return {
    tissue, opts, hem0: opts.perfused ? tissue.heme[0] : tissue.heme[1],
    zones: { e: zone(), c: zone() }, size: 1, integ: 1, fp: 1, antigen: 1, rna: 1, meohHit: 0, yellow: 0,
    poly: 0, xlink: 0, pfaH: 0, totalH: 0, medium: { rid: 'pbs', conc: null, temp: 'RT' }, perm: 0, block: 0, cd: 0,
    abs: [], n: 0, flags: {}, safety: [],
  };
}
const clone = S => JSON.parse(JSON.stringify(Object.assign({}, S, { tissue: S.tissue.key || S.tissue.id })));
function restore(snap) { const S = JSON.parse(JSON.stringify(snap)); S.tissue = TISSUE[S.tissue]; return S; }
const geom = (S, z) => Math.max(0.0025, sq(S.tissue.L / 3) * sq(ZONES[z].dl) * sq(S.size));
// whole body: a perfused (recirculated) solution reaches the organs from the vessels, so the diffusion distance is that of
// the tissue between capillaries; once a perfused detergent or amine has opened the vessel walls, immersion works about
// as fast as for a whole organ (CUBIC-perfusion: Tainaka et al., 2014; TESOS: Yi et al., 2024)
const vascF = (S, step) => !S.tissue.vasc ? 1 : (step && step.perf) ? 0.05 : S.flags.vascOpen ? 0.25 : 1;

function exchangeComp(Z, t, p) {
  if (t.h > 0 && t.w === 0) {
    const wN = Z.w * (1 - p * Math.min(1, t.a * 1.5));
    const rest = 1 - wN; const tA = t.a / (t.a + t.h) * rest;
    let aN = Z.a + (tA - Z.a) * p; aN = clamp(aN, 0, rest);
    Z.w = wN; Z.a = aN; Z.h = clamp(1 - wN - aN);
  } else {
    const hN = Z.h * (1 - p * Math.min(1, t.a * 1.5));
    const rest = 1 - hN; const tW = t.w / (t.w + t.a) * rest;
    let wN = Z.w + (tW - Z.w) * p; wN = clamp(wN, 0, rest);
    Z.h = hN; Z.w = wN; Z.a = clamp(1 - hN - wN);
  }
}

/* ---------- Optics ---------- */
function zoneOptics(S, z) {
  const Z = S.zones[z], tis = S.tissue;
  const lipN = Math.min(3, Z.lip * tis.lipid);
  // isotropic expansion (CUBIC-X) dilutes scatterers and pigments by the volume factor
  const xd = S.flags.xpand ? 1 / Math.pow(Math.max(1, S.size), 3) : 1;
  const dehyd = (Z.a + Z.h) > 0.6;
  const win = dehyd ? [1.535, 1.57] : [1.445 - clamp((S.size - 1) * 0.3, 0, 0.08), 1.535];
  const dist = Z.ri < win[0] ? win[0] - Z.ri : Z.ri > win[1] ? Z.ri - win[1] : 0;
  const p = {
    ri: 8 * dist,
    // MXDA hyperhydration (MACS) disturbs the hydrogen-bond network of dense fibres and homogenizes RI without removing
    // membranes; its size is calibrated to MACS whole-brain transmittance, close to CUBIC-L/R (Zhu et al., 2020, Fig. 1c)
    lip: 1.1 * lipN * xd * (Z.ri > 1.455 ? 0.6 : Z.ri > 1.42 ? 0.7 : 1) * (1 - 0.88 * (Z.hh || 0)),
    water: Z.h > 0.3 ? 30 * Math.max(0, Z.w - 0.012) : 0,
    org: (Z.w > 0.5 && Z.h > 0.04) ? 6 * Z.h : 0,
    ca: 2.0 * Z.ca * tis.ca * xd,
    sds: (Z.sds > 0.15 && Z.ri > 1.42) ? 2.5 * (Z.sds - 0.15) : 0,
    ssc: (Z.ssc > 0.1 && (Z.a + Z.h) > 0.6) ? 0.35 * (Z.ssc - 0.1) : 0,
    dmg: 0.4 * (1 - S.integ),
    gel: S.flags.gelShell ? (z === 'e' ? 0.6 : 0.2) : 0,
  };
  const scat = Object.values(p).reduce((a, b) => a + b, 0);
  const hemeA = 0.5 * Z.heme * S.hem0 * xd;
  const melA = 1.6 * Z.mel * tis.mel * xd;
  const yelA = 0.6 * S.yellow;
  return { scat, hemeA, melA, yelA, mu: scat + hemeA + melA + yelA, parts: p };
}
function optics(S) {
  const e = zoneOptics(S, 'e'), c = zoneOptics(S, 'c');
  const Lp = 2.1 * ((S.tissue.optL || S.tissue.L) / 3) * S.size;
  const mu = 0.4 * e.mu + 0.6 * c.mu;
  return { e, c, mu, Lp, T: Math.exp(-mu * Lp), Te: Math.exp(-e.mu * Lp * 0.45), Tc: Math.exp(-mu * Lp) };
}
function density(S) { const f = (S.zones.e.rho + S.zones.c.rho) / 2; return 0.82 * f + 0.18 * 1.42; }
function metrics(S) {
  const o = optics(S);
  const avg = k => 0.4 * S.zones.e[k] + 0.6 * S.zones.c[k];
  const comp = { w: avg('w'), a: avg('a'), h: avg('h') };
  const med = R[S.medium.rid];
  const mRho = val(med.rho, (S.medium.conc ?? 100) / 100);
  const floats = med.phase !== 'proc' && density(S) < mRho - 0.004;
  return { T: o.T, Te: o.Te, Tc: o.Tc, o, lip: avg('lip'), heme: avg('heme'), ca: avg('ca'), mel: avg('mel'), fix: avg('fix'), comp, ri: avg('ri'), size: S.size, integ: S.integ, fp: S.fp, floats };
}

/* ---------- Applying a step ---------- */
function applyStep(S, step) {
  const r = R[step.rid]; const T = TEMPS[step.temp]; const c = step.conc != null ? step.conc / 100 : 1;
  const reps = step.reps || 1; const tt = step.t * reps; const ag = (step.agit ? 1.3 : 1) * (step.sonic ? 3 : 1);
  const tis = S.tissue; const ev = [];
  const say = (sev, text) => ev.push({ sev, text });
  const before = metrics(S);
  S.n += 1; S.totalH += tt;
  const labeled = S.abs.some(a => a.kind !== 'primary');
  const bleachDyes = k => S.abs.forEach(a => { if (a.kind !== 'primary' && a.kind !== 'probe') a.health *= Math.exp(-k * tt); });
  const safety = text => { S.safety.push({ step: S.n, text }); say('bad', 'Safety: ' + text); };

  // safety rules
  if (r.hood && !step.hood) safety(`${r.name} was used outside a fume hood; its vapors must not be inhaled.`);
  if (r.h2o2 && !step.taped) safety('H₂O₂ decomposes into water and oxygen, so the closed tube builds pressure: open it slowly and let the gas escape (safety data sheets for 30% H₂O₂ ask for containers that let internal pressure escape; EyeCi cuts a small hole into the tube lid).');
  if (r.acid && (S.zones.e.az > 0.1 || S.zones.c.az > 0.1)) safety('Azide-containing tissue/buffer met an acid: toxic HN₃ gas is released. Wash out the azide first; collect the waste separately.');
  if (r.acid && r.azide) safety('Sodium azide and acid in the same solution: toxic HN₃ gas is released. Never mix an azide-containing buffer with acid.');

  if (r.phase === 'proc') {
    if (step.rid === 'polymerize') {
      if (S.flags.gelShell) say('bad', 'The hydrogel had already polymerized prematurely at the surface; no mesh formed inside.');
      else if (S.zones.c.hyd < 0.3) say('bad', 'No monomer to polymerize: the tissue was not infused with hydrogel monomer, or the monomer was washed out.');
      else if (!S.flags.hasInit) say('bad', 'No initiator: this A4P0 has no VA-044, so nothing can polymerize. Load 0.25% VA-044 first.');
      else if ((step.temp === '37' || step.temp === '50') && step.t >= 1.5) {
        S.poly = clamp(0.4 * S.zones.e.hyd + 0.6 * S.zones.c.hyd);
        say('good', `Hydrogel mesh formed (binding ≈ ${Math.round(S.poly * 100)}%). Proteins now withstand SDS.`);
      } else if (step.temp === '37' || step.temp === '50') { S.poly = 0.4 * S.zones.c.hyd; say('warn', 'Polymerization time short; the mesh formed only partly.'); }
      else { S.poly = 0.05; say('warn', 'The VA-044 initiator is not activated at this temperature; almost no polymerization took place.'); }
    } else if (step.rid === 'n2embed') {
      if (S.poly >= 0.3) say('info', 'The gel had already formed; degassing changes nothing now.');
      else if (S.zones.c.hyd < 0.3) say('bad', 'No monomer to polymerize: the tissue was not loaded with A4P0, or the monomer was washed out.');
      else if (!S.flags.hasInit) say('bad', 'No initiator: this A4P0 has no VA-044, so nothing can polymerize. Load 0.25% VA-044 first.');
      else if ((step.temp === '37' || step.temp === '50') && step.t >= 0.75) {
        S.poly = clamp(0.4 * S.zones.e.hyd + 0.6 * S.zones.c.hyd);
        say('good', `Oxygen removed and VA-044 activated at 37 °C: hydrogel formed (binding ≈ ${Math.round(S.poly * 100)}%).`);
      } else { S.flags.initPending = true; say('info', 'Oxygen removed. VA-044 is heat-activated: the gel forms when the sample is next warmed to 37 °C (Woo et al., 2016 go straight into the 37 °C clearing bath).'); }
    } else if (step.rid === 'etc') {
      S.medium = { rid: 'sds', conc: 4, temp: step.temp };
      const held = Math.max(S.poly, S.xlink);
      if (held < 0.3) { S.integ -= 0.45; say('bad', 'Electrophoresis without hydrogel/epoxide support: the protein network fell apart and the tissue disintegrated.'); }
      for (const z of ['e', 'c']) {
        const Z = S.zones[z], g = geom(S, z) * vascF(S, step);
        // a hydrogel without PFA (A4P0: PACT/ACT) has larger pores: ACT clears a mouse brain in about 6 h of ETC (Lee et al., 2016)
        Z.lip *= Math.exp(-tt * 0.07 * (held > 0.3 ? (S.flags.gelP0 ? 5 : 1) : 1.5) / g / Math.max(1, tis.lipid));
        Z.heme *= Math.exp(-tt * 0.002 / g);
        Z.sds = 1; exchangeComp(Z, { w: 1, a: 0, h: 0 }, 1); Z.ri = 1.34; Z.rho = 1.01;
      }
      S.size += (1.15 - S.size) * 0.8;
      S.perm = Math.max(S.perm, 0.9); // delipidated tissue is open to antibodies
      if (tt > 168) { S.integ -= (tt - 168) * 0.001; S.yellow = clamp(S.yellow + (tt - 168) * 0.002); say('warn', 'Long ETC: heating, bubbles and yellowing.'); }
      S.fp *= Math.exp(-0.002 * tt); S.rna *= Math.exp(-0.002 * tt);
      if (labeled) bleachDyes(0.002);
    } else if (step.rid === 'etcfx') {
      // FxClear (Choi et al., 2019): no acrylamide; at 2% SDS the PFA cross-links alone hold the proteins
      S.medium = { rid: 'sds', conc: 4, temp: step.temp };
      const held = Math.max(S.poly, S.xlink, S.zones.c.fix);
      if (held < 0.5) { S.integ -= 0.45; say('bad', 'Hydrogel-free electrophoresis of tissue that is not fixed well enough: the protein network fell apart. FxClear relies on thorough PFA fixation.'); }
      else say('info', 'Hydrogel-free ETC: PFA cross-links alone hold the proteins at this low SDS concentration (FxClear).');
      for (const z of ['e', 'c']) {
        const Z = S.zones[z], g = geom(S, z) * vascF(S, step);
        Z.lip *= Math.exp(-tt * 0.09 / g / Math.max(1, tis.lipid));
        Z.heme *= Math.exp(-tt * 0.002 / g);
        Z.sds = 1; exchangeComp(Z, { w: 1, a: 0, h: 0 }, 1); Z.ri = 1.34; Z.rho = 1.01;
      }
      S.size += (1.2 - S.size) * 0.8; S.perm = Math.max(S.perm, 0.9);
      S.integ -= 0.0008 * tt * tis.frag; S.antigen *= Math.exp(-0.001 * tt);
      if (tt > 60) { S.yellow = clamp(S.yellow + (tt - 60) * 0.002); say('warn', 'Long ETC: heating and yellowing.'); }
      S.fp *= Math.exp(-0.002 * tt); S.rna *= Math.exp(-0.002 * tt);
      if (labeled) bleachDyes(0.002);
    } else if (step.rid === 'uvcure') {
      if (S.medium.rid !== 'bbbed') say('bad', 'UV curing needs the photoinitiator-containing BB-BED around and inside the sample; nothing polymerized.');
      else {
        S.flags.cured = true;
        say('good', 'BB-BED polymerized: the cleared sample is now a transparent solid block that can be stored, handled and sectioned (TESOS).');
        if (step.temp !== '4') { S.integ -= 0.05 * tis.frag; S.yellow = clamp(S.yellow + 0.05); S.fp *= 0.8; say('warn', 'Curing gives off heat: without ice the sample can pass 50 °C, which damages it and its fluorescent proteins.'); }
        if (tt > 1) { S.fp *= Math.exp(-0.05 * (tt - 1)); say('warn', 'Long UV exposure bleaches fluorescence; 5–10 min (about 30 min for a whole body) is enough.'); }
      }
    }
  } else if (r.phase === 'ab') {
    const e = S.zones.e;
    const oligo = step.rid === 'hcrprobe' || step.rid === 'hcramp';
    // DNA probes are hybridized in 50% formamide on purpose; only a solvent phase (methanol, DCM) stops them
    const inSolvent = oligo ? (e.h > 0.05 || e.w < 0.4) : e.w < 0.7;
    if (inSolvent) { S.flags.abInSolvent = true; say('bad', oligo ? 'Probes or hairpins added to tissue that is still in an organic solvent: they cannot enter or hybridize. Bring the sample into formamide wash buffer first.' : 'Antibody/dye added to tissue in an organic solvent phase: IgG precipitates and denatures, no binding.'); }
    if (S.zones.c.fix < 0.4) say('warn', 'The tissue is not fixed enough; antigens and antibody binding are not preserved.');
    const isDye = step.rid === 'nucdye', isNb = step.rid === 'nanobody';
    const vasDye = isDye && (step.entries || []).some(en => FLUOR[en.dye] && FLUOR[en.dye].vascular);
    if (step.presto && !isDye) say('info', 'PRESTO: centrifugal force or syringe-pump convection drives the antibodies into the tissue (Lee et al., 2016).');
    if (vasDye && step.perf && tis.perf) say('good', 'Vascular tracer delivered through the circulation: it labels the vessels throughout the organ.');
    const isProbe = step.rid === 'hcrprobe', isAmp = step.rid === 'hcramp', isOligo = isProbe || isAmp;
    if ((step.temp === '50' || step.temp === '70') && !isOligo) say('bad', `${TEMPS[step.temp].label} denatures antibodies.`);
    if (isOligo && (step.temp === '50' || step.temp === '70')) say('bad', 'Above 37 °C in 50% formamide the probe–RNA duplexes melt: hybridize at 37 °C.');
    const dl = step.diluent && R[step.diluent] ? R[step.diluent] : null;
    if (dl && dl.phase !== AQ) { S.flags.abInSolvent = true; say('bad', `${dl.name} is not an aqueous buffer; antibodies precipitate in it.`); }
    if (dl && dl.h2o2) say('bad', `${dl.name} contains H₂O₂: it oxidizes antibodies and fluorophores.`);
    const dPerm = dl ? !!dl.perm : false, dCd = dl ? !!dl.cd : false, dBlock = dl ? !!dl.block : false;
    const res = {};
    for (const z of ['e', 'c']) {
      const Z = S.zones[z], g = geom(S, z) * vascF(S, step);
      const lipN = Math.min(1, Z.lip * Math.min(tis.lipid, 1.5));
      const held = Math.max(S.poly, S.xlink);
      const barrier = (0.25 + 0.75 * (1 - lipN)) * (isDye || isOligo ? 1 : (S.perm > 0.5 ? 1 : dPerm ? 0.8 : 0.45)) * (held > 0.3 ? 0.55 : 1) * ((S.cd > 0.5 || dCd) && !isDye && !isOligo ? 1.8 : 1);
      // small oligos (probe pairs ~ 15 kDa, hairpins ~ 20–25 kDa) diffuse faster than IgG (150 kDa)
      const k = (isDye ? 0.08 : isProbe ? 0.04 : isAmp ? 0.03 : isNb ? 0.026 : 0.0085) * (isDye || isOligo ? T.diff : T.ab) * (step.agit ? 1.15 : 1) * barrier
        * (step.sonic ? 3 : 1) * (step.presto && !isDye && !isOligo ? 20 : 1);
      res[z] = inSolvent ? 0 : 1 - Math.exp(-tt * k / g);
      // a vascular tracer injected i.v. (or perfused) before dissection reaches every vessel of the organ
      if (vasDye && step.perf && tis.perf && !inSolvent) res[z] = Math.max(res[z], 0.97);
      if (isOligo && (step.temp === '50' || step.temp === '70')) res[z] *= 0.2;
      if (isAmp && z === 'c' && step.temp !== '4') res[z] *= 0.6; // fast polymerization at the surface depletes hairpins before they reach the core
      if (isOligo) Z.ssc += (1 - Z.ssc) * 0.8;
      const dComp = dl && dl.phase === AQ && dl.comp ? dl.comp : { w: 1, a: 0, h: 0 };
      exchangeComp(Z, dComp, inSolvent ? 0.2 : 1);
      const dRi = dl && dl.phase === AQ ? val(dl.ri, 1) : 1.335, dRho = dl && dl.phase === AQ ? val(dl.rho, 1) : 1.005;
      Z.ri += (dRi - Z.ri) * (inSolvent ? 0.2 : 1); Z.rho += (dRho - Z.rho) * 0.9;
      if (!isDye) Z.unb = 1;
    }
    const kind = step.rid === 'primary' ? 'primary' : step.rid === 'secondary' ? 'secondary' : isNb ? 'nanobody' : isProbe ? 'probe' : isAmp ? 'amp' : 'dye';
    let health = 1;
    if ((kind === 'secondary' || kind === 'nanobody') && !step.dark) { health = 0.55; say('warn', 'Fluorophore-carrying antibody incubated in the light: photobleaching (complete darkness required).'); }
    if (kind === 'amp' && !step.dark) { health = 0.55; say('warn', 'Fluorescent hairpins incubated in the light: photobleaching (keep the sample in the dark from amplification on).'); }
    if (kind === 'amp') { if (step.temp === '4') { health *= 0.8; say('info', 'Amplification at 4 °C: hairpins reach the core and label evenly, with somewhat less amplification (TRISCO).'); } else say('warn', 'Amplification above 4 °C polymerizes at the surface first and depletes the hairpins: bright rim, weak core.'); }
    if (kind === 'probe' && step.temp !== '37') say('warn', 'HCR probes are hybridized at 37 °C in 50% formamide.');
    if ((kind === 'secondary' || kind === 'nanobody') && !step.filtered) { S.flags.aggregates = true; say('warn', 'Secondary not passed through a 0.2 µm filter: antibody aggregates create punctate background.'); }
    if (kind !== 'primary' && kind !== 'dye' && !isOligo && S.perm < 0.5 && S.cd < 0.5 && !dPerm && !dCd) say('info', 'Antibody added without permeabilization; deep penetration stays limited.');
    const rec = { kind, idx: S.n, pen: res, entries: step.entries || [], health, block: Math.max(S.block, dBlock ? 0.6 : 0), temp: step.temp, meohPrior: S.meohHit, diluent: step.diluent || null };
    S.abs.push(rec);
    S.medium = { rid: dl ? step.diluent : 'ptwh', conc: null, temp: step.temp };
    const name = kind === 'dye' ? 'Dye' : kind === 'nanobody' ? 'Nanobody' : kind === 'probe' ? 'Probe' : kind === 'amp' ? 'Hairpin' : 'Antibody';
    if (dl) say('info', `Diluted in ${dl.name}${dCd ? ' (cyclodextrin: deeper, aggregate-free IgG penetration)' : ''}.`);
    if (!inSolvent) say(res.c > 0.75 ? 'good' : res.c > 0.4 ? 'warn' : 'bad', `${name} penetration: edge ${Math.round(res.e * 100)}%, core ${Math.round(res.c * 100)}%.`);
    if (kind === 'primary' && S.block < 0.5 && !dBlock) say('warn', 'Antibody added without blocking: non-specific binding (background) increases.');
    if (kind === 'amp' && !S.abs.some(a => a.kind === 'probe')) say('bad', 'Amplifier added before any probe: there is no initiator for the hairpins to polymerize on.');
    if (isOligo && S.rna < 0.5) say('bad', `Only ${Math.round(S.rna * 100)}% of the RNA is left intact: little target for the probes.`);
    if (kind === 'secondary' && !S.abs.some(a => a.kind === 'primary')) say('bad', 'Secondary antibody added before the primary: there is no primary for it to recognize.');
    if (kind === 'secondary' && S.abs.some(a => a.kind === 'primary')) {
      // each secondary must be raised against the host species of a primary that is already in the tissue
      const prim = S.abs.filter(a => a.kind === 'primary').flatMap(a => a.entries || []);
      const sp = h => (HOSTS[h] || h).toLocaleLowerCase('en');
      const hosts = [...new Set(prim.map(p => p.host))];
      (step.entries || []).forEach(en => {
        if (hosts.includes(en.anti)) return;
        const rel = hosts.find(h => sameIg(h, en.anti));
        if (rel) { say('warn', `The anti-${sp(en.anti)} secondary reaches the ${sp(rel)} primary only through cross-reaction (goat and sheep IgG are closely related); an anti-${sp(rel)} secondary is the matched choice.`); return; }
        const fl = FLUOR[en.fluor] ? ` (${FLUOR[en.fluor].name})` : '';
        say('bad', `Host mismatch: the anti-${sp(en.anti)} secondary${fl} has no ${sp(en.anti)} primary to bind. The primary antibodies were raised in ${hosts.map(sp).join(' and ')}, so an anti-${hosts.map(sp).join(' or anti-')} secondary is needed. This channel stays dark and only adds background.`);
      });
      const covered = new Set(S.abs.filter(a => a.kind === 'secondary').flatMap(a => (a.entries || []).map(e => e.anti)));
      prim.forEach(p => { if (!covered.has(p.host) && ![...covered].some(c => sameIg(c, p.host)) && TARGET[p.target]) say('warn', `${TARGET[p.target].name} (${sp(p.host)} primary) has no anti-${sp(p.host)} secondary yet; without one this target cannot be imaged.`); });
    }
    if (kind === 'nanobody' && S.opts.goal !== 'fp') say('bad', 'Nanobodies recognize an endogenous fluorescent protein; this tissue expresses no XFP.');
    if (kind === 'primary') {
      const tsp = tis.species;
      (step.entries || []).forEach(en => { if (tsp && en.host === tsp) say('bad', `Host restriction: a ${HOSTS[en.host].toLowerCase()} primary is not used on ${HOSTS[tsp].toLowerCase()} tissue.`); });
    }
  } else {
    /* --- change of medium --- */
    const comp = r.comp ? val(r.comp, c) : r.phase === 'alc' ? { w: 1 - c, a: c, h: 0 } : r.phase === 'hyd' ? { w: 0, a: 0, h: 1 } : { w: 1, a: 0, h: 0 };
    const ri = val(r.ri, c), rho = val(r.rho, c), visc = val(r.visc, c);
    let frozen = false;
    if (step.rid === 'tb' && (step.temp === '4' || (step.temp === 'RT' && c >= 0.96))) {
      frozen = true; S.integ -= 0.06 * tis.frag;
      say('bad', `tert-Butanol solidified at ${TEMPS[step.temp].label} (m.p. 25.8 °C): no solvent exchange; crystals damaged the tissue.`);
    } else if (r.mp != null && T.c < r.mp && (!r.mpMin || c >= r.mpMin)) {
      frozen = true; S.integ -= 0.06 * tis.frag;
      say('bad', r.mpNote ? `${r.mpNote} At ${T.label} there is no exchange, and crystals can damage the tissue.` : `${r.name} solidifies at ${T.label} (m.p. about ${r.mp} °C): no solvent exchange, and crystals can damage the tissue.`);
    }
    if (r.bp != null && T.c >= r.bp - 8 && (!r.bpMin || c >= r.bpMin)) {
      safety(`${r.name} boils at about ${r.bp} °C. At ${T.label} it evaporates fast and builds pressure in a closed tube (flammable or toxic vapour). Do not heat it.`);
      S.integ -= 0.04 * tis.frag;
    }
    const harsh = r.phase !== AQ || r.harsh;
    if (harsh && S.zones.c.fix < 0.4 && !S.flags.unfixed) {
      S.flags.unfixed = true; const d = 0.35 * (1 - S.zones.c.fix);
      S.integ -= d; S.fp *= 0.2; S.antigen *= 0.6;
      say('bad', 'Unfixed tissue placed in a harsh reagent: proteins precipitated and fell apart, morphology destroyed.');
    }
    const e = S.zones.e; const orgNow = e.a + e.h; const orgT = comp.a + comp.h;
    const jump = Math.abs(orgT - orgNow);
    // published series start at 50–60% (3DISCO, FDISCO, EZ Clear, TRISCO, Fast 3D Clear), so only larger jumps count as abrupt
    const soft = r.softJump || (R[S.medium.rid] && R[S.medium.rid].softJump);
    const jumpMax = soft ? 0.75 : 0.6;
    // tissue that has already been dehydrated once (proteins precipitated by methanol, lipids removed) tolerates a
    // direct return to 100% methanol: TRISCO goes from Tris-HCl straight to methanol (Li et al., 2026)
    const reDehyd = S.flags.wasDehyd && orgT > orgNow && r.phase === 'alc' && S.zones.c.lip < 0.4;
    if (!frozen && jump > jumpMax && reDehyd) say('info', `Direct step to ${Math.round(orgT * 100)}% ${r.name.toLocaleLowerCase('en')}: tolerated by tissue that was already dehydrated and delipidated once.`);
    else if (!frozen && jump > jumpMax) {
      S.integ -= (jump - jumpMax) * 0.4 * tis.frag * (soft ? 0.3 : 1);
      say('warn', `Abrupt concentration jump (organic phase ${Math.round(orgNow * 100)}% → ${Math.round(orgT * 100)}%): risk of surface shrinkage, curling and cracks.`);
    }
    if (comp.h === 0 && comp.a < 0.3 && e.h > 0.25) {
      S.integ -= 0.12 * tis.frag; S.flags.phaseSep = true;
      say('bad', 'Phase separation: the hydrophobic solvent in the tissue (DCM/DBE) does not mix with water; the aqueous medium could not enter.');
    }
    if (r.gel && !r.noInit && step.temp !== '4') {
      S.flags.gelShell = true;
      say('bad', 'Hydrogel monomer incubated above 4 °C: the initiator activated early, a gel shell formed at the surface and the interior was not infused.');
    }
    if ((r.switchOff || r.shieldOff) && step.temp !== '4') say('warn', `${r.name} must be applied at 4 °C; otherwise the reaction starts at the surface before spreading.`);
    // MACS-R1/R2 straight onto a thick, un-swollen sample: the hyperosmotic solution shrinks the outer tissue and
    // penetrates poorly, so a whole brain stays partly opaque; MACS-R0 swells it first (Zhu et al., 2020)
    const osmoBlock = r.osmo && tis.L >= 1 && (S.flags.osmoShell || S.zones.c.hh < 0.25);
    if (osmoBlock && !S.flags.osmoShell) say('warn', `${r.name} applied without MACS-R0: its high osmolality shrinks the outer tissue and slows penetration, so a sample this thick stays partly opaque. Start with MACS-R0, which swells the tissue.`);
    if (osmoBlock) S.flags.osmoShell = true;
    else if (r.phase === AQ && !r.osmo) S.flags.osmoShell = false;
    if (S.flags.initPending) {
      S.flags.initPending = false;
      if ((step.temp === '37' || step.temp === '50') && step.t >= 0.75 && S.zones.c.hyd >= 0.3) {
        S.poly = clamp(0.4 * S.zones.e.hyd + 0.6 * S.zones.c.hyd);
        say('good', `The degassed sample warmed to 37 °C: VA-044 started the polymerization and the hydrogel formed (binding ≈ ${Math.round(S.poly * 100)}%).`);
      } else say('bad', 'The degassed sample was not warmed to 37 °C next: VA-044 stayed inactive and washed out, so no gel formed.');
    }
    let pc = 0;
    for (const z of ['e', 'c']) {
      const Z = S.zones[z], g = geom(S, z) * vascF(S, step);
      const tau = 0.9 * visc * g / (T.diff * ag);
      let p = frozen ? 0.02 : 1 - Math.exp(-tt / tau);
      if (r.gel && S.flags.gelShell && z === 'c') p *= 0.15;
      if (osmoBlock && z === 'c') p *= 0.35;
      // hyperhydration follows the medium and is reversible: washing in buffer returns the tissue to normal
      Z.hh = (Z.hh || 0) + ((r.phase === AQ ? val(r.hyper, c) || 0 : 0) - (Z.hh || 0)) * p;
      Z.p = p; if (z === 'c') pc = p;
      exchangeComp(Z, comp, p);
      let block = 0;
      if (comp.h > 0 && comp.w === 0) block = clamp(Z.w * 4);
      else if (comp.h === 0 && Z.h > 0.02) block = clamp(Z.h * 4);
      Z.ri += (ri - Z.ri) * p * (1 - block);
      Z.rho += (rho - Z.rho) * p;
      // delipidation: each fresh change of solvent has a limited capacity (it saturates in lipid-rich tissue)
      let kL = val(r.kL, c) || 0;
      if (r.phase === 'hyd') kL *= sq(1 - Z.w);
      // the anionic styrenesulfonate network swells and opens the pores, so SDS works faster than in polyacrylamide (Koda et al., 2019)
      if (r.sds) kL *= S.poly > 0.3 ? (S.flags.ssGel ? 1.1 : 0.6) : S.xlink > 0.3 ? 0.85 : 1.4;
      if (kL > 0) {
        const fmax = Math.min(1, (r.cap || 0.3) / Math.max(0.5, tis.lipid) * (frozen ? 0 : 1));
        // in cold organic solvent, lipid extraction is limited by diffusion rather than by the steep temperature dependence
        // of detergent (micelle) extraction: FDISCO and Fast 3D Clear delipidate whole brains with THF at 4 °C
        const kT = r.phase === AQ ? T.rx : Math.max(T.rx, T.diff);
        const per = (1 - Math.exp(-step.t * kL * kT * (step.agit ? 1.15 : 1) * (step.sonic ? 3 : 1) / g)) * (frozen ? 0 : 1);
        const f = Math.min(per, fmax);
        Z.lip *= Math.pow(1 - f, reps);
      }
      const kH = val(r.kH, c) || 0; Z.heme *= Math.exp(-tt * kH * T.rx * (step.sonic ? 3 : 1) / g);
      // chelation in the cold is limited by diffusion rather than by reaction rate (Bone CLARITY: 10% EDTA, 4 °C, 2 weeks)
      const kC = val(r.kC, c) || 0; Z.ca *= Math.exp(-tt * kC * Math.max(T.rx, T.diff) * ag / g);
      let kM = r.kM || 0;
      if (step.rid === 'h2o2aq' || r.melBleach) kM *= (step.light ? 10 : 1) * (step.temp === '70' ? 250 : step.temp === '50' ? 150 : step.temp === '37' ? 2 : 1);
      Z.mel *= Math.exp(-tt * kM / g);
      if (step.rid === 'pfa4' || r.fixer || step.rid === 'hydrogel' || r.switchOff) Z.fix += (1 - Z.fix) * (1 - Math.exp(-tt / (T.fixTau * g)));
      if (r.gel) Z.hyd += (1 - Z.hyd) * p;
      else if (S.poly < 0.2 && Z.hyd > 0 && r.phase === AQ) Z.hyd *= (1 - (r.initiator ? 0.3 : 1) * p);
      if (r.sds) Z.sds += (1 - Z.sds) * p;
      else if (r.phase === AQ) Z.sds *= 1 - (1 - Math.exp(-tt / (tau * 4)));
      else Z.sds *= 1 - p * 0.5;
      // 5× SSC(T) residue: TRISCO found that it lowers transparency after solvent clearing and that a
      // 500 mM Tris-HCl wash prevents this (Li et al., 2026); other aqueous washes are treated as slow
      if (r.ssc) Z.ssc += (1 - Z.ssc) * p;
      else if (step.rid === 'trishcl') Z.ssc *= Math.exp(-tt / (tau * 1.5));
      else if (r.phase === AQ) Z.ssc *= Math.exp(-tt / (tau * 8));
      else Z.ssc *= 1 - p * 0.05;
      if (r.azide) Z.az += (1 - Z.az) * p; else if (r.phase === AQ) Z.az *= 1 - p; else Z.az *= 1 - p * 0.5;
      if (r.wash) Z.unb *= Math.exp(-tt * T.diff / (6 * g)); else Z.unb *= 1 - p * 0.5;
    }
    if (r.perm) S.perm += (1 - S.perm) * pc;
    if (r.block) S.block += (1 - S.block) * pc;
    if (r.cd) S.cd += (1 - S.cd) * pc;
    if (r.gel && r.ssGel) S.flags.ssGel = true;
    if (r.xpand) S.flags.xpand = true;
    if (tis.vasc && step.perf && ((val(r.kL, c) || 0) > 0 || (val(r.kH, c) || 0) > 0 || r.perm)) {
      if (!S.flags.vascOpen) say('info', 'Perfused through the vasculature: the solution reached the organs from inside and opened the vessel walls for the next solutions.');
      S.flags.vascOpen = true;
    }
    if (r.switchOn && S.zones.c.fix > 0.3) { S.xlink = clamp(S.xlink + 0.8 * pc); say('good', 'Glutaraldehyde–protein network formed (SWITCH tissue gel).'); S.fp *= 0.05; }
    if (r.shieldOff) S.flags.shieldIn = Math.max(S.flags.shieldIn || 0, pc);
    if (r.shieldOn) {
      if ((S.flags.shieldIn || 0) > 0.4) { S.xlink = clamp(S.xlink + 0.85 * S.flags.shieldIn); say('good', 'Epoxy cross-links formed (SHIELD); proteins and FP are preserved.'); }
      else say('bad', 'No polyepoxide had spread into the tissue before SHIELD-ON (SHIELD-OFF missing or too short).');
    }
    if (r.gel && S.zones.c.hyd > 0.3 && !S.flags.gelShell) say('info', 'Monomer is infusing into the tissue; do not wash before polymerization.');
    if (!r.gel && S.poly < 0.2 && S.zones.c.hyd < 0.1 && S.flags.hadMonomer && !S.flags.monomerLost && r.phase === AQ) {
      S.flags.monomerLost = true; say('bad', 'Unpolymerized hydrogel monomer was washed out in an aqueous medium.');
    }
    if (r.gel) { S.flags.hadMonomer = true; S.flags.gelP0 = step.rid === 'hydrogelP0' || step.rid === 'a4p0s'; if (!r.noInit) S.flags.hasInit = true; }
    if (r.initiator) S.flags.hasInit = true;
    if (r.sds) S.perm += (1 - S.perm) * pc * 0.9;
    if (step.rid === 'pfa4' || r.fixer || r.gel || r.switchOff) {
      S.pfaH += tt;
      if (S.pfaH > 96 && !S.flags.overfix) { S.flags.overfix = true; say('warn', `Total aldehyde exposure ${fmtH(S.pfaH)}: over-fixation masks epitopes and increases autofluorescence.`); }
      if (S.pfaH > 96) S.antigen *= Math.exp(-(Math.min(tt, S.pfaH - 96)) / 300);
    }
    // RNA integrity for in situ HCR (Li et al., 2026): RNases act before fixation; heat above 37 °C, H₂O₂ above 4 °C and
    // non-neutral pH hydrolyse RNA; organic solvents do not. Once probes have hybridized, the bound RNA is protected.
    const rna0 = S.rna; const rk = S.abs.some(a => a.kind === 'probe') ? 0.1 : 1;
    if (S.zones.c.fix < 0.3 && r.phase === AQ && !(step.rid === 'pfa4' || r.fixer || r.gel)) S.rna *= Math.exp(-0.04 * tt * rk);
    if (T.c > 40) S.rna *= Math.exp(-0.01 * tt * rk);
    if (r.h2o2) S.rna *= Math.exp(-(T.c <= 4 ? 0.0008 : 0.01) * tt * rk);
    if (r.sds) S.rna *= Math.exp(-0.0015 * tt * rk);
    if (r.basic) S.rna *= Math.exp(-0.002 * tt * rk);
    if (r.acid || step.rid === 'formic') S.rna *= Math.exp(-0.02 * tt * rk);
    if (S.opts.goal === 'rna' && rna0 >= 0.7 && S.rna < 0.7) say('warn', `RNA integrity has fallen to ${Math.round(S.rna * 100)}%. RNA needs fixation within minutes, H₂O₂ only at 4 °C, neutral pH and no more than 37 °C (Li et al., 2026).`);
    if (r.phase !== AQ && S.zones.c.ssc > 0.3 && !S.flags.sscWarn) { S.flags.sscWarn = true; say('bad', '5× SSC(T) buffer is still in the tissue as it goes into solvent: TRISCO found that this lowers the transparency of the cleared organ. Wash in 500 mM Tris-HCl (pH 7.0) first.'); }
    if (step.rid === 'tb' || step.rid === 'tbpeg') S.flags.tbDehyd = true;
    const tSize = r.sds ? (Math.max(S.poly, S.xlink) > 0.3 ? 1.18 : 1.1) : (r.sizeNoTb && !S.flags.tbDehyd) ? r.sizeNoTb : val(r.size, c);
    S.size += (tSize - S.size) * pc;
    S.fp *= Math.exp(-(val(r.fp, c) || 0) * tt * T.rx * (S.zones.c.fix < 0.4 ? 3 : 1) * (S.xlink > 0.5 && S.flags.shieldIn ? 0.3 : 1));
    S.antigen *= Math.exp(-(val(r.ag, c) || 0) * tt * T.rx);
    if (r.meoh) S.meohHit = Math.max(S.meohHit, c * (r.meohC ?? 1) * pc);
    if (S.zones.c.a + S.zones.c.h > 0.9) S.flags.wasDehyd = true;
    if (r.h2o2) {
      if ((step.rid === 'h2o2_meoh' || r.h2o2org) && step.temp !== '4') { S.integ -= (step.temp === 'RT' ? 0.07 : 0.16) * tis.frag; say('warn', 'H₂O₂ decomposes quickly at room temperature or above: oxygen bubbles created voids in the tissue.'); }
      if (tt > 48) { S.integ -= (tt - 48) * 0.002; S.antigen *= Math.exp(-(tt - 48) * 0.005); say('warn', 'Long bleaching: epitope and tissue damage.'); }
      if ((step.rid === 'h2o2aq' || r.melBleach) && (step.temp === '50' || step.temp === '70') && tt > 6) { S.integ -= (tt - 6) * (step.temp === '70' ? 0.06 : 0.03); S.antigen *= Math.exp(-(tt - 6) * 0.03); say('bad', 'More than a few hours in hot (≈ 55 °C) H₂O₂ disintegrates the tissue; heat-assisted bleaching is kept short.'); }
      if (labeled) { bleachDyes(0.35 * T.rx); say('bad', 'H₂O₂ after labeling: the fluorophores were bleached.'); }
      if (tis.mel && (step.rid === 'h2o2aq' || r.melBleach) && !step.light && TEMPS[step.temp].rx < 3) say('info', 'Melanin bleaching is very slow without light or heat.');
    }
    if (step.rid === 'formic' || r.acid) { S.integ -= 0.0015 * tt; say('warn', 'Formic acid: fast decalcification, but epitope loss and morphological damage.'); if (labeled) bleachDyes(0.05); }
    if (r.sds) {
      const held = Math.max(S.poly, S.xlink);
      if (held < 0.3) { S.integ -= 0.0008 * tt * T.rx * (1 - 0.5 * S.zones.c.fix); S.antigen *= Math.exp(-0.0015 * tt * T.rx); say('warn', 'SDS without hydrogel/epoxide: some proteins are washed out together with the lipids.'); }
      if (step.temp === '50' || step.temp === '70') {
        const k = step.temp === '70' ? 0.004 : 0.0015;
        if (!S.xlink || step.rid !== 'sds' || step.temp === '50') { S.yellow = clamp(S.yellow + k * tt * (step.rid === 'sdsTG' ? 0.3 : 1)); }
        S.antigen *= Math.exp(-(S.xlink > 0.5 ? 0.0005 : 0.002) * tt);
        if (step.temp === '70' && S.xlink < 0.5) { S.integ -= 0.003 * tt; say('bad', 'Thermal SDS in non-cross-linked tissue: the tissue is falling apart.'); }
        if (labeled) bleachDyes(0.004);
      }
    }
    if (labeled && (step.rid === 'dbe' || step.rid === 'babb')) bleachDyes(0.0003);
    if (labeled && r.quench) bleachDyes(0.05);
    if (labeled && (step.rid === 'pfa4' || r.fixer)) S.flags.refixed = true;
    if (labeled && r.abStrip) {
      if (S.flags.refixed) say('info', `${r.name}: the antibodies were post-fixed, so they stay bound.`);
      else { S.abs.forEach(a => { if (a.kind === 'secondary' || a.kind === 'nanobody') a.health *= Math.exp(-0.05 * c * tt); }); say('warn', `${r.name} loosens antibody–antigen binding: post-fix stained samples (for example 1–4% PFA) first.`); }
    }
    if ((step.temp === '50' || step.temp === '70') && !r.sds) S.integ -= (step.temp === '70' ? 0.002 : 0.0005) * tt;
    if (r.rim && val(r.rim, c) && S.zones.c.sds > 0.15) say('bad', 'SDS residue formed a white precipitate/foam in the RI medium: thorough PBS washes are needed first.');
    if (r.phase === 'hyd' && S.zones.c.w > 0.02) say('bad', `Milky turbidity: ${Math.round(S.zones.c.w * 100)}% water remains in the tissue core; a hydrophobic medium cannot extract water.`);
    S.medium = { rid: step.rid, conc: step.conc, temp: step.temp };
    if (pc < 0.6 && !frozen) say('warn', `Core not equilibrated (exchange ${Math.round(S.zones.e.p * 100)}% at the edge, ${Math.round(pc * 100)}% in the core): time too short for this tissue size.`);
  }
  if (step.sonic && r.phase !== 'proc') {
    // SoniC (Cheung et al., 2025): 40 kHz at about 0.37 W/cm² is tolerated; spleen still deformed by about 20%
    S.integ -= 0.0008 * tt * tis.frag;
    if (!S.flags.sonicSaid) { S.flags.sonicSaid = true; say('info', 'Low-intensity sonication (40 kHz, about 0.37 W/cm²) speeds up exchange and staining; much higher power deforms the tissue.'); }
  }
  S.integ = clamp(S.integ); S.fp = clamp(S.fp); S.antigen = clamp(S.antigen);
  const after = metrics(S);
  const dT = after.T - before.T;
  if (Math.abs(dT) > 0.02) say(dT > 0 ? 'good' : 'warn', `Transparency ${Math.round(before.T * 100)}% → ${Math.round(after.T * 100)}%.`);
  const dS = after.size - before.size;
  if (Math.abs(dS) > 0.025) say('info', `Tissue ${dS < 0 ? 'shrank' : 'expanded'}: ${Math.round((after.size - 1) * 100)}% relative to the start.`);
  if (before.lip - after.lip > 0.05) say('info', `Remaining lipid: ${Math.round(after.lip * 100)}%.`);
  if (S.hem0 > 0.05 && before.heme - after.heme > 0.08) say('info', `Heme pigment decreasing: ${Math.round(after.heme * 100)}% remains.`);
  if (tis.mel && before.mel - after.mel > 0.05) say('info', `Melanin decreasing: ${Math.round(after.mel * 100)}% remains.`);
  if (tis.ca && before.ca - after.ca > 0.05) say('info', `Remaining mineral (Ca²⁺): ${Math.round(after.ca * 100)}%.`);
  if (r.phase !== 'ab' && r.phase !== 'proc') {
    if (after.floats && before.floats !== after.floats) say('info', S.zones.c.p < 0.9 ? 'The tissue floats on top of the liquid: the solvent inside has not yet exchanged with the new medium.' : 'The tissue floats in the dense medium; it can be held in agarose for imaging.');
    if (!after.floats && before.floats) say('good', 'The tissue sank to the bottom of the vial: solvent exchange is complete.');
  }
  if (after.Te - after.Tc > 0.3) say('warn', 'The edges cleared but the core stayed opaque: the reagent did not reach the core.');
  return ev;
}

/* ---------- Building blocks of the protocols ---------- */
const st = (acc, name, min, max, temps, o = {}) => Object.assign({ acc: Array.isArray(acc) ? acc : [acc], name, min, max, temps }, o);
const FIX = () => st('pfa4', 'Post-fixation (4% PFA)', 12, 48, ['4', 'RT'], { crit: true, strictMax: 96, fix: true });
const DECAL = (mn, mx) => st('edta', 'Decalcification (EDTA)', mn, mx, ['37', 'RT'], { only: ['femur'], req: ['femur'], noScale: true, crit: true });
const ABT = ['37', 'RT', '4'];
// per-tissue absolute times from the papers ([min, max, typical], not scaled by size); thin slices fall back to the 1 mm slice values
const stageTTt = (s, tis) => { const tt = stageTT(s, tis.id); const k = tis.ttScale || 1; return tt && k !== 1 ? [tt[0] * k, tt[1] == null ? tt[1] : tt[1] * k, tt[2] * k] : tt; };
const stageTT = (s, tid) => s.tt ? (s.tt[tid] || (tid === 'thin_slice' && s.tt.brain_slice) || null) : null;
const LABEL = (o = {}) => [
  st(o.perm || 'permsol', o.permName || 'Permeabilization', 24, 72, ABT, { label: !o.always, soft: true, minScale: 0.35 }),
  st(o.block || 'block', 'Blocking', 24, 72, ABT, { label: !o.always, soft: true, minScale: 0.35 }),
  st('primary', 'Primary antibody', o.pmin || 72, o.pmax || 240, ABT, { label: !o.always, crit: true, typ: o.ptyp || 168, minScale: 0.35, dil: o.dil1 }),
  st(['ptwh', 'pbs', 'ptx', 'pbst'], 'Wash (unbound primary)', 12, 48, ['RT', '37'], { label: !o.always, soft: true, minScale: 0.35 }),
  st('secondary', 'Secondary antibody + fluorophore', o.pmin || 72, o.pmax || 240, ABT, { label: !o.always, crit: true, typ: o.ptyp || 168, minScale: 0.35, dil: o.dil2 }),
  st(['ptwh', 'pbs', 'ptx', 'pbst'], 'Wash (unbound secondary)', 12, 48, ['RT', '37'], { label: !o.always, soft: true, minScale: 0.35 }),
];
const DYE = () => [
  st('nucdye', 'Small dye (nuclear dye / lectin / dextran)', 24, 72, ['37', 'RT'], { dye: true, crit: true }),
  st(['ptwh', 'pbs', 'ptx', 'pbst'], 'Wash (dye)', 6, 24, ['RT', '37'], { dye: true, soft: true }),
];
const series = (rid, concs, name, mn, mx, temps, o = {}) => concs.map(cc => st(`${rid}@${cc}`, `${name} ${cc}%`, mn, mx, temps, Object.assign({ soft: true }, o)));
const WB_NONE = ['uygunsuz', 'Not set up for a whole body: in an adult mouse the reagents reach the inner organs only through the vasculature (perfusion or recirculation), and this protocol does not include that.'];
const SUIT = (def, ov = {}) => Object.fromEntries(ALLTIS.map(id => [id, ov[id] || (id === 'thin_slice' && ov.brain_slice) || (id === 'whole_body' && WB_NONE) || (Array.isArray(def) ? def : [def])]));
const OK = s => [s];
const NOT_BONE = 'Bone-specific protocol: EDTA decalcification and marrow decolorization steps are not designed for soft tissue.';
const LIPID_RICH = 'Less effective in lipid-rich tissues such as brain.';
const NO_MEL = ['uygunsuz', 'These chemicals do not bleach melanin; EyeDISCO is the eye protocol here.'];
const NO_HUMAN_FP = 'Human tissue has no endogenous fluorescent protein; the purpose of the method is not met.';
const NT = ['sinirli', 'Not tested in the source papers; the simulator scales the times to this tissue.'];
const NOTIME = ['sinirli', 'Shown in the source paper, but the step times for this tissue are in a supplement that was not available; the simulator scales the times.'];
const DISCO_THF = (temps = ['RT', '4'], o = {}) => [
  ...series(o.rid || 'thf', [50, 70, 80], o.name || 'THF', o.min || 6, 24, temps, o.extra || {}),
  st(`${o.rid || 'thf'}@100`, `100% ${o.name || 'THF'} (2 changes)`, o.min || 6, 24, temps, Object.assign({ crit: true, reps: 2 }, o.extra || {})),
];

/* ---------- Protocols ---------- */
const PROTOCOLS = [
  /* ===== HYDROPHOBIC ===== */
  { id: '3disco', name: '3DISCO', family: 'hidrofobik', ref: 'Ertürk et al., 2012, Nat Protoc 7:1983 (doi:10.1038/nprot.2012.119)', rimName: 'DBE (n = 1.562)',
    reagents: 'THF in water (50, 70, 80, 100%), DCM, DBE; all at room temperature in a fume hood',
    pros: 'Simple and fast: 3 h to 3 days depending on the tissue, with very high transparency. Table 1 of the protocol covers brain, brain stem, spinal cord, lung, spleen, lymph nodes and mammary glands.',
    cons: 'GFP in cleared brains has a half-life of about 1–2 days, so samples must be imaged quickly and cannot be stored long. The tissue shrinks; skipping the graded steps increases shrinkage and distortion.',
    timeNote: 'Ertürk et al., 2012, Table 1 (room temperature, rotating): spinal cord, lung, spleen 30 min per THF step and 3 × 30 min in 100% THF, DCM 20 min, DBE at least 15 min; brain stem 1 h per step, 2 × 1 h 100%, DCM 45 min, DBE at least 30 min; whole brain 1 h per step, 100% THF 1 h + overnight + 1 h, no DCM, DBE at least 3 h (long protocol: 12 h per step, 3 × 12 h, DBE 1–2 days); mammary gland and lymph node 20 min per step, DCM 15 min.',
    fp: { gfp: ['sinirli', 'GFP in cleared brains has a half-life of about 1–2 days.'], tdt: ['sinirli', 'Not reported; the same solvents quench fluorescent proteins.'] }, ab: ['sinirli', 'The protocol has no whole-mount immunolabeling; 3DISCO+Abs and iDISCO add it.'],
    suit: SUIT(NT, { mouse_brain: ['ideal', 'Whole brain: 1 h per THF step, no DCM.'], spinal_cord: OK('ideal'), cerebellum: ['uygun', 'Brain stem protocol: 1 h per step, DCM 45 min.'], liver: ['uygunsuz', 'No bleaching step; heme remains.'], femur: ['uygunsuz', 'No decalcification step.'], eye: NO_MEL }),
    stages: [FIX(), ...LABEL(), ...DYE(),
      st('thf@50', 'THF 50%', 0.5, 1, ['RT'], { soft: true, noScale: true, typ: 0.5, tt: { mouse_brain: [1, 12, 1], rat_brain: [1, 12, 1], cerebellum: [1, 2, 1] } }),
      st('thf@70', 'THF 70%', 0.5, 1, ['RT'], { soft: true, noScale: true, typ: 0.5, tt: { mouse_brain: [1, 12, 1], rat_brain: [1, 12, 1], cerebellum: [1, 2, 1] } }),
      st('thf@80', 'THF 80%', 0.5, 1, ['RT'], { soft: true, noScale: true, typ: 0.5, tt: { mouse_brain: [1, 12, 1], rat_brain: [1, 12, 1], cerebellum: [1, 2, 1] } }),
      st('thf@100', '100% THF (several changes)', 0.5, 1, ['RT'], { crit: true, reps: 3, noScale: true, typ: 0.5, tt: { mouse_brain: [1, 16, 6], rat_brain: [1, 16, 6], cerebellum: [1, 2, 1] } }),
      st('dcm', 'DCM (not used for whole brains)', 0.25, 0.75, ['RT'], { crit: true, noScale: true, typ: 0.33, only: ALLTIS.filter(t => !['mouse_brain', 'rat_brain'].includes(t)), tt: { cerebellum: [0.5, 1, 0.75] } }),
      st('dbe', 'RI matching with DBE', 0.25, null, ['RT'], { crit: true, rim: true, noScale: true, typ: 1, tt: { mouse_brain: [3, null, 4], rat_brain: [3, null, 4], cerebellum: [0.5, null, 1] } })] },

  { id: '3discoAbs', name: '3DISCO+Abs', family: 'hidrofobik', ref: 'Belle et al., 2014, Cell Rep 9:1191 (doi:10.1016/j.celrep.2014.10.037); step times: Adolfs et al., 2021, STAR Protoc 2:100669 (modified from Belle et al.; doi:10.1016/j.xpro.2021.100669)', rimName: 'DBE (n = 1.562)',
    reagents: 'PBSGT (PBS + 0.2% gelatin + 0.5% Triton X-100 + 0.01% thimerosal or sodium azide), antibodies in PBSGT + 0.1% saponin, THF (50, 80, 100%), DCM, DBE', labelAlways: true,
    pros: 'Whole-mount immunolabeling followed by 3DISCO clearing and light-sheet imaging of axon tracts in embryos and postnatal brains. Samples kept in DBE at room temperature for months without a clear loss of staining (protocol authors).',
    cons: 'Long antibody steps (a week for E13–18 embryos, 10 days at P0). Shown on embryos and young brains up to P15. DBE samples must not go into the fridge (they turn opaque).',
    timeNote: 'STAR Protocols 2021: PBSGT blocking at RT (E12 3 h, E13–18 24 h, P0 36 h) → primary antibody in PBSGT + 0.1% saponin at 37 °C (3, 7 or 10 days) → 6 washes of 1 h in PBSGT → secondary antibody at 37 °C (2 days; 4 days at P0) → 6 washes → THF 50% overnight → 80%, 100%, 100% THF 1 h each (30 min at E11.5, 90 min at P2–P15) → DCM 20 min or until the sample sinks → DBE overnight, all solvent steps at RT.',
    fp: { gfp: ['sinirli', 'GFP was detected with anti-GFP antibodies.'], tdt: ['sinirli', 'Not tested.'] }, ab: ['ideal', 'Whole-mount immunolabeling of embryos and young brains.'],
    suit: SUIT(NT, { embryo: ['ideal', 'E12–E18 embryos.'], human_block: ['sinirli', 'Not tested on human tissue.'], liver: ['uygunsuz', 'No bleaching step.'], femur: ['uygunsuz', 'No decalcification step.'], eye: NO_MEL }),
    stages: [FIX(), st('pbsgt', 'Blocking/permeabilization in PBSGT (RT)', 24, 36, ['RT'], { crit: true, noScale: true, typ: 24 }),
      st('primary', 'Primary antibody in PBSGT + 0.1% saponin (37 °C)', 168, 240, ['37'], { crit: true, noScale: true, typ: 168, dil: ['pbsgt'] }),
      st('pbsgt', 'Wash: 6 × 1 h PBSGT', 6, 12, ['RT'], { soft: true, noScale: true }),
      st('secondary', 'Secondary antibody in PBSGT + 0.1% saponin (37 °C)', 48, 96, ['37'], { crit: true, noScale: true, typ: 48, dil: ['pbsgt'] }),
      st('pbsgt', 'Wash: 6 × 1 h PBSGT', 6, 12, ['RT'], { soft: true, noScale: true }), ...DYE(),
      st('thf@50', 'THF 50% (overnight)', 12, 18, ['RT'], { soft: true, noScale: true, typ: 16 }),
      st('thf@80', 'THF 80%', 1, 1.5, ['RT'], { soft: true, noScale: true }),
      st('thf@100', '100% THF (2 changes)', 1, 1.5, ['RT'], { crit: true, reps: 2, noScale: true }),
      st('dcm', 'DCM (until the sample sinks)', 0.33, 1, ['RT'], { crit: true, noScale: true }), st('dbe', 'RI matching with DBE (overnight)', 12, null, ['RT'], { crit: true, rim: true, noScale: true })] },

  { id: 'idisco', name: 'iDISCO (methanol)', family: 'hidrofobik', ref: 'Renier et al., 2014, Cell 159:896 (doi:10.1016/j.cell.2014.10.010; full text not available); immunolabeling followed by 3DISCO clearing with THF, as described in Renier et al., 2016 (Cell 165:1789); idisco.info protocol update log (THF replaced by DCM/methanol in May 2016)', rimName: 'DBE (n = 1.562)',
    reagents: 'Methanol, THF, DCM, DBE', pros: 'Whole-mount immunolabeling of large cleared samples, from perinatal embryos to adult organs such as brains and kidneys (abstract): methanol pretreatment with H₂O₂ bleaching, DMSO/glycine permeabilization, then 3DISCO clearing (THF, DCM, DBE).', cons: 'THF clearing shrinks the brain (about 50% in volume as cited by Renier et al., 2016), which prevented automatic atlas registration; iDISCO+ was developed to fix this. Antibodies must survive methanol.',
    when: 'When the tissue is lipid-dense (white matter, myelin); maximal lipid and pigment removal, low background.',
    timeNote: 'Pretreatment and immunolabeling as in the iDISCO+ bench protocol; clearing as in 3DISCO (Ertürk et al., 2012: brain THF 50, 70, 80% 1 h each, 100% 1 h + overnight + 1 h, DBE; organs also DCM).',
    fp: { gfp: ['sinirli', 'The protocols read here rely on antibodies, not on native fluorescence.'], tdt: ['sinirli', 'Not tested.'] }, ab: ['ideal', 'Developed for whole-organ immunolabeling.'],
    suit: SUIT(NT, { mouse_brain: ['ideal', 'Adult brains (abstract).'], kidney: ['uygun', 'Adult kidneys (abstract).'], embryo: ['ideal', 'Perinatal embryos (abstract).'], liver: ['uygunsuz', 'No decolorization beyond H₂O₂ bleaching was described for heme-rich organs in the sources read.'], femur: ['uygunsuz', 'No decalcification step.'], eye: NO_MEL }),
    stages: [FIX(),
      ...series('meoh', [20, 40, 60, 80], 'Pretreatment: methanol', 1, 2, ['RT']),
      st('meoh@100', 'Pretreatment: 100% methanol (2 changes)', 1, 4, ['RT'], { crit: true, reps: 2 }),
      st('dcm_meoh', 'Optional: 66% DCM / 33% methanol (lipid-dense tissue)', 8, 24, ['RT'], { opt: true }),
      st('meoh@100', 'Pretreatment: 100% methanol wash', 1, 4, ['RT'], { opt: true }),
      st('h2o2_meoh', 'Bleaching: H₂O₂ + DMSO + methanol (overnight)', 8, 24, ['4'], { crit: true, strictMax: 48 }),
      ...series('meoh', [80, 60, 40, 20], 'Rehydration: methanol', 1, 2, ['RT']),
      st(['ptx', 'pbs'], 'PTx.2 wash (2 changes)', 1, 4, ['RT'], { soft: true, reps: 2 }),
      ...LABEL({ dil1: ['ptwhAb', 'ptwh'], dil2: ['ptwhAb2', 'ptwh'] }), ...DYE(), ...DISCO_THF(['RT'], { min: 1 }),
      st('dcm', '100% DCM', 0.25, 1.5, ['RT'], { crit: true }), st('dbe', 'RI matching with DBE', 2, null, ['RT'], { crit: true, rim: true })] },

  { id: 'idiscoMF', name: 'iDISCO (methanol-free)', family: 'hidrofobik', ref: 'Methanol-free pretreatment: iDISCO+ bench protocol (Dec 2016, idisco.info); clearing with THF → DCM → DBE as in the original iDISCO, which used 3DISCO clearing (Renier et al., 2014; Renier et al., 2016; Ertürk et al., 2012)', rimName: 'DBE (n = 1.562)',
    reagents: 'PBS + Triton + DMSO, multi-detergent, THF, DCM, DBE', pros: 'For epitopes that do not survive methanol: the alternative pretreatment of the bench protocol uses no methanol and no H₂O₂.', cons: 'The bench protocol limits the methanol-free pretreatment to samples < 1 mm (adult) or embryos; delipidation and background are weaker in thick, lipid-rich tissue. THF/DCM/DBE still reduce FP signal over time.',
    when: 'Methanol-sensitive antigens in samples thinner than 1 mm or in embryos.',
    timeNote: 'Bench protocol (Dec 2016) alternative pretreatment, for adult samples under 1 mm and embryos: PTx.2 2 × 1 h → PBS / 0.2% Triton X-100 / 20% DMSO at 37 °C overnight → PBS / 0.1% Tween-20 / 0.1% Triton X-100 / 0.1% deoxycholate / 0.1% NP-40 / 20% DMSO at 37 °C overnight → PTx.2 2 × 1 h, then immunolabeling (hindbrain + cerebellum: 3 days per antibody). Clearing here is the THF → DCM → DBE series of the original iDISCO; the idisco.info update log replaced THF with DCM/methanol in May 2016, and the Dec 2016 bench protocol clears with methanol, 66% DCM / 33% methanol and DCM.',
    fp: { gfp: ['sinirli', 'The pretreatment has no methanol or H₂O₂, but THF, DCM and DBE are the 3DISCO solvents, in which GFP in cleared brains has a half-life of about 1–2 days (Ertürk et al., 2012); boost weak signal with anti-GFP.'], tdt: ['sinirli', 'Not reported; the same solvents quench fluorescent proteins.'] }, ab: ['ideal', 'For methanol-sensitive antigens.'],
    suit: SUIT(['sinirli', 'The bench protocol limits the methanol-free pretreatment to adult samples under 1 mm and to embryos.'], { brain_slice: OK('ideal'), embryo: OK('ideal'), mouse_brain: ['sinirli', 'Bench protocol: methanol-free pretreatment is for samples < 1 mm or embryos.'], cerebellum: ['sinirli', 'The bench protocol limits the methanol-free pretreatment to samples < 1 mm or embryos; the mouse cerebellum is about 3 mm thick.'], spinal_cord: ['sinirli', 'The bench protocol limits the methanol-free pretreatment to samples < 1 mm or embryos; the lumbar cord is about 2 mm thick and rich in myelin.'], rat_brain: ['uygunsuz', 'Far thicker than the < 1 mm limit of the methanol-free pretreatment.'], liver: ['uygunsuz', 'No bleaching step.'], femur: ['uygunsuz', 'No decalcification step.'], eye: NO_MEL, adipose: ['uygunsuz', 'Thicker than the < 1 mm limit of the methanol-free pretreatment.'], human_block: ['uygunsuz', 'Thicker than the < 1 mm limit of the methanol-free pretreatment.'] }),
    stages: [FIX(),
      st(['ptx', 'pbs'], 'PTx.2 wash (2 changes)', 1, 4, ['RT'], { soft: true, reps: 2 }),
      st('aqperm', 'PBS / 0.2% Triton / 20% DMSO (overnight)', 12, 48, ['37'], { crit: true }),
      st('multidet', 'Multi-detergent / 20% DMSO (overnight)', 12, 48, ['37'], { crit: true }),
      st(['ptx', 'pbs'], 'PTx.2 wash (2 changes)', 1, 4, ['RT'], { soft: true, reps: 2 }),
      ...LABEL({ dil1: ['ptwhAb', 'ptwh'], dil2: ['ptwhAb2', 'ptwh'] }), ...DYE(), ...DISCO_THF(['RT'], { min: 1 }),
      st('dcm', '100% DCM', 0.25, 1.5, ['RT'], { crit: true }), st('dbe', 'RI matching with DBE', 2, null, ['RT'], { crit: true, rim: true })] },

  { id: 'idiscoplus', name: 'iDISCO+', family: 'hidrofobik', ref: 'Renier et al., 2016, Cell 165:1789 (doi:10.1016/j.cell.2016.05.007); iDISCO+ bench protocol, December 2016', rimName: 'DBE (n = 1.562)',
    reagents: 'Methanol series, 66% DCM / 33% methanol, 5% H₂O₂ in methanol (4 °C), PTx.2, permeabilization solution (PTx.2 + 0.3 M glycine + 20% DMSO), blocking solution (PTx.2 + 6% donkey serum + 10% DMSO), antibodies in PTwH (PBS + 0.2% Tween-20 + 10 µg/mL heparin) with DMSO and donkey serum, DCM, DBE', pros: 'THF is replaced by methanol and DCM: whole-brain volume shrinkage was about 11%, against about 50% reported for 3DISCO, so scans register automatically to the Allen atlas. Whole adult brains were immunolabeled for c-Fos, Arc, Egr-1, pS6 and Npas4 and imaged more than 6 mm deep.', cons: 'Antibodies must survive methanol (test on 20 µm sections kept 3 h in methanol). Long antibody steps (7 days per antibody for a whole brain). The paper detected YFP with antibodies rather than by its own fluorescence.',
    when: 'When the tissue is lipid-dense; maximal lipid and pigment removal.',
    timeNote: 'Bench protocol (Dec 2016): methanol 20–100%, 1 h each → 100% methanol 1 h, chilled → 66% DCM / 33% methanol overnight → 2 × methanol → 5% H₂O₂ in methanol overnight at 4 °C → rehydration 1 h per step → PTx.2 2 × 1 h → permeabilization and blocking at 37 °C (up to 2 days each) → primary and secondary antibodies at 37 °C for n days each (embryos 1–4, adult organ 4, hindbrain + cerebellum 3, hemisphere 5, whole brain 7), PTwH washes until the next day → methanol 20–100%, 1 h each → 66% DCM / 33% methanol 3 h → DCM 2 × 15 min → DBE.',
    fp: { gfp: ['sinirli', 'Not used in the paper: YFP was detected with antibodies.'], tdt: ['sinirli', 'Not tested in the paper.'] }, ab: ['ideal', 'Developed for whole-organ immunolabeling.'],
    suit: SUIT(NT, { rat_brain: ['sinirli', 'Kirchner et al. (2020, J Vis Exp) used iDISCO on young rat brains cut into sagittal quarters (about 3 mm): 2 days of glycine/DMSO permeabilization, 2 days of blocking and 7 days per antibody at 37 °C, at least 26 days in all; a whole rat brain was not shown.'], mouse_brain: ['ideal', 'Whole brain: 7 days per antibody.'], cerebellum: ['ideal', 'Hindbrain + cerebellum: 3 days per antibody.'], embryo: ['ideal', 'E10–E18: 1–4 days per antibody.'], kidney: ['uygun', 'Adult organs: 4 days per antibody.'], liver: ['uygun', 'Adult organs: 4 days per antibody.'], heart: ['uygun', 'Adult organs: 4 days per antibody.'], femur: ['uygunsuz', 'No decalcification step.'], eye: NO_MEL }),
    stages: [FIX(),
      ...series('meoh', [20, 40, 60, 80], 'Pretreatment: methanol', 1, 2, ['RT']),
      st('meoh@100', 'Pretreatment: 100% methanol (2 changes)', 1, 4, ['RT'], { crit: true, reps: 2 }),
      st('dcm_meoh', 'Overnight 66% DCM / 33% methanol', 8, 24, ['RT'], { crit: true }),
      st('meoh@100', 'Pretreatment: 100% methanol wash', 1, 4, ['RT'], { soft: true }),
      st('h2o2_meoh', 'Bleaching: 5% H₂O₂ / methanol (overnight)', 8, 24, ['4'], { crit: true, strictMax: 48 }),
      ...series('meoh', [80, 60, 40, 20], 'Rehydration: methanol', 1, 2, ['RT']),
      st(['ptx', 'pbs'], 'PTx.2 wash (2 changes)', 1, 4, ['RT'], { soft: true, reps: 2 }),
      ...LABEL({ dil1: ['ptwhAb', 'ptwh'], dil2: ['ptwhAb2', 'ptwh'] }), ...DYE(),
      ...series('meoh', [20, 40, 60, 80], 'Dehydration: methanol', 1, 2, ['RT']),
      st('meoh@100', 'Dehydration: 100% methanol (2 changes)', 1, 4, ['RT'], { crit: true, reps: 2 }),
      st('dcm_meoh', '66% DCM / 33% methanol', 2, 6, ['RT'], { crit: true }),
      st('dcm', '100% DCM (2 × 15 min)', 0.25, 1.5, ['RT'], { crit: true, reps: 2 }),
      st('dbe', 'RI matching with DBE', 2, null, ['RT'], { crit: true, rim: true })] },

  { id: 'scidisco', name: 'sciDISCO', family: 'hidrofobik', ref: 'Buxton, Jalufka, Hruska, Kubaney and McCreedy, 2025, Front Neurosci 19:1601360 (doi:10.3389/fnins.2025.1601360)', rimName: 'ECi (n = 1.558)',
    reagents: 'Methanol series, 66% DCM / 33% methanol (benzotrifluoride can replace DCM), PTwH (PBS + 0.2% Tween-20 + 10 µg/mL heparin + 0.02% NaN₃), primary diluent PTwH + 5% DMSO + 3% donkey serum, secondary diluent PTwH + 5% donkey serum, 2% low-melt agarose, ethyl cinnamate',
    pros: 'An iDISCO+ variant for the intact and the contused mouse spinal cord: the cord is held straight in a 3D-printed polypropylene holder, delipidated before staining, stained 2 days per antibody at 37 °C and cleared in ethyl cinnamate instead of DBE; clearing and labeling take as little as 9 days (12 for iDISCO+, 16 for PACT in the same study). Benzotrifluoride was shown as a replacement for DCM.',
    cons: 'The solvents quench endogenous fluorescent proteins: RFP was detected with an anti-RFP antibody. Shrinkage was not measured, and the straightener may distort the cord. Mouse only.',
    timeNote: 'Perfusion with PBS and 4% PFA; spinal column post-fixed 12–24 h at 4 °C · methanol 20–80%, 100% 1 h each · 66% DCM / 33% methanol overnight (12–24 h) · methanol 100% 2 × 30 min, 80–20% 1 h each, PBS 30 min · PTwH 2 × 30 min · primary 2 d at 37 °C · PTwH 5 × 30 min, the last overnight · secondary 2 d at 37 °C · the same washes · 2% agarose · methanol 20–80% 1 h each, 100% overnight · 66% DCM / 33% methanol 3 h · DCM 2 × 15 min · ECi ≥ 1 day, fresh ECi ≥ 2 h before imaging.',
    fp: { gfp: ['uygunsuz', 'Organic solvents quench endogenous fluorescence; the RFP reporter was detected with an anti-RFP antibody.'], tdt: ['uygunsuz', 'Quenched by the solvents; RFP was detected with an anti-RFP antibody.'] },
    ab: ['ideal', 'NeuN, Lyve1, RFP, S100a8 and V5 antibodies, 2 days each at 37 °C.'],
    suit: SUIT(['sinirli', 'Developed for the mouse spinal cord; other tissues were not tested.'], { spinal_cord: ['ideal', 'Intact and contused mouse spinal cord.'],
      femur: ['uygunsuz', 'No decalcification step.'], eye: NO_MEL, liver: ['uygunsuz', 'No bleaching step for heme-rich organs.'] }),
    stages: [st('pfa4', 'Post-fixation of the spinal column (4% PFA, 12–24 h at 4 °C, after perfusion)', 12, 24, ['4'], { crit: true, strictMax: 48, fix: true, noScale: true, typ: 18 }),
      ...series('meoh', [20, 40, 60, 80], 'Methanol (1 h)', 1, 2, ['RT'], { typ: 1, tt: { spinal_cord: [0.8, 2, 1] } }),
      st('meoh@100', 'Methanol 100% (1 h)', 1, 2, ['RT'], { soft: true, typ: 1, tt: { spinal_cord: [0.8, 2, 1] } }),
      st('dcm_meoh', '66% DCM / 33% methanol, overnight (12–24 h)', 12, 24, ['RT'], { crit: true, typ: 16, tt: { spinal_cord: [12, 24, 16] } }),
      st('meoh@100', 'Methanol 100% (2 × 30 min)', 0.8, 2, ['RT'], { soft: true, reps: 2, typ: 0.5, tt: { spinal_cord: [0.8, 2, 0.5] } }),
      ...series('meoh', [80, 60, 40, 20], 'Methanol (rehydration, 1 h)', 1, 2, ['RT'], { typ: 1, tt: { spinal_cord: [0.8, 2, 1] } }),
      st('pbs', 'PBS (30 min)', 0.4, 2, ['RT'], { soft: true, typ: 0.5, noScale: true }),
      st(['ptwh', 'ptxwh'], 'PTwH (2 × 30 min)', 0.8, 4, ['RT'], { soft: true, reps: 2, typ: 0.5, noScale: true }),
      st('primary', 'Primary antibody in PTwH + 5% DMSO + 3% donkey serum (2 d, 37 °C)', 36, 72, ['37'], { label: true, crit: true, typ: 48, minScale: 0.35, dil: ['ptwhAb'], tt: { spinal_cord: [36, 72, 48] } }),
      st(['ptwh', 'ptxwh'], 'PTwH washes (5 × 30 min, the last overnight)', 14, 30, ['RT'], { label: true, soft: true, typ: 18, noScale: true }),
      st('secondary', 'Secondary antibody in PTwH + 5% donkey serum, filtered (2 d, 37 °C)', 36, 72, ['37'], { label: true, crit: true, typ: 48, minScale: 0.35, dil: ['ptwhDs5'], tt: { spinal_cord: [36, 72, 48] } }),
      st(['ptwh', 'ptxwh'], 'PTwH washes (5 × 30 min, the last overnight)', 14, 30, ['RT'], { label: true, soft: true, typ: 18, noScale: true }), ...DYE(),
      ...series('meoh', [20, 40, 60, 80], 'Methanol after agarose embedding (1 h)', 1, 2, ['RT'], { typ: 1, tt: { spinal_cord: [0.8, 2, 1] } }),
      st('meoh@100', 'Methanol 100%, overnight', 12, 24, ['RT'], { crit: true, typ: 16, tt: { spinal_cord: [12, 24, 16] } }),
      st('dcm_meoh', '66% DCM / 33% methanol (3 h)', 2, 6, ['RT'], { crit: true, typ: 3, tt: { spinal_cord: [2, 6, 3] } }),
      st('dcm', 'DCM (2 × 15 min)', 0.4, 2, ['RT'], { crit: true, reps: 2, typ: 0.25, noScale: true }),
      st('eci', 'Ethyl cinnamate ≥ 1 day, then fresh ECi ≥ 2 h before imaging', 24, null, ['RT'], { crit: true, rim: true, typ: 26, tt: { spinal_cord: [24, null, 26] } })] },

  { id: 'udisco', name: 'uDISCO', family: 'hidrofobik', ref: 'Pan et al., 2016, Nat Methods 13:859 (doi:10.1038/nmeth.3964)', rimName: 'BABB-D4 (BABB + diphenyl ether, n ≈ 1.56)',
    reagents: 'tert-Butanol in water (30, 50, 70, 80, 90, 96, 100%) at 34–35 °C, DCM, BABB-D (BABB 1:2 mixed with diphenyl ether 4:1, 10:1 or 15:1, plus 0.4% vitamin E)',
    pros: 'Shrinks organs and whole rodent bodies by up to 65%, so a whole body fits in a light-sheet microscope; GFP stayed bright for weeks longer than with 3DISCO. Intact bones clear without decalcification. Whole bodies are cleared by pumping each solution through the heart.',
    cons: 'Strong shrinkage. tert-Butanol solidifies at 23–26 °C, so the steps run at 34–35 °C. Not compatible with tdTomato in the tests of Qi et al., 2019. BABB-D4 keeps fluorescence better, BABB-D15 gives more transparency.',
    timeNote: 'Pan et al., 2016: tert-butanol 30–100% at 34–35 °C; small tissues (spinal cord, 1 mm slices) 2–4 h per step without DCM; whole brain and intact bones 12 h per step; DCM 45–60 min at RT; BABB-D at RT for at least 2 h until transparent. Whole body: each solution pumped through the heart at 8–10 mL/min for 10–12 h, BABB-D10 for 6–12 h (full table in a supplement that was not available).',
    fp: { gfp: ['ideal', 'GFP stayed bright for weeks longer than with 3DISCO.'], tdt: ['uygunsuz', 'Not compatible with tdTomato in the tests of Qi et al., 2019.'] }, ab: ['sinirli', 'Bones were stained with a dye-conjugated anti-GFP antibody (10 days); whole-organ immunolabeling is not part of the protocol.'],
    suit: SUIT(NT, { mouse_brain: ['ideal', 'Whole brain: 12 h per tert-butanol step.'], spinal_cord: ['ideal', 'Small tissue: 2–4 h per step, no DCM.'], brain_slice: ['ideal', '1 mm slices: 2–4 h per step, no DCM.'], femur: ['sinirli', 'The paper cleared intact bones without decalcification (12 h per step); the simulator still treats unremoved mineral as opaque.'], rat_brain: ['sinirli', 'Rat tissues were cleared, but their step times are in a supplement that was not available; the simulator scales the mouse times.'], whole_body: ['sinirli', 'Each solution is pumped through the heart for 10–12 h; part of the whole-body table is in an unavailable supplement, and the simulator still treats the undecalcified skeleton as opaque.'], liver: ['uygunsuz', 'No decolorization step.'], eye: NO_MEL, human_block: ['uygunsuz', NO_HUMAN_FP] }),
    stages: [FIX(), ...LABEL(), ...DYE(),
      st('tb@30', 'tert-Butanol 30% (34–35 °C)', 12, 14, ['37', '30'], { soft: true, noScale: true, typ: 12, perfWB: true, tt: { spinal_cord: [2, 4, 3], brain_slice: [2, 4, 3], whole_body: [10, 12, 12] } }),
      st('tb@50', 'tert-Butanol 50% (34–35 °C)', 12, 14, ['37', '30'], { soft: true, noScale: true, typ: 12, perfWB: true, tt: { spinal_cord: [2, 4, 3], brain_slice: [2, 4, 3], whole_body: [10, 12, 12] } }),
      st('tb@70', 'tert-Butanol 70% (34–35 °C)', 12, 14, ['37', '30'], { soft: true, noScale: true, typ: 12, perfWB: true, tt: { spinal_cord: [2, 4, 3], brain_slice: [2, 4, 3], whole_body: [10, 12, 12] } }),
      st('tb@80', 'tert-Butanol 80% (34–35 °C)', 12, 14, ['37', '30'], { soft: true, noScale: true, typ: 12, perfWB: true, tt: { spinal_cord: [2, 4, 3], brain_slice: [2, 4, 3], whole_body: [10, 12, 12] } }),
      st('tb@90', 'tert-Butanol 90% (34–35 °C)', 12, 14, ['37', '30'], { soft: true, noScale: true, typ: 12, perfWB: true, tt: { spinal_cord: [2, 4, 3], brain_slice: [2, 4, 3], whole_body: [10, 12, 12] } }),
      st('tb@96', 'tert-Butanol 96% (34–35 °C)', 12, 14, ['37', '30'], { soft: true, noScale: true, typ: 12, perfWB: true, tt: { spinal_cord: [2, 4, 3], brain_slice: [2, 4, 3], whole_body: [10, 12, 12] } }),
      st('tb@100', 'tert-Butanol 100% (34–35 °C)', 12, 14, ['37', '30'], { crit: true, noScale: true, typ: 12, perfWB: true, tt: { spinal_cord: [2, 4, 3], brain_slice: [2, 4, 3], whole_body: [10, 12, 12] } }),
      st('dcm', 'DCM (45–60 min; not needed for small tissues)', 0.75, 1, ['RT'], { crit: true, noScale: true, perfWB: true, only: ALLTIS.filter(t => !['spinal_cord', 'brain_slice', 'thin_slice'].includes(t)) }),
      st('babbd4', 'RI matching with BABB-D (at least 2 h, until transparent)', 2, null, ['RT'], { crit: true, rim: true, noScale: true, perfWB: true, tt: { whole_body: [6, 12, 12] } })] },

  { id: 'fdisco', name: 'FDISCO', family: 'hidrofobik', ref: 'Qi et al., 2019, Sci Adv 5:eaau8355 (doi:10.1126/sciadv.aau8355); step times: Wan et al., 2021, Neurophotonics 8:035007 (FDISCO+, doi:10.1117/1.NPh.8.3.035007)', rimName: 'DBE (n = 1.562), stored at 4 °C',
    reagents: 'THF in dH₂O (50, 70, 80, 100% v/v) brought to pH 9.0 with triethylamine, DBE; peroxides removed with basic aluminium oxide; every step at 4 °C in the dark',
    pros: 'Same chemistry as 3DISCO, but at 4 °C and pH 9.0: in the authors\' tests this kept EGFP best, and cleared slices stored in DBE at 4 °C kept EGFP for weeks. EYFP, tdTomato, lectin-DyLight 649, Cy5 antibodies and PI were kept. Whole brain and spinal cord, organs, muscle, decalcified bone, E16.5 embryos and an adult whole body (without solvent perfusion) were cleared; shrinkage was similar to 3DISCO.',
    cons: 'Every step must stay at 4 °C and the sample is stored at 4 °C (FDISCO+ adds an antioxidant to allow room temperature). Transparency can drop in storage: return the sample to 100% THF for a few hours, then DBE. No decolorization: heme-rich organs such as rat liver stayed red. Immunostaining was shown only on 1 mm slices (iDISCO).',
    timeNote: 'THF series 50, 70, 80, 100% (100% two or three times), all at 4 °C with gentle shaking. Qi et al. give the times per tissue in their supplementary Table S1, which was not available; the times here are from FDISCO+ of the same group: 1 mm slices 1 h per step, whole brain 12 h per step, then DBE.',
    fp: { gfp: ['ideal', 'At 4 °C and pH 9.0 THF kept EGFP best; stored at 4 °C it lasted for weeks.'], tdt: ['ideal', 'tdTomato was kept (Fig. 2 of the paper).'] }, ab: ['sinirli', 'Shown only on 1 mm brain slices, immunostained with iDISCO before clearing.'],
    suit: SUIT(NT, { mouse_brain: OK('ideal'), brain_slice: ['ideal', '1 mm slices: 1 h per THF step.'], spinal_cord: NOTIME, rat_brain: NOTIME, embryo: NOTIME, kidney: ['sinirli', 'Shown in the paper; no decolorization, and its step times are in a supplement that was not available.'], liver: ['uygunsuz', 'No decolorization: residual blood left the liver red in the paper.'], femur: ['uygunsuz', 'This simulation has no decalcification step; the authors decalcified tibias in 0.1 M EDTA (2–3 days, 37 °C) before THF.'], eye: NO_MEL, human_block: ['uygunsuz', NO_HUMAN_FP], whole_body: ['sinirli', 'An adult whole body was cleared by immersion after PFA perfusion; its step times are in a supplement that was not available.'] }),
    stages: [FIX(), ...LABEL(), ...DYE(),
      st('thf9@50', 'THF (pH 9.0) 50%', 12, 24, ['4'], { soft: true, typ: 12, tt: { brain_slice: [1, 2, 1] } }),
      st('thf9@70', 'THF (pH 9.0) 70%', 12, 24, ['4'], { soft: true, typ: 12, tt: { brain_slice: [1, 2, 1] } }),
      st('thf9@80', 'THF (pH 9.0) 80%', 12, 24, ['4'], { soft: true, typ: 12, tt: { brain_slice: [1, 2, 1] } }),
      st('thf9@100', '100% THF (pH 9.0), two or three changes', 12, 24, ['4'], { crit: true, reps: 2, typ: 12, tt: { brain_slice: [1, 2, 1] } }),
      st('dbe', 'RI matching with DBE (store at 4 °C)', 3, null, ['4', 'RT'], { crit: true, rim: true, tt: { brain_slice: [0.5, null, 1] } })] },

  { id: 'sdisco', name: 'sDISCO', family: 'hidrofobik', ref: 'Hahn et al., 2019, J Biophotonics 12:e201800368 (doi:10.1002/jbio.201800368)', rimName: 'Stabilized DBE (n ≈ 1.56)',
    reagents: 'PBS and 4% PFA adjusted to pH 8.3; THF purified over basic aluminium oxide with 250 mg/L BHT added, diluted in PBS pH 8.3 (30–70%) or water (80–96%); 0.3 nm molecular sieve; DBE purified over aluminium oxide with 0.4% propyl gallate',
    pros: 'The 3DISCO chemistry with every solvent freed of peroxides and aldehydes and kept that way: BHT in THF and propyl gallate in DBE. EGFP signal stayed almost constant for a month (24% left in DBE without propyl gallate) and brains could still be imaged after 22 months; YFP and tdTomato were kept too, enough for dendritic spines (confocal and STED) and for activity-dependent tdTomato maps in whole brains. Whole brains, hemispheres and 600 µm slices.',
    cons: 'Solvents must be purified and checked (peroxide strips, Brady test) before use; purified THF loses its stabilizer and can explode after long exposure to air or light, so BHT goes in at once. Slow: 2–3 dehydration steps a day at 4 °C. About 30% linear shrinkage, as in 3DISCO. Propyl gallate labels vessels where blood was left and tints the sample amber. No immunolabeling or decolorization step.',
    timeNote: 'Hahn et al., 2019: perfusion with PBS pH 8.3 + heparin, then 4% PFA pH 8.3; post-fixation overnight at 4 °C → PBS pH 8.3, 3 washes → THF 30, 50, 70% (in PBS pH 8.3), 80, 90, 96% (in water), 2–3 steps a day → pure THF over molecular sieve at least 3 times, 12 h to 1 day each → DBE in THF 50, 70, 80, 96% briefly (no times given) → stabilized DBE 3 times until clear. Everything at 4 °C on a horizontal shaker; samples stored at 4 °C.',
    fp: { gfp: ['ideal', 'EGFP and YFP kept for more than a year in stabilized DBE.'], tdt: ['ideal', 'Activity-dependent tdTomato imaged in whole brains.'] },
    ab: ['uygunsuz', 'The protocol has no immunolabeling step; Hahn et al., 2019 imaged fluorescent proteins and autofluorescence only.'],
    suit: SUIT(NT, { mouse_brain: ['ideal', 'Whole brains and hemispheres of Thy1-EGFP-M, Thy1-YFP-H and Arc-CreERT2 × Ai9 mice.'], brain_slice: ['uygun', '600 µm slices, flattened under a weight during dehydration; the same steps as whole brains.'],
      kidney: ['sinirli', 'Not tested. No decolorization, and propyl gallate reacts with the iron of remaining blood.'], heart: ['sinirli', 'Not tested. No decolorization, and propyl gallate reacts with the iron of remaining blood.'],
      liver: ['uygunsuz', 'No decolorization, and propyl gallate reacts with the iron of remaining blood.'], femur: ['uygunsuz', 'No decalcification step.'], eye: NO_MEL,
      adipose: ['sinirli', 'Not tested; lipid load is very high.'], human_block: ['uygunsuz', NO_HUMAN_FP] }),
    stages: [st('pfa4', 'Post-fixation: 4% PFA pH 8.3, overnight at 4 °C (after perfusion with PBS pH 8.3 and the same PFA)', 12, 24, ['4'], { crit: true, fix: true, noScale: true, typ: 16, strictMax: 48 }),
      st('pbs', 'PBS pH 8.3, 3 washes', 1, 6, ['4', 'RT'], { soft: true, reps: 3, noScale: true, typ: 1 }),
      ...series('thf', [30, 50, 70], 'THF in PBS pH 8.3 (2–3 steps a day, 4 °C)', 8, 12, ['4'], { noScale: true, typ: 8 }),
      ...series('thf', [80, 90, 96], 'THF in water (2–3 steps a day, 4 °C)', 8, 12, ['4'], { noScale: true, typ: 8 }),
      st('thf@100', 'Pure THF over 0.3 nm molecular sieve, at least 3 changes of 12 h to 1 day (4 °C)', 12, 24, ['4'], { crit: true, reps: 3, noScale: true, typ: 12 }),
      st('sdbe', 'RI matching: stabilized DBE, 3 changes until clear (Hahn et al. pass briefly through 50–96% DBE in THF first); 4 °C, shaking; store at 4 °C', 3, null, ['4', 'RT'], { crit: true, rim: true, reps: 3, noScale: true, typ: 4 })] },

  { id: 'vdisco', name: 'vDISCO', family: 'hidrofobik', ref: 'Cai et al., 2019, Nat Neurosci 22:317 (doi:10.1038/s41593-018-0301-3); Cai et al., 2023, Nat Protoc 18:1197, Table 2 (passive vDISCO)', rimName: 'BABB (n = 1.559)', requiresFP: true,
    reagents: 'CUBIC-1 (25%), EDTA, MβCD/acetyl-hydroxyproline perm. solution, nanobooster, THF, DCM, BABB', pros: 'Nanobody boosting turns weak or quenched XFP into a stable far-red (Atto 647N) signal; works passively on organs and by perfusion on whole bodies.', cons: 'Perfusion labeling is not compatible with full-length immunoglobulins. Nanobooster batches differ in penetration and stability (validate on 400 µm slices first).',
    timeNote: 'Cai et al., 2023, Nat Protoc, Table 2 (passive vDISCO, 37 °C for permeabilization and staining, RT for clearing): whole brain perm. 1–2 days, nanobooster 13–15 days, washes 1–2 h each, THF 50/70/80% 2 h each, 100% 2 h + overnight, DCM 1–2 h, BABB at least 12 h; 1 mm slices perm. 4–5 h, staining 2–3 days, THF 45 min, 45 min + 3 h, DCM 15 min, BABB at least 2 h; spinal cord perm. 5–7 h, staining 4–5 days, DCM 30–45 min; heart + thymus decolorization 1 day if bloody, perm. 1 day, staining 8–9 days. Decolorization solution: CUBIC reagent-1 diluted 1:4 in PBS.',
    fp: { gfp: ['ideal', 'Boosted with an anti-GFP nanobody (Atto 647N).'], tdt: ['ideal', 'Boosted with an anti-RFP nanobody.'] }, ab: ['uygunsuz', 'Perfusion labeling with full-length IgG is not compatible; nanobodies are used.'],
    suit: SUIT(NT, { whole_body: ['sinirli', 'Whole-body vDISCO pumps the decolorization, decalcification (10% EDTA) and nanobooster solutions through the heart for days; the stage times here are the organ times.'], mouse_brain: ['ideal', 'Whole brain: nanobooster 13–15 days.'], brain_slice: ['ideal', '1 mm slices: staining 2–3 days.'], spinal_cord: ['ideal', 'Spinal cord: staining 4–5 days.'], heart: ['ideal', 'Heart + thymus: staining 8–9 days, decolorization if bloody.'], femur: ['sinirli', 'Bones were decalcified with 10% EDTA by perfusion in whole-body vDISCO; a passive bone protocol is not in the table.'], eye: NO_MEL, human_block: ['uygunsuz', NO_HUMAN_FP] }),
    stages: [FIX(), st(['cubic1@25', 'cubic1', 'cubicQ@25'], 'Decolorization: CUBIC reagent-1 1:4 in PBS (if blood remains)', 24, 48, ['37', 'RT'], { opt: true, noScale: true, req: ['liver', 'heart', 'kidney', 'femur'] }),
      st('edta', 'Decalcification: 10% (w/v) EDTA in PBS', 48, 168, ['RT', '37'], { only: ['femur'], req: ['femur'], noScale: true, crit: true }),
      st('vperm', 'Permeabilization (vDISCO perm. solution, 37 °C)', 24, 48, ['37'], { crit: true, noScale: true, tt: { brain_slice: [4, 5, 4.5], spinal_cord: [5, 7, 6], heart: [24, 24, 24] } }),
      st('nanobody', 'Nanobooster in perm. solution (anti-GFP/RFP, Atto 647N, 37 °C)', 312, 360, ['37'], { crit: true, noScale: true, typ: 336, dil: ['vperm', 'vwash'], tt: { brain_slice: [48, 72, 60], spinal_cord: [96, 120, 108], heart: [192, 216, 204] } }),
      st(['vwash', 'ptx', 'pbs'], 'Washing solution, then PBS', 3, 8, ['RT'], { soft: true, noScale: true, tt: { brain_slice: [1, 2, 1.5] } }),
      st('thf@50', 'THF 50%', 2, 2.5, ['RT'], { soft: true, noScale: true, tt: { brain_slice: [0.75, 1, 0.75], spinal_cord: [0.75, 1, 0.75] } }),
      st('thf@70', 'THF 70%', 2, 2.5, ['RT'], { soft: true, noScale: true, tt: { brain_slice: [0.75, 1, 0.75], spinal_cord: [0.75, 1, 0.75] } }),
      st('thf@80', 'THF 80%', 2, 2.5, ['RT'], { soft: true, noScale: true, tt: { brain_slice: [0.75, 1, 0.75], spinal_cord: [0.75, 1, 0.75] } }),
      st('thf@100', '100% THF: 2 h, then overnight', 2, 16, ['RT'], { crit: true, reps: 2, noScale: true, typ: 9, tt: { brain_slice: [0.75, 3, 1.9], spinal_cord: [0.75, 8, 4.4] } }),
      st('dcm', 'DCM', 1, 2, ['RT'], { crit: true, noScale: true, tt: { brain_slice: [0.25, 0.5, 0.25], spinal_cord: [0.5, 0.75, 0.6] } }),
      st('babb', 'RI matching with BABB', 12, null, ['RT'], { crit: true, rim: true, noScale: true, tt: { brain_slice: [2, null, 2], spinal_cord: [4, null, 4] } })] },

  { id: 'wilddisco', name: 'wildDISCO', family: 'hidrofobik', ref: 'Mai et al., 2024, Nat Biotechnol 42:617 (doi:10.1038/s41587-023-01846-0); Mai et al., 2026, Nat Protoc 21:4939, Table 4', rimName: 'BABB (n = 1.559)', labelAlways: true,
    reagents: 'Methanol, DCM/methanol (2:1), 25% CUBIC (Quadrol + Triton), EDTA, blocking buffer, antibody buffer with CHAPS + CD5 (heptakis(2,6-di-O-methyl)-β-cyclodextrin), THF, DCM, BABB', pros: 'Standard IgG penetrates whole organs and whole bodies deeply and evenly without aggregating; for wild-type mice.', cons: 'DCM/methanol pretreatment removes lipids and can weaken membrane markers (MBP, CD series).',
    timeNote: 'Mai et al., 2026, Nat Protoc, Table 4 (whole mouse, skin removed): 70% methanol 8 h → DCM/methanol 2:1 overnight → 70% methanol 8 h (passive) → by perfusion: PBS 1 h, 25% CUBIC 2 days, 10% EDTA 2 days, blocking buffer 12 h, primary antibody 7 days, PBS 3 × 12 h, secondary antibody 7 days → THF 70, 90, 100, 100% 12 h each → DCM 2 h → BABB 24–48 h (passive). Times for single organs are not given; the simulator scales the whole-body times.',
    fp: { gfp: ['sinirli', 'DISCO solvents weaken fluorescent proteins.'], tdt: ['sinirli', 'DISCO solvents weaken fluorescent proteins.'] }, ab: ['ideal', 'Whole-organ/whole-body labeling with standard IgG in wild-type mice.'],
    suit: SUIT(NT, { whole_body: ['sinirli', 'Whole mice are labeled by pumping the solutions through the heart (Table 4); in the simulator 2 days of EDTA leave part of the skeleton mineralized.'], eye: NO_MEL, human_block: ['sinirli', 'Developed for mice; perfusion is not possible in a human block.'] }),
    stages: [FIX(),
      st('meoh@70', 'Pretreatment: 70% methanol (8 h)', 8, 10, ['RT'], { crit: true, noScale: true }),
      st('dcm_meoh', 'Pretreatment: DCM/methanol 2:1 (overnight)', 12, 16, ['RT'], { crit: true, noScale: true }),
      st('meoh@70', 'Pretreatment: 70% methanol (8 h)', 8, 10, ['RT'], { soft: true, noScale: true }),
      st(['pbs', 'ptx'], 'PBS wash (1 h by perfusion)', 1, 6, ['RT'], { soft: true, perfWB: true }),
      st(['cubicQ@25', 'cubic1@25', 'cubic1'], 'Decolorization: 25% CUBIC (2 days, refreshed every 12 h)', 24, 48, ['37', 'RT'], { opt: true, perfWB: true, req: ['liver', 'heart', 'kidney', 'femur', 'whole_body'], tt: { whole_body: [48, 60, 48] } }),
      st('edta', 'Decalcification: 10% EDTA (2 days, refreshed every 24 h)', 48, 72, ['37', 'RT'], { only: ['femur', 'whole_body'], req: ['femur', 'whole_body'], noScale: true, crit: true, perfWB: true }),
      st('wblock', 'Blocking: 10% goat serum + 2% Triton X-100 (12 h)', 8, 24, ['37', 'RT'], { soft: true, minScale: 0.35, perfWB: true, tt: { whole_body: [12, 16, 12] } }),
      st('primary', 'Primary IgG in antibody buffer (3% goat serum, 10% CHAPS, 2% Triton, 10% DMSO, 1% CD5)', 72, 240, ABT, { crit: true, typ: 168, minScale: 0.35, dil: ['wabbuf'], perfWB: true, tt: { whole_body: [168, 192, 168] } }),
      st(['ptwh', 'pbs', 'ptx', 'pbst'], 'Wash (PBS 3 × 12 h)', 12, 48, ['RT', '37'], { soft: true, minScale: 0.35, perfWB: true, tt: { whole_body: [36, 48, 36] } }),
      st('secondary', 'Secondary antibody in antibody buffer', 72, 240, ABT, { crit: true, typ: 168, minScale: 0.35, dil: ['wabbuf'], perfWB: true, tt: { whole_body: [168, 192, 168] } }),
      st(['ptwh', 'pbs', 'ptx', 'pbst'], 'Wash (PBS 3 × 12 h)', 12, 48, ['RT', '37'], { soft: true, minScale: 0.35, perfWB: true, tt: { whole_body: [36, 48, 36] } }),
      ...series('thf', [70, 90], 'THF', 2, 12, ['RT'], { tt: { whole_body: [12, 14, 12] } }), st('thf@100', '100% THF (2 changes)', 2, 12, ['RT'], { crit: true, reps: 2, tt: { whole_body: [12, 14, 12] } }),
      st('dcm', 'DCM', 0.5, 3, ['RT'], { crit: true, tt: { whole_body: [2, 3, 2] } }), st('babb', 'RI matching with BABB (refresh after 2 days)', 12, null, ['RT'], { crit: true, rim: true, tt: { whole_body: [24, 48, 24] } })] },

  { id: 'eyedisco', name: 'EyeDISCO', family: 'hidrofobik', ref: 'Vigouroux et al., 2020, eLife 9:e51275 (doi:10.7554/eLife.51275)', rimName: 'DBE (n = 1.562)',
    reagents: 'Methanol series, 11% H₂O₂ in methanol under warm white LED light (3000 K), immunostaining buffer with 0.5% Triton X-100, 5% donkey serum and 20% DMSO, DCM/methanol 2:1, DCM, DBE',
    pros: 'Bleaches the melanin of the eye in methanol under light. The authors chose this to avoid aqueous H₂O₂ at 55 °C (EyeCi), which forms microbubbles that detach the retina and lowers antigenicity. Whole E12–E16 embryos and adult eyes were immunolabeled and imaged by light-sheet and confocal microscopy.',
    cons: 'Adult eyes need about 5 days of depigmentation with the solution refreshed twice a day, and a corneal incision before immunostaining (eyes after P15). Primary antibodies take 7 days. Solvent clearing as in iDISCO+.',
    timeNote: 'Vigouroux et al., 2020: fix overnight at 4 °C → methanol 40%, 80%, 100%, 2 h each at RT → 11% H₂O₂ in methanol under light, 70 rpm: E12–E16 overnight, E16–P7 about 2 days, P7 to adult about 5 days (refresh twice a day) → rehydrate 2 h per step → block 1 day, primary 7 days, wash 1 day, secondary 2 days, wash 1 day, all at RT → agarose embedding → 20% methanol overnight → 40, 60, 80, 100% methanol 2 h each → DCM/methanol 2:1 overnight → DCM 30 min → DBE.',
    fp: { gfp: ['sinirli', 'Not tested in the paper; only antibody labels were imaged.'], tdt: ['sinirli', 'Not tested in the paper; only antibody labels were imaged.'] }, ab: ['ideal', 'Embryos and adult eyes were immunolabeled (7-day primary, 2-day secondary).'],
    suit: SUIT(['sinirli', 'Not tested; for tissue without melanin iDISCO+, which EyeDISCO adapts, is the tested choice.'], { eye: ['ideal', 'Adult eyes: about 5 days of depigmentation.'], embryo: ['ideal', 'E12–E16 embryos: depigmentation overnight.'], human_block: ['sinirli', 'Not tested on human tissue.'] }),
    stages: [FIX(),
      st('meoh@40', 'Dehydration: methanol 40%', 2, 3, ['RT'], { soft: true, noScale: true }),
      st('meoh@80', 'Dehydration: methanol 80%', 2, 3, ['RT'], { soft: true, noScale: true }),
      st('meoh@100', 'Dehydration: 100% methanol', 2, 3, ['RT'], { crit: true, noScale: true }),
      st('h2o2_meoh11', 'Depigmentation: 11% H₂O₂ in methanol under warm white light (refresh twice a day)', 96, 144, ['RT'], { crit: true, needLight: true, noScale: true, typ: 120, tt: { embryo: [12, 24, 16] } }),
      st('meoh@80', 'Rehydration: methanol 80%', 2, 3, ['RT'], { soft: true, noScale: true }),
      st('meoh@40', 'Rehydration: methanol 40%', 2, 3, ['RT'], { soft: true, noScale: true }),
      st(['pbs', 'ptx'], 'PBS', 2, 3, ['RT'], { soft: true, noScale: true }),
      ...LABEL({ dil1: ['ptwhAb', 'ptwh'], dil2: ['ptwhAb2', 'ptwh'] }), ...DYE(),
      st('meoh@20', 'Methanol 20% (overnight)', 12, 16, ['RT'], { soft: true, noScale: true }),
      ...series('meoh', [40, 60, 80], 'Dehydration: methanol', 2, 3, ['RT'], { noScale: true }),
      st('meoh@100', 'Dehydration: 100% methanol', 2, 3, ['RT'], { crit: true, noScale: true }),
      st('dcm_meoh', '66% DCM / 33% methanol (overnight)', 12, 16, ['RT'], { crit: true, noScale: true }),
      st('dcm', '100% DCM (30 min)', 0.5, 1, ['RT'], { crit: true, noScale: true }), st('dbe', 'RI matching with DBE', 12, null, ['RT'], { crit: true, rim: true, noScale: true })] },

  { id: 'eyeci', name: 'EyeCi', family: 'hidrofobik', ref: 'Henning, Osadnik and Malkemper, 2019, Exp Eye Res 180:137 (doi:10.1016/j.exer.2018.12.001)', rimName: 'ECi (n = 1.558)',
    reagents: '10% H₂O₂ in PBS (3 mL per eye), PTx.2, iDISCO+ permeabilization (PTx.2 + 20% DMSO + 0.3 M glycine) and blocking (PTx.2 + 6% donkey serum + 10% DMSO) solutions, antibody buffer I (PTwH + 5% DMSO + 3% donkey serum), buffer II (PTwH + 3% donkey serum), PTwH, 1% low-melt agarose, ethanol 25–70% at pH 9.0, 100% ethanol, ethyl cinnamate',
    pros: 'Whole adult mouse eyes: the melanin of the pigment epithelium and choroid is bleached with warm H₂O₂, the eye is immunostained as in iDISCO+ and cleared with ethanol and ethyl cinnamate, a nontoxic food additive. Antibodies injected into the vitreous (2 × 25 µL, 30 G Hamilton syringe) stained the whole ocular and retinal vasculature (CD31); S-opsin stained by immersion alone. About 7.4 days in total, then light-sheet imaging.',
    cons: 'Longer bleaching or stronger H₂O₂ harmed immunoreactivity and the tissue, and Vigouroux et al., 2020 report that aqueous H₂O₂ at 55 °C forms microbubbles that can detach the retina. Methanol strongly weakened CD31 labeling, so ethanol is used. Eye orientation cannot be marked with dyes or incisions. ECi solidifies at 6–8 °C: clear and store at RT.',
    timeNote: 'Henning et al., 2019, Table 3: perfusion (PBS/heparin, 4% PFA) and enucleation → 4% PFA 3 h at 4 °C → PBS 1 h (2 changes) → 10% H₂O₂ in PBS 3 h at 55 °C in the dark, hole in the lid → PTx.2 2 h, several changes (the first at 55 °C) → permeabilization 16 h and blocking 10 h at 37 °C → primary antibody injected into the eye, then buffer I 36 h at 37 °C → PTwH 24 h → secondary injected, then buffer II 24 h at 37 °C → PTwH 24 h in the dark → 1% low-melt agarose → ethanol 25, 50, 70% (pH 9.0) 3 h each, 100% 1 h and overnight, all at 4 °C → 1 h at RT → ECi 6–8 h at RT.',
    fp: { gfp: ['uygunsuz', 'Not tested; heat and H₂O₂ bleach fluorescent proteins, and the authors expect even labels applied in vivo not to survive the bleaching.'], tdt: ['uygunsuz', 'Not tested; heat and H₂O₂ bleach fluorescent proteins.'] },
    ab: ['ideal', 'CD31 (vasculature, antibody injected into the eye) and S-opsin (immersion only).'],
    suit: SUIT(['uygunsuz', 'Designed for the dissected adult mouse eye.'], { eye: ['ideal', 'Whole adult mouse eyes (2–6 months old).'] }),
    stages: [st('pfa4', 'Post-fixation: 4% PFA, 3 h at 4 °C (after perfusion with PBS/heparin and 4% PFA, and enucleation)', 3, 4, ['4'], { crit: true, fix: true, noScale: true, typ: 3, strictMax: 24 }),
      st('pbs', 'PBS wash, 1 h (PBS changed twice)', 1, 2, ['RT'], { soft: true, noScale: true, typ: 1 }),
      st('h2o2aq', 'Melanin bleaching: 10% H₂O₂ in PBS, 3 mL per eye, 3 h at 55 °C in the dark; cut a small hole into the lid so the gas can escape', 3, 4, ['50'], { crit: true, needHeat: true, noScale: true, typ: 3, strictMax: 6 }),
      st(['ptx', 'pbs'], 'PTx.2 wash, several changes, 2 h at RT (bring the first change to 55 °C)', 2, 3, ['RT'], { soft: true, noScale: true, typ: 2 }),
      st('permsol', 'Permeabilization (iDISCO+ solution), 16 h at 37 °C on a rotator', 16, 24, ['37'], { label: true, soft: true, noScale: true, typ: 16 }),
      st('block', 'Blocking (iDISCO+ solution), 10 h at 37 °C', 10, 16, ['37'], { label: true, soft: true, noScale: true, typ: 10 }),
      st('primary', 'Primary antibody: 50 µL in buffer I injected into the vitreous (2 × 25 µL), then 36 h in buffer I at 37 °C on a rotator', 36, 48, ['37'], { label: true, crit: true, noScale: true, typ: 36, dil: ['ptwhAb'] }),
      st(['ptwh', 'pbs'], 'PTwH wash, several changes, 24 h at RT', 24, 36, ['RT'], { label: true, soft: true, noScale: true, typ: 24 }),
      st('secondary', 'Secondary antibody (F(ab′)₂, 1:500) in buffer II, filtered and centrifuged: 50 µL injected into the vitreous, then 24 h at 37 °C in the dark', 24, 36, ['37'], { label: true, crit: true, noScale: true, typ: 24, dil: ['ptwhAb2'] }),
      st(['ptwh', 'pbs'], 'PTwH wash in the dark, several changes, 24 h at RT', 24, 36, ['RT'], { label: true, soft: true, noScale: true, typ: 24 }),
      st('etoh@25', 'Ethanol 25% (pH 9.0), 3 h at 4 °C (eye embedded in 1% low-melt agarose)', 3, 4, ['4'], { soft: true, noScale: true, typ: 3 }),
      st('etoh@50', 'Ethanol 50% (pH 9.0), 3 h at 4 °C', 3, 4, ['4'], { soft: true, noScale: true, typ: 3 }),
      st('etoh@70', 'Ethanol 70% (pH 9.0), 3 h at 4 °C', 3, 4, ['4'], { soft: true, noScale: true, typ: 3 }),
      st('etoh@100', 'Ethanol 100%, 1 h at 4 °C', 1, 2, ['4'], { soft: true, noScale: true, typ: 1 }),
      st('etoh@100', 'Ethanol 100%, overnight (16 h) at 4 °C', 12, 24, ['4'], { crit: true, noScale: true, typ: 16 }),
      st('eci', 'ECi at RT until transparent, 6–8 h (warm the sample to RT for 1 h first; store dark in full, air-tight tubes)', 6, null, ['RT'], { crit: true, rim: true, noScale: true, typ: 7 })] },

  { id: '2eci', name: '2ECi', family: 'hidrofobik', ref: 'Masselink et al., 2019, Development 146:dev166884 (doi:10.1242/dev.166884)', rimName: 'Ethyl cinnamate (n = 1.558)',
    reagents: '1-Propanol in PBS (30, 50, 70%, 2 × 99.7%) brought to pH 9.0–9.5 with triethylamine, ethyl cinnamate (ECi)',
    pros: 'Of the alcohols tested on organoids (methanol, ethanol, 4-butanol, 1-propanol), basic 1-propanol kept fluorescent proteins best. Low-toxicity ECi as the final medium. Shown on cerebral organoids, Drosophila, zebrafish, axolotl and Xenopus.',
    cons: 'Larger samples need longer steps (6–12 h per step). Mouse organs were not tested in the paper.',
    timeNote: 'Masselink et al., 2019: cerebral organoids in 1-propanol 30, 50, 70%, 2 × 99.7% (pH 9–9.5) at 4 °C, at least 4 h per step (at least 6 h for 4–5 mm organoids), then ECi at RT for at least 1 h; Drosophila 6 h per step and ECi 3 h; Xenopus and axolotl limbs 12 h per step and 12 h in ECi.',
    fp: { gfp: ['uygun', 'Basic 1-propanol kept fluorescent proteins best among the alcohols tested.'], tdt: ['uygun', 'Basic 1-propanol kept fluorescent proteins best among the alcohols tested.'] }, ab: ['uygun', 'Immunostained samples were cleared after staining.'],
    suit: SUIT(NT, { organoid: ['ideal', 'Cerebral organoids: at least 4 h per step.'], liver: ['uygunsuz', 'No bleaching step.'], femur: ['uygunsuz', 'No decalcification step.'], eye: NO_MEL }),
    stages: [FIX(), ...LABEL(), ...DYE(), ...series('propanol', [30, 50, 70], '1-Propanol (pH 9–9.5)', 4, 12, ['4'], { noScale: true, tt: { organoid: [4, 6, 4] } }),
      st('propanol@100', '99.7% 1-propanol (2 changes, pH 9–9.5)', 4, 12, ['4'], { crit: true, reps: 2, noScale: true, tt: { organoid: [4, 6, 4] } }), st('eci', 'RI matching with ECi', 12, null, ['RT'], { crit: true, rim: true, noScale: true, tt: { organoid: [1, null, 2] } })] },

  { id: 'babb', name: 'BABB (Murray\'s clear)', family: 'hidrofobik', ref: 'Dent et al., 1989 (Xenopus; not available); mouse hemispheres: Becker et al., 2012, PLoS One 7:e33916 (doi:10.1371/journal.pone.0033916)', rimName: 'BABB (benzyl alcohol : benzyl benzoate 1:2, n = 1.559)',
    reagents: 'Ethanol series, BABB (benzyl alcohol : benzyl benzoate 1:2); peroxides removed with basic aluminium oxide',
    pros: 'Simple two-solvent clearing; the dehydrated tissue becomes transparent in BABB within 1–2 days (mouse hemispheres).',
    cons: 'Ethanol and BABB can markedly reduce or destroy GFP fluorescence if the incubations are too long or expression is low (Becker et al., 2012). Peroxides in the solvents destroy GFP and must be removed.',
    timeNote: 'Becker et al., 2012 (mouse hemispheres): ethanol 50, 70, 80, 96%, 3 × 100%, 12 h each → BABB at RT until transparent (about 1–2 days), exchanged three times.',
    fp: { gfp: ['sinirli', 'Ethanol and BABB can markedly reduce GFP if the incubations are too long.'], tdt: ['sinirli', 'Not tested.'] }, ab: ['sinirli', 'No labeling step in the protocol.'],
    suit: SUIT(NT, { mouse_brain: ['uygun', 'Mouse hemispheres: 12 h per ethanol step.'], liver: ['uygunsuz', 'No bleaching step.'], femur: ['uygunsuz', 'No decalcification step.'], eye: NO_MEL }),
    stages: [FIX(), ...LABEL(), ...DYE(),
      ...series('etoh', [50, 70, 80, 96], 'Ethanol', 12, 14, ['RT'], { noScale: true }),
      st('etoh@100', '100% ethanol (3 changes)', 12, 14, ['RT'], { crit: true, reps: 3, noScale: true }),
      st('babb', 'RI matching with BABB (exchange three times)', 24, 48, ['RT'], { crit: true, rim: true, noScale: true })] },

  { id: 'fluoclearbabb', name: 'FluoClearBABB', family: 'hidrofobik', ref: 'Schwarz et al., 2015, PLoS One 10:e0124650 (doi:10.1371/journal.pone.0124650); whole rat brain: Stefaniuk et al., 2016, Sci Rep 6:28209 (doi:10.1038/srep28209)', rimName: 'BABB, pH 9.5 (n = 1.559)',
    reagents: 'tert-Butanol (pH 9.5, triethylamine), hexane, BABB (pH 9.5)', pros: 'Preserves GFP better than ethanol/BABB. In a direct comparison it cleared whole Thy1-GFP rat brains better than passive CLARITY and CUBIC.', cons: 'Lower transparency than DBE methods; transmission drops below 500 nm; shrinkage. BABB dissolves plastics: image in a glass cuvette (mount with cyanoacrylate glue).',
    timeNote: 'Schwarz et al., 2015: alcohol series 30, 50, 70, 80, 96%, 2 × 100% (pH 9.5), at RT or 30 °C, then clearing solution 2 × 24 h; tB-BABB at 30 °C was the most reliable for adult mouse brains (the per-step times are in a supplement that was not available). Stefaniuk et al., 2016, whole rat brain: tert-butanol 30, 50, 80, 96, 100%, 24 h each → hexane 1 h → BABB, exchanged after 24 h.',
    fp: { gfp: ['ideal', 'Basic pH (9.5) preserves GFP.'], tdt: ['uygun', 'Basic pH preserves fluorescence.'] }, ab: ['uygun', 'Compatible with fluorescent dyes and immunolabeling done before dehydration.'],
    suit: SUIT(NT, { rat_brain: ['ideal', 'Whole rat brain: 24 h per tert-butanol step.'], mouse_brain: ['sinirli', 'Adult mouse brains are the main sample of the paper, but their step times were not available; the simulator scales the rat-brain times.'], liver: ['uygunsuz', 'No bleaching step.'], femur: ['uygunsuz', 'No decalcification step.'], eye: NO_MEL, human_block: ['uygunsuz', NO_HUMAN_FP] }),
    stages: [FIX(), ...LABEL(), ...DYE(), ...series('tb', [30, 50, 70, 80, 96], 'tert-Butanol (pH 9.5)', 6, 24, ['30', '37'], { tempFatal: ['4'] }),
      st('tb@100', '100% tert-butanol (pH 9.5)', 6, 24, ['30', '37'], { crit: true, tempFatal: ['4', 'RT'] }),
      st('hexane', '100% hexane (1 h)', 0.5, 2, ['RT', '30'], { soft: true, noScale: true }),
      st('babb95', 'RI matching with BABB (pH 9.5)', 24, null, ['30', 'RT'], { crit: true, rim: true })] },

  { id: 'pegasos', name: 'PEGASOS', family: 'hidrofobik', ref: 'Jing et al., 2018, Cell Res 28:803 (doi:10.1038/s41422-018-0049-z)', rimName: 'BB-PEG (n = 1.543)',
    reagents: '20% EDTA (pH 7), 25% Quadrol, 5% ammonium, tert-butanol 30, 50, 70% with 3% Quadrol, tB-PEG (70% tB, 27% PEG methacrylate 500, 3% Quadrol), BB-PEG (75% benzyl benzoate, 25% PEG methacrylate 500, 3% Quadrol)',
    pros: 'Clears hard and soft tissue: bones and teeth, and brain, liver, spleen, heart, kidney, stomach, intestine and lung within 7 days. 3% Quadrol keeps the pH above 9 and PEG protects GFP and tdTomato. Adult whole bodies are cleared by perfusing the solutions, P7 pups by immersion.',
    cons: 'Soft organs shrink by 30% (heart, liver) to 40% (brain, spleen), anisotropically; the brain separates from the skull. Bones do not shrink.',
    timeNote: 'Jing et al., 2018, passive immersion: soft organs fixed 24 h → 25% Quadrol 1–2 days at 37 °C → tB 30, 50, 70% (with 3% Quadrol) 1–2 days in total at 37 °C → tB-PEG 1–2 days → BB-PEG at 37 °C for at least 1 day. Hard tissue: 20% EDTA (pH 7) 4 days at 37 °C → water 30 min → Quadrol 2 days and 5% ammonium → tB series 1–2 days → tB-PEG 2 days → BB-PEG at least 1 day. Antibodies: primary and secondary 3 days each at 4 °C. Whole body by perfusion: EDTA, Quadrol 1 day, tB 30, 50, 70% 1 day each, tB-PEG 2 days, BB-PEG at least 24 h.',
    fp: { gfp: ['ideal', 'GFP was kept (PEG and 3% Quadrol).'], tdt: ['ideal', 'tdTomato was kept.'] }, ab: ['uygun', 'Antibodies against αSMA, GFAP, parvalbumin and collagen IV were used (3 days per antibody at 4 °C).'],
    suit: SUIT(NT, { mouse_brain: ['ideal', 'Soft organs transparent within 7 days.'], kidney: ['ideal', 'Soft organs transparent within 7 days.'], liver: ['ideal', 'Soft organs transparent within 7 days.'], heart: ['ideal', 'Soft organs transparent within 7 days.'], femur: ['ideal', 'Femurs: 4 days of 20% EDTA at 37 °C.'], whole_body: ['sinirli', 'Adult whole bodies were cleared by perfusing each solution; this simulation uses the immersion protocol.'], eye: NO_MEL, human_block: ['uygunsuz', NO_HUMAN_FP] }),
    stages: [FIX(), st('edta', 'Decalcification: 20% EDTA, pH 7 (4 days, 37 °C)', 96, 120, ['37'], { only: ['femur'], req: ['femur'], noScale: true, crit: true }),
      st('quadrol', 'Decolorization: 25% Quadrol (37 °C)', 24, 48, ['37'], { crit: true, noScale: true, typ: 48 }),
      ...LABEL(), ...DYE(),
      st('tb@30', 'Delipidation: 30% tB + 3% Quadrol (37 °C)', 8, 16, ['37'], { soft: true, noScale: true }),
      st('tb@50', 'Delipidation: 50% tB + 3% Quadrol (37 °C)', 8, 16, ['37'], { soft: true, noScale: true }),
      st('tb@70', 'Delipidation: 70% tB + 3% Quadrol (37 °C)', 8, 16, ['37'], { crit: true, noScale: true }),
      st('tbpeg', 'Dehydration: tB-PEG (37 °C)', 24, 48, ['37'], { crit: true, noScale: true, tt: { femur: [48, 56, 48] } }),
      st('bbpeg', 'RI matching with BB-PEG (37 °C, at least 1 day)', 24, null, ['37', 'RT'], { crit: true, rim: true, noScale: true })] },

  { id: 'shanel', name: 'SHANEL', family: 'hidrofobik', ref: 'Zhao et al., 2020, Cell 180:796 (doi:10.1016/j.cell.2020.01.030)', rimName: 'BABB (benzyl benzoate : benzyl alcohol 2:1, n = 1.559)',
    reagents: '10% (w/v) CHAPS + 25% (w/v) N-methyldiethanolamine (NMDEA), ethanol series 50, 70, 100, 100%, DCM, BABB; for antibody histology of human tissue also DCM/methanol 2:1, 0.5 M acetic acid and 4 M guanidine hydrochloride with 2% Triton X-100',
    pros: 'CHAPS forms small micelles (about 3 × 1 nm) that permeabilize centimetre-sized, long-fixed human and pig organs, and NMDEA elutes heme. Intact human brains and kidneys were cleared by pumping the solutions through the arteries; human brain blocks 1.5 cm thick were immunostained and imaged at cellular resolution.',
    cons: 'Very slow for whole organs: a pig brain took 10 days in CHAPS/NMDEA and 4 days per solvent step, an intact human brain a month of perfusion. The authors found no evidence that SHANEL removes melanin or neuromelanin.',
    timeNote: 'Zhao et al., 2020: CHAPS/NMDEA at 37 °C (0.5 cm pancreas slices overnight, a pig brain 10 days with one change) → PBS → ethanol 50, 70, 100, 100% → DCM → BABB until transparent. Time per step grows with size: 1 mm slices 1 h, 0.5 cm slices 2 h, 1.5 cm human brain slices 4 h to 1 day, a whole pig brain 4 days. Human antibody histology: primary and secondary antibodies 1 week each at 37 °C.',
    fp: { gfp: ['sinirli', 'EGFP in pig pancreas was read out with an anti-GFP nanobooster; ethanol and BABB were not optimized for endogenous fluorescence.'], tdt: ['sinirli', 'Not tested.'] }, ab: ['uygun', 'Human brain blocks 1.5 cm thick were immunostained after an acetic acid and guanidine pretreatment (1 week per antibody at 37 °C).'],
    suit: SUIT(NT, { human_block: ['ideal', 'Developed for centimetre-sized, long-fixed human tissue.'], kidney: ['sinirli', 'Mouse organs were decolorized with CHAPS/NMDEA in the paper; their full clearing times are not given.'], liver: ['sinirli', 'Mouse organs were decolorized with CHAPS/NMDEA in the paper; their full clearing times are not given.'], heart: ['sinirli', 'Mouse organs were decolorized with CHAPS/NMDEA in the paper; their full clearing times are not given.'], brain_slice: ['uygun', '1 mm human brain slices: 1 h per step.'], eye: ['uygunsuz', 'The authors found no evidence that SHANEL removes melanin.'], femur: ['uygunsuz', 'No decalcification step.'] }),
    stages: [FIX(), st('chaps', 'Permeabilization and decolorization: CHAPS/NMDEA (37 °C, refresh when the solution colors)', 12, 240, ['37'], { crit: true, typ: 24, tt: { human_block: [12, 96, 24], brain_slice: [1, 12, 4] } }),
      st('pbs', 'PBS wash', 3, 24, ['RT'], { soft: true, tt: { brain_slice: [1, 3, 1] } }),
      ...LABEL(), ...DYE(),
      st('etoh@50', 'Ethanol 50%', 2, 96, ['RT'], { soft: true, typ: 4, tt: { human_block: [4, 24, 24], brain_slice: [1, 2, 1] } }),
      st('etoh@70', 'Ethanol 70%', 2, 96, ['RT'], { soft: true, typ: 4, tt: { human_block: [4, 24, 24], brain_slice: [1, 2, 1] } }),
      st('etoh@100', '100% ethanol (2 changes)', 2, 96, ['RT'], { crit: true, reps: 2, typ: 4, tt: { human_block: [4, 24, 24], brain_slice: [1, 2, 1] } }),
      st('dcm', 'Delipidation: DCM', 1, 96, ['RT'], { crit: true, typ: 4, tt: { human_block: [4, 24, 24], brain_slice: [1, 2, 1] } }),
      st('babb', 'RI matching with BABB (until transparent)', 12, null, ['RT'], { crit: true, rim: true, tt: { human_block: [48, null, 72], brain_slice: [1, null, 2] } })] },

  { id: 'macs', name: 'MACS® Clearing Kit', family: 'hidrofobik', ref: 'Miltenyi Biotec, MACS® Clearing Kit data sheet and brain-hemisphere application protocol', rimName: 'MACS clearing solution (n 1.556–1.562)', kit: true,
    reagents: 'Fresh 4% PFA, permeabilization solution, 1× antibody staining solution, ethanol series with 2% Tween-20, clearing solution', pros: 'Validated on mouse brain hemispheres, organoids, spheroids, human tumors, mouse organs, lymph nodes and embryos; special FP protocol (pH 9 ethanol).', cons: 'Whole adult brains need the Deep kit. Do not extend post-fixation (autofluorescence). Reagents contain sodium azide; clearing solution needs polypropylene or glass tubes.',
    timeNote: 'Fixation ≤ 1 d · permeabilization 24 h · immunostaining ~8 d · dehydration ~2 d · clearing 6 h ≈ 11.5 days.',
    fp: { gfp: ['uygun', 'Ethanol 30–90% at pH 9 preserves endogenous FP.'], tdt: ['uygun', 'Ethanol 30–90% at pH 9 preserves endogenous FP.'] }, ab: ['ideal', '3D immunofluorescence (directly conjugated antibodies 7 d at 37 °C).'],
    suit: SUIT('uygun', { organoid: OK('ideal'), embryo: OK('ideal'), kidney: OK('ideal'), heart: OK('ideal'), brain_slice: OK('ideal'), mouse_brain: ['sinirli', 'Validated for hemispheres; whole adult brains need the MACS Deep Clearing Kit.'],
      rat_brain: ['sinirli', 'Validated on mouse samples; for samples larger than 5 × 5 × 5 mm³ Miltenyi recommends the Deep kit, which is itself validated only up to a whole adult mouse brain.'], femur: ['uygunsuz', 'Bone not validated; no decalcification.'], eye: NO_MEL, adipose: ['uygunsuz', 'Not validated; lipid load very high.'], human_block: ['sinirli', 'Validated in human tumors; a 1 cm³ brain block is large.'] }),
    stages: [st('pfa4', 'Post-fixation (fresh 4% PFA: 2 h at 4 °C after perfusion, overnight by immersion)', 1.5, 24, ['4'], { crit: true, strictMax: 30, fix: true, noScale: true, typ: 12 }),
      st('macsPerm', 'MACS permeabilization (24 h, RT)', 18, 36, ['RT'], { crit: true }),
      st('primary', 'Primary antibody (in 1× staining solution, 7 d, 37 °C)', 96, 216, ABT, { label: true, crit: true, typ: 168, minScale: 0.35, dil: ['macsAb'] }),
      st(['macsAb', 'pbs', 'ptx', 'ptwh'], 'Wash in 1× staining solution', 6, 24, ['RT'], { label: true, soft: true, minScale: 0.35 }),
      st('secondary', 'Secondary antibody (the protocol stains with conjugated primaries; for an unconjugated primary it gives no time, so the simulator uses the primary time)', 96, 216, ABT, { label: true, typ: 168, minScale: 0.35, dil: ['macsAb'] }),
      st(['macsAb', 'pbs', 'ptx', 'ptwh'], 'Wash', 6, 24, ['RT'], { label: true, soft: true, minScale: 0.35 }), ...DYE(),
      ...series('etohTw', [30, 50, 70, 90], 'Ethanol + 2% Tween', 3, 16, ['30', 'RT']), st('etohTw@100', '100% ethanol + 2% Tween (2 changes)', 3, 16, ['30', 'RT'], { crit: true, reps: 2 }),
      st('macsClear', 'MACS clearing solution (6 h, RT)', 4, null, ['RT'], { crit: true, rim: true })] },

  { id: 'macsdeep', name: 'MACS® Deep Clearing Kit', family: 'hidrofobik', ref: 'Miltenyi Biotec: MACS® Deep Clearing Kit data sheet (2024) and application protocol for mouse brain; Bigott et al., 2026, STAR Protoc 7:104296 (doi:10.1016/j.xpro.2025.104296)', rimName: 'Deep Clearing Solution (n 1.556–1.562)', kit: true,
    reagents: 'Fresh 4% PFA (after PBS/EDTA and PFA perfusion), Deep Permeabilization Solution, Deep Antibody Staining Solution (8×, diluted 1:8 in PBS), ethanol series with 2% Tween-20, Deep Clearing Solution; MACS Imaging Solution for imaging',
    pros: 'For samples larger than 5 × 5 × 5 mm³, up to a whole adult mouse brain: up to 20 hemispheres or whole brains per kit, from mice of any age. The clearing solution is a non-toxic organic solvent, and cleared brains keep for several months at RT in the dark.',
    cons: 'Validated by the manufacturer on mouse brains only (whole brains and hemispheres). Do not extend the 2 h post-fixation (autofluorescence). Optimized for fluorochrome-conjugated antibodies; for indirect staining the protocol gives no secondary incubation time. Permeabilization and staining solutions contain 0.09% sodium azide. Deep Clearing Solution needs polypropylene tubes, may freeze at 2–8 °C, and cleared samples must not be stored cold.',
    timeNote: 'Application protocol: perfusion, then 2 h post-fixation at 4 °C · optional predehydration in 30% ethanol + 2% Tween 24 h at 28 °C (can help intracellular markers such as MBP) · Deep permeabilization ≥ 24 h at RT · staining at 37 °C, 7 days for a hemisphere (1.5 mL) or 14 days for a whole brain (2.0 mL) · washes of 4 h, 4 h and overnight · ethanol + 2% Tween 30% and 50% 4 h each, 70% overnight, 90% and 100% 4 h each, 100% overnight, at 28 °C · Deep Clearing Solution ≥ 24 h at RT. About 12 days for a hemisphere and 19 days for a whole brain, plus 1 day with predehydration.',
    fp: { gfp: ['sinirli', 'The Deep kit protocol is written for antibodies and says nothing on native fluorescence; for hemispheres with endogenous fluorescent proteins Miltenyi points to the MACS Clearing Kit protocol. Bigott et al. (2025) detected GFP with an anti-GFP nanobody.'], tdt: ['sinirli', 'Not covered by the Deep kit protocol; for endogenous fluorescent proteins Miltenyi points to the MACS Clearing Kit protocol.'] },
    ab: ['ideal', 'Whole-brain 3D immunofluorescence with fluorochrome-conjugated antibodies at 37 °C: 7 days for a hemisphere, 14 days for a whole brain.'],
    suit: SUIT(['sinirli', 'Miltenyi validated the Deep kit on mouse whole brains and hemispheres; the simulator scales the times to this tissue.'], { mouse_brain: ['ideal', 'Whole adult mouse brain: 14 days of staining in 2.0 mL.'],
      cerebellum: ['uygun', 'Part of the validated mouse brain and smaller than a hemisphere.'],
      brain_slice: ['sinirli', 'The Deep kit is for samples larger than 5 × 5 × 5 mm³; Miltenyi recommends the MACS Clearing Kit for smaller tissues.'],
      rat_brain: ['sinirli', 'Validated up to a whole adult mouse brain; a rat brain is 4–5 times larger.'],
      organoid: ['uygun', 'The organoid and spheroid application protocol can be run with the Deep kit solutions in place of the Clearing Kit solutions.'],
      kidney: ['sinirli', 'Miltenyi lists the Deep kit protocol for spleen, kidney, liver and heart as under development; the MACS Clearing Kit protocol covers these organs.'],
      liver: ['sinirli', 'Miltenyi lists the Deep kit protocol for spleen, kidney, liver and heart as under development; the MACS Clearing Kit protocol covers these organs.'],
      heart: ['sinirli', 'Miltenyi lists the Deep kit protocol for spleen, kidney, liver and heart as under development; the MACS Clearing Kit protocol covers these organs.'],
      embryo: ['sinirli', 'Miltenyi lists the Deep kit protocol for embryos as under development; the MACS Clearing Kit protocol covers embryos.'],
      human_block: ['sinirli', 'Used on 5 mm cubes of human ovarian cancer (Bigott et al., 2025); formalin-fixed human brain was not tested.'],
      femur: ['uygunsuz', 'No decalcification step.'], eye: NO_MEL, adipose: ['uygunsuz', 'Not validated; lipid load very high.'] }),
    stages: [st('pfa4', 'Post-fixation (fresh 4% PFA: 2 h at 4 °C after perfusion; do not extend)', 1.5, 4, ['4'], { crit: true, strictMax: 6, strictAbs: true, strictWhy: 'the protocol asks not to extend the 2 h post-fixation, to avoid autofluorescence', fix: true, noScale: true, typ: 2 }),
      st('etohTw@30', 'Predehydration (optional): 30% ethanol + 2% Tween, 24 h at 28 °C', 24, 30, ['30'], { opt: true, noScale: true, typ: 24 }),
      st('macsDeepPerm', 'Deep permeabilization (5 mL, ≥ 24 h, RT, slow rotation)', 24, 72, ['RT'], { crit: true, typ: 24, minScale: 0.35 }),
      st('primary', 'Primary antibody (in Deep staining solution 1×, 37 °C, gentle shaking: 7 d hemisphere, 14 d whole brain)', 336, 432, ABT, { label: true, crit: true, typ: 336, minScale: 0.35, dil: ['macsDeepAb'] }),
      st(['macsDeepAb', 'pbs', 'ptx', 'ptwh'], 'Wash in Deep staining solution 1× (5 mL: 4 h, 4 h, then overnight)', 20, 36, ['RT'], { label: true, soft: true, reps: 3, typ: 8, minScale: 0.35 }),
      st('secondary', 'Secondary antibody (the protocol stains with conjugated primaries; for an unconjugated primary it gives no time, so the simulator uses the primary time)', 336, 432, ABT, { label: true, typ: 336, minScale: 0.35, dil: ['macsDeepAb'] }),
      st(['macsDeepAb', 'pbs', 'ptx', 'ptwh'], 'Wash again after the secondary (4 h, 4 h, overnight)', 20, 36, ['RT'], { label: true, soft: true, reps: 3, typ: 8, minScale: 0.35 }), ...DYE(),
      st('etohTw@30', 'Ethanol + 2% Tween 30% (4 h, 28 °C)', 4, 16, ['30', 'RT'], { soft: true, typ: 4 }),
      st('etohTw@50', 'Ethanol + 2% Tween 50% (4 h)', 4, 16, ['30', 'RT'], { soft: true, typ: 4 }),
      st('etohTw@70', 'Ethanol + 2% Tween 70% (overnight)', 12, 20, ['30', 'RT'], { soft: true, typ: 16 }),
      st('etohTw@90', 'Ethanol + 2% Tween 90% (4 h)', 4, 16, ['30', 'RT'], { soft: true, typ: 4 }),
      st('etohTw@100', '100% ethanol + 2% Tween (4 h, then overnight)', 16, 30, ['30', 'RT'], { crit: true, reps: 2, typ: 10 }),
      st('macsDeepClear', 'Deep Clearing Solution (5 mL amber polypropylene tube filled to the top, ≥ 24 h, RT, slow rotation)', 24, null, ['RT'], { crit: true, rim: true, typ: 24 })] },

  { id: 'trisco', name: 'TRISCO', family: 'hidrofobik', ref: 'Li, Walton, Kreutzmann et al., 2026, Nat Protoc 21:5456–5490', rimName: 'DBE (n = 1.562) or ECi (n = 1.558)',
    reagents: 'Methanol, DCM, 5% H₂O₂ in methanol, 50% formamide wash and hybridization buffers, split-initiator DNA probes, fluorescent HCR hairpins, 5× SSCT, 500 mM Tris-HCl (pH 7.0), DCM/methanol, DBE or ECi',
    pros: 'Maps RNA expression at single-cell resolution in intact organs: mouse brain, lung, heart, kidney and spinal cord, rat and guinea pig brain, human fetal brain. Amplification at 4 °C labels evenly from surface to core, and the Tris-HCl wash keeps the organ transparent after HCR. 10–15 days.',
    cons: 'Probes should be validated on sections first; some probes give background in vessels. Endogenous fluorescent proteins are lost (target their mRNA instead). Not for FFPE or human tissue stored in formalin for long. DBE slowly degrades the signal, so image soon after clearing.',
    timeNote: 'Fixation 1 d · methanol 1 d · DCM 1 d · bleaching 1 d · hybridization 4 d · amplification 4 d · Tris-HCl and methanol 2 d · clearing 1 d (mouse brain).',
    fp: { gfp: ['uygunsuz', 'Methanol and peroxides in DBE destroy fluorescent proteins; detect their mRNA with probes instead.'], tdt: ['uygunsuz', 'Methanol and peroxides in DBE destroy fluorescent proteins; detect their mRNA with probes instead.'] },
    ab: ['uygunsuz', 'TRISCO has no antibody steps; it labels RNA. Its predecessor DIIFCO combines HCR with immunostaining on smaller samples.'],
    nuc: ['uygunsuz', 'DIYO-1 (1:100) is only added together with the probes; choose the RNA in situ goal. TRISCO has no separate small-dye route.'],
    rna: ['ideal', 'Developed for whole-organ RNA in situ HCR.'],
    suit: SUIT(['sinirli', 'Not reported for this tissue; times and probe amounts need optimization.'], { mouse_brain: OK('ideal'), cerebellum: OK('ideal'), brain_slice: OK('uygun'), spinal_cord: OK('uygun'), kidney: OK('uygun'), heart: OK('uygun'),
      rat_brain: ['uygun', 'Validated on rat and guinea pig brains. Larger brains need longer hybridization (up to 7 d) and more probe (up to 10 pmol/mL); amplification should still stop at about 4 days, so the core labels more weakly than in a mouse brain.'], embryo: ['uygun', 'Validated on P0–1 mouse brain and human fetal brain.'],
      human_block: ['uygunsuz', 'Not compatible with FFPE tissue or human tissue stored in formalin for long periods.'], femur: ['uygunsuz', 'No decalcification step.'], eye: NO_MEL }),
    stages: [FIX(), ...series('meoh', [60, 80], 'Methanol', 0.75, 24, ['RT']),
      st('meoh@100', 'Methanol 100% (1 h, then overnight)', 8, 48, ['RT'], { crit: true, reps: 2, typ: 6.5 }),
      st('dcm', 'Delipidation: 100% DCM (≥ 1 day)', 18, 72, ['RT'], { crit: true, typ: 24 }),
      st('meoh@100', 'Methanol (2 × 1 h)', 1.5, 24, ['RT'], { soft: true, reps: 2, typ: 1 }),
      st('h2o2_meoh', 'Bleaching: 5% H₂O₂ in methanol, overnight at 4 °C', 8, 24, ['4'], { crit: true, typ: 14 }),
      st('meoh@100', 'Methanol (2 × 1 h)', 1.5, 24, ['RT'], { soft: true, reps: 2, typ: 1 }),
      st('fawash', '50% formamide wash buffer until the sample sinks (2 changes)', 3, 24, ['RT'], { rnaLabel: true, soft: true, reps: 2, typ: 3 }),
      st('hybbuf', 'Pre-hybridization (blocking) in hybridization buffer, overnight at 37 °C', 8, 24, ['37'], { rnaLabel: true, soft: true, typ: 14 }),
      st('hcrprobe', 'Probe hybridization: 4 pmol/mL in hybridization buffer, 37 °C (1–7 d by size)', 48, 168, ['37'], { rnaLabel: true, crit: true, typ: 72, minScale: 0.35, tmax: 168, dil: ['hybbuf'] }),
      st('nucdye', 'Nuclear stain: DIYO-1 1:100 with the probes (optional)', 48, 168, ['37'], { dye: true, opt: true, typ: 72, minScale: 0.35, tmax: 168, dyeRef: 'diyo1', dil: ['hybbuf'] }),
      st('fawash', 'Formamide wash buffer at 37 °C (3 × ≥ 1 h)', 3, 24, ['37'], { rnaLabel: true, soft: true, reps: 3, typ: 1, noScale: true }),
      st('ssct', '5× SSCT (3 × ≥ 1 h)', 3, 24, ['RT'], { rnaLabel: true, soft: true, reps: 3, typ: 1, noScale: true }),
      st('ampbuf', 'Amplification buffer, overnight at 4 °C', 8, 24, ['4'], { rnaLabel: true, soft: true, typ: 14 }),
      st('hcramp', 'HCR amplification: hairpins 60 pmol/mL, 4 °C, in the dark (1–3 d by size)', 24, 96, ['4'], { rnaLabel: true, crit: true, typ: 72, minScale: 0.35, tmax: 96, dil: ['ampbuf'], strictMax: 96, strictAbs: true, strictWhy: 'beyond 4 days the hairpins also amplify off-target sites and raise the background (TRISCO)' }),
      st('ssct', '5× SSCT (2 × ≥ 1 h)', 2, 24, ['RT'], { rnaLabel: true, soft: true, reps: 2, typ: 1, noScale: true }),
      st('trishcl', '500 mM Tris-HCl pH 7.0 (1 h, 1 h, overnight)', 12, 48, ['RT'], { rnaLabel: true, crit: true, reps: 3, typ: 5 }),
      st('meoh@100', 'Methanol 100% (1 h, 1 h, overnight)', 12, 48, ['RT'], { crit: true, reps: 3, typ: 5 }),
      st('dcm_meoh', '66% DCM / 33% methanol (3 h)', 2, 8, ['RT'], { crit: true, typ: 3 }),
      st('dcm', 'DCM (2 × 15 min)', 0.4, 2, ['RT'], { crit: true, reps: 2, typ: 0.25 }),
      st(['dbe', 'eci'], 'RI matching in DBE (or ECi), overnight; image soon', 8, null, ['RT'], { crit: true, rim: true, typ: 14 })] },

  { id: 'adipobabb', name: 'BABB-D4 (adipose)', family: 'hidrofobik', ref: 'Luong et al., 2021, Methods Protoc 4:39', rimName: 'BABB-D4 (BABB 1:2 + diphenyl ether 1:4, n ≈ 1.56)',
    reagents: 'B1N (water + 0.1% Triton X-100 + 0.3 M glycine), methanol, DCM, PTwH (PBS + 0.1% Triton, 0.05% Tween-20, 2 µg/mL heparin), goat-serum blocking buffer, BABB-D4',
    pros: 'AdipoClear-style DCM delipidation and strong goat-serum blocking let antibodies reach the full thickness of mesenteric fat. In fat pads BABB-D4 was more transparent than DBE and shrank them less (about 20% vs 37% of the volume in subcutaneous fat).',
    cons: 'Solvents quench endogenous GFP, so the reporter was detected with an anti-GFP antibody (Alexa 647). Without DCM the antibody stayed at the edge; DCM alone raised the background until blocking was added. Imaged by confocal microscopy.',
    timeNote: 'All methanol and DCM steps before staining at 4 °C (30 min each); antibodies 4 d at 37 °C; BABB-D4 overnight in the dark.',
    fp: { gfp: ['uygunsuz', 'Methanol and DCM quench endogenous GFP; Luong et al. imaged the mGFP reporter with anti-GFP immunostaining.'], tdt: ['uygunsuz', 'Organic solvents quench endogenous fluorescent proteins; use antibody boosting.'] },
    ab: ['uygun', 'Antibodies in PTwH, 4 d at 37 °C, after DCM delipidation and goat-serum blocking.'],
    suit: SUIT(['sinirli', 'Optimized for white adipose tissue (mesenteric, perigonadal and inguinal fat); other organs were not tested.'], { adipose: OK('ideal'), femur: ['uygunsuz', 'No decalcification step.'], eye: NO_MEL,
      human_block: ['sinirli', 'Not tested on human tissue; 30-minute steps are far too short for a large block.'] }),
    stages: [FIX(), st('pbs', 'PBS wash (3 × 1 h)', 8, 48, ['RT'], { soft: true, reps: 3, typ: 4 }),
      ...series('meoh', [20, 40, 60, 80], 'Methanol/B1N', 1.2, 24, ['4', 'RT']),
      st('meoh@100', 'Methanol 100% (30 min)', 1.2, 24, ['4', 'RT'], { soft: true, typ: 2 }),
      st('dcm', 'Delipidation: 100% DCM (3 × 30 min)', 4, 24, ['4', 'RT'], { crit: true, reps: 3, typ: 2 }),
      st('meoh@100', 'Methanol 100% (2 × 30 min)', 2.4, 24, ['4', 'RT'], { soft: true, reps: 2, typ: 2 }),
      ...series('meoh', [80, 60, 40, 20], 'Methanol/B1N (rehydration)', 1.2, 24, ['4', 'RT']),
      st('b1n', 'B1N (2 × 30 min)', 2.4, 24, ['4', 'RT'], { soft: true, reps: 2, typ: 2 }),
      st(['ptxwh', 'ptwh'], 'PTwH (2 × 1 h)', 4.8, 48, ['RT'], { label: true, soft: true, reps: 2, typ: 4 }),
      st('block', 'Blocking: PBS + 0.2% Triton X-100, 10% DMSO, 10% goat serum', 24, 96, ['RT', '37'], { label: true, soft: true, minScale: 0.35 }),
      st('primary', 'Primary antibody in PTwH (4 d, 37 °C)', 206, 480, ABT, { label: true, crit: true, typ: 274, minScale: 0.35, dil: ['ptxwh', 'ptwh'] }),
      st(['ptxwh', 'ptwh'], 'PTwH washes (15 min, 30 min, 1 h, 2 h, 4 h, overnight)', 48, 120, ['RT'], { label: true, soft: true, typ: 72, minScale: 0.35 }),
      st('secondary', 'Secondary antibody in PTwH (4 d, 37 °C)', 206, 480, ABT, { label: true, crit: true, typ: 274, minScale: 0.35, dil: ['ptxwh', 'ptwh'] }),
      st(['ptxwh', 'ptwh'], 'PTwH washes (15 min to overnight)', 48, 120, ['RT'], { label: true, soft: true, typ: 72, minScale: 0.35 }), ...DYE(),
      ...series('meoh', [25, 50, 75], 'Methanol/water', 1.2, 24, ['RT']),
      st('meoh@100', 'Methanol 100% (30 min)', 1.2, 24, ['RT'], { crit: true, typ: 2 }),
      st('dcm', 'DCM (30 min)', 1.2, 8, ['RT'], { crit: true, typ: 2 }),
      st('babbd4', 'RI matching in BABB-D4, overnight in the dark', 8, null, ['RT'], { crit: true, rim: true, typ: 14 })] },

  { id: 'adipoclear', name: 'Adipo-Clear', family: 'hidrofobik', ref: 'Chi, Crane, Wu and Cohen, 2018, J Vis Exp 137:e58271 (doi:10.3791/58271); method of Chi et al., 2018, Cell Metab', rimName: 'DBE (n = 1.562)',
    reagents: 'B1n (0.3 M glycine, 0.1% Triton X-100, pH 7), methanol/B1n series, DCM, optional 5% H₂O₂ in methanol, PTxwH (PBS + 0.1% Triton X-100 + 0.05% Tween-20 + 2 µg/mL heparin), antibodies in PTxwH, 1% agarose, methanol/water series, DCM, DBE',
    pros: 'Adapted from iDISCO/iDISCO+ to remove all the stored lipid while keeping the shape of the fat pad: methanol/DCM delipidation before staining, whole-mount staining with up to 3–4 markers, DBE clearing and light-sheet imaging of entire fat pads. Delipidated samples keep in PTxwH at 4 °C for up to 1 year.',
    cons: 'Brown fat was not a validated application: antibodies reached only the surface (cut it into smaller pieces or use small chemical probes). Red or far-red dyes are recommended because of autofluorescence. The text gives no times for the methanol/water series after staining; the simulator uses the 30 min (small) or 1 h (large) of the methanol steps in Table 2. Image within about a month.',
    timeNote: 'Small samples (< 300 mg) / large or high-fat samples. Perfusion with PBS then 4% PFA; post-fixation overnight at 4 °C; PBS 3 × 1 h · at 4 °C: methanol/B1n 20, 40, 60, 80%, methanol 100% (30 min / 1 h each) · DCM 3 washes (30 min, 1 h, 30 min / 1 h, 2–3 h or overnight, 2 h) until the sample sinks · methanol 2 × (30 min / 1 h) · optional 5% H₂O₂ in methanol overnight at 4 °C · methanol/B1n 80, 60, 40, 20% · B1n 30 min / 1 h, then overnight at RT · PTxwH 2 h · at RT: primary 3 d / 4–5 d, PTxwH washes 5 min to overnight, secondary 3 d / 4–5 d, washes · 1% agarose block · methanol/water 25, 50, 75%, 100% × 3 · DCM 3 × 1 h · DBE overnight, fresh DBE 2 h. Delipidation 1–2 days, staining 8–10 days, clearing 1–2 days.',
    fp: { gfp: ['sinirli', 'Not addressed in the protocol; with the same methanol and DCM steps, iDISCO+ detected YFP with antibodies (Renier et al., 2016).'], tdt: ['sinirli', 'Not addressed in the protocol; organic solvents reduce fluorescent proteins, so use antibody boosting.'] },
    ab: ['ideal', 'Whole fat pads stained with up to 3–4 markers; primary and secondary antibodies 3 days each (small) or 4–5 days (large) at RT.'],
    suit: SUIT(['sinirli', 'Developed for white adipose tissue; other organs were not tested.'], { adipose: ['ideal', 'Posterior subcutaneous and perigonadal fat pads of lean mice (small-sample times); epididymal fat after a high-fat diet (large-sample times).'],
      femur: ['uygunsuz', 'No decalcification step.'], eye: NO_MEL, human_block: ['sinirli', 'Human adipose tissue is named only as a possible future application; brain was not tested.'] }),
    stages: [st('pfa4', 'Post-fixation (4% PFA, overnight at 4 °C, after PBS and PFA perfusion)', 12, 24, ['4'], { crit: true, strictMax: 48, fix: true, noScale: true, typ: 16 }),
      st('pbs', 'PBS wash (3 × 1 h, RT)', 2.4, 6, ['RT'], { soft: true, reps: 3, typ: 1, noScale: true }),
      ...series('meoh', [20, 40, 60, 80], 'Methanol/B1n (4 °C)', 0.5, 2, ['4'], { typ: 1, tt: { adipose: [0.4, 1.5, 0.5] } }),
      st('meoh@100', 'Methanol 100% (4 °C)', 0.5, 2, ['4'], { soft: true, typ: 1, tt: { adipose: [0.4, 1.5, 0.5] } }),
      st('dcm', 'Delipidation: 100% DCM, 3 washes at 4 °C until the sample sinks', 3, 24, ['4'], { crit: true, reps: 3, typ: 2, tt: { adipose: [1.6, 8, 0.67] } }),
      st('meoh@100', 'Methanol 100% (2 changes, 4 °C)', 0.8, 4, ['4'], { soft: true, reps: 2, typ: 1, tt: { adipose: [0.8, 3, 0.5] } }),
      st('h2o2_meoh', 'Optional bleaching of poorly perfused tissue: 5% H₂O₂ in methanol, overnight at 4 °C', 8, 24, ['4'], { opt: true, noScale: true, typ: 14 }),
      ...series('meoh', [80, 60, 40, 20], 'Methanol/B1n (rehydration, 4 °C)', 0.5, 2, ['4'], { typ: 1, tt: { adipose: [0.4, 1.5, 0.5] } }),
      st('b1n', 'B1n at RT (30 min or 1 h, then overnight)', 8, 30, ['RT'], { soft: true, reps: 2, typ: 7, noScale: true }),
      st(['ptxwh', 'ptwh'], 'PTxwH (2 h, RT)', 1.5, 4, ['RT'], { soft: true, typ: 2, noScale: true }),
      st('primary', 'Primary antibody in PTxwH (RT; 3 d small, 4–5 d large)', 96, 168, ['RT'], { label: true, crit: true, typ: 108, dil: ['ptxwh'], tt: { adipose: [60, 120, 72] } }),
      st('ptxwh', 'PTxwH washes (5, 10, 15, 20 min, 1 h, 2 h, 4 h, overnight)', 18, 36, ['RT'], { label: true, soft: true, typ: 24, noScale: true }),
      st('secondary', 'Secondary antibody in PTxwH (RT; 3 d small, 4–5 d large; red or far-red dyes)', 96, 168, ['RT'], { label: true, crit: true, typ: 108, dil: ['ptxwh'], tt: { adipose: [60, 120, 72] } }),
      st('ptxwh', 'PTxwH washes (same series)', 18, 36, ['RT'], { label: true, soft: true, typ: 24, noScale: true }), ...DYE(),
      ...series('meoh', [25, 50, 75], 'Methanol/water (no time in the text; Table 2 methanol times used)', 0.5, 2, ['RT', '4'], { typ: 1, tt: { adipose: [0.4, 1.5, 0.5] } }),
      st('meoh@100', 'Methanol 100% (3 changes; may stay overnight)', 1.5, 24, ['RT', '4'], { crit: true, reps: 3, typ: 1, tt: { adipose: [1.2, 24, 0.5] } }),
      st('dcm', 'DCM (3 × 1 h, shaking, until the sample sinks)', 2.4, 24, ['RT'], { crit: true, reps: 3, typ: 1, noScale: true }),
      st('dbe', 'DBE overnight, then fresh DBE 2 h; store at RT in the dark', 12, null, ['RT'], { crit: true, rim: true, typ: 16, noScale: true })] },

  /* ===== HYDROPHILIC ===== */
  { id: 'cubic', name: 'CUBIC (classic)', family: 'hidrofilik', ref: 'Susaki et al., 2014, Cell 157:726 (doi:10.1016/j.cell.2014.03.042); Tainaka et al., 2014 (CUBIC-perfusion)', rimName: 'CUBIC-2 (n ≈ 1.48–1.49)',
    timeNote: 'Susaki et al., 2014 (whole adult brain): reagent-1 (25 wt% urea, 25 wt% Quadrol, 15 wt% Triton X-100), 10 g per brain at 37 °C with gentle shaking for 3 days, then fresh reagent-1 for 3–4 more days → PBS washes at room temperature → 20% (w/v) sucrose in PBS, degassed → reagent-2 (50 wt% sucrose, 25 wt% urea, 10 wt% triethanolamine, 0.1% Triton X-100) for 3–7 days. A hemisphere in reagent-1 for 3 days is already clear enough for deep two-photon imaging (to 4 mm). After imaging: PBS wash, 20% sucrose, storage in O.C.T. at −80 °C.',
    reagents: 'Amino alcohols, urea, Quadrol, Triton X-100; CUBIC-2: sucrose, urea, triethanolamine', pros: 'Simple immersion in two water-based reagents of low toxicity. Amino alcohols, picked from a screen of 40 chemicals, dissolve phospholipids and keep the medium basic, so EGFP, EYFP, mCherry and mKate2 kept their fluorescence after 7 days in either reagent. Nuclear stains (SYTO 16, PI) can be added during reagent-1 for registration to an atlas. Reagent-1 swells the brain slightly; reagent-2 returns it to its original size. A P3 marmoset hemisphere cleared about as well as a mouse brain.', cons: 'About 2 weeks per brain. Reagent-1 alone leaves lipid-rich white matter hazy (reagent-2 finishes it). Reagent-2 is a dense sucrose solution and is degassed before use. Many later variants exist, so the reagent names need care.',
    fp: { gfp: ['ideal', 'EGFP and EYFP kept their fluorescence after 7 days in reagent-1 or reagent-2 (Susaki et al., 2014).'], tdt: ['ideal', 'mCherry and mKate2 showed minimal quenching; red FPs also transmit better through the tissue.'] }, ab: ['uygun', 'In the paper hypothalamus blocks were immunostained between reagent-1 and reagent-2 (signal beyond 750 µm); whole brains were not immunostained.'],
    suit: SUIT('uygun', { whole_body: ['uygunsuz', 'For a whole body use CUBIC whole body (CB-perfusion), which perfuses reagent-1 through the heart.'], kidney: OK('ideal'), rat_brain: ['sinirli', 'A P3 marmoset hemisphere cleared well, but an adult rat brain is larger and more myelinated: extend reagent-1; transparency stays moderate.'], femur: ['sinirli', 'EDTA decalcification required.'], eye: NO_MEL,
      adipose: ['sinirli', 'Lipid load is very high.'], human_block: ['sinirli', 'Slow in large, long-fixed human tissue.'] }),
    stages: [FIX(), st('pbs', 'PBS wash (remove PFA)', 2, 24, ['RT'], { soft: true }), DECAL(72, 336),
      st('cubic1@50', '50% CUBIC-1 pretreatment', 3, 24, ['RT', '37'], { soft: true }),
      st('cubic1@100', 'CUBIC-1 delipidation + decolorization (with fresh changes)', 72, 240, ['37'], { crit: true, typ: 144 }),
      st('pbs', 'PBS wash (remove CUBIC-1)', 6, 48, ['RT'], { soft: true }), ...LABEL(), ...DYE(),
      st('cubic2@50', '50% CUBIC-2', 6, 24, ['RT'], { soft: true }), st('cubic2@100', 'RI matching with CUBIC-2 (3–7 days for a whole brain)', 12, 168, ['RT', '37'], { crit: true, rim: true, typ: 72 })] },

  { id: 'cubicLR', name: 'CUBIC-L / R+', family: 'hidrofilik', ref: 'Tainaka et al., 2018, Cell Rep 24:2196 (protocol I); Matsumoto et al., 2019, Nat Protoc 14:3506',
    timeNote: 'Matsumoto et al., 2019 (adult mouse brain): half-diluted CUBIC-L at 37 °C ≥ 6 h → CUBIC-L at 37 °C 2–5 days, refreshed every 2 days (> 5 days for old or long-fixed brains) → PBS ≥ 2 h, 3 times → optional nuclear stain in 1.5 M NaCl/PBS 3 days at 37 °C → half-diluted CUBIC-R+ ≥ 6 h at RT → CUBIC-R+ overnight, then fresh for 24 h. Tainaka et al., 2018 (protocol I): CUBIC-L 3–7 days, CUBIC-R 1 day 1:1 diluted, then 1–2 days.', rimName: 'CUBIC-R+ (n = 1.522); image with HIVAC-F4 : mineral oil ≈ 3:2 immersion oil (n 1.522)',
    reagents: 'CUBIC-L (N-butyldiethanolamine + Triton), CUBIC-R+ (antipyrine + nicotinamide)', pros: 'Strong delipidation and decolorization; FP is preserved.', cons: 'Choosing the right variant can be complex. Hard to use with a large-chamber ultramicroscope.',
    fp: { gfp: ['ideal', 'Mild aqueous conditions preserve FP fluorescence; use CUBIC-R+(M) for FP samples.'], tdt: ['ideal', 'Mild aqueous conditions preserve FP fluorescence; use CUBIC-R+(M) for FP samples.'] }, ab: ['uygun', '3D staining after delipidation.'],
    suit: SUIT(NT, { mouse_brain: ['ideal', 'Adult brain: CUBIC-L 2–5 days.'], cerebellum: OK('ideal'), kidney: ['ideal', 'Whole mouse organs (Matsumoto et al., 2019).'], heart: ['uygun', 'Whole mouse organs (Matsumoto et al., 2019).'], liver: ['uygun', 'Whole mouse organs (Matsumoto et al., 2019).'], rat_brain: ['sinirli', 'The authors note that lipid removal from large specimens such as rat, marmoset and human tissue is still inefficient.'], human_block: ['sinirli', 'The authors note that lipid removal from large human specimens is still inefficient (protocol IV: CUBIC-L at 45 °C for 7–14 days).'], eye: ['uygunsuz', 'CUBIC reagents do not fully clear melanin (Matsumoto et al., 2019).'], femur: ['uygunsuz', 'For bone use advanced CUBIC protocol II (CUBIC-B).'] }),
    stages: [FIX(), st('pbs', 'PBS wash (remove PFA)', 2, 24, ['RT'], { soft: true }), DECAL(72, 336),
      st('cubicL@50', '50% CUBIC-L pretreatment', 6, 24, ['RT'], { soft: true }), st('cubicL@100', 'CUBIC-L delipidation + decolorization', 72, 240, ['37'], { crit: true }),
      st('pbs', 'PBS wash (remove CUBIC-L)', 6, 48, ['RT'], { soft: true }), ...LABEL(), ...DYE(),
      st(['cubicR@50', 'cubicRM@50'], '50% CUBIC-R+', 6, 48, ['RT'], { soft: true }), st(['cubicR@100', 'cubicRM@100'], 'RI matching with CUBIC-R+', 12, 72, ['RT'], { crit: true, rim: true })] },

  { id: 'mxdamacs', name: 'MACS (MXDA)', family: 'hidrofilik', ref: 'Zhu et al., 2020, Adv Sci 7:1903185', rimName: 'MACS-R2 (n 1.51); also the imaging and mounting medium',
    reagents: 'm-Xylylenediamine (MXDA) and D-sorbitol: MACS-R0 (20% MXDA, 15% sorbitol, water), MACS-R1 (40% MXDA, 30% sorbitol, PBS), MACS-R2 (40% MXDA, 50% sorbitol, water); 0.2 M EDTA for bone; 50% MXDA as pretreatment before immunostaining',
    pros: 'A whole adult mouse brain becomes highly transparent in 2.5 days by simple immersion at room temperature and ends close to its original size (linear 1.04 after a transient swelling). No detergent or solvent, so membranes stay intact: DiI and CM-DiI vessel labels, EGFP, EYFP, tdTomato, PI and Alexa dyes are kept, and MXDA decolorizes blood during clearing. Also clears other organs, decalcified bone, embryos, pups, adult rat organs and a whole adult mouse body.',
    cons: 'MXDA is corrosive and a skin sensitizer: gloves and a ventilated place. Keep below 30 °C to protect fluorescent proteins (37 °C only for 1–3 h at the end of a step). Large samples for immunostaining (embryos) were labeled with the iDISCO protocol after MXDA pretreatment, which is not shown here.',
    timeNote: 'Whole mouse brain: MACS-R0 1.5 d → MACS-R1 0.5 d → MACS-R2 0.5 d at room temperature with gentle shaking (2.5 d). 1 mm slices: R0 20 min, R1 10 min, R2 10 min. Organs in the paper: spleen 1 d, heart 2 d, lung 3 d, femur 2 d after EDTA, whole body 7 d. Per-tissue step times are in the paper\'s Supporting Information (Fig. S2).',
    fp: { gfp: ['ideal', 'EGFP and EYFP stay bright, also after a month in MACS-R2; keep the steps below 30 °C.'], tdt: ['ideal', 'tdTomato, DsRed and mCherry are kept.'] },
    ab: ['sinirli', 'Shown on brain slices: pretreat with 50% MXDA for 1–2 days and wash in PBS, so antibodies reach deeper, stain in 0.2% PBST with goat serum (2–3 d per antibody at room temperature), then run MACS; Alexa 594 and 633 survive. Whole embryos were stained with the iDISCO route after MXDA pretreatment; whole adult brains were not immunostained.'],
    nuc: ['uygun', 'PI, dextran and DiI or CM-DiI vessel painting are kept; MACS does not extract membranes.'],
    suit: SUIT(['sinirli', 'Not reported in the MACS paper; adjust the times by eye.'], { mouse_brain: OK('ideal'), cerebellum: OK('ideal'), brain_slice: OK('ideal'), thin_slice: OK('ideal'), spinal_cord: OK('ideal'),
      kidney: ['ideal', 'Whole kidneys with DiI-labeled glomeruli were imaged and counted (about 12 000 glomeruli per kidney).'], heart: OK('uygun'), embryo: ['ideal', 'Embryos and pups clear especially well; MXDA removes the blood color.'],
      rat_brain: ['sinirli', 'Adult rat organs were cleared in the paper, but a rat brain is about twice as thick as a mouse brain: lengthen every step and expect a less clear core.'], femur: ['uygun', 'Decalcify in 0.2 M EDTA first; the femur then clears in about 2 days.'],
      liver: ['sinirli', 'Liver was not shown; MXDA decolorizes heme, but this organ is dense and blood-rich.'], adipose: ['sinirli', 'No delipidation; lipid droplets stay.'], eye: NO_MEL,
      human_block: ['sinirli', 'Suggested for human samples but not shown; a 10 mm block needs far longer steps.'] }),
    stages: [FIX(), DECAL(72, 336),
      st('mxda50', 'Pretreatment before staining: 50% MXDA (1–2 d)', 24, 48, ['RT'], { label: true, soft: true, minScale: 0.35 }),
      st('pbs', 'PBS washes (several changes)', 3, 24, ['RT'], { label: true, soft: true, reps: 3, typ: 2 }),
      st('block', 'Blocking: 0.2% PBST + 6% goat serum, 37 °C, 3–6 h', 3, 24, ['37', 'RT'], { label: true, soft: true, typ: 6, minScale: 0.35 }),
      st('primary', 'Primary antibody in 0.2% PBST + 3% goat serum + 0.01% NaN₃ (2–3 d, RT)', 48, 168, ['RT', '37', '4'], { label: true, crit: true, typ: 60, minScale: 0.35, dil: ['ptx'] }),
      st('ptx', '0.2% PBST washes (several changes)', 6, 48, ['RT'], { label: true, soft: true, typ: 12, minScale: 0.35 }),
      st('secondary', 'Secondary antibody in 0.2% PBST + 3% goat serum (2–3 d, RT, dark)', 48, 168, ['RT', '37', '4'], { label: true, crit: true, typ: 60, minScale: 0.35, dil: ['ptx'] }),
      st('ptx', '0.2% PBST washes, then PBS', 6, 48, ['RT'], { label: true, soft: true, typ: 12, minScale: 0.35 }), ...DYE(),
      st('macsR0', 'MACS-R0: hyperhydration and swelling (1.5 d for a whole brain)', 24, 72, ['RT', '37'], { crit: true, typ: 36 }),
      st('macsR1', 'MACS-R1 (0.5 d for a whole brain)', 8, 48, ['RT', '37'], { crit: true, typ: 12 }),
      st('macsR2', 'MACS-R2: RI matching (0.5 d for a whole brain; longer until clear by eye)', 8, null, ['RT', '37'], { crit: true, rim: true, typ: 12 })] },

  { id: 'fast3dclear', name: 'Fast 3D Clear', family: 'hidrofilik', ref: 'Kosmidis et al., 2021, Cell Rep Methods 1:100090 (doi:10.1016/j.crmeth.2021.100090)', rimName: 'Fast 3D Clear solution (n 1.512–1.515); image in Cargille type A oil (n 1.515)',
    reagents: 'THF series at pH 9 (triethylamine) with BHT, distilled water, clearing solution of Histodenz (iohexol), urea, diatrizoic acid and N-methyl-D-glucamine',
    pros: 'Adult and embryonic mouse brains, other soft organs and whole young mice clear in about 3 days. GFP, GCaMP, tdTomato and far-red labels are kept for months, the tissue keeps or slightly gains size, and the clearing is reversible.',
    cons: 'THF is toxic and forms peroxides (use BHT-stabilized THF in a fume hood). Antibody staining was done after reversing the clearing with the iDISCO staining protocol, then cleared again without urea; long-term stability of antibody signal was not tested.',
    timeNote: 'THF 50% 1 h → 70% 1 h → 90% overnight (4 °C, dark) → 70% 1 h → 50% 1 h → water 4–5 × 10 min → clearing solution overnight at 37 °C. For 3-month-old mice: 50% and 70% for 12 h, 90% for 24 h.',
    fp: { gfp: ['ideal', 'GFP and GCaMP are preserved; basic pH and 4 °C protect fluorescent proteins.'], tdt: ['ideal', 'tdTomato and iRFP670 are preserved.'] },
    ab: ['sinirli', 'Shown by reversing the clearing and staining half brains with the iDISCO protocol (5 d per antibody at 37 °C), then clearing without urea.'],
    suit: SUIT(NT, { mouse_brain: OK('ideal'), cerebellum: OK('ideal'), brain_slice: OK('ideal'), thin_slice: OK('ideal'), embryo: OK('ideal'), spinal_cord: ['uygun', 'Imaged inside cleared whole adult mice.'], liver: ['sinirli', 'No decolorization step; the authors removed the liver from whole mice.'], heart: ['sinirli', 'No decolorization step.'], femur: ['uygunsuz', 'No decalcification step.'], eye: NO_MEL, whole_body: ['sinirli', 'Whole mice (P24 to 3 months) were cleared by immersion after most internal organs were removed; the simulated body keeps its organs.'] }),
    stages: [FIX(), st('pbs', 'PBS wash (4–5 × 10 min), then rinse in water', 0.5, 4, ['RT'], { soft: true, reps: 4, typ: 0.17, noScale: true }),
      st('thf9@50', '50% THF (pH 9, BHT), 1 h at 4 °C in the dark', 0.75, 12, ['4'], { soft: true, typ: 1 }),
      st('thf9@70', '70% THF, 1 h at 4 °C', 0.75, 12, ['4'], { soft: true, typ: 1 }),
      st('thf9@90', 'Delipidation: 90% THF overnight at 4 °C (12–16 h)', 10, 24, ['4'], { crit: true, typ: 14 }),
      st('thf9@70', 'Rehydration: 70% THF, 1 h at 4 °C', 0.75, 12, ['4'], { soft: true, typ: 1 }),
      st('thf9@50', 'Rehydration: 50% THF, 1 h at 4 °C', 0.75, 12, ['4'], { soft: true, typ: 1 }),
      st('dh2o', 'Distilled water (4–5 × 10 min, up to 12 h); the tissue expands', 0.5, 12, ['RT'], { crit: true, reps: 4, typ: 0.17 }),
      ...LABEL({ pmin: 96, pmax: 168, ptyp: 120 }), ...DYE(),
      st('fast3d', 'Clearing: Fast 3D Clear solution, overnight at 37 °C', 8, 48, ['37'], { crit: true, rim: true, typ: 14 })] },

  { id: 'multiwell', name: 'Multiwell CUBIC', family: 'hidrofilik', ref: 'Akiyama et al., 2025, Nat Protoc 20:967–988', rimName: 'CUBIC-R+(N) (n = 1.522), embedded in 2% agarose–CUBIC-R+(N)',
    reagents: 'PBS/NaN₃, CUBIC-L, CUBIC-HV staining buffers (nuclear stain or antibodies), 3% H₂O₂ for pigmented organs, CUBIC-R+(N), agarose',
    pros: 'A six-well plate with a tissue-clearing insert lets many organs go through CUBIC-L delipidation, staining and CUBIC-R+(N) RI matching together, with less handling and no damage from spoons; organs are embedded for imaging in the same plate.',
    cons: 'The chemistry and timing are those of CUBIC-L/R+ (13–16 d of clearing). CUBIC-HV immunostaining pre-binds the secondary to the primary and takes 1–4 weeks at 25 °C; the simulator applies them as two steps. CUBIC-R+(N) crystallizes at 4 °C.',
    timeNote: 'Fixation 12–24 h · PBS/NaN₃ 3 × 2 h · 1/2 CUBIC-L ≥ 6 h and CUBIC-L 6 d at 37 °C (fresh every 2 d) · PBS 3 × 2 h · staining · 1/2 CUBIC-R+(N) ≥ 6 h · CUBIC-R+(N) overnight + 1 d at RT · agarose embedding.',
    fp: { gfp: ['uygun', 'Aqueous; avoid long storage in CUBIC-R+(N), which lowers FP signal.'], tdt: ['uygun', 'Aqueous; avoid long storage in CUBIC-R+(N), which lowers FP signal.'] }, ab: ['uygun', 'CUBIC-HV 3D immunostaining, 1–4 weeks at 25 °C, then 1% formaldehyde post-fixation.'],
    suit: SUIT(NT, { mouse_brain: OK('ideal'), cerebellum: OK('ideal'), kidney: ['ideal', 'Mouse organs (kidney, heart, lung, spleen) were cleared in the plate.'], heart: ['uygun', 'Mouse organs (kidney, heart, lung, spleen) were cleared in the plate.'], eye: ['sinirli', 'Melanin-rich organs such as eyes get an extra 3% H₂O₂ step at 37 °C for 3–28 days, refreshed every 2 days.'], femur: ['uygunsuz', 'No decalcification step in this protocol.'], rat_brain: ['sinirli', 'Validated on mouse organs.'] }),
    stages: [FIX(), st(['pbsazide', 'pbs'], 'PBS/NaN₃ wash (3 × ≥ 2 h)', 6, 24, ['RT'], { soft: true, reps: 3, typ: 2 }),
      st('cubicL@50', '1/2 CUBIC-L (≥ 6 h, 37 °C)', 6, 24, ['37'], { soft: true }),
      st('cubicL@100', 'CUBIC-L, 37 °C, 6 d (fresh every 2 d)', 96, 192, ['37'], { crit: true, reps: 3, typ: 48 }),
      st('pbs', 'PBS wash (3 × ≥ 2 h)', 6, 24, ['RT'], { soft: true, reps: 3, typ: 2 }),
      st('h2o2aq', 'Melanin decolorization: 3% H₂O₂ at 37 °C (fresh daily)', 24, 168, ['37'], { only: ['eye'], req: ['eye'], crit: true, noScale: true, typ: 72 }),
      st('pbs', 'PBS wash (3 × ≥ 2 h, 37 °C)', 6, 24, ['37', 'RT'], { only: ['eye'], req: ['eye'], soft: true, reps: 3, typ: 2, noScale: true }),
      ...LABEL({ pmin: 168, pmax: 672, ptyp: 168 }), ...DYE(),
      st('cubicR@50', '1/2 CUBIC-R+(N) (≥ 6 h, RT)', 6, 24, ['RT'], { soft: true }),
      st('cubicR@100', 'CUBIC-R+(N), RT: overnight, then fresh for 24 h', 24, 72, ['RT'], { crit: true, rim: true, reps: 2, typ: 18 })] },

  { id: 'ezclear', name: 'EZ Clear', family: 'hidrofilik', ref: 'Hsu et al., 2022, eLife 11:e77419 (doi:10.7554/eLife.77419)', rimName: 'EZ View (n = 1.518)',
    reagents: '50% THF (lipid removal), water, EZ View (80% Nycodenz + 7 M urea in 0.02 M phosphate buffer)', pros: 'Three steps in 48 h at room temperature; samples stay hydrated, keep their size and retain endogenous and synthetic fluorescence; compatible with most microscopes and later sectioning.', cons: 'No decolorization or decalcification step; immunolabeling of whole organs needs a separate staining phase.',
    timeNote: '50% THF 20 h → water 4 × 1 h → EZ View 24 h (all RT).',
    fp: { gfp: ['ideal', 'Aqueous throughout; endogenous fluorescence retained.'], tdt: ['ideal', 'Aqueous throughout; endogenous fluorescence retained.'] }, ab: ['uygun', 'Label after lipid removal and washing.'],
    suit: SUIT(NT, { mouse_brain: OK('ideal'), cerebellum: OK('ideal'), brain_slice: OK('ideal'), thin_slice: OK('ideal'), kidney: ['uygun', 'Adult kidneys were cleared (perfused animals).'], heart: ['sinirli', 'Adult hearts were processed in the paper (perfused animals); without a decolorization step the simulator leaves residual heme.'], liver: ['sinirli', 'Adult livers were processed in the paper (perfused animals); without a decolorization step the simulator leaves residual heme.'], eye: ['sinirli', 'Eyes were processed in the paper, but melanin is not bleached.'], femur: ['uygunsuz', 'No decalcification step.'] }),
    stages: [FIX(), st('thf@50', 'Lipid removal: 50% THF in water (20 h)', 12, 36, ['RT'], { crit: true }),
      st('dh2o', 'Wash in water (4 × 1 h)', 2, 8, ['RT'], { soft: true, reps: 4 }), ...LABEL(), ...DYE(),
      st('ezview', 'RI matching in EZ View (24 h)', 12, null, ['RT'], { crit: true, rim: true })] },

  { id: 'cleart2', name: 'ClearT2', family: 'hidrofilik', ref: 'Kuwajima et al., 2013, Development 140:1364 (doi:10.1242/dev.091844)', rimName: '50% formamide / 20% PEG (n ≈ 1.42)',
    reagents: 'Formamide and PEG 8000: 25% formamide / 10% PEG, then 50% formamide / 20% PEG (formamide mixed 1:1 with 40% w/v PEG in water)',
    pros: 'Fast, detergent- and solvent-free. PEG stabilizes protein conformation, so GFP (actin-GFP, Thy1-GFP, H2B-GFP), antibody labels (RC2, neurofilament, streptavidin) and DiI/CTB tracing are kept; sections keep their size at transparency.',
    cons: 'Less transparent than ClearT. Long incubation enlarges sections (about 1.3× after 1–2 days). Formamide is a reproductive toxicant (fume hood).',
    timeNote: 'Table 1 of the paper, room temperature: embryonic heads or brains 25% F/10% PEG 1 h, 50% F/20% PEG 1 h, then 50% F/20% PEG for 5–16 h (E11 to E15); sections (20–1000 µm) 10 min, 5 min, then 15–60 min.',
    fp: { gfp: ['uygun', 'PEG keeps GFP in formamide (actin-GFP, Thy1-GFP and H2B-GFP were imaged).'], tdt: ['sinirli', 'Red fluorescent proteins were not tested.'] }, ab: ['uygun', 'Immunolabeled sections and E11.5 whole embryos were cleared.'],
    suit: SUIT(['uygunsuz', 'Shown on embryos, postnatal brains and sections up to 1 mm; whole adult organs were not cleared in the paper.'], { embryo: ['sinirli', 'Clears embryos less completely than ClearT (n ≈ 1.42 against 1.44), but keeps GFP and antibody labels; for dye-only samples ClearT is better.'], organoid: ['sinirli', 'Not tested on organoids; the final medium (n ≈ 1.42) gives only moderate transparency.'], brain_slice: ['sinirli', 'Adult sections clear, but less than with ClearT (n ≈ 1.42).'] }),
    stages: [FIX(), ...LABEL(), ...DYE(), st('formpeg@25', '25% formamide / 10% PEG (1 h)', 1, 2, ['RT'], { soft: true, noScale: true, tt: { brain_slice: [0.17, 0.5, 0.17] } }),
      st('formpeg@50', '50% formamide / 20% PEG (1 h)', 1, 2, ['RT'], { soft: true, noScale: true, tt: { brain_slice: [0.08, 0.25, 0.08] } }),
      st('formpeg@50', 'RI matching with 50% formamide / 20% PEG (until transparent)', 5, 24, ['RT'], { crit: true, rim: true, noScale: true, typ: 10, tt: { brain_slice: [0.25, 1, 0.5] } })] },

  { id: 'fruit', name: 'FRUIT', family: 'hidrofilik', ref: 'Hou et al., 2015, Front Neuroanat 9:19 (doi:10.3389/fnana.2015.00019)', rimName: 'FRUIT 100% (n ≈ 1.48)',
    reagents: 'Fructose series (35, 40, 60, 80, 100% w/v) with urea (8 M where it dissolves, 4 M or less at high fructose) and 0.5% α-thioglycerol',
    pros: 'Combines fructose (SeeDB) with urea: up to 80% it clears much better than SeeDB, keeps eYFP and DiI tracing (membranes stay intact), and 100% FRUIT is 30 times less viscous than 130% fructose, so a whole rabbit brain could be cleared by arterial perfusion. Starting the series at 35% keeps the brain size.',
    cons: 'Starting at a lower or higher concentration swells or shrinks the brain; one-step 100% FRUIT shrinks it strongly. Steps run at 37 °C. Imaging in the paper was by two-photon microscopy.',
    timeNote: 'Hou et al., 2015, adult mouse hemi-brains at 37 °C with gentle rotation: 35, 40 and 60% FRUIT 8 h each → 80% 12 h → 100% 24 h. Storage in 100% FRUIT at 4 °C for over 2 months.',
    fp: { gfp: ['ideal', 'eYFP (Thy1-YFP-H) was well preserved.'], tdt: ['uygun', 'Not tested; eYFP, the most sensitive FP, was kept.'] }, ab: ['sinirli', 'Not tested in the paper.'], nuc: ['ideal', 'DiI tracing is kept.'],
    suit: SUIT(NT, { mouse_brain: ['sinirli', 'Adult hemi-brains were cleared for two-photon imaging in about 2.5 days; without delipidation the simulator rates a whole brain as partly transparent.'], brain_slice: ['uygun', 'Not tested on slices; thinner than the hemi-brains of the paper.'], liver: ['uygunsuz', 'No decolorization step.'], femur: ['uygunsuz', 'No decalcification step.'], eye: NO_MEL }),
    stages: [FIX(), ...LABEL(), ...DYE(),
      st('fruit@35', 'FRUIT 35% (8 h, 37 °C)', 8, 10, ['37'], { soft: true, noScale: true }),
      st('fruit@40', 'FRUIT 40% (8 h)', 8, 10, ['37'], { soft: true, noScale: true }),
      st('fruit@60', 'FRUIT 60% (8 h)', 8, 10, ['37'], { soft: true, noScale: true }),
      st('fruit@80', 'FRUIT 80% (12 h)', 12, 14, ['37'], { soft: true, noScale: true }),
      st('fruit@100', 'RI matching with 100% FRUIT (24 h)', 24, 48, ['37', 'RT'], { crit: true, rim: true, noScale: true })] },

  { id: 'hfruit', name: 'hFRUIT', family: 'hidrofilik', ref: 'Hildebrand et al., 2020, Sci Rep 10:9950', rimName: 'hFRUIT step 6 (n 1.49–1.50); image in mineral oil : silicone oil 1:1',
    reagents: 'Urea (0.24 g/mL in every step), fructose, sucrose and α-thioglycerol in six rising steps; PLP fixative (paraformaldehyde–lysine–periodate) gives better transparency',
    pros: 'Clears 5 mm slabs of adult human cortex in 12 days at room temperature without delipidation, so lipophilic tracers such as DiI stay in place; cells and fibres were imaged to about 1.5 mm depth, deeper than with FRUIT.',
    cons: 'Moderate transparency; slow for thick blocks. The final solution is a syrup: dissolve sugars and thioglycerol at 60–70 °C, cool, then add urea; blot the sample before the last step.',
    timeNote: 'Steps 1–6: 1 d, 1 d, 2 d, 2 d, 3 d, 3 d at room temperature on a shaker (5 mm human slab).',
    fp: { gfp: ['sinirli', 'Not tested in hFRUIT (human tissue); the original FRUIT keeps fluorescent proteins.'], tdt: ['sinirli', 'Not tested in hFRUIT (human tissue); the original FRUIT keeps fluorescent proteins.'] },
    ab: ['sinirli', 'Built for lipophilic tracers (DiI); without delipidation, antibodies reach only the outer part of thick blocks.'],
    suit: SUIT(['sinirli', 'Developed for 5 mm slabs of human cortex; other samples were not reported.'], { brain_slice: OK('uygun'), thin_slice: OK('uygun'),
      human_block: ['sinirli', 'Developed for 5 mm slabs (imaging depth about 1.5 mm, grey matter better than white). This 10 mm block needs about four times longer and its core stays opaque: cut 5 mm slabs.'], femur: ['uygunsuz', 'No decalcification step.'], eye: NO_MEL,
      adipose: ['uygunsuz', 'No delipidation; lipid-rich tissue stays opaque.'] }),
    stages: [FIX(), ...LABEL(), ...DYE(),
      st('hfruit@10', 'hFRUIT step 1 (1 d)', 26, 72, ['RT'], { soft: true, typ: 34.6 }),
      st('hfruit@20', 'hFRUIT step 2 (1 d)', 26, 72, ['RT'], { soft: true, typ: 34.6 }),
      st('hfruit@40', 'hFRUIT step 3 (2 d)', 52, 144, ['RT'], { soft: true, typ: 69.2 }),
      st('hfruit@60', 'hFRUIT step 4 (2 d)', 52, 144, ['RT'], { soft: true, typ: 69.2 }),
      st('hfruit@80', 'hFRUIT step 5 (3 d)', 78, 216, ['RT'], { soft: true, typ: 103.7 }),
      st('hfruit@100', 'hFRUIT step 6: RI matching (3 d)', 78, null, ['RT'], { crit: true, rim: true, typ: 103.7 })] },

  { id: 'imes', name: 'IMES', family: 'hidrofilik', ref: 'Serizawa et al., 2019, Development 146:dev174938 (doi:10.1242/dev.174938)', rimName: 'IMES (iohexol-based)',
    reagents: 'IMES: Omnipaque 350 (iohexol) with 2% (w/v) saponin, 20% (v/v) monoethanolamine, 0.1% Triton X-100, 5% D-sorbitol, 2.5 mM EDTA and 0.05% NaN₃ in a PHEM-based buffer; fixation in 0.5–2% PFA in PHEM (pH 8.0)',
    pros: 'Venus, mCherry and mCerulean were kept in whole E13.5–14.5 embryos. In the authors\' comparison IMES gave better transparency than SeeDB2 and Ce3D without deforming the tissue (Ce3D shrank it strongly). All steps at room temperature. 5% sorbitol in the fixative limited the rise of autofluorescence.',
    cons: 'Shown on E13.5–14.5 embryos and on adult brain slices (300 µm); whole adult organs were not cleared. The paper fixes in 0.5–2% PFA in PHEM buffer rather than 4% PFA in PBS.',
    timeNote: 'Serizawa et al., 2019: embryos in permeabilization buffer for more than 8 h → permeabilization buffer : IMES 2:1, 24–48 h → 1:1, 24–48 h → 100% IMES, 24–48 h → mounting solution 24 h before imaging; all at room temperature. 300 µm brain slices: about 20 min in IMES.',
    fp: { gfp: ['ideal', 'Venus and mCerulean were kept in whole embryos.'], tdt: ['ideal', 'mCherry was kept in whole embryos.'] }, ab: ['sinirli', 'Immunostaining (e.g. IBA-1) was shown on IMES-cleared adult brain slices.'],
    suit: SUIT(NT, { embryo: ['ideal', 'E13.5–14.5 embryos.'], thin_slice: ['ideal', '300 µm adult brain slices: about 20 min.'], human_block: ['uygunsuz', NO_HUMAN_FP] }),
    stages: [FIX(), ...LABEL(), ...DYE(),
      st('imes@33', 'Permeabilization buffer : IMES 2:1', 24, 48, ['RT'], { soft: true, noScale: true, tt: { thin_slice: [0.08, 0.5, 0.08] } }),
      st('imes@50', 'Permeabilization buffer : IMES 1:1', 24, 48, ['RT'], { soft: true, noScale: true, tt: { thin_slice: [0.08, 0.5, 0.08] } }),
      st('imes@100', 'Clearing in 100% IMES', 24, 48, ['RT'], { crit: true, rim: true, noScale: true, tt: { thin_slice: [0.33, 1, 0.33] } })] },

  { id: 'scale', name: 'Scale (ScaleA2)', family: 'hidrofilik', ref: 'Hama et al., 2011, Nat Neurosci 14:1481 (doi:10.1038/nn.2928; full text not available); times as reported by Kuwajima et al., 2013 and Susaki et al., 2014', rimName: 'ScaleA2 (n ≈ 1.38)',
    reagents: 'Urea, glycerol, Triton X-100', pros: 'Simple aqueous urea–glycerol–Triton X-100 solution that keeps fluorescent proteins (less quenching than solvents, Susaki et al., 2014).', cons: 'Slow: an E14.5 embryo needs about 14 days (Kuwajima et al., 2013) and brains take weeks; sections swell strongly (about 1.8× in 1–2 days, Kuwajima et al., 2013).', timeNote: 'ScaleA2 at RT or 4 °C with fresh changes: E14.5 embryo about 14 days (Kuwajima et al., 2013); whole brains weeks (Susaki et al., 2014). The original step table (Hama et al., 2011) was not available.',
    fp: { gfp: ['ideal', 'Preserves XFP signal.'], tdt: ['ideal', 'Preserves XFP signal.'] }, ab: ['sinirli', 'Weak delipidation.'],
    suit: SUIT(['uygunsuz', 'Slow with low transparency; insufficient in thick organs.'], { brain_slice: OK('uygun'), organoid: OK('uygun'), embryo: OK('uygun'), mouse_brain: ['sinirli', 'Takes weeks to months; low transparency.'], cerebellum: ['sinirli', 'Takes weeks.'] }),
    stages: [FIX(), ...LABEL(), ...DYE(), st('scaleA2', 'Clearing with ScaleA2 (with fresh changes)', 168, 720, ['RT', '4'], { crit: true, rim: true, tt: { embryo: [336, 400, 336] } })] },

  { id: 'seedb', name: 'SeeDB', family: 'hidrofilik', ref: 'Ke et al., 2013, Nat Neurosci 16:1154 (doi:10.1038/nn.3447; full text not available); steps as run by Hou et al., 2015 (FRUIT paper); SeeDB Resources (authors\' site)', rimName: 'SeeDB (80.2% w/w fructose + 0.5% α-thioglycerol, n ≈ 1.49)',
    reagents: 'Fructose series (20, 40, 60, 80, 100% w/v) and SeeDB (80.2% w/w fructose, about 130% w/v) with 0.5% α-thioglycerol',
    pros: 'Adjusts the refractive index without detergents or denaturants, so fine structures and fluorescence are preserved and a brain becomes transparent within a few days (Susaki et al., 2014). DiI tracing is kept without deformation (Hou et al., 2015).',
    cons: 'The final fructose solution is very viscous (too viscous to perfuse even at 37 °C, Hou et al., 2015). For adult whole brains the authors recommend the warmer SeeDB37ht variant, which may cause mild expansion and partial quenching.',
    timeNote: 'As run by Hou et al., 2015 (37 °C, gentle rotation): fructose 20, 40, 60% 8 h each → 80% 12 h → 100% 12 h → 115% 24 h → SeeDB (130%) 24 h. Authors\' variants: SeeDBp for neonatal and embryonic brains, SeeDB for young brains, SeeDB37 for adult slices and half brains, SeeDB37ht for adult whole brains.',
    fp: { gfp: ['ideal', 'Fluorescence and fine morphology are preserved.'], tdt: ['ideal', 'Fluorescence is preserved.'] }, ab: ['sinirli', 'No delipidation; antibody penetration is limited.'], nuc: ['ideal', 'DiI tracing is kept.'],
    suit: SUIT(NT, { mouse_brain: ['sinirli', 'Adult whole brains need the SeeDB37ht variant (mild expansion, partial quenching).'], brain_slice: ['uygun', 'Adult slices: SeeDB37 variant.'], embryo: ['sinirli', 'The authors use the SeeDBp variant for embryonic and neonatal brains; whole embryos were not covered by the steps used here.'], liver: ['uygunsuz', 'No decolorization step.'], femur: ['uygunsuz', 'No decalcification step.'], eye: NO_MEL }),
    stages: [FIX(), ...LABEL(), ...DYE(),
      st('fructose@20', 'Fructose 20% (8 h)', 8, 10, ['37', 'RT'], { soft: true, noScale: true }),
      st('fructose@40', 'Fructose 40% (8 h)', 8, 10, ['37', 'RT'], { soft: true, noScale: true }),
      st('fructose@60', 'Fructose 60% (8 h)', 8, 10, ['37', 'RT'], { soft: true, noScale: true }),
      st('fructose@80', 'Fructose 80% (12 h)', 12, 14, ['37', 'RT'], { soft: true, noScale: true }),
      st('fructose@100', 'Fructose 100% (12 h)', 12, 14, ['37', 'RT'], { soft: true, noScale: true }),
      st('fructose@115', 'RI matching with SeeDB (24–48 h)', 24, 48, ['37', 'RT'], { crit: true, rim: true, noScale: true })] },

  { id: 'seedb2', name: 'SeeDB2', family: 'hidrofilik', ref: 'Ke et al., 2016, Cell Rep 14:2718 (full text not available); Ke & Imai, 2018, Bio-protocol 8:e3046 (doi:10.21769/BioProtoc.3046)', rimName: 'SeeDB2S (n 1.52) or SeeDB2G (n 1.46)',
    reagents: '2% saponin in PBS; Omnipaque 350 (iohexol) at 1/3 and 1/2 with 2% saponin; SeeDB2G (Omnipaque 350 + 2% saponin, n 1.46); SeeDB2S (Histodenz in Tris-EDTA, pH 7.6, + saponin, n 1.52)',
    pros: 'Refractive index matched to immersion oil (SeeDB2S, 1.52) or glycerol (SeeDB2G, 1.46) to minimize spherical aberration for high-NA and super-resolution imaging. TagBFP2, ECFP, mTurquoise2, EGFP, EYFP, CyOFP, tdTomato and tdKatushka2 are stable.',
    cons: 'Made for high-resolution imaging of slices and small samples; antibodies penetrate only about 200–300 µm. Some Alexa dyes and DAPI photobleach. Thin slices or neonatal samples should not stay in saponin for more than 24 h.',
    timeNote: 'Ke & Imai, 2018: 2% saponin in PBS overnight (> 16 h) at 4 °C → 1/3 Omnipaque with saponin → 1/2 Omnipaque with saponin → SeeDB2G with saponin, each 6–10 h for whole-mount samples or 2–4 h for 200–500 µm slices → (SeeDB2S with saponin, 2–4 h) → mount in SeeDB2G or SeeDB2S.',
    fp: { gfp: ['ideal', 'EGFP, EYFP and other FPs are stable.'], tdt: ['ideal', 'tdTomato and tdKatushka2 are stable.'] }, ab: ['sinirli', 'Staining before clearing; antibodies penetrate about 200–300 µm.'],
    suit: SUIT(NT, { brain_slice: ['ideal', 'Slices: 2–4 h per step.'], thin_slice: ['ideal', '200–500 µm slices: 2–4 h per step.'], mouse_brain: ['sinirli', 'Whole-mount samples: 6–10 h per step; designed for high-resolution imaging of smaller samples.'], liver: ['uygunsuz', 'No decolorization step.'], femur: ['uygunsuz', 'No decalcification step.'], eye: NO_MEL }),
    stages: [FIX(), ...LABEL(), ...DYE(),
      st(['pbs', 'ptx'], 'Permeabilization: 2% saponin in PBS (> 16 h, 4 °C)', 16, 24, ['4'], { soft: true, noScale: true }),
      st('seedb2@33', '1/3 Omnipaque 350 + 2% saponin', 6, 10, ['RT'], { soft: true, noScale: true, tt: { brain_slice: [2, 4, 3] } }),
      st('seedb2@50', '1/2 Omnipaque 350 + 2% saponin', 6, 10, ['RT'], { soft: true, noScale: true, tt: { brain_slice: [2, 4, 3] } }),
      st('seedb2@100', 'SeeDB2G (Omnipaque 350 + 2% saponin)', 6, 10, ['RT'], { soft: true, noScale: true, tt: { brain_slice: [2, 4, 3] } }),
      st(['seedb2@150', 'seedb2@100'], 'RI matching: SeeDB2S (oil objective) or SeeDB2G (glycerol objective)', 2, 24, ['RT'], { crit: true, rim: true, noScale: true, tt: { brain_slice: [2, 4, 3] } })] },

  { id: 'focm', name: 'FOCM', family: 'hidrofilik', ref: 'Zhu, Huang, Zheng et al., 2019, PNAS 116:11480–11489 (doi:10.1073/pnas.1819583116)', rimName: 'FOCM (n = 1.495)',
    reagents: 'Sections: 30% (w/v) urea + 20% (w/v) D-sorbitol + 5% (w/v) glycerol in DMSO; whole organ or hemibrain: 20% urea + 30% sorbitol + 5% glycerol in DMSO; PBST for staining',
    pros: '300 µm brain slices clear in under 2 min at RT with only 2.12% linear expansion. GFP kept 86% of its signal after 11 days (CLARITY 42.6%, CUBIC 74.1%, ScaleS 54.3%, SeeDB 63.7% in the same test), and c-Fos antibodies, DiO and viral labels were compatible. The reagent keeps for months at RT.',
    cons: 'A mounting and clearing medium without delipidation: the authors recommend 20–300 µm slices rather than tissue blocks. A hemibrain needs 3 days in the whole-organ formulation; the methods give no protocol for other organs. Mount at once to keep out air.',
    timeNote: 'Perfusion with PBS and 4% PFA; post-fixation 24–48 h at 4 °C; PBS 6–12 h (whole brain or hemibrain); for sections 30% sucrose until they sink and 300 µm cryostat sections · primary 48 h and secondary 24 h at 25 °C and 65 rpm, PBST 3 × 1 h after each · sections: blot off PBST, FOCM 1–5 min at RT, mount · hemibrain: FOCM (whole-organ formulation) 3 d at 25 °C and 65 rpm, 30 mL in a 50 mL glass tube.',
    fp: { gfp: ['ideal', 'GFP kept 86% of its signal after 11 days.'], tdt: ['uygun', 'AAV-Syn-mCherry was well preserved (not quantified).'] },
    ab: ['ideal', 'Staining before clearing: c-Fos 1:2,000, collagen IV, GFAP, Iba1; primary 48 h and secondary 24 h at 25 °C.'],
    suit: SUIT(['uygunsuz', 'No delipidation; the authors recommend slices rather than blocks of tissue.'], { thin_slice: ['ideal', '300 µm brain slices clear in under 2 min.'],
      brain_slice: ['uygun', 'Shown on 300 µm slices; a 1 mm slice takes longer and is limited by the staining depth.'],
      mouse_brain: ['sinirli', 'A hemibrain was cleared with the whole-organ formulation in 3 days; a whole brain was not shown and antibodies were not used on blocks.'],
      cerebellum: ['sinirli', 'Not tested; use slices.'], organoid: ['sinirli', 'Not tested.'], human_block: ['uygunsuz', 'Not tested; there is no delipidation for a large block.'] }),
    stages: [st('pfa4', 'Post-fixation (4% PFA, 24–48 h at 4 °C, after perfusion)', 24, 48, ['4'], { crit: true, strictMax: 96, fix: true, noScale: true, typ: 24 }),
      st('pbs', 'PBS wash (6–12 h)', 6, 24, ['RT'], { soft: true, typ: 8, noScale: true, only: ALLTIS.filter(id => !['thin_slice', 'brain_slice'].includes(id)) }),
      st('primary', 'Primary antibody in PBST (48 h, 25 °C, 65 rpm)', 36, 96, ['RT', '30'], { label: true, crit: true, typ: 48, noScale: true, dil: ['pbst', 'ptx'] }),
      st(['pbst', 'ptx', 'pbs'], 'PBST (3 × 1 h)', 2.4, 6, ['RT', '30'], { label: true, soft: true, reps: 3, typ: 1, noScale: true }),
      st('secondary', 'Secondary antibody in PBST (24 h, 25 °C, 65 rpm)', 18, 48, ['RT', '30'], { label: true, crit: true, typ: 24, noScale: true, dil: ['pbst', 'ptx'] }),
      st(['pbst', 'ptx', 'pbs'], 'PBST (3 × 1 h)', 2.4, 6, ['RT', '30'], { label: true, soft: true, reps: 3, typ: 1, noScale: true }), ...DYE(),
      st('focm', 'FOCM for sections: blot off PBST, 1–5 min at RT, then mount at once', 0.017, 1, ['RT'], { crit: true, rim: true, noScale: true, typ: 0.033, only: ['thin_slice', 'brain_slice'], tt: { thin_slice: [0.017, 0.1, 0.033], brain_slice: [0.05, 1, 0.083] } }),
      st('focmO', 'FOCM whole-organ formulation: 3 d at 25 °C, 65 rpm, 30 mL in a glass tube', 48, null, ['RT', '30'], { crit: true, rim: true, noScale: true, typ: 72, only: ALLTIS.filter(id => !['thin_slice', 'brain_slice'].includes(id)) })] },

  { id: 'focms', name: 'FOCMS', family: 'hidrofilik', ref: 'Xu et al., 2022, Front Phys 10:1037821', rimName: 'FOCMS (30% urea in DMSO, n ≈ 1.49)',
    reagents: 'PBST (0.1% Triton X-100) for immunostaining; 30% (w/v) urea in DMSO for clearing. Human tissue: CHAPS / N-methyldiethanolamine to remove blood.',
    pros: 'A simplified FOCM (Zhu et al., 2019): only urea in DMSO. Clears 300 µm brain slices in 3–10 min (transparency 0.8–0.87); imaging depth in confocal rose from about 50 to 230 µm. Keeps GFP and immunofluorescence; the slice returns to within 15% of its area. Tested on mouse and human brain (glioma) slices.',
    cons: 'Made for thin slices and confocal imaging; there is no delipidation, so thick organs do not clear. Blot off the PBST before clearing and mount at once, because DMSO takes up water from the air.',
    fp: { gfp: ['ideal', 'GFP (Thy1-GFP-M) is not quenched.'], tdt: ['uygun', 'Fluorescent proteins are kept; only GFP was tested.'] }, ab: ['ideal', 'Immunostaining is done before clearing; fluorophores are not quenched.'],
    suit: SUIT(['uygunsuz', 'No delipidation: works on thin slices only.'], { brain_slice: ['uygun', 'Validated on 300 µm slices; a 1 mm slice needs longer and stays less clear.'], thin_slice: OK('ideal'),
      organoid: ['sinirli', 'Not tested; small samples may clear.'], human_block: ['sinirli', 'Validated on 300 µm human brain slices; cut the block into slices first.'] }),
    stages: [FIX(),
      st('chaps', 'Blood removal (human tissue): CHAPS / N-methyldiethanolamine, 4 °C', 12, 36, ['4', 'RT'], { only: ['human_block'], req: ['human_block'], soft: true }),
      st('primary', 'Primary antibody in PBST (37 °C, shaking)', 48, 96, ['37', 'RT'], { label: true, crit: true, typ: 72, noScale: true, dil: ['pbst', 'ptx'] }),
      st(['pbst', 'ptx', 'pbs', 'ptwh'], 'Wash in PBST (3 × 1 h, 37 °C)', 2.4, 6, ['37', 'RT'], { label: true, soft: true, reps: 3, noScale: true, typ: 1 }),
      st('secondary', 'Secondary antibody in PBST (37 °C, shaking)', 48, 96, ['37', 'RT'], { label: true, crit: true, typ: 72, noScale: true, dil: ['pbst', 'ptx'] }),
      st(['pbst', 'ptx', 'pbs', 'ptwh'], 'Wash in PBST (3 × 1 h, 37 °C)', 2.4, 6, ['37', 'RT'], { label: true, soft: true, reps: 3, noScale: true, typ: 1 }),
      ...DYE(), st('focms', 'FOCMS clearing: blot off PBST, 3–10 min at RT, then mount at once', 0.05, 0.5, ['RT'], { crit: true, rim: true, noScale: true, typ: 0.083 })] },

  { id: 'rtf', name: 'RTF', family: 'hidrofilik', ref: 'Yu et al., 2018, Sci Rep 8:1964 (doi:10.1038/s41598-018-20306-3)', rimName: 'RTF-R3',
    reagents: 'Triethanolamine (TEA), formamide (F) and water by volume: RTF-R1 30% TEA/40% F/30% W, RTF-R2 60/25/15, RTF-R3 70/15/15',
    pros: 'Rapid, solvent- and detergent-free. On 1 mm adult brain slices RTF cleared better than ClearT2, kept GFP better (Thy1-GFP-M, Cx3cr1-GFP) and left the size nearly unchanged. Rabies-delivered dsRed, anti-GFP immunostaining and DiI tracing were kept.',
    cons: 'The authors note that transparency is below many other protocols and that RTF suits only small adult brain blocks. Contains formamide (toxic). Too much shrinkage can be reduced by a longer RTF-R1 step.',
    timeNote: 'Yu et al., 2018: whole embryos or heads (E11–E15) RTF-R1 2–3 h, RTF-R2 2–3 h, RTF-R3 5–14 h; intact brains (E16–P12) the last step overnight or longer; adult brain sections 0.8–1.5 mm thick 30–50 min, 1–1.5 h and 1–1.5 h.',
    fp: { gfp: ['ideal', 'GFP was kept better than with ClearT2 (alkaline triethanolamine).'], tdt: ['uygun', 'Rabies-delivered dsRed was kept; tdTomato was not tested.'] }, ab: ['uygun', 'Immunostained slices and an iDISCO-immunostained E12.5 embryo were cleared.'], nuc: ['ideal', 'DiI tracing is kept.'],
    suit: SUIT(NT, { embryo: ['ideal', 'E11–E15 embryos and heads.'], brain_slice: ['ideal', 'Adult sections 0.8–1.5 mm thick.'], thin_slice: ['ideal', 'DiI-labeled 400 µm sections were cleared.'], mouse_brain: ['sinirli', 'Intact brains were cleared up to P12; for adult tissue the authors limit RTF to small brain blocks.'], cerebellum: ['sinirli', 'For adult tissue the authors limit RTF to small brain blocks.'], rat_brain: ['uygunsuz', 'The authors limit RTF to small adult brain blocks.'], human_block: ['uygunsuz', 'The authors limit RTF to small adult brain blocks.'], femur: ['uygunsuz', 'No decalcification step.'], eye: NO_MEL }),
    stages: [FIX(), ...LABEL(), ...DYE(),
      st('rtf@1', 'RTF-R1 (30% TEA / 40% formamide)', 2, 3, ['RT'], { soft: true, noScale: true, tt: { brain_slice: [0.5, 0.83, 0.5], thin_slice: [0.25, 0.83, 0.5] } }),
      st('rtf@2', 'RTF-R2 (60% TEA / 25% formamide)', 2, 3, ['RT'], { soft: true, noScale: true, tt: { brain_slice: [1, 1.5, 1], thin_slice: [0.5, 1.5, 1] } }),
      st('rtf@3', 'RI matching with RTF-R3 (70% TEA / 15% formamide)', 5, 14, ['RT'], { crit: true, rim: true, noScale: true, typ: 8, tt: { brain_slice: [1, 1.5, 1], thin_slice: [0.5, 1.5, 1], mouse_brain: [12, 24, 16], cerebellum: [12, 24, 16] } })] },

  /* ===== HYDROGEL-BASED ===== */
  { id: 'clarity', name: 'CLARITY, PARS/PACT', family: 'hidrojel', ref: 'Chung et al., 2013, Nature 497:332 (doi:10.1038/nature12107); Yang et al., 2014, Cell 158:945 (doi:10.1016/j.cell.2014.07.017); Treweek et al., 2015, Nat Protoc 10:1860 (doi:10.1038/nprot.2015.122)', rimName: 'RIMS (n ≈ 1.46)',
    reagents: 'Acrylamide + VA-044, SDS', pros: 'The hydrogel links proteins and nucleic acids before lipids are removed with SDS, so fluorescent proteins and molecules stay in place. PACT clears passively (no electrophoresis); PARS pumps the reagents through the vasculature and clears peripheral organs in 2–3 days and whole mouse or rat brains in 1–2 weeks.', cons: 'Many steps; passive SDS clearing of a whole brain takes weeks. Acrylamide-based gels lose about 10–30% of protein during clearing (Murray et al., 2015). A4P0 hybrids expand more than A4P4 (Yang et al., 2014).', timeNote: 'Chung et al., 2013: hydrogel monomers infused at 4 °C → polymerization 3 h at 37 °C → electrophoretic clearing (4% SDS, 10–60 V, 37–50 °C) for several days → FocusClear or 80% glycerol 1–2 days. Yang et al., 2014 (PACT): A4P0 + 0.25% VA-044 overnight at 4 °C → degas 1–5 min → 2–3 h at 37 °C → 8% SDS at 37 °C for 2–5 days depending on size → antibodies 3–7 days → RIMS about 1 day (up to 1 week for PARS-cleared brains).',
    fp: { gfp: ['uygun', 'The hydrogel retains proteins and FPs.'], tdt: ['uygun', 'The hydrogel retains proteins and FPs.'] }, ab: ['uygun', 'Immunostaining after clearing (antibodies 3–7 days in PACT); the hydrogel slows antibody diffusion.'],
    suit: SUIT('uygun', { whole_body: ['uygunsuz', 'Whole bodies need PARS (Yang et al., 2014), which recirculates hydrogel monomer and SDS through the vasculature; it is not simulated here.'], rat_brain: ['sinirli', 'Passive SDS takes weeks to months; ETC/PARS required.'], brain_slice: OK('ideal'), organoid: ['sinirli', 'Hydrogel/SDS is unnecessarily heavy for a small sample.'],
      kidney: ['sinirli', 'No decolorization.'], liver: ['uygunsuz', 'SDS does not remove heme pigment.'], heart: ['sinirli', 'No decolorization.'], femur: ['uygunsuz', 'Calcified matrix; Bone CLARITY required.'],
      eye: NO_MEL, adipose: ['sinirli', 'Lipid load is very high.'], human_block: ['sinirli', 'Long formalin fixation hinders hydrogel infusion.'] }),
    stages: [FIX(), st(['hydrogel', 'hydrogelP0'], 'Hydrogel monomer infusion (A4P4 or PACT A4P0)', 24, 72, ['4'], { crit: true, tempFatal: ['RT', '37', '50', '70'] }),
      st('polymerize', 'Polymerization (37 °C, O₂-free)', 2, 6, ['37'], { crit: true, noScale: true }),
      st(['sds', 'etc'], 'SDS delipidation (passive or ETC)', 336, 1440, ['37', '50'], { crit: true, times: { etc: [24, 120] } }),
      st(['pbs', 'ptx'], 'Wash to remove SDS (≥ 3 changes)', 24, 72, ['RT', '37'], { crit: true, reps: 3 }),
      ...LABEL({ pmin: 168, pmax: 480, ptyp: 336 }), ...DYE(), st(['rims', 'focusclear'], 'RI matching: RIMS (PACT, about 1 day) or FocusClear (CLARITY, 1–2 days)', 24, 72, ['RT'], { crit: true, rim: true })] },

  { id: 'mpacta', name: 'mPACT / mPACT-A', family: 'hidrojel', ref: 'Woo et al., 2016, Exp Mol Med 48:e274 (mPACT; doi:10.1038/emm.2016.105); Woo et al., 2020, Biochem Biophys Res Commun 524:346 (mPACT-A; doi:10.1016/j.bbrc.2019.12.133)', rimName: 'nRIMS (n ≈ 1.46)',
    reagents: '4% PFA; A4P0 (4% acrylamide in 0.1 M PBS, no initiator); 0.25% VA-044 in 0.1 M PBS; vacuum and nitrogen; 8% SDS in 0.1 M PBS (pH 8.0) + 0.5% α-thioglycerol (0.25% in the embryo scheme of mPACT-A); 0.1 M PBS; 0.1% Triton X-100; 2% BSA; PBST (0.1% Tween-20); nRIMS (0.8 g/mL Nycodenz in 0.1 M PBS + 0.1% Tween-20 + 0.01% NaN₃, pH 7.5)',
    pros: 'Passive PACT with the monomer and the initiator loaded in separate steps (psPACT) and α-thioglycerol, as in SeeDB, added to 8% SDS. Woo et al., 2016 cleared the whole mouse CNS (brain with spinal cord) in 14 days against 23 days with the original PACT, whole mouse organs in 14–18 days (lung 14, heart 15–17, liver 18), E9.5–E13.5 embryos in 3–4 days and 4 mm rat brain slices in 5 days, without electrophoresis. mPACT-A (Woo et al., 2020) adds an A4P0 incubation after the gel is set: cleared tissue is firmer and early mouse embryos, which fall apart in CLARITY-type clearing, stay intact.',
    cons: 'Passive SDS clearing still takes about two weeks for a whole mouse CNS and about three for a whole rat CNS. Woo et al., 2016 immunostained 4 mm slices (2 days per antibody), not whole organs; Woo et al., 2020 stained whole E8.5–E10.5 embryos but give no antibody times. The embryo scheme of 2020 (3 h steps, 1 mL volumes) is written for embryos up to about 1 mm (E7.5–E11.5); the simulated E13.5 embryo follows the 2016 times. Acrylamide is a neurotoxin.',
    timeNote: 'Woo et al., 2016 (mPACT): perfusion with heparinized PBS and 4% PFA; organs in 4% PFA 24 h at 4 °C → 0.1 M PBS 1 h → A4P0 24 h at 37 °C → 0.25% VA-044 6–24 h at RT → nitrogen 10 min → 8% SDS + 0.5% α-thioglycerol at 37 °C and 150 rpm until clear (whole mouse CNS 14 d, lung 14 d, heart 15–17 d, liver 18 d, embryos 3–4 d, 4 mm rat brain slices 5 d) → PBS 1 h → nRIMS 2–10 d at RT. Staining of 4 mm slices: 0.1% Triton X-100 2 h → 2% BSA 6 h → primary 2 d → PBST 3 × 2 h → secondary in 2% BSA 2 d → PBST 3 × 2 h → nRIMS. Woo et al., 2020 (mPACT-A, embryos up to 1 mm): PBS 30 min → A4P0 3 h at 37 °C (RT for E7.5–E9.5) → 0.25% VA-044 under vacuum and N₂, 1 h at 37 °C (RT) → 0.1 M PBS 10 min → A4P0 3 h → 8% SDS + 0.25% α-thioglycerol at 37 °C with shaking (3 h in the scheme; E8.5 embryos were clear after 12 h, E9.5 after 24 h) → PBS → antibodies → nRIMS 3 h. For another staining round the antibodies were removed in a denaturation solution at 90 °C for 5–8 h (composition not given).',
    fp: { gfp: ['sinirli', 'Not tested in either paper (only antibody labels were imaged); PACT hydrogels hold fluorescent proteins (Yang et al., 2014).'], tdt: ['sinirli', 'Not tested in either paper; PACT hydrogels hold fluorescent proteins (Yang et al., 2014).'] },
    ab: ['sinirli', 'Woo et al., 2016 immunostained 4 mm slices (CD31, 2 days per antibody) and an E11.5 embryo; Woo et al., 2020 stained whole E8.5–E10.5 embryos (lectin, PRDM7, PRDM12) without giving times. Whole organs were not stained.'],
    suit: SUIT(NT, { mouse_brain: ['uygun', 'The whole mouse CNS (brain with spinal cord) was clear in 14 days.'], spinal_cord: ['uygun', 'Cleared as part of the whole mouse CNS in 14 days; the simulator uses that time for a single segment.'],
      rat_brain: ['sinirli', 'The whole rat CNS was transparent after about 21 days in the comparison of mPACT with perfusion-assisted PARS-mPACT; 4 mm rat brain slices cleared in 5 days.'],
      brain_slice: ['uygun', '2 mm mouse brain slices cleared in 3 days with mPACT-A and 4 mm rat slices in 5 days; the simulator scales the whole-brain times to 1 mm.'],
      embryo: ['ideal', 'E9.5–E13.5 embryos cleared in 3–4 days (2016); mPACT-A keeps early embryos intact (2020).'], heart: ['uygun', 'Whole heart clear in 15–17 days.'], liver: ['uygun', 'Whole liver clear in 18 days after perfusion.'],
      kidney: ['sinirli', 'Mouse kidneys were not shown; rat kidneys cleared in 23 days (mPACT and PARS-mPACT).'],
      femur: ['uygunsuz', 'No decalcification step here; Woo et al., 2016 decalcified rat leg bones for 15 days (Calci-Clear Rapid) in PARS-deCAL-mPACT, and the bone was later damaged.'], eye: NO_MEL,
      adipose: ['sinirli', 'Not tested; lipid load is very high.'], human_block: ['sinirli', 'Not tested on human tissue.'],
      whole_body: ['uygunsuz', 'The whole body was perfused with the reagents for 2 days (PARS-mPACT) before the organs were taken out; that is not simulated here.'] }),
    stages: [st('pfa4', 'Fixation: perfusion with heparinized PBS and 4% PFA, then 24 h in 4% PFA at 4 °C', 20, 48, ['4'], { crit: true, fix: true, noScale: true, typ: 24, strictMax: 96 }),
      st('pbs', 'Wash in 0.1 M PBS, 1 h (30 min for small embryos)', 0.5, 2, ['RT'], { soft: true, noScale: true, typ: 1 }),
      st('a4p0s', 'A4P0: 4% acrylamide in 0.1 M PBS without initiator, 24 h at 37 °C (Woo et al., 2020: 3 h for embryos up to 1 mm)', 3, 30, ['37', 'RT'], { crit: true, noScale: true, typ: 24 }),
      st('va044pbs', 'Initiator: 0.25% VA-044 in 0.1 M PBS, 6–24 h at RT (Woo et al., 2020 add it just before embedding)', 6, 24, ['RT'], { crit: true, noScale: true, typ: 24 }),
      st('n2embed', 'Embedding: vacuum and nitrogen, then polymerization at 37 °C (2020: 1 h at 37 °C in the VA-044 solution; 2016: nitrogen for 10 min, then straight into the 37 °C clearing bath)', 0.17, 3, ['37', 'RT'], { crit: true, noScale: true, typ: 1 }),
      st('pbs', 'mPACT-A: wash in 0.1 M PBS, 10 min', 0.17, 1, ['RT'], { opt: true, noScale: true, typ: 0.17 }),
      st('a4p0s', 'mPACT-A: A4P0 again after embedding, 3 h at 37 °C (keeps embryos intact; time given for embryos only)', 3, 24, ['37'], { opt: true, noScale: true, typ: 3 }),
      st('sds@8', 'Clearing: 8% SDS in 0.1 M PBS (pH 8.0) + 0.5% α-thioglycerol, 37 °C, 150 rpm until clear (whole mouse CNS 14 days)', 336, 504, ['37'], { crit: true, typ: 336, tt: { liver: [408, 504, 432], heart: [360, 432, 384], embryo: [72, 96, 72], spinal_cord: [336, 504, 336], rat_brain: [504, 672, 504] } }),
      st('pbs', 'Wash in 0.1 M PBS, 3 × 1 h (Woo et al., 2016 give a single 1 h wash; SDS left in the tissue foams and precipitates in the RI medium)', 1, 24, ['RT'], { crit: true, reps: 3, noScale: true, typ: 1 }),
      st(['pbst', 'ptx'], 'Permeabilization: 0.1% Triton X-100 in 0.1 M PBS, 2 h', 2, 6, ['RT'], { label: true, soft: true, noScale: true, typ: 2 }),
      st(['bsa2', 'block'], 'Blocking: 2% BSA in 0.1 M PBS, 6 h', 6, 12, ['RT'], { label: true, soft: true, noScale: true, typ: 6 }),
      st('primary', 'Primary antibody, 2 days (CD31 1:100; temperature not given)', 48, 72, ['RT', '37', '4'], { label: true, crit: true, noScale: true, typ: 48 }),
      st(['pbstw', 'pbs', 'pbst', 'ptwh'], 'PBST (0.1% Tween-20) washes, 3 × 2 h', 6, 12, ['RT'], { label: true, soft: true, noScale: true, reps: 3, typ: 2 }),
      st('secondary', 'Secondary antibody in 2% BSA, 2 days (Cy3 conjugate 1:500)', 48, 72, ['RT', '37', '4'], { label: true, crit: true, noScale: true, typ: 48, dil: ['bsa2'] }),
      st(['pbstw', 'pbs', 'pbst', 'ptwh'], 'PBST washes, 3 × 2 h', 6, 12, ['RT'], { label: true, soft: true, noScale: true, reps: 3, typ: 2 }),
      st('nrims', 'RI matching in nRIMS at RT until transparent (2016: 2–10 days; 2020: 3 h in the dark for small embryos)', 3, 240, ['RT'], { crit: true, rim: true, noScale: true, typ: 48 })] },

  { id: 'switch', name: 'SWITCH', family: 'hidrojel', ref: 'Murray et al., 2015, Cell 163:1500 (doi:10.1016/j.cell.2015.11.025)', rimName: 'Aqueous RI medium (n ≈ 1.46)',
    reagents: 'SWITCH-Off: pH 3 buffer (50% PBS titrated to pH 3 with HCl, 25% 0.1 M HCl, 25% 0.1 M potassium hydrogen phthalate) + 4–10% glutaraldehyde; SWITCH-On: PBS + 1–4% glutaraldehyde; 4% glycine + 4% acetamide to inactivate glutaraldehyde; clearing solution 200 mM SDS, 10 mM LiOH, 40 mM boric acid, pH 9, with sodium sulfite (0–50 mM) or 1-thioglycerol (0–0.5%) against browning',
    pros: 'Glutaraldehyde spreads through the tissue at pH 3 without reacting, then fixes it evenly at pH 7, so intact organs are preserved without perfusion; only about 3% of protein is lost against 10–30% with acrylamide gels. The fixed tissue survives clearing at 60–80 °C: a whole adult mouse brain cleared in 4 days at 80 °C (4 weeks at 37 °C). 86 of 90 antibodies worked, and labels can be stripped at 60–80 °C for further rounds. Mouse, rat, marmoset and human tissue.',
    cons: 'Glutaraldehyde raises broad-spectrum autofluorescence. Many steps (about a week before clearing). Large samples still stain slowly by passive diffusion. The RI-matching medium is described in the supplement, which was not available.',
    timeNote: 'Murray et al., 2015: PFA-fixed sample in the pH 3 solution, then the same with 4–10% glutaraldehyde, 2 days at 4 °C → PBS + 1–4% glutaraldehyde, 2 days at 4 °C and 2–7 h at 37 °C → PBS 1 day → 4% glycine + 4% acetamide 1 day at 37 °C → PBS 1 day → clearing solution at 60–80 °C until clear (1 mm blocks 12 h at 80 °C, a whole mouse brain 4 days) → RI matching. Delabeling: clearing solution at 60–80 °C, overnight for thin samples, 1–2 days for large ones.',
    fp: { gfp: ['sinirli', 'In the paper GFP was detected with anti-GFP antibodies after the thermal clearing.'], tdt: ['sinirli', 'Not tested.'] }, ab: ['ideal', '86 of 90 tested antibodies were compatible; labels can be stripped for further rounds.'],
    suit: SUIT(NT, { mouse_brain: ['ideal', 'A whole adult brain cleared in 4 days at 80 °C.'], brain_slice: ['ideal', '1 mm blocks cleared in 12 h at 80 °C.'], rat_brain: ['sinirli', 'Whole rat brains were cleared at 80 °C; the clearing time was not given in the text read.'], human_block: ['sinirli', 'Human brain samples were processed and multiply stained; block sizes and times were not given in the text read.'], kidney: NOTIME, liver: NOTIME, heart: NOTIME, eye: NO_MEL, femur: ['uygunsuz', 'No decalcification step.'] }),
    stages: [FIX(), st('switchOff', 'SWITCH-Off: pH 3 buffer + 4–10% glutaraldehyde (2 days, 4 °C)', 36, 60, ['4'], { crit: true, noScale: true, typ: 48 }),
      st('switchOn', 'SWITCH-On: PBS + 1–4% glutaraldehyde (2 days at 4 °C, then 2–7 h at 37 °C)', 48, 56, ['4', '37'], { crit: true, noScale: true, typ: 52 }),
      st(['pbs', 'ptx'], 'PBS wash, glutaraldehyde inactivation (4% glycine + 4% acetamide, 1 day at 37 °C), PBS wash', 48, 72, ['RT', '37'], { soft: true, noScale: true, typ: 72 }),
      st(['sds@4', 'sds@8'], 'Thermal clearing: 200 mM SDS, 10 mM LiOH, 40 mM boric acid, pH 9, at 60–80 °C until clear', 72, 120, ['70', '50', '37'], { crit: true, noScale: true, typ: 96, tt: { brain_slice: [12, 24, 12] } }),
      st(['pbs', 'ptx'], 'Wash out SDS', 12, 48, ['RT', '37'], { soft: true, reps: 3 }), ...LABEL(), ...DYE(),
      st(['rims', 'protos', 'easyindex'], 'RI matching (the paper\'s medium is in its supplement)', 24, 72, ['RT'], { crit: true, rim: true })] },

  { id: 'shield', name: 'SHIELD', family: 'hidrojel', ref: 'Park et al., 2019, Nat Biotechnol 37:73 (doi:10.1038/nbt.4281)', rimName: 'Protos-based medium (n 1.458)',
    reagents: 'P3PE (polyglycerol-3-polyglycidyl ether, GE38) supernatant: SHIELD perfusion solution (with 4% PFA in ice-cold PBS), SHIELD-OFF (in ice-cold PBS), SHIELD-ON (0.1 M sodium carbonate, pH 10, 37 °C); clearing buffer 300 mM SDS, 10 mM sodium borate, 100 mM sodium sulfite, pH 9.0; Protos-based immersion medium (n 1.458)',
    pros: 'The flexible polyepoxide crosslinks proteins at several sites and protects their structure: YFP stayed bright after clearing and after repeated 70 °C destaining rounds, all 53 tested antibodies worked, and mRNA was detected by FISH-HCR. The tissue keeps its shape against heat and chemical stress better than PACT or CLARITY in the authors\' tests.',
    cons: 'Passive clearing is slow (a mouse hemisphere 14 days at 45 °C); a stochastic electrotransport device cut this to under 3 days. Most of the P3PE resin is insoluble, so only its supernatant is used.',
    timeNote: 'Park et al., 2019: perfusion with the SHIELD perfusion solution, organs 48 h in it at 4 °C → SHIELD-OFF 24 h at 4 °C (PFA-fixed tissue: wash in PBS for at least 24 h, then SHIELD-OFF 3 days for a hemisphere) → SHIELD-ON 24 h at 37 °C → clearing buffer, 1 mm blocks 10 days at 37 °C, 3 mm blocks and hemispheres at 45 °C (14 days for a hemisphere) → PBS with 1% Triton X-100 overnight, then PBS → Protos-based medium until transparent. Human 2 mm slabs: 10% P3PE in PBS 2 days at RT, P3PE in carbonate buffer pH 10 for 3 h at 37 °C, clearing at 80 °C.',
    fp: { gfp: ['ideal', 'YFP and GFP fluorescence were kept through clearing and repeated destaining.'], tdt: ['uygun', 'mRuby2 and mOrange were imaged in SHIELD tissue.'] }, ab: ['ideal', 'All 53 antibodies that worked in PFA tissue worked in SHIELD tissue; multiple staining rounds.'],
    suit: SUIT(NT, { mouse_brain: ['ideal', 'Hemispheres: 14 days of passive clearing at 45 °C.'], brain_slice: ['ideal', '1 mm blocks: 10 days at 37 °C.'], kidney: NOTIME, liver: NOTIME, heart: NOTIME, human_block: ['sinirli', 'Human slabs of 1–2 mm were processed; a 1 cm block was not.'], eye: NO_MEL, femur: ['uygunsuz', 'No decalcification step.'] }),
    stages: [FIX(), st('pbs', 'PBS wash (at least 24 h)', 24, 48, ['RT'], { soft: true, noScale: true }),
      st('shieldOff', 'SHIELD-OFF: P3PE in ice-cold PBS (4 °C)', 24, 72, ['4'], { crit: true, noScale: true, typ: 72, tt: { brain_slice: [24, 72, 24] } }),
      st('shieldOn', 'SHIELD-ON: 0.1 M sodium carbonate, pH 10 (24 h, 37 °C)', 20, 28, ['37'], { crit: true, noScale: true, typ: 24 }),
      st('sds@8', 'Passive clearing: 300 mM SDS, 10 mM borate, 100 mM sulfite, pH 9.0', 240, 336, ['37', '50'], { crit: true, noScale: true, typ: 336, tt: { brain_slice: [168, 240, 240] } }),
      st(['ptx', 'pbs'], 'Wash: PBS + 1% Triton X-100 overnight, then PBS (change several times)', 12, 24, ['RT'], { crit: true, reps: 3, noScale: true }), ...LABEL(), ...DYE(),
      st('protos', 'RI matching: Protos-based medium until transparent', 12, 72, ['RT'], { crit: true, rim: true })] },



  /* ===== METHODS ADDED IN DECEMBER 2026 (sources in each entry; times from the papers) ===== */
  /* --- hydrophobic --- */
  { id: 'audisco', name: 'a-uDISCO', family: 'hidrofobik', ref: 'Li et al., 2018, Front Neuroanat 12:67 (doi:10.3389/fnana.2018.00067)', rimName: 'BABB-D4 at pH 9–9.5 (n ≈ 1.56)',
    reagents: 'tert-Butanol series and BABB-D4 (benzyl alcohol, benzyl benzoate, diphenyl ether, vitamin E), both made basic with triethylamine (pH 9–9.5); DCM',
    pros: 'Same transparency and the same strong shrinkage as uDISCO, with the dehydration and RI solutions kept basic (pH 9–9.5). In the a-uDISCO paper about 80% of GFP remained after 3 days in basic BABB-D4, against under 7% with the neutral original (the uDISCO authors reported much better retention in their own hands).', cons: 'Shrinks the sample to about 65% along each axis. Heme-rich organs (heart, liver, kidney, spleen) clear poorly. More triethylamine (pH 10.5–11) lowers transparency.',
    timeNote: '1 mm slices: tert-butanol 30–96% 2 h per step (96% overnight), BABB-D4 1 h. Whole brain: tert-butanol at 35 °C, DCM 45–60 min, BABB-D4 ≥ 5 h; refresh the RI medium every 3–4 days.',
    fp: { gfp: ['ideal', 'The basic pH keeps about 80% of GFP after 3 days in BABB-D4.'], tdt: ['sinirli', 'Red fluorescent proteins were not tested; neutral uDISCO loses them.'] }, ab: ['sinirli', 'Developed for endogenous fluorescence; whole-organ immunolabeling not shown.'],
    suit: SUIT('uygun', { mouse_brain: OK('ideal'), spinal_cord: OK('ideal'), rat_brain: ['uygun', 'Extend the tert-butanol steps.'], organoid: ['uygunsuz', '~65% linear shrinkage collapses organoid architecture.'],
      kidney: ['sinirli', 'No decolorization; heme-rich organs clear poorly (Li et al., 2018).'], liver: ['uygunsuz', 'No decolorization; the liver stays dark.'], heart: ['sinirli', 'No decolorization; heme-rich organs clear poorly.'],
      eye: NO_MEL, adipose: ['sinirli', 'Lipid load is very high.'], human_block: ['uygunsuz', NO_HUMAN_FP] }),
    stages: [FIX(), DECAL(96, 336), ...LABEL(), ...DYE(),
      ...series('tb', [30, 50, 70, 80, 90, 96], 'tert-Butanol, pH 9–9.5', 6, 24, ['37', '30'], { tempFatal: ['4'] }),
      st('tb@100', '100% tert-butanol, pH 9–9.5', 6, 24, ['37', '30'], { crit: true, tempFatal: ['4', 'RT'] }),
      st('dcm', 'DCM (45–60 min)', 0.5, 2, ['RT'], { crit: true }), st('babbd49', 'RI matching with BABB-D4, pH 9–9.5', 5, null, ['RT'], { crit: true, rim: true })] },

  { id: 'tesos', name: 'TESOS', family: 'hidrofobik', ref: 'Yi et al., 2024, Cell Res 34:124 (doi:10.1038/s41422-023-00867-3)', rimName: 'BB-BED (n 1.552), cured into a solid block by UV',
    reagents: '20% EDTA, 25% Quadrol, tert-butanol + 5% Quadrol (30/50/70%), tB-Q (70% tert-butanol + 30% Quadrol), BB-BED (benzyl benzoate, bisphenol-A ethoxylate diacrylate, Quadrol, Irgacure 2959); H₂O₂/urea melanin bleach for whole bodies',
    pros: 'Clears soft and hard tissue and whole adult mice (by recirculating every solution through the vasculature), keeps about 70% of GFP and tdTomato, and turns the sample into a transparent solid that can be stored, handled and cut into 5–10 µm sections after 3D imaging.', cons: 'About a month for a whole body. Dehydration shrinks tissues unevenly. Transparency may fall about a week after curing. UV curing must stay below 50 °C (on ice).',
    timeNote: 'Immersion: soft tissue about 8 days (PFA 24 h; Quadrol 2 d at 37 °C; tB 30/50/70% 1–2 d; tB-Q 1–2 d; BB-BED ≥ 1 d; UV 5–10 min on ice). Hard tissue about 12 days (20% EDTA 4 d at 37 °C first). Whole body by recirculation: bleach A/B, Quadrol 2 d, EDTA 1 week, tB 50% 3 d, 70% 4 d, tB-Q 3 d, BB-BED 1 week (about 1 month).',
    fp: { gfp: ['uygun', 'About 70% of GFP is kept (similar to PEGASOS).'], tdt: ['uygun', 'About 70% of tdTomato is kept.'] }, ab: ['sinirli', 'Some antibodies (laminin, GFAP) worked; deep whole-organ immunolabeling was not the aim.'],
    suit: SUIT('uygun', { whole_body: ['ideal', 'Whole adult mouse by recirculating every solution through the vasculature (about 1 month).'], femur: OK('ideal'), mouse_brain: OK('ideal'), kidney: OK('ideal'), heart: OK('ideal'),
      organoid: ['sinirli', 'Dehydration shrinks a small, fragile sample; heavy processing.'], eye: ['sinirli', 'The urea/H₂O₂ bleach is slow for the thick melanin of the eye.'], adipose: ['sinirli', 'Lipid load is very high.'], human_block: ['sinirli', NO_HUMAN_FP], rat_brain: ['uygun', 'Extend each step.'] }),
    stages: [FIX(),
      st('tesosBleach', 'Melanin bleach: solution A, then B (37 °C)', 6, 10, ['37'], { only: ['whole_body', 'eye'], opt: true, perfWB: true, noScale: true }),
      st('quadrol', 'Decolorization: 25% Quadrol (37 °C)', 48, 96, ['37'], { crit: true, perfWB: true, tt: { whole_body: [48, 96, 48] } }),
      st('edta', 'Decalcification: 20% EDTA, pH 7–7.5 (37 °C)', 96, 168, ['37'], { only: ['femur', 'whole_body'], req: ['femur', 'whole_body'], crit: true, perfWB: true, noScale: true, tt: { whole_body: [168, 240, 168] } }),
      st(['dh2o', 'pbs'], 'Water wash (≥ 30 min)', 0.5, 6, ['RT'], { soft: true, only: ['femur', 'whole_body'], noScale: true }),
      ...LABEL(), ...DYE(),
      st('tbq@30', 'Delipidation: 30% tB + 5% Quadrol', 8, 24, ['RT', '37'], { soft: true, perfWB: true, tt: { whole_body: [24, 72, 24] } }),
      st('tbq@50', 'Delipidation: 50% tB + 5% Quadrol', 8, 36, ['RT', '37'], { soft: true, perfWB: true, tt: { whole_body: [72, 96, 72] } }),
      st('tbq@70', 'Delipidation: 70% tB + 5% Quadrol', 12, 48, ['RT', '37'], { crit: true, perfWB: true, tt: { whole_body: [96, 120, 96] } }),
      st('tbqd', 'Dehydration: tB-Q', 24, 48, ['RT', '37'], { crit: true, perfWB: true, tt: { whole_body: [72, 96, 72] } }),
      st('bbbed', 'Clearing in BB-BED (keep dark)', 24, null, ['RT'], { crit: true, rim: true, perfWB: true, tt: { whole_body: [168, null, 168] } }),
      st('uvcure', 'UV curing on ice (5–10 min; whole body ~30 min)', 0.08, 0.6, ['4'], { opt: true, noScale: true })] },

  { id: 'minitesos', name: 'miniTESOS', family: 'hidrofobik', ref: 'Wang et al., 2024, Am J Transl Res 16:4403 (doi:10.62347/PEIQ4730)', rimName: 'BB-BED (n ≈ 1.55), UV-cured',
    reagents: '0.5 M EDTA (postnatal samples), 25% Quadrol, tert-butanol + 5% Quadrol (30%, 70%), tB-Q, BB-BED',
    pros: 'A shortened TESOS for mouse embryonic and early postnatal mandibles (3D imaging of developing tooth roots): clearing and embedding of embryonic samples in under 5 hours, with more than 70% of tdTomato (Ai14) kept.', cons: 'Only for small samples; larger tissue needs the full TESOS times.',
    timeNote: '4% PFA 3 h RT; postnatal samples 0.5 M EDTA at 37 °C (30 min at P0.5 up to 3 d at P14.5); 25% Quadrol 30 min, 30% tB-Q 30 min, 70% tB-Q 30 min, tB-Q 20 min (all 37 °C, shaking); BB-BED 1 h; UV on ice.',
    fp: { gfp: ['uygun', 'Fluorescent proteins kept (> 70% for tdTomato).'], tdt: ['uygun', 'More than 70% of Ai14 tdTomato retained.'] }, ab: ['sinirli', 'Not shown.'],
    suit: SUIT(['sinirli', 'Developed for embryonic and early postnatal mouse mandibles; the simulator runs it on the nearest sample, and larger tissue needs the full TESOS times.'], { embryo: ['sinirli', 'Developed for embryonic mandibles; a whole E13.5 embryo is thicker, so the short steps leave water in its core (use the TESOS times).'], organoid: ['sinirli', 'Dehydration shrinks a fragile organoid.'], femur: ['sinirli', 'Postnatal mandibles were decalcified in 0.5 M EDTA (30 min at P0.5 up to 3 days at P14.5); an adult femur is far more mineralized.'] }),
    stages: [st('pfa4', 'Fixation (4% PFA, 3 h RT)', 2, 24, ['RT', '4'], { crit: true, fix: true, noScale: true }),
      st('edta', 'Decalcification: 0.5 M EDTA (postnatal samples, 37 °C)', 0.5, 72, ['37'], { only: ['femur'], req: ['femur'], crit: true, noScale: true, typ: 72 }),
      st('quadrol', '25% Quadrol (37 °C, shaking)', 0.5, 2, ['37'], { crit: true, noScale: true, typ: 1 }),
      st('tbq@30', '30% tB + 5% Quadrol', 0.5, 2, ['37'], { soft: true, noScale: true, typ: 1 }),
      st('tbq@70', '70% tB + 5% Quadrol', 0.5, 2, ['37'], { crit: true, noScale: true, typ: 1 }),
      st('tbqd', 'tB-Q', 0.33, 2, ['37'], { crit: true, noScale: true, typ: 1 }),
      st('bbbed', 'BB-BED (1 h)', 1, null, ['RT'], { crit: true, rim: true, noScale: true, typ: 1.5 }),
      st('uvcure', 'UV curing on ice', 0.08, 0.5, ['4'], { opt: true, noScale: true })] },

  { id: 'micdal', name: 'miCDaL clearing', family: 'hidrofobik', ref: 'Wang et al., 2024, Adv Sci 11:e2400694 (doi:10.1002/advs.202400694)', rimName: 'DBE (n 1.562)',
    reagents: '5% CHAPS + 12.5% N-methyldiethanolamine; methanol series; H₂O₂/DMSO/methanol; permeabilization buffer (Triton, deoxycholate, glycine, EDTA, DMSO, CD5); CUBIC-L; DCM/methanol 2:1; DCM; DBE',
    pros: 'An iDISCO–CUBIC hybrid built for tumors and lungs in which the microbiota are labeled with fluorescent D-amino acids (miCDaL): tumors become completely transparent in DBE, and centimeter-thick human breast tumors are imaged 5.5 mm deep. Lectin, PI, DAPI, FISH and CD4/CD8a staining work.', cons: 'Long (about 2 weeks) and solvent-heavy; fluorescent proteins are not addressed.',
    timeNote: 'CHAPS/NMDEA 24 h RT → methanol 20–100% (2 h each) → H₂O₂/DMSO/methanol 24 h at 4 °C → rehydration → permeabilization overnight → optional immunostaining → 50% CUBIC-L 6 h, CUBIC-L (refreshed) → PBS → 2% agarose → methanol 20–100% → DCM/methanol 2:1 until it sinks → DCM 2 × 1 h → DBE.',
    fp: { gfp: ['uygunsuz', 'Methanol and H₂O₂ quench fluorescent proteins.'], tdt: ['uygunsuz', 'Methanol and H₂O₂ quench fluorescent proteins.'] }, ab: ['uygun', 'Immunostaining after permeabilization.'],
    suit: SUIT(['sinirli', 'Developed for tumors and lung; the simulator runs it on the nearest organ.'], { eye: NO_MEL, femur: ['uygunsuz', 'No decalcification.'], organoid: ['sinirli', 'Heavy solvent processing for a small sample.'], whole_body: WB_NONE }),
    stages: [FIX(), st('micdalD', 'CHAPS / NMDEA (24 h, RT)', 24, 48, ['RT'], { crit: true }),
      ...series('meoh', [20, 40, 60, 80], 'Methanol', 2, 4, ['RT']), st('meoh@100', '100% methanol (2 changes)', 2, 4, ['RT'], { crit: true, reps: 2 }),
      st('h2o2_meoh', 'Bleaching: H₂O₂ / DMSO / methanol (4 °C, 24 h)', 24, 36, ['4'], { crit: true, strictMax: 48 }),
      ...series('meoh', [80, 60, 40, 20], 'Rehydration: methanol', 1, 2, ['RT']),
      st('micperm', 'Permeabilization (overnight, RT)', 12, 24, ['RT'], { crit: true }),
      ...LABEL().slice(1), ...DYE(),
      st('cubicL@50', '50% CUBIC-L (6 h)', 6, 12, ['37', 'RT'], { soft: true }),
      st('cubicL@100', 'CUBIC-L (refresh at 12 h and 24 h)', 24, 72, ['37', 'RT'], { crit: true }),
      st('pbs', 'PBS 2 × 2 h', 4, 12, ['RT'], { soft: true }),
      ...series('meoh', [20, 40, 60, 80], 'Dehydration: methanol', 2, 4, ['RT']), st('meoh@100', 'Dehydration: 100% methanol (2 changes)', 2, 4, ['RT'], { crit: true, reps: 2 }),
      st('dcm_meoh', 'DCM / methanol 2:1 (until it sinks)', 2, 12, ['RT'], { crit: true }), st('dcm', 'DCM 2 × 1 h', 1, 2, ['RT'], { crit: true, reps: 2 }),
      st('dbe', 'RI matching with DBE (refresh every 12 h)', 12, null, ['RT'], { crit: true, rim: true })] },

  { id: 'discoms', name: 'DISCO-MS', family: 'hidrofobik', ref: 'Bhatia et al., 2022, Cell 185:5040 (doi:10.1016/j.cell.2022.11.021)', reagents: '3DISCO (THF, DCM, BABB), uDISCO (tert-butanol, DCM, BABB-D15), vDISCO (nanobooster) or SHANEL for human tissue; then SDS–SDC lysis for mass spectrometry',
    pros: 'Combines whole-organ clearing and light-sheet imaging with spatial proteomics: regions found in the 3D image are cut out and analyzed by mass spectrometry. The proteome survives clearing (about 5,500 proteins, r = 0.89–0.99 against fresh tissue; about 8,000 with vDISCO; archived human tissue > 5,000).', cons: 'Cleared tissue is brittle: it is rehydrated and re-embedded for cryosectioning or laser capture.',
    notSim: 'The clearing itself is 3DISCO, uDISCO, vDISCO or SHANEL, which the simulator already models; the proteomics readout (mass spectrometry) is outside the model.',
    published: [['Perfusion: heparin-PBS, 4% PFA; post-fix 1 day at 4 °C', '1 d', '4 °C'], ['3DISCO: THF 50/70/90/100% 2 h each, 100% overnight; DCM 45 min; BABB', '~2 d', 'RT'], ['uDISCO: tert-butanol 50/70/90/100% 12 h each at 32 °C; DCM 45 min; BABB-D15 ≥ 6 h', '~3 d', '32 °C / RT'], ['vDISCO: permeabilization 2 d, Atto 647N nanobooster 12–14 d at 37 °C, then 3DISCO', '~3 weeks', '37 °C'], ['Region chosen in the light-sheet image → rehydration → micro-dissection or laser capture → SDS–SDC lysis → LC-MS/MS', '', '']],
    suit: SUIT('uygun'), stages: null },

  { id: 'mash', name: 'MASH', family: 'hidrofobik', ref: 'Hildebrand et al., 2019, Sci Rep 9:10880 (doi:10.1038/s41598-019-47336-9)', rimName: 'WGO/CA or TDE/CA (n 1.56)',
    catNote: 'Grouped with hydrophobic (solvent) methods: MASH dehydrates in methanol, delipidates in DCM and ends in an organic RI medium.',
    reagents: 'Methanol series, 5% H₂O₂ in methanol, 50% potassium disulfite, small dyes (acridine orange, neutral red, methylene blue, methyl green; 0.001%, pH 4 or 7.4), DCM/methanol, DCM, MASH RIMS (methyl salicylate or TDE with trans-cinnamaldehyde)',
    pros: 'Cheap small-molecule cytoarchitecture labels for large human cortex slabs: 5 mm samples labeled and cleared in about 10 days and imaged up to 4.5 mm deep; validated against cresyl violet. The RI media are less corrosive than DBE/BABB.', cons: 'Methanol and DCM steps; designed for human tissue (no fluorescent proteins). Dyes need 1 day per mm at 4 °C.',
    timeNote: 'Methanol 20–100% 1 h each → 5% H₂O₂/methanol overnight at 4 °C → rehydration → 50% K₂S₂O₅ 1 h → water 1 h → dye 1 day/mm (2–5 d) at 4 °C → PBS 2 × 1 h → methanol 20–100% → 66% DCM/33% methanol 3 h (2 mm) or overnight (5 mm) → DCM 2 × 15 min–1 h → MASH RIMS overnight.',
    fp: { gfp: ['uygunsuz', 'Methanol, H₂O₂ and the solvents quench fluorescent proteins.'], tdt: ['uygunsuz', 'Methanol, H₂O₂ and the solvents quench fluorescent proteins.'] }, ab: ['sinirli', 'Built for small-molecule dyes; antibodies were not the aim.'],
    nuc: ['ideal', 'Acridine orange, neutral red, methylene blue and methyl green.'],
    suit: SUIT(['sinirli', 'Developed for human cortex slabs.'], { human_block: ['ideal', 'Formalin-fixed adult human cortex up to 5 mm thick.'], brain_slice: ['uygun', 'Thinner than the 2–5 mm slabs of the paper.'], femur: ['uygunsuz', 'No decalcification.'], eye: NO_MEL }),
    stages: [FIX(),
      ...series('meoh', [20, 40, 60, 80], 'Methanol', 1, 2, ['RT']), st('meoh@100', '100% methanol (2 changes, the second at 4 °C)', 1, 3, ['RT', '4'], { crit: true, reps: 2 }),
      st('h2o2_meoh', 'Bleaching: 5% H₂O₂ in methanol (overnight, 4 °C)', 8, 24, ['4'], { crit: true, strictMax: 48 }),
      ...series('meoh', [80, 60, 40, 20], 'Rehydration: methanol', 1, 2, ['RT']),
      st(['ptx', 'pbs'], 'PBS / 0.2% Triton (2 changes)', 1, 4, ['RT'], { soft: true, reps: 2 }),
      st('k2s2o5', '50% potassium disulfite (1 h)', 1, 2, ['RT'], { crit: true, noScale: true }),
      st('dh2o', 'Distilled water (1 h)', 1, 2, ['RT'], { soft: true, noScale: true }),
      st('nucdye', 'MASH dye 0.001% (1 day per mm, 4 °C)', 48, 120, ['4'], { crit: true, dyeRef: 'nr' }),
      st('pbs', 'PBS 2 × 1 h', 2, 4, ['RT'], { soft: true }),
      ...series('meoh', [20, 40, 60, 80], 'Dehydration: methanol', 1, 2, ['RT']), st('meoh@100', 'Dehydration: 100% methanol (2 changes)', 1, 3, ['RT'], { crit: true, reps: 2 }),
      st('dcm_meoh', '66% DCM / 33% methanol (3 h to overnight)', 3, 16, ['RT'], { crit: true }), st('dcm', 'DCM 2 × 15 min–1 h', 0.25, 1, ['RT'], { crit: true, reps: 2 }),
      st(['wgoca', 'tdeca'], 'MASH RIMS (overnight)', 8, null, ['RT'], { crit: true, rim: true })] },

  { id: 'priamos', name: 'PRIAMOS', family: 'hidrofobik', ref: 'Leischner et al., 2025, J Microsc 300:302 (doi:10.1111/jmi.70022)', rimName: 'Dithioglycerol + tributylamine (n 1.563) or monothioglycerol (n 1.52)',
    catNote: 'Grouped with hydrophobic (solvent) methods: the brain protocol dehydrates in THF and embeds in an organic thiol medium.',
    reagents: 'THF series (50% in PBS; 80%, 90% in 0.5× PBS; 100% THF + 1% triethylamine), dithioglycerol + tributylamine; monothioglycerol for aqueous CLARITY samples',
    pros: 'Mixing mono- and dithioglycerol sets any RI between 1.52 and 1.57, and an amine brings the pH to about 7, so YFP stays bright at a BABB-like RI (1.563). Monothioglycerol (n 1.52) mixes with water, so CLARITY samples can go straight into it.', cons: 'Thiols are toxic and smell strongly (fume hood). A new method with few users so far.',
    timeNote: 'THF 50 → 80 → 90 → 100% (+ 1% triethylamine), 1 h per mm of sample per step (whole brain about 1 day), last step overnight; then dithioglycerol/tributylamine 1 h per mm.',
    fp: { gfp: ['uygun', 'YFP kept when the pH is set with tributylamine; without it the acidic thiol quenches YFP.'], tdt: ['sinirli', 'Not tested.'] }, ab: ['sinirli', 'Shown only on a CLARITY-stained kidney.'],
    suit: SUIT(['sinirli', 'Shown on a whole mouse brain (Thy1-YFP) and a CLARITY kidney.'], { mouse_brain: OK('uygun'), brain_slice: OK('uygun'), femur: ['uygunsuz', 'No decalcification.'], liver: ['uygunsuz', 'No decolorization.'], eye: NO_MEL, human_block: ['uygunsuz', NO_HUMAN_FP] }),
    stages: [FIX(), ...LABEL(), ...DYE(),
      st(['thf9@50', 'thf@50'], 'THF 50% (in PBS)', 3, 12, ['RT'], { soft: true }),
      st(['thf9@80', 'thf@80'], 'THF 80% (in 0.5× PBS)', 3, 12, ['RT'], { soft: true }),
      st(['thf9@90'], 'THF 90% (in 0.5× PBS)', 3, 12, ['RT'], { soft: true }),
      st(['thf9@100', 'thf@100'], '100% THF + 1% triethylamine (overnight)', 8, 24, ['RT'], { crit: true }),
      st(['dtg', 'mtg'], 'Embedding: dithioglycerol + tributylamine (1 h per mm)', 3, null, ['RT'], { crit: true, rim: true })] },

  { id: 'ebde', name: 'EBDE clearing', family: 'hidrofobik', ref: 'Wu et al., 2026, Theranostics 16:8987 (doi:10.7150/thno.138951)', rimName: 'Ethyl cinnamate (n 1.558)',
    catNote: 'Grouped with hydrophobic (solvent) methods: the tracers are aqueous, but the clearing is ethanol dehydration and ECi.',
    reagents: 'Evans blue (2 mg/mL) and FITC-dextran (5 mg/mL), 50 µL each injected i.v. before perfusion; ethanol series 50–100%; ethyl cinnamate',
    pros: 'Labels the whole renal arterial tree (Evans blue, far red) and every glomerulus (FITC-dextran) in one kidney; with light-sheet imaging it measures artery diameter, branching and glomerular size, and agrees with H&E. Used in obstruction (UUO) and diabetic nephropathy models.', cons: 'The tracers must be injected into the living animal before perfusion (10 min circulation). Ethanol and ECi weaken fluorescent proteins.',
    timeNote: 'Tracers i.v., 10 min circulation, perfusion, 4% PFA overnight (24 h) → PBS 3 × 1 h → ethanol 50/70/80/90/100/100% (whole kidney 2 h per step, slices 30 min) → ECi until transparent (RT).',
    fp: { gfp: ['sinirli', 'Ethanol and ECi weaken fluorescent proteins.'], tdt: ['sinirli', 'Ethanol and ECi weaken fluorescent proteins.'] }, ab: ['sinirli', 'Built around injected tracers.'], nuc: ['ideal', 'Vascular tracers (Evans blue, FITC-dextran).'],
    suit: SUIT(['sinirli', 'Validated on the kidney only.'], { kidney: OK('ideal'), eye: NO_MEL, femur: ['uygunsuz', 'No decalcification.'], organoid: ['uygunsuz', 'No vasculature for the injected tracers.'], human_block: ['uygunsuz', 'The tracers must be injected into a living animal.'], embryo: ['uygunsuz', 'The tracers must be injected into a living animal.'] }),
    stages: [FIX(), st('pbs', 'PBS 3 × 1 h', 3, 6, ['RT'], { soft: true, noScale: true }),
      st('nucdye', 'Vascular tracers (Evans blue + FITC-dextran; stands for the i.v. injection before perfusion)', 0.15, 1, ['RT', '37'], { crit: true, dyeRef: 'evans', noScale: true, perfDye: true }),
      ...series('etoh', [50, 70, 80, 90], 'Ethanol', 2, 4, ['RT']), st('etoh@100', '100% ethanol (2 changes)', 2, 4, ['RT'], { crit: true, reps: 2 }),
      st('eci', 'RI matching with ECi', 3, null, ['RT'], { crit: true, rim: true })] },

  { id: 'flash', name: 'FLASH', family: 'hidrofobik', ref: 'Messal et al., 2021, Nat Protoc 16:239 (doi:10.1038/s41596-020-00414-z)', rimName: 'Methyl salicylate (n 1.536) or BABB',
    catNote: 'Grouped with hydrophobic (solvent) methods: FLASH uses no hydrogel; aqueous antigen retrieval is followed by methanol and an organic RI medium.',
    reagents: 'Reagent 1: 4% SDS in 200 mM borate (adult organs) or Reagent 2: urea + Zwittergent 3-10 in borate (embryos), PBT (0.2% Triton), blocking buffer (FBS, BSA, DMSO, azide), methanol series, methyl salicylate (or BABB)',
    pros: 'Non-degradative epitope recovery and membrane solubilization at 54 °C reveal many membrane, cytoplasmic and nuclear antigens (including epithelial markers that defeat other methods) in whole mouse organs, embryos, human biopsies, organoids and Drosophila in under a week; samples can afterwards be paraffin-embedded for histology.', cons: 'Methanol and methyl salicylate quench fluorescent proteins. Reagent 1 for more than 16 h damages tissue. Keep cleared samples at room temperature (cold makes them cloudy).',
    timeNote: 'Fix (4% PFA or 10% NBF) → FLASH reagent 1 h at RT, then overnight at 54 °C → PBT 3 × 1 h → block ≥ 1 h → primary ≥ 2 nights RT → PBS 3 × 20 min → secondary ≥ 2 nights RT → PBS → methanol 30/50/75/100/100% (≥ 30 min each) → methyl salicylate 25/50/75/100/100% in methanol (30 min each) until the sample sinks.',
    fp: { gfp: ['uygunsuz', 'Methanol and methyl salicylate quench fluorescent proteins.'], tdt: ['uygunsuz', 'Methanol and methyl salicylate quench fluorescent proteins.'] }, ab: ['ideal', 'Built for antigen retrieval and whole-organ immunostaining.'],
    suit: SUIT('uygun', { embryo: OK('ideal'), organoid: OK('ideal'), mouse_brain: ['sinirli', 'Brain was not among the main examples; lipid-dense tissue clears less.'], cerebellum: ['sinirli', 'Not shown.'], rat_brain: ['sinirli', 'Not shown.'], spinal_cord: ['sinirli', 'Not shown.'], human_block: ['sinirli', 'Human biopsies are small; a 1 cm block is far larger.'], liver: ['sinirli', 'Shown on liver, but without a decolorization step the heme limits transparency.'], heart: ['sinirli', 'No decolorization step.'], femur: ['uygunsuz', 'No decalcification.'], eye: NO_MEL, adipose: ['sinirli', 'Lipid load is very high.'] }),
    stages: [FIX(), st(['sds@4', 'flash2'], 'FLASH antigen retrieval (1 h RT, then overnight at 54 °C)', 8, 16, ['50'], { crit: true, noScale: true, strictMax: 24, strictAbs: true, strictWhy: 'Reagent 1 for more than 16 h damages tissue' }),
      st(['ptx', 'pbst'], 'PBT 3 × 1 h', 1, 2, ['RT'], { crit: true, reps: 3, noScale: true }),
      st('flashblock', 'Blocking (≥ 1 h, RT)', 1, 4, ['RT'], { label: true, soft: true, noScale: true }),
      st('primary', 'Primary antibody (≥ 2 nights, RT)', 36, 96, ['RT'], { label: true, crit: true, dil: ['flashblock'], noScale: true, typ: 48 }),
      st(['pbs', 'ptx'], 'PBS 3 × 20 min', 1, 2, ['RT'], { label: true, soft: true, noScale: true }),
      st('secondary', 'Secondary antibody (≥ 2 nights, RT, dark)', 36, 96, ['RT'], { label: true, crit: true, dil: ['flashblock'], noScale: true, typ: 48 }),
      st('pbs', 'PBS 3 × 20 min', 1, 2, ['RT'], { label: true, soft: true, noScale: true }), ...DYE(),
      ...series('meoh', [25, 50, 75], 'Methanol (≥ 30 min)', 0.5, 2, ['RT'], { noScale: true, typ: 1 }), st('meoh@100', '100% methanol (2 changes)', 0.5, 2, ['RT'], { crit: true, reps: 2, noScale: true, typ: 1 }),
      ...series('msal', [25, 50, 75], 'Methyl salicylate in methanol (30 min)', 0.5, 2, ['RT'], { noScale: true, typ: 1 }),
      st(['msal@100', 'babb'], '100% methyl salicylate (2 changes, until it sinks)', 0.5, 4, ['RT'], { crit: true, rim: true, reps: 2, noScale: true, typ: 1.5 })] },

  /* --- hydrophilic --- */
  { id: 'flyclear', name: 'FlyClear', family: 'hidrofilik', ref: 'Pende et al., 2018, Nat Commun 9:4731 (doi:10.1038/s41467-018-07192-z)', rimName: 'Solution-2: meglumine diatrizoate (n 1.45)',
    catNote: 'Grouped with hydrophilic (aqueous) methods: every solution is water-based.',
    reagents: 'Solution-1: THEED + Triton X-100 + urea; Solution-2: 50% (w/w) meglumine diatrizoate in PBS, pH 8.5 (n 1.45; the same as DEEP-Clear Solution-2)',
    pros: 'Clears whole Drosophila larvae, pupae and adults, removes the screening pigments of the compound eye, causes no volume change and keeps GFP and mCherry (GFP unchanged after 30 days in Solution-2).', cons: 'Made for insects up to about 1 mm; mammalian tissue is not validated. Weak GFP can fade in Solution-1. Antibodies were not tested.',
    timeNote: 'Adults/pupae: PFA 90 min at 4 °C; PBS 3 × 20 min; Solution-1 at 37 °C for 3–5 days; PBS 1 day; Solution-2 24 h at 25 °C. Larvae: 0.03% proteinase 1 h at 37 °C first.',
    fp: { gfp: ['uygun', 'GFP and mCherry kept; weak signals can fade in Solution-1.'], tdt: ['uygun', 'mCherry kept.'] }, ab: ['sinirli', 'Not tested.'],
    suit: SUIT(['sinirli', 'Developed for Drosophila (larvae, pupae, adults); the simulator runs it on the nearest mouse sample.'], { femur: ['uygunsuz', 'No decalcification.'] }),
    stages: [st('pfa4', 'Fixation (4% PFA, pH 8.5)', 1.5, 24, ['4', 'RT'], { crit: true, fix: true }),
      st('pbs', 'PBS 3 × 20 min', 1, 6, ['RT'], { soft: true }),
      st('fly1', 'Solution-1 (37 °C, shaking)', 72, 120, ['37'], { crit: true }),
      st('pbs', 'PBS wash (1 day)', 12, 24, ['RT'], { soft: true }),
      ...LABEL(), ...DYE(),
      st('deep2', 'Solution-2 (24 h at 25 °C)', 24, 48, ['RT'], { crit: true, rim: true })] },

  { id: 'xfact', name: 'X-FaCT', family: 'hidrofilik', ref: 'Affaticati et al., 2018, Methods Mol Biol 1865:233 (doi:10.1007/978-1-4939-8784-9_16)', rimName: 'fbHRI: fructose : DMSO 4:1 (n 1.457)',
    catNote: 'Grouped with hydrophilic (aqueous) methods: fructose and DMSO in buffer, no organic solvent.',
    reagents: 'Formamide/SSC/H₂O₂ bleach (optional, with light), blocking buffer (2% goat serum, 10% DMSO, 0.1% Triton, 0.05% NaN₃ in PBST), fbHRI (90% fructose and 85% DMSO 4:1 in 0.2× PBS)',
    pros: 'About a week from fixation to imaging, including immunostaining and lipophilic dyes (DiI/DiD); low toxicity; keeps tissue shape.', cons: 'Developed for Xenopus tadpole brains and heads under 0.5 mm; no delipidation, so thick or lipid-rich samples stay opaque.',
    timeNote: 'PFA overnight at 4 °C or 3 h RT; optional bleach 45 min–2 h under light; block 2–4 h; primary 2–3 d; secondary 2 d; rinse 1 d; 50% fbHRI ≥ 6 h; 100% fbHRI ≥ 12 h; mount in 1% agarose made with fbHRI.',
    fp: { gfp: ['uygun', 'Fructose/DMSO at this ratio keeps FP signal.'], tdt: ['uygun', 'Not reported to quench red FPs.'] }, ab: ['uygun', 'Immunostaining is part of the protocol.'],
    suit: SUIT(['uygunsuz', 'No delipidation: made for Xenopus samples under 0.5 mm.'], { thin_slice: ['sinirli', 'Developed for Xenopus tadpole tissue under 0.5 mm; the nearest simulator sample is a 300 µm slice.'], organoid: ['sinirli', 'Small and lipid-poor, like the Xenopus samples it was made for, but not tested.'], embryo: ['sinirli', 'Larger than the < 0.5 mm samples of the protocol.'] }),
    stages: [FIX(),
      st('xbleach', 'Depigmentation under light (optional)', 0.75, 2, ['RT'], { opt: true, noScale: true, needLight: true }),
      st(['ptx', 'pbst', 'pbs'], 'PBST rinse (≥ 4 h)', 4, 12, ['RT'], { soft: true, noScale: true }),
      ...LABEL({ pmin: 48, pmax: 72, ptyp: 60 }), ...DYE(),
      st('fbhri@50', '50% fbHRI (≥ 6 h)', 6, 24, ['RT'], { soft: true, noScale: true }),
      st('fbhri@100', '100% fbHRI (≥ 12 h)', 12, 48, ['RT'], { crit: true, rim: true, noScale: true })] },

  { id: 'fluid', name: 'FLUID', family: 'hidrofilik', ref: 'Wang et al., 2024, Biomed Opt Express 15:5609 (doi:10.1364/BOE.533072)', rimName: 'FLUID (single solution)',
    catNote: 'Grouped with hydrophilic (aqueous) methods: one water-miscible DMSO–urea–sorbitol–iohexol solution.',
    reagents: '30% urea, 15% D-sorbitol, 20% iohexol in 50% DMSO',
    pros: 'One solution at room temperature: 300 µm slices in 5 min, 1 mm in 6 h, with minimal expansion. Membranes and lipids stay, so DiI, DiO, DiD and YFP are kept for a long time; nuclear dyes and many antibodies (CD31, collagen IV, α-SMA, GFAP, Iba1, NeuN, TH, MBP) work; reversible in PBS.', cons: 'For slices up to about 1 mm; no delipidation, so whole organs are not cleared.',
    fp: { gfp: ['ideal', 'YFP preserved long-term.'], tdt: ['uygun', 'Fluorescent proteins preserved.'] }, ab: ['uygun', 'Staining is done on slices before clearing.'],
    suit: SUIT(['uygunsuz', 'For slices up to about 1 mm; no delipidation for whole organs.'], { thin_slice: OK('ideal'), brain_slice: OK('ideal'), organoid: ['uygun', 'Small, lipid-poor sample; not tested in the paper.'], human_block: ['sinirli', 'Human brain slices of 300 µm were cleared; a 1 cm block is far too thick.'] }),
    stages: [FIX(), st('pbs', 'PBS wash (6 h)', 2, 6, ['RT'], { soft: true, noScale: true }), ...LABEL(), ...DYE(),
      st('fluid', 'Clearing in FLUID (300 µm 5 min; 1 mm 6 h)', 6, 12, ['RT'], { crit: true, rim: true, noScale: true, tt: { thin_slice: [0.08, 2, 0.25] } })] },

  { id: 'cleart', name: 'ClearT', family: 'hidrofilik', ref: 'Kuwajima et al., 2013, Development 140:1364 (doi:10.1242/dev.091844)', rimName: '95% formamide (n 1.44)',
    reagents: 'Formamide (99.6%, taken as 100%) diluted in PBS, pH 7.4: 20, 40, 80, 95% (v/v)',
    pros: 'Detergent- and solvent-free and fast: an E14.5 embryo reaches full transparency in 1 day (ScaleA2 needs 14 days). DiI and CTB tracing are kept (ScaleA2 and BABB degrade them) and sections keep their size at transparency (1.04×). Reversible: in PBS the sample turns opaque within 30 min, can be stored for at least a month and cleared again.',
    cons: 'Weakens GFP and is incompatible with immunolabeling (use ClearT2). Long incubation enlarges sections (about 1.3× after a day); not for storage in formamide. Formamide is a reproductive toxicant (fume hood).',
    timeNote: 'Table 1 of the paper, room temperature: whole embryos or heads 20% 30 min, 40% 30 min, 80% 2 h, 95% 30 min, then 95% for 5–16 h (E11 to E15); dissected brains (E16–P11) the same with the last step overnight to 2 days; half embryonic brains last step 4 h; sections (20–1000 µm) 5 min per step, the last 15 min.',
    fp: { gfp: ['uygunsuz', 'ClearT reduced GFP in actin-GFP embryos; the authors list it as incompatible with fluorescent proteins (use ClearT2).'], tdt: ['uygunsuz', 'Listed as incompatible with genetically encoded fluorescent proteins.'] },
    ab: ['uygunsuz', 'Incompatible with immunohistochemistry; ClearT2 keeps antibody labels.'], nuc: ['ideal', 'DiI and CTB tracing are kept.'],
    suit: SUIT(['uygunsuz', 'Shown on embryos, postnatal brains up to P11 and sections up to 1 mm; whole adult organs were not cleared in the paper.'], { embryo: OK('ideal'), brain_slice: ['uygun', 'Sections up to 1 mm: 5 min per step, 15 min in the last.'], thin_slice: OK('ideal'), organoid: ['sinirli', 'Not tested on organoids.'] }),
    stages: [FIX(), ...DYE(),
      st('formamide@20', '20% formamide (30 min)', 0.5, 1, ['RT'], { soft: true, noScale: true, tt: { brain_slice: [0.08, 0.25, 0.08] } }),
      st('formamide@40', '40% formamide (30 min)', 0.5, 1, ['RT'], { soft: true, noScale: true, tt: { brain_slice: [0.08, 0.25, 0.08] } }),
      st('formamide@80', '80% formamide (2 h)', 2, 3, ['RT'], { soft: true, noScale: true, tt: { brain_slice: [0.08, 0.25, 0.08] } }),
      st('formamide@95', '95% formamide (30 min)', 0.5, 1, ['RT'], { soft: true, noScale: true, tt: { brain_slice: [0.08, 0.25, 0.08] } }),
      st('formamide@95', '95% formamide, final (until transparent)', 5, 48, ['RT'], { crit: true, rim: true, noScale: true, typ: 10, tt: { brain_slice: [0.25, 1, 0.25], mouse_brain: [12, 48, 24], cerebellum: [12, 48, 24] } })] },

  { id: 'scales', name: 'ScaleS', family: 'hidrofilik', ref: 'Hama et al., 2015, Nat Neurosci 18:1518 (doi:10.1038/nn.4107); SCALEVIEW-S kit protocol (FUJIFILM Wako product page)', rimName: 'ScaleS4 (n 1.437)',
    reagents: 'ScaleS0 (sorbitol, glycerol, cyclodextrins, N-acetyl-L-hydroxyproline, DMSO), ScaleS1–S3 (sorbitol–urea series), deScale wash, ScaleS4 (sorbitol, glycerol, urea, Triton, DMSO)',
    pros: 'Sorbitol balances the urea: an adult mouse hemisphere becomes transparent in several days at about its original volume (102%) after a transient shrinkage and swelling, and stays firm enough to trim and slice; samples keep in ScaleS4 for more than a year. Synaptic EM ultrastructure and fluorescent proteins are preserved (Triton X-100 at most 0.2%), and deScaling makes it reversible.', cons: 'Clears less than CUBIC (hemisphere transmittance "strong", 50–60%, against "very strong" for CUBIC in the paper). The step times for hemispheres are in the paper\'s Supplementary Figure 1, which was not available when this card was written, so the times here follow the kit protocol for slices.',
    timeNote: 'Kit protocol for 1–2 mm slices: post-fix in 4% PFA 3 days at 4 °C; PBS rinses; S0, S1, S2, S3 30 min each at 37 °C; deScale 2 × 3 h at 4 °C; S4 12–24 h at 37 °C; SCALEVIEW-SMt 1 h at 37 °C, imaging in SMt. Measured RI of ScaleS4: 1.44 at 27 °C (Hama et al., 2015).',
    fp: { gfp: ['ideal', 'Fluorescent proteins were preserved (YFP, GFP).'], tdt: ['uygun', 'Not reported separately for red FPs.'] }, ab: ['sinirli', 'Use AbScale for antibodies.'],
    suit: SUIT(NT, { mouse_brain: ['sinirli', 'Adult hemispheres clear in several days, less completely than with CUBIC; their step times were not available.'], human_block: ['sinirli', 'Human postmortem cubes of 3–5 mm were processed (AbScale); a 1 cm block is larger.'], brain_slice: ['ideal', 'Kit protocol for 1–2 mm slices.'], thin_slice: OK('ideal'), organoid: ['uygun', 'The manufacturer also gives a simplified ScaleS4-only protocol for spheroids and organoids a few hundred µm thick.'], femur: ['uygunsuz', 'No decalcification.'], liver: ['uygunsuz', 'No decolorization.'], eye: NO_MEL }),
    stages: [FIX(), st('scaleS0', 'ScaleS0 (30 min, 37 °C)', 3.3, 12, ['37'], { crit: true, tt: { brain_slice: [0.5, 1, 0.5] } }),
      st('scaleS@1', 'ScaleS1 (30 min, 37 °C)', 3.3, 12, ['37'], { soft: true, tt: { brain_slice: [0.5, 1, 0.5] } }), st('scaleS@2', 'ScaleS2 (30 min, 37 °C)', 3.3, 12, ['37'], { soft: true, tt: { brain_slice: [0.5, 1, 0.5] } }), st('scaleS@3', 'ScaleS3 (30 min, 37 °C)', 3.3, 12, ['37'], { crit: true, tt: { brain_slice: [0.5, 1, 0.5] } }),
      st('descale', 'deScale wash (2 × 3 h, 4 °C)', 3, 6, ['4'], { soft: true, reps: 2, noScale: true }), ...DYE(),
      st('scaleS4', 'ScaleS4 (37 °C)', 12, 24, ['37'], { crit: true, rim: true, noScale: true })] },

  { id: 'abscale', name: 'AbScale / ChemScale', family: 'hidrofilik', ref: 'Hama et al., 2015, Nat Neurosci 18:1518 (doi:10.1038/nn.4107); SCALEVIEW-S kit ChemScale and AbScale protocols (FUJIFILM Wako product page)', rimName: 'ScaleS4 (n 1.437)',
    reagents: 'ScaleS0, ScaleA2, ScaleB4(0) (8 M urea), deScale solution; 1% blocking reagent in PBS; AbScale solution (0.33 M urea + 0.1% Triton X-100 in PBS) for antibodies, or dyes in ScaleA2 (ChemScale: e.g. 125 nM SYTO 61, 500 nM DAPI, 1 µM PI); 4% PFA refixation; ScaleS4',
    pros: 'AbScale: urea is washed out (deScaling) before staining, so antibodies bind normally; the sample is then post-fixed and cleared. In the paper it labeled hemispheres of aged AD mice, 2 mm slices and 3–5 mm human postmortem cubes, with antibody signals matching pre-cut staining throughout the depth. ChemScale stains with dyes in ScaleA2 (PI 2 µg/mL or amyloid dyes, 6 h at 37 °C) before ScaleS4. Neither changes tissue size.', cons: 'Many steps (4 to 7 days); transparency is below CUBIC. The kit times used here are for 2 mm slices.',
    timeNote: 'Kit protocols for 2 mm slices: 4% PFA 3 days at 4 °C → S0 4 h → A2 4 h → 8 M urea 12 h → A2 4 h (all 37 °C) → deScale 6 h at 4 °C. AbScale: blocking 2 h at RT → primary antibody in AbScale solution at 37 °C for more than 1 day → AbScale rinses 2 h + 1 h at RT → 4% PFA 6 h at 4 °C → deScale 6 h at 4 °C → S4 6–8 h at 37 °C. ChemScale: dye in A2 2 h at RT → A2 2 h + 1 h at RT → deScale 3 h at 4 °C → S4 6–8 h at 37 °C. In the paper ChemScale used PI 2 µg/mL in A2 for 6 h at 37 °C.',
    fp: { gfp: ['ideal', 'YFP was imaged together with PI and antibody labels.'], tdt: ['uygun', 'Not reported separately for red FPs.'] }, ab: ['uygun', 'AbScale: dye-conjugated antibodies in 2 mm slices, hemispheres and human cubes.'], nuc: ['ideal', 'ChemScale: PI, DAPI, SYTO 61 in ScaleA2.'],
    suit: SUIT(NT, { mouse_brain: ['sinirli', 'Hemispheres of aged AD mice were AbScaled; clearing is less complete than with CUBIC.'], human_block: ['sinirli', 'Human postmortem cubes of 3–5 mm were AbScaled; a 1 cm block is larger.'], brain_slice: ['ideal', 'Kit protocols for 2 mm slices.'], thin_slice: OK('ideal'), organoid: ['uygun', 'The manufacturer gives an AbScale variant for neurospheres (refixation 1 h, deScale 3 h, S4 4 h).'], femur: ['uygunsuz', 'No decalcification.'], liver: ['uygunsuz', 'No decolorization.'], eye: NO_MEL }),
    stages: [FIX(), st('scaleS0', 'ScaleS0 (4 h, 37 °C)', 4, 5, ['37'], { crit: true, noScale: true }),
      st('scaleA2', 'ScaleA2 (4 h, 37 °C)', 4, 5, ['37'], { soft: true, noScale: true }),
      st('scaleB4', 'ScaleB4(0), 8 M urea (12 h, 37 °C)', 12, 14, ['37'], { crit: true, noScale: true }),
      st('scaleA2', 'ScaleA2 (4 h, 37 °C)', 4, 5, ['37'], { soft: true, noScale: true }),
      st('descale', 'deScale wash (6 h, 4 °C)', 6, 7, ['4'], { soft: true, noScale: true }),
      st('block', 'Blocking: 1% blocking reagent in PBS (2 h, RT)', 2, 3, ['RT'], { label: true, soft: true, noScale: true }),
      st('primary', 'Primary antibody in AbScale solution (37 °C, more than 1 day)', 24, 72, ['37'], { label: true, crit: true, dil: ['abscale'], noScale: true, typ: 48 }),
      st(['abscale', 'pbs'], 'AbScale rinse (2 h + 1 h, RT)', 3, 4, ['RT'], { label: true, soft: true, noScale: true }),
      st('secondary', 'Secondary antibody in AbScale solution, if the primary is not dye-conjugated (the paper used conjugated primaries)', 24, 72, ['37'], { label: true, crit: true, dil: ['abscale'], noScale: true, typ: 48 }),
      st(['abscale', 'pbs'], 'AbScale rinse (2 h + 1 h, RT)', 3, 4, ['RT'], { label: true, soft: true, noScale: true }),
      st('pfa4', 'Refixation: 4% PFA (6 h, 4 °C)', 6, 7, ['4'], { label: true, soft: true, noScale: true }),
      st('nucdye', 'ChemScale: dye in ScaleA2 (kit 2 h at RT; paper 6 h at 37 °C)', 2, 8, ['RT', '37'], { dye: true, crit: true, dil: ['scaleA2'], noScale: true }),
      st('scaleA2', 'ScaleA2 rinse (2 h + 1 h, RT)', 3, 4, ['RT'], { dye: true, soft: true, noScale: true }),
      st('descale', 'deScale wash (AbScale 6 h, ChemScale 3 h; 4 °C)', 3, 7, ['4'], { soft: true, noScale: true }),
      st('scaleS4', 'ScaleS4 (6–8 h, 37 °C)', 6, 8, ['37'], { crit: true, rim: true, noScale: true })] },

  { id: 'scalesf', name: 'ScaleSF', family: 'hidrofilik', ref: 'Furuta et al., 2022, iScience 25:103601 (doi:10.1016/j.isci.2021.103601)', rimName: 'ScaleS4 with 25% DMSO',
    reagents: 'ScaleS0 (2 h, 37 °C), PBS 2 × 15 min, ScaleS4 with 25% DMSO (8–12 h, 37 °C)',
    pros: 'A 10.5–14.5 h version of ScaleS for 1 mm slices that keeps ultrastructure: slices end at about 102.5% of their size, and even glutaraldehyde-fixed tissue clears, so the same slice can go from light-sheet or confocal imaging to electron microscopy (EGFP-APEX2).', cons: 'For slices about 1 mm thick; white matter clears less well.',
    fp: { gfp: ['ideal', 'EGFP kept.'], tdt: ['ideal', 'FPs kept.'] }, ab: ['sinirli', 'The paper used genetic labels and APEX2; antibody penetration was not addressed.'],
    suit: SUIT(['uygunsuz', 'Developed for 1 mm slices; whole organs do not clear in 12 h.'], { brain_slice: OK('ideal'), thin_slice: OK('ideal'), organoid: ['uygun', 'Similar size; not tested.'] }),
    stages: [FIX(), st('scaleS0', 'ScaleS0 (2 h, 37 °C)', 2, 4, ['37'], { crit: true, noScale: true }),
      st('pbs', 'PBS 2 × 15 min', 0.25, 1, ['RT'], { soft: true, reps: 2, noScale: true }), ...LABEL(), ...DYE(),
      st('scaleS4d', 'ScaleS4 (25% DMSO), 8–12 h at 37 °C', 8, 12, ['37'], { crit: true, rim: true, noScale: true })] },

  { id: 'cubicwb', name: 'CUBIC whole body (CB-perfusion)', family: 'hidrofilik', ref: 'Tainaka et al., 2014, Cell 159:911 (doi:10.1016/j.cell.2014.10.034; full text not available); protocol: Susaki et al., 2015, Nat Protoc 10:1709 (doi:10.1038/nprot.2015.085)', rimName: 'ScaleCUBIC-2 (n ≈ 1.48–1.49)',
    reagents: 'Heparin-PBS, 4% PFA (perfused), ScaleCUBIC-1 (urea, Quadrol, Triton X-100; half strength for the perfusion), ScaleCUBIC-2 (sucrose, urea, triethanolamine)',
    pros: 'Perfusing the amino-alcohol reagent through the heart (CB-perfusion) starts decolorization and delipidation from inside the vessels; the organ or body is then cleared by immersion for 1–14 days (Susaki et al., 2015). Low toxicity; FPs kept.', cons: 'No decalcification: the skeleton stays opaque. Large reagent volumes (150 mL of PFA for the perfusion alone).',
    timeNote: 'Heparin-PBS 20–30 mL → 4% PFA 150 mL → PBS 20 mL → half-strength reagent-1 20–30 mL (about 10 mL/min) → skin and fur off → reagent-1 at 37 °C, daily changes in week 1 and every 2–3 days in week 2 (≥ 2 weeks) → PBS → half-strength, then full reagent-2.',
    fp: { gfp: ['ideal', 'Aqueous amino-alcohol conditions keep FPs.'], tdt: ['ideal', 'Aqueous amino-alcohol conditions keep FPs.'] }, ab: ['sinirli', 'Whole-body antibody labeling is not part of the protocol; nuclear dyes can be added to reagent-1.'],
    suit: SUIT(['uygunsuz', 'Whole-body protocol. For a single organ the same chemistry is CUBIC (classic), which also covers organs taken from a CUBIC-perfused mouse.'], { whole_body: ['sinirli', 'Soft organs become nearly transparent, but without decalcification the skeleton stays opaque.'] }),
    stages: [st('pfa4', 'Post-fixation (optional)', 12, 24, ['4'], { opt: true, fix: true }),
      st('pbs', 'PBS perfusion (washes out the PFA)', 0.03, 0.5, ['RT'], { soft: true, noScale: true, perfWB: true }),
      st('cubic1@50', 'Half-strength reagent-1 by perfusion (20–30 mL)', 0.03, 0.5, ['RT', '4'], { crit: true, noScale: true, perfWB: true, typ: 0.05 }),
      st('cubic1@100', 'Reagent-1 immersion (37 °C, shaking, frequent changes; ≥ 2 weeks)', 168, 504, ['37'], { crit: true, typ: 168 }),
      st('pbs', 'PBS wash', 6, 48, ['RT'], { soft: true }), ...LABEL(), ...DYE(),
      st('cubic2@50', 'Half-strength reagent-2 (degassing)', 6, 24, ['RT', '37'], { soft: true }), st('cubic2@100', 'RI matching with reagent-2', 24, 72, ['37', 'RT'], { crit: true, rim: true })] },

  { id: 'cubiccancer', name: 'CUBIC-cancer', family: 'hidrofilik', ref: 'Kubota et al., 2017, Cell Rep 20:236 (doi:10.1016/j.celrep.2017.06.010); Takahashi et al., 2020, STAR Protoc 1:100191 (doi:10.1016/j.xpro.2020.100191)', rimName: 'CUBIC-R: 45% antipyrine + 30% nicotinamide (n 1.52), imaged in silicone/mineral oil',
    reagents: 'CUBIC-L (10 wt% N-butyldiethanolamine + 10 wt% Triton X-100), CUBIC-R (45 wt% antipyrine + 30 wt% nicotinamide), nuclear dyes (PI or RedDot2); 3D staining buffer (0.25% casein, 0.5% Triton) in the later protocol',
    pros: 'RI-optimized CUBIC for cancer models: CUBIC-L delipidates isolated PFA-fixed organs completely in 2–5 days depending on the organ, and after CUBIC-perfusion it also permeabilizes skin-free adult bodies (7 days). Metastases of FP-labeled tumor cells (mCherry, tdTomato) are counted at single-cell resolution in organs and in the whole body, and cleared organs can still be paraffin-embedded for H&E.',
    cons: 'Bone is not cleared: the authors name a CUBIC-compatible decalcification as the remaining challenge. Melanin is not removed. Green autofluorescence can mask weak GFP; CUBIC-R does not suit Alexa 488/DyLight 488 (STAR Protocols). Not optimized for 3D antibody staining.',
    timeNote: 'Organs: PBS + 4% PFA perfusion → post-fix overnight at 4 °C → PBS > 6 h → 50% CUBIC-L > 6 h → CUBIC-L at 37 °C until colorless (lung 1–3 d, brain 2–4 d, liver 5–7 d, kidney 2–4 d, heart 2–4 d) → PBS > 6 h → (nuclear staining) → 50% CUBIC-R > 6 h → CUBIC-R overnight, 18–26 °C, dark. Whole body (Kubota et al., 2017): CUBIC-perfusion, skin removed, CUBIC-L 7 days, then CUBIC-R.',
    fp: { gfp: ['uygun', 'Kept, but green autofluorescence can mask weakly GFP-labeled cells.'], tdt: ['ideal', 'mCherry and tdTomato tumor cells are the main readout.'] }, ab: ['sinirli', 'Not optimized for 3D staining; dye-conjugated primaries can be used.'],
    suit: SUIT(['sinirli', 'Cancer-model protocol; not tested on this sample.'], { whole_body: ['sinirli', 'Adult bodies were cleared and imaged, but bone stays opaque without decalcification.'], mouse_brain: ['uygun', 'Brain metastasis models.'], kidney: OK('uygun'), heart: OK('uygun'), liver: ['uygun', 'Needs 5–7 days of CUBIC-L.'], eye: NO_MEL, femur: ['sinirli', 'Bone needs decalcification first (e.g. Osteosoft, 5–7 days).'] }),
    stages: [FIX(),
      st(['cubic1@50', 'cubicL@50', 'cubicL@100'], 'CUBIC-perfusion: clearing reagent through the heart (whole body)', 0.05, 0.5, ['RT'], { only: ['whole_body'], req: ['whole_body'], crit: true, perfWB: true, noScale: true, typ: 0.1 }),
      st('pbs', 'PBS wash (> 6 h)', 6, 24, ['RT'], { soft: true }),
      st('cubicL@50', '50% CUBIC-L (> 6 h)', 6, 24, ['37'], { soft: true }),
      st('cubicL@100', 'CUBIC-L until colorless (37 °C)', 48, 168, ['37'], { crit: true, typ: 96, tt: { liver: [120, 168, 144], whole_body: [168, 240, 168] } }),
      st('pbs', 'PBS wash (> 6 h)', 6, 24, ['RT'], { soft: true }),
      ...LABEL({ dil1: ['cubicstain'], dil2: ['cubicstain'] }), ...DYE(),
      st('cubicRN@50', '50% CUBIC-R (> 6 h, dark)', 6, 24, ['RT'], { soft: true }), st('cubicRN@100', 'CUBIC-R overnight (18–26 °C, dark)', 12, 48, ['RT'], { crit: true, rim: true })] },

  { id: 'cubicx', name: 'CUBIC-X', family: 'hidrofilik', ref: 'Murakami et al., 2018, Nat Neurosci 21:625 (doi:10.1038/s41593-018-0109-1); Matsumoto et al., 2019, Nat Protoc 14:3506 (doi:10.1038/s41596-019-0240-9)', rimName: 'CUBIC-X2 (n 1.467)',
    reagents: 'ScaleCUBIC-1 (25 wt% Quadrol, 25 wt% urea, 15 wt% Triton X-100; for FP brains modified ScaleCUBIC-1 with 5 wt% Quadrol, 25 wt% urea, 10 wt% Triton) or CUBIC-L, propidium iodide in 1.5 M NaCl/PBS, CUBIC-X1 (20% w/v imidazole), CUBIC-X2 (5% w/v imidazole + 55% w/v antipyrine)',
    pros: 'Expands a cleared whole mouse brain about 10-fold in volume (about 2.15× per axis) evenly and without cell loss, so a light-sheet microscope resolves every nucleus: the basis of the CUBIC-Atlas of all cells of the mouse brain. Works with YFP when expanded at 4 °C.', cons: 'The expanded brain is large and fragile and must be embedded in agarose; imaging data are huge. Expansion dilutes the signal.',
    timeNote: 'Delipidation at 37 °C for 5–14 days by age (refresh every 4 days; FP brains 8 days in a modified reagent) → PI 3 days at RT → CUBIC-X1 2.5 days (4 °C for FP brains, otherwise RT) → CUBIC-X2 1.5 days at RT, refreshed every 12 h → 2% agarose in CUBIC-X2.',
    fp: { gfp: ['uygun', 'YFP kept with the modified delipidation and expansion at 4 °C.'], tdt: ['sinirli', 'Only YFP reporters were shown.'] }, ab: ['sinirli', 'The atlas uses nuclear staining (PI).'], nuc: ['ideal', 'Whole-brain propidium iodide nuclear staining.'],
    suit: SUIT(['sinirli', 'Developed for the whole mouse brain.'], { mouse_brain: OK('ideal'), cerebellum: OK('uygun'), brain_slice: OK('uygun'), femur: ['uygunsuz', 'No decalcification; bone cannot expand.'], liver: ['uygunsuz', 'Heme-rich, not shown.'], eye: NO_MEL, human_block: ['uygunsuz', 'Not shown for formalin-fixed human tissue.'] }),
    stages: [FIX(), st('pbs', 'PBS wash', 6, 24, ['RT'], { soft: true }),
      st(['cubicL@100', 'cubic1@100'], 'Delipidation: CUBIC-L or ScaleCUBIC-1 (37 °C, refreshed)', 120, 336, ['37'], { crit: true }),
      st('pbs', 'PBS wash', 6, 24, ['RT'], { soft: true }),
      st('nucdye', 'Propidium iodide (3 days, RT)', 72, 96, ['RT'], { dye: true, crit: true, dyeRef: 'pi' }),
      st('cubicX1', 'Expansion: CUBIC-X1 (2.5 days)', 60, 72, ['RT', '4'], { crit: true }),
      st('cubicX2', 'RI matching: CUBIC-X2 (1.5 days, refreshed every 12 h)', 36, 48, ['RT'], { crit: true, rim: true })] },

  { id: 'cubicp', name: 'Advanced CUBIC: CUBIC-L/B/R (protocol II, bone)', family: 'hidrofilik', ref: 'Tainaka et al., 2018, Cell Rep 24:2196 (doi:10.1016/j.celrep.2018.07.056); Matsumoto et al., 2019, Nat Protoc 14:3506 (doi:10.1038/s41596-019-0240-9)', rimName: 'CUBIC-R or CUBIC-RA (n 1.52)',
    reagents: 'Optional CUBIC-P perfusion (5 wt% 1-methylimidazole, 10 wt% N-butyldiethanolamine, 5 wt% Triton X-100), CUBIC-L (10 wt% N-butyldiethanolamine, 10 wt% Triton X-100), CUBIC-B (10 wt% EDTA, 15 wt% imidazole), CUBIC-R (45 wt% antipyrine, 30 wt% nicotinamide) or CUBIC-RA (N-methylnicotinamide, kinder to FPs), pH 8–9 with N-butyldiethanolamine',
    pros: 'Cocktails chosen by screening about 1,600 chemicals for delipidation, decolorization, RI matching and decalcification. CUBIC-B decalcifies at neutral pH (imidazole helps EDTA dissolve the mineral). Protocol II made a whole P7 mouse body and adult legs, heads and spines transparent, with the bone marrow imaged at single-cell resolution and fluorescent proteins kept.',
    cons: 'About 3 weeks. An adult whole body was not shown (P7 body only). In the paper CUBIC-P perfusion is optional and was used before dissecting organs. The aggressive CUBIC-HL variant for human tissue is not simulated.',
    timeNote: 'Protocol II (Tainaka et al., 2018): PFA-fixed sample in CUBIC-L at 37 °C 3–7 days (refresh if longer than 4 days) → PBS overnight → CUBIC-B at 37 °C 5–7 days (refresh at least once) → PBS overnight → CUBIC-L at 37 °C 2–4 days → PBS overnight → (PI in 0.1 M PB + 0.5 M NaCl at 37 °C, 5–7 days) → 1:1 CUBIC-R(A) 1 day at RT → CUBIC-R(A) 1–2 days at RT. CUBIC-P perfusion: PBS 15 mL, 4% PFA 20 mL, PBS 15 mL, then 100 mL CUBIC-P in 10 min. Whole-body times in the simulator are the upper ends of these ranges.',
    fp: { gfp: ['ideal', 'CUBIC-L, -B and -R keep FPs; use CUBIC-RA (N-methylnicotinamide) for FP samples.'], tdt: ['ideal', 'Aqueous conditions keep FPs.'] }, ab: ['sinirli', 'Nuclear dyes in the paper; whole-bone antibody staining is limited.'],
    suit: SUIT(['sinirli', 'For a soft organ the same chemistry is CUBIC protocol I (the CUBIC-L/R+ protocol).'], { femur: ['ideal', 'Adult mouse legs were cleared, bone marrow included.'], whole_body: ['sinirli', 'A whole P7 body was cleared by immersion; an adult whole body was not shown. In the simulator the adult body needs CUBIC-P perfused first so the reagents reach the inner organs.'], organoid: ['uygunsuz', 'Use the CUBIC-L/R+ protocol.'], eye: NO_MEL }),
    stages: [FIX(),
      st('cubicP', 'CUBIC-P perfusion through the heart (100 mL in 10 min, after PBS, PFA, PBS)', 0.1, 0.5, ['RT'], { only: ['whole_body'], req: ['whole_body'], crit: true, perfWB: true, noScale: true, typ: 0.17 }),
      st('cubicL@100', 'Delipidation 1: CUBIC-L (37 °C; refresh if longer than 4 days)', 72, 168, ['37'], { crit: true, noScale: true, typ: 120, tt: { whole_body: [168, 336, 168] } }),
      st('pbs', 'PBS wash (overnight)', 12, 24, ['RT'], { soft: true, noScale: true }),
      st('cubicB', 'Decalcification: CUBIC-B (37 °C, refresh at least once)', 120, 168, ['37'], { only: ['femur', 'whole_body'], req: ['femur', 'whole_body'], crit: true, noScale: true, typ: 144, tt: { whole_body: [168, 336, 168] } }),
      st('pbs', 'PBS wash (overnight)', 12, 24, ['RT'], { soft: true, noScale: true, only: ['femur', 'whole_body'] }),
      st('cubicL@100', 'Delipidation 2: CUBIC-L (37 °C, 2–4 days)', 48, 96, ['37'], { soft: true, noScale: true, only: ['femur', 'whole_body'], tt: { whole_body: [96, 168, 96] } }),
      st('pbs', 'PBS wash (overnight)', 12, 24, ['RT'], { soft: true, noScale: true }), ...LABEL(), ...DYE(),
      st(['cubicR@50', 'cubicRM@50'], '1:1 diluted CUBIC-R(A) (1 day, RT)', 24, 36, ['RT'], { soft: true, noScale: true }), st(['cubicR@100', 'cubicRM@100'], 'RI matching with CUBIC-R(A) (1–2 days, RT)', 24, 48, ['RT'], { crit: true, rim: true, noScale: true })] },

  { id: 'cubichv', name: 'CUBIC-HistoVIsion', family: 'hidrofilik', ref: 'Susaki et al., 2020, Nat Commun 11:1982 (doi:10.1038/s41467-020-15906-5)', rimName: 'CUBIC-R+ (N or M) (n 1.522)',
    reagents: 'ScaleCUBIC-1A or CUBIC-L, nuclear staining buffer (ScaleCUBIC-1A + 0.5 M NaCl), HEPES-TSC antibody buffer (HEPES, 10% Triton, NaCl, casein), 1% formaldehyde post-fix, CUBIC-R+',
    pros: 'A pipeline for 3D histology of whole mouse and marmoset brains and human brain blocks: an optimized nuclear stain and one-step immunostaining in a buffer that keeps antibodies diffusing evenly, with post-fixation before RI matching.', cons: 'Long for large samples (a 1 cm³ human cerebellum block needs about 9 weeks of delipidation). Two-step staining (primary, then secondary) leaves the core unlabeled for abundant antigens; dye-conjugated primaries or primary–Fab complexes are used.',
    timeNote: 'Perfusion PBS/heparin + 4% PFA; post-fix 8–24 h at 4 °C → ScaleCUBIC-1A (whole mouse brain about 10 d at 37 °C) or CUBIC-L 3–4 d → PBS → nuclear dye in staining buffer 3–5 d at 37 °C → antibody in HEPES-TSC 3–5 d at 32 °C, then 4 °C 1–5 d → wash → 1% formaldehyde 5–24 h → 50% CUBIC-R+ 1 d → CUBIC-R+ 2–3 d.',
    fp: { gfp: ['uygun', 'Use CUBIC-R+(M) for FP samples.'], tdt: ['uygun', 'Use CUBIC-R+(M) for FP samples.'] }, ab: ['ideal', 'Designed for whole-brain 3D immunostaining.'], nuc: ['ideal', 'Optimized 3D nuclear staining.'],
    suit: SUIT(['sinirli', 'Shown for brains (mouse, marmoset, human).'], { mouse_brain: OK('ideal'), cerebellum: OK('uygun'), brain_slice: OK('uygun'), rat_brain: ['uygun', 'Extend each step (the method was scaled to marmoset brains).'], human_block: ['uygun', 'Human brain blocks of about 1 cm³; delipidation takes weeks.'], femur: ['uygunsuz', 'No decalcification.'], eye: NO_MEL, liver: ['uygunsuz', 'Not shown; ScaleCUBIC-1A decolorizes weakly.'] }),
    stages: [FIX(), st('pbs', 'PBS wash', 6, 24, ['RT'], { soft: true }),
      st(['cubic1a', 'cubicL@100'], 'Delipidation: ScaleCUBIC-1A (or CUBIC-L), 37 °C', 120, 336, ['37'], { crit: true, typ: 240 }),
      st('pbs', 'PBS wash', 6, 24, ['RT'], { soft: true }),
      st('nucdye', '3D nuclear stain in staining buffer (37 °C)', 72, 120, ['37'], { dye: true, crit: true, dil: ['cubicNuc'] }),
      st(['ptx', 'pbs'], 'Wash', 6, 24, ['RT'], { dye: true, soft: true }),
      st('primary', 'Antibody in HEPES-TSC (32 °C, 3–5 days)', 72, 120, ['30', '37', 'RT'], { label: true, crit: true, dil: ['hepestsc'], minScale: 0.35 }),
      st(['ptx', 'pbs'], 'Wash', 6, 24, ['RT'], { label: true, soft: true, minScale: 0.35 }),
      st('secondary', 'Fab / secondary in HEPES-TSC (or a dye-conjugated primary)', 72, 120, ['30', '37', 'RT'], { label: true, crit: true, dil: ['hepestsc'], minScale: 0.35 }),
      st(['ptx', 'pbs'], 'Wash', 6, 24, ['RT'], { label: true, soft: true, minScale: 0.35 }),
      st('fa1', 'Post-fixation: 1% formaldehyde (5–24 h)', 5, 24, ['RT'], { label: true, soft: true, noScale: true }),
      st(['cubicR@50', 'cubicRM@50'], '50% CUBIC-R+ (1 day)', 24, 48, ['RT'], { soft: true }), st(['cubicR@100', 'cubicRM@100'], 'RI matching with CUBIC-R+ (2–3 days)', 48, 72, ['RT'], { crit: true, rim: true })] },

  { id: 'ce3d', name: 'Ce3D', family: 'hidrofilik', ref: 'Li, Germain & Gerner, 2017, PNAS 114:E7321 (doi:10.1073/pnas.1708981114); Li et al., 2019, Nat Protoc 14:1708 (doi:10.1038/s41596-019-0156-4)', rimName: 'Ce3D clearing solution (n 1.495–1.505)',
    reagents: 'Fixative (PLP, BD Cytofix or 1–4% PFA), wash buffer (PBS, 0.3% Triton, 0.5% 1-thioglycerol), blocking buffer (0.3% Triton, 1% BSA, 1% normal mouse serum), Ce3D solution (N-methylacetamide + Histodenz + Triton + thioglycerol)',
    pros: 'One clearing solution that keeps cell morphology, fluorescent proteins and directly conjugated antibodies, for highly multiplexed 3D imaging and volumetric histocytometry (lymph node, lung, kidney, liver, gut, brain, bone); most tissues clear within 24 h; RNA detection is possible.', cons: 'Staining of large organs takes days; N-methylacetamide is a presumed reproductive toxicant. Clearing at 37 °C discolors.',
    timeNote: 'Fix overnight at 4 °C → wash 3 × 30–60 min → block 8–24 h at 37 °C → antibodies 3–4 days at 34–37 °C (or 5–6 d RT, 7–10 d 4 °C) → wash 8–14 h at 37 °C, then 1–4 days RT → blot → Ce3D at RT, 12–24 h (larger organs longer).',
    fp: { gfp: ['ideal', 'FP fluorescence kept.'], tdt: ['ideal', 'FP fluorescence kept.'] }, ab: ['ideal', 'Built for multiplex immunolabeling (directly conjugated antibodies preferred).'], rna: ['sinirli', 'RNA detection in Ce3D-treated tissue is described in the protocol, but HCR is not simulated for it.'],
    suit: SUIT(['sinirli', 'No delipidation: whole lipid-rich or thick organs stay partly opaque.'], { brain_slice: ['uygun', 'Brain needs BD Cytofix/Cytoperm fixation and the alternative blocking buffer.'], thin_slice: OK('ideal'), organoid: OK('uygun'), femur: ['uygunsuz', 'No decalcification step.'], eye: NO_MEL }),
    stages: [FIX(), st(['ce3dwash', 'pbs', 'ptx'], 'Wash 3 × 30–60 min', 1.5, 3, ['RT'], { soft: true, noScale: true }),
      st('ce3dblock', 'Blocking/permeabilization (37 °C)', 8, 24, ['37'], { label: true, soft: true, minScale: 0.35 }),
      st('primary', 'Antibodies in blocking buffer (34–37 °C, 3–4 days)', 72, 96, ['37', 'RT', '4'], { label: true, crit: true, dil: ['ce3dblock'], minScale: 0.35 }),
      st(['ce3dwash', 'pbs'], 'Wash', 8, 24, ['37', 'RT'], { label: true, soft: true, minScale: 0.35 }),
      st('secondary', 'Secondary or streptavidin (if not directly conjugated)', 72, 96, ['37', 'RT', '4'], { label: true, crit: true, dil: ['ce3dblock'], minScale: 0.35 }),
      st(['ce3dwash', 'pbs'], 'Wash (37 °C 8–14 h, then 1–4 days RT)', 24, 96, ['37', 'RT'], { label: true, soft: true, minScale: 0.35 }), ...DYE(),
      st('ce3d', 'Ce3D clearing at RT (12–24 h)', 12, 48, ['RT'], { crit: true, rim: true })] },

  { id: 'opticlear', name: 'OPTIClear', family: 'hidrofilik', ref: 'Lai et al., 2018, Nat Commun 9:1066 (doi:10.1038/s41467-018-03359-w)', rimName: 'OPTIClear (n 1.47–1.48)',
    reagents: 'Optional SDS delipidation (4% SDS in 0.2 M borate, pH 8.5, 55 °C), PBST (0.1% Triton, 0.01% azide), OPTIClear (N-methylglucamine, 2,2′-thiodiethanol, iohexol)',
    pros: 'Made for fresh and archival human brain, including tissue kept in formalin for decades and paraffin blocks: a 1 mm piece clears in 6 h without delipidation, with minimal ultrastructural change; antibodies, cresyl violet and lipophilic tracers work; reversible.', cons: 'Iohexol weakens fluorescein, Alexa 488, DyLight and rhodamine (use far red). Thick blocks need long SDS delipidation first (days to months).',
    timeNote: 'Optional: 4% SDS–borate at 55 °C (5–7 days for diagnostic blocks; about 3 months for long-fixed tissue) → PBST overnight at 37 °C → primary 1:100 with daily top-ups ≥ 2 days at 37 °C → PBST 3 × over 24 h → secondary, same → PBST → OPTIClear ≥ 6 h.',
    fp: { gfp: ['sinirli', 'Developed for human tissue.'], tdt: ['sinirli', 'Developed for human tissue.'] }, ab: ['uygun', 'Many antibodies on human brain; Iba1 may be masked after SDS.'],
    suit: SUIT(['sinirli', 'Developed for human brain tissue.'], { human_block: ['sinirli', 'A 1 cm block needs weeks to months of SDS delipidation before OPTIClear.'], brain_slice: OK('ideal'), thin_slice: OK('ideal'), femur: ['uygunsuz', 'No decalcification.'], eye: NO_MEL, liver: ['uygunsuz', 'No decolorization.'] }),
    stages: [FIX(), st('sds@4', 'Optional delipidation: 4% SDS in borate (55 °C)', 120, 2160, ['50'], { opt: true }),
      st(['pbst', 'ptx'], 'PBST wash (37 °C, overnight)', 12, 24, ['37'], { soft: true, noScale: true }), ...LABEL({ perm: 'pbst', block: 'pbst' }), ...DYE(),
      st('opticlear', 'RI homogenization in OPTIClear (≥ 6 h)', 6, 48, ['RT', '37'], { crit: true, rim: true, noScale: true, typ: 12 })] },

  { id: 'ubasm', name: 'UbasM', family: 'hidrofilik', ref: 'Chen et al., 2017, Sci Rep 7:12218 (doi:10.1038/s41598-017-12484-3)', rimName: 'UbasM-2 (n 1.47–1.48)',
    reagents: 'Ub-1 (meglumine, urea, 1,3-dimethyl-2-imidazolidinone, 0.2% Triton X-100), PBS, Ub-2 (urea, 1,3-dimethyl-2-imidazolidinone, sucrose)',
    pros: 'Urea-based amino-sugar mixture: clears slices in 1–2 h and whole organs in 3–10 days by simple immersion at room temperature or 30 °C, keeps FP signal and membrane integrity (DiI), ends at 95–115% of the original size, and leaves samples firmer than CUBIC or ScaleS.', cons: 'Ub-1 swells the tissue (120–160%) until Ub-2. At 37 °C it is faster but swells more and partly quenches FPs. Immunostaining was not the focus.',
    timeNote: 'Slices: Ub-1 1–2 h RT, then Ub-2. Organs: Ub-1 at 30 °C 3–5 days (shaking) → PBS washes, 12 h at 4 °C → Ub-2 at 30 °C 3–5 days. A hemisphere takes about 7 days.',
    fp: { gfp: ['ideal', 'FP emission well preserved at RT/30 °C.'], tdt: ['ideal', 'FP emission well preserved at RT/30 °C.'] }, ab: ['sinirli', 'Not the focus of the paper.'], nuc: ['ideal', 'DiI and nuclear dyes are kept.'],
    suit: SUIT('uygun', { brain_slice: OK('ideal'), thin_slice: OK('ideal'), rat_brain: ['sinirli', 'Not shown; organs took up to 10 days in mouse.'], femur: ['uygunsuz', 'No decalcification.'], eye: NO_MEL, adipose: ['sinirli', 'Lipid load is very high.'], human_block: ['sinirli', 'Not shown for formalin-fixed human blocks.'], organoid: ['uygun', 'Small sample; not tested.'], liver: ['sinirli', 'Little decolorization.'], spinal_cord: ['sinirli', 'Not shown; white-matter rich.'] }),
    stages: [FIX(), st('ub1', 'Ub-1 (30 °C, shaking)', 72, 120, ['30', 'RT', '37'], { crit: true, typ: 96, tt: { brain_slice: [1, 4, 2], thin_slice: [1, 4, 1] } }),
      st('pbs', 'PBS washes, then 12 h at 4 °C', 12, 24, ['4', 'RT'], { soft: true }), ...LABEL(), ...DYE(),
      st('ub2', 'Ub-2 (30 °C)', 72, 120, ['30', 'RT'], { crit: true, rim: true, typ: 96, tt: { brain_slice: [2, 12, 4], thin_slice: [1, 12, 2] } })] },

  { id: 'tdeclear', name: 'TDE clearing', family: 'hidrofilik', ref: 'Aoyagi et al., 2015, PLoS One 10:e0116280 (doi:10.1371/journal.pone.0116280); Costantini et al., 2015, Sci Rep 5:9808 (doi:10.1038/srep09808)', rimName: 'TDE in PBS: 47% (n ≈ 1.42) to 63% (n ≈ 1.45)',
    reagents: '2,2′-Thiodiethanol diluted in PBS (20, 30, 47, 60, 63%)',
    pros: 'Cheap, fast and low in viscosity: 1 mm slices clear in a few hours, the RI is matched to the objective by dilution, fluorescent proteins are not quenched up to about 60%, and ultrastructure is kept. 63% TDE replaces FocusClear (n 1.45) for CLARITY samples.', cons: 'No delipidation, so whole fixed brains clear only moderately; above 90% TDE quenches FPs. About 10% linear shrinkage at 47%.',
    timeNote: 'Slices: 20% then 47% TDE in PBS, 1 h each at 37 °C or 12 h at RT (Costantini); or 30% then 60% (Aoyagi; 400 µm slices in 1 h, whole brains 2 days per step). CLARITY brains: 30% then 63%.',
    fp: { gfp: ['ideal', 'No quenching up to ~60% TDE.'], tdt: ['uygun', 'Not reported to quench below 60%.'] }, ab: ['uygun', 'Immunostained slices and CLARITY samples.'],
    suit: SUIT(['sinirli', 'No delipidation; only moderate transparency in thick lipid-rich tissue.'], { brain_slice: ['uygun', 'A 1 mm slice keeps its myelin; 60–63% TDE gives better matching than 47%.'], thin_slice: OK('ideal'), organoid: OK('uygun'), femur: ['uygunsuz', 'No decalcification.'], liver: ['uygunsuz', 'No decolorization.'], eye: NO_MEL }),
    stages: [FIX(), ...LABEL(), ...DYE(),
      st(['tde@20', 'tde@30'], 'TDE 20–30% in PBS', 1, 12, ['37', 'RT'], { soft: true, noScale: true, typ: 2, tt: { mouse_brain: [48, 72, 48] } }),
      st(['tde@60', 'tde@47', 'tde@63'], 'TDE 47–63% in PBS (RI matching)', 1, 48, ['37', 'RT'], { crit: true, rim: true, noScale: true, typ: 3, tt: { mouse_brain: [48, 72, 48] } })] },

  { id: 'iodixanol', name: 'Iodixanol (OptiPrep) RI tuning', family: 'hidrofilik', ref: 'Boothe et al., 2017, eLife 6:e27240 (doi:10.7554/eLife.27240)', rimName: 'Iodixanol, up to 60% (n ≤ 1.429)',
    reagents: 'OptiPrep (60% w/v iodixanol) diluted in buffer or culture medium',
    pros: 'Non-toxic, iso-osmotic RI tuning for live cells, organoids and embryos (zebrafish): less scattering and spherical aberration and deeper imaging without fixation.', cons: 'At most n ≈ 1.43: it cannot match the RI of a whole fixed tissue (n 1.45–1.56) and removes nothing, so in the simulator it only helps very small, lipid-poor samples.',
    fp: { gfp: ['ideal', 'Used on live fluorescent specimens.'], tdt: ['ideal', 'Used on live fluorescent specimens.'] }, ab: ['sinirli', 'Developed for live imaging.'],
    suit: SUIT(['uygunsuz', 'Too low an RI and no delipidation for fixed tissue.'], { organoid: ['sinirli', 'Developed for live specimens; on a fixed organoid the gain is modest.'], thin_slice: ['sinirli', 'Modest gain on a thin fixed slice.'] }),
    stages: [FIX(), ...LABEL(), ...DYE(), st(['iodix@60', 'iodix@40', 'iodix@30'], 'Iodixanol RI medium (minutes)', 0.25, 24, ['RT', '37'], { crit: true, rim: true, noScale: true, typ: 1 })] },

  { id: 'max', name: 'MAX', family: 'hidrofilik', ref: 'Lee et al., 2022, Sci Rep 12:19508 (doi:10.1038/s41598-022-23376-6)', rimName: 'iMAX or sMAX (n 1.47)',
    reagents: 'iMAX: 30% m-xylylenediamine (MXDA) + 40% iodixanol; sMAX: 30% MXDA + 45% sucrose; optional FxClear delipidation; 4% PFA post-fix before iMAX',
    pros: 'Single-step, cheap aqueous clearing with high RI and good penetration (iodixanol or sucrose avoids the swelling and the interface layer of MXDA alone): skin in 3 h, brain and liver overnight, collagen-rich tendon and human biopsies; GFP and lipophilic dyes (CM-DiI) are kept.', cons: 'No delipidation: lipid-rich organs need FxClear first for full transparency. iMAX weakens antibody binding (post-fix first); sMAX quenches somewhat.',
    fp: { gfp: ['uygun', 'Thy1-GFP imaged after iMAX.'], tdt: ['uygun', 'Not reported to quench.'] }, ab: ['uygun', 'sMAX for stained samples; iMAX only after post-fixation.'],
    suit: SUIT(['sinirli', 'Without delipidation thick organs clear only partly.'], { brain_slice: OK('ideal'), thin_slice: OK('ideal'), organoid: OK('uygun'), femur: ['sinirli', 'The spinal column was imaged after EDTA decalcification.'], eye: NO_MEL }),
    stages: [FIX(), st('etcfx', 'Optional: FxClear delipidation (ETC)', 3, 28, ['37'], { opt: true }), st('pbs', 'PBS wash', 6, 24, ['RT'], { soft: true }), ...LABEL(), ...DYE(),
      st(['pfa4', 'fa1'], 'Post-fixation of the stained sample (before iMAX)', 1, 4, ['RT', '4'], { label: true, soft: true, noScale: true }),
      st(['imax', 'smax'], 'Clearing in iMAX or sMAX (3 h to overnight)', 3, 24, ['RT', '37'], { crit: true, rim: true, noScale: true, typ: 12 })] },

  { id: 'hyclear', name: 'HyClear', family: 'hidrofilik', ref: 'Nasseri et al., 2022, Cells 11:3854 (doi:10.3390/cells11233854)', rimName: 'HyClear (n 1.47)',
    reagents: 'Hyperbranched polyglycerol (HPG 1 kDa), DMSO and urea in PBS',
    pros: 'One low-viscosity solution added straight to the well: spheroids and other microtissues (400–600 µm) clear in about 20 min with little shrinkage or autofluorescence, so it suits liquid-handling robots and high-throughput drug screens; GFP and mCherry are kept.', cons: 'For microtissues; whole organs were only immersed overnight. No delipidation.',
    fp: { gfp: ['ideal', 'GFP preserved (HPG protects it from DMSO).'], tdt: ['ideal', 'mCherry preserved.'] }, ab: ['sinirli', 'Not shown.'],
    suit: SUIT(['sinirli', 'Developed for spheroids and microtissues.'], { organoid: OK('ideal'), thin_slice: OK('uygun'), brain_slice: ['sinirli', 'Thicker and richer in lipid than the microtissues it was made for.'], femur: ['uygunsuz', 'No decalcification.'], eye: NO_MEL, liver: ['uygunsuz', 'No decolorization.'] }),
    stages: [st('pfa4', 'Fixation (2–4% PFA in the well)', 1, 24, ['RT', '4'], { crit: true, fix: true, noScale: true }), st('pbs', 'PBS wash', 0.25, 2, ['RT'], { soft: true, noScale: true }), ...LABEL(), ...DYE(),
      st('hyclear', 'HyClear (≥ 20 min; whole organs overnight)', 0.33, 24, ['RT'], { crit: true, rim: true, noScale: true, typ: 2 })] },

  { id: 'aks', name: 'AKS', family: 'hidrofilik', ref: 'Shan et al., 2022, BMC Biol 20:77 (doi:10.1186/s12915-022-01275-6)', rimName: 'AKS (n 1.47, pH 10.5)',
    reagents: 'DMSO, 2,2′-thiodiethanol, D-sorbitol, Tris base',
    pros: 'Ultrafast for slices: 100 µm in 2 min, 300 µm in 5 min, 1 mm in 1 h (brain, testis, kidney, liver, intestine); tdTomato, YFP, ChR2-EYFP and tracers (Fluoro-Gold, RetroBeads, biocytin) get brighter; reversible, so longitudinal imaging is possible; human AD tissue works.', cons: 'For sections up to about 1 mm. The slice shrinks transiently (81% at 5 min, stable at 93% after 10 min). DyLight 405 weakens.',
    fp: { gfp: ['ideal', 'YFP and EYFP signals increase.'], tdt: ['ideal', 'tdTomato signal increases.'] }, ab: ['uygun', 'Stained slices (e.g. human AD tissue) are cleared after staining.'],
    suit: SUIT(['uygunsuz', 'For sections up to about 1 mm.'], { thin_slice: OK('ideal'), brain_slice: OK('ideal'), organoid: ['uygun', 'Similar size to a 1 mm slice; not tested.'], human_block: ['sinirli', 'Human sections of 150 µm were cleared; a 1 cm block is far too thick.'] }),
    stages: [FIX(), st('pbs', 'PBS wash', 0.5, 2, ['RT'], { soft: true, noScale: true }), ...LABEL(), ...DYE(),
      st('aks', 'AKS (300 µm 5 min; 1 mm 1 h)', 1, 2, ['RT'], { crit: true, rim: true, noScale: true, tt: { thin_slice: [0.08, 1, 0.17] } })] },

  { id: 'seebest', name: 'Seebest', family: 'hidrofilik', ref: 'Fumoto et al., 2020, Pharmaceutics 12:1070 (doi:10.3390/pharmaceutics12111070)', rimName: 'Seebest (PEI + 8 M urea)',
    reagents: '20% polyethyleneimine (MW 600; propylene-oxide-modified PEI for Seebest-PP) + 8 M urea, pH adjusted with HCl; optional DAPI in the solution',
    pros: 'Detergent-free and pH-adjustable: keeps membranes and lipid ultrastructure (only about 20% liposome leakage at pH > 8), so DiI-labeled vessels are imaged more than 1 mm deep; liver and kidney clear about as well as with CUBIC, and fast; autofluorescence drops.', cons: 'Antibodies do not bind in the solution (wash it out first; antigenicity is kept). Needs fresh solution; PEI turns it yellowish with time (Seebest-PP less so). FPs fade above pH 10.',
    timeNote: 'Fix (4% PFA, overnight at 4 °C) → PBS 2 × → Seebest at 37 °C for 1 day with rotation (slices transparent within about 1 h).',
    fp: { gfp: ['uygun', 'ZsGreen stable at pH 7–9.'], tdt: ['uygun', 'Not reported to quench at pH 7–9.'] }, ab: ['sinirli', 'Label before Seebest; antibodies do not bind in it.'], nuc: ['ideal', 'DiI vessel labeling and DAPI.'],
    suit: SUIT(['sinirli', 'Shown mainly on liver and kidney.'], { liver: OK('uygun'), kidney: OK('uygun'), brain_slice: ['uygun', 'Detergent-free; lipid-rich brain clears less.'], thin_slice: OK('uygun'), femur: ['uygunsuz', 'No decalcification.'], eye: NO_MEL }),
    stages: [FIX(), st('pbs', 'PBS wash (2 changes)', 0.5, 2, ['RT'], { soft: true, reps: 2, noScale: true }), ...LABEL(), ...DYE(),
      st('seebest', 'Seebest, 37 °C with rotation (1 day)', 12, 24, ['37'], { crit: true, rim: true, typ: 24, noScale: true })] },

  { id: 'invision', name: 'InVision', family: 'hidrofilik', ref: 'Gurdita et al., 2021, iScience 24:102905 (doi:10.1016/j.isci.2021.102905)', rimName: 'CUBIC-2 (n ≈ 1.48), imaged in type FF oil',
    reagents: '2.5% Dispase II in HBSS, 4% PFA, 2.5% H₂O₂ in PBS (55 °C) for pigmented eyes, 2% Triton X-100 + 2% donkey serum, CUBIC-1 and CUBIC-2',
    pros: 'Whole intact mouse (and rat) eyes, pigmented or albino, for 3D imaging of transgenic reporters and antibody labels without injecting antibodies or opening the eye: dispase lets antibodies in and recovers peroxide-quenched GFP; hot H₂O₂ removes melanin while keeping the shape.', cons: 'Eye-specific. Peroxide quenches endogenous GFP (recover it with anti-GFP).',
    timeNote: 'Dispase 30–45 min at 37 °C (fresh eye) → 4% PFA overnight at 4 °C → (pigmented) 2.5% H₂O₂ 4–8 h at 55 °C → 2% Triton + 2% donkey serum 1–2 h → primary 2 d RT → 0.5% PBST 3 × 1 h → secondary + nuclear dye overnight RT → PBS 3 × 1 h → 50% CUBIC-1 2 h, CUBIC-1 overnight (37 °C) → PBS 2 h → 50% CUBIC-2 2 h, CUBIC-2 overnight (37 °C).',
    fp: { gfp: ['sinirli', 'H₂O₂ quenches GFP in pigmented eyes; dispase plus anti-GFP recovers the signal.'], tdt: ['sinirli', 'H₂O₂ bleaching weakens FPs.'] }, ab: ['ideal', 'Whole-eye immunolabeling without injection.'],
    suit: SUIT(['uygunsuz', 'Eye-specific: dispase digestion and melanin bleaching are designed for the intact eye.'], { eye: ['ideal', 'Pigmented or albino adult rodent eyes.'] }),
    stages: [st('dispase', 'Dispase II (37 °C, before fixation)', 0.5, 0.75, ['37'], { crit: true, noScale: true, strictMax: 1.5, strictAbs: true, strictWhy: 'longer digestion damages the eye' }),
      st('pfa4', 'Fixation (4% PFA, overnight at 4 °C)', 12, 24, ['4'], { crit: true, fix: true, noScale: true }),
      st('h2o2aq', 'Melanin bleach: 2.5% H₂O₂ in PBS (55 °C)', 4, 8, ['50'], { crit: true, noScale: true, needHeat: true }),
      st('ivblock', 'Permeabilization/blocking: 2% Triton + 2% donkey serum (1–2 h)', 1, 2, ['RT'], { label: true, soft: true, noScale: true }),
      st('primary', 'Primary antibody (2 days, RT)', 48, 72, ['RT'], { label: true, crit: true, noScale: true, dil: ['ivblock'] }),
      st(['ptx', 'pbst', 'pbs'], 'Wash 3 × 1 h', 3, 6, ['RT'], { label: true, soft: true, noScale: true }),
      st('secondary', 'Secondary antibody (+ nuclear dye), overnight', 12, 36, ['RT'], { label: true, crit: true, noScale: true, typ: 24 }),
      st('pbs', 'PBS 3 × 1 h', 3, 6, ['RT'], { label: true, soft: true, noScale: true }), ...DYE(),
      st('cubic1@50', '50% CUBIC-1 (2 h, 37 °C)', 2, 4, ['37'], { soft: true, noScale: true }), st('cubic1@100', 'CUBIC-1 overnight (37 °C)', 12, 24, ['37'], { crit: true, noScale: true }),
      st('pbs', 'PBS (2 h)', 2, 4, ['RT'], { soft: true, noScale: true }),
      st('cubic2@50', '50% CUBIC-2 (2 h, 37 °C)', 2, 4, ['37'], { soft: true, noScale: true }), st('cubic2@100', 'CUBIC-2 overnight (37 °C)', 12, 24, ['37'], { crit: true, rim: true, noScale: true })] },

  { id: 'optimus', name: 'OptiMuS-prime', family: 'hidrofilik', ref: 'Kim et al., 2025, Exp Mol Med 57:2292 (doi:10.1038/s12276-025-01550-w)', rimName: 'OptiMuS (n 1.47)',
    reagents: 'OptiMuS-prime (10% sodium cholate, 10% D-sorbitol, 4 M urea in Tris-EDTA), staining buffer (3% BSA + 2% Triton), OptiMuS (75% Histodenz, 10% sorbitol, 4 M urea)',
    pros: 'Passive, protein-preserving clearing with a non-denaturing detergent (sodium cholate) plus urea: no expansion (unlike CUBIC and CLARITY), FPs and proteins kept, deep antibody and dye penetration; whole mouse brain in 4–5 days, rat brain in 7 days, human brain blocks and organoids.', cons: 'Antibody staining of whole organs still takes about 1–2 weeks. Changing the solution daily is recommended.',
    timeNote: 'At 37 °C: OptiMuS-prime (150 µm 2 min; 1 mm 18 h; heart, lung, half kidney 2–3 d; whole brain, human 3–5 mm blocks 4–5 d; rat brain 7 d) → PBS → 2% Triton 12 h → 10% BSA 12 h → primary 4–5 d → wash → secondary 3–4 d → PBS 6 h → OptiMuS 1 d.',
    fp: { gfp: ['ideal', 'Endogenous FPs preserved throughout the depth.'], tdt: ['ideal', 'tdTomato preserved.'] }, ab: ['ideal', 'Broad antibody and dye compatibility; proteins are retained.'],
    suit: SUIT('uygun', { mouse_brain: OK('ideal'), brain_slice: OK('ideal'), thin_slice: OK('ideal'), rat_brain: ['uygun', 'About 7 days of clearing.'], organoid: OK('uygun'), human_block: ['sinirli', 'Human blocks of 3–7 mm were cleared; a 1 cm block takes longer.'], femur: ['uygunsuz', 'No decalcification.'], liver: ['sinirli', 'Little decolorization.'], eye: NO_MEL, adipose: ['sinirli', 'Lipid load is very high.'] }),
    stages: [FIX(), st('optimusP', 'OptiMuS-prime delipidation (37 °C, change daily)', 72, 120, ['37', '70'], { crit: true, typ: 108, tt: { brain_slice: [18, 36, 18], thin_slice: [6, 24, 6] } }),
      st('pbs', 'PBS wash', 1, 6, ['RT'], { soft: true }),
      st('ptx', 'Permeabilization: 2% Triton X-100 (12 h)', 12, 24, ['37'], { label: true, soft: true, minScale: 0.35 }),
      st('block', 'Blocking: 10% BSA (12 h)', 12, 24, ['37'], { label: true, soft: true, minScale: 0.35 }),
      st('primary', 'Primary antibody in staining buffer (4–5 days, 37 °C)', 96, 120, ['37'], { label: true, crit: true, dil: ['omstain'], minScale: 0.35 }),
      st(['pbs', 'ptx'], 'Wash (1–2 h)', 1, 4, ['RT', '37'], { label: true, soft: true, minScale: 0.35 }),
      st('secondary', 'Secondary antibody (3–4 days, 37 °C)', 72, 96, ['37'], { label: true, crit: true, dil: ['omstain'], minScale: 0.35 }),
      st('pbs', 'PBS (6 h)', 6, 12, ['RT'], { label: true, soft: true, minScale: 0.35 }), ...DYE(),
      st('optimus', 'RI matching in OptiMuS (1 day, 37 °C)', 12, 24, ['37'], { crit: true, rim: true })] },

  { id: 'synatlas', name: 'SynAtlas', family: 'hidrofilik', ref: 'Yuan et al., 2026, Adv Sci (doi:10.1002/advs.78739)', rimName: 'SynAtlas (iohexol-based)',
    reagents: 'SynAtlas-Delipidation (1,2-hexanediol + urea), SynAtlas-Decolorization (+ N-butyldiethanolamine), SynAtlas (+ 60% iohexol); 20% EDTA for whole bodies',
    pros: 'Designed from the CUBIC chemical library to handle lipid scattering, protein hydration and RI mismatch together: sections clear in minutes to a day by one-step immersion with no expansion, whole brains in 2 days; low toxicity; YFP gets brighter; antibodies, multiplexed FISH and antibody stripping work, and cleared samples can be frozen at −80 °C.', cons: 'Putting a whole brain straight into SynAtlas shrinks it: run the delipidation module first. A very recent method.',
    timeNote: 'Sections ≤ 2 mm: SynAtlas at RT or 37 °C (100 µm 2 min; 500 µm 1 h; 1 mm 5 h; 2 mm 24 h). Whole organs: Delipidation (or Decolorization for heme-rich organs) 24 h at 37 °C → SynAtlas 24 h at 37 °C. Whole body: 20% EDTA 24 h at 37 °C → Decolorization 24 h → SynAtlas until transparent.',
    fp: { gfp: ['ideal', 'YFP fluorescence more than threefold brighter than in PBS.'], tdt: ['uygun', 'Viral tracers and FP reporters imaged.'] }, ab: ['uygun', 'NeuN, Iba1 and GFAP immunostaining after the delipidation module.'],
    suit: SUIT('uygun', { mouse_brain: OK('ideal'), brain_slice: OK('ideal'), thin_slice: OK('ideal'), whole_body: ['sinirli', 'Direct whole-body clearing after EDTA is described, but an adult body clears slowly without vascular delivery.'], femur: ['sinirli', 'Only the 24 h EDTA step of the whole-body protocol.'], eye: NO_MEL, adipose: ['sinirli', 'Lipid load is very high.'], rat_brain: ['sinirli', 'Not shown.'], human_block: ['sinirli', 'Human brain tissue was used as sections.'] }),
    stages: [FIX(), st('edta', 'Decalcification: 20% EDTA, pH 7.4 (37 °C, 24 h)', 24, 48, ['37'], { only: ['whole_body', 'femur'], req: ['whole_body', 'femur'], crit: true, noScale: true }),
      st('synD', 'SynAtlas-Delipidation (24 h, 37 °C)', 24, 48, ['37'], { crit: true, noScale: true, only: ['mouse_brain', 'cerebellum', 'rat_brain', 'spinal_cord', 'organoid', 'embryo', 'adipose', 'human_block'] }),
      st('synDC', 'SynAtlas-Decolorization (heme-rich samples; 24 h, 37 °C)', 24, 48, ['37'], { crit: true, noScale: true, only: ['kidney', 'liver', 'heart', 'whole_body', 'femur', 'eye'] }),
      st('pbs', 'PBS wash', 2, 12, ['RT'], { soft: true, only: ALLTIS.filter(x => x !== 'thin_slice' && x !== 'brain_slice') }), ...LABEL(), ...DYE(),
      st('synatlas', 'SynAtlas (sections one step; organs 24 h at 37 °C)', 24, 48, ['37', 'RT'], { crit: true, rim: true, noScale: true, tt: { thin_slice: [0.05, 2, 0.25], brain_slice: [5, 24, 6], whole_body: [72, 168, 120] } })] },

  { id: 'fact', name: 'FACT', family: 'hidrofilik', ref: 'Xu et al., 2017, Sci Rep 7:9895 (doi:10.1038/s41598-017-10204-5)', rimName: 'FocusClear (n ≈ 1.45)',
    catNote: 'Grouped with hydrophilic (aqueous) methods: CLARITY-derived but without a hydrogel (PFA fixation and passive SDS).',
    reagents: '8% SDS in PBS (pH 7.5), PBST, FocusClear',
    pros: 'Hydrogel-free passive SDS clearing at 37 °C: 1 mm brain slices clear in 3 days (CLARITY and PACT at 37 °C take 9), with the smallest size change of all compared methods and the best preservation of YFP-labeled microglia; total protein loss at the moment of transparency is similar to the hydrogel methods.', cons: 'Without a hydrogel some protein is lost every day: stop as soon as the tissue is transparent. Developed on 1 mm slices.',
    timeNote: 'PFA-fixed 1 mm slices → 8% SDS in PBS at 37 °C (3 days, shaking) → PBST washes → primary in PBST 2 d → PBST 1 d → secondary 2 d → PBST ≥ 1 d (all 37 °C) → FocusClear 1 h.',
    fp: { gfp: ['ideal', 'Best YFP retention among the methods compared.'], tdt: ['uygun', 'FPs retained at 37 °C.'] }, ab: ['uygun', 'Antibody labeling in PBST.'],
    suit: SUIT(['sinirli', 'Developed and tested on 1 mm brain slices.'], { brain_slice: OK('ideal'), thin_slice: OK('ideal'), femur: ['uygunsuz', 'No decalcification.'], liver: ['uygunsuz', 'SDS does not remove heme pigment.'], eye: NO_MEL }),
    stages: [FIX(), st('sds@8', '8% SDS in PBS, pH 7.5 (37 °C)', 72, 96, ['37'], { crit: true, noScale: true, tt: { mouse_brain: [336, 720, 336] } }),
      st(['pbst', 'ptx', 'pbs'], 'PBST wash (≥ 3 changes)', 12, 24, ['RT', '37'], { crit: true, reps: 3, noScale: true }), ...LABEL({ perm: 'pbst', block: 'pbst', pmin: 48, pmax: 72, ptyp: 48 }), ...DYE(),
      st(['focusclear', 'tde@63'], 'RI matching: FocusClear (1 h)', 1, 24, ['RT'], { crit: true, rim: true, noScale: true })] },

  { id: 'fastclear', name: 'FASTClear', family: 'hidrofilik', ref: 'Liu et al., 2017, Neuropathol Appl Neurobiol 43:346 (doi:10.1111/nan.12361); Perbellini et al., 2017, Sci Rep 7:5188 (doi:10.1038/s41598-017-05406-w)', rimName: '47% TDE or 70% sorbitol (or THF/DBE)',
    catNote: 'Grouped with hydrophilic (aqueous) methods: it leaves out the acrylamide hydrogel of CLARITY and delipidates with aqueous SDS.',
    reagents: '4% SDS in 0.2 M borate (pH 8.5) at 50–55 °C; iDISCO-type permeabilization (glycine, Triton, donkey serum, DMSO) and antibody buffer (Tween-20, DMSO, serum); 47% TDE or 70% sorbitol, or THF + DBE',
    pros: 'Simplifies CLARITY for human brain and heart: without a hydrogel there is less expansion and fragility; formalin-fixed human blocks (about 3 mm) are delipidated in days and immunostained (dense antigens with low antibody concentration and daily top-ups).', cons: 'Hot SDS without a hydrogel costs some protein and yellows the tissue; blocks must be trimmed to about 3 mm. Myocardial slices shrink in THF/DBE.',
    timeNote: 'Human brain: fix ≥ 3 days at 4 °C, trim to ~3 mm → 4% SDS–borate at 50 °C ≥ 5 days → PBST 3 × 1 h at 50 °C → glycine/Triton/serum/DMSO overnight at 37 °C → primary ≥ 2 d at 37 °C → washes → secondary, same → 47% TDE or 70% sorbitol. Myocardium (300 µm): SDS 4 days at 50 °C; THF 50/80/100/100% 10 min each; DBE about 3 min.',
    fp: { gfp: ['sinirli', 'Developed for human tissue; hot SDS weakens FPs.'], tdt: ['sinirli', 'Developed for human tissue.'] }, ab: ['ideal', 'Built for immunostaining of human brain and heart.'],
    suit: SUIT(['sinirli', 'Developed for human brain blocks (~3 mm) and myocardial slices.'], { human_block: ['sinirli', 'The protocol trims blocks to about 3 mm; the 1 cm block of the simulator is too thick for the published times.'], brain_slice: OK('uygun'), thin_slice: OK('uygun'), femur: ['uygunsuz', 'No decalcification.'], eye: NO_MEL, liver: ['uygunsuz', 'SDS does not remove heme pigment.'] }),
    stages: [FIX(), st('sds@4', '4% SDS in borate (50–55 °C)', 96, 168, ['50'], { crit: true, tt: { brain_slice: [24, 96, 24], thin_slice: [12, 96, 12] } }),
      st(['ptx', 'pbst'], 'PBS-Triton 3 × 1 h (50 °C)', 1, 2, ['50', '37', 'RT'], { crit: true, reps: 3, noScale: true }),
      st('permsol', 'Permeabilization/blocking: glycine, Triton, donkey serum, DMSO (overnight, 37 °C)', 12, 24, ['37'], { label: true, soft: true, minScale: 0.35 }),
      st('primary', 'Primary antibody (≥ 2 days, 37 °C)', 48, 168, ['37'], { label: true, crit: true, dil: ['ptwhAb', 'ptwh'], minScale: 0.35, typ: 72 }),
      st(['ptx', 'pbst', 'ptwh'], 'Wash (3 × 1 h, then overnight)', 12, 24, ['37', 'RT'], { label: true, soft: true, minScale: 0.35 }),
      st('secondary', 'Secondary antibody (same time, 37 °C)', 48, 168, ['37'], { label: true, crit: true, dil: ['ptwhAb', 'ptwh'], minScale: 0.35, typ: 72 }),
      st(['ptx', 'pbst', 'ptwh'], 'Wash (5 × 1 h, then overnight)', 12, 24, ['37', 'RT'], { label: true, soft: true, minScale: 0.35 }), ...DYE(),
      st(['tde@47', 'sorb70'], 'RI matching: 47% TDE or 70% sorbitol', 6, 24, ['RT'], { crit: true, rim: true })] },

  { id: 'fxclear', name: 'FxClear', family: 'hidrofilik', ref: 'Choi et al., 2019, Exp Neurobiol 28:436 (doi:10.5607/en.2019.28.3.436)', rimName: 'CUBIC-mount (n ≈ 1.48)',
    catNote: 'Grouped with hydrophilic (aqueous) methods: FxClear is explicitly hydrogel-free (electrophoretic SDS clearing of PFA-fixed tissue).',
    reagents: 'ETC buffer (2% SDS, 200 mM boric acid, pH 8.5), 0.1× PBS, antibody buffer (6% BSA, 0.1% Triton X-100), CUBIC-mount',
    pros: 'Skips acrylamide infusion and polymerization: a 1 mm slice is ready in 2 days (ACT and FASTClear take 3), expands less than ACT (40–80% against 2-fold), keeps YFP as well as ACT and gives stronger immunoreactivity.', cons: 'Needs an ETC device (X-CLARITY). Liver needs 37 h of ETC and is not decolorized.',
    timeNote: 'Perfusion PBS + 4% PFA, post-fix overnight at 4 °C → ETC 1.2 A at 37 °C (1 mm slice 3 h; 2–3 mm 12 h; embryo 12 h; kidney 18 h; whole brain 28 h; liver 37 h) → 0.1× PBS overnight → antibodies 1–2 d each at 37 °C → CUBIC-mount.',
    fp: { gfp: ['uygun', 'YFP kept as well as with ACT.'], tdt: ['uygun', 'FPs kept.'] }, ab: ['ideal', 'Higher immunoreactivity than ACT.'],
    suit: SUIT(['sinirli', 'Not tested on this sample.'], { brain_slice: OK('ideal'), thin_slice: OK('ideal'), mouse_brain: OK('uygun'), embryo: OK('uygun'), kidney: ['uygun', '18 h of ETC.'], liver: ['sinirli', '37 h of ETC; no decolorization.'], femur: ['uygunsuz', 'No decalcification.'], eye: NO_MEL }),
    stages: [FIX(), st('etcfx', 'Hydrogel-free ETC (2% SDS, 1.2 A, 37 °C)', 28, 36, ['37'], { crit: true, tt: { brain_slice: [3, 6, 3], thin_slice: [1, 3, 1], embryo: [12, 18, 12], kidney: [18, 24, 18], liver: [37, 48, 37] } }),
      st(['pbs', 'ptx'], 'Wash in 0.1× PBS (overnight, ≥ 3 changes)', 12, 24, ['RT'], { crit: true, reps: 3, noScale: true }),
      ...LABEL({ pmin: 24, pmax: 48, ptyp: 48 }), ...DYE(),
      st('cubicmount', 'RI matching with CUBIC-mount', 6, 24, ['RT'], { crit: true, rim: true })] },

  /* --- hydrogel --- */
  { id: 'liverclear', name: 'LiverClear', family: 'hidrojel', ref: 'Molina et al., 2022, STAR Protoc 3:101178 (doi:10.1016/j.xpro.2022.101178)', rimName: 'CUBIC R2 without triethanolamine (n ≈ 1.48)',
    catNote: 'Grouped with hydrogel methods: CLARITY-based (acrylamide hydrogel and electrophoretic SDS clearing).',
    reagents: 'Hydrogel (4% acrylamide, 0.05% bis-acrylamide, VA-044), ETC buffer (200 mM boric acid, 4% SDS, 50 mM sodium sulfite, pH 8.5) with Quadrol, 5% ammonium hydroxide, 3% H₂O₂, SWITCH-OFF/ON IHC buffers, 4% PFA, CUBIC R2 without triethanolamine',
    pros: 'Clears the liver, one of the hardest organs (very high heme and cytochrome load): CLARITY embedding and electrophoretic delipidation, then ammonia and peroxide decolorization; SWITCH-style staining spreads antibodies evenly through whole lobes.', cons: 'Long (about 4–6 weeks) and needs an X-CLARITY system. Lobes up to about 5 mm.',
    timeNote: '4% PFA 24–48 h → hydrogel overnight at 4 °C → 37 °C 2.5 h → ETC 5–9 days at 37 °C (SDS + Quadrol) → 5% NH₄OH 24–72 h → 3% H₂O₂ 24–72 h → SWITCH-OFF + primary 4–7 d → SWITCH-ON 24 h → secondary 4–7 d → post-fix 2 h → CUBIC R2 ≥ 24 h.',
    fp: { gfp: ['sinirli', 'Ammonia and H₂O₂ steps weaken FPs.'], tdt: ['sinirli', 'Ammonia and H₂O₂ steps weaken FPs.'] }, ab: ['ideal', 'SWITCH-style whole-lobe immunostaining.'],
    suit: SUIT(['sinirli', 'Optimized for the liver.'], { liver: OK('ideal'), femur: ['uygunsuz', 'No decalcification.'], eye: NO_MEL, organoid: ['uygunsuz', 'Heavy processing for a small sample.'] }),
    stages: [FIX(), st(['hydrogelP0', 'hydrogel'], 'Hydrogel infusion (4% acrylamide + 0.05% bis, overnight at 4 °C)', 12, 24, ['4'], { crit: true, tempFatal: ['RT', '37', '50', '70'] }),
      st('polymerize', 'Polymerization (37 °C, 2.5 h)', 2, 4, ['37'], { crit: true, noScale: true }),
      st('etc', 'ETC with SDS + Quadrol (37 °C, until the color is steady)', 120, 216, ['37'], { crit: true, tt: { liver: [120, 216, 120] } }),
      st(['pbsazide', 'pbs', 'ptx'], 'Wash (PBSA, ≥ 3 changes)', 2, 12, ['RT'], { crit: true, reps: 3 }),
      st('nh4oh', 'Decolorization: 5% NH₄OH (30–37 °C)', 24, 72, ['37', '30'], { crit: true }),
      st(['pbsazide', 'pbs'], 'Wash (PBSA, 2 h)', 2, 4, ['RT'], { soft: true }),
      st('h2o2aq', 'Decolorization: 3% H₂O₂', 24, 72, ['RT', '37'], { crit: true }),
      st(['pbsazide', 'pbs'], 'Wash (PBSA, 2 h)', 2, 4, ['RT'], { soft: true }),
      st('primary', 'Primary antibody in SWITCH-OFF (4–7 days)', 96, 168, ['37', 'RT'], { label: true, crit: true, dil: ['swoff'], noScale: true }),
      st('swon', 'SWITCH-ON (24 h, then 3 × 2 h)', 24, 36, ['RT', '37'], { label: true, soft: true, noScale: true }),
      st('secondary', 'Secondary antibody in SWITCH-OFF (4–7 days)', 96, 168, ['37', 'RT'], { label: true, crit: true, dil: ['swoff'], noScale: true }),
      st('swon', 'SWITCH-ON (24 h, then washes)', 24, 36, ['RT', '37'], { label: true, soft: true, noScale: true }),
      st('pfa4', 'Post-fixation (4% PFA, 2 h)', 2, 4, ['RT'], { label: true, soft: true, noScale: true }),
      st('pbsazide', 'PBSA wash (1 h)', 1, 2, ['RT'], { label: true, soft: true, noScale: true }),
      st('cubic2@100', 'CUBIC R2 without TEA (≥ 24 h)', 24, 72, ['RT'], { crit: true, rim: true })] },

  { id: 'myoclear', name: 'MYOCLEAR', family: 'hidrojel', ref: 'Williams et al., 2019, Front Cell Neurosci 13:49 (doi:10.3389/fncel.2019.00049)', rimName: '88% glycerol (n ≈ 1.46)',
    catNote: 'Grouped with hydrogel methods: the muscle is embedded in an acrylamide hydrogel before staining.',
    reagents: 'A4P0 hydrogel (4% acrylamide, 0.25% VA-044), PTwH, blocking/permeabilization buffer (composition in the supplement), α-bungarotoxin–Alexa 647/555, DRAQ5, distilled water, 88% glycerol',
    pros: 'SDS-free hydrogel clearing for whole skeletal muscles (EDL, diaphragm; > 700 µm) that keeps α-bungarotoxin labeling of neuromuscular junctions, which SDS-based CLARITY destroys; fluorophores stay stable for a long time.', cons: 'No delipidation, so transparency relies on the hydrogel and glycerol. About 17 days. Needs degassing equipment for even polymerization.',
    timeNote: 'PFA ≥ 24 h at 4 °C → A4P0 + VA-044 5 d at 4 °C → degas (N₂ 1 h, vacuum 1 h) → 37 °C 4 h → PTwH overnight → PTwH 2 × 1 h → blocking/permeabilization 48 h at 37 °C → BGT-AF647 1:200 + DRAQ5 1:300, 5 d at 37 °C → PTwH washes ≥ 2 d → water 4–8 h → 88% glycerol ≥ 24 h.',
    fp: { gfp: ['uygun', 'No SDS or solvents.'], tdt: ['uygun', 'No SDS or solvents.'] }, ab: ['sinirli', 'Built for small toxin and dye labels (BGT, DRAQ5).'], nuc: ['ideal', 'α-Bungarotoxin and DRAQ5.'],
    suit: SUIT(['sinirli', 'Developed for skeletal muscle (EDL, diaphragm); the simulator runs it on the nearest tissue.'], { heart: ['sinirli', 'Muscle tissue, but the protocol is for thin skeletal muscles (< 1 mm).'], femur: ['uygunsuz', 'No decalcification.'], liver: ['uygunsuz', 'No decolorization.'], eye: NO_MEL }),
    stages: [FIX(), st('hydrogelP0', 'A4P0 + VA-044 infusion (5 days, 4 °C)', 72, 120, ['4'], { crit: true, tempFatal: ['RT', '37', '50', '70'] }),
      st('polymerize', 'Degas, then polymerize (37 °C, 4 h)', 3, 6, ['37'], { crit: true, noScale: true }),
      st('ptwh', 'PTwH wash', 3, 12, ['RT'], { soft: true }),
      st('block', 'Blocking and permeabilization (37 °C, 48 h)', 48, 72, ['37'], { crit: true }),
      st('nucdye', 'α-Bungarotoxin–AF647 + DRAQ5 (5 days, 37 °C)', 96, 120, ['37'], { crit: true, dyeRef: 'bgt' }),
      st('ptwh', 'PTwH washes (≥ 2 days)', 48, 72, ['RT'], { soft: true }),
      st('dh2o', 'Distilled water (4–8 h, frequent changes)', 4, 8, ['RT'], { soft: true }),
      st('glyc88', 'RI matching: 88% glycerol (≥ 24 h)', 24, null, ['RT'], { crit: true, rim: true })] },

  { id: 'actpresto', name: 'ACT-PRESTO', family: 'hidrojel', ref: 'Lee et al., 2016, Sci Rep 6:18631 (doi:10.1038/srep18631)', rimName: 'RIMS (Histodenz) or CUBIC-mount', presto: true,
    reagents: 'A4P0 hydrogel (4% acrylamide, 0.25% VA-044), ETC buffer (4% SDS, 200 mM boric acid, pH 8.5; made in 0.01 M PBS for whole bodies), antibody buffer (6% BSA, 0.1% Triton X-100, 0.01% NaN₃), RIMS or CUBIC-mount',
    pros: 'ACT: a looser hydrogel without PFA plus electrophoresis clears a mouse brain in about 6 h while keeping proteins and GFP. PRESTO: centrifugal pressure (600 × g) or syringe-pump convection pushes antibodies into dense organs, labeling deeper in 3 h than 2 days of shaking. Many organs and species (juvenile whole body, zebrafish, frog, chick embryo, octopus, human spinal cord).', cons: 'Needs an ETC device. Tissue swells during ETC (it recovers in the RI medium). PRESTO brings no benefit for thin slices.',
    timeNote: 'A4P0 overnight at 4 °C (rat brain 2 d) → degas, 37 °C 2–3 h → ETC 6 h (mouse brain; up to 12 h keeps integrity) → PBS overnight → antibodies: c-PRESTO 600 × g 3 h each (or syringe pump 3–24 h; or passive 2 d each at 37 °C) → RIMS or CUBIC-mount 1 day.',
    fp: { gfp: ['uygun', 'GFP and anti-GFP signals overlap after ACT.'], tdt: ['uygun', 'The hydrogel retains FPs.'] }, ab: ['sinirli', 'PRESTO labels about 120 µm deep in 3 h, deeper than 2 days of shaking; whole organs are still labeled mainly near the surface.'],
    suit: SUIT('uygun', { mouse_brain: OK('ideal'), spinal_cord: OK('ideal'), brain_slice: ['uygun', 'PRESTO gives no benefit for slices; ACT alone.'], whole_body: ['sinirli', 'Shown for a juvenile (P21) whole body; an adult body is much larger.'], organoid: ['sinirli', 'Heavy processing for a small sample.'], liver: ['sinirli', 'No decolorization.'], kidney: ['sinirli', 'No decolorization.'], heart: ['sinirli', 'No decolorization.'], femur: ['uygunsuz', 'No decalcification.'], eye: NO_MEL, adipose: ['sinirli', 'Lipid load is very high.'], human_block: ['sinirli', 'Human spinal cord blocks; long formalin fixation slows hydrogel infusion.'] }),
    stages: [FIX(), st('hydrogelP0', 'A4P0 hydrogel infusion (overnight, 4 °C)', 12, 48, ['4'], { crit: true, tempFatal: ['RT', '37', '50', '70'] }),
      st('polymerize', 'Polymerization (37 °C, 2–3 h)', 2, 4, ['37'], { crit: true, noScale: true }),
      st('etc', 'ETC in 4% SDS / boric acid (mouse brain 6 h)', 6, 12, ['37'], { crit: true }),
      st(['pbs', 'ptx'], 'Wash to remove SDS (≥ 3 changes, overnight)', 12, 24, ['RT'], { crit: true, reps: 3 }),
      st('primary', 'Primary antibody in 6% BSA + 0.1% Triton (PRESTO: 600 × g 3 h; passive: 2 days at 37 °C)', 3, 48, ['RT', '37'], { label: true, crit: true, presto: true, typ: 3, noScale: true }),
      st(['pbs', 'ptx'], 'Wash (centrifuge 30 min)', 0.5, 6, ['RT'], { label: true, soft: true, noScale: true }),
      st('secondary', 'Secondary antibody (PRESTO 3 h; passive: 2 days at 37 °C)', 3, 48, ['RT', '37'], { label: true, crit: true, presto: true, typ: 3, noScale: true }),
      st(['pbs', 'ptx'], 'Wash', 1, 12, ['RT'], { label: true, soft: true, noScale: true }), ...DYE(),
      st(['rims', 'cubicmount'], 'RI matching: RIMS or CUBIC-mount (1 day)', 12, 24, ['RT'], { crit: true, rim: true })] },

  { id: 'boneclarity', name: 'Bone CLARITY', family: 'hidrojel', ref: 'Greenbaum et al., 2017, Sci Transl Med 9:eaah6518 (doi:10.1126/scitranslmed.aah6518)', rimName: 'RIMS (n 1.47, reached stepwise from 1.38 and 1.43)',
    reagents: '4% PFA, 10% EDTA in 0.01 M PBS (pH 8), A4P0 hydrogel (4% acrylamide, 0.25% VA-044, no PFA), 8% SDS in 0.01 M PBS (pH 7.4), 25% (w/v) Quadrol in 0.01 M PBS (pH 9), RIMS',
    pros: 'Clears intact mouse femurs, tibias and L3–L5 vertebrae together with the marrow, without changing their size, and keeps endogenous fluorescence, so Sox9-tdTomato osteoprogenitors are counted in 3D with a custom light-sheet microscope. Quadrol removes heme and cuts marrow autofluorescence about threefold. Every step runs under constant stirring (convective flow).',
    cons: 'About 28 days, 14 of them decalcification. Intact bones are hard to immunostain: in bisected bones antibodies reached about 400 µm. Faster acid decalcification would endanger FP fluorescence.',
    timeNote: 'Perfusion (0.01 M PBS, 4% PFA) → post-fix overnight → 10% EDTA in 0.01 M PBS (pH 8) for 2 weeks at 4 °C, stirred, fresh EDTA daily → A4P0 overnight at 4 °C → degas with N₂ (5 min) → polymerize 3 h at 37 °C → 8% SDS (pH 7.4) at 37 °C, 4 days (vertebrae) or 5 days (long bones), stirred → PBS 48 h with 3 changes → 25% Quadrol (pH 9) 2 days at 37 °C → PBS 24 h → RIMS raised stepwise (n 1.38, 1.43, 1.47), one step per day.',
    fp: { gfp: ['ideal', 'Endogenous fluorescence kept.'], tdt: ['ideal', 'Sox9-tdTomato imaged in intact bone.'] }, ab: ['sinirli', 'Intact bones are hard to immunostain; in bisected bones antibodies reached about 400 µm.'],
    suit: SUIT(['uygunsuz', NOT_BONE], { femur: OK('ideal') }),
    stages: [FIX(), st('edta', 'Decalcification: 10% EDTA, pH 8 (4 °C, stirred, daily changes, 2 weeks)', 240, 336, ['4'], { crit: true, noScale: true, typ: 336 }),
      st('hydrogelP0', 'A4P0 hydrogel infusion (overnight, 4 °C)', 12, 24, ['4'], { crit: true, tempFatal: ['RT', '37', '50', '70'] }),
      st('polymerize', 'Degas (N₂, 5 min), polymerize 3 h at 37 °C', 3, 4, ['37'], { crit: true, noScale: true }),
      st('sds@8', 'Delipidation: 8% SDS in PBS, pH 7.4 (37 °C, stirred; 4–5 days)', 96, 120, ['37'], { crit: true, noScale: true, typ: 120 }),
      st(['pbs', 'ptx'], 'PBS wash (48 h, 3 changes)', 12, 24, ['RT', '37'], { crit: true, reps: 3, noScale: true, typ: 16 }),
      st('quadrol', 'Decolorization: 25% Quadrol, pH 9 (37 °C, 2 days)', 48, 72, ['37'], { crit: true, noScale: true }),
      st(['pbs', 'ptx'], 'PBS wash (24 h)', 24, 36, ['RT'], { soft: true, noScale: true }), ...LABEL(), ...DYE(),
      st('rims', 'RI matching with RIMS (raised stepwise, one step per day)', 24, 72, ['RT'], { crit: true, rim: true, noScale: true, typ: 72 })] },

  { id: 'se', name: 'Stochastic electrotransport (SE)', family: 'hidrojel', ref: 'Kim et al., 2015, PNAS 112:E6274 (doi:10.1073/pnas.1510133112)', reagents: 'SDS clearing buffer and labeling solutions moved by a rotating electric field (details only in the full text, which was not available when this card was written)',
    pros: 'A rotating electric field disperses highly electromobile molecules (SDS micelles, dyes, antibodies) through fixed, porous tissue without moving the tissue\'s own low-mobility molecules: mouse organs clear completely in 1–3 days and are stained with nuclear dyes, proteins and antibodies within 1 day, without damage.', cons: 'Requires a dedicated SE device; buffer compositions and run settings are in the full text.',
    notSim: 'Only the abstract of this paper was available when this card was written (the full text is not open), so buffers, field settings and times are not simulated rather than guessed. The closest simulated active-transport methods are CLARITY with ETC, ACT-PRESTO and FxClear.',
    suit: SUIT('uygun'), stages: null },

  { id: 'hybrid', name: 'HYBRiD', family: 'hidrojel', ref: 'Nudell et al., 2022, Nat Methods 19:479 (doi:10.1038/s41592-022-01427-0)', rimName: 'EasyIndex (n 1.52) or PROTOS',
    reagents: 'Decalcification (10% EDTA + 15% imidazole), 25% Quadrol, THF series in 25% Quadrol (pH 9), DCM, CLARITY hydrogel (A1P4: 1% acrylamide, 0.125% bis, 4% PFA, 0.025% VA-044), 6% SDS in LiOH–borate (pH 8), PBST, EasyIndex',
    pros: 'Hydrogel-reinforced DISCO: organic delipidation first, then a hydrogel and passive SDS, which together preserve GFP, YFP and tdTomato and give high transparency and protein retention in large, mixed samples: whole newborn and juvenile mice, limbs and an unperfused, virus-infected chest (SARS-CoV-2) imaged without antibody boosting.', cons: 'Slow: a 3-week-old juvenile takes about 6 weeks of passive clearing; adult bodies not yet shown. Many steps.',
    timeNote: '10% EDTA/15% imidazole 4 d at 4 °C → PBS → 25% Quadrol 2–4 d at 37 °C → THF 50/70/80/95/95% in Quadrol at 4 °C → DCM → THF 95→50% → PBST/PBS → A1P4 hydrogel 2–3 d at 4 °C → 37 °C 4 h → 6% SDS at 37 °C (weeks; refresh every 3–4 d) → PBST at 37 °C → EasyIndex 8 h–3 d at 37 °C. Organic steps take 30 min (1 mm slice) to 3 h (juvenile body) each.',
    fp: { gfp: ['ideal', 'GFP and YFP better preserved than with the parent methods.'], tdt: ['ideal', 'tdTomato preserved (uDISCO loses it).'] }, ab: ['uygun', 'Immunostaining after clearing (e.g. conjugated anti-SARS-CoV-2 NP).'],
    suit: SUIT('uygun', { whole_body: ['sinirli', 'Juvenile (2–3 weeks) bodies were cleared passively in about 6 weeks; adult bodies not yet shown.'], rat_brain: ['sinirli', 'Not shown; passive SDS clearing of a rat brain takes months.'], femur: OK('uygun'), brain_slice: OK('uygun'), organoid: ['sinirli', 'Heavy processing for a small sample.'], eye: NO_MEL, adipose: ['sinirli', 'Lipid load is very high.'], human_block: ['sinirli', NO_HUMAN_FP] }),
    stages: [FIX(), st('cubicB', 'Decalcification: 10% EDTA + 15% imidazole (4 °C, 4 days)', 96, 120, ['4'], { only: ['femur', 'whole_body', 'embryo'], req: ['femur', 'whole_body'], crit: true, noScale: true }),
      st('pbs', 'PBS wash', 3, 24, ['RT'], { soft: true }),
      st('quadrol', 'Decolorization: 25% Quadrol (37 °C, 2–4 days)', 48, 96, ['37'], { crit: true }),
      st('pbs', 'PBS wash', 3, 24, ['RT'], { soft: true }),
      ...series('thf9', [50, 70, 80], 'THF in 25% Quadrol, pH 9 (4 °C)', 0.75, 3, ['4', 'RT']),
      st('thf9@100', '95–100% THF (2 changes)', 0.75, 3, ['4', 'RT'], { crit: true, reps: 2 }),
      st('dcm', 'DCM delipidation', 0.75, 3, ['4', 'RT'], { crit: true }),
      st('thf9@100', '95–100% THF (2 changes)', 0.75, 3, ['4', 'RT'], { soft: true, reps: 2 }),
      ...series('thf9', [80, 70, 50], 'THF back to water (4 °C)', 0.75, 3, ['4', 'RT']),
      st(['ptx', 'pbst', 'pbs'], 'PBST, then PBS 3 × 1 h + overnight', 3, 24, ['RT'], { soft: true }),
      st(['hydrogel', 'hydrogelP0'], 'Hydrogel infusion (A1P4, 2–3 days, 4 °C)', 48, 72, ['4'], { crit: true, tempFatal: ['RT', '37', '50', '70'] }),
      st('polymerize', 'Polymerization (37 °C, 4 h)', 3, 6, ['37'], { crit: true, noScale: true }),
      st(['sds@8', 'sds'], 'Passive clearing: 6% SDS in LiOH–borate (37 °C, refresh every 3–4 days)', 168, 672, ['37'], { crit: true }),
      st(['ptx', 'pbst'], 'PBST washes at 37 °C (≥ 3)', 12, 48, ['37', 'RT'], { crit: true, reps: 3 }), ...LABEL(), ...DYE(),
      st(['easyindex', 'rims'], 'RI matching: EasyIndex (37 °C, then RT)', 8, 72, ['37', 'RT'], { crit: true, rim: true })] },

  { id: 'paapss', name: 'PAA/PSS double-network hydrogel', family: 'hidrojel', ref: 'Koda et al., 2019, ACS Omega 4:21083 (doi:10.1021/acsomega.9b02493)', rimName: 'Ethylene glycol (n 1.431)',
    reagents: 'Acrylamide and/or sodium styrenesulfonate (0.56 M), bis-acrylamide/divinylbenzenesulfonate, VA-044, 4% PFA; 4% SDS in 0.8 M borate (pH 8.5); 0.1% Triton X-100; ethylene glycol',
    pros: 'A one-shot double-network hydrogel: the strongly swelling anionic styrenesulfonate network enlarges the pores, so SDS clears embedded tumor slices faster than in a plain polyacrylamide gel.', cons: 'A materials-chemistry study: only 0.7 mm formalin-fixed tumor slices, judged by light transmittance; no fluorescence or antibody data.',
    timeNote: 'Monomer + initiator + PFA 24 h at 4 °C → 37 °C 24 h → remove outer gel → 4% SDS–borate 2 days at 37 °C → 0.1% Triton 2 days at 37 °C → ethylene glycol 1 h.',
    fp: { gfp: ['sinirli', 'Not tested.'], tdt: ['sinirli', 'Not tested.'] }, ab: ['sinirli', 'Not tested.'],
    suit: SUIT(['sinirli', 'Shown only on 0.7 mm tumor slices; the simulator runs it on the nearest sample.'], { femur: ['uygunsuz', 'No decalcification.'], eye: NO_MEL, liver: ['uygunsuz', 'SDS does not remove heme pigment.'] }),
    stages: [st('hydrogelSS', 'PAA/PSS monomer + PFA (24 h, 4 °C)', 24, 48, ['4'], { crit: true, fix: true, tempFatal: ['RT', '37', '50', '70'], noScale: true }),
      st('polymerize', 'Gelation (37 °C, 24 h)', 12, 24, ['37'], { crit: true, noScale: true }),
      st('sds@4', '4% SDS in 0.8 M borate (37 °C, 2 days)', 48, 72, ['37'], { crit: true }),
      st(['pbst', 'ptx'], '0.1% Triton X-100 (37 °C, 2 days)', 16, 24, ['37'], { crit: true, reps: 3 }),
      st('eglycol', 'Ethylene glycol (1 h)', 1, 4, ['RT'], { crit: true, rim: true, noScale: true })] },

  { id: 'hemaaam', name: 'HEMA-AAm co-clearing', family: 'hidrojel', ref: 'Wang et al., 2025, Bio Protoc 15:e5497 (doi:10.21769/BioProtoc.5497)', rimName: 'HEMA-AAm copolymer in antipyrine/TDE (high RI)',
    reagents: 'Lectin–DyLight 594 perfusion, 4% PFA, 2% Triton X-100, blocking and antibody diluents, DAPI, antipyrine + 2,2′-thiodiethanol + water clearing solution, prepolymer (2-hydroxyethyl methacrylate, PEGDA 700, acrylamide, VA-044)',
    pros: 'Solvent-free and fast: stained organs clear in 24 h and are then embedded in a tough, high-RI HEMA–acrylamide copolymer that keeps them still for 3D imaging and can be cryosectioned afterwards; EGFP is kept (heart, liver, spleen, lung, kidney, brain, esophagus, intestine).', cons: 'No real delipidation, so transparency differs between organs. TDE (thiodiglycol) is volatile, irritating and restricted in some countries; humidity must stay below 60%.',
    timeNote: 'Lectin + PFA perfusion → post-fix ≥ 12 h → PBS 3 × 1 h (37 °C) → 2% Triton 24 h → block overnight → primary 1:50 48 h → washes → secondary 1:100 24 h → DAPI 12 h → washes → antipyrine/TDE 24 h at 37 °C → prepolymer + VA-044 in a mold, 37 °C 24 h.',
    fp: { gfp: ['uygun', 'EGFP preserved.'], tdt: ['uygun', 'Not reported to quench.'] }, ab: ['uygun', 'CD31 and perilipin immunostaining before clearing.'],
    suit: SUIT(['sinirli', 'Transparency varies by organ; no delipidation.'], { femur: ['uygunsuz', 'No decalcification.'], eye: NO_MEL, thin_slice: OK('uygun'), brain_slice: OK('uygun') }),
    stages: [FIX(), st('pbs', 'PBS 3 × 1 h (37 °C)', 3, 6, ['37', 'RT'], { soft: true, noScale: true }),
      st('ptx', 'Permeabilization: 2% Triton X-100 (24 h, 37 °C)', 12, 24, ['37'], { label: true, soft: true, minScale: 0.35 }),
      st('block', 'Blocking (overnight, 37 °C)', 12, 24, ['37'], { label: true, soft: true, minScale: 0.35 }),
      st('primary', 'Primary antibody 1:50 (48 h, 37 °C)', 48, 72, ['37'], { label: true, crit: true, minScale: 0.35 }),
      st('pbs', 'PBS 3 × 1 h', 3, 6, ['37', 'RT'], { label: true, soft: true, minScale: 0.35 }),
      st('secondary', 'Secondary antibody 1:100 (24 h, 37 °C)', 24, 48, ['37'], { label: true, crit: true, minScale: 0.35 }),
      st('pbs', 'PBS 3 × 1 h', 3, 6, ['37', 'RT'], { label: true, soft: true, minScale: 0.35 }), ...DYE(),
      st('atptde', 'Clearing: antipyrine/TDE (24 h, 37 °C)', 24, 48, ['37'], { crit: true, noScale: true, tt: { mouse_brain: [24, 48, 48] } }),
      st('hemaaam', 'Embedding: HEMA-AAm prepolymer, polymerized at 37 °C (24 h)', 24, 36, ['37'], { crit: true, rim: true, noScale: true })] },

  { id: 'seestar', name: 'See-Star', family: 'hidrojel', ref: 'Clarke et al., 2024, EvoDevo 15:8 (doi:10.1186/s13227-024-00228-0)', rimName: 'Sucrose / urea / Quadrol mounting solution (CUBIC-mount type)',
    reagents: '4% PFA + 30% acrylamide in 3× PBS, gelation solution (4% acrylamide + 0.25% VA-044), decalcification solution (500 mM EDTA, 200 mM NaCl, 50 mM Tris pH 8.5), clearing solution (200 mM SDS, 200 mM NaCl, 50 mM Tris pH 8.5), blocking and antibodies at 4 °C, sucrose–urea–Quadrol mounting',
    pros: 'Clears large, opaque, heavily calcified marine invertebrates (juvenile and adult sea stars and sea urchins): a high-acrylamide fixation holds the tissue together through decalcification and SDS, giving the deepest imaging of the methods tested; immunostaining and HCR in situ work.', cons: 'Built for echinoderms; heavy calcification may need 55 °C. Not tested on mammalian tissue.',
    timeNote: 'PFA + 30% acrylamide overnight at 4 °C → wash → gelation solution overnight at 4 °C → 37 °C 2 h → EDTA solution at 37 °C 1–3 d (55 °C if heavily calcified) → SDS solution at 37 °C 1–3 d → antibodies 24–48 h at 4 °C → secondary overnight at 4 °C → mounting solution.',
    fp: { gfp: ['sinirli', 'Not tested.'], tdt: ['sinirli', 'Not tested.'] }, ab: ['uygun', 'Immunostaining and HCR in situ after clearing.'],
    suit: SUIT(['uygunsuz', 'Developed for calcified marine invertebrates.'], { femur: ['sinirli', 'Calcified tissue, but the protocol was built for echinoderms; the simulator runs it on the mouse femur.'] }),
    stages: [st('seestarfix', 'Fixation: 4% PFA + 30% acrylamide in 3× PBS (overnight, 4 °C)', 12, 24, ['4'], { crit: true, fix: true, noScale: true }),
      st('pbs', 'PBS wash', 1, 6, ['RT', '4'], { soft: true }),
      st('hydrogelP0', 'Gelation solution (4% acrylamide + 0.25% VA-044, overnight 4 °C)', 12, 24, ['4'], { crit: true, tempFatal: ['RT', '37', '50', '70'] }),
      st('polymerize', 'Gelation (37 °C, 2 h)', 2, 4, ['37'], { crit: true, noScale: true }),
      st('edta', 'Decalcification: 500 mM EDTA, 200 mM NaCl, 50 mM Tris pH 8.5 (37 °C)', 24, 72, ['37', '50'], { crit: true, noScale: true }),
      st(['sds@4', 'sds'], 'Clearing: 200 mM SDS, 200 mM NaCl, 50 mM Tris pH 8.5 (37 °C)', 24, 72, ['37', '50'], { crit: true, noScale: true }),
      st(['pbs', 'ptx', 'pbst'], 'Wash (≥ 3 changes)', 6, 24, ['RT'], { crit: true, reps: 3 }),
      st('block', 'Blocking (4 °C)', 12, 24, ['4'], { label: true, soft: true, noScale: true }),
      st('primary', 'Primary antibody (24–48 h, 4 °C)', 24, 48, ['4'], { label: true, crit: true, noScale: true }),
      st('pbst', 'PBST wash', 6, 12, ['RT', '4'], { label: true, soft: true, noScale: true }),
      st('secondary', 'Secondary antibody + DAPI (overnight, 4 °C)', 12, 24, ['4'], { label: true, crit: true, noScale: true }),
      st('pbst', 'PBST wash', 6, 12, ['RT', '4'], { label: true, soft: true, noScale: true }), ...DYE(),
      st('cubicmount', 'Mounting solution (sucrose / urea / Quadrol)', 12, 48, ['RT'], { crit: true, rim: true })] },

  { id: 'ufeci', name: 'Ultrafast organ immunolabeling (ECi/PEGM)', family: 'hidrofobik', ref: 'Ding, Liu, Chen and Kusumbe, 2026, STAR Protoc 7:104623 (doi:10.1016/j.xpro.2026.104623)', rimName: '80% ECi + 20% PEGM; imaged in ECi',
    reagents: 'Fixative (4% PFA + 0.05% glutaraldehyde), ethanol series, 1.5% H₂O₂ in ethanol, antigen-retrieval solution (25% urea, 15% glycerol, 7% Triton X-100), 0.2% collagenase A, 2% FBS in PBS, blocking buffer (10% donkey serum, 10% DMSO, 0.5% Triton X-100), antibody buffer (2% donkey serum, 10% DMSO, 0.5% Triton X-100), washing buffer (2% donkey serum, 0.5% Triton X-100), ECi, PEGM',
    pros: 'Whole soft organs stained and cleared in 2–2.5 days: ethanol/H₂O₂ bleaching, urea/glycerol antigen retrieval, a 30 min collagenase digestion, antibodies for 14–16 h (primary) and 6–8 h (secondary) at 37 °C, then ethanol and ECi/PEGM. Shown on mouse lung, testis, tongue, lacrimal and submandibular gland and kidney, and on a human buccal-mucosa carcinoma; staining stayed even through a 4.36 mm testis. No delipidation step.',
    cons: 'Soft organs only (the decalcification step of the bone version was removed). Organ-specific times are given for organs up to about 2 cm; larger samples need longer. Collagenase must not exceed 30 min. The listed amounts do not always give the stated concentrations: 25 g urea, 15 mL glycerol and 15 mL Triton X-100 in 70 mL water are not 25%, 15% and 7%, and 50 µL of the 25% glutaraldehyde stock per 100 mL gives 0.0125%, not 0.05%. Relies on light-sheet imaging.',
    timeNote: 'Fixation 3 h at 4 °C · PBS 3 × 5 min · ethanol 50, 80, 100% (twice) 30 min each at 4 °C · 1.5% H₂O₂ in ethanol up to 3 h at 4 °C in the dark · ethanol 100, 80, 50% 30 min each · antigen retrieval 6–12 h at 4 °C (kidney 10 h, heart and brain 12 h, liver and spleen 9 h) · 0.2% collagenase A ≤ 30 min at 37 °C · 2% FBS 2 × 5 min · blocking 20 min at 37 °C · primary 14–16 h at 37 °C (kidney, heart and brain 16 h, liver 15 h) · washes 3 h · secondary 6–8 h · washes 3 h · ethanol 30, 50, 80% 30 min each, 100% 1 h (2 changes) · ECi 2 × 10 min · 80% ECi + 20% PEGM 100 min at 25 °C.',
    notSim: 'The published times (ethanol steps of 30 min, antibodies for 14–16 h and 6–8 h at 37 °C on whole organs) are much shorter than the simulator\'s diffusion model allows for organs a few millimetres thick. A run here would report incomplete dehydration and weak staining in the core, which would reflect the simplified model rather than the protocol. 2ECi and iDISCO+ are the simulated ethanol/ECi and immunolabeling methods.',
    suit: SUIT('uygun'), stages: null },

  { id: 'phcs', name: 'MXDA/glucose eutectogel (PHCS)', family: 'hidrojel', ref: 'Ouyang et al., 2025, Colloids Surf B 245:114262 (doi:10.1016/j.colsurfb.2024.114262)', reagents: 'A deep eutectic solvent of glucose and m-xylylenediamine (MXDA) that forms a supramolecular eutectogel',
    catNote: 'Grouped with hydrogel methods: the tissue is cleared by turning it into a gel (eutectogel).',
    pros: 'A passive hydrogel clearing system (PHCS): a deep eutectic solvent of glucose and m-xylylenediamine (MXDA) forms a supramolecular eutectogel, and the tissue is cleared in a single gelation step.', cons: 'Only the abstract was available, so the eutectogel recipe, temperatures and times are not given here.',
    notSim: 'Only the abstract was available when this card was written (no open full text), so the eutectogel recipe and times are not simulated rather than guessed. MACS (MXDA) and MAX are the simulated MXDA-based methods.',
    suit: SUIT('uygun'), stages: null },
];
const PROTO = Object.fromEntries(PROTOCOLS.map(p => [p.id, p]));
const SIM = PROTOCOLS.filter(p => p.stages);
const FAMILIES = [
  { id: 'hidrofobik', name: 'Hydrophobic techniques', desc: 'The tissue is fully dehydrated and lipids are removed with organic solvents. Practical with large-chamber light-sheet microscopes, inexpensive and very high transparency; toxic solvents, XFP loss and ultrastructural damage may occur.' },
  { id: 'hidrofilik', name: 'Hydrophilic techniques', desc: 'Solutions made with water-soluble compounds. Endogenous FP is well preserved and toxicity is low; transparency is usually lower and the protocol may need adapting to the sample.' },
  { id: 'hidrojel', name: 'Hydrogel-based techniques', desc: 'The tissue is supported by a gel mesh; structure and biomolecules such as RNA are preserved. Compatible with accelerated transport; RI solutions can be expensive and samples may be less stable in the imaging solution.' },
];
const SUIT_RANK = { ideal: 0, uygun: 1, sinirli: 2, uygunsuz: 3 };
const SUIT_LABEL = { ideal: 'Ideal', uygun: 'Suitable', sinirli: 'Limited', uygunsuz: 'Unsuitable' };
const fpCompat = (P, type) => (P.fp && (P.fp[type] || P.fp.gfp)) || ['uygun', ''];

/* ---------- Method selection flowchart (adapted from Molbay et al., 2021, Figure 5) ---------- */
function goalOk(p, ctx) {
  if (p.requiresFP && ctx.goal !== 'fp') return false;
  if (ctx.goal === 'ab') return p.ab[0] !== 'uygunsuz';
  if (ctx.goal === 'rna') return !!p.rna && p.rna[0] !== 'uygunsuz';
  if (ctx.goal === 'nuc') return !(p.nuc && p.nuc[0] === 'uygunsuz');
  if (ctx.goal === 'fp') return fpCompat(p, ctx.opts.fpType || 'gfp')[0] !== 'uygunsuz';
  return true;
}
function flowchart(ctx) {
  const path = []; let rec = [];
  const human = ctx.tissue.species === 'insan';
  path.push({ q: 'Human sample?', a: human ? 'Yes' : 'No' });
  if (human) {
    path.push({ q: 'Antibody labeling of a whole organ or tissue piece', a: ctx.goal === 'ab' ? 'Yes' : 'Small dyes (lectin, dextran, PI) and/or' });
    rec = ['shanel', 'idisco', 'idiscoplus', '3disco'];
  } else {
    path.push({ q: 'Animal sample (mouse, rat, pig)', a: 'Yes' });
    const fp = ctx.goal === 'fp';
    path.push({ q: 'Will the endogenous fluorescent signal be imaged directly?', a: fp ? 'Yes' : 'No' });
    if (fp) {
      const boost = ctx.opts.boost !== false;
      path.push({ q: 'Can the signal be boosted? (GFP, RFP)', a: boost ? 'Yes' : 'No' });
      if (boost) {
        const high = ctx.opts.expr !== 'low';
        path.push({ q: 'Is gene expression high?', a: high ? 'Yes' : 'No' });
        rec = high ? ['vdisco', 'macs'] : ['idisco', 'idiscoplus', 'idiscoMF', 'macs'];
        if (!high) path.push({ q: 'Result', a: 'Immunolabeling with anti-GFP / anti-RFP' });
      } else rec = ['udisco', 'fdisco', 'sdisco', 'macs'];
    } else if (ctx.goal === 'rna') {
      path.push({ q: 'RNA in situ (HCR) in an intact organ', a: 'Yes (not in the original flowchart; TRISCO, Li et al., 2026)' });
      rec = ['trisco'];
    } else if (ctx.goal === 'ab') {
      path.push({ q: 'Antibody labeling', a: 'Yes' });
      rec = ['shanel', 'idisco', 'idiscoplus', 'idiscoMF', 'wilddisco', 'macs', 'macsdeep'];
    } else {
      path.push({ q: 'Small dyes (lectin, dextran, PI, etc.)', a: ctx.goal === 'nuc' ? 'Yes' : 'Clearing only' });
      rec = [];
    }
  }
  // best-rated first; methods rated unsuitable for this tissue are not recommended
  const rank = id => SUIT_RANK[suitFor(PROTO[id], ctx.tissue)[0]];
  const all = rec;
  rec = all.filter(id => rank(id) < 3).sort((a, b) => rank(a) - rank(b));
  // nothing on this branch is rated better than limited: also name the methods rated ideal or suitable for the tissue
  const alt = all.length && !rec.some(id => rank(id) < 2) ? SIM.filter(p => rank(p.id) < 2 && goalOk(p, ctx)).sort((a, b) => rank(a.id) - rank(b.id)).map(p => p.id) : [];
  return { path, rec, alt, none: all.length > 0 && !rec.length && !alt.length };
}

/* ---------- Alignment ---------- */
const NEUTRAL = new Set(['pbs', 'ptx', 'pbst', 'ptwh', 'dh2o', 'pbsazide', 'vwash', 'macsAb', 'macsDeepAb', 'pbstw']);
const isNeutral = b => NEUTRAL.has(b) || !!(R[b] && R[b].custom && R[b].wash);
const RNA_STEPS = new Set(['fawash', 'hybbuf', 'ampbuf', 'ssct', 'trishcl', 'hcrprobe', 'hcramp']);
const tokenOf = s => s.rid + (s.conc != null ? '@' + s.conc : '');
const accepts = (stg, tok) => stg.acc.includes(tok) || stg.acc.includes(tok.split('@')[0]);
function stageStatus(stg, ctx) {
  if (stg.only && !stg.only.includes(ctx.tissue.id)) return 'na';
  if (stg.req && stg.req.includes(ctx.tissue.id)) return 'req';
  if (stg.fix && ctx.tissue.prefixed) return 'opt';
  if (stg.rnaLabel) return ctx.goal === 'rna' ? 'req' : 'na';
  if (stg.label) return ctx.goal === 'ab' ? 'req' : 'opt';
  if (stg.dye) return ctx.goal === 'nuc' ? 'req' : 'opt';
  if (stg.opt) return 'opt';
  return 'req';
}
function align(proto, steps, ctx, partial) {
  const stg = proto.stages.map(s => Object.assign({}, s, { status: stageStatus(s, ctx) }));
  const toks = steps.map(tokenOf);
  const n = toks.length, m = stg.length, INF = 1e9;
  const N = (n + 1) * (m + 1) * 2;
  const D = new Float64Array(N).fill(INF), P = new Int32Array(N).fill(-1), C = new Int8Array(N);
  const id = (i, j, k) => (i * (m + 1) + j) * 2 + k;
  D[0] = 0;
  const relax = (from, i, j, k, v, code) => { const t = id(i, j, k); if (v < D[t] - 1e-9) { D[t] = v; P[t] = from; C[t] = code; } };
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) for (let k = 0; k < 2; k++) {
    const f = id(i, j, k), cur = D[f]; if (cur >= INF) continue;
    if (j < m) { const s = stg[j]; relax(f, i, j + 1, 0, cur + (s.status === 'req' ? (s.soft ? 1.5 : 5) : 0), 1); }
    if (i < n) {
      const tk = toks[i];
      if (j < m && accepts(stg[j], tk)) relax(f, i + 1, j + 1, 1, cur + (stg[j].status === 'na' ? 6 : 0), 2);
      if (k === 1 && j > 0 && accepts(stg[j - 1], tk)) relax(f, i + 1, j, 1, cur + 0.05, 3);
      relax(f, i + 1, j, k, cur + (isNeutral(tk.split('@')[0]) ? 0.3 : 4), 4);
    }
  }
  let best = -1, bc = INF;
  if (partial) { for (let j = 0; j <= m; j++) for (let k = 0; k < 2; k++) { const v = D[id(n, j, k)]; if (v < bc - 1e-9) { bc = v; best = id(n, j, k); } } }
  else for (let k = 0; k < 2; k++) { const v = D[id(n, m, k)]; if (v < bc) { bc = v; best = id(n, m, k); } }
  const matches = stg.map(() => []); const inserted = [];
  let cur = best;
  const endJ = Math.floor(best / 2) % (m + 1);
  while (cur > 0) {
    const code = C[cur]; const prev = P[cur];
    const i = Math.floor(cur / 2 / (m + 1)), j = Math.floor(cur / 2) % (m + 1);
    if (code === 2 || code === 3) matches[j - 1].unshift(i - 1);
    else if (code === 4) inserted.unshift(i - 1);
    cur = prev;
  }
  return { proto, stg, cost: bc, matches, inserted, endJ, toks };
}
function suitFor(P, tis) {
  const b = (P.suit && P.suit[tis.id]) || ['uygun'];
  if (!tis.base || SLICES.includes(tis.id)) return b;
  if (tis.id === 'eye' && !tis.mel && b[0] === 'uygunsuz' && /melanin/i.test(b[1] || '')) return ['sinirli', 'Albino rat eyes contain no melanin, so the melanin problem does not apply; the rat eye was not tested in the source papers and the simulator scales the times.'];
  if (b[0] === 'uygunsuz' || b[0] === 'sinirli') return b;
  if (tis.id === 'cerebellum') { const rb = (P.suit && P.suit.rat_brain) || ['uygun']; if (rb[0] === 'ideal' || rb[0] === 'uygun') return ['uygun', 'Whole rat brains, which include the cerebellum, were cleared with this method; the simulator scales the times to the rat cerebellum.']; }
  return ['sinirli', `Shown on mouse tissue; the rat ${TISSUE[tis.id].name.toLocaleLowerCase('en')} was not tested in the source papers, so the simulator scales the times to its size.`];
}
const suitOf = (p, ctx) => suitFor(p, ctx.tissue)[0];
// protocols that share the same reagent chain are told apart by their times (ACT 6 h ETC vs CLARITY days)
function misfit(a, steps, ctx) {
  let x = 0;
  a.stg.forEach((s, j) => {
    const mt = a.matches[j]; if (!mt.length || s.status === 'na') return;
    const tt = stageTTt(s, ctx.tissue); const base = steps[mt[0]].rid;
    const win = tt || (s.times && s.times[base]) || [s.min, s.max];
    const sc = tt || s.noScale ? 1 : Math.max(ctx.tissue.ts, s.minScale || 0);
    const tot = mt.reduce((q, i) => q + steps[i].t * (steps[i].reps || 1), 0);
    if (tot < Math.min(win[0] * sc, s.tmax || Infinity) * 0.4) x += 0.03;
    else if (win[1] && tot > win[1] * sc * 4) x += 0.02;
  });
  return x;
}
function bestAlignment(steps, ctx) {
  let best = null;
  const sonic = steps.some(s => s.sonic);
  for (const p of SIM) {
    const a = align(p, steps, ctx, false);
    a.suit = suitOf(p, ctx);
    const rimHit = a.stg.some((s, j) => s.rim && a.matches[j].length);
    a.key = a.cost + SUIT_RANK[a.suit] * 0.01 + (a.suit === 'uygunsuz' ? 0.2 : 0) - (rimHit ? 5 : 0) + misfit(a, steps, ctx) + (p.sonic ? (sonic ? -0.5 : 0.5) : 0);
    if (!best || a.key < best.key) best = a;
  }
  return best;
}
function rankProtocols(steps, ctx) {
  return SIM.map(p => { const a = align(p, steps, ctx, true); a.suit = suitOf(p, ctx); return a; })
    .sort((x, y) => (x.cost - y.cost) || (SUIT_RANK[x.suit] - SUIT_RANK[y.suit]));
}

/* ---------- Formatting ---------- */
function fmtH(h) {
  if (h == null) return 'n/a';
  if (h < 1) return Math.round(h * 60) + ' min';
  if (h < 48) return (Math.round(h * 10) / 10).toString() + ' h';
  const d = h / 24; return (Math.round(d * 10) / 10).toString() + ' days';
}
function fmtTotal(h) {
  if (h < 24) return fmtH(h);
  const tot = Math.round(h), d = Math.floor(tot / 24), rh = tot - d * 24;
  return `${d} d${rh ? ' ' + rh + ' h' : ''}`;
}

/* ---------- Panel analysis ---------- */
function chConflict(a, b) {
  if (a.ch === b.ch) return 'fatal';
  const pair = [a.ch, b.ch].sort().join('-');
  if (pair === '561-594') {
    const ids = [a.fid, b.fid];
    if (ids.includes('af568') || (ids.includes('pi') && ids.includes('af594'))) return 'fatal';
    return 'warn';
  }
  return null;
}
function panelAnalysis(S, ctx) {
  const out = { fatal: [], warn: [], good: [], info: [], channels: [] };
  const tis = ctx.tissue; const fpType = ctx.opts.fpType || 'gfp';
  const prims = [], secs = [], dyes = [], nbs = [], probes = [], amps = [];
  S.abs.forEach(a => a.entries.forEach(en => {
    const base = { idx: a.idx, pen: a.pen, health: a.health, block: a.block, meohPrior: a.meohPrior || 0 };
    if (a.kind === 'primary') prims.push(Object.assign(base, en));
    else if (a.kind === 'secondary') secs.push(Object.assign(base, en));
    else if (a.kind === 'nanobody') nbs.push(Object.assign(base, en));
    else if (a.kind === 'probe') probes.push(Object.assign(base, en));
    else if (a.kind === 'amp') amps.push(Object.assign(base, en));
    else dyes.push(Object.assign(base, en));
  }));
  for (const p of probes) {
    const t = RNA[p.rna]; if (!t) continue;
    const dets = amps.filter(a => a.init === p.init && a.idx > p.idx);
    if (!dets.length) out.fatal.push(amps.some(a => a.init === p.init) ? `${t.name}: the ${p.init} amplifier was added before the probes and could not bind.` : `${t.name} (${p.init} probes) has no ${p.init} amplifier: this transcript cannot be imaged.`);
    const inT = t.where.includes(tis.id);
    if (!inT) out.warn.push(`${t.name} (${t.desc}) is not expected in the ${tis.name.toLocaleLowerCase('en')}; no specific signal.`);
    for (const d of dets) {
      const f = FLUOR[d.fluor];
      out.channels.push({ label: `${t.name} mRNA`, target: 'rna-' + p.rna, fid: d.fluor, fname: f.name, ch: f.ch, pen: { e: Math.min(p.pen.e, d.pen.e), c: Math.min(p.pen.c, d.pen.c) }, health: d.health, inTissue: inT, pattern: t.pattern, rna: true });
    }
  }
  const byInit = {};
  probes.forEach(p => { (byInit[p.init] = byInit[p.init] || new Set()).add(p.rna); });
  for (const i in byInit) if (byInit[i].size > 1) {
    out.fatal.push(`${[...byInit[i]].map(x => RNA[x].name).join(' and ')} probes carry the same initiator (${i}): one amplifier labels both and the transcripts cannot be separated.`);
    out.channels.forEach(ch => { if (ch.rna && probes.find(p => 'rna-' + p.rna === ch.target && p.init === i)) ch.mixed = true; });
  }
  for (const a of amps) if (!probes.some(p => p.init === a.init && p.idx < a.idx)) out.warn.push(`No probe set carries initiator ${a.init} for the ${FLUOR[a.fluor].name} amplifier: it only adds background.`);
  const hostOf = h => HOSTS[h] || h;
  const inTissue = t => t.fpBoost ? (ctx.goal === 'fp' && fpType === t.fpBoost) : t.where.includes(tis.id);
  for (const p of prims) {
    const t = TARGET[p.target];
    const dets = secs.filter(s => sameIg(s.anti, p.host) && s.idx > p.idx);
    if (dets.length && !dets.some(s => s.anti === p.host)) out.warn.push(`${t.name} (${hostOf(p.host).toLowerCase()} primary) is detected only through the cross-reaction of the anti-${hostOf(dets[0].anti).toLowerCase()} secondary (goat and sheep IgG are closely related); an anti-${hostOf(p.host).toLowerCase()} secondary is the matched choice.`);
    const early = secs.filter(s => sameIg(s.anti, p.host) && s.idx < p.idx);
    if (early.length && !dets.length) out.fatal.push(`${t.name}: the anti-${hostOf(p.host).toLowerCase()} secondary was added before the primary and could not recognize it.`);
    else if (!dets.length) out.fatal.push(`${t.name} (${hostOf(p.host)} primary) has no anti-${hostOf(p.host).toLowerCase()} secondary: this target cannot be imaged.`);
    if (!inTissue(t)) out.warn.push(t.fpBoost ? `${t.name}: the tissue does not express ${t.fpBoost === 'gfp' ? 'GFP' : 'tdTomato'}.` : `${t.name} is not an expected target in this tissue (${t.desc}); no specific signal.`);
    if (tis.species && p.host === tis.species) out.fatal.push(`Host restriction: a ${hostOf(p.host).toLowerCase()} primary was used for ${t.name} on ${hostOf(tis.species).toLowerCase()} tissue; the anti-${hostOf(p.host).toLowerCase()} secondary also binds endogenous IgG in the tissue (iDISCO+ bench protocol, Dec 2016: it binds the endogenous IgG in the vasculature).`);
    else if ((p.host === 'sican' && tis.species === 'fare') || (p.host === 'fare' && tis.species === 'sican')) out.info.push(`${t.name}: ${hostOf(p.host).toLowerCase()} primary on ${hostOf(tis.species).toLowerCase()} tissue; rat and mouse IgG are very similar, so the anti-${hostOf(p.host).toLowerCase()} secondary can also bind IgG in the tissue. Choose a secondary cross-adsorbed against ${hostOf(tis.species).toLowerCase()} serum.`);
    if (p.meohPrior > 0.5 && !p.meohSens && p.meohTested === false) out.warn.push(`${t.name}: the antibody was not validated for methanol (incubate a 20 µm PFA section in 100% methanol for ≥ 3 h, then stain; a section without methanol is the positive control).`);
    if (p.meohPrior > 0.5 && p.meohSens) out.fatal.push(`${t.name}: the antibody lost signal in the methanol validation test, but a methanol pretreatment was applied before labeling. Use the methanol-free protocol or an alternative antibody.`);
    for (const d of dets) {
      const f = FLUOR[d.fluor];
      out.channels.push({ label: t.name, target: p.target, fid: d.fluor, fname: f.name, ch: f.ch, pen: { e: Math.min(p.pen.e, d.pen.e), c: Math.min(p.pen.c, d.pen.c) }, health: d.health,
        inTissue: inTissue(t), pattern: (t.patternBy && t.patternBy[tis.id]) || t.pattern, boost: t.fpBoost || null, meohLoss: p.meohPrior > 0.5 && p.meohSens });
    }
  }
  const byHost = {};
  prims.forEach(p => { (byHost[igFam(p.host)] = byHost[igFam(p.host)] || new Set()).add(p.target); });
  for (const h in byHost) if (byHost[h].size > 1 && secs.some(s => igFam(s.anti) === h)) {
    const names = [...byHost[h]].map(x => TARGET[x].name).join(' and ');
    const hs = [...new Set(prims.filter(p => igFam(p.host) === h).map(p => p.host))];
    out.fatal.push(hs.length > 1 ? `The ${names} primaries were raised in goat and sheep: the two IgGs cross-react, so anti-goat and anti-sheep secondaries bind both and the signals cannot be separated.`
      : `The ${names} primaries were raised in the same species (${hostOf(h).toLowerCase()}): the anti-${hostOf(h).toLowerCase()} secondary binds both, so the signals cannot be separated.`);
    out.channels.forEach(ch => { if (prims.find(p => p.target === ch.target && igFam(p.host) === h)) ch.mixed = true; });
  }
  for (const s of secs) {
    const hit = secs.find(o => o !== s && sameIg(o.anti, s.raised));
    if (hit) out.fatal.push(`A secondary raised in ${RAISED[s.raised].toLowerCase()} (anti-${hostOf(s.anti).toLowerCase()}) is recognized by the anti-${hostOf(hit.anti).toLowerCase()} secondary: cross-reaction, false colocalization.`);
    if (!prims.some(p => p.host === s.anti && p.idx < s.idx)) out.warn.push(`No matching primary for the anti-${hostOf(s.anti).toLowerCase()} secondary (${FLUOR[s.fluor].name}): it only adds background.`);
  }
  for (const nb of nbs) {
    const N = NB[nb.nb] || NB[nb.fp === 'tdt' ? 'rba647n' : 'gba647n']; const F = FLUOR[N.fid];
    const ok = ctx.goal === 'fp' && N.fp === fpType;
    if (!ok) out.fatal.push(`No fluorescent protein in the tissue for the nanobody (anti-${N.fp === 'gfp' ? 'GFP' : 'RFP'}).`);
    if (N.k < 0.5) out.warn.push(`${N.name}: ${N.note} An Atto 647N or Alexa Fluor 647 booster gives a far brighter signal.`);
    else if (N.pen < 1) out.info.push(`${N.name}: ${N.note}`);
    out.channels.push({ label: `${N.fp === 'gfp' ? 'GFP' : 'tdTomato'} (nanobody-boosted)`, target: 'nb-' + N.fp, fid: N.fid, fname: F.name, ch: F.ch, pen: { e: nb.pen.e, c: nb.pen.c * N.pen }, health: Math.min(1, nb.health * N.k), inTissue: ok, pattern: 'neurons', boost: N.fp });
  }
  if (ctx.goal === 'fp') { const F = FPS[fpType]; out.channels.push({ label: F.name, target: fpType, fid: fpType, fname: F.name, ch: F.ch, pen: { e: 1, c: 1 }, health: S.fp, inTissue: true, pattern: 'neurons', fp: true }); }
  for (const d of dyes) {
    const f = FLUOR[d.dye];
    let okT = !(f.vascular && tis.id === 'organoid');
    if (!okT) out.warn.push(`${f.name}: organoids have no vessels; a vascular dye gives no signal.`);
    if (f.calcium && !tis.ca) { okT = false; out.warn.push(`${f.name} stains calcium deposits; this tissue has no mineralized matrix.`); }
    let health = d.health;
    if (f.lipophilic) {
      const lipLeft = 0.4 * S.zones.e.lip + 0.6 * S.zones.c.lip;
      health *= clamp(lipLeft / 0.6);
      if (lipLeft < 0.4) out.warn.push(`${f.name} labels membranes; delipidation removed ${Math.round((1 - lipLeft) * 100)}% of the lipid, so the tracer is lost. Lipid-preserving clearing (MACS, FRUIT, SeeDB2, ClearT2) is needed.`);
    }
    out.channels.push({ label: f.name, target: 'dye-' + d.dye, fid: d.dye, fname: f.name, ch: f.ch, pen: d.pen, health, inTissue: okT, pattern: f.pattern, dye: true });
  }
  const chs = out.channels;
  for (let i = 0; i < chs.length; i++) for (let j = i + 1; j < chs.length; j++) {
    const a = chs[i], b = chs[j]; if (a.target === b.target && a.fid === b.fid) continue;
    if (a.fp && b.boost || b.fp && a.boost) continue; // a booster labels the same structure
    const cf = chConflict(a, b);
    if (cf === 'fatal') {
      a.clash = b.clash = true;
      out.fatal.push(a.fid === b.fid ? `${a.label} and ${b.label} were labeled with the same fluorophore (${a.fname}): both signals fall in one channel and the images cannot be separated.`
        : `${a.label} (${a.fname}) and ${b.label} (${b.fname}) are in the same/overlapping channel (${CH_NAME[a.ch]}): the images cannot be separated.`);
    } else if (cf === 'warn') out.warn.push(`Spectral bleed-through between ${a.label} (${a.fname}) and ${b.label} (${b.fname}): separate laser/filter sets and single-stain controls are needed.`);
  }
  chs.forEach(c => {
    if (c.ch === '488' && !c.fp && !c.dye && !c.rna) out.warn.push(`${c.fname} for ${c.label}: 488 nm autofluorescence is high in thick tissue; far-red fluorophores are preferred.`);
    if (tis.lipofuscin && (c.ch === '488' || c.ch === '561') && !c.fp) out.warn.push(`${c.label}: lipofuscin autofluorescence in human tissue contaminates the ${CH_NAME[c.ch]} channel.`);
    if (c.ch === '785') out.warn.push(`${c.fname} needs a 785 nm laser and an NIR detector on the light-sheet system.`);
    if (c.ch === '405' && tis.L > 1.2) out.warn.push('DAPI/405 nm: short wavelengths scatter more in thick tissue and the dye penetrates poorly.');
  });
  if (S.flags.aggregates) out.warn.push('Unfiltered secondary: antibody aggregates create punctate false signal.');
  if (ctx.goal === 'ab' && !chs.some(c => !c.fp && !c.dye && !c.boost && !c.rna)) out.fatal.push('No imageable antibody signal: no primary + matching secondary pair was set up.');
  if (ctx.goal === 'rna' && !chs.some(c => c.rna)) out.fatal.push('No RNA signal: in situ HCR needs a probe set and an amplifier with the same initiator.');
  if (ctx.goal === 'nuc' && !dyes.length) out.fatal.push('The goal was small-dye labeling, but no dye was applied.');
  return out;
}

/* ---------- Evaluation ---------- */
const MISUSE = {
  edta: ctx => ctx.tissue.ca ? null : 'This tissue is not calcified; decalcification belongs to bone protocols.',
  formic: ctx => ctx.tissue.ca ? 'Formic acid is fast but damages epitopes and morphology; validated bone protocols use EDTA.' : 'This tissue is not calcified; acid decalcification is unnecessary and harmful.',
  glycerol: () => '80% glycerol is not part of a defined clearing protocol; its RI (≈1.44) does not fully match delipidated tissue.',
  h2o2aq: ctx => ctx.tissue.mel ? null : 'Aqueous H₂O₂ + light/heat is for melanin bleaching; this tissue has no melanin, so it causes needless antigen loss.',
};
function sdsWashCheck(steps) {
  const issues = [];
  for (let i = 0; i < steps.length; i++) {
    const r = R[steps[i].rid];
    if (!(r.sds || steps[i].rid === 'etc' || steps[i].rid === 'etcfx')) continue;
    if (steps[i + 1] && (R[steps[i + 1].rid].sds || steps[i + 1].rid === 'etc' || steps[i + 1].rid === 'etcfx')) continue;
    let reps = 0, j = i + 1;
    while (j < steps.length && R[steps[j].rid].wash) { if (steps[j].t >= 0.9) reps += steps[j].reps || 1; j++; }
    if (j < steps.length && reps < 3) issues.push(`#${i + 1} the 3 × 1 h PBS wash after SDS was not done (${reps} changes): SDS residue forms foam and precipitate.`);
  }
  return issues;
}
function evaluate(S, steps, ctx) {
  const fatal = [], warn = [], good = [], info = [];
  const safety = S.safety.map(x => `#${x.step}: ${x.text}`);
  const m = metrics(S);
  if (steps.length < 2) fatal.push('No protocol applied: at least fixation and RI matching are needed.');
  const al = bestAlignment(steps, ctx);
  const P = al.proto;
  const suit = suitFor(P, ctx.tissue);
  const critStages = al.stg.filter(s => s.status === 'req' && s.crit && !s.fix);
  const critMatched = critStages.filter(s => al.matches[al.stg.indexOf(s)].length).length;
  const recognized = critStages.length > 0 && critMatched / critStages.length >= 0.5;
  if (!recognized) fatal.push(`The applied steps do not form a defined clearing protocol. The closest method is ${P.name}; only ${critMatched}/${critStages.length} of its critical steps were applied.`);
  else if (suit[0] === 'uygunsuz') fatal.push(`${P.name} is not suitable for this tissue: ${suit[1]}`);
  else if (suit[0] === 'sinirli') warn.push(`${P.name} is only of limited suitability for this tissue: ${suit[1]}`);
  else good.push(`${P.name} is ${suit[0] === 'ideal' ? 'an ideal' : 'a suitable'} method for the ${ctx.tissue.name.toLocaleLowerCase('en')}.`);
  if (recognized) {
    if (ctx.goal === 'fp') {
      const fc = fpCompat(P, ctx.opts.fpType || 'gfp');
      const pa = panelAnalysis(S, ctx);
      const boosted = pa.channels.some(c => c.boost && c.inTissue && !c.clash && !c.mixed && (0.4 * c.pen.e + 0.6 * c.pen.c) > 0.4);
      if (fc[0] === 'uygunsuz') { if (boosted) info.push(`Endogenous fluorescence is quenched in this method (${fc[1]}); the signal was boosted by anti-${(ctx.opts.fpType || 'gfp') === 'gfp' ? 'GFP' : 'RFP'} immunolabeling or a nanobody (the selection-flowchart route).`); else fatal.push(`The goal was endogenous fluorescence: ${fc[1]}`); }
      else if (fc[0] === 'sinirli' && !boosted) warn.push(fc[1]);
    }
    if (ctx.goal === 'ab') { if (P.ab[0] === 'uygunsuz') fatal.push(`Immunolabeling: ${P.ab[1]}`); else if (P.ab[0] === 'sinirli') warn.push(`Immunolabeling: ${P.ab[1]}`); }
    if (ctx.goal === 'nuc' && P.nuc && P.nuc[0] === 'uygunsuz') fatal.push(`Small dye: ${P.nuc[1]}`);
    if (ctx.goal === 'rna') { const rs = P.rna || ['sinirli', 'Whole-organ RNA in situ HCR has not been validated with this clearing method.']; if (rs[0] === 'uygunsuz') fatal.push(`RNA in situ: ${rs[1]}`); else if (rs[0] === 'sinirli') warn.push(`RNA in situ: ${rs[1]}`); }
    if (P.requiresFP && ctx.goal !== 'fp') fatal.push(`${P.name} is for boosting an endogenous fluorescent protein with nanobodies; this experiment has no XFP.`);
    if (P.labelAlways && ctx.goal !== 'ab') warn.push(`${P.name} is designed for antibody labeling.`);
  }
  // selection flowchart
  const fc = flowchart(ctx);
  if (recognized && fc.rec.length) {
    const names = fc.rec.map(id => PROTO[id].name).join(', ');
    if (fc.rec.includes(P.id)) good.push(`Consistent with the method selection flowchart (Molbay et al., 2021).`);
    else info.push(`For this scenario, the method selection flowchart (Molbay et al., 2021) recommends: ${names}.`);
  }
  const stepName = i => `#${i + 1} ${stepLabel(steps[i])}`;
  // a compatible RI medium (same solvent class, |Δn| ≤ 0.012) in place of the specified one
  let rimSub = false;
  if (recognized) {
    const j = al.stg.findIndex((s, k) => s.rim && s.status === 'req' && !al.matches[k].length);
    if (j >= 0) {
      const want = al.stg[j].acc[0].split('@'); const wr = R[want[0]]; const wRi = val(wr.ri, want[1] ? +want[1] / 100 : 1);
      const sub = al.inserted.find(i => { const r = R[steps[i].rid]; if (!val(r.rim, (steps[i].conc ?? 100) / 100)) return false; const ri = val(r.ri, (steps[i].conc ?? 100) / 100); return (r.phase === AQ) === (wr.phase === AQ) && Math.abs(ri - wRi) <= 0.012; });
      if (sub != null) {
        const r = R[steps[sub].rid]; const ri = val(r.ri, (steps[sub].conc ?? 100) / 100);
        const msg = `${stepName(sub)}: ${stepLabel(steps[sub])} (n ${ri.toFixed(3)}) was used instead of ${wr.name} (n ${wRi.toFixed(3)}).`;
        if (ctx.strict) info.push(`${msg} The refractive indices are close; outside exam mode this counts as a deviation rather than a failure.`);
        else { rimSub = true; warn.push(`${msg} The refractive indices are close, so the sample clears (ECi is a published substitute for DBE), but this deviates from the validated ${P.name} protocol.`); al.matches[j] = [sub]; al.inserted = al.inserted.filter(x => x !== sub); }
      }
    }
  }
  const skippedSoft = [];
  if (recognized) al.stg.forEach((s, j) => {
    const mt = al.matches[j];
    if (!mt.length) {
      if (s.status === 'req') { if (s.crit) fatal.push(`Missing critical step: ${s.name}.`); else skippedSoft.push(s.name); }
      return;
    }
    if (s.status === 'na') {
      const why = s.rnaLabel ? 'it is only needed for RNA in situ labeling' : s.only && s.only.length === 1 && s.only[0] === 'femur' ? 'it is for bone only' : `it is only used for ${s.only ? s.only.map(id => TISSUE[id].name.toLocaleLowerCase('en')).join(', ') : 'other samples'}`;
      fatal.push(`${stepName(mt[0])}: the step '${s.name}' is not part of the validated protocol for this experiment; ${why} (an unnecessary step that lengthens the protocol).`); return;
    }
    const base = steps[mt[0]].rid;
    const tt = stageTTt(s, ctx.tissue);
    const win = tt || (s.times && s.times[base]) || [s.min, s.max];
    const sc = tt || s.noScale ? 1 : Math.max(ctx.tissue.ts, s.minScale || 0);
    const cold = mt.every(i => steps[i].temp === '4') && (s.label || ['primary', 'secondary', 'nanobody'].includes(base)) ? 1.4 : 1;
    const mn = Math.min(win[0] * sc * cold, s.tmax || Infinity);
    const tot = mt.reduce((a, i) => a + steps[i].t * (steps[i].reps || 1), 0);
    const reps = mt.reduce((a, i) => a + (steps[i].reps || 1), 0);
    if (tot < mn * 0.4) (s.crit ? fatal : warn).push(`${s.name}: time far too short (${fmtH(tot)}; ≥ ${fmtH(mn)} for this tissue${cold > 1 ? ' at 4 °C' : ''}).`);
    else if (tot < mn * 0.85) warn.push(`${s.name}: time short (${fmtH(tot)}; recommended ≥ ${fmtH(mn)}).`);
    if (s.strictMax && tot > s.strictMax * (s.strictAbs ? 1 : sc)) warn.push(`${s.name}: time excessively long (${fmtH(tot)})${s.strictWhy ? '; ' + s.strictWhy : ''}.`);
    if (s.reps && reps < s.reps) (s.reps >= 3 && s.crit ? fatal : warn).push(`${s.name}: should be done ${s.reps} times with fresh solution (applied: ${reps}).`);
    if (s.dil) { const bad = mt.filter(i => steps[i].diluent && !s.dil.includes(steps[i].diluent)); if (bad.length) warn.push(`${s.name}: diluted in ${R[steps[bad[0]].diluent].name}; the protocol uses ${s.dil.map(d => R[d].name).join(' / ')}.`); }
    if (s.needLight && !mt.some(i => steps[i].light)) fatal.push(`${s.name}: melanin bleaching must be done under light (${P.name}).`);
    if (s.needHeat && !mt.some(i => ['50', '70'].includes(steps[i].temp))) fatal.push(`${s.name}: melanin bleaching must be heat-assisted (${P.name}).`);
    if (ctx.tissue.vasc && s.perfWB && !mt.some(i => steps[i].perf)) warn.push(`${s.name}: in a whole body this solution has to be perfused or recirculated through the vasculature; by immersion it does not reach the inner organs in time.`);
    if (s.perfDye && ctx.tissue.perf && !mt.some(i => steps[i].perf)) warn.push(`${s.name}: the tracers are injected intravenously before perfusion; soaking the dissected organ in them labels only the surface vessels.`);
    if (s.needSonic && !mt.some(i => steps[i].sonic)) warn.push(`${s.name}: the SoniC times assume low-intensity sonication; without it the same step takes days (PEGASOS times).`);
    if (s.presto && !mt.some(i => steps[i].presto) && tot < 24) warn.push(`${s.name}: without PRESTO (centrifugation or syringe-pump convection) antibodies need about 2 days per step.`);
    const badT = new Set();
    mt.forEach(i => { const tp = steps[i].temp; if (!s.temps.includes(tp)) badT.add(tp); });
    badT.forEach(tp => {
      const msg = `${s.name}: ${TEMPS[tp].label} is not appropriate (expected: ${s.temps.map(x => TEMPS[x].label).join(' / ')}).`;
      (s.tempFatal && s.tempFatal.includes(tp) ? fatal : warn).push(msg);
    });
  });
  if (skippedSoft.length) warn.push(`Skipped step${skippedSoft.length > 1 ? 's' : ''}: ${skippedSoft.join(', ')}.`);
  if (skippedSoft.length >= 4) warn.push('Skipping graded transitions causes solvent shock, shrinkage and deformation.');
  const missingRim = al.stg.find((s, j) => s.rim && !al.matches[j].length);
  if (recognized) al.inserted.forEach(i => {
    const tk = al.toks[i]; const base = tk.split('@')[0];
    if (isNeutral(base)) return;
    if (ctx.goal === 'rna' && RNA_STEPS.has(base)) return;
    const r = R[base]; const lbl = stepLabel(steps[i]);
    if (r.rim && missingRim) {
      const want = missingRim.acc.map(a => stepLabel({ rid: a.split('@')[0], conc: a.includes('@') ? +a.split('@')[1] : null })).join(' / ');
      fatal.push(`${stepName(i)}: the RI matching medium in the ${P.name} chain should have been ${want}; ${lbl} was used. ${lbl} belongs to another protocol (${protoOf(base)}); the validated chain is broken.`);
    } else {
      const why = MISUSE[base] ? MISUSE[base](ctx) : (r.custom ? r.why : null);
      fatal.push(`${stepName(i)}: ${lbl} does not belong at this point in the ${P.name} protocol.${why ? ' ' + why : ''}`);
    }
  });
  const last = steps[steps.length - 1];
  if (last) { const lr = R[last.rid]; const isRim = lr.rim && val(lr.rim, (last.conc ?? 100) / 100); if (!isRim) fatal.push('The tissue was not left in an RI matching medium at the end; it is not ready for imaging.'); }
  fatal.push(...sdsWashCheck(steps));
  if (S.flags.abInSolvent) fatal.push('Antibodies were added to tissue in an organic solvent phase.');
  if (S.flags.unfixed) fatal.push('The tissue went into harsh reagents without fixation.');
  if (S.flags.gelShell) fatal.push('The hydrogel polymerized prematurely (monomer incubated above 4 °C).');
  if (S.flags.phaseSep) warn.push('Direct transfer from a hydrophobic phase to an aqueous medium (phase separation).');
  if (m.integ < 0.45) fatal.push(`Tissue integrity destroyed (${Math.round(m.integ * 100)}%).`);
  else if (m.integ < 0.75) warn.push(`Loss of tissue integrity (${Math.round(m.integ * 100)}%).`);
  const panel = panelAnalysis(S, ctx);
  fatal.push(...panel.fatal); warn.push(...panel.warn); info.push(...panel.info);
  let signal = 1;
  if (ctx.goal !== 'none') {
    const ok = c => !(c.clash || c.mixed || !c.inTissue || c.meohLoss);
    const sigOf = c => ok(c) ? (0.4 * c.pen.e + 0.6 * c.pen.c) * c.health * (c.fp ? 1 : c.rna ? S.rna : S.antigen) * (c.ch === '488' && !c.fp ? 0.7 : 1) * (ctx.tissue.lipofuscin && ['488', '561'].includes(c.ch) ? 0.7 : 1) : 0;
    let chs;
    if (ctx.goal === 'fp') { chs = panel.channels.filter(c => c.fp || c.boost); signal = chs.length ? Math.max(...chs.map(c => c.fp ? Math.min(c.health, 1) : sigOf(c))) : 0; }
    else { chs = panel.channels.filter(c => ctx.goal === 'nuc' ? c.dye : ctx.goal === 'rna' ? c.rna : (!c.fp && !c.dye && !c.boost && !c.rna)); signal = chs.length ? chs.reduce((a, c) => a + sigOf(c), 0) / chs.length : 0; }
  }
  const T = m.T;
  if (T < 0.5) fatal.push(`Insufficient transparency (${Math.round(T * 100)}%): ${diagnose(S, m).join('; ') || 'light cannot pass through the tissue'}.`);
  else if (T < 0.75) warn.push(`Partial transparency (${Math.round(T * 100)}%): ${diagnose(S, m).join('; ') || 'marked scattering'}.`);
  else good.push(`Transparency ${Math.round(T * 100)}%.`);
  if (ctx.goal !== 'none') {
    if (signal < 0.25 && !panel.fatal.length) fatal.push(`Imageable signal is very weak (${Math.round(signal * 100)}%).`);
    else if (signal < 0.6 && signal >= 0.25) warn.push(`Weak signal (${Math.round(signal * 100)}%): penetration or fluorescence loss in the core.`);
  }
  const fidelity = clamp(1 - warn.length * 0.07);
  let score = Math.round(100 * (0.45 * T + 0.25 * signal + 0.15 * m.integ + 0.15 * fidelity));
  let verdict = 'basarili';
  if (fatal.length || safety.length) { verdict = 'basarisiz'; score = Math.min(score, 35); }
  else if (rimSub || suit[0] === 'sinirli' || T < 0.75 || m.integ < 0.8 || skippedSoft.length >= 4 || (ctx.goal !== 'none' && signal < 0.6) || (ctx.goal === 'rna' && P.rna && P.rna[0] === 'sinirli') || warn.length >= 5) { verdict = 'kismi'; score = Math.min(score, 74); }
  return { verdict, score, fatal: uniq(fatal), warn: uniq(warn), good: uniq(good), info: uniq(info), safety, al, proto: P, suit, m, panel, signal, T, totalH: S.totalH, flow: fc };
}
const uniq = a => [...new Set(a)];
function protoOf(rid) { const p = SIM.find(pp => pp.stages.some(s => s.rim && s.acc.some(a => a.split('@')[0] === rid))); return p ? p.name : 'another method'; }
function diagnose(S, m) {
  const o = m.o; const d = [];
  const avg = k => 0.4 * o.e.parts[k] + 0.6 * o.c.parts[k];
  const items = [
    ['water', 'residual water in the hydrophobic medium (incomplete dehydration)'], ['lip', 'lipids not sufficiently removed'], ['ri', 'the refractive index of the medium does not match the tissue'],
    ['ca', 'calcified matrix (decalcification missing)'], ['sds', 'SDS residue precipitate'], ['ssc', '5× SSC(T) buffer not washed out before the solvents (TRISCO washes in 500 mM Tris-HCl)'], ['org', 'organic solvent trapped in an aqueous medium'], ['dmg', 'tissue damage'], ['gel', 'gel shell'],
  ].map(([k, t]) => [avg(k), t]);
  items.push([0.4 * o.e.hemeA + 0.6 * o.c.hemeA, 'heme pigment (insufficient decolorization)']);
  items.push([0.4 * o.e.melA + 0.6 * o.c.melA, 'melanin (no light/heat-assisted bleaching)']);
  items.push([0.4 * o.e.yelA + 0.6 * o.c.yelA, 'yellowing']);
  items.sort((a, b) => b[0] - a[0]);
  items.forEach(([v, t]) => { if (v > 0.12 && d.length < 3) d.push(t); });
  return d;
}

/* ---------- Hint ---------- */
function hint(steps, ctx) {
  const ranks = rankProtocols(steps, ctx);
  const fc = flowchart(ctx);
  let a = ranks.find(x => x.suit !== 'uygunsuz') || ranks[0];
  const start = fc.alt[0] || fc.rec[0];
  if (!steps.length && start) a = ranks.find(x => x.proto.id === start) || a;
  let next = null;
  for (let j = a.endJ; j < a.stg.length; j++) { if (a.stg[j].status === 'req') { next = a.stg[j]; break; } }
  const ideal = SIM.filter(p => suitOf(p, ctx) === 'ideal').map(p => p.name);
  return { proto: a.proto, suit: a.suit, next, ideal, flow: fc };
}

/* ---------- Reference steps ---------- */
function referencePanel(tis) {
  const pair = referencePanel0(tis.id);
  return tis.species === 'sican' ? pair.map(p => p[1] !== 'sican' ? p : p[0] === 'cd31' ? ['col4', 'tavsan', p[2]] : [p[0], 'keci', p[2]]) : pair;
}
function referencePanel0(tid) {
  if (tid === 'cerebellum') return [['calb', 'tavsan', 'af647'], ['gfap', 'tavuk', 'af555']];
  if (tid === 'eye') return [['brn3a', 'keci', 'af647'], ['cd31', 'sican', 'af555']];
  if (NEURAL.includes(tid) || tid === 'organoid') return [['neun', 'tavsan', 'af647'], ['gfap', 'tavuk', 'af555']];
  if (tid === 'embryo') return [['neun', 'tavsan', 'af647'], ['cd31', 'keci', 'af555']];
  return [['cd31', 'keci', 'af647'], ['ki67', 'tavsan', 'af555']];
}
function referenceRna(tid) {
  if (BRAIN.includes(tid)) return [['slc17a7', 'B1', 'af647'], ['th', 'B2', 'af546']];
  if (NEURAL.includes(tid)) return [['gad1', 'B1', 'af647'], ['pecam1', 'B2', 'af546']];
  if (tid === 'organoid') return [['gad1', 'B1', 'af647'], ['actb', 'B2', 'af546']];
  return [['actb', 'B1', 'af647'], ['pecam1', 'B2', 'af546']];
}
function referenceSteps(protoId, ctx) {
  const P = PROTO[protoId]; const out = [];
  if (!P.stages) return out;
  for (const s of P.stages) {
    const status = stageStatus(s, ctx);
    if (status === 'na' || status === 'opt') continue;
    const tok = s.acc[0]; const [rid, cc] = tok.split('@');
    const tt = stageTTt(s, ctx.tissue);
    const sc = tt || s.noScale ? 1 : Math.max(ctx.tissue.ts, s.minScale || 0);
    const base = tt ? tt[2] : (s.times && s.times[rid]) ? s.times[rid][0] : (s.typ || s.min * 1.25);
    const reps = s.reps || 1;
    const t = Math.min(Math.max(base * sc, tt || s.noScale ? 0.05 : 0.25), s.tmax || Infinity);
    const r = R[rid];
    const temp = s.needHeat ? '50' : s.temps[0];
    const step = { rid, conc: cc != null ? +cc : null, diluent: s.dil ? s.dil[0] : undefined, t: niceT(t), reps, temp, agit: true, hood: !!r.hood, taped: !!r.h2o2, dark: true, filtered: true, light: !!s.needLight,
      perf: !!((ctx.tissue.vasc && s.perfWB) || (s.perfDye && ctx.tissue.perf)), sonic: !!(P.sonic && rid !== 'pfa4'), presto: !!s.presto };
    const pair = referencePanel(ctx.tissue);
    if (rid === 'primary') step.entries = pair.map(p => ({ target: p[0], host: p[1] }));
    if (rid === 'secondary') step.entries = pair.map(p => ({ raised: 'esek', anti: p[1], fluor: p[2] }));
    if (rid === 'nucdye') step.entries = [{ dye: s.dyeRef || 'topro3' }];
    if (rid === 'nanobody') step.entries = [{ fp: ctx.opts.fpType || 'gfp', nb: (ctx.opts.fpType || 'gfp') === 'tdt' ? 'rba647n' : 'gba647n' }];
    if (rid === 'hcrprobe') step.entries = referenceRna(ctx.tissue.id).map(([rna, init]) => ({ rna, init }));
    if (rid === 'hcramp') step.entries = referenceRna(ctx.tissue.id).map(([, init, fluor]) => ({ init, fluor }));
    out.push(step);
  }
  return out;
}
function niceT(h) {
  if (h < 1) return Math.max(5, Math.round(h * 60 / 5) * 5) / 60;
  if (h < 48) return Math.round(h * 2) / 2;
  return Math.round(h / 12) * 12;
}

G.CB = { LANG: 'en', reg, AQ, TEMPS, TEMP_ORDER, TISSUES, TISSUE, CATS, R, HOSTS, RAISED, TARGETS, TARGET, AB_SRC, FLUORS, DYES, FPS, FLUOR, CH_COLOR, CH_NAME,
  RNAS, RNA, INITIATORS, PROTOCOLS, PROTO, SIM, FAMILIES, SUIT_LABEL, SUIT_RANK, newState, clone, restore, applyStep, metrics, optics, evaluate, hint, referenceSteps, rankProtocols, flowchart, fpCompat,
  stageStatus, stageTT, stageTTt, suitFor, SPECIES_TIS, NANOBODIES, NB, fmtH, fmtTotal, stepLabel, concLabel, tokenOf, val, clamp, lerp };
if (typeof module !== 'undefined') module.exports = G.CB;
})(typeof window !== 'undefined' ? window : globalThis);
