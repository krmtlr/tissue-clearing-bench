/* ===== Tissue Clearing Bench: chemicals, stock solutions and mixture recognition ===== */
(function (G) {
'use strict';
const CB = G.CB; const R = CB.R; const AQ = 'aq';
const clamp = CB.clamp;

/* ---------- raw chemicals (lab inventory + the reagent setups of the protocols) ---------- */
const CHEM_GROUPS = [
  { id: 'base', name: 'Buffers and water' },
  { id: 'solv', name: 'Alcohols and organic solvents' },
  { id: 'rim', name: 'RI-matching solvents and oils' },
  { id: 'det', name: 'Detergents and permeabilizers' },
  { id: 'fixc', name: 'Fixatives and hydrogel monomers' },
  { id: 'add', name: 'Sera, blockers and additives' },
  { id: 'amino', name: 'Amino alcohols and bases' },
  { id: 'hydro', name: 'Hydrophilic RI agents' },
  { id: 'oxacid', name: 'Bleach, acids and chelators' },
  { id: 'kitc', name: 'Kit concentrates' },
];
// st: l = liquid (% v/v), s = solid (% w/v). cls: miscibility class w (aqueous) / a (alcohol-like) / h (hydrophobic).
// fx: effect parameters for custom mixtures; m:'f' → per volume fraction, m:'p' → per % (w/v or v/v).
const C = [
  ['dh2o', 'base', 'Distilled water', 'l', { cls: 'w', ri: 1.333, rho: 1.0 }],
  ['pbs', 'base', 'PBS (1×)', 'l', { cls: 'w', ri: 1.335, rho: 1.005, note: '137 mM NaCl, 2.7 mM KCl, 10 mM Na₂HPO₄, 1.8 mM KH₂PO₄, pH 7.4. Or dilute 10× PBS 1:10 with water.' }],
  ['pbs10', 'base', '10× PBS (concentrate)', 'l', { cls: 'w', ri: 1.347, rho: 1.06, pbsX: 10, note: 'Use 10% (v/v) in water for 1× PBS.' }],
  ['pb', 'base', 'Phosphate buffer (0.02 M)', 'l', { cls: 'w', ri: 1.334, rho: 1.003, note: 'From Na₂HPO₄/NaH₂PO₄; solvent of RIMS and EZ View.' }],
  ['te', 'base', 'Tris-EDTA buffer (10 mM Tris-HCl, 0.25 mM EDTA, pH 7.6)', 'l', { cls: 'w', ri: 1.333, rho: 1.0, note: 'Solvent of SeeDB2S. Use it instead of PBS: phosphate precipitates with iohexol on storage.' }],
  ['tris', 'base', 'Tris base', 's', { mw: 121.14, u: ['M', 'mM', 'w'] }],
  ['nacl', 'base', 'NaCl', 's', { mw: 58.44, dn: 0.0017, u: ['mM', 'M', 'w'] }],
  ['kcl', 'base', 'KCl', 's', { mw: 74.55, u: ['mM', 'M', 'w'] }],
  ['na2hpo4', 'base', 'Na₂HPO₄ (anhydrous)', 's', { mw: 141.96, u: ['mM', 'M', 'w'] }],
  ['kh2po4', 'base', 'KH₂PO₄', 's', { mw: 136.09, u: ['mM', 'M', 'w'], note: 'With NaCl, KCl and Na₂HPO₄ at 137 / 2.7 / 10 / 1.8 mM it makes 1× PBS.' }],
  ['na2co3', 'base', 'Na₂CO₃ (sodium carbonate)', 's', { mw: 105.99, u: ['M', 'mM', 'w'], note: '0.1 M carbonate buffer at pH 10 is the SHIELD-ON buffer (Park et al., 2019).' }],
  ['nahco3', 'base', 'NaHCO₃ (sodium bicarbonate)', 's', { mw: 84.01, u: ['M', 'mM', 'w'] }],
  ['lioh', 'base', 'LiOH·H₂O', 's', { mw: 41.96, u: ['mM', 'M', 'w'], haz: ['corrosive'], note: 'SWITCH clearing solution: 10 mM LiOH with 200 mM SDS and 40 mM boric acid, pH 9.' }],
  ['boric', 'base', 'Boric acid', 's', { mw: 61.83, u: ['mM', 'M', 'w'], note: 'Borate buffer (pH 8.5–9) is the classic SDS clearing buffer.' }],
  ['naoh', 'base', 'NaOH', 's', { u: ['tr'], haz: ['corrosive'], note: 'Used to dissolve PFA and EDTA and to set pH.' }],
  ['hcl', 'base', 'HCl', 'l', { cls: 'w', ri: 1.34, u: ['tr'], haz: ['corrosive'] }],
  ['ssc20', 'base', '20× SSC buffer', 'l', { cls: 'w', ri: 1.369, rho: 1.18, note: '3 M NaCl + 0.3 M sodium citrate, pH 7.0. Use 25% (v/v) for 5× SSC (HCR buffers).' }],

  ['methanol', 'solv', 'Methanol', 'l', { cls: 'a', ri: 1.329, rho: 0.79, haz: ['toxic', 'flammable'], fx: { m: 'f', kLq: 0.025, fp: 0.08, size: -0.07 } }],
  ['ethanol', 'solv', 'Ethanol (absolute)', 'l', { cls: 'a', ri: 1.361, rho: 0.79, haz: ['flammable'], fx: { m: 'f', kLq: 0.05, fp: 0.012, size: -0.08 } }],
  ['propanol', 'solv', '1-Propanol', 'l', { cls: 'a', ri: 1.385, rho: 0.80, haz: ['flammable'], fx: { m: 'f', kLq: 0.06, fp: 0.004, size: -0.08 } }],
  ['tbuoh', 'solv', 'tert-Butanol', 'l', { cls: 'a', ri: 1.387, rho: 0.78, haz: ['flammable'], note: 'Melts at 25.8 °C; keep warm (30–35 °C).', fx: { m: 'f', kLq: 0.05, fp: 0.0007, size: -0.2 } }],
  ['tamyl', 'solv', 'tert-Amyl alcohol (2-methyl-2-butanol)', 'l', { cls: 'a', ri: 1.405, rho: 0.81, haz: ['flammable'], fx: { m: 'f', kLq: 0.05, fp: 0.002, size: -0.15 } }],
  ['thf', 'solv', 'Tetrahydrofuran (THF)', 'l', { cls: 'a', ri: 1.407, rho: 0.89, haz: ['toxic', 'flammable', 'peroxide former'], hood: true, note: 'Use fresh, BHT-stabilized THF; it forms peroxides.', fx: { m: 'f', kL: 0.15, fp: 0.012, size: -0.12, cap: 0.9 } }],
  ['acetone', 'solv', 'Acetone', 'l', { cls: 'a', ri: 1.359, rho: 0.79, haz: ['flammable'], fx: { m: 'f', kL: 0.12, fp: 0.02, size: -0.1 } }],
  ['dmso', 'solv', 'DMSO', 'l', { cls: 'w', ri: 1.479, rho: 1.10, note: 'Passes through skin and carries dissolved chemicals with it: wear nitrile gloves. Takes up water from the air; freezes at 18.5 °C.', fx: { m: 'p', perm: 5 } }],
  ['dcm', 'solv', 'Dichloromethane (DCM)', 'l', { cls: 'h', ri: 1.424, rho: 1.33, haz: ['toxic', 'volatile'], hood: true, fx: { m: 'f', kL: 0.5, fp: 0.02, size: -0.12, cap: 1.2 } }],
  ['hexane', 'solv', 'n-Hexane', 'l', { cls: 'h', ri: 1.375, rho: 0.66, haz: ['flammable', 'toxic'], hood: true, fx: { m: 'f', kL: 0.3, fp: 0.004, size: -0.12 } }],

  ['dbe', 'rim', 'Dibenzyl ether (DBE)', 'l', { cls: 'h', ri: 1.562, rho: 1.04, haz: ['irritant', 'peroxide former'], hood: true, note: 'Remove peroxides (aluminum oxide column) before use.', fx: { m: 'f', kL: 0.15, fp: 0.006, size: -0.15 } }],
  ['balc', 'rim', 'Benzyl alcohol', 'l', { cls: 'h', ri: 1.540, rho: 1.04, haz: ['harmful'], hood: true, fx: { m: 'f', kL: 0.15, fp: 0.01, size: -0.14 } }],
  ['bbenz', 'rim', 'Benzyl benzoate', 'l', { cls: 'h', ri: 1.568, rho: 1.12, haz: ['irritant'], hood: true, fx: { m: 'f', kL: 0.15, fp: 0.01, size: -0.14 } }],
  ['dpe', 'rim', 'Diphenyl ether (DPE)', 'l', { cls: 'h', ri: 1.579, rho: 1.07, haz: ['irritant'], hood: true, fx: { m: 'f', kL: 0.12, fp: 0.004, size: -0.2 } }],
  ['msal', 'rim', 'Methyl salicylate', 'l', { cls: 'h', ri: 1.536, rho: 1.18, haz: ['harmful'], hood: true, fx: { m: 'f', kL: 0.12, fp: 0.2, size: -0.14 } }],
  ['eci', 'rim', 'Ethyl cinnamate (ECi)', 'l', { cls: 'h', ri: 1.558, rho: 1.05, fx: { m: 'f', kL: 0.15, fp: 0.003, size: -0.12 } }],
  ['tde', 'rim', '2,2′-Thiodiethanol (TDE)', 'l', { cls: 'w', ri: 1.521, rho: 1.18, haz: ['irritant'], fx: { m: 'f', fp: 0.002 } }],
  ['siloil', 'rim', 'Silicone oil HIVAC-F4 (n 1.555)', 'l', { cls: 'h', ri: 1.555, rho: 1.07, note: 'Immersion oil; mixed ~3:2 with mineral oil gives n 1.522 for CUBIC-R+.' }],
  ['minoil', 'rim', 'Mineral oil (n 1.467)', 'l', { cls: 'h', ri: 1.467, rho: 0.85 }],

  ['triton', 'det', 'Triton X-100', 'l', { cls: 'w', ri: 1.49, rho: 1.07, haz: ['irritant'], fx: { m: 'p', kLs: [0.0019, 0.2], perm: 0.1 } }],
  ['tween', 'det', 'Tween-20', 'l', { cls: 'w', ri: 1.468, rho: 1.1, fx: { m: 'p', kLs: [0.0006, 0.2], perm: 0.1 } }],
  ['np40', 'det', 'NP-40 (Igepal CA-630)', 'l', { cls: 'w', ri: 1.49, rho: 1.06, fx: { m: 'p', kLs: [0.0015, 0.2], perm: 0.05 } }],
  ['deoxycholate', 'det', 'Sodium deoxycholate', 's', { mw: 414.6, fx: { m: 'p', kLs: [0.002, 0.1], perm: 0.05 } }],
  ['sds', 'det', 'SDS', 's', { mw: 288.4, haz: ['harmful'], note: 'Toxic and irritant to the skin and respiratory system (Chung et al., 2013): do not breathe the powder. Wash it out thoroughly after clearing: residual SDS may precipitate and cloud the tissue (Treweek et al., 2015: 4–5 buffer changes over 12–24 h, or 1–2 days for larger blocks).', fx: { m: 'p', kLs: [0.0012, 1.5], kH: 0.0002, sds: 1 } }],
  ['chaps', 'det', 'CHAPS', 's', { mw: 614.9, note: 'Fine powder: weigh in a fume hood.', fx: { m: 'p', kLs: [0.002, 3], kH: 0.0015, perm: 1 } }],
  ['saponin', 'det', 'Saponin', 's', { fx: { m: 'p', kLs: [0.0008, 0.5], perm: 0.05 } }],

  ['pfa', 'fixc', 'Paraformaldehyde (powder)', 's', { mw: 30.03, haz: ['toxic'], hood: true, note: 'Dissolve at 60 °C with a little NaOH in a fume hood (do not boil), set pH 7.2–7.4, filter 0.22 µm. Prepare fresh.', fx: { m: 'p', fixer: 1 } }],
  ['pfa16', 'fixc', '16% PFA (methanol-free ampoule)', 'l', { cls: 'w', ri: 1.36, rho: 1.05, haz: ['toxic'], hood: true, expand: { pfa: 16 } }],
  ['ga', 'fixc', 'Glutaraldehyde (25%)', 'l', { cls: 'w', ri: 1.38, haz: ['toxic'], hood: true, active: ['glutaraldehyde', 25], fx: { m: 'p', fixer: 0.2, fp: 0.05 } }],
  ['acryl', 'fixc', 'Acrylamide', 's', { mw: 71.08, haz: ['toxic'], note: 'Neurotoxic; keep monomer solutions cold.', fx: { m: 'p' } }],
  ['bis', 'fixc', 'N,N′-Methylenebisacrylamide', 's', { mw: 154.17, haz: ['toxic'] }],
  ['va044', 'fixc', 'VA-044 (thermal initiator)', 's', { note: 'Keep at 4 °C; it starts polymerization when warmed.' }],

  ['glycine', 'add', 'Glycine', 's', { mw: 75.07, u: ['M', 'mM', 'w'] }],
  ['heparin', 'add', 'Heparin', 's', { u: ['ug', 'w'] }],
  ['dserum', 'add', 'Normal donkey serum', 'l', { cls: 'w', ri: 1.35, fx: { m: 'p', block: 1 } }],
  ['gserum', 'add', 'Normal goat serum', 'l', { cls: 'w', ri: 1.35, fx: { m: 'p', block: 1 } }],
  ['bsa', 'add', 'BSA', 's', { fx: { m: 'p', block: 0.5 } }],
  ['gelatin', 'add', 'Gelatin', 's', { note: 'Dissolve warm.', fx: { m: 'p', block: 0.1 } }],
  ['azide', 'add', 'Sodium azide (NaN₃)', 's', { mw: 65.01, haz: ['acutely toxic'], note: 'Never mix with acid (HN₃ gas); collect as separate toxic waste.', fx: { m: 'p', azide: 0.001 } }],
  ['thimerosal', 'add', 'Thimerosal', 's', { haz: ['toxic (mercury)'] }],
  ['thioglycerol', 'add', 'α-Thioglycerol', 'l', { cls: 'w', ri: 1.527, rho: 1.25, haz: ['toxic'], note: 'Anti-browning antioxidant.' }],
  ['pgallate', 'add', 'Propyl gallate', 's', { orgSol: true, note: 'Antioxidant (radical scavenger).' }],
  ['bht', 'add', 'BHT (butylated hydroxytoluene)', 's', { orgSol: true, note: 'Peroxide inhibitor for THF (~250 ppm).' }],
  ['vite', 'add', 'α-Tocopherol (vitamin E)', 'l', { cls: 'h', ri: 1.505, rho: 0.95 }],
  ['dexsulf', 'add', 'Dextran sulfate sodium salt', 's', { note: 'Very viscous at 10%: dissolve slowly, warm if needed (HCR hybridization and amplification buffers).' }],
  ['denhardt', 'add', 'Denhardt\'s solution (50×)', 'l', { cls: 'w', ri: 1.34, rho: 1.01, note: 'Use 2% (v/v) for 1×.' }],
  ['pvsa', 'add', 'PVSA solution (30% poly(vinylsulfonic acid) sodium salt)', 'l', { cls: 'w', ri: 1.37, rho: 1.15, note: 'RNase inhibitor; used 1:100 in the TRISCO HCR buffers.' }],
  ['tea', 'add', 'Triethylamine', 'l', { cls: 'a', ri: 1.401, rho: 0.73, u: ['tr', 'v'], haz: ['flammable', 'corrosive'], hood: true, note: 'Added dropwise to reach pH 9–9.5 in dehydration and BABB solutions.' }],
  ['mbcd', 'add', 'Methyl-β-cyclodextrin', 's', { mw: 1310, u: ['mM', 'w'], fx: { m: 'p', cd: 0.03 } }],
  ['cd5', 'add', 'Heptakis(2,6-di-O-methyl)-β-cyclodextrin (CD5)', 's', { mw: 1331.4, fx: { m: 'p', cd: 0.3 } }],
  ['hpcd', 'add', '2-Hydroxypropyl-β-cyclodextrin (HPCD)', 's', { fx: { m: 'p', cd: 0.3 } }],
  ['ahp', 'add', 'trans-1-Acetyl-4-hydroxy-L-proline', 's', { mw: 173.17 }],
  ['pegmma', 'add', 'PEG methyl ether methacrylate (Mn 500)', 'l', { cls: 'a', ri: 1.46, rho: 1.08 }],
  ['peg', 'add', 'PEG 8000', 's', { dn: 0.0013 }],
  ['sulfite', 'add', 'Sodium sulfite', 's', { mw: 126.04, note: 'Anti-browning agent for hot SDS clearing.' }],
  ['acetamide', 'add', 'Acetamide', 's', { mw: 59.07 }],

  ['quadrol', 'amino', 'Quadrol (N,N,N′,N′-tetrakis(2-hydroxypropyl)ethylenediamine)', 'l', { cls: 'w', ri: 1.48, rho: 1.03, note: 'Very viscous; dissolve with heat (60 °C) and stirring.', fx: { m: 'p', kH: 0.0012, kLp: 0.00016 } }],
  ['bdea', 'amino', 'N-Butyldiethanolamine', 'l', { cls: 'w', ri: 1.46, rho: 0.97, fx: { m: 'p', kH: 0.0012, kLp: 0.0004 } }],
  ['nmdea', 'amino', 'N-Methyldiethanolamine (NMDEA)', 'l', { cls: 'w', ri: 1.469, rho: 1.04, fx: { m: 'p', kH: 0.0008 } }],
  ['teoa', 'amino', 'Triethanolamine', 'l', { cls: 'w', ri: 1.485, rho: 1.12, fx: { m: 'p', kH: 0.0005 } }],
  ['theed', 'amino', 'THEED (N,N,N′,N′-tetrakis(2-hydroxyethyl)ethylenediamine)', 'l', { cls: 'w', ri: 1.501, rho: 1.1, note: 'DEEP-Clear Solution-1.1: 8–10% (v/v) with 5% Triton X-100 and 5% urea.', fx: { m: 'p', kH: 0.0012, kLp: 0.00016 } }],
  ['mea', 'amino', 'Monoethanolamine (MEA)', 'l', { cls: 'w', ri: 1.454, rho: 1.01, haz: ['corrosive'], fx: { m: 'p', kH: 0.0008 } }],
  ['imidazole', 'amino', 'Imidazole', 's', { mw: 68.08, dn: 0.0018, fx: { m: 'p', kH: 0.0005, size: 0.004 } }],
  ['methylimid', 'amino', '1-Methylimidazole', 'l', { cls: 'w', ri: 1.495, rho: 1.03, haz: ['corrosive'], fx: { m: 'p', kH: 0.0008 } }],
  ['ammonia', 'amino', 'Ammonium hydroxide (25%)', 'l', { cls: 'w', ri: 1.35, haz: ['corrosive'], hood: true, fx: { m: 'p', kH: 0.001 } }],

  ['urea', 'hydro', 'Urea', 's', { mw: 60.06, dn: 0.0019, u: ['w', 'M'], fx: { m: 'p', size: 0.006 } }],
  ['sucrose', 'hydro', 'Sucrose', 's', { mw: 342.3, dn: 0.0014 }],
  ['fructose', 'hydro', 'D-Fructose', 's', { mw: 180.16, dn: 0.00137, note: 'SeeDB: 80.2% w/w ≈ 115% w/v; browning without α-thioglycerol.' }],
  ['sorbitol', 'hydro', 'D-Sorbitol', 's', { mw: 182.17, dn: 0.0013 }],
  ['glycerol', 'hydro', 'Glycerol', 'l', { cls: 'w', ri: 1.474, rho: 1.26 }],
  ['formamide', 'hydro', 'Formamide', 'l', { cls: 'w', ri: 1.447, rho: 1.13, haz: ['toxic'], fx: { m: 'f', fp: 0.04 } }],
  ['antipyrine', 'hydro', 'Antipyrine', 's', { mw: 188.23, dn: 0.0026 }],
  ['nicotinamide', 'hydro', 'Nicotinamide', 's', { mw: 122.12, dn: 0.0024 }],
  ['mnicotin', 'hydro', 'N-Methylnicotinamide', 's', { mw: 136.15, dn: 0.0024 }],
  ['histodenz', 'hydro', 'Histodenz / Nycodenz', 's', { dn: 0.00145 }],
  ['omnipaque', 'hydro', 'Omnipaque 350 (iohexol)', 'l', { cls: 'w', ri: 1.515, rho: 1.4 }],
  ['diatrizoic', 'hydro', 'Diatrizoic acid', 's', { mw: 613.9, dn: 0.00166 }],
  ['nmdg', 'hydro', 'N-Methyl-D-glucamine (meglumine)', 's', { mw: 195.2, dn: 0.0015 }],
  ['mxda', 'amino', 'm-Xylylenediamine (MXDA)', 'l', { cls: 'w', ri: 1.571, rho: 1.052, haz: ['corrosive', 'sensitizer'], hood: true,
    note: 'Liquid diamine (n 1.571, m.p. 14 °C). Strong hyperhydrating agent of MACS; corrosive and a skin sensitizer: gloves and a ventilated place.', fx: { m: 'p', kH: 0.001, hyper: 0.025, fp: 0.000005 } }],
  ['megdiatr', 'hydro', 'Meglumine diatrizoate', 's', { mw: 809.13, dn: 0.0018, u: ['ww', 'w'], note: 'DEEP-Clear Solution-2: about 50% (w/w) in PBS (pH 9–9.3), adjusted to n 1.45.' }],

  ['h2o2', 'oxacid', 'H₂O₂ (30% stock)', 'l', { cls: 'w', ri: 1.34, rho: 1.11, haz: ['oxidizer', 'corrosive'], active: ['H₂O₂', 30], note: 'Store the stock at 2–8 °C, tightly closed and protected from light. H₂O₂ decomposes into water and oxygen, so a closed tube or bottle builds pressure: open it slowly (Merck safety data sheet for 30% H₂O₂). iDISCO+ bleaches with chilled, fresh 5% H₂O₂ in methanol: 1 volume 30% stock to 5 volumes methanol (bench protocol, Dec 2016).', fx: { m: 'p', kH: 0.01, kM: 0.0006, fp: 0.05, ag: 0.0004, h2o2: 3 } }],
  ['formic', 'oxacid', 'Formic acid', 'l', { cls: 'w', ri: 1.371, rho: 1.22, haz: ['corrosive'], hood: true, fx: { m: 'p', kC: 0.002, fp: 0.03, ag: 0.001, acid: 0.01 } }],
  ['edta', 'oxacid', 'EDTA (disodium dihydrate)', 's', { mw: 372.24, fmtLow: true, note: 'Dissolves only as NaOH brings the pH to ~8 (the reaction warms; measure pH when cool).', fx: { m: 'p', kC: 0.00015, kH: 0.0003 } }],
  ['khp', 'oxacid', 'Potassium hydrogen phthalate (KHP)', 's', { mw: 204.22, u: ['mM', 'M', 'w'], note: 'pH 3 buffer component (SWITCH-off).' }],
  ['citric', 'oxacid', 'Citric acid', 's', { mw: 192.12, u: ['mM', 'M', 'w'], note: '9 mM, brought to pH 6.0 with NaOH, in the TRISCO formamide buffers.' }],

  // added with the December 2026 methods
  ['hbss', 'base', 'Hanks\' balanced salt solution (HBSS)', 'l', { cls: 'w', ri: 1.334, rho: 1.005 }],
  ['hepes', 'base', 'HEPES', 's', { mw: 238.3, u: ['mM', 'M', 'w'] }],
  ['hexanediol', 'solv', '1,2-Hexanediol', 'l', { cls: 'w', ri: 1.442, rho: 0.95, note: 'Amphiphilic diol; delipidating component of SynAtlas.', fx: { m: 'p', kLp: 0.0004 } }],
  ['dmi', 'solv', '1,3-Dimethyl-2-imidazolidinone (DMI)', 'l', { cls: 'w', ri: 1.472, rho: 1.056, haz: ['harmful', 'eye damage'] }],
  ['nmacet', 'solv', 'N-Methylacetamide', 'l', { cls: 'w', ri: 1.430, rho: 0.94, haz: ['reproductive toxicant'], hood: true, note: 'Melts at about 31 °C: warm to liquefy. Presumed reproductive toxicant (Ce3D): fume hood, gloves.' }],
  ['cinnam', 'rim', 'trans-Cinnamaldehyde', 'l', { cls: 'a', ri: 1.620, rho: 1.05, haz: ['irritant', 'sensitizer'], note: 'Essential-oil component with a very high RI; mixed with methyl salicylate or TDE to n 1.56 (MASH RIMS).' }],
  ['bed', 'rim', 'Bisphenol-A ethoxylate diacrylate (BED, Mn ≈ 512)', 'l', { cls: 'h', ri: 1.54, rho: 1.14, haz: ['irritant', 'sensitizer'], note: 'UV-curable monomer of TESOS BB-BED; keep it dark.' }],
  ['dithiogly', 'rim', '2,3-Dimercapto-1-propanol (dithioglycerol)', 'l', { cls: 'h', ri: 1.575, rho: 1.246, haz: ['toxic'], hood: true, note: 'Strong thiol smell, toxic: fume hood. Brought to about pH 7 with tributylamine (PRIAMOS).' }],
  ['tributylamine', 'amino', 'Tributylamine', 'l', { cls: 'h', ri: 1.429, rho: 0.778, haz: ['toxic', 'corrosive'], hood: true }],
  ['eglycol', 'hydro', 'Ethylene glycol', 'l', { cls: 'w', ri: 1.431, rho: 1.11, haz: ['harmful'] }],
  ['zwitt', 'det', 'Zwittergent 3-10', 's', { mw: 307.5, fx: { m: 'p', kLs: [0.0015, 1], perm: 1 } }],
  ['nacholate', 'det', 'Sodium cholate', 's', { mw: 430.6, note: 'Mild, non-denaturing bile-salt detergent with small micelles (OptiMuS-prime).', fx: { m: 'p', kLs: [0.0015, 1], perm: 1 } }],
  ['irgacure', 'fixc', 'Irgacure 2959 (UV photoinitiator)', 's', { orgSol: true, note: 'Starts polymerization under UV light (about 365 nm): protect from light.' }],
  ['hema', 'fixc', '2-Hydroxyethyl methacrylate (HEMA)', 'l', { cls: 'w', ri: 1.452, rho: 1.08, haz: ['irritant', 'sensitizer'] }],
  ['pegda', 'fixc', 'PEG diacrylate (Mn 700)', 'l', { cls: 'w', ri: 1.47, rho: 1.12, haz: ['irritant'] }],
  ['sss', 'fixc', 'Sodium 4-styrenesulfonate', 's', { mw: 206.2, u: ['M', 'mM', 'w'] }],
  ['dvbs', 'fixc', 'Divinylbenzenesulfonate (cross-linker)', 's', {}],
  ['casein', 'add', 'Casein', 's', { fx: { m: 'p', block: 0.2 } }],
  ['fbs', 'add', 'Fetal bovine serum (FBS)', 'l', { cls: 'w', ri: 1.35, fx: { m: 'p', block: 1 } }],
  ['mserum', 'add', 'Normal mouse serum', 'l', { cls: 'w', ri: 1.35, fx: { m: 'p', block: 1 } }],
  ['gcd', 'add', 'γ-Cyclodextrin', 's', { mw: 1297.1, u: ['mM', 'w'] }],
  ['dispase', 'add', 'Dispase II (neutral protease)', 's', { note: 'Enzyme that digests collagen; keep the digestion short, at 37 °C.' }],
  ['pei', 'amino', 'Polyethyleneimine (PEI, branched, Mw ≈ 600)', 's', { dn: 0.0018, haz: ['harmful'], note: 'Very viscous; set the pH with HCl on ice (Seebest).' }],
  ['k2s2o5', 'oxacid', 'Potassium disulfite (K₂S₂O₅)', 's', { mw: 222.3, haz: ['harmful'], note: 'Releases SO₂ with acids. MASH uses a freshly filtered, nearly saturated 50% solution.' }],
  ['iodixanol', 'hydro', 'Iodixanol', 's', { mw: 1550.2, dn: 0.0016 }],
  ['optiprep', 'hydro', 'OptiPrep (60% w/v iodixanol)', 'l', { cls: 'w', ri: 1.429, rho: 1.32, expand: { iodixanol: 60 }, note: 'Iso-osmotic iodixanol stock; dilute it (50% OptiPrep = 30% iodixanol).' }],

  ['macsDeepAb8', 'kitc', 'MACS Deep Antibody Staining Solution (8×)', 'l', { cls: 'w', ri: 1.34, note: 'Dilute 1:8 in PBS just before use (1 mL + 7 mL); mix well first if it precipitated in the cold. Contains 0.09% sodium azide.', fx: { m: 'p', block: 1, perm: 1, azide: 1 } }],
  ['macsAb10', 'kitc', 'MACS 10× Antibody Staining Solution', 'l', { cls: 'w', ri: 1.34, note: 'Dilute 1:10 in sterile dH₂O just before use. Contains sodium azide.', fx: { m: 'p', block: 1, perm: 1, azide: 1 } }],
];
const CHEMS = C.map(([id, grp, name, st, o]) => Object.assign({ id, grp, name, st, cls: 'w', haz: [], hood: false, dn: 0.0015, rho: 1, u: st === 'l' ? ['v'] : ['w', 'M', 'mM'] }, o));
CHEMS.forEach(c => { if (!c.mw && c.st === 's') c.u = c.u.filter(x => x !== 'M' && x !== 'mM'); if (!c.u.length) c.u = ['w']; });
// % (w/w): CUBIC-type recipes are published by weight; any chemical can be given by weight except pH-adjusters and kit concentrates.
CHEMS.forEach(c => { if (!c.u.includes('ww') && !(c.u.length === 1 && c.u[0] === 'tr') && c.grp !== 'kitc' && !c.pbsX && !c.expand) c.u = c.u.concat('ww'); });
// liquids can also be weighed in: % (w/v) = g per 100 mL
CHEMS.forEach(c => { if (c.st === 'l' && c.u.includes('v') && !c.u.includes('w') && c.grp !== 'kitc' && !c.pbsX && !c.expand && !['dh2o', 'pbs', 'pb', 'te', 'hcl'].includes(c.id)) c.u.splice(c.u.indexOf('v') + 1, 0, 'w'); });
const CHEM = Object.fromEntries(CHEMS.map(c => [c.id, c]));

/* ---------- physical data used by the mixture model ----------
   ri: refractive index (n20/D) of the neat liquid; dn: rise in n per 1% (w/v) of a dissolved solid;
   eta: viscosity of the neat liquid (mPa·s, 20–25 °C); mp / bp: melting / boiling point (°C);
   psv: volume taken up in solution per gram of solid (mL/g); solMax: rough solubility limit in water (% w/v, room temperature).
   Sources: CRC Handbook of Chemistry and Physics, 97th ed. (2016–2017) where it lists the chemical, otherwise supplier data sheets (Sigma-Aldrich, TCI); Nycodenz (iohexol) n = (C + 810.13) / 607.75
   (Nycodenz product information, Progen); urea n from Warren & Gordon; RIMS 1.463 and EZ View 1.518 (EZ Clear paper); sRIMS 1.43 (Yang et al., 2014);
   SeeDB2G (Omnipaque 350) 1.46 and SeeDB2S 1.52 (Ke et al., 2016); CUBIC-R+ 1.522 and CUBIC-2 1.48–1.49 (Susaki/Tainaka). */
const PHYS = {
  dh2o: { eta: 1.0 }, pbs: { eta: 1.02 }, te: { eta: 1.0 }, pbs10: { eta: 1.1 }, pb: { eta: 1.0 }, hcl: { eta: 1.0 },
  methanol: { eta: 0.59, bp: 64.5 }, ethanol: { eta: 1.2, bp: 78.2 }, propanol: { eta: 2.2, bp: 97.0 }, tbuoh: { eta: 4.4, mp: 25.8, bp: 82.3 },
  tamyl: { eta: 4.4, bp: 102 }, thf: { eta: 0.48, bp: 66 }, acetone: { eta: 0.32, bp: 56 }, dmso: { eta: 2.0, mp: 18.5 }, dcm: { eta: 0.43, bp: 39.8 },
  hexane: { eta: 0.31, bp: 68.7 }, dbe: { eta: 5, mp: 1.8 }, balc: { eta: 5.8 }, bbenz: { eta: 8.5, mp: 19 }, dpe: { eta: 3.9, mp: 26.9 },
  msal: { eta: 2.7 }, eci: { eta: 5, mp: 6.5 }, tde: { eta: 65 }, siloil: { eta: 30 }, minoil: { eta: 30 },
  triton: { eta: 240 }, tween: { eta: 400 }, np40: { eta: 300, haz: ['irritant'] }, pfa16: { eta: 1.1, ri: 1.355 }, ga: { eta: 1.5, ri: 1.36 },
  dserum: { eta: 1.6 }, gserum: { eta: 1.6 }, thioglycerol: { eta: 30 }, vite: { eta: 4000 }, tea: { eta: 0.36, bp: 89 }, pegmma: { eta: 40 },
  quadrol: { eta: 5000, haz: ['irritant'] }, bdea: { eta: 40, rho: 0.986 }, nmdea: { eta: 100, haz: ['irritant'] }, teoa: { eta: 600, mp: 21.5 },
  theed: { eta: 5000 }, mea: { eta: 21, mp: 10.4 }, methylimid: { eta: 2, haz: ['corrosive', 'toxic'] }, ammonia: { eta: 1.0, bp: 38 },
  glycerol: { eta: 1000 }, formamide: { eta: 3.3, hood: true, haz: ['reproductive toxicant'] }, omnipaque: { eta: 20, ri: 1.457, rho: 1.406 },
  h2o2: { eta: 1.1, ri: 1.35 }, formic: { eta: 1.6, mp: 8.3, bp: 101 }, macsAb10: { eta: 1.2 },
  // solids
  nacl: { psv: 0.3, solMax: 31 }, kcl: { psv: 0.37, solMax: 28 }, na2hpo4: { psv: 0.3, solMax: 7 }, kh2po4: { psv: 0.4, solMax: 20 },
  na2co3: { psv: 0.3, solMax: 21, haz: ['irritant'] }, nahco3: { psv: 0.45, solMax: 9 }, lioh: { psv: 0.5, solMax: 11.5 },
  boric: { psv: 0.6, solMax: 4.7, haz: ['reproductive toxicant'] }, tris: { psv: 0.75, solMax: 50 }, glycine: { psv: 0.62, solMax: 22 },
  sds: { psv: 0.87, solMax: 25 }, urea: { psv: 0.75, solMax: 65, dn: 0.00135 }, sucrose: { psv: 0.63, solMax: 95, dn: 0.00142 },
  fructose: { psv: 0.61, solMax: 135, dn: 0.00137 }, sorbitol: { psv: 0.65, solMax: 110, dn: 0.0012 }, histodenz: { psv: 0.46, solMax: 130, dn: 0.001645 },
  megdiatr: { psv: 0.45, solMax: 110, dn: 0.00166 }, antipyrine: { psv: 0.84, solMax: 100, dn: 0.0022, haz: ['harmful'] },
  nicotinamide: { psv: 0.72, solMax: 80, dn: 0.002, haz: ['irritant'] }, mnicotin: { psv: 0.77, solMax: 80, dn: 0.002 },
  imidazole: { psv: 0.9, haz: ['corrosive', 'reproductive toxicant'] }, peg: { psv: 0.83, solMax: 60, dn: 0.00135 }, saponin: { haz: ['irritant'] },
  edta: { psv: 0.6 }, khp: { psv: 0.6, solMax: 8 }, azide: { psv: 0.5, solMax: 40 },
  ssc20: { eta: 1.3 }, denhardt: { eta: 1.1 }, pvsa: { eta: 3 }, dexsulf: { psv: 0.5, solMax: 50 }, citric: { psv: 0.6, solMax: 60 },
  diatrizoic: { psv: 0.45, solMax: 5 }, nmdg: { psv: 0.7, solMax: 100 },
  // amine–water mixtures contract on mixing, so their RI rises faster than a volume-additive sum; riQ fits the
  // published MACS-R0/R1/R2 values (1.40, 1.48, 1.51; Zhu et al., 2020)
  mxda: { eta: 6.8, mp: 14, bp: 247, riQ: 0.1 },
  hbss: { eta: 1.0 }, hepes: { psv: 0.7, solMax: 40 }, hexanediol: { eta: 45 }, dmi: { eta: 1.9, bp: 225 }, nmacet: { eta: 3.9, mp: 30.6, bp: 208 },
  cinnam: { eta: 5, bp: 246 }, bed: { eta: 1100 }, dithiogly: { eta: 30 }, tributylamine: { eta: 1.35, bp: 207 }, eglycol: { eta: 16, mp: -13, bp: 197 },
  zwitt: { psv: 0.9, solMax: 30 }, nacholate: { psv: 0.75, solMax: 50 }, irgacure: { psv: 0.8, solMax: 1 }, hema: { eta: 6 }, pegda: { eta: 100 },
  sss: { psv: 0.55, solMax: 20 }, casein: { psv: 0.75 }, fbs: { eta: 1.6 }, mserum: { eta: 1.6 }, gcd: { psv: 0.6, solMax: 23 },
  pei: { psv: 0.95, solMax: 100 }, k2s2o5: { psv: 0.4, solMax: 50 }, iodixanol: { psv: 0.45, solMax: 100 }, optiprep: { eta: 11 },
};
for (const [k, o] of Object.entries(PHYS)) { if (CHEM[k]) { const c = CHEM[k]; const { haz, ...rest } = o; Object.assign(c, rest); if (haz) c.haz = [...new Set([...c.haz, ...haz])]; } }
CHEMS.forEach(c => { if (c.st === 's' && c.psv == null) c.psv = 0.7; if (c.st === 'l' && c.eta == null) c.eta = 1; });
const UNIT_LABEL = { v: '% (v/v)', w: '% (w/v)', ww: '% (w/w)', M: 'M', mM: 'mM', ug: 'µg/mL', tr: 'pH adjust / trace' };
const AQB = new Set(['dh2o', 'pbs', 'pb', 'te', 'hbss']);

/* ---------- ready-made products and processes (not prepared by mixing) ---------- */
const PRODUCTS = ['macsPerm', 'macsDeepPerm', 'macsClear', 'macsDeepClear', 'easyindex', 'shieldOff', 'shieldOn', 'switchOff', 'switchOn', 'deep2', 'rtf', 'imes', 'focusclear', 'descale', 'hyclear', 'hemaaam'];
const PROCESSES = ['polymerize', 'etc', 'etcfx', 'uvcure'];
const LABELING = ['primary', 'secondary', 'nanobody', 'hcrprobe', 'hcramp', 'nucdye'];

/* ---------- recipes (canonical units: % v/v for liquids, % w/v for solids) ---------- */
const TR = { tr: true }, OTR = { opt: 'tr' };
const RECIPES = [
  { rid: 'dh2o', base: 'dh2o', exact: true, c: {} },
  { rid: 'pbs', base: 'pbs', exact: true, c: {} },
  { rid: 'ptx', base: 'pbs', c: { triton: 0.2 } },
  { rid: 'pbst', base: 'pbs', c: { triton: 0.1 } },
  { rid: 'ptwh', base: 'pbs', c: { tween: 0.2, heparin: 0.001 } },
  { rid: 'pbstw', base: 'pbs', c: { tween: 0.1 }, note: 'mPACT wash buffer (Woo et al., 2016): 0.1% Tween-20 in 0.1 M PBS.' },
  { rid: 'bsa2', base: 'pbs', c: { bsa: 2 }, note: 'mPACT blocking solution and secondary diluent (Woo et al., 2016): 2% BSA in 0.1 M PBS.' },
  { rid: 'pbsazide', base: 'pbs', c: { azide: 0.02 }, range: [0.8, 3] },
  { rid: 'pfa4', base: 'pbs', c: { pfa: 4 } },
  { rid: 'meoh', base: 'dh2o', main: 'methanol' },
  { rid: 'meoh', base: 'dh2o', main: 'methanol', c: { triton: OTR, glycine: OTR }, alt: 'diluted in B1N (AdipoClear)' },
  { rid: 'etoh', base: 'dh2o', main: 'ethanol', c: { tea: OTR } },
  { rid: 'etohTw', base: 'dh2o', main: 'ethanol', c: { tween: 2, tea: OTR } },
  { rid: 'propanol', base: 'dh2o', main: 'propanol', c: { tea: TR } },
  { rid: 'thf', base: 'dh2o', main: 'thf', c: { bht: OTR } },
  { rid: 'thf9', base: 'dh2o', main: 'thf', c: { tea: TR, bht: OTR } },
  { rid: 'tb', base: 'dh2o', main: 'tbuoh', c: { tea: OTR } },
  { rid: 'tbpeg', base: null, c: { tbuoh: 70, pegmma: 27, quadrol: 3 } },
  { rid: 'hexane', base: null, c: { hexane: 100 } },
  { rid: 'dcm_meoh', base: null, c: { dcm: 66.7, methanol: 33.3 } },
  { rid: 'dcm', base: null, c: { dcm: 100 } },
  { rid: 'cubic1', base: 'dh2o', rel: true, ww: true, c: { urea: 25, quadrol: 25, triton: 15 }, note: 'ScaleCUBIC-1 is published by weight: 25% (w/w) urea, 25% (w/w) Quadrol, 15% (w/w) Triton X-100 in dH₂O.' },
  { rid: 'cubicQ', base: 'pbs', rel: true, c: { quadrol: 25, triton: 15 } },
  { rid: 'cubicL', base: 'dh2o', rel: true, ww: true, c: { bdea: 10, triton: 10 }, note: 'CUBIC-L: 10% (w/w) N-butyldiethanolamine + 10% (w/w) Triton X-100 in dH₂O (e.g. 10 g + 10 g + 80 g water).' },
  { rid: 'chaps', base: 'dh2o', c: { chaps: 10, nmdea: 25 } },
  { rid: 'sds', base: 'aq', main: 'sds', c: { boric: { opt: 1.24 } } },
  { rid: 'sds', base: 'dh2o', main: 'sds', mainV: 5.768, keepConc: true, for: ['switch'], c: { lioh: 0.04196, boric: 0.2473, sulfite: OTR, thioglycerol: OTR, naoh: OTR }, units: { sds: 'mM', lioh: 'mM', boric: 'mM' },
    alt: 'SWITCH clearing solution', note: 'SWITCH (Murray et al., 2015): 200 mM SDS, 10 mM LiOH, 40 mM boric acid, titrated to pH 9 with NaOH; optional anti-browning agent (0–50 mM sodium sulfite or 0–0.5% α-thioglycerol); 60–80 °C.' },
  { rid: 'aqperm', base: 'pbs', c: { triton: 0.2, dmso: 20 } },
  { rid: 'multidet', base: 'pbs', c: { tween: 0.1, triton: 0.1, deoxycholate: 0.1, np40: 0.1, dmso: 20 } },
  { rid: 'h2o2_meoh11', base: null, c: { h2o2: 36.7, methanol: 63.3 }, note: 'EyeDISCO: 11% H₂O₂ in methanol; from a 30% H₂O₂ stock that is about 37 volumes stock to 63 volumes methanol.' },
  { rid: 'h2o2_meoh', base: null, c: { h2o2: 16.7, methanol: 83.3 }, note: 'iDISCO+: 1 volume 30% H₂O₂ to 5 volumes methanol (5% H₂O₂).' },
  { rid: 'h2o2_meoh', base: null, c: { h2o2: 16.7, dmso: 16.7, methanol: 66.7 }, alt: 'iDISCO 2014 variant with 20% DMSO' },
  { rid: 'h2o2aq', base: 'aq', c: { h2o2: 10 }, range: [0.8, 3.6], note: '10–33% (v/v) of the 30% stock gives 3–10% H₂O₂.' },
  { rid: 'quadrol', base: 'dh2o', c: { quadrol: 25 } },
  { rid: 'edta', base: 'aq', c: { edta: 10 }, range: [0.8, 2.2], note: 'pH 7–8 with NaOH; 10% (vDISCO, wildDISCO) or 20% (PEGASOS).' },
  { rid: 'formic', base: 'dh2o', c: { formic: 10 } },
  { rid: 'hydrogel', base: 'pbs', c: { acryl: 4, bis: 0.05, pfa: 4, va044: 0.25 } },
  { rid: 'hydrogelP0', base: 'pbs', c: { acryl: 4, va044: 0.25 } },
  { rid: 'a4p0s', base: 'pbs', c: { acryl: 4 }, note: 'Woo et al., 2016 (mPACT): A4P0 is 4% acrylamide in 0.1 M PBS; the initiator is loaded in a separate step.' },
  { rid: 'va044pbs', base: 'pbs', c: { va044: 0.25 }, note: 'Woo et al., 2016: 0.25% VA-044 in 0.1 M PBS. Keep cold until use.' },
  { rid: 'sds', base: 'pbs', main: 'sds', c: { thioglycerol: 0.5, naoh: OTR }, for: ['mpacta'], alt: '8% SDS + 0.5% α-thioglycerol in 0.1 M PBS, pH 8.0 (mPACT)', note: 'Woo et al., 2016: 8% SDS in 0.1 M PBS, pH 8.0, with 0.5% α-thioglycerol; the embryo scheme of mPACT-A (Woo et al., 2020) uses 0.25% α-thioglycerol.' },
  { rid: 'permsol', base: 'pbs', c: { triton: 0.2, dmso: 20, glycine: 2.25 }, note: 'Bench protocol: 400 mL PTx.2 + 11.5 g glycine + 100 mL DMSO.' },
  { rid: 'block', base: 'pbs', c: { triton: 0.2, 'dserum|gserum': 6, dmso: 10 }, note: 'Bench protocol: 42 mL PTx.2 + 3 mL donkey serum + 5 mL DMSO.' },
  { rid: 'block', base: 'pbs', c: { triton: 0.2, 'gserum|dserum': 10, dmso: 10 }, alt: 'adipose, Luong et al., 2021', for: ['adipobabb'], note: 'Luong et al., 2021: PBS + 0.2% Triton X-100, 10% DMSO, 10% goat serum.' },
  { rid: 'b1n', base: 'dh2o', c: { triton: 0.1, glycine: 2.252 }, units: { glycine: 'M' }, note: 'AdipoClear B1N: water + 0.1% Triton X-100 + 0.3 M glycine.' },
  { rid: 'ptxwh', base: 'pbs', c: { triton: 0.1, tween: 0.05, heparin: 0.0002 }, note: 'Luong et al., 2021 / AdipoClear: PBS + 0.1% Triton X-100 + 0.05% Tween-20 + 2 µg/mL heparin.' },
  { rid: 'fawash', base: 'dh2o', c: { formamide: 50, ssc20: 25, citric: 0.1729, tween: 0.1, heparin: 0.005, pvsa: 1, naoh: OTR }, units: { citric: 'mM' },
    note: 'TRISCO (Li et al., 2026): 50% formamide, 5× SSC, 9 mM citric acid pH 6.0, 0.1% Tween-20, 50 µg/mL heparin, PVSA 1:100. Formamide is a reproductive toxicant: fume hood.' },
  { rid: 'hybbuf', base: 'dh2o', c: { formamide: 50, ssc20: 25, citric: 0.1729, denhardt: 2, tween: 0.1, heparin: 0.005, dexsulf: 10, pvsa: 1, naoh: OTR }, units: { citric: 'mM' },
    note: 'TRISCO: the wash buffer plus 1× Denhardt\'s and 10% dextran sulfate.' },
  { rid: 'ampbuf', base: 'dh2o', c: { ssc20: 25, tween: 0.1, dexsulf: 10, pvsa: 1 }, note: 'TRISCO: 5× SSC, 0.1% Tween-20, 10% dextran sulfate, PVSA 1:100.' },
  { rid: 'ssct', base: 'dh2o', c: { ssc20: 25, tween: 0.1 }, note: '5× SSC with 0.1% Tween-20.' },
  { rid: 'trishcl', base: 'dh2o', c: { tris: 6.057, hcl: TR }, units: { tris: 'mM' }, note: 'TRISCO: 500 mM Tris, titrated to pH 7.0 with HCl.' },
  { rid: 'pbsgt', base: 'pbs', c: { gelatin: 0.2, triton: 0.5, thimerosal: { opt: 0.01 }, azide: { opt: 0.05 } } },
  { rid: 'ptwhAb', base: 'pbs', c: { tween: 0.2, heparin: 0.001, dmso: 5, 'dserum|gserum': 3 } },
  { rid: 'ptwhAb2', base: 'pbs', c: { tween: 0.2, heparin: 0.001, 'dserum|gserum': 3 } },
  { rid: 'vperm', base: 'pbs', c: { 'gserum|dserum': 1.5, triton: 0.5, mbcd: 0.0655, ahp: 0.2, azide: 0.05 } },
  { rid: 'vwash', base: 'pbs', c: { 'gserum|dserum': 1.5, triton: 0.5, azide: 0.05 } },
  { rid: 'wblock', base: 'pbs', c: { 'gserum|dserum': 10, triton: 2 } },
  { rid: 'wabbuf', base: 'pbs', c: { chaps: 10, triton: 2, dmso: 10, 'cd5|hpcd': 1, 'gserum|dserum': 3 } },
  { rid: 'macsAb', base: 'dh2o', c: { macsAb10: 10 } },
  { rid: 'macsDeepAb', base: 'pbs', c: { macsDeepAb8: 12.5 } },
  { rid: 'switchOff', base: 'dh2o', c: { pbs: { lo: 25, hi: 100, v: 50 }, khp: 0.51, hcl: TR, ga: { lo: 16, hi: 40, v: 16 } }, units: { khp: 'mM' },
    note: 'Murray et al., 2015: 50% PBS titrated to pH 3 with HCl + 25% 0.1 M HCl + 25% 0.1 M KHP (≈ 25 mM KHP), then fresh solution with 4–10% glutaraldehyde (16–40% v/v of the 25% stock); 2 days at 4 °C.' },
  { rid: 'switchOn', base: 'pbs', c: { ga: { lo: 4, hi: 16, v: 4 } }, note: 'Murray et al., 2015: PBS with 1–4% glutaraldehyde (4–16% v/v of the 25% stock); 2 days at 4 °C, then 2–7 h at 37 °C.' },
  { rid: 'shieldOn', base: 'dh2o', c: { na2co3: { lo: 0.3, hi: 1.25, v: 1.06 }, nahco3: OTR, hcl: OTR }, units: { na2co3: 'M' },
    note: 'Park et al., 2019: 0.1 M sodium carbonate buffer, pH 10 (titrate, or mix Na₂CO₃ with NaHCO₃), prewarmed to 37 °C.' },
  { rid: 'deep2', base: 'pbs', ww: true, c: { megdiatr: { lo: 45, hi: 80, v: 50 } }, note: 'Pende et al., 2020: about 50% (w/w) meglumine diatrizoate in PBS, pH 9–9.3 (e.g. 10 g in 10 mL PBS); add more meglumine diatrizoate until n = 1.45.' },
  { rid: 'rtf', sub: 'R1', conc: 1, base: 'dh2o', c: { teoa: 30, formamide: 40 }, note: 'Yu et al., 2018: R1 = 30% triethanolamine, 40% formamide, 30% dH₂O (v/v).' },
  { rid: 'rtf', sub: 'R2', conc: 2, base: 'dh2o', c: { teoa: 60, formamide: 25 }, note: 'Yu et al., 2018: R2 = 60% triethanolamine, 25% formamide, 15% dH₂O (v/v).' },
  { rid: 'rtf', sub: 'R3', conc: 3, base: 'dh2o', c: { teoa: 70, formamide: 15 }, note: 'Yu et al., 2018: R3 = 70% triethanolamine, 15% formamide, 15% dH₂O (v/v).' },
  { rid: 'imes', base: 'dh2o', main: 'omnipaque', mainMin: 60, c: { mea: 20, saponin: 2, triton: 0.1, sorbitol: 5, edta: 0.0931, azide: { opt: 0.05, inc: true } }, units: { edta: 'mM' },
    note: 'IMES (Serizawa et al., 2019): Omnipaque 350 with 20% (v/v) MEA, 2% (w/v) saponin, 0.1% (v/v) Triton X-100, 5% (w/v) D-sorbitol, 2.5 mM EDTA, 0.05% NaN₃.' },
  { rid: 'dbe', base: null, c: { dbe: 100 } },
  { rid: 'babb', base: null, c: { balc: 33.3, bbenz: 66.7 } },
  { rid: 'babb95', base: null, c: { balc: 33.3, bbenz: 66.7, tea: TR } },
  { rid: 'babbd4', base: null, c: { balc: 26.7, bbenz: 53.3, dpe: 20, vite: 0.4 } },
  { rid: 'babbd4', base: null, c: { balc: 26.7, bbenz: 53.3, dpe: 20 }, alt: 'without vitamin E (Luong et al., 2021)', for: ['adipobabb'] },
  { rid: 'eci', base: null, c: { eci: 100 } },
  { rid: 'sdbe', base: null, c: { dbe: 100, pgallate: 0.4 }, note: 'Hahn et al., 2019 (sDISCO): purify DBE over basic aluminium oxide (Brockmann I), check for peroxides and aldehydes, then dissolve 0.4% propyl gallate (a few minutes of stirring at RT). Store over 0.3 nm molecular sieve.' },
  { rid: 'bbpeg', base: null, c: { bbenz: 75, pegmma: 22, quadrol: 3 } },
  { rid: 'cubic2', base: 'dh2o', rel: true, ww: true, units: { triton: 'v' }, c: { sucrose: 50, urea: 25, teoa: 10, triton: { opt: 0.1, inc: true } }, note: 'ScaleCUBIC-2 is published by weight: 50% (w/w) sucrose, 25% (w/w) urea, 10% (w/w) triethanolamine in dH₂O, with 0.1% (v/v) Triton X-100 (Susaki et al., 2014).' },
  { rid: 'cubicR', base: 'dh2o', rel: true, ww: true, units: { bdea: 'v' }, c: { antipyrine: 45, nicotinamide: 30, bdea: 0.5 }, note: 'CUBIC-R+(N): 45% (w/w) antipyrine, 30% (w/w) nicotinamide, 0.5% (v/v) N-butyldiethanolamine (pH 9.6–9.8, n 1.522).' },
  { rid: 'cubicRM', base: 'dh2o', rel: true, ww: true, units: { bdea: 'v' }, c: { antipyrine: 45, mnicotin: 30, bdea: 0.5 }, note: 'CUBIC-R+(M): N-methylnicotinamide in place of nicotinamide; retains fluorescent proteins better.' },
  { rid: 'protos', base: 'dh2o', c: { histodenz: 80.7, diatrizoic: 1.9, nmdg: 3.2 }, note: 'Park et al., 2019: 125 g iohexol, 3 g diatrizoic acid and 5 g N-methyl-D-glucamine dissolved in 100 mL water, then water added until n = 1.458 (about the amounts shown here).' },
  { rid: 'rims', base: 'pb', ww: true, c: { histodenz: { lo: 50, hi: 62, v: 57.1 } }, note: 'Yang et al., 2014: 40 g Histodenz in 30 mL 0.02 M phosphate buffer (often written as 88%), n ≈ 1.46–1.47. EZ Clear uses 80% (w/v) Nycodenz, n 1.463. Histodenz and Nycodenz are iohexol.' },
  { rid: 'ezview', base: 'aq', c: { histodenz: 80, urea: 42 } },
  { rid: 'nrims', base: 'pbs', c: { histodenz: 80, tween: 0.1, azide: 0.01 }, note: 'Woo et al., 2016: 0.8 g/mL Nycodenz in base buffer (0.1 M PBS with 0.1% Tween-20 and 0.01% sodium azide, pH 7.5); n 1.46.' },
  { rid: 'fructose', base: 'dh2o', main: 'fructose', c: { thioglycerol: { opt: 0.5 } } },
  { rid: 'fruit', base: 'dh2o', main: 'fructose', mainV: 35, c: { urea: { lo: 2, hi: 50, v: 48 }, thioglycerol: 0.5 },
    note: 'Hou et al., 2015: fructose 35–100% (w/v) with 0.5% α-thioglycerol; urea is kept at 8 M (48%) where it still dissolves and lower (saturated) in the 80–100% solutions. FRUIT 100% has n ≈ 1.48.' },
  { rid: 'seedb2', title: 'SeeDB2G', base: 'dh2o', main: 'omnipaque', c: { saponin: 2 }, note: 'Ke et al., 2016: 2% saponin in Omnipaque 350 is SeeDB2G (n 1.46); 1/3 and 1/2 are Omnipaque 350 diluted in water with 2% saponin.' },
  { rid: 'seedb2', title: 'SeeDB2S', conc: 150, base: 'te', ww: true, c: { histodenz: { lo: 66, hi: 74, v: 70.4 }, tris: OTR, edta: OTR, hcl: OTR, saponin: OTR },
    note: 'Ke et al., 2016: 10 g Histodenz in 4.2 mL Tris-EDTA (10 mM Tris-HCl, 0.25 mM EDTA, pH 7.6), with 2% saponin for clearing or without for mounting; n 1.52. Do not use PBS (phosphate precipitates).' },
  { rid: 'formpeg', base: 'dh2o', rel: true, full: 50, c: { formamide: 50, peg: 20 } },
  { rid: 'macsR0', base: 'dh2o', c: { mxda: 20, sorbitol: 15 }, note: 'Zhu et al., 2020: 20% (v/v) MXDA and 15% (w/v) D-sorbitol in distilled water (n 1.40). Warm in a water bath to dissolve the sorbitol.' },
  { rid: 'macsR1', base: 'pbs', c: { mxda: 40, sorbitol: 30 }, note: 'Zhu et al., 2020: 40% (v/v) MXDA and 30% (w/v) D-sorbitol in 1× PBS (n 1.48).' },
  { rid: 'macsR2', base: 'dh2o', c: { mxda: 40, sorbitol: 50 }, note: 'Zhu et al., 2020: 40% (v/v) MXDA and 50% (w/v) D-sorbitol in distilled water (n 1.51). More sorbitol raises the RI toward 1.52 for oil objectives.' },
  { rid: 'mxda50', base: 'dh2o', c: { mxda: 50 }, note: 'Zhu et al., 2020: 50% (v/v) MXDA in water, 1–2 days before immunostaining, then washed out with PBS.' },
  { rid: 'block', base: 'pbs', c: { triton: 0.2, 'gserum|dserum': 6 }, alt: 'MACS staining, without DMSO', for: ['mxdamacs'], note: 'Zhu et al., 2020: 0.2% PBST with 6% goat serum, 3–6 h at 37 °C.' },
  { rid: 'fast3d', base: 'dh2o', c: { histodenz: 96, urea: 20, diatrizoic: 1.2, nmdg: 2, azide: { opt: 0.016 } },
    note: 'Kosmidis et al., 2021: 48 g Histodenz, 0.6 g diatrizoic acid, 1.0 g N-methyl-D-glucamine and 10 g urea dissolved in about 20 mL water (warm briefly to 37 °C); final volume about 50 mL, n 1.512–1.515. Optional 0.02% NaN₃.' },
  { rid: 'hfruit', sub: 'step 1', conc: 10, base: 'dh2o', c: { urea: 24, fructose: 4, sucrose: 4, thioglycerol: 1.6 }, units: { thioglycerol: 'w' }, note: 'Hildebrand et al., 2020, step 1 (g/mL): urea 0.24, fructose 0.04, sucrose 0.04, α-thioglycerol 0.02.' },
  { rid: 'hfruit', sub: 'step 2', conc: 20, base: 'dh2o', c: { urea: 24, fructose: 8, sucrose: 8, thioglycerol: 3.2 }, units: { thioglycerol: 'w' }, note: 'Step 2 (g/mL): urea 0.24, fructose 0.08, sucrose 0.08, α-thioglycerol 0.04.' },
  { rid: 'hfruit', sub: 'step 3', conc: 40, base: 'dh2o', c: { urea: 24, fructose: 16, sucrose: 16, thioglycerol: 6.4 }, units: { thioglycerol: 'w' }, note: 'Step 3 (g/mL): urea 0.24, fructose 0.16, sucrose 0.16, α-thioglycerol 0.08.' },
  { rid: 'hfruit', sub: 'step 4', conc: 60, base: 'dh2o', c: { urea: 24, fructose: 24, sucrose: 24, thioglycerol: 9.6 }, units: { thioglycerol: 'w' }, note: 'Step 4 (g/mL): urea 0.24, fructose 0.24, sucrose 0.24, α-thioglycerol 0.12.' },
  { rid: 'hfruit', sub: 'step 5', conc: 80, base: 'dh2o', c: { urea: 24, fructose: 32, sucrose: 32, thioglycerol: 12.8 }, units: { thioglycerol: 'w' }, note: 'Step 5 (g/mL): urea 0.24, fructose 0.32, sucrose 0.32, α-thioglycerol 0.16. Dissolve sugars and thioglycerol at 60–70 °C, cool, then add urea.' },
  { rid: 'hfruit', sub: 'step 6', conc: 100, base: 'dh2o', c: { urea: 24, fructose: 38.5, sucrose: 37, thioglycerol: 16 }, units: { thioglycerol: 'w' }, note: 'Step 6 (g/mL): urea 0.24, fructose 0.385, sucrose 0.37, α-thioglycerol 0.2; n 1.49–1.50. Dissolve sugars and thioglycerol at 60–70 °C, cool, then add urea.' },
  { rid: 'focm', base: 'dmso', c: { urea: 30, sorbitol: 20, glycerol: 5 }, units: { glycerol: 'w' }, note: 'Zhu et al., 2019 (sections): 30% (w/v) urea, 20% (w/v) D-sorbitol and 5% (w/v) glycerol in DMSO. Stir urea and sorbitol in DMSO overnight at 25 °C, then add glycerol. Keeps for months at RT; shake before use.' },
  { rid: 'focmO', base: 'dmso', c: { urea: 20, sorbitol: 30, glycerol: 5 }, units: { glycerol: 'w' }, note: 'Zhu et al., 2019 (whole organ or hemibrain): 20% (w/v) urea, 30% (w/v) D-sorbitol and 5% (w/v) glycerol in DMSO.' },
  { rid: 'ptwhDs5', base: 'pbs', c: { tween: 0.2, heparin: 0.001, 'dserum|gserum': 5 }, note: 'sciDISCO secondary diluent (Buxton et al., 2025): PTwH with 5% normal donkey serum, filtered through 0.22 µm.' },
  { rid: 'focms', base: 'dmso', c: { urea: 30 }, note: 'Xu et al., 2022: 30% (w/v) urea dissolved in DMSO (stir overnight at 25 °C). Keeps for months at room temperature; shake before use.' },
  { rid: 'scaleA2', base: 'dh2o', c: { urea: 24, glycerol: 10, triton: 0.1 } },
  { rid: 'glycerol', base: 'pbs', c: { glycerol: 80 } },
  /* --- December 2026 methods --- */
  { rid: 'babbd49', base: null, c: { balc: 26.7, bbenz: 53.3, dpe: 20, vite: 0.4, tea: TR }, note: 'a-uDISCO (Li et al., 2018): BABB-D4 (benzyl alcohol : benzyl benzoate : diphenyl ether 4:8:3) with 0.4% vitamin E, brought to pH 9–9.5 with triethylamine.' },
  { rid: 'tesosBleach', base: 'dh2o', c: { h2o2: { lo: 3.3, hi: 10, v: 6.7 }, urea: 15, tris: 0.6057, naoh: OTR }, units: { tris: 'mM' }, note: 'TESOS whole-body melanin bleach (Yi et al., 2024): 1–3% H₂O₂ (3.3–10% of the 30% stock) with 15% urea in 50 mM Tris, pH 10.' },
  { rid: 'tbq', base: 'dh2o', main: 'tbuoh', c: { quadrol: 4.85 }, units: { quadrol: 'w' }, note: 'TESOS (Yi et al., 2024): tert-butanol 30, 50 or 70% (v/v) in water with 5% (w/v) Quadrol. Keep warm (tert-butanol melts at 25.5 °C).' },
  { rid: 'tbqd', base: null, c: { tbuoh: 70, quadrol: 29.1 }, units: { quadrol: 'w' }, note: 'TESOS tB-Q: 70% (v/v) tert-butanol with 30% Quadrol.' },
  { rid: 'bbbed', base: null, c: { bbenz: 47, bed: 48, quadrol: 4.85, irgacure: 2 }, units: { quadrol: 'w' }, note: 'TESOS BB-BED (Yi et al., 2024): 47% benzyl benzoate, 48% bisphenol-A ethoxylate diacrylate, 5% Quadrol, 2% Irgacure 2959 (n 1.552). Keep dark until UV curing.' },
  { rid: 'micdalD', base: 'dh2o', c: { chaps: 5, nmdea: 12.5 }, note: 'miCDaL clearing (Wang et al., 2024): 5% (w/v) CHAPS + 12.5% (v/v) N-methyldiethanolamine in water, 24 h at room temperature.' },
  { rid: 'micperm', base: 'pbs', c: { triton: 0.2, deoxycholate: 0.1, glycine: 0.7507, edta: 3.722, dmso: 10, cd5: 1 }, units: { glycine: 'mM', edta: 'mM' }, note: 'miCDaL permeabilization buffer: PBS + 0.2% Triton X-100, 0.1% deoxycholate, 100 mM glycine, 100 mM EDTA, 10% DMSO, 1% CD5.' },
  { rid: 'k2s2o5', base: 'dh2o', c: { k2s2o5: 50 }, note: 'MASH (Hildebrand et al., 2019): freshly filtered 50% aqueous potassium disulfite.' },
  { rid: 'wgoca', base: null, c: { msal: 72, cinnam: 28 }, note: 'MASH RIMS WGO/CA: 72% methyl salicylate (wintergreen oil) + 28% trans-cinnamaldehyde, n 1.56.' },
  { rid: 'tdeca', base: null, c: { tde: 62, cinnam: 38 }, note: 'MASH RIMS TDE/CA: 62% 2,2′-thiodiethanol + 38% trans-cinnamaldehyde, n 1.56; less corrosive to plastics and stores in the cold.' },
  { rid: 'dtg', base: null, c: { dithiogly: 91.6, tributylamine: 8.4 }, note: 'PRIAMOS (Leischner et al., 2025): 94.3% (w/w) dithioglycerol + 5.4% (w/w) tributylamine (about 91.6 + 8.4 by volume), n 1.563, pH about 7.' },
  { rid: 'mtg', base: null, c: { thioglycerol: 100 }, note: 'PRIAMOS: neat 1-thioglycerol (n 1.52); mixes with water, so aqueous (CLARITY) samples go straight in.' },
  { rid: 'flash2', base: 'dh2o', c: { urea: 25, zwitt: 8, boric: 1.237, naoh: OTR }, units: { boric: 'mM' }, note: 'FLASH reagent 2 (Messal et al., 2021): 250 g/L urea + 80 g/L Zwittergent 3-10 in 200 mM borate, for embryos and delicate tissue.' },
  { rid: 'flashblock', base: 'pbs', c: { triton: 0.2, fbs: 10, bsa: 1, dmso: 5, azide: 0.02 }, note: 'FLASH blocking buffer: PBT (0.2% Triton X-100) with 10% FBS, 1% BSA, 5% DMSO, 0.02% NaN₃; filter.' },
  { rid: 'msal', base: null, main: 'msal', c: { methanol: OTR }, note: 'FLASH: methyl salicylate in methanol, 25 → 50 → 75 → 100% (30 min each); the last step until the sample sinks.' },
  { rid: 'fly1', base: 'dh2o', ww: true, c: { theed: 8, triton: 5, urea: 25 }, note: 'FlyClear Solution-1 (Pende et al., 2018): 8% (w/w) THEED, 5% (w/w) Triton X-100, 25% (w/w) urea in water.' },
  { rid: 'xbleach', base: 'dh2o', c: { formamide: 5, ssc20: 2.5, h2o2: 10 }, note: 'X-FaCT depigmentation (Affaticati et al., 2018): 5% formamide, 0.5× SSC, 3% H₂O₂, under bright light.' },
  { rid: 'fbhri', base: 'dh2o', rel: true, c: { fructose: 72, dmso: 17, azide: { opt: 0.002 } }, note: 'X-FaCT fbHRI: 90% (w/v) fructose and 85% DMSO mixed 4:1 (v/v) in 0.2× PBS with 0.002% NaN₃ (about 72% fructose + 17% DMSO); 50% fbHRI is this diluted 1:1.' },
  { rid: 'fluid', base: 'dh2o', c: { urea: 30, sorbitol: 15, histodenz: 20, dmso: 50 }, note: 'FLUID (Wang et al., 2024): 30% (w/v) urea, 15% (w/v) D-sorbitol, 20% (w/v) iohexol in 50% (v/v) DMSO.' },
  { rid: 'formamide', base: 'pbs', main: 'formamide', note: 'ClearT (Kuwajima et al., 2013): formamide in PBS, 20 → 40 → 80 → 95%. Formamide is a reproductive toxicant: fume hood.' },
  { rid: 'scaleS0', base: 'pbs', c: { sorbitol: 20, glycerol: 3.97, mbcd: 0.131, gcd: 0.1297, ahp: 1, dmso: 3 }, units: { glycerol: 'w', mbcd: 'mM', gcd: 'mM' }, note: 'ScaleS0 (Hama et al., 2015): 20% D-sorbitol, 5% glycerol, 1 mM methyl-β-cyclodextrin, 1 mM γ-cyclodextrin, 1% N-acetyl-L-hydroxyproline, 3% DMSO in PBS.' },
  { rid: 'scaleS', sub: 'S1', conc: 1, base: 'dh2o', c: { sorbitol: 20, glycerol: 3.97, urea: 24.02, triton: 0.2 }, units: { glycerol: 'w', urea: 'M' }, note: 'ScaleS1: 20% D-sorbitol, 5% glycerol, 4 M urea, 0.2% Triton X-100.' },
  { rid: 'scaleS', sub: 'S2', conc: 2, base: 'dh2o', c: { sorbitol: 27, urea: 16.22, triton: 0.1, dmso: 8.3 }, units: { urea: 'M' }, note: 'ScaleS2: 27% D-sorbitol, 2.7 M urea, 0.1% Triton X-100, 8.3% DMSO.' },
  { rid: 'scaleS', sub: 'S3', conc: 3, base: 'dh2o', c: { sorbitol: 36.4, urea: 16.22, dmso: 9.1 }, units: { urea: 'M' }, note: 'ScaleS3: 36.4% D-sorbitol, 2.7 M urea, 9.1% DMSO.' },
  { rid: 'scaleS4', base: 'dh2o', c: { sorbitol: 40, glycerol: 7.94, urea: 24.02, triton: 0.2, dmso: 20 }, units: { glycerol: 'w', urea: 'M' }, note: 'ScaleS4: 40% D-sorbitol, 10% glycerol, 4 M urea, 0.2% Triton X-100, 20% DMSO (n 1.437).' },
  { rid: 'scaleS4d', base: 'dh2o', c: { sorbitol: 40, glycerol: 7.94, urea: 24.02, triton: 0.2, dmso: 25 }, units: { glycerol: 'w', urea: 'M' }, note: 'ScaleSF (Furuta et al., 2022): ScaleS4 made with 25% DMSO.' },
  { rid: 'scaleB4', base: 'dh2o', c: { urea: 48.05 }, units: { urea: 'M' }, note: 'ScaleB4(0): 8 M urea in water, without detergent.' },
  { rid: 'abscale', base: 'pbs', c: { urea: 1.982, triton: 0.1 }, units: { urea: 'M' }, note: 'AbScale solution: 0.33 M urea + 0.1% Triton X-100 in PBS (antibody incubation and rinses).' },
  { rid: 'fa1', base: 'pb', c: { pfa: 1 }, note: '1% formaldehyde (from PFA) in phosphate buffer: post-fixation of stained tissue.' },
  { rid: 'cubicRN', base: 'dh2o', rel: true, ww: true, c: { antipyrine: 45, nicotinamide: 30 }, note: 'CUBIC-R (N) (Kubota et al., 2017): 45% (w/w) antipyrine + 30% (w/w) nicotinamide in water, n 1.52.' },
  { rid: 'cubicX1', base: 'dh2o', c: { imidazole: 20 }, note: 'CUBIC-X1 (Murakami et al., 2018): 20% (w/v) imidazole in water.' },
  { rid: 'cubicX2', base: 'dh2o', c: { imidazole: 5, antipyrine: 55 }, note: 'CUBIC-X2: 5% (w/v) imidazole + 55% (w/v) antipyrine in water, n 1.467.' },
  { rid: 'cubicP', base: 'dh2o', ww: true, c: { methylimid: 5, bdea: 10, triton: 5 }, note: 'CUBIC-P (Tainaka et al., 2018): 5% (w/w) 1-methylimidazole, 10% (w/w) N-butyldiethanolamine, 5% (w/w) Triton X-100 in water; perfused after PFA.' },
  { rid: 'cubicB', base: 'dh2o', ww: true, c: { edta: 10, imidazole: 15 }, note: 'CUBIC-B (Tainaka et al., 2018): 10% (w/w) EDTA + 15% (w/w) imidazole in water.' },
  { rid: 'cubic1a', base: 'dh2o', ww: true, c: { triton: 10, quadrol: 5, urea: 10, nacl: 0.146 }, note: 'ScaleCUBIC-1A (Susaki et al., 2020): 10% (w/w) Triton X-100, 5% (w/w) Quadrol, 10% (w/w) urea, 25 mM NaCl.' },
  { rid: 'cubicNuc', base: 'dh2o', ww: true, c: { triton: 10, quadrol: 5, urea: 10, nacl: 2.92 }, note: 'CUBIC-HistoVIsion nuclear staining buffer: ScaleCUBIC-1A with 500 mM NaCl.' },
  { rid: 'hepestsc', base: 'dh2o', c: { hepes: 0.2383, triton: 10, nacl: 1.169, casein: 0.5, naoh: OTR }, units: { hepes: 'mM', nacl: 'mM' }, note: 'CUBIC-HistoVIsion antibody buffer HEPES-TSC: 10 mM HEPES pH 7.5, 10% Triton X-100, 200 mM NaCl, 0.5% casein.' },
  { rid: 'cubicstain', base: 'pbs', c: { casein: 0.25, triton: 0.5, azide: 0.01 }, note: 'CUBIC 3D staining buffer: PBS + 0.25% casein + 0.5% Triton X-100 + 0.01% NaN₃.' },
  { rid: 'ce3dwash', base: 'pbs', c: { triton: 0.3, thioglycerol: 0.5 }, note: 'Ce3D wash buffer (Li et al., 2019): PBS + 0.3% Triton X-100 + 0.5% 1-thioglycerol.' },
  { rid: 'ce3dblock', base: 'pbs', c: { triton: 0.3, bsa: 1, mserum: 1 }, note: 'Ce3D blocking buffer: PBS + 0.3% Triton X-100 + 1% BSA + 1% normal mouse serum.' },
  { rid: 'ce3d', base: 'pbs', c: { nmacet: 23.4, histodenz: 86, triton: 0.1, thioglycerol: 0.5 }, units: { nmacet: 'w' }, note: 'Ce3D clearing solution (Li et al., 2019): 2.75 mL 40% (v/v) N-methylacetamide in PBS + 4 g Histodenz (dissolve at 37 °C, > 1 h) + 0.1% Triton X-100 + 0.5% 1-thioglycerol; n 1.495–1.505.' },
  { rid: 'opticlear', base: 'dh2o', c: { nmdg: 20, tde: 20.48, histodenz: 32, hcl: OTR }, note: 'OPTIClear (Lai et al., 2018): 20% (w/v) N-methylglucamine, 20.48% (v/v) 2,2′-thiodiethanol (25% w/v), 32% (w/v) iohexol, pH 7–8 with HCl; published n 1.47–1.48.' },
  { rid: 'ub1', base: 'dh2o', ww: true, c: { nmdg: 25, urea: 25, dmi: 20, triton: 0.2 }, note: 'UbasM Ub-1 (Chen et al., 2017): 25% (w/w) meglumine, 25% (w/w) urea, 20% (w/w) 1,3-dimethyl-2-imidazolidinone, 0.2% (w/w) Triton X-100.' },
  { rid: 'ub2', base: 'dh2o', ww: true, c: { urea: 25, dmi: 20, sucrose: 40 }, note: 'UbasM Ub-2: 25% (w/w) urea, 20% (w/w) DMI, 40% (w/w) sucrose; n 1.47–1.48.' },
  { rid: 'tde', base: 'pbs', main: 'tde', note: 'TDE in PBS (Aoyagi et al., 2015; Costantini et al., 2015): 20/30% first, then 47% (n 1.42), 60% or 63% (n 1.45).' },
  { rid: 'iodix', base: 'dh2o', rel: true, full: 60, c: { iodixanol: 60 }, note: 'OptiPrep is 60% (w/v) iodixanol (n 1.429): dilute it in buffer or medium (Boothe et al., 2017).' },
  { rid: 'imax', base: 'dh2o', c: { mxda: 30, iodixanol: 40 }, note: 'iMAX (Lee et al., 2022): 30% m-xylylenediamine + 40% iodixanol (n 1.47).' },
  { rid: 'smax', base: 'dh2o', c: { mxda: 30, sucrose: 45 }, note: 'sMAX: 30% m-xylylenediamine + 45% sucrose (n 1.47).' },
  { rid: 'aks', base: 'dh2o', c: { dmso: 20, tde: 40, sorbitol: 20, tris: 6.057 }, units: { tris: 'M' }, note: 'AKS (Shan et al., 2022): 20% (v/v) DMSO, 40% (v/v) TDE, 20% (w/v) D-sorbitol, 0.5 M Tris base in water (pH 10.5, n 1.47).' },
  { rid: 'seebest', base: 'dh2o', c: { pei: 20, urea: 48.05, hcl: TR }, units: { urea: 'M' }, note: 'Seebest (Fumoto et al., 2020): 20% (w/v) PEI (Mw 600) with 8 M urea; set the pH (typically 8.5) with HCl on ice, dissolve the urea at about 60 °C. Use fresh.' },
  { rid: 'dispase', base: 'hbss', c: { dispase: 2.5 }, note: 'InVision (Gurdita et al., 2021): 2.5% Dispase II in HBSS, 30–45 min at 37 °C on the fresh eye.' },
  { rid: 'ivblock', base: 'pbs', c: { triton: 2, dserum: 2 }, note: 'InVision permeabilization/blocking: PBS + 2% Triton X-100 + 2% normal donkey serum.' },
  { rid: 'optimusP', base: 'dh2o', c: { nacholate: 10, sorbitol: 10, urea: 24.02, tris: 1.211, edta: 0.01266, hcl: OTR }, units: { urea: 'M', tris: 'mM', edta: 'mM' }, note: 'OptiMuS-prime (Kim et al., 2025): 10% (w/v) sodium cholate, 10% (w/v) D-sorbitol, 4 M urea in 100 mM Tris / 0.34 mM EDTA, pH 7.5; dissolve at 60 °C.' },
  { rid: 'optimus', base: 'dh2o', c: { histodenz: 75, sorbitol: 10, urea: 24.02, tris: 1.211, edta: 0.01266, hcl: OTR }, units: { urea: 'M', tris: 'mM', edta: 'mM' }, note: 'OptiMuS: 75% (w/v) Histodenz, 10% D-sorbitol, 4 M urea in Tris-EDTA, pH 7.5; published n 1.47.' },
  { rid: 'omstain', base: 'pbs', c: { bsa: 3, triton: 2 }, note: 'OptiMuS staining buffer: PBS + 3% BSA + 2% Triton X-100.' },
  { rid: 'synD', base: 'dh2o', c: { hexanediol: 10, urea: 24 }, note: 'SynAtlas-Delipidation (Yuan et al., 2026): 10% (v/v) 1,2-hexanediol + 24% (w/v) urea in water.' },
  { rid: 'synDC', base: 'dh2o', c: { hexanediol: 10, urea: 24, bdea: 20 }, note: 'SynAtlas-Decolorization: SynAtlas-Delipidation with 20% (v/v) N-butyldiethanolamine (heme-rich organs).' },
  { rid: 'synatlas', base: 'dh2o', c: { hexanediol: 10, urea: 24, histodenz: 60 }, note: 'SynAtlas: 10% (v/v) 1,2-hexanediol, 24% (w/v) urea, 60% (w/v) iohexol in water.' },
  { rid: 'sorb70', base: 'pb', c: { sorbitol: 70 }, note: 'FASTClear RI medium: 70% (w/v) D-sorbitol in 0.1 M phosphate buffer.' },
  { rid: 'cubicmount', base: 'dh2o', c: { sucrose: 50, urea: 25, quadrol: 24.3 }, units: { quadrol: 'w' }, note: 'CUBIC-mount (Lee et al., 2016): 50% (w/v) sucrose, 25% (w/v) urea, 25% (w/v) Quadrol.' },
  { rid: 'cubic2', base: 'dh2o', rel: true, ww: true, c: { sucrose: 50, urea: 25, triton: 0.1 }, alt: 'without triethanolamine (LiverClear)', for: ['liverclear'], note: 'LiverClear (Molina et al., 2022): CUBIC R2 without TEA, 50% (w/w) sucrose, 25% (w/w) urea, 0.1% Triton X-100.' },
  { rid: 'nh4oh', base: 'dh2o', c: { ammonia: 5 }, range: [0.4, 4], note: 'LiverClear decolorization: 5% ammonium hydroxide solution in water, 24–72 h at 30–37 °C (fume hood).' },
  { rid: 'swoff', base: 'pbs', c: { bsa: 0.5, triton: 0.1, sds: 0.0144, azide: 0.02 }, units: { sds: 'mM' }, note: 'LiverClear SWITCH-OFF buffer: PBS + 0.5% BSA + 0.1% Triton X-100 + 0.5 mM SDS (up to 10 mM) + 0.02% NaN₃.' },
  { rid: 'swon', base: 'pbs', c: { bsa: 0.5, triton: 0.1, azide: 0.02 }, note: 'LiverClear SWITCH-ON buffer: the same without SDS.' },
  { rid: 'glyc88', base: 'dh2o', c: { glycerol: 88 }, note: 'MYOCLEAR (Williams et al., 2019): 88% glycerol in water (n ≈ 1.46).' },
  { rid: 'hydrogelSS', base: 'pbs', c: { sss: 11.55, dvbs: OTR, va044: 0.25, pfa: 4 }, units: { sss: 'M' }, note: 'PAA/PSS gel (Koda et al., 2019): 0.56 M sodium styrenesulfonate (or acrylamide, or both), a trace of divinylbenzenesulfonate (or bis-acrylamide), 7.7 mM VA-044 and 4% PFA in PBS; 24 h at 4 °C, then 24 h at 37 °C.' },
  { rid: 'eglycol', base: null, c: { eglycol: 100 }, note: 'Neat ethylene glycol (n 1.431).' },
  { rid: 'atptde', base: 'dh2o', c: { antipyrine: 39.8, tde: 43.6 }, note: 'HEMA-AAm clearing solution (Wang et al., 2025): 1.88 g antipyrine + 2.06 mL TDE + 1.08 mL water, dissolved at 40 °C for 4 h.' },
  { rid: 'seestarfix', base: 'pbs', c: { pfa: 4, acryl: 30 }, note: 'See-Star fixative (Clarke et al., 2024): 4% PFA + 30% acrylamide in 3× PBS, overnight at 4 °C.' },
  { rid: 'edta', base: 'dh2o', c: { edta: 18.61, nacl: 1.169, tris: 0.6057, hcl: OTR, naoh: OTR }, units: { edta: 'mM', nacl: 'mM', tris: 'mM' }, alt: 'See-Star decalcification solution', for: ['seestar'], note: 'See-Star: 500 mM EDTA, 200 mM NaCl, 50 mM Tris-HCl pH 8.5; 37 °C (55 °C for heavy calcification).' },
  { rid: 'sds', base: 'dh2o', main: 'sds', mainV: 5.768, keepConc: true, for: ['seestar'], c: { nacl: 1.169, tris: 0.6057, hcl: OTR }, units: { sds: 'mM', nacl: 'mM', tris: 'mM' }, alt: 'See-Star clearing solution', note: 'See-Star: 200 mM SDS, 200 mM NaCl, 50 mM Tris pH 8.5, 37 °C for 1–3 days.' },
  { rid: 'sds', base: 'dh2o', main: 'sds', mainV: 6, keepConc: true, for: ['hybrid'], c: { lioh: 0.0839, boric: TR }, units: { lioh: 'mM' }, alt: 'HYBRiD clearing solution', note: 'HYBRiD (Nudell et al., 2022): 6% SDS in 20 mM LiOH, titrated to pH 8 with boric acid; 37 °C, refresh every 3–4 days.' },
  { rid: 'hydrogelP0', base: 'pbs', c: { acryl: 4, bis: 0.05, va044: 0.35 }, alt: 'with 0.05% bis-acrylamide (LiverClear)', for: ['liverclear'], note: 'LiverClear: 4% acrylamide + 0.05% bis-acrylamide + 0.35% VA-044 in PBS, no PFA; overnight at 4 °C.' },
  { rid: 'hydrogel', base: 'pbs', c: { acryl: 1, bis: 0.125, pfa: 4, va044: 0.025 }, alt: 'A1P4 (HYBRiD)', for: ['hybrid'], note: 'HYBRiD: 1% acrylamide, 0.125% bis-acrylamide, 4% PFA, 0.025% VA-044 in PBS; 2–3 days at 4 °C.' },
];

/* ---------- formatting ---------- */
const fnum = (x, d = 3) => { if (x == null || !isFinite(x)) return 'n/a'; const v = +x.toPrecision(3); return String(Math.abs(v) >= 100 ? Math.round(v) : v); };
const canonOf = (chem, amt, unit) => {
  const c = CHEM[chem]; if (!c) return 0;
  if (unit === 'tr') return 0.1;
  if (unit === 'M') return amt * (c.mw || 0) / 10;
  if (unit === 'mM') return amt * (c.mw || 0) / 10000;
  if (unit === 'ug') return amt / 10000;
  if (unit === 'w' && c.st === 'l') return amt / (c.rho || 1); // liquid weighed in: g/100 mL → % v/v
  return amt;
};
function fmtAmt(chem, canon) {
  const c = CHEM[chem]; const u = c.u[0];
  if (u === 'tr') return 'pH-adjusted';
  if (u === 'M' && c.mw) { const M = canon * 10 / c.mw; return M < 0.1 ? `${fnum(M * 1000)} mM` : `${fnum(M)} M`; }
  if ((u === 'mM' || (c.fmtLow && canon < 0.5)) && c.mw) return `${fnum(canon * 10000 / c.mw)} mM`;
  if (u === 'ug') return `${fnum(canon * 10000)} µg/mL`;
  return `${fnum(canon)}%`;
}
const nameOf = k => k.split('|').map(x => CHEM[x].name).join(' or ');

/* ---------- normalization ---------- */
// Stocks can contain other stocks ('stk:<id>' rows or fill-up base). CB.stockLookup(id) is set by the UI.
const isStk = k => typeof k === 'string' && k.startsWith('stk:');
const stockOf = k => (isStk(k) && CB.stockLookup) ? CB.stockLookup(k.slice(4)) : null;
// 1× PBS (g per 100 mL): 137 mM NaCl, 2.7 mM KCl, 10 mM Na₂HPO₄, 1.8 mM KH₂PO₄
const PBS_SALTS = { nacl: 0.8006, kcl: 0.02013, na2hpo4: 0.142, kh2po4: 0.0245 };
function pbsCollapse(comp, issues) {
  const T = comp.pbs10 || 0, A = comp.pbs || 0, W = comp.dh2o || 0, V = A + W + T;
  let f = 0, salts = [];
  if (comp.nacl > 0 && comp.na2hpo4 > 0 && V > 0) {
    salts = Object.keys(PBS_SALTS).filter(k => comp[k] > 0);
    const fs = salts.map(k => comp[k] / PBS_SALTS[k]);
    if (Math.max(...fs) / Math.min(...fs) < 1.5) f = fs.reduce((a, b) => a + b, 0) / fs.length; else salts = [];
  }
  if (!T && !f) return null;
  salts.forEach(k => delete comp[k]); delete comp.pbs10;
  const S = A + 10 * T + 100 * f; const X = V > 0 ? S / V : 10;
  if (X >= 0.9 && X <= 1.12) { comp.pbs = V; delete comp.dh2o; }
  else if (X < 0.9) { comp.pbs = S; comp.dh2o = V - S; }
  else { comp.pbs = V; delete comp.dh2o; issues.push(`The buffer ends up at ${fnum(X)}× PBS. For 1× PBS use 10% (v/v) 10× PBS in water${f ? ', or 137 mM NaCl, 2.7 mM KCl, 10 mM Na₂HPO₄ and 1.8 mM KH₂PO₄ in water' : ''}.`); return X; }
  return null;
}
function normStock(stock, depth = 0, seen0 = null) {
  const comp = {}; const trace = new Set(); const issues = [];
  const seen = new Set(seen0 || []); if (stock.id) seen.add(stock.id);
  let liq = 0, byWeight = false;
  // % (w/w) rows: weigh everything to 100 g, work out the volume, convert to g / 100 mL (solids) and % v/v (liquids)
  let F = 1;
  const wwRows = (stock.rows || []).filter(r => r.unit === 'ww' && CHEM[r.chem] && +r.amt > 0);
  if (wwRows.length) {
    let mass = 0, vol = 0;
    for (const r of wwRows) { const c = CHEM[r.chem]; const m = +r.amt; mass += m; vol += c.st === 'l' ? m / (c.rho || 1) : m * c.psv; }
    const sb = stockOf(stock.base); const b = CHEM[stock.base];
    const rhoB = b ? (b.rho || 1) : sb && depth < 5 && !seen.has(sb.id) ? mixProps(normStock(sb, depth + 1, seen).comp).rho : 1;
    vol += Math.max(0, 100 - mass) / rhoB;
    if (mass > 100.0001) issues.push(`The components add up to ${fnum(mass)}% by weight (more than 100%).`);
    F = vol > 0 ? 100 / vol : 1;
  }
  const addSub = (key, frac) => {
    const sub = stockOf(key);
    if (!sub) { issues.push('A stock used as a component no longer exists.'); return; }
    if (seen.has(sub.id) || depth > 5) { issues.push(`${sub.name} cannot contain itself.`); return; }
    const N = normStock(sub, depth + 1, seen);
    for (const [k, v] of Object.entries(N.comp)) comp[k] = (comp[k] || 0) + v * frac / 100;
    N.trace.forEach(k => trace.add(k)); if (N.byWeight) byWeight = true;
    N.issues.forEach(x => issues.push(`${sub.name}: ${x}`));
  };
  for (const r of stock.rows || []) {
    const amt = +r.amt;
    if (isStk(r.chem)) { if (amt > 0) { addSub(r.chem, amt); liq += amt; } continue; }
    const c = CHEM[r.chem]; if (!c) continue;
    if (!(amt > 0) && r.unit !== 'tr') continue;
    let v = canonOf(r.chem, amt, r.unit);
    if (r.unit === 'tr') trace.add(r.chem);
    if (r.unit === 'ww') { byWeight = true; v = c.st === 'l' ? amt / (c.rho || 1) * F : amt * F; }
    if (c.expand) { // e.g. 16% PFA: liquid volume brings water + solute
      for (const [k, f] of Object.entries(c.expand)) comp[k] = (comp[k] || 0) + v * f / 100;
      comp.dh2o = (comp.dh2o || 0) + v; liq += v; continue;
    }
    comp[r.chem] = (comp[r.chem] || 0) + v;
    if (c.st === 'l' && r.unit !== 'tr') liq += v;
  }
  if (liq > 100.0001) issues.push(`The liquids add up to ${fnum(liq)}% of the volume (more than 100%).`);
  const fill = Math.max(0, 100 - liq);
  if (isStk(stock.base)) { if (fill > 0) addSub(stock.base, fill); }
  else {
    const base = CHEM[stock.base] && CHEM[stock.base].st === 'l' ? stock.base : null;
    if (base) comp[base] = (comp[base] || 0) + fill;
    else if (liq < 99.5) issues.push('No solvent selected to fill up the volume.');
  }
  const pbsX = pbsCollapse(comp, issues);
  let base = isStk(stock.base) ? null : stock.base;
  if (base && !(comp[base] > 0) && comp.pbs > 0 && (base === 'dh2o' || base === 'pbs10')) base = 'pbs';
  return { comp, trace, issues: [...new Set(issues)], liq, byWeight, pbsX, base };
}
// does stock (id) use stock (target) anywhere inside it?
function stockUses(stock, targetId, depth = 0) {
  if (!stock || depth > 6) return false;
  const keys = (stock.rows || []).map(r => r.chem).concat(stock.base || []);
  return keys.some(k => isStk(k) && (k.slice(4) === targetId || stockUses(stockOf(k), targetId, depth + 1)));
}

/* ---------- recipe matching ---------- */
// recipes published by weight: convert their numbers to the same units as the normalized stock (g / 100 mL, % v/v)
function reqOf(rx) {
  if (!rx.ww) return rx.c || {};
  if (rx._req) return rx._req;
  const idx = RECIPES.filter(x => x.rid === rx.rid).indexOf(rx);
  const canon = normStock(recipeStock(rx.rid, idx)).comp;
  const out = {};
  for (const [k, v] of Object.entries(rx.c || {})) {
    const k0 = k.split('|')[0]; const v0 = typeof v === 'number' ? v : v && v.lo != null ? v.v : v && typeof v.opt === 'number' ? v.opt : null;
    const f = v0 && canon[k0] ? canon[k0] / v0 : 1;
    out[k] = typeof v === 'number' ? v * f : v && v.lo != null ? { lo: v.lo * f, hi: v.hi * f, v: v.v * f } : v && typeof v.opt === 'number' ? Object.assign({}, v, { opt: v.opt * f }) : v;
  }
  return (rx._req = out);
}
function matchRecipe(N, rx) {
  const comp = N.comp; const diffs = []; let bad = 0, err = 0;
  const aqAmt = [...AQB].reduce((a, k) => a + (comp[k] || 0), 0);
  const req = reqOf(rx);
  const reqKeys = new Set(); Object.keys(req).forEach(k => k.split('|').forEach(x => reqKeys.add(x)));
  if (rx.main) reqKeys.add(rx.main);
  // an organic fill-up solvent (e.g. DMSO in FOCMS) is part of the recipe; water in it is a deviation
  const aqBase = rx.base === 'aq' || AQB.has(rx.base);
  const orgBase = rx.base && !aqBase && CHEM[rx.base] ? rx.base : null;
  if (orgBase) {
    reqKeys.add(orgBase);
    if ((comp[orgBase] || 0) < 50) { bad++; diffs.push({ kind: 'amt', chem: orgBase, have: comp[orgBase] || 0, want: 70, range: [50, 100] }); }
    if (aqAmt > 2) { bad++; diffs.push({ kind: 'extra', chem: comp.dh2o ? 'dh2o' : 'pbs', amt: aqAmt }); }
  }
  if (rx.exact) {
    if (!(comp[rx.base] > 0)) return { bad: 9, diffs: [{ kind: 'base' }], err: 9 };
    const extras = Object.keys(comp).filter(k => comp[k] > 1e-9 && k !== rx.base);
    if (!extras.length) return { bad: 0, diffs, err: 0, conc: null, s: 1 };
    return { bad: extras.length, diffs: extras.map(k => ({ kind: 'extra', chem: k, amt: comp[k] })), err: extras.reduce((a, k) => a + comp[k] / 100 + (AQB.has(k) ? 0 : 3), 0) };
  }
  if (rx.base === null && aqAmt > 2) { bad++; diffs.push({ kind: 'extra', chem: AQB.has('dh2o') && comp.dh2o ? 'dh2o' : 'pbs', amt: aqAmt }); }
  for (const k of Object.keys(comp)) {
    if (!(comp[k] > 1e-9)) continue;
    if (AQB.has(k) && (aqBase || orgBase)) continue;
    if (reqKeys.has(k)) continue;
    bad++; diffs.push({ kind: 'extra', chem: k, amt: comp[k] });
  }
  const amtOf = k => k.split('|').reduce((a, x) => a + (comp[x] || 0), 0);
  let s = 1, conc = null;
  const nums = Object.entries(req).filter(([, v]) => typeof v === 'number');
  if (rx.main) {
    conc = comp[rx.main] || 0;
    if (!conc) { bad += 3; diffs.push({ kind: 'missing', chem: rx.main }); }
    else if (rx.mainMin && conc < rx.mainMin) { bad++; diffs.push({ kind: 'amt', chem: rx.main, have: conc, want: rx.mainMin, range: [rx.mainMin, 100] }); }
  } else if (nums.length) {
    let a = 0, b = 0; nums.forEach(([k, v]) => { a += amtOf(k) * v; b += v * v; }); s = b ? a / b : 1;
    if (rx.rel) conc = s * (rx.full || 100);
  }
  const scaled = rx.rel || rx.range;
  for (const [k, v] of Object.entries(req)) {
    const have = amtOf(k);
    if (v && v.tr) { if (!have) { bad++; diffs.push({ kind: 'missing', chem: k, trace: true }); } continue; }
    if (v && v.lo != null) {
      if (!have) { bad++; diffs.push({ kind: 'missing', chem: k, want: v.v }); err += 1; }
      else if (have < v.lo * 0.97 || have > v.hi * 1.03) { bad++; diffs.push({ kind: 'amt', chem: k, have, want: v.v, range: [v.lo, v.hi] }); err += 1; }
      continue;
    }
    if (v && v.opt != null) {
      const wo = v.opt === 'tr' ? 0 : (rx.rel ? s : 1) * v.opt;
      if (have && v.opt !== 'tr' && Math.abs(have - wo) > 0.35 * wo) { bad++; diffs.push({ kind: 'amt', chem: k, have, want: wo }); }
      continue;
    }
    const want = scaled ? v * s : v;
    const tol = Math.max(0.25 * want, 1e-7);
    if (!have) { bad++; diffs.push({ kind: 'missing', chem: k, want: v }); err += 1; }
    else if (Math.abs(have - want) > tol) { bad++; diffs.push({ kind: 'amt', chem: k, have, want }); err += Math.min(3, Math.abs(Math.log(have / want))); }
    else err += Math.abs(have - want) / want;
  }
  if (rx.range && (s < rx.range[0] || s > rx.range[1])) {
    const [k, v] = nums[0]; bad++; diffs.push({ kind: 'amt', chem: k, have: amtOf(k), want: v * clamp(s, rx.range[0], rx.range[1]), range: rx.range.map(x => x * v) });
  }
  if (!rx.range && !rx.rel && !rx.main && nums.length && (s < 0.75 || s > 1.3) && !diffs.some(d => d.kind === 'amt')) bad++;
  if (rx.rel && (s < 0.08 || s > 1.15)) { bad++; diffs.push({ kind: 'scale', s }); }
  return { bad, diffs, err, conc, s };
}
function snapConc(rid, conc) {
  const r = R[rid]; if (conc == null) return { conc: null, listed: true };
  const cs = r.concs;
  if (!cs) return { conc: null, listed: Math.abs(conc - 100) < 15 || conc == null };
  let best = null; for (const c of cs) if (best == null || Math.abs(c - conc) < Math.abs(best - conc)) best = c;
  if (Math.abs(best - conc) <= Math.max(2.5, 0.08 * best)) return { conc: best, listed: true };
  return { conc: Math.round(conc), listed: false };
}

/* ---------- generic properties of an arbitrary mixture ---------- */
// Volume-additive model. Liquids are in % (v/v) of the final volume, solids in g per 100 mL.
// Dissolved solids take up c × psv mL per 100 mL; that volume comes out of the fill-up solvent (base).
// A solid's own index follows from its refractive increment in water: n_s = 1.333 + 100 × dn / psv.
const SALT = new Set(['nacl', 'kcl', 'na2hpo4', 'kh2po4', 'na2co3', 'nahco3', 'lioh', 'tris', 'boric', 'azide', 'edta', 'khp', 'sulfite']);
function mixProps(comp, base = null) {
  let w = 0, a = 0, h = 0, lf = 0, sol = 0, phiS = 0;
  const fx = { kL: 0, kH: 0, kC: 0, kM: 0, fp: 0, ag: 0, size: 0, hyper: 0 }; let cap = 0.3;
  const haz = new Set(); let hood = false; const fl = {}; let perm = 0, block = 0, cd = 0;
  const liq = {}, solids = {};
  for (const [k, amt] of Object.entries(comp)) {
    const c = CHEM[k]; if (!c || !(amt > 0)) continue;
    c.haz.forEach(x => haz.add(x)); if (c.hood) hood = true;
    if (c.st === 'l') { liq[k] = amt / 100; lf += amt / 100; }
    else { solids[k] = amt; sol += amt; phiS += amt * c.psv / 100; }
    const e = c.fx; if (!e) continue;
    const q = e.m === 'f' ? amt / 100 : amt;
    if (e.kLq) fx.kL += e.kLq * q * q;
    if (e.kL) { fx.kL += e.kL * q; cap = Math.max(cap, e.cap || 0.6 + 0.4 * Math.min(1, q)); }
    if (e.kLp) fx.kL += e.kLp * q;
    if (e.kLs) { fx.kL += e.kLs[0] * Math.log(1 + q / e.kLs[1]); cap = 1; }
    ['kH', 'kC', 'kM', 'fp', 'ag', 'size', 'hyper'].forEach(p => { if (e[p]) fx[p] += e[p] * q; });
    if (e.perm && q >= e.perm) perm = 1;
    if (e.block && q >= e.block) block = 1;
    if (e.cd && q >= e.cd) cd = 1;
    if (e.sds && q >= e.sds) fl.sds = true;
    if (e.h2o2 && q >= e.h2o2) fl.h2o2 = true;
    if (e.azide && q >= e.azide) fl.azide = true;
    if (e.acid && q >= e.acid) fl.acid = true;
    if (e.fixer && q >= e.fixer) fl.fixer = true;
  }
  // miscibility classes (liquids only)
  for (const [k, f] of Object.entries(liq)) { const c = CHEM[k]; if (c.cls === 'w') w += f; else if (c.cls === 'a') a += f; else h += f; }
  if (lf > 0) { w /= lf; a /= lf; h /= lf; } else { w = 1; }
  // solids displace the fill-up solvent (or all liquids proportionally when there is no single solvent)
  const phi = Object.assign({}, liq);
  const bk = base && phi[base] > 0 ? base : Object.keys(phi).sort((x, y) => phi[y] - phi[x])[0];
  let over = 0;
  if (phiS > 0 && lf > 0) {
    if (bk && phi[bk] >= phiS) phi[bk] -= phiS;
    else { const tot = Object.values(phi).reduce((s2, x) => s2 + x, 0); const keep = Math.max(0, tot - phiS) / tot; for (const k of Object.keys(phi)) phi[k] *= keep; over = Math.max(0, phiS - tot); }
  }
  let ri = 0, rho = 0, lnEta = 0, lsum = 0;
  for (const [k, f] of Object.entries(phi)) { const c = CHEM[k]; ri += f * c.ri + (c.riQ || 0) * f * f; rho += f * (c.rho || 1); lsum += f; }
  for (const [k, f] of Object.entries(liq)) lnEta += (f / lf) * Math.log(CHEM[k].eta || 1);
  for (const [k, cc] of Object.entries(solids)) {
    const c = CHEM[k]; const ph = cc * c.psv / 100;
    ri += ph * (1.333 + 100 * c.dn / c.psv); rho += cc / 100;
    lnEta += cc * (k === 'urea' ? 0.01 : SALT.has(k) ? 0.005 : 0.035);
  }
  if (lsum + phiS <= 0) { ri = 1.333; rho = 1; }
  else if (lf <= 0) { ri = 1.333 + Object.entries(solids).reduce((s2, [k, cc]) => s2 + CHEM[k].dn * cc, 0); rho = 1 + sol / 100 * 0.6; }
  ri = Math.min(1.6, ri);
  const eta = Math.exp(lnEta);
  const visc = clamp(1 + 1.6 * Math.log10(Math.max(1, eta)) + 0.03 * sol, 1, 8);
  // melting and boiling: a nearly pure liquid freezes at its own m.p.; the most volatile major solvent sets the b.p.
  let mp = null, bp = null;
  for (const [k, f] of Object.entries(liq)) {
    const c = CHEM[k];
    if (c.mp != null && f >= 0.95 && phiS < 0.05) mp = c.mp;
    if (c.bp != null && f / lf >= 0.5 && (c.cls !== 'w' || k === 'ammonia')) bp = bp == null ? c.bp : Math.min(bp, c.bp);
  }
  const split = w > 0.1 && h > 0.1 && a < 0.4;
  const phase = split ? AQ : (h >= 0.6 && w < 0.05) ? 'hyd' : (a >= 0.15 || h > 0.03) ? 'alc' : AQ;
  return { comp: { w, a, h }, ri, rho, sol, phiS, over, eta, visc, mp, bp, fx, cap, haz: [...haz], hood, flags: fl, perm, block, cd, split, phase };
}
const hash = str => { let x = 5381; for (let i = 0; i < str.length; i++) x = ((x << 5) + x + str.charCodeAt(i)) >>> 0; return x.toString(36); };

function nearText(near) {
  if (!near) return 'It matches no recipe of the validated protocols.';
  const parts = near.diffs.slice(0, 4).map(d => {
    if (d.kind === 'extra') return `extra ${CHEM[d.chem] ? CHEM[d.chem].name : d.chem} (${fmtAmt(d.chem, d.amt)})`;
    if (d.kind === 'missing') return `missing ${nameOf(d.chem)}${d.trace ? ' (pH adjustment)' : d.want ? ` (${fmtAmt(d.chem.split('|')[0], d.want)})` : ''}`;
    if (d.kind === 'amt') return `${nameOf(d.chem)} ${fmtAmt(d.chem.split('|')[0], d.have)} (expected ${d.range ? d.range.map(x => fmtAmt(d.chem.split('|')[0], x)).join('–') : fmtAmt(d.chem.split('|')[0], d.want)})`;
    if (d.kind === 'scale') return 'overall strength out of range';
    if (d.kind === 'base') return 'not the pure buffer';
    return '';
  }).filter(Boolean);
  return `Closest recipe: ${R[near.rid].name}${parts.length ? '. Differences: ' + parts.join('; ') : ''}.`;
}

function identify(stock) {
  const N = normStock(stock);
  const P = mixProps(N.comp, N.base);
  const issues = N.issues.slice(); const notes = [];
  if (P.comp.w >= 0.5) for (const [k, cc] of Object.entries(N.comp)) { const c = CHEM[k]; if (c && c.solMax && cc > c.solMax * 1.05) issues.push(`${c.name} at ${fmtAmt(k, cc)} is above its solubility in water (about ${c.solMax}% w/v at room temperature); it will not dissolve completely.`); }
  if (P.phiS > 0.82 || P.over > 0) issues.push('There is too much solid for this volume: not enough solvent is left to dissolve it.');
  if (N.comp.azide && N.comp.dcm) issues.push('Sodium azide and dichloromethane can form explosive diazidomethane. Keep them apart.');
  if (P.split) issues.push('Aqueous and hydrophobic components do not mix: the solution separates into two phases.');
  if (P.flags.azide && P.flags.acid) issues.push('Sodium azide + acid releases toxic HN₃ gas. Never mix them.');
  if (N.comp.h2o2 && N.comp.acetone) issues.push('Do not mix hydrogen peroxide with acetone: it can form explosive peroxides.');
  if (Object.keys(N.comp).some(k => CHEM[k] && CHEM[k].st === 's' && !CHEM[k].orgSol && N.comp[k] > 0.05) && P.comp.h > 0.6) issues.push('Solids such as salts, sugars and detergents do not dissolve in hydrophobic solvents.');
  let best = null, near = null;
  for (const rx of RECIPES) {
    const m = matchRecipe(N, rx);
    if (m.bad === 0) { if (!best || m.err < best.m.err) best = { rx, m }; }
    else if (!near || m.bad < near.m.bad || (m.bad === near.m.bad && m.err < near.m.err)) near = { rx, m };
  }
  const usedCh = Object.keys(N.comp).filter(k => N.comp[k] > 0);
  usedCh.forEach(k => { if (CHEM[k] && CHEM[k].note && !AQB.has(k)) notes.push(`${CHEM[k].name}: ${CHEM[k].note}`); });
  if (best && !issues.length) {
    const { rx, m } = best;
    const sn = rx.conc != null ? { conc: rx.conc, listed: true } : rx.keepConc ? { conc: +(+m.conc).toPrecision(3), listed: true } : snapConc(rx.rid, rx.main || rx.rel ? m.conc : null);
    if (rx.base && rx.base !== 'aq' && !rx.exact) {
      const hasB = k => (N.comp[k] || 0) > 0;
      if (rx.base === 'pbs' && !hasB('pbs') && (hasB('dh2o') || hasB('pb'))) notes.unshift('The recipe uses PBS; water was used (osmolarity differs).');
      if (rx.base === 'dh2o' && hasB('pbs') && !hasB('dh2o') && rx.main) notes.unshift('The recipe dilutes in water; PBS was used.');
    }
    if (rx.note) notes.unshift(rx.note);
    if (!sn.listed && R[rx.rid].concs) notes.unshift(`${R[rx.rid].name} ${sn.conc}% is not a standard step of the series (${R[rx.rid].concs.map(c => CB.concLabel(rx.rid, c) || '100%').join(' / ')}).`);
    const label = CB.stepLabel({ rid: rx.rid, conc: sn.conc });
    return { status: 'match', rid: rx.rid, conc: sn.conc, listed: sn.listed, alt: rx.alt || null, label, notes, issues, props: P, norm: N };
  }
  const cl = best ? { rid: best.rx.rid, diffs: [] } : near ? { rid: near.rx.rid, diffs: near.m.diffs } : null;
  return { status: issues.length && !best ? 'invalid' : 'custom', rid: null, conc: null, near: cl, nearText: nearText(cl), notes, issues, props: P, norm: N };
}

/* ---------- custom reagent registration ---------- */
// stocks made by weight are described the way they were weighed out
const UNIT_SHORT = { ww: '% (w/w)', w: '% (w/v)', v: '% (v/v)', M: ' M', mM: ' mM', ug: ' µg/mL' };
function fmtByWeight(stock) {
  const parts = (stock.rows || []).filter(r => CHEM[r.chem] && (r.unit === 'tr' || +r.amt > 0)).map(r => r.unit === 'tr' ? 'pH-adjusted with ' + CHEM[r.chem].name : `${fnum(+r.amt)}${UNIT_SHORT[r.unit] || '%'} ${CHEM[r.chem].name}`);
  const b = CHEM[stock.base];
  return parts.join(', ') + (b ? ' in ' + b.name : '');
}
function fmtStock(stock) {
  const N = normStock(stock);
  if (N.byWeight && !(stock.rows || []).some(r => isStk(r.chem)) && !isStk(stock.base)) return fmtByWeight(stock);
  let solvent = CHEM[stock.base] && N.comp[stock.base] > 0 ? stock.base : null;
  if (!solvent) { // a stock as fill-up base, or PBS made from 10× PBS / salts: name the main liquid as the solvent
    let mx = 0; for (const [k, v] of Object.entries(N.comp)) if (CHEM[k] && CHEM[k].st === 'l' && v > mx) { mx = v; solvent = k; }
    if (mx < 30) solvent = null;
  }
  const nm = k => k === 'pbs' && N.pbsX ? `PBS (${fnum(N.pbsX)}×)` : CHEM[k].name;
  const lc = n => /^[A-Z][a-z]/.test(n) ? n[0].toLowerCase() + n.slice(1) : n;
  const amtName = (k, v) => { const a = CHEM[k].active; return a ? `${fnum(v * a[1] / 100)}% ${a[0]} (${fnum(v)}% of the ${a[1]}% stock)` : `${fmtAmt(k, v)} ${nm(k)}`; };
  const parts = Object.entries(N.comp).filter(([k, v]) => v > 1e-9 && k !== solvent && CHEM[k]).map(([k, v]) => N.trace.has(k) ? 'pH-adjusted with ' + lc(CHEM[k].name) : amtName(k, v));
  return parts.length ? `${parts.join(', ')}${solvent ? ' in ' + nm(solvent) : ''}` : (solvent ? nm(solvent) : 'nothing added');
}
function resolveStock(stock) {
  const id = identify(stock);
  if (id.status === 'match') return { rid: id.rid, conc: id.conc, custom: false, ident: id };
  const key = 'mix_' + hash(JSON.stringify(Object.entries(id.norm.comp).filter(([, v]) => v > 0).sort()) + '|' + stock.name);
  if (!R[key]) {
    const P = id.props;
    const isWash = P.phase === AQ && P.comp.w >= 0.9 && !P.flags.h2o2 && !P.flags.acid && !P.flags.sds && !P.flags.fixer && P.fx.kH < 0.003 && P.sol < 3 && P.fx.kL < 0.004;
    const isRim = (P.phase === 'hyd' && P.ri >= 1.5) || (P.phase === AQ && P.ri >= 1.44);
    const liq = P.phase === 'hyd' ? [240, 232, 190, .24] : P.phase === 'alc' ? [225, 235, 245, .14] : P.ri > 1.43 ? [236, 232, 214, .22] : [214, 230, 238, .18];
    R[key] = Object.assign({ rho: 1.0, visc: 1, size: 1, kL: 0, kH: 0, kC: 0, kM: 0, fp: 0, ag: 0, cap: 0.3, haz: [] }, {
      id: key, cat: 'custom', custom: true, name: stock.name || 'Custom mixture', full: fmtStock(stock),
      phase: P.phase, comp: P.comp, ri: P.ri, rho: P.rho, visc: P.visc, mp: P.mp, bp: P.bp,
      kL: P.fx.kL, cap: P.cap, kH: P.fx.kH, kC: P.fx.kC, kM: P.fx.kM, fp: P.fx.fp, ag: P.fx.ag, size: clamp(1 + P.fx.size + 0.06 * Math.min(1, P.fx.hyper), 0.6, 1.5),
      hyper: Math.min(1, P.fx.hyper), basic: (id.norm.comp.mxda || 0) >= 10 || (id.norm.comp.quadrol || 0) >= 10,
      haz: P.haz, hood: P.hood, perm: !!P.perm, block: !!P.block, cd: !!P.cd, wash: isWash, rim: isRim,
      sds: !!P.flags.sds, h2o2: !!P.flags.h2o2, azide: !!P.flags.azide, acid: !!P.flags.acid, fixer: !!P.flags.fixer,
      harsh: !!(P.flags.sds || P.flags.acid || P.fx.kH > 0.01),
      meoh: (id.norm.comp.methanol || 0) >= 10, meohC: (id.norm.comp.methanol || 0) / 100,
      melBleach: !!P.flags.h2o2 && P.phase === AQ, h2o2org: !!P.flags.h2o2 && (id.norm.comp.methanol || 0) >= 50,
      liq, why: `${stock.name || 'This mixture'} is a custom mixture. ${id.nearText}`,
      desc: `Custom mixture (n ≈ ${P.ri.toFixed(3)}). ${id.nearText}`,
    });
  }
  return { rid: key, conc: null, custom: true, ident: id };
}
function chemStock(chemId) { const c = CHEM[chemId]; return { id: 'chem:' + chemId, name: c.name, base: chemId, rows: [] }; }
function recipeStock(rid, idx = 0) {
  const list = RECIPES.filter(x => x.rid === rid); const rx = list[idx] || list[0]; if (!rx) return null;
  let base = rx.base === 'aq' ? 'pbs' : rx.base || null;
  const rows = [];
  const full = Object.assign({}, rx.c || {});
  const topC = rx.main && R[rid].concs ? Math.max(...R[rid].concs) : 100;
  if (rx.main && rx.mainV == null && topC >= 100 && CHEM[rx.main].st === 'l') base = rx.main;
  else if (rx.main) full[rx.main] = rx.mainV ?? topC;
  for (const [k0, v0] of Object.entries(full)) {
    const k = k0.split('|')[0]; const c = CHEM[k];
    let v = v0;
    if (v && v.opt != null) { if (!v.inc) continue; v = v.opt; }
    if (v && v.lo != null) v = v.v;
    if (v && v.tr) { rows.push({ chem: k, amt: 0, unit: 'tr' }); continue; }
    const u = (rx.units && rx.units[k]) || (rx.ww && c.u.includes('ww') ? 'ww' : c.u[0]);
    let amt = v;
    if (u === 'M') amt = +(v * 10 / c.mw).toPrecision(3); else if (u === 'mM') amt = +(v * 10000 / c.mw).toPrecision(3); else if (u === 'ug') amt = +(v * 10000).toPrecision(3);
    else if (u === 'w' && c.st === 'l') amt = +(v * (c.rho || 1)).toPrecision(3);
    rows.push({ chem: k, amt, unit: u });
  }
  let solvent = base;
  if (!solvent) { // pure organic recipes: use the largest liquid as the fill-up solvent
    let mx = null; rows.forEach(r => { if (CHEM[r.chem].st === 'l' && r.unit === 'v' && (!mx || r.amt > mx.amt)) mx = r; });
    if (mx) { solvent = mx.chem; rows.splice(rows.indexOf(mx), 1); }
  }
  const name = rx.title || R[rid].name + (rx.sub ? ' ' + rx.sub : '') + (rx.alt ? ` (${rx.alt})` : '');
  return { name, base: solvent, rows };
}
// index of the recipe that makes a given step of a series (e.g. RTF R2)
function recipeIdx(rid, conc) {
  const list = RECIPES.filter(x => x.rid === rid);
  const i = list.findIndex(x => x.conc != null && String(x.conc) === String(conc));
  return i < 0 ? 0 : i;
}
function recipeFor(rid, pid) { const i = RECIPES.filter(x => x.rid === rid).findIndex(x => x.for && x.for.includes(pid)); return i < 0 ? 0 : i; }
const recipeName = rx => rx.title || R[rx.rid].name + (rx.sub ? ' ' + rx.sub : '') + (rx.alt ? ', ' + rx.alt : '');
const fmtVol = mL => mL >= 1 ? fnum(mL) + ' mL' : fnum(mL * 1000) + ' µL';
const fmtMass = g => g >= 1 ? fnum(g) + ' g' : g >= 0.001 ? fnum(g * 1000) + ' mg' : fnum(g * 1e6) + ' µg';
const isByWeight = stock => normStock(stock).byWeight;
function prepLines(stock, V) {
  const out = []; const byW = isByWeight(stock);
  for (const r of stock.rows) {
    const a = +r.amt;
    if (isStk(r.chem)) { const sub = stockOf(r.chem); if (sub && a > 0) out.push(`${sub.name} (stock): ${fmtVol(a * V / 100)}`); continue; }
    const c = CHEM[r.chem]; if (!c) continue;
    if (r.unit === 'tr') { out.push(`${c.name}: add dropwise to the target pH`); continue; }
    if (!(a > 0)) continue;
    if (r.unit === 'v') { out.push(`${c.name}: ${fmtVol(a * V / 100)}`); continue; }
    const g = (r.unit === 'ww' || r.unit === 'w' ? a : canonOf(r.chem, a, r.unit)) * V / 100;
    out.push(`${c.name}: ${fmtMass(g)}${c.st === 'l' ? ' (weigh)' : ''}`);
  }
  const sb = stockOf(stock.base);
  const bName = sb ? `${sb.name} (stock)` : CHEM[stock.base] ? CHEM[stock.base].name : null;
  if (bName) out.push(byW ? `${bName}: add to ${fnum(V)} g total` : `${bName}: fill up to ${fnum(V)} mL`);
  return out;
}

/* ---------- what is in the ready-made solutions and kits ---------- */
// kind: 'open' = published formulation (can be prepared), 'kit' = commercial, composition not disclosed.
// parts[].recipe = index into RECIPES of that reagent (for "Prepare as stock").
const PRODUCT_INFO = {
  macsPerm: { kind: 'kit', src: 'Miltenyi Biotec, MACS® Clearing Kit data sheet',
    parts: [{ title: 'Permeabilization Solution', items: [['Composition', 'not disclosed by the manufacturer'], ['Supplied in', 'buffer with stabilizer and 0.09% sodium azide'], ['Use', 'ready to use']] }],
    note: 'Store at 2–8 °C, protected from light. Contains sodium azide: never mix with acids.' },
  macsDeepPerm: { kind: 'kit', src: 'Miltenyi Biotec, MACS® Deep Clearing Kit data sheet (2024)',
    parts: [{ title: 'Deep Permeabilization Solution', items: [['Composition', 'not disclosed by the manufacturer'], ['Supplied in', 'contains 0.09% sodium azide'], ['Kit content', '100 mL'], ['Use', 'ready to use']] }],
    note: 'Store at 2–8 °C, protected from light. Contains sodium azide: never mix with acids. The kit also holds 87.5 mL Deep Antibody Staining Solution (8×) and 100 mL Deep Clearing Solution.' },
  macsDeepClear: { kind: 'kit', src: 'Miltenyi Biotec, MACS® Deep Clearing Kit data sheet (2024)',
    parts: [{ title: 'Deep Clearing Solution', items: [['Composition', 'not disclosed; described as a non-toxic organic solvent'], ['Refractive index', '1.556–1.562'], ['Kit content', '100 mL'], ['Use', 'ready to use']] }],
    note: 'May freeze at 2–8 °C: store in aliquots and bring to room temperature before use. Not compatible with all plastics: use polypropylene tubes. Image in MACS Imaging Solution.' },
  macsClear: { kind: 'kit', src: 'Miltenyi Biotec, MACS® Clearing Kit data sheet',
    parts: [{ title: 'Clearing Solution', items: [['Composition', 'not disclosed; described as a non-toxic organic solvent'], ['Refractive index', '1.556–1.562'], ['Use', 'ready to use']] }],
    note: 'May freeze at 2–8 °C: store in aliquots and bring to room temperature before use. Keep the sample in polypropylene or glass. Image in MACS Imaging Solution.' },
  easyindex: { kind: 'kit', src: 'LifeCanvas Technologies',
    parts: [{ title: 'EasyIndex', items: [['Composition', 'not disclosed by the manufacturer'], ['Type', 'aqueous RI-matching medium'], ['Refractive index', '1.52']] },
      { title: 'Open alternative used in the SHIELD paper (n 1.458)', items: [['Iohexol', '125 g'], ['Diatrizoic acid', '3 g'], ['N-Methyl-D-glucamine', '5 g'], ['Distilled water', '100 mL, then adjust to n 1.458 with water']], src: 'Park et al., 2019' }] },
  shieldOff: { kind: 'open', src: 'Park et al., 2019 (Nat Biotechnol 37:73); LifeCanvas SHIELD protocol',
    parts: [{ title: 'Published formulation', items: [['1× PBS, ice-cold', 'solvent'], ['GE38 resin (polyglycerol-3-polyglycidyl ether, P3PE)', 'clear supernatant of a 10–20% (w/v) suspension']],
      note: 'Most of the resin does not dissolve: vortex, centrifuge and keep the clear supernatant. 4 °C for 24 h after SHIELD perfusion, or 3 days for PFA-fixed tissue.' },
      { title: 'LifeCanvas SHIELD kit', items: [['SHIELD-Epoxy solution', '50%'], ['SHIELD-Buffer solution', '25%'], ['Water', '25%']], note: 'Incubate at 4 °C with gentle shaking.' }] },
  shieldOn: { kind: 'open', src: 'Park et al., 2019; LifeCanvas SHIELD protocol',
    parts: [{ title: 'Published formulation', items: [['Sodium carbonate buffer', '0.1 M, pH 10'], ['Temperature', 'prewarmed to 37 °C']], note: 'No epoxide in this step: the epoxide is already in the tissue; pH 10 and 37 °C start the cross-linking (24 h).', recipe: 'shieldOn' },
      { title: 'LifeCanvas SHIELD kit', items: [['SHIELD-ON Buffer', 'ready to use']], note: '24 h at 37 °C; about 20 mL for a mouse brain, 40 mL for a rat brain.' }] },
  switchOff: { kind: 'open', src: 'Murray et al., 2015 (Cell 163:1500)',
    parts: [{ title: 'pH 3 SWITCH-off solution', items: [['PBS titrated to pH 3 with HCl', '50% (v/v)'], ['0.1 M HCl', '25% (v/v)'], ['0.1 M potassium hydrogen phthalate (KHP)', '25% (v/v)'], ['Glutaraldehyde', '4–10% (added to fresh pH 3 solution)']],
      note: 'Wash PFA-fixed tissue in the pH 3 solution, then replace it with fresh solution containing glutaraldehyde; 2 days at 4 °C with gentle shaking.', recipe: 'switchOff' }] },
  switchOn: { kind: 'open', src: 'Murray et al., 2015 (Cell 163:1500)',
    parts: [{ title: 'SWITCH-on solution', items: [['PBS (pH 7.4)', 'solvent'], ['Glutaraldehyde', '1–4%']],
      note: '2 days at 4 °C, then 2–7 h at 37 °C. Then wash 1 day in PBS, inactivate leftover glutaraldehyde in 4% glycine + 4% acetamide (1 day, 37 °C) and wash 1 day in PBS.', recipe: 'switchOn' }] },
  deep2: { kind: 'open', src: 'Pende et al., 2020 (Sci Adv 6:eaba0365)',
    parts: [{ title: 'Solution-2 (n 1.45)', items: [['Meglumine diatrizoate', 'about 50% (w/w), e.g. 10 g in 10 mL PBS'], ['PBS', 'pH 9–9.3'], ['Refractive index', 'adjusted to 1.45 with more meglumine diatrizoate']], recipe: 'deep2' },
      { title: 'Solution-2.2 (n 1.48)', items: [['Meglumine diatrizoate', '11 g'], ['PBS (pH 9–9.3)', '9 mL'], ['Antipyrine', '2 g'], ['N-Methylnicotinamide', '0.8 g']] }],
    note: 'Solution-2.1 is 4 parts Solution-2 with 1 part VECTASHIELD.' },
  rtf: { kind: 'open', src: 'Yu et al., 2018 (Sci Rep 8:1964)',
    parts: [{ title: 'R1', items: [['Triethanolamine', '30% (v/v)'], ['Formamide', '40% (v/v)'], ['Distilled water', '30% (v/v)']], recipe: 'rtf@1' },
      { title: 'R2', items: [['Triethanolamine', '60% (v/v)'], ['Formamide', '25% (v/v)'], ['Distilled water', '15% (v/v)']], recipe: 'rtf@2' },
      { title: 'R3 (final medium)', items: [['Triethanolamine', '70% (v/v)'], ['Formamide', '15% (v/v)'], ['Distilled water', '15% (v/v)']], recipe: 'rtf@3' }],
    note: 'Used in sequence R1 → R2 → R3 at room temperature. Formamide is toxic: work in a fume hood.' },
  imes: { kind: 'open', src: 'Serizawa et al., 2019 (Development 146:dev174938)',
    parts: [{ title: 'IMES solution', items: [['Omnipaque 350 (iohexol)', 'base'], ['Monoethanolamine (MEA)', '20% (v/v)'], ['Saponin', '2% (w/v)'], ['Triton X-100', '0.1% (v/v)'], ['D-Sorbitol', '5% (w/v)'], ['EDTA', '2.5 mM'], ['Sodium azide', '0.05% (w/v)']], recipe: 'imes' },
      { title: 'Permeabilization buffer (before IMES)', items: [['PHEM buffer', 'solvent'], ['Saponin', '2% (w/v)'], ['D-Sorbitol', '5% (w/v)'], ['Sodium azide', '0.05% (w/v)']] }],
    note: 'Permeabilization buffer for more than 8 h, then permeabilization buffer : IMES 2:1 and 1:1 (24–48 h each), then 100% IMES (24–48 h), all at room temperature.' },

  focusclear: { kind: 'kit', src: 'CelExplorer Labs (Taiwan); used for insect brains by Liu & Chiang, 2003, and as the CLARITY imaging medium',
    parts: [{ title: 'FocusClear', items: [['Composition', 'not disclosed by the manufacturer; Hama et al., 2015 list diatrizoic acid (Hypaque) as the main component'], ['Type', 'aqueous RI-matching medium'], ['Refractive index', 'about 1.45 (1.43 measured at 27 °C by Hama et al., 2015)']] },
      { title: 'Open alternative (Costantini et al., 2015)', items: [['2,2′-Thiodiethanol (TDE)', '63% (v/v)'], ['PBS', '37% (v/v)'], ['Refractive index', 'about 1.45']] }],
    note: 'Expensive and does not remove lipids: thick tissue needs delipidation (CLARITY, FACT) first. White precipitates can form within a week (Hama et al., 2015).' },
  descale: { kind: 'kit', src: 'FUJIFILM Wako, SCALEVIEW-S kit (Hama et al., 2015)',
    parts: [{ title: 'deScale solution', items: [['Composition', 'not given in the kit protocol read here'], ['Use', 'ready to use, at 4 °C, between the urea steps']] }] },
  hyclear: { kind: 'open', src: 'Nasseri et al., 2022 (Cells 11:3854)',
    parts: [{ title: 'HyClear', items: [['Hyperbranched polyglycerol (HPG, 1 kDa)', '0.78 g/mL'], ['DMSO', '30% (v/v)'], ['Urea', '6.4 M'], ['PBS', 'solvent'], ['Refractive index', '1.47 (viscosity 12.7 cP)']] }],
    note: 'Concentrations as given in the paper. HPG protects fluorescent proteins from DMSO; urea limits shrinkage. Add straight to the well after fixation: spheroids clear in about 20 min.' },
  hemaaam: { kind: 'open', src: 'Wang et al., 2025 (Bio-protocol 15:e5497)',
    parts: [{ title: 'Clearing solution (antipyrine/TDE)', items: [['Antipyrine', '1.88 g'], ['2,2′-Thiodiethanol (TDE)', '2.06 mL'], ['Distilled water', '1.08 mL'], ['Dissolve', '40 °C, 4 h']], recipe: 'atptde' },
      { title: 'Prepolymer (per mL)', items: [['Antipyrine/TDE clearing solution', '0.9 mL'], ['Acrylamide', '0.3 g'], ['HEMA : PEG diacrylate 700 (15:1 mol)', '0.1 mL'], ['VA-044, 10% in water', '15 µL'], ['Mix at', '45 °C']] }],
    note: 'The cleared organ is polymerized in the prepolymer in a mold at 37 °C for 24 h. Keep relative humidity below 60%; handle TDE in a fume hood.' },
};

Object.assign(CB, { CHEM_GROUPS, CHEMS, CHEM, UNIT_LABEL, PRODUCTS, PROCESSES, LABELING, RECIPES, PRODUCT_INFO, normStock, identify, resolveStock, chemStock, recipeStock, recipeIdx, recipeFor, recipeName, prepLines, fmtStock, fmtAmt, fnum, isStk, stockUses, isByWeight });
if (typeof module !== 'undefined' && module.exports) module.exports = CB;
})(typeof window !== 'undefined' ? window : globalThis);
