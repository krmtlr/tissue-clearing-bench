/* ===== Tissue Clearing Bench: user interface ===== */
(function () {
'use strict';
const CB = window.CB;
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = CB.clamp, lerp = CB.lerp;
const pct = x => Math.round(clamp(x) * 100);
const num = (x, d = 3) => x.toFixed(d);
const reduceMotion = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();

const CAT_COLOR = { custom: '#b0569e', fix: '#7d8e9a', dehyd: '#3d7fc0', delip: '#cc8a1f', bleach: '#c4532a', decal: '#8f7652', gel: '#8461c7', label: '#1d9c74', kit: '#5b6fd6', rim: '#0f8aa1' };
const GOALS = { ab: 'Antibody labeling', fp: 'Endogenous fluorescence (XFP)', rna: 'RNA in situ (HCR)', nuc: 'Small dyes', none: 'Clearing only' };
const goalLabel = o => o.goal === 'fp' ? `Endogenous ${o.fpType === 'tdt' ? 'tdTomato' : 'GFP'}` : GOALS[o.goal];
const GOAL_DESC = {
  ab: 'Image target proteins with a primary + fluorophore-conjugated secondary antibody.',
  fp: 'Image endogenous GFP or tdTomato in a transgenic animal (directly or boosted).',
  rna: 'Detect mRNA in the intact organ with split-initiator DNA probes and fluorescent HCR hairpins (TRISCO).',
  nuc: 'Small labels such as a nuclear dye (TO-PRO-3, PI, DAPI), lectin or dextran.',
  none: 'Optical transparency and autofluorescent anatomy only.',
};

/* ---------- tissue shapes (1 unit ≈ 0.1 mm × scale) ---------- */
function organoidPath() {
  let d = '';
  for (let i = 0; i <= 64; i++) {
    const a = i / 64 * Math.PI * 2;
    const r = 34 + 2.6 * Math.sin(5 * a) + 1.8 * Math.sin(9 * a + 1) + 1.2 * Math.sin(14 * a + 2);
    d += (i ? ' L ' : 'M ') + (r * Math.cos(a)).toFixed(1) + ' ' + (r * Math.sin(a)).toFixed(1);
  }
  return d + ' Z';
}
const SHAPES = {
  brain: { d: 'M -10 -72 C -22 -74 -26 -58 -18 -50 C -40 -48 -52 -30 -54 -5 C -56 25 -46 40 -30 46 C -38 54 -36 70 -18 74 C -8 78 8 78 18 74 C 36 70 38 54 30 46 C 46 40 56 25 54 -5 C 52 -30 40 -48 18 -50 C 26 -58 22 -74 10 -72 C 4 -71 2 -66 0 -60 C -2 -66 -4 -71 -10 -72 Z',
    detail: 'M 0 -58 L 0 44 M -30 46 C -15 40 15 40 30 46 M -10 52 C -12 60 -12 66 -10 72 M 10 52 C 12 60 12 66 10 72', hh: 76 },
  slice: { d: 'M -62 10 C -64 -20 -45 -48 -15 -52 C -6 -53 -2 -48 0 -46 C 2 -48 6 -53 15 -52 C 45 -48 64 -20 62 10 C 60 30 40 40 25 38 C 15 46 5 48 0 48 C -5 48 -15 46 -25 38 C -40 40 -60 30 -62 10 Z',
    detail: 'M -8 -20 C -12 -8 -10 4 -4 10 M 8 -20 C 12 -8 10 4 4 10 M -45 -10 C -30 -30 -12 -38 0 -40 C 12 -38 30 -30 45 -10', hh: 52 },
  cord: { d: 'M -70 -14 C -70 -21 -62 -22 -52 -21 L 52 -19 C 63 -18 70 -16 70 -9 L 70 11 C 70 18 63 20 52 20 L -52 22 C -62 22 -70 21 -70 14 Z',
    detail: 'M -66 0 C -30 -3 30 3 66 0 M -40 -21 L -44 -30 M -10 -20 L -13 -29 M 20 -19 L 18 -28 M -40 22 L -44 31 M -10 21 L -13 30 M 20 20 L 18 29', hh: 24 },
  organoid: { d: organoidPath(), detail: 'M -14 -8 a 6 6 0 1 0 12 0 a 6 6 0 1 0 -12 0 M 8 10 a 5 5 0 1 0 10 0 a 5 5 0 1 0 -10 0', hh: 38 },
  kidney: { d: 'M 10 -58 C 40 -58 58 -30 58 0 C 58 30 40 58 10 58 C -15 58 -32 44 -34 28 C -36 16 -22 12 -22 0 C -22 -12 -36 -16 -34 -28 C -32 -44 -15 -58 10 -58 Z',
    detail: 'M -22 0 C -5 -8 10 -6 20 0 M -20 -8 C -10 -20 5 -30 20 -35 M -20 8 C -10 20 5 30 20 35', hh: 58 },
  liver: { d: 'M -62 -18 C -52 -44 -12 -50 20 -42 C 50 -34 66 -14 62 6 C 58 24 30 40 0 45 C -26 49 -56 31 -63 9 C -66 -1 -65 -11 -62 -18 Z',
    detail: 'M -40 -10 C -20 -5 0 5 30 2', hh: 49 },
  heart: { d: 'M -8 -48 C -30 -54 -50 -34 -48 -9 C -46 16 -25 40 5 62 C 30 40 48 15 46 -10 C 45 -30 30 -48 12 -46 C 6 -46 2 -44 -1 -40 C -3 -45 -5 -47 -8 -48 Z',
    detail: 'M -2 -42 C -4 -56 2 -64 10 -66 M 8 -44 C 12 -56 22 -60 28 -58 M -8 -20 C 0 0 10 20 5 50', hh: 64 },
  femur: { d: 'M -12 -70 C -26 -80 -30 -62 -20 -55 C -14 -50 -10 -45 -9 -35 L -7 45 C -7 52 -16 56 -18 64 C -20 74 -6 78 0 72 C 6 78 20 74 18 64 C 16 56 7 52 7 45 L 9 -35 C 10 -45 16 -52 22 -56 C 30 -62 24 -78 10 -70 C 4 -74 -6 -74 -12 -70 Z',
    detail: 'M -4 -38 L -3 42 M 4 -38 L 3 42', hh: 76 },
  embryo: { d: 'M -10 -55 C 20 -62 45 -45 44 -18 C 43 0 30 8 28 20 C 26 35 35 45 25 55 C 15 63 -5 60 -15 50 C -25 40 -15 30 -22 22 C -40 15 -50 -5 -45 -25 C -40 -45 -25 -52 -10 -55 Z',
    detail: 'M -20 0 C -8 10 5 12 12 8 M 25 30 C 30 36 32 40 30 46', pigment: 'M 14 -30 a 4.5 4.5 0 1 0 9 0 a 4.5 4.5 0 1 0 -9 0', hh: 60 },
  cerebellum: { d: 'M -55 -20 C -58 -40 -30 -48 0 -46 C 30 -48 58 -40 55 -20 C 60 -5 62 10 52 22 C 40 38 20 44 0 44 C -20 44 -40 38 -52 22 C -62 10 -60 -5 -55 -20 Z',
    detail: 'M -48 -24 C -25 -34 25 -34 48 -24 M -53 -6 C -25 -16 25 -16 53 -6 M -51 12 C -25 2 25 2 51 12 M -40 28 C -20 20 20 20 40 28 M -12 -44 C -14 0 -14 20 -12 42 M 12 -44 C 14 0 14 20 12 42', hh: 46 },
  eye: { d: 'M 36 0 A 36 36 0 1 1 -36 0 A 36 36 0 1 1 36 0 Z',
    detail: 'M -18 -28 C -8 -36 8 -36 18 -28 M 22 26 L 34 40 M -30 10 A 31 31 0 0 0 30 10', hh: 38 },
  fat: { d: 'M -64 -6 C -62 -26 -40 -34 -18 -30 C 0 -38 24 -34 40 -26 C 60 -18 68 0 60 14 C 52 28 30 32 10 28 C -10 34 -34 32 -50 22 C -62 14 -66 6 -64 -6 Z',
    detail: 'M -30 -8 a 8 8 0 1 0 16 0 a 8 8 0 1 0 -16 0 M 8 -4 a 9 9 0 1 0 18 0 a 9 9 0 1 0 -18 0 M -6 14 a 7 7 0 1 0 14 0 a 7 7 0 1 0 -14 0', hh: 36 },
  body: { d: 'M -68 4 C -67 -4 -59 -13 -47 -17 C -44 -25 -35 -28 -30 -22 C -16 -28 10 -30 34 -26 C 54 -22 68 -10 68 6 C 68 18 58 24 47 25 L 43 33 L 33 33 L 31 25 C 10 27 -10 27 -25 25 L -27 33 L -37 33 L -38 23 C -50 21 -62 14 -68 4 Z',
    detail: 'M -26 -19 C 0 -25 30 -23 56 -13 M -20 -8 C -18 6 -14 14 -8 21 M -10 -11 C -8 4 -4 12 2 21 M 0 -13 C 2 2 6 11 12 20 M 10 -13 C 12 2 16 10 22 19 M 46 -12 C 52 -2 52 10 46 18',
    pigment: 'M -55 -6 a 3 3 0 1 0 6 0 a 3 3 0 1 0 -6 0', hh: 33 },
  block: { d: 'M -50 -46 L 46 -50 L 52 44 L -48 48 Z',
    detail: 'M -50 -30 C -30 -40 -20 -20 0 -30 C 20 -40 30 -20 50 -32 M -49 -8 C -30 -18 -20 2 0 -8 C 20 -18 30 2 51 -10 M -48 16 C -30 6 -20 26 0 16 C 20 6 30 26 51 14', hh: 50 },
};
const VIS = {
  mouse_brain: { scale: 1, mm: '1' }, rat_brain: { scale: 1.3, mm: '≈ 1' }, brain_slice: { scale: 1.15, mm: '0.7' }, thin_slice: { scale: 1.15, mm: '0.7' }, spinal_cord: { scale: 1.15, mm: '0.5' },
  organoid: { scale: 1.6, mm: '0.18' }, kidney: { scale: 1.1, mm: '0.8' }, liver: { scale: 1.2, mm: '0.9' }, heart: { scale: 1.0, mm: '0.7' },
  femur: { scale: 1.05, mm: '0.95' }, embryo: { scale: 1.1, mm: '0.8' },
  cerebellum: { scale: 0.95, mm: '0.55' }, eye: { scale: 1.4, mm: '0.33' }, adipose: { scale: 1.1, mm: '1' }, human_block: { scale: 1.3, mm: '0.77' },
  whole_body: { scale: 1.15, mm: '≈ 6' },
};

/* ---------- application state ---------- */
const app = { tissue: null, opts: null, S: null, steps: [], snaps: [], events: [], hist: [], sel: null, exam: false, last: {}, look: null, busy: false, stocks: [], openGroups: new Set() };
const STOCK_KEY = 'clearing-bench.stocks.v1';
function loadStocks() { try { const v = JSON.parse(localStorage.getItem(STOCK_KEY) || '[]'); return Array.isArray(v) ? v.filter(x => x && x.id && Array.isArray(x.rows)) : []; } catch (e) { return []; } }
function saveStocks() { try { localStorage.setItem(STOCK_KEY, JSON.stringify(app.stocks)); } catch (e) { /* storage unavailable: stocks live for this session */ } }
app.stocks = loadStocks();
const stockById = id => app.stocks.find(x => x.id === id);
CB.stockLookup = id => stockById(id); // lets a stock use other stocks as components

/* ---------- helpers ---------- */
function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; t.setAttribute('role', 'status');
  document.body.appendChild(t); setTimeout(() => t.remove(), 2600);
}
function confirmDlg(title, body, ok = 'Continue', cancel = 'Cancel') {
  const d = $('#dlg-confirm');
  d.innerHTML = `<div class="dlg-h"><h2>${esc(title)}</h2></div><div class="dlg-b"><p style="margin:0">${body}</p></div>
    <div class="dlg-f">${cancel ? `<button class="btn" value="no">${esc(cancel)}</button>` : ''}<button class="btn primary" value="yes">${esc(ok)}</button></div>`;
  return new Promise(res => {
    d.querySelectorAll('.dlg-f button').forEach(b => b.onclick = () => { d.close(); res(b.value === 'yes'); });
    d.oncancel = () => res(false);
    d.showModal();
  });
}
function riOf(rid, conc) { const r = CB.R[rid]; const v = CB.val(r.ri, (conc ?? 100) / 100); return typeof v === 'number' ? v : null; }
function stepTimeText(s) { return CB.fmtH(s.t) + (s.reps > 1 ? ` × ${s.reps}` : ''); }

/* ---------- tissue selection ---------- */
function shapeSVG(t, size = 76) {
  const sh = SHAPES[t.shape]; const sc = VIS[t.id].scale * 0.52 * (size / 76);
  return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">
    <defs><pattern id="mg-${t.id}" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M6 0H0V6" fill="none" stroke="var(--grid)" stroke-width=".5"/></pattern></defs>
    <rect width="${size}" height="${size}" fill="url(#mg-${t.id})"/>
    <g transform="translate(${size / 2} ${size / 2}) scale(${sc})">
      <path d="${sh.d}" fill="${t.heme[1] > 0.9 ? '#9c4a3a' : t.ca ? '#e4dccb' : '#e8dfcd'}" stroke="#7d6f62" stroke-width="1.6"/>
      <path d="${sh.detail}" fill="none" stroke="#7d6f62" stroke-width="1.2" opacity=".55"/>
      ${sh.pigment ? `<path d="${sh.pigment}" fill="#3a2418"/>` : ''}
    </g></svg>`;
}
function renderPicker() {
  const g = $('#tissue-grid');
  g.innerHTML = CB.TISSUES.map(t => `
    <button class="tcard" data-t="${t.id}">
      <div class="thumb">${shapeSVG(t)}</div>
      <div style="min-width:0">
        <h3>${esc(t.name)}</h3>
        <div class="sub">${esc(CB.SPECIES_TIS.includes(t.id) ? t.sub.replace(/ · (mouse|C57BL\/6)$/, '') + ' · mouse or rat' : t.sub)}</div>
        <div class="bars">
          <div class="mini">Lipid <i style="--v:${pct(t.lipid / 1.4)}%;--c:#cdbb93"></i></div>
          <div class="mini">Heme <i style="--v:${pct(t.heme[1] / 2)}%;--c:#a5372a"></i></div>
          <div class="mini">Thickness <i style="--v:${pct(t.L / 5)}%;--c:#8e9aa3"></i></div>
          ${t.ca ? `<div class="mini">Mineral <i style="--v:${pct(t.ca)}%;--c:#b9ad8f"></i></div>` : ''}
        </div>
      </div>
    </button>`).join('');
  g.querySelectorAll('.tcard').forEach(b => b.onclick = () => openSetup(CB.TISSUE[b.dataset.t]));
}

// organ samples come from a mouse or a rat; the label always says which
function tisLabel(t) { return t.base ? t.name : CB.SPECIES_TIS.includes(t.id) ? `${t.name} (mouse)` : t.name; }
function openSetup(t) {
  const d = $('#dlg-setup');
  const perfOK = t.perf;
  d.innerHTML = `
    <div class="dlg-h"><div><p class="eyebrow" id="su-eb">${esc(t.sub)} · ${esc(t.dims)}</p><h2 id="su-h">${esc(tisLabel(t))}</h2></div><button class="x" value="x" aria-label="Kapat">✕</button></div>
    <div class="dlg-b setup-grid">
      <div class="callout" id="su-note">${esc(t.note)}</div>
      ${CB.SPECIES_TIS.includes(t.id) ? `<div class="field"><span class="lab">Animal</span>
        <div class="opts">
          <label class="opt"><input type="radio" name="sp" value="fare" checked><span>Mouse (C57BL/6)</span><small>${esc(t.dims)}</small></label>
          <label class="opt"><input type="radio" name="sp" value="sican"><span>Rat (Wistar / Sprague-Dawley)</span><small>${esc(CB.TISSUE[t.id + '.sican'].dims)}${t.id === 'eye' ? ' · albino: no melanin' : CB.TISSUE[t.id + '.sican'].ttScale > 1 ? ' · larger sample, longer steps' : ' · same thickness, same times'}</small></label>
        </div></div>` : ''}
      <div class="field"><span class="lab">Preparation</span>
        <div class="opts">
          <label class="opt ${perfOK ? '' : 'dis'}"><input type="radio" name="perf" value="1" ${perfOK ? 'checked' : 'disabled'}><span>Transcardial perfusion (PBS → 4% PFA)</span><small>Most blood is removed and the tissue starts fixing from within. Post-fixation is still required.</small></label>
          <label class="opt"><input type="radio" name="perf" value="0" ${perfOK ? '' : 'checked'}><span>${t.prefixed ? 'Postmortem, formalin-fixed' : 'Unperfused, fresh tissue'}</span><small>${t.prefixed ? 'Long formalin fixation; no perfusion possible, blood remains in the tissue.' : perfOK ? 'Blood remains in the tissue; you do all the fixation.' : 'This sample cannot be perfused; fixation is by immersion.'}</small></label>
        </div>
      </div>
      <div class="field"><span class="lab">Imaging goal</span>
        <div class="opts">${Object.keys(GOALS).map((k, i) => { const off = k === 'fp' && t.species === 'insan'; return `<label class="opt ${off ? 'dis' : ''}"><input type="radio" name="goal" value="${k}" ${i === 0 ? 'checked' : ''} ${off ? 'disabled' : ''}><span>${GOALS[k]}</span><small>${off ? 'Human tissue has no endogenous fluorescent protein.' : GOAL_DESC[k]}</small></label>`; }).join('')}</div>
      </div>
      <div class="field" id="fp-extra" hidden><span class="lab">Fluorescent protein and selection flowchart (adapted from Molbay et al., 2021)</span>
        <div class="row"><div class="seg" id="fp-type"><button type="button" data-v="gfp" aria-pressed="true">GFP</button><button type="button" data-v="tdt" aria-pressed="false">tdTomato</button></div></div>
        <div class="row"><span class="note">Can the signal be boosted?</span><div class="seg" id="fp-boost"><button type="button" data-v="1" aria-pressed="true">Yes</button><button type="button" data-v="0" aria-pressed="false">No</button></div>
          <span class="note">Gene expression</span><div class="seg" id="fp-expr"><button type="button" data-v="high" aria-pressed="true">High</button><button type="button" data-v="low" aria-pressed="false">Low</button></div></div>
      </div>
    </div>
    <div class="dlg-f"><button class="btn" value="x">Cancel</button><button class="btn primary" value="go">Go to the bench</button></div>`;
  const segVal = id => d.querySelector(`#${id} button[aria-pressed="true"]`).dataset.v;
  d.querySelectorAll('.seg button').forEach(b => b.onclick = () => b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')));
  const syncGoal = () => { d.querySelector('#fp-extra').hidden = d.querySelector('input[name=goal]:checked').value !== 'fp'; };
  d.querySelectorAll('input[name=goal]').forEach(i => i.onchange = syncGoal);
  const spSel = () => { const r = d.querySelector('input[name=sp]:checked'); return r && r.value === 'sican' ? CB.TISSUE[t.id + '.sican'] : t; };
  d.querySelectorAll('input[name=sp]').forEach(i => i.onchange = () => { const v = spSel(); d.querySelector('#su-eb').textContent = `${v.sub} · ${v.dims}`; d.querySelector('#su-h').textContent = tisLabel(v); d.querySelector('#su-note').textContent = v.note; });
  d.querySelectorAll('button[value]').forEach(b => b.onclick = () => {
    if (b.value === 'go') {
      const perfused = !t.prefixed && d.querySelector('input[name=perf]:checked').value === '1';
      const goal = d.querySelector('input[name=goal]:checked').value;
      d.close(); startSession(spSel(), { perfused, goal, fpType: segVal('fp-type'), boost: segVal('fp-boost') === '1', expr: segVal('fp-expr') });
    } else d.close();
  });
  d.showModal();
}

function startSession(t, opts) {
  app.tissue = t; app.opts = opts; app.S = CB.newState(t, opts); app.steps = []; app.snaps = []; app.events = []; app.hist = []; app.sel = null;
  app.look = lookOf(app.S);
  $('#picker').hidden = true; $('#benchview').hidden = false; $('#session').hidden = false; $('#actions').hidden = false; document.body.classList.add('in-session');
  $('#s-tissue').textContent = tisLabel(t) + (t.prefixed ? ' · formalin-fixed' : opts.perfused ? ' · perfused' : ' · unperfused');
  $('#s-goal').textContent = goalLabel(opts);
  buildVial(); renderShelf(); renderAll();
  app.events = [];
  showObs(null, [{ sev: 'info', text: `${tisLabel(t)}, ${t.prefixed ? 'formalin-fixed' : opts.perfused ? 'partly fixed by perfusion' : 'fresh and unfixed'}, in PBS. Drop the first reagent into the vial.` }]);
  window.scrollTo({ top: 0 });
}

/* ---------- shelf ---------- */
function reagentCard(r) {
  const ri = riOf(r.id, r.concs ? r.concs[r.concs.length - 1] : null);
  const showRi = r.cat === 'rim' && ri;
  return `<button class="rcard" draggable="true" data-item="r:${r.id}" style="--cc:${CAT_COLOR[r.cat] || '#8e9aa3'}" title="${esc(r.desc || '')}">
    <span class="nm">${esc(r.name)}</span>${showRi ? `<span class="ri">n ${num(ri)}</span>` : (r.haz.length ? `<span class="haz"><span>${esc(r.haz[0])}</span></span>` : '<span></span>')}
    <span class="fl">${esc(r.full)}</span></button>`;
}
const PLUS_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
const INFO_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 7.3v4M8 4.8v.1" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
function chemCard(c) {
  const liquid = c.st === 'l';
  const tag = liquid ? (c.grp === 'rim' || c.grp === 'solv' ? `n ${c.ri.toFixed(3)}` : 'liquid') : 'solid';
  return `<div class="scard ccard"><button class="rcard chem ${liquid ? '' : 'solid'}" ${liquid ? 'draggable="true"' : ''} data-item="c:${c.id}" title="${esc(c.note || '')}">
    <span class="nm">${esc(c.name)}</span><span class="${liquid ? 'ri' : 'tag'}">${tag}</span>
    <span class="fl">${liquid ? 'Click to use neat · + to mix into a stock' : 'Solid: click to make a solution'}${c.haz.length ? ' · ' + esc(c.haz.join(', ')) : ''}</span></button>
    <div class="sact"><button class="x" data-mix="${c.id}" title="Mix into a new stock solution" aria-label="Mix ${esc(c.name)} into a new stock solution">${PLUS_SVG}</button></div></div>`;
}
function productCard(r) {
  const info = CB.PRODUCT_INFO[r.id]; if (!info) return reagentCard(r);
  const ri = riOf(r.id, r.concs ? r.concs[r.concs.length - 1] : null);
  return `<div class="scard pcard"><button class="rcard" draggable="true" data-item="r:${r.id}" style="--cc:${CAT_COLOR[r.cat] || '#8e9aa3'}" title="${esc(r.desc || '')}">
    <span class="nm">${esc(r.name)}</span>${r.cat === 'rim' && ri ? `<span class="ri">n ${num(ri)}</span>` : '<span></span>'}
    <span class="fl">${esc(r.full)}${info.kind === 'kit' ? ' · composition not disclosed' : ''}</span></button>
    <div class="sact"><button class="x" data-comp="${r.id}" title="Contents and ratios" aria-label="Contents of ${esc(r.name)}">${INFO_SVG}</button></div></div>`;
}
// contents of a ready-made solution or kit component
function compHTML(rid, withPrep) {
  const info = CB.PRODUCT_INFO[rid]; if (!info) return '';
  const canPrep = withPrep && !app.exam && info.parts.some(p => p.recipe);
  const head = info.kind === 'kit' ? 'Commercial product: the manufacturer does not disclose the full composition. What is known:' : `Published formulation.${canPrep ? ' It can be mixed from the chemicals on the shelf.' : ''}`;
  return `<div class="cbadge ${info.kind}">${esc(head)}</div>
    ${info.parts.map(p => `<section class="cpart"><h4>${esc(p.title)}</h4>
      <table class="ctab"><tbody>${p.items.map(([a, b]) => `<tr><th scope="row">${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</tbody></table>
      ${p.note ? `<p class="note">${esc(p.note)}</p>` : ''}${p.src ? `<p class="note">Source: ${esc(p.src)}</p>` : ''}
      ${p.recipe && canPrep ? `<div><button class="btn sm" data-prep="${esc(p.recipe)}">Prepare as a stock</button></div>` : ''}</section>`).join('')}
    ${info.note ? `<p class="note">${esc(info.note)}</p>` : ''}<p class="note">Source: ${esc(info.src)}</p>`;
}
const recipeKey = key => { const [rid, c] = key.split('@'); return `${rid}#${c != null ? CB.recipeIdx(rid, c) : 0}`; };
function openComp(rid) {
  const r = CB.R[rid]; const d = $('#dlg-comp'); if (!r || !d) return;
  d.innerHTML = `<div class="dlg-h"><div><p class="eyebrow">Ready-made solution · contents</p><h2>${esc(r.name)}</h2><div class="note">${esc(r.full)}</div></div><button class="x" value="x" aria-label="Close">✕</button></div>
    <div class="dlg-b comp">${compHTML(rid, true)}</div>
    <div class="dlg-f"><button class="btn" value="x">Close</button>${app.tissue ? '<button class="btn primary" value="use">Use in a step</button>' : ''}</div>`;
  d.querySelectorAll('button[value]').forEach(b => b.onclick = () => { d.close(); if (b.value === 'use') useItem('r:' + rid); });
  d.querySelectorAll('[data-prep]').forEach(b => b.onclick = () => { d.close(); openPrep(null, { recipe: recipeKey(b.dataset.prep) }); });
  d.showModal();
}
function stockIdent(st) { return CB.resolveStock(st); }
function stockCard(st) {
  const r = stockIdent(st); const id = r.ident;
  let badge = '';
  if (!app.exam) badge = id.status === 'match' ? `<span class="badge b-ideal" title="Recognized recipe">= ${esc(id.label)}</span>` : id.status === 'invalid' ? '<span class="badge b-uygunsuz">problem</span>' : '<span class="badge b-sinirli">custom</span>';
  else if (id.status === 'invalid') badge = '<span class="badge b-uygunsuz">problem</span>';
  return `<div class="scard"><button class="rcard stock" draggable="true" data-item="s:${st.id}" style="--cc:${CAT_COLOR[(CB.R[r.rid] || {}).cat] || CAT_COLOR.custom}">
    <span class="nm">${esc(st.name)}</span><span></span>
    <span class="fl">${esc(CB.fmtStock(st))}</span>${badge ? `<span class="sb">${badge}</span>` : ''}</button>
    <div class="sact"><button class="x" data-edit="${st.id}" title="Edit stock" aria-label="Edit ${esc(st.name)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 11.5V13h1.5l7-7L10 4.5l-7 7Zm9.7-6.2a.8.8 0 0 0 0-1.1l-.9-.9a.8.8 0 0 0-1.1 0l-.7.7L11.5 6l1.2-.7Z" fill="currentColor"/></svg></button><button class="x" data-dels="${st.id}" title="Delete stock" aria-label="Delete ${esc(st.name)}">✕</button></div></div>`;
}
function renderShelf() {
  const q = ($('#search').value || '').trim().toLocaleLowerCase('en');
  const hit = t => !q || t.toLocaleLowerCase('en').includes(q);
  let shown = 0; const parts = [];
  const stocks = app.stocks.filter(st => hit(st.name + ' ' + CB.fmtStock(st)));
  shown += stocks.length;
  parts.push(`<section class="shelf-sec"><div class="sec-h"><h4><i style="background:${CAT_COLOR.custom}"></i>My stocks</h4><div class="row" style="gap:4px">${app.exam ? '' : '<button class="btn sm" id="btn-recipes">Recipe book</button>'}<button class="btn sm primary" id="btn-prep">+ Prepare</button></div></div>
    ${stocks.length ? `<div class="rcards">${stocks.map(stockCard).join('')}</div>` : `<p class="empty sm">${app.stocks.length ? 'No stock matches your search.' : 'No stock solutions yet. Use + Prepare to mix chemicals at the ratios you want' + (app.exam ? '.' : ', or start from a validated recipe in the Recipe book.')}</p>`}</section>`);
  const groups = CB.CHEM_GROUPS.map(g => {
    const items = CB.CHEMS.filter(c => c.grp === g.id && hit(c.name + ' ' + g.name));
    shown += items.length; if (!items.length) return '';
    return `<details class="chemgrp" data-g="${g.id}" ${q || app.openGroups.has(g.id) ? 'open' : ''}><summary><span>${esc(g.name)}</span><span class="note">${items.length}</span></summary><div class="rcards">${items.map(chemCard).join('')}</div></details>`;
  }).join('');
  parts.push(`<section class="shelf-sec"><div class="sec-h"><h4><i style="background:#3d7fc0"></i>Chemicals</h4><span class="note">neat or mixed</span></div>${groups || '<p class="empty sm">No chemical matches your search.</p>'}</section>`);
  const blockOf = (title, ids, color, card = reagentCard) => { const items = ids.map(id => CB.R[id]).filter(r => r && hit(r.name + ' ' + r.full)); shown += items.length; return items.length ? `<section class="shelf-sec"><div class="sec-h"><h4><i style="background:${color}"></i>${title}</h4></div>${card === productCard ? '<p class="note sec-note">ⓘ opens the contents and ratios of each solution.</p>' : ''}<div class="rcards">${items.map(card).join('')}</div></section>` : ''; };
  parts.push(blockOf('Labeling', CB.LABELING, CAT_COLOR.label));
  parts.push(blockOf('Ready-made solutions and kits', CB.PRODUCTS, CAT_COLOR.kit, productCard));
  parts.push(blockOf('Processes', CB.PROCESSES, CAT_COLOR.gel));
  $('#shelf').innerHTML = parts.join('');
  $('#shelf-count').textContent = `${shown} items`;
  const sh = $('#shelf');
  sh.querySelectorAll('[data-item]').forEach(b => {
    b.onclick = () => useItem(b.dataset.item);
    b.ondragstart = e => { e.dataTransfer.setData('text/plain', b.dataset.item); e.dataTransfer.effectAllowed = 'copy'; };
  });
  sh.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => openPrep(b.dataset.edit));
  sh.querySelectorAll('[data-mix]').forEach(b => b.onclick = () => openPrep(null, { chem: b.dataset.mix }));
  sh.querySelectorAll('[data-comp]').forEach(b => b.onclick = () => openComp(b.dataset.comp));
  sh.querySelectorAll('[data-dels]').forEach(b => b.onclick = async () => {
    const st = stockById(b.dataset.dels); if (!st) return;
    const users = app.stocks.filter(x => x !== st && CB.stockUses(x, st.id));
    if (users.length && !(await confirmDlg(`Delete ${st.name}?`, `${esc(users.map(x => x.name).join(', '))} ${users.length > 1 ? 'use' : 'uses'} this stock as a component and will show it as missing.`, 'Delete', 'Keep'))) return;
    app.stocks = app.stocks.filter(x => x !== st); saveStocks(); renderShelf(); toast(`${st.name} deleted`);
  });
  sh.querySelectorAll('details.chemgrp').forEach(dd => dd.ontoggle = () => { if (dd.open) app.openGroups.add(dd.dataset.g); else app.openGroups.delete(dd.dataset.g); });
  const bp = $('#btn-prep'); if (bp) bp.onclick = () => openPrep(null);
  const br = $('#btn-recipes'); if (br) br.onclick = () => openPrep(null, { recipe: true });
}
function itemSrc(key) {
  const k = key.slice(0, 1), id = key.slice(2);
  if (k === 'r' && CB.R[id]) return { rid: id, src: null };
  if (k === 's') { const st = stockById(id); if (!st) return null; const r = CB.resolveStock(st); return { rid: r.rid, src: { key, name: st.name, conc: r.conc, stock: st, ident: r.ident } }; }
  if (k === 'c') {
    const c = CB.CHEM[id]; if (!c || c.st !== 'l') return null;
    const st = CB.chemStock(id); const r = CB.resolveStock(st);
    return { rid: r.rid, src: { key, name: c.name, conc: r.conc, stock: st, ident: r.ident, neat: true } };
  }
  return null;
}
function useItem(key) {
  if (app.busy || !key) return;
  if (key.startsWith('c:') && CB.CHEM[key.slice(2)] && CB.CHEM[key.slice(2)].st !== 'l') return openPrep(null, { chem: key.slice(2) });
  const p = itemSrc(key); if (p) openStep(p.rid, p.src);
}
// the source of an existing step, for editing; falls back to the step's own concentration
function editSrc(s) {
  if (s.src) { const p = itemSrc(s.src); if (p && p.rid === s.rid) return p.src; }
  return s.stock ? { key: s.src, name: s.stock, conc: s.conc, fixed: true } : null;
}
// reagents of the SoniC chain (the sonication option is offered for them)
const SONIC_R = new Set(((CB.PROTO.sonic || {}).stages || []).flatMap(st => st.acc.map(a => a.split('@')[0])).filter(x => x !== 'pfa4'));
function lastFromStep(s) {
  const t = s.t; const tv = t >= 24 ? +(t / 24).toFixed(2) : t < 1 ? +(t * 60).toFixed(1) : +t.toFixed(2); const tu = t >= 24 ? 'g' : t < 1 ? 'm' : 'h';
  return { concs: s.conc != null ? [s.conc] : [], desc: false, tv, tu, temp: s.temp, reps: s.reps || 1, agit: s.agit !== false, entries: s.entries ? JSON.parse(JSON.stringify(s.entries)) : null,
    diluent: s.diluent || '', hood: !!s.hood, taped: !!s.taped, light: !!s.light, filtered: !!s.filtered, dark: !!s.dark, perf: !!s.perf, sonic: !!s.sonic, presto: !!s.presto };
}

/* ---------- vial ---------- */
const VIAL_OUT = 'M 92 34 H 228 V 50 C 228 55 254 56 254 68 V 326 C 254 344 242 356 224 356 H 96 C 78 356 66 344 66 326 V 68 C 66 56 92 55 92 50 Z';
const VIAL_IN = 'M 96 38 H 224 V 50 C 224 58 250 59 250 70 V 326 C 250 341 240 352 224 352 H 96 C 80 352 70 341 70 326 V 70 C 70 59 96 58 96 50 Z';
const LIQ_TOP = 98;
function buildVial() {
  const t = app.tissue, sh = SHAPES[t.shape];
  $('#vial').innerHTML = `
  <defs>
    <pattern id="gmin" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="var(--grid)" stroke-width=".6"/></pattern>
    <pattern id="gmaj" width="50" height="50" patternUnits="userSpaceOnUse" x="10" y="10"><rect width="50" height="50" fill="url(#gmin)"/><path d="M50 0H0V50" fill="none" stroke="var(--grid-strong)" stroke-width="1.1"/></pattern>
    <radialGradient id="tg" cx="50%" cy="50%" r="58%"><stop id="tg0" offset="0%"/><stop id="tg1" offset="52%"/><stop id="tg2" offset="100%"/></radialGradient>
    <clipPath id="vclip"><path d="${VIAL_IN}"/></clipPath>
    <linearGradient id="liqg" x1="0" y1="0" x2="0" y2="1"><stop id="lq0" offset="0%"/><stop id="lq1" offset="100%"/></linearGradient>
    <linearGradient id="glassg" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" style="stop-color:var(--glass-edge);stop-opacity:1"/><stop offset=".1" style="stop-color:var(--glass-edge);stop-opacity:.25"/>
      <stop offset=".22" style="stop-color:var(--glass-edge);stop-opacity:0"/><stop offset=".8" style="stop-color:var(--glass-edge);stop-opacity:0"/>
      <stop offset=".92" style="stop-color:var(--glass-edge);stop-opacity:.3"/><stop offset="1" style="stop-color:var(--glass-edge);stop-opacity:1"/>
    </linearGradient>
  </defs>
  <rect x="10" y="10" width="300" height="360" rx="4" fill="var(--paper)"/>
  <rect x="10" y="10" width="300" height="360" fill="url(#gmaj)"/>
  <path d="${VIAL_IN}" fill="var(--glass-fill)"/>
  <g clip-path="url(#vclip)">
    <rect id="liq" x="60" y="${LIQ_TOP}" width="200" height="270" fill="url(#liqg)"/>
    <g id="tissue-g" style="transition: transform .9s cubic-bezier(.3,.7,.3,1)">
      <path id="t-body" d="${sh.d}" fill="url(#tg)" stroke-width="1.4"/>
      <path id="t-det" d="${sh.detail}" fill="none" stroke-width="1.1"/>
      ${sh.pigment ? `<path id="t-pig" d="${sh.pigment}" fill="#3a2418"/>` : ''}
      <path id="t-crack" d="M -20 -30 l 6 8 l -4 7 l 7 9 M 18 10 l -5 6 l 6 6 l -3 8 M -8 30 l 7 3 l 3 8" fill="none" stroke="#5d4c40" stroke-width="1.1" opacity="0"/>
    </g>
    <ellipse id="menisc" cx="160" cy="${LIQ_TOP}" rx="92" ry="5" fill="none" stroke-width="1.2"/>
    <g id="bubbles" opacity="0"><circle cx="120" cy="300" r="3"/><circle cx="196" cy="260" r="2.2"/><circle cx="150" cy="210" r="2.6"/><circle cx="210" cy="320" r="1.8"/><circle cx="104" cy="240" r="1.6"/></g>
  </g>
  <path d="${VIAL_IN}" fill="url(#glassg)" pointer-events="none"/>
  <path d="${VIAL_OUT}" fill="none" stroke="var(--glass)" stroke-width="3.2" stroke-linejoin="round"/>
  <path d="${VIAL_IN}" fill="none" stroke="var(--glass-in)" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M 78 342 C 86 350 96 352 106 352 H 214 C 224 352 234 350 242 342" fill="none" stroke="var(--glass-in)" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M 82 82 V 318" stroke="var(--glass-hi)" stroke-width="5" stroke-linecap="round" opacity=".85"/>
  <path d="M 92 92 V 250" stroke="var(--glass-hi)" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>
  <path d="M 240 96 V 300" stroke="var(--glass-hi)" stroke-width="2.2" stroke-linecap="round" opacity=".6"/>
  <path d="M 96 56 C 84 60 76 63 74 70" fill="none" stroke="var(--glass-hi)" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>
  <rect x="86" y="20" width="148" height="16" rx="3.5" fill="var(--glass-fill)" stroke="var(--glass)" stroke-width="2.6"/>
  <path d="M 92 25 H 150" stroke="var(--glass-hi)" stroke-width="2" stroke-linecap="round" opacity=".8"/>
  <text x="304" y="367" text-anchor="end" font-size="9.5" font-family="IBM Plex Mono, monospace" fill="var(--grid-strong)">1 square ≈ ${VIS[t.id].mm} mm</text>`;
}

const LIQ = {
  babbd49: [240, 230, 180, .26], tbq: [235, 238, 242, .2], tbqd: [240, 236, 222, .22], bbbed: [240, 232, 196, .26], wgoca: [240, 226, 170, .28], tdeca: [240, 228, 176, .28],
  dtg: [236, 234, 220, .24], mtg: [232, 236, 236, .2], msal: [236, 232, 210, .22], fbhri: [242, 230, 180, .26], fluid: [232, 236, 236, .22], formamide: [228, 234, 238, .18],
  scaleS0: [226, 234, 240, .18], scaleS: [226, 234, 240, .2], scaleS4: [228, 234, 238, .22], scaleS4d: [228, 234, 238, .22], scaleB4: [226, 234, 240, .18],
  cubicRN: [240, 226, 160, .3], cubicX1: [226, 232, 236, .18], cubicX2: [240, 230, 180, .26], cubicP: [228, 232, 218, .2], cubicB: [228, 232, 222, .2], cubic1a: [230, 234, 218, .22],
  ce3d: [232, 236, 240, .22], opticlear: [230, 236, 240, .22], ub1: [230, 236, 236, .2], ub2: [238, 232, 200, .24], tde: [226, 234, 240, .2], focusclear: [226, 236, 240, .2],
  iodix: [226, 236, 242, .2], imax: [236, 236, 220, .22], smax: [236, 236, 220, .22], hyclear: [230, 236, 240, .2], aks: [230, 236, 238, .2], seebest: [240, 236, 200, .24],
  optimusP: [228, 234, 230, .2], optimus: [232, 236, 240, .22], synD: [228, 234, 236, .18], synDC: [230, 234, 222, .2], synatlas: [232, 236, 240, .22], sorb70: [228, 236, 240, .2],
  cubicmount: [238, 232, 200, .24], glyc88: [228, 236, 240, .2], eglycol: [226, 234, 240, .16], atptde: [238, 232, 205, .24], hemaaam: [236, 234, 222, .3],
  k2s2o5: [232, 236, 236, .16], nh4oh: [226, 236, 242, .14], tesosBleach: [226, 238, 246, .16], xbleach: [226, 238, 246, .16], fly1: [230, 234, 218, .22], flash2: [226, 234, 238, .18],
  micdalD: [226, 236, 226, .22], hydrogelSS: [220, 228, 236, .26], seestarfix: [220, 228, 236, .26],
  pbs: [214, 230, 238, .16], ptx: [214, 230, 238, .18], ptwh: [214, 230, 238, .18], dh2o: [220, 235, 242, .12], pfa4: [214, 230, 238, .2],
  meoh: [225, 235, 245, .14], etoh: [225, 235, 245, .14], thf: [228, 232, 238, .16], tb: [235, 238, 242, .2], tbpeg: [240, 236, 222, .22],
  dcm_meoh: [232, 236, 240, .18], dcm: [236, 238, 242, .16], cubicL: [228, 232, 215, .22], sds: [222, 232, 238, .22],
  h2o2_meoh: [228, 238, 246, .16], quadrol: [230, 236, 220, .22], edta: [222, 230, 236, .2], formic: [230, 232, 228, .2],
  hydrogel: [220, 228, 236, .26], polymerize: null, etc: null, permsol: [220, 232, 230, .2], block: [232, 228, 218, .24],
  primary: [222, 230, 242, .2], secondary: [222, 230, 242, .2], nucdye: [205, 220, 245, .22],
  dbe: [242, 228, 168, .28], babb: [240, 232, 190, .24], babbd4: [240, 230, 180, .26], eci: [238, 232, 200, .2], bbpeg: [236, 226, 180, .28],
  cubicR: [240, 226, 160, .3], rims: [226, 236, 240, .22], fructose: [242, 226, 170, .3], glycerol: [228, 236, 240, .2],
  dbe9: [242, 228, 168, .28], sdbe: [240, 230, 175, .26], babb95: [240, 232, 190, .24], msbb: [236, 228, 196, .26], macsClear: [238, 232, 205, .22], macsDeepClear: [238, 230, 200, .24],
  cubic2: [238, 232, 196, .26], easyindex: [228, 236, 240, .22], fruit: [242, 226, 170, .3], seedb2: [232, 236, 240, .22], formpeg: [228, 234, 238, .2], rtf: [236, 232, 214, .22],
  scaleA2: [226, 234, 240, .18], imes: [230, 236, 240, .22], deep2: [236, 232, 205, .24], cubic1: [230, 234, 218, .22], chaps: [226, 236, 226, .22], deep11: [230, 234, 218, .22],
  acetone: [232, 236, 242, .14], propanol: [228, 236, 244, .14], thf9: [228, 232, 238, .16], aqperm: [220, 232, 230, .2], multidet: [222, 232, 226, .22], cyclodex: [226, 232, 236, .2],
  macsR0: [232, 236, 238, .16], macsR1: [236, 236, 226, .2], macsR2: [238, 234, 214, .24], mxda50: [232, 236, 236, .16],
  h2o2aq: [226, 238, 246, .16], pbsazide: [214, 230, 238, .16], pbsgt: [232, 228, 218, .24], nanobody: [222, 230, 242, .2], macsPerm: [222, 230, 236, .2], macsDeepPerm: [222, 230, 236, .22],
  hydrogelP0: [220, 228, 236, .24], switchOff: [226, 232, 226, .2], switchOn: [226, 232, 224, .22], shieldOff: [228, 232, 236, .2], shieldOn: [228, 232, 236, .2], sdsTG: [222, 232, 238, .22],
};
function zoneColor(zo) {
  const p = zo.parts;
  const parts = [[p.water + p.org, [247, 249, 251]], [p.lip + p.ri + p.dmg + p.gel + p.sds, [234, 226, 210]], [p.ca, [228, 222, 206]], [zo.hemeA * 1.8, [124, 36, 26]], [(zo.melA || 0) * 2.2, [42, 30, 24]], [zo.yelA * 1.6, [204, 162, 56]]];
  const tot = parts.reduce((a, b) => a + b[0], 0) + 1e-6;
  return [0, 1, 2].map(i => parts.reduce((a, b) => a + b[0] * b[1][i], 0) / tot);
}
function lookOf(S) {
  const m = CB.metrics(S), o = m.o;
  let liq = LIQ[S.medium.rid] || LIQ.pbs; if (!liq) liq = LIQ.sds;
  return { T: m.T, Te: m.Te, Tc: m.Tc, ce: zoneColor(o.e), cc: zoneColor(o.c), size: S.size, floats: m.floats ? 1 : 0, integ: S.integ, liq: liq.slice(), gel: S.flags.gelShell ? 1 : 0,
    bubbles: (S.medium.rid === 'h2o2_meoh' && S.medium.temp !== '4') || S.medium.rid === 'h2o2aq' ? 1 : 0 };
}
function mixLook(a, b, t) {
  const L = k => lerp(a[k], b[k], t);
  const C = k => a[k].map((v, i) => lerp(v, b[k][i], t));
  return { T: L('T'), Te: L('Te'), Tc: L('Tc'), ce: C('ce'), cc: C('cc'), size: L('size'), floats: t < 0.5 ? a.floats : b.floats, integ: L('integ'), liq: C('liq'), gel: b.gel, bubbles: b.bubbles };
}
function paintVial(lk) {
  if (!app.tissue) return;
  const t = app.tissue, sh = SHAPES[t.shape], vs = VIS[t.id].scale;
  const rgba = (c, a) => `rgba(${c.map(v => Math.round(v)).join(',')},${a.toFixed(3)})`;
  const aE = clamp(1 - lk.Te, 0.04, 0.96), aC = clamp(1 - lk.Tc, 0.05, 0.97);
  const s0 = $('#tg0'), s1 = $('#tg1'), s2 = $('#tg2');
  s0.setAttribute('stop-color', rgba(lk.cc, 1)); s0.setAttribute('stop-opacity', aC.toFixed(3));
  s1.setAttribute('stop-color', rgba(lk.cc.map((v, i) => lerp(v, lk.ce[i], .35)), 1)); s1.setAttribute('stop-opacity', lerp(aC, aE, .3).toFixed(3));
  s2.setAttribute('stop-color', rgba(lk.ce, 1)); s2.setAttribute('stop-opacity', aE.toFixed(3));
  const body = $('#t-body');
  const strokeC = lk.cc.map(v => v * 0.55);
  body.setAttribute('stroke', rgba(strokeC, clamp(0.25 + 0.55 * (1 - lk.T), 0.25, 0.8)));
  if (lk.gel) body.setAttribute('stroke-width', '3.5'); else body.setAttribute('stroke-width', '1.4');
  const det = $('#t-det'); det.setAttribute('stroke', rgba(strokeC, 0.5 * (1 - lk.T) + 0.08));
  $('#t-crack').setAttribute('opacity', clamp((0.9 - lk.integ) * 2.2).toFixed(2));
  const sc = vs * Math.min(lk.size, 1.45);
  const y = lk.floats ? LIQ_TOP + sh.hh * sc * 0.85 : 350 - sh.hh * sc;
  $('#tissue-g').style.transform = `translate(160px, ${y.toFixed(1)}px) scale(${sc.toFixed(3)})`;
  const q = lk.liq;
  const q3 = q.slice(0, 3);
  $('#lq0').setAttribute('stop-color', rgba(q3, 1)); $('#lq0').setAttribute('stop-opacity', (q[3] * 0.8).toFixed(3));
  $('#lq1').setAttribute('stop-color', rgba(q3, 1)); $('#lq1').setAttribute('stop-opacity', (q[3] * 1.25).toFixed(3));
  $('#menisc').setAttribute('stroke', rgba(q.slice(0, 3).map(v => v * 0.7), 0.6));
  const bb = $('#bubbles'); bb.setAttribute('opacity', lk.bubbles ? '0.8' : '0'); bb.setAttribute('fill', 'none'); bb.setAttribute('stroke', 'rgba(120,150,170,.8)');
}

/* ---------- gauges ---------- */
function gaugeRow(label, v, txt, color) {
  return `<div class="g"><span class="lab">${label}</span><div class="meter"><i style="width:${pct(v)}%;${color ? `background:${color}` : ''}"></i></div><span class="val">${txt}</span></div>`;
}
function renderReadout() {
  const S = app.S, m = CB.metrics(S), t = app.tissue;
  const med = CB.R[S.medium.rid];
  const ri = riOf(S.medium.rid, S.medium.conc);
  const medName = med.phase === 'proc' ? med.name : CB.stepLabel({ rid: S.medium.rid, conc: S.medium.conc });
  const dehyd = (m.comp.a + m.comp.h) > 0.6;
  const win = dehyd ? [1.535, 1.57] : [1.445 - clamp((m.size - 1) * 0.3, 0, 0.08), 1.535];
  const x = v => 10 + (clamp((v - 1.33) / (1.58 - 1.33))) * 280;
  const tick = v => `<line x1="${x(v)}" x2="${x(v)}" y1="30" y2="35" stroke="var(--faint)"/><text x="${x(v)}" y="47" text-anchor="middle" font-size="9.5" fill="var(--muted)" font-family="IBM Plex Mono, monospace">${num(v, 2)}</text>`;
  const sz = Math.round((m.size - 1) * 100);
  const sigRow = app.opts.goal === 'fp' ? gaugeRow(app.opts.fpType === 'tdt' ? 'tdTomato' : 'GFP fluorescence', m.fp, pct(m.fp) + '%', 'var(--good)') : '';
  $('#readout').innerHTML = `
    <div>
      <p class="eyebrow">Optical transparency</p>
      <div class="bigT"><span class="num">${pct(m.T)}%</span><span class="zones">edge ${pct(m.Te)}% · core ${pct(m.Tc)}%</span></div>
      <div class="meter" style="margin-top:8px"><i style="width:${pct(m.T)}%"></i></div>
    </div>
    <div class="gauges">
      ${gaugeRow('Remaining lipid', m.lip, pct(m.lip) + '%', '#c9a560')}
      ${S.hem0 > 0.02 ? gaugeRow('Heme / pigment', m.heme, pct(m.heme) + '%', '#a5372a') : ''}
      ${t.ca ? gaugeRow('Mineral (Ca²⁺)', m.ca, pct(m.ca) + '%', '#9c8f72') : ''}
      ${t.mel > 0.05 ? gaugeRow('Melanin', m.mel, pct(m.mel) + '%', '#4a3a30') : ''}
      ${gaugeRow('Fixation', m.fix, pct(m.fix) + '%', '#7d8e9a')}
      ${gaugeRow('Integrity', m.integ, pct(m.integ) + '%', m.integ < 0.6 ? 'var(--bad)' : m.integ < 0.85 ? 'var(--warn)' : 'var(--good)')}
      ${gaugeRow('Size', clamp(m.size / 1.4), (sz > 0 ? '+' : '') + sz + '%', '#8e9aa3')}
      ${sigRow}
    </div>
    <div>
      <div class="phase" title="Fluid phase inside the tissue">
        <span style="width:${pct(m.comp.w)}%;background:#5aa9d6"></span><span style="width:${pct(m.comp.a)}%;background:#d6b25a"></span><span style="width:${pct(m.comp.h)}%;background:#8a6fc9"></span>
      </div>
      <div class="phase-legend"><span><i style="background:#5aa9d6"></i>Water ${pct(m.comp.w)}%</span><span><i style="background:#d6b25a"></i>Alcohol / ether ${pct(m.comp.a)}%</span><span><i style="background:#8a6fc9"></i>Hydrophobic ${pct(m.comp.h)}%</span></div>
    </div>
    <div class="ri">
      <div class="row" style="justify-content:space-between"><span class="eyebrow">Refractive index (n)</span><span class="note mono">tissue fluid ${num(m.ri)}${ri ? ` · medium ${num(ri)}` : ''}</span></div>
      <svg viewBox="0 0 300 56" preserveAspectRatio="none" aria-hidden="true">
        <rect x="10" y="22" width="280" height="8" rx="4" fill="var(--sunken)"/>
        <rect x="${x(win[0])}" y="22" width="${x(win[1]) - x(win[0])}" height="8" rx="4" fill="var(--good)" opacity=".45"/>
        ${[1.33, 1.40, 1.45, 1.50, 1.55].map(tick).join('')}
        ${ri ? `<path d="M ${x(ri) - 5} 10 L ${x(ri) + 5} 10 L ${x(ri)} 19 Z" fill="var(--ink)"/>` : ''}
        <circle cx="${x(m.ri)}" cy="26" r="5.5" fill="var(--accent)" stroke="var(--surface)" stroke-width="2"/>
      </svg>
      <div class="note">Green band: ${dehyd ? 'dehydrated, delipidated tissue' : 'aqueous tissue'} target range. ▼ medium, ● tissue fluid.</div>
    </div>
    <div class="medium"><span><span class="muted">Medium in the vial</span><br><b>${esc(medName)}</b></span>
      <span style="text-align:right"><span class="muted">${esc(CB.TEMPS[S.medium.temp] ? CB.TEMPS[S.medium.temp].label : '')}</span><br><b>${m.floats ? 'Floating' : 'On the bottom'}</b></span></div>`;
  const tags = [];
  tags.push(`<span class="pill mono">${esc(medName)}${ri ? ' · n ' + num(ri) : ''}</span>`);
  $('#vial-tag').innerHTML = tags.join('');
}

/* ---------- observations and timeline ---------- */
function showObs(i, evs) {
  const list = evs || (i != null ? app.events[i] : null) || [];
  const st = i != null ? app.steps[i] : null;
  $('#obs-step').textContent = st ? `#${i + 1} ${app.exam && st.stock ? st.stock : CB.stepLabel(st)}${st.stock && !app.exam && st.stock !== CB.stepLabel(st) ? ' · ' + st.stock : ''}` : '';
  $('#obs').innerHTML = list.length ? list.map(e => `<div class="ev ${e.sev}">${esc(e.text)}</div>`).join('') : '<p class="empty">No notable change observed.</p>';
  const bar = $('#stepbar');
  if (!st) { bar.hidden = true; bar.innerHTML = ''; return; }
  const n = app.steps.length;
  bar.innerHTML = `<button class="btn sm" data-act="edit"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 11.5V13h1.5l7-7L10 4.5l-7 7Zm9.7-6.2a.8.8 0 0 0 0-1.1l-.9-.9a.8.8 0 0 0-1.1 0l-.7.7L11.5 6l1.2-.7Z" fill="currentColor"/></svg>Edit</button>
    <button class="btn sm" data-act="up" ${i === 0 ? 'disabled' : ''} aria-label="Move step ${i + 1} earlier">← Earlier</button>
    <button class="btn sm" data-act="down" ${i === n - 1 ? 'disabled' : ''} aria-label="Move step ${i + 1} later">Later →</button>
    <button class="btn sm ghost danger" data-act="del">Remove</button>`;
  bar.hidden = false;
  bar.querySelector('[data-act="edit"]').onclick = () => openEdit(i);
  bar.querySelector('[data-act="up"]').onclick = () => moveStep(i, i - 1);
  bar.querySelector('[data-act="down"]').onclick = () => moveStep(i, i + 1);
  bar.querySelector('[data-act="del"]').onclick = () => removeStep(i);
}
function renderTimeline() {
  const tl = $('#timeline');
  if (!app.steps.length) { tl.innerHTML = '<p class="empty">No steps yet. The protocol is added here in order.</p>'; $('#tl-count').textContent = ''; return; }
  tl.innerHTML = app.steps.map((s, i) => {
    const r = CB.R[s.rid]; const bad = (app.events[i] || []).some(e => e.sev === 'bad');
    const lbl = app.exam && s.stock ? s.stock : CB.stepLabel(s);
    return `<div class="chipw ${app.sel === i ? 'sel' : ''}" data-w="${i}"><button class="chip ${app.sel === i ? 'sel' : ''} ${bad ? 'flag-bad' : ''}" data-i="${i}" draggable="true" style="--cc:${CAT_COLOR[r.cat] || CAT_COLOR.custom}" title="${s.stock && s.stock !== lbl ? `Stock: ${esc(s.stock)} · ` : ''}Click to select · double-click to edit · drag to reorder (Alt + ←/→)">
      <span class="n">${i + 1}</span><span>${esc(lbl)}</span><span class="t">${esc(stepTimeText(s))} · ${esc(CB.TEMPS[s.temp].short)}</span></button><button class="chip-x" data-x="${i}" title="Remove step" aria-label="Remove step ${i + 1} (${esc(lbl)}) from the protocol"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button></div>`;
  }).join('');
  tl.querySelectorAll('.chip').forEach(c => {
    c.onclick = () => { app.sel = +c.dataset.i; showObs(app.sel); app.keepScroll = true; renderTimeline(); app.keepScroll = false; const f = tl.querySelector(`.chip[data-i="${app.sel}"]`); if (f) f.focus(); };
    c.ondblclick = () => openEdit(+c.dataset.i);
    c.ondragstart = e => { app.dragStep = +c.dataset.i; e.dataTransfer.setData('text/plain', 'step:' + c.dataset.i); e.dataTransfer.effectAllowed = 'move'; c.parentElement.classList.add('dragging'); };
    c.ondragend = () => { app.dragStep = null; tl.querySelectorAll('.chipw').forEach(w => w.classList.remove('dragging', 'drop-before', 'drop-after')); };
  });
  tl.querySelectorAll('.chipw').forEach(w => {
    const side = e => { const rc = w.getBoundingClientRect(); return e.clientX < rc.left + rc.width / 2 ? 'before' : 'after'; };
    w.ondragover = e => { if (app.dragStep == null) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; const sd = side(e); w.classList.toggle('drop-before', sd === 'before'); w.classList.toggle('drop-after', sd === 'after'); };
    w.ondragleave = () => w.classList.remove('drop-before', 'drop-after');
    w.ondrop = e => {
      if (app.dragStep == null) return; e.preventDefault();
      const from = app.dragStep, j = +w.dataset.w; let to = side(e) === 'before' ? j : j + 1; if (from < to) to--;
      app.dragStep = null; w.classList.remove('drop-before', 'drop-after');
      if (to !== from) moveStep(from, to);
    };
  });
  tl.querySelectorAll('.chip-x').forEach(c => c.onclick = e => { e.stopPropagation(); removeStep(+c.dataset.x); });
  $('#tl-count').textContent = `· ${app.steps.length} step${app.steps.length === 1 ? '' : 's'}`;
  if (!app.keepScroll) tl.scrollTop = tl.scrollHeight;
}
function renderAll() {
  paintVial(app.look); renderReadout(); renderTimeline();
  $('#s-time').textContent = CB.fmtTotal(app.S.totalH);
  $('#btn-undo').disabled = !app.steps.length && !app.hist.length;
  if (!$('#hintbar').hidden) showHint(true);
}

/* ---------- step settings ---------- */
function opt(v, label, sel) { return `<option value="${esc(v)}" ${sel ? 'selected' : ''}>${esc(label)}</option>`; }
function abRowHTML(kind, en = {}) {
  if (kind === 'primary') {
    return `<div class="abrow" data-row>
      <select class="inp" data-k="target" aria-label="Target antigen">${[...new Set(CB.TARGETS.map(x => x.grp))].map(g => `<optgroup label="${esc(g)}">${CB.TARGETS.filter(x => x.grp === g).map(t => opt(t.id, `${t.name} (${t.desc})`, en.target === t.id)).join('')}</optgroup>`).join('')}</select>
      <select class="inp" data-k="host" aria-label="Host species">${Object.entries(CB.HOSTS).map(([k, v]) => opt(k, `${v} (host)`, en.host === k)).join('')}</select>
      <select class="inp" data-k="meoh" aria-label="Methanol validation">${opt('na', 'Methanol test not done', !en.meoh || en.meoh === 'na')}${opt('ok', 'Methanol test: signal retained', en.meoh === 'ok')}${opt('sens', 'Methanol test: signal reduced', en.meoh === 'sens')}</select>
      <button class="x" data-del aria-label="Delete row">✕</button></div>`;
  }
  if (kind === 'hcrprobe') {
    return `<div class="abrow two" data-row>
      <select class="inp" data-k="rna" aria-label="Target RNA">${CB.RNAS.map(t => opt(t.id, `${t.name} (${t.desc})`, en.rna === t.id)).join('')}</select>
      <select class="inp" data-k="init" aria-label="Initiator">${CB.INITIATORS.map(i => opt(i, `initiator ${i}`, en.init === i)).join('')}</select>
      <button class="x" data-del aria-label="Delete row">✕</button></div>`;
  }
  if (kind === 'hcramp') {
    return `<div class="abrow two" data-row>
      <select class="inp" data-k="init" aria-label="Initiator">${CB.INITIATORS.map(i => opt(i, `${i} hairpins`, en.init === i)).join('')}</select>
      <select class="inp" data-k="fluor" aria-label="Fluorophore">${CB.FLUORS.filter(f => !f.secOnly).map(f => opt(f.id, f.name, en.fluor === f.id)).join('')}</select>
      <button class="x" data-del aria-label="Delete row">✕</button></div>`;
  }
  if (kind === 'nanobody') {
    return `<div class="abrow two" data-row>
      <select class="inp" data-k="nb" aria-label="Nanobody">${['gfp', 'tdt'].map(f => `<optgroup label="${f === 'gfp' ? 'Anti-GFP' : 'Anti-RFP (tdTomato, mCherry)'}">${CB.NANOBODIES.filter(n => n.fp === f).map(n => opt(n.id, n.name, (en.nb || (en.fp === 'tdt' ? 'rba647n' : 'gba647n')) === n.id)).join('')}</optgroup>`).join('')}</select>
      <span></span><button class="x" data-del aria-label="Delete row">✕</button></div>`;
  }
  if (kind === 'secondary') {
    return `<div class="abrow" data-row>
      <select class="inp" data-k="anti" aria-label="Target species">${Object.entries(CB.HOSTS).map(([k, v]) => opt(k, `anti-${v.toLocaleLowerCase('en')} IgG`, en.anti === k)).join('')}</select>
      <select class="inp" data-k="raised" aria-label="Raised in">${Object.entries(CB.RAISED).map(([k, v]) => opt(k, `raised in ${v.toLocaleLowerCase('en')}`, en.raised === k)).join('')}</select>
      <select class="inp" data-k="fluor" aria-label="Fluorophore">${CB.FLUORS.map(f => opt(f.id, f.name, en.fluor === f.id)).join('')}</select>
      <button class="x" data-del aria-label="Delete row">✕</button></div>`;
  }
  return `<div class="abrow two" data-row>
    <select class="inp" data-k="dye" aria-label="Dye">${CB.DYES.map(f => opt(f.id, `${f.name} (${CB.CH_NAME[f.ch]})`, en.dye === f.id)).join('')}</select>
    <span></span><button class="x" data-del aria-label="Delete row">✕</button></div>`;
}
function openStep(rid, src = null, edit = null) {
  if (app.busy) return;
  const r = CB.R[rid]; const d = $('#dlg-step');
  const last = edit ? lastFromStep(edit.step) : (app.last[rid] || {});
  const isAb = r.phase === 'ab';
  let concs = r.concs || null; let fixedConc = null;
  if (src && src.fixed) { fixedConc = src.conc; concs = null; }
  else if (src && concs) {
    const top = Math.max(...concs);
    if (src.conc != null && src.conc >= top) concs = concs.filter(c => c <= src.conc);
    else { fixedConc = src.conc; concs = null; }
  }
  const dilFromStock = !!(src && concs);
  const ident = src && src.ident;
  const catName = (CB.CATS.find(c => c.id === r.cat) || { name: 'Custom mixture' }).name;
  const identLine = !src || !ident || app.exam ? '' : ident.status === 'match' ? `Recognized as <b>${esc(ident.label)}</b>${ident.alt ? ' (' + esc(ident.alt) + ')' : ''}.` : `<b>Custom mixture.</b> ${esc(ident.nearText || '')}`;
  const dilOpts = []; const seenD = new Set();
  if (isAb && rid !== 'nucdye') {
    app.stocks.forEach(st => { const rs = CB.resolveStock(st); const rr = CB.R[rs.rid]; if (rr && rr.phase === 'aq' && !seenD.has(rs.rid) && !(rr.fixer || rr.gel || rr.h2o2 || rr.sds || rr.acid || rr.harsh || rr.rim || ['pfa4', 'hydrogel', 'hydrogelP0'].includes(rs.rid) || ['delip', 'decal', 'bleach', 'rim', 'dehyd'].includes(rr.cat))) { seenD.add(rs.rid); dilOpts.push([rs.rid, st.name + (app.exam || rs.custom || rr.name === st.name ? '' : ` (${rr.name})`)]); } });
    if (!seenD.has('pbs')) dilOpts.push(['pbs', 'PBS (1×), no additives']);
  }
  const dilSel = last.diluent ?? '';
  if (isAb && rid !== 'nucdye' && dilSel && CB.R[dilSel] && !dilOpts.some(o => o[0] === dilSel)) dilOpts.unshift([dilSel, CB.R[dilSel].name]);
  const ri = riOf(rid, concs ? concs[concs.length - 1] : null);
  let selC = last.concs ? last.concs.slice() : (concs ? [concs[0]] : []);
  let desc = last.desc || false;
  const tval = last.tv ?? (isAb ? 3 : 1), tunit = last.tu ?? (isAb ? 'g' : 'h');
  const temp = last.temp ?? (rid === 'hcramp' ? '4' : isAb ? '37' : 'RT');
  const isOligo = rid === 'hcrprobe' || rid === 'hcramp';
  const reps = last.reps ?? 1; const agit = last.agit ?? true;
  const defaults = { primary: [{ target: app.tissue.id === 'cerebellum' ? 'calb' : 'neun', host: 'tavsan' }], secondary: [{ anti: 'tavsan', raised: 'esek', fluor: 'af647' }], nucdye: [{ dye: 'topro3' }], nanobody: [{ fp: app.opts.fpType || 'gfp', nb: (app.opts.fpType || 'gfp') === 'tdt' ? 'rba647n' : 'gba647n' }],
    hcrprobe: [{ rna: CB.RNAS.find(x => x.where.includes(app.tissue.id) && x.id !== 'actb') ? CB.RNAS.find(x => x.where.includes(app.tissue.id) && x.id !== 'actb').id : 'actb', init: 'B1' }], hcramp: [{ init: 'B1', fluor: 'af647' }] };
  const checks = [];
  if (r.hood) checks.push(['hood', 'Worked in a fume hood', 'Its vapors must not be inhaled']);
  if (r.h2o2) checks.push(['taped', 'Gas let out: tube opened slowly, or a small hole cut into the lid', 'H₂O₂ decomposes into water and oxygen and builds pressure in a closed tube']);
  if (rid === 'h2o2aq' || r.melBleach) checks.push(['light', 'Under light (LED illumination)', 'Light-assisted melanin bleaching (EyeDISCO, X-FaCT)', 'tech']);
  const tisNow = app.tissue;
  if (tisNow && tisNow.vasc && r.phase !== 'proc') checks.push(['perf', 'Delivered through the vasculature (perfusion or recirculation)', 'Whole-body methods pump each solution through the heart so that it reaches the inner organs', 'tech']);
  else if (tisNow && tisNow.perf && rid === 'nucdye') checks.push(['perf', 'Vascular tracer injected i.v. or perfused before dissection', 'Reaches every vessel of the organ (EBDE, lectin, dextran); soaking labels only the surface', 'tech']);
  if (SONIC_R.has(rid)) checks.push(['sonic', 'Low-intensity sonication (40 kHz bath, about 0.37 W/cm²)', 'SoniC: speeds up clearing and staining; much higher power deforms the tissue', 'tech']);
  if (rid === 'primary' || rid === 'secondary') checks.push(['presto', 'PRESTO: centrifugation (600 × g) or syringe-pump convection', 'ACT-PRESTO: pushes antibodies into dense tissue', 'tech']);
  if (rid === 'hcramp') checks.push(['dark', 'Incubated in complete darkness', 'Keep the sample dark from amplification on']);
  if (rid === 'secondary' || rid === 'nanobody') { checks.push(['filtered', 'Passed through a 0.2 µm filter', 'Removes antibody aggregates']); checks.push(['dark', 'Incubated in complete darkness', 'Prevents photobleaching']); }
  const entries = last.entries || defaults[rid] || [];
  d.innerHTML = `
    <div class="dlg-h"><div><p class="eyebrow" style="color:${CAT_COLOR[r.cat] || CAT_COLOR.custom}">${edit ? `Edit step ${edit.i + 1} · ` : ''}${src ? (src.neat ? 'Neat chemical' : 'Stock solution') : esc(catName)}</p><h2>${esc(src ? src.name : r.name)}</h2>
      <div class="note">${esc(src && src.stock ? CB.fmtStock(src.stock) : r.full)}</div></div><button class="x" value="x" aria-label="Close">✕</button></div>
    <div class="dlg-b">
      ${identLine ? `<div class="idline ${ident.status === 'match' ? 'ok' : 'warn'}">${identLine}</div>` : ''}
      ${!src && CB.PRODUCT_INFO[rid] ? `<details class="compbox"><summary>Contents and ratios</summary><div class="comp">${compHTML(rid, false)}</div></details>` : ''}
      <div class="callout">${esc(app.exam && src && r.custom ? 'Custom mixture.' : (app.exam && src ? (r.desc || '').split('.')[0] + '.' : r.desc))}
        <div class="kv" style="margin-top:6px">${ri && r.cat === 'rim' ? `<span>Refractive index <b class="mono">n ${num(ri)}</b></span>` : ''}${r.haz.length ? `<span>Hazard <b>${r.haz.join(', ')}</b></span>` : ''}</div></div>
      ${fixedConc != null ? `<div class="field"><span class="lab">Concentration</span><div class="note mono">${esc(CB.concLabel(rid, fixedConc) || '100%')} (as prepared)</div></div>` : ''}
      ${concs ? `<div class="field"><span class="lab">${dilFromStock ? 'Dilute with distilled water' : 'Concentration'}${edit ? '' : '. Select several to run them as a series'}</span>
        <div class="togs" id="concs">${concs.map(cc => `<button class="tog" data-c="${cc}" aria-pressed="false">${esc(CB.concLabel(rid, cc) || '100%')}<span class="ord"></span></button>`).join('')}</div>
        <div class="row" id="order-row"><span class="note">Order:</span><div class="seg" id="order"><button data-o="asc">Ascending</button><button data-o="desc">Descending</button></div></div></div>` : ''}
      ${isAb ? `<div class="field"><span class="lab">${rid === 'primary' ? 'Primary antibodies (target, host species, methanol validation)' : rid === 'secondary' ? 'Secondary antibodies (target species, raised in, fluorophore)' : rid === 'nanobody' ? 'Nanobody' : rid === 'hcrprobe' ? 'Probe sets (target RNA, HCR initiator)' : rid === 'hcramp' ? 'Hairpin amplifiers (initiator, fluorophore)' : 'Small dye'}</span>
        <div class="abrows" id="abrows">${entries.map(en => abRowHTML(rid, en)).join('')}</div>
        ${rid === 'primary' || rid === 'nanobody' ? '<div class="note" id="abex" style="margin:0"></div>' : ''}
        ${rid === 'primary' ? '<p class="note" style="margin:0">Methanol test (iDISCO+ bench protocol, Dec 2016): 20 µm frozen sections of PFA-fixed tissue are kept in 100% methanol for at least 3 h at RT, rehydrated and stained; sections that skip methanol are the positive control.</p>' : ''}
        ${rid === 'hcrprobe' ? '<p class="note" style="margin:0">Each transcript needs its own initiator; the amplifier with the same initiator carries its color (TRISCO: 4 pmol/mL probe, 60 pmol/mL hairpins).</p>' : ''}
        ${rid === 'primary' || rid === 'secondary' ? '<div><button class="btn" id="addrow">+ Add antibody</button></div>' : rid === 'nucdye' ? '<div><button class="btn" id="addrow">+ Add dye</button></div>' : isOligo ? `<div><button class="btn" id="addrow">+ Add ${rid === 'hcrprobe' ? 'probe set' : 'amplifier'}</button></div>` : ''}</div>` : ''}
      ${dilOpts.length ? `<div class="field"><span class="lab">Diluted in (${isOligo ? 'HCR buffer' : 'antibody buffer'})</span><select class="inp" id="dil">${opt('', 'Not specified', dilSel === '')}${dilOpts.map(([v, l]) => opt(v, l, dilSel === v)).join('')}</select>
        <p class="note" style="margin:0">${isOligo ? 'Prepare the TRISCO buffers as stocks: probes go in hybridization buffer, hairpins (snap-cooled: 95 °C 90 s, then 20 °C 30 min) in amplification buffer.' : 'Prepare the protocol\'s antibody buffer as a stock, e.g. PTwH + 5% DMSO + 3% serum (iDISCO+), CHAPS/CD5 antibody buffer (wildDISCO), MACS 1× staining solution or the vDISCO perm. solution.'}</p></div>` : ''}
      ${checks.some(c => !c[3]) ? `<div class="field"><span class="lab">Handling and safety</span><div class="opts">${checks.filter(c => !c[3]).map(([k, l, n]) => `<label class="opt"><input type="checkbox" id="ck-${k}" ${last[k] ? 'checked' : ''}><span>${esc(l)}</span><small>${esc(n)}</small></label>`).join('')}</div></div>` : ''}
      ${checks.some(c => c[3]) ? `<div class="field"><span class="lab">Delivery and technique</span><div class="opts">${checks.filter(c => c[3]).map(([k, l, n]) => `<label class="opt"><input type="checkbox" id="ck-${k}" ${last[k] ? 'checked' : ''}><span>${esc(l)}</span><small>${esc(n)}</small></label>`).join('')}</div></div>` : ''}
      <div class="field"><span class="lab" id="tlabel">${concs ? 'Time per step' : 'Time'}</span>
        <div class="row"><input class="inp mono" id="tv" type="number" min="0.1" step="any" value="${tval}" aria-label="Time value">
          <select class="inp" id="tu" aria-label="Time unit">${opt('m', 'minutes', tunit === 'm')}${opt('h', 'hours', tunit === 'h')}${opt('g', 'days', tunit === 'g')}</select>
          <span class="note">Repeats (fresh solution)</span><input class="inp mono" id="reps" type="number" min="1" max="6" step="1" value="${reps}" style="width:70px" aria-label="Number of repeats"></div></div>
      <div class="field"><span class="lab">Temperature</span>
        <div class="row"><div class="seg" id="temp">${CB.TEMP_ORDER.map(k => `<button data-t="${k}" aria-pressed="${k === temp}">${esc(CB.TEMPS[k].label)}</button>`).join('')}</div>
        ${r.phase === 'proc' ? '' : `<label class="switch"><input type="checkbox" id="agit" ${agit ? 'checked' : ''}> Agitation</label>`}</div></div>
      <p class="note" id="sumline"></p>
    </div>
    <div class="dlg-f">${edit ? '<button class="btn danger" value="del" style="margin-right:auto">Remove step</button>' : ''}<button class="btn" value="x">Cancel</button><button class="btn primary" value="go" id="go">${edit ? 'Save changes' : 'Add to vial and incubate'}</button></div>`;
  let tempSel = temp;
  const upd = () => {
    if (concs) {
      d.querySelectorAll('#concs .tog').forEach(b => {
        const c = +b.dataset.c; const k = selC.indexOf(c);
        b.setAttribute('aria-pressed', k >= 0 ? 'true' : 'false');
        const ordered = orderC(); const pos = ordered.indexOf(c);
        b.querySelector('.ord').textContent = selC.length > 1 && pos >= 0 ? ` ${pos + 1}` : '';
      });
      d.querySelector('#order-row').hidden = selC.length < 2;
      d.querySelectorAll('#order button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.o === 'desc') === desc ? 'true' : 'false'));
    }
    const tv = parseFloat(d.querySelector('#tv').value) || 0; const unit = d.querySelector('#tu').value;
    const h = unit === 'm' ? tv / 60 : unit === 'g' ? tv * 24 : tv;
    const rp = Math.max(1, Math.min(6, parseInt(d.querySelector('#reps').value) || 1));
    const n = concs ? selC.length : 1;
    d.querySelector('#sumline').textContent = n ? `${n > 1 ? n + ' steps · ' : ''}Total ${CB.fmtH(h * rp * n)} · ${CB.TEMPS[tempSel].label}` : 'Select at least one concentration.';
    d.querySelector('#go').disabled = !n || h <= 0;
  };
  const orderC = () => { const a = concs ? concs.filter(c => selC.includes(c)) : []; return desc ? a.reverse() : a; };
  if (concs) {
    d.querySelectorAll('#concs .tog').forEach(b => b.onclick = () => {
      const c = +b.dataset.c; const k = selC.indexOf(c);
      if (edit) selC = [c]; else if (k >= 0) selC.splice(k, 1); else selC.push(c); upd();
    });
    d.querySelectorAll('#order button').forEach(b => b.onclick = () => { desc = b.dataset.o === 'desc'; upd(); });
  }
  d.querySelectorAll('#temp button').forEach(b => b.onclick = () => { tempSel = b.dataset.t; d.querySelectorAll('#temp button').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); upd(); });
  ['#tv', '#tu', '#reps'].forEach(s => d.querySelector(s).addEventListener('input', upd));
  // published examples for the chosen targets or nanobodies
  const updEx = () => {
    const exEl = d.querySelector('#abex'); if (!exEl) return;
    const ids = [...new Set([...d.querySelectorAll('[data-row] select[data-k="target"], [data-row] select[data-k="nb"]')].map(x => x.value))];
    const abLine = a => {
      const who = [a.h, a.v, a.clone ? 'clone ' + a.clone : ''].filter(Boolean).join(', ');
      return `<li>${esc(who)} · ${/µg/.test(a.dil) ? 'amount' : 'dilution'} <b>${esc(a.dil)}</b>${a.note ? ' · ' + esc(a.note) : ''}<br><span class="muted">${esc((CB.AB_SRC && CB.AB_SRC[a.src]) || a.src)}</span></li>`;
    };
    const items = ids.map(id => {
      if (rid === 'nanobody') return CB.NB[id] ? `<li><b>${esc(CB.NB[id].name)}</b>: ${esc(CB.NB[id].note)}</li>` : '';
      const t = CB.TARGET[id]; if (!t) return '';
      const abs = t.abs || [];
      return `<li><b>${esc(t.name)}</b>${abs.length ? `<ul class="sols" style="margin:2px 0 6px">${abs.map(abLine).join('')}</ul>` : ': no use on cleared tissue was found in the literature searched (PubMed, December 2026). Test the antibody first on fixed sections taken through the same clearing steps.'}</li>`;
    }).join('');
    exEl.innerHTML = items ? `${rid === 'nanobody' ? 'Nanobody tests with vDISCO (Cai et al., 2023, Nat Protoc 18:1197, Table 1)' : 'Antibodies used on cleared tissue: host, supplier, clone where given, dilution and source'}:<ul class="sols" style="margin:4px 0 0">${items}</ul>` : '';
  };
  const bindRows = () => d.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (d.querySelectorAll('[data-row]').length > 1) { b.closest('[data-row]').remove(); updEx(); } });
  if (isAb) {
    bindRows();
    const add = d.querySelector('#addrow');
    const rowsEl = d.querySelector('#abrows'); if (rowsEl) rowsEl.addEventListener('change', updEx); updEx();
    if (add) add.onclick = () => {
      const rows = d.querySelectorAll('[data-row]'); if (rows.length >= 4) return;
      const nth = (arr) => arr[rows.length - 1] || arr[0];
      const guess = rid === 'primary' ? { target: ['gfap', 'iba1', 'cd31', 'th'][rows.length - 1] || 'neun', host: (app.tissue.species === 'sican' ? ['tavuk', 'keci', 'fare'] : ['tavuk', 'keci', 'sican', 'fare'])[rows.length - 1] } : rid === 'nucdye' ? { dye: ['lectin', 'pi', 'dapi'][rows.length - 1] } :
        rid === 'hcrprobe' ? { rna: nth(['th', 'gad1', 'pecam1']), init: nth(['B2', 'B3', 'B4']) } : rid === 'hcramp' ? { init: nth(['B2', 'B3', 'B4']), fluor: nth(['af546', 'af488', 'af790']) } : { anti: (app.tissue.species === 'sican' ? ['tavuk', 'keci', 'fare'] : ['tavuk', 'keci', 'sican', 'fare'])[rows.length - 1], raised: 'esek', fluor: ['af555', 'af488', 'af594', 'af790'][rows.length - 1] };
      d.querySelector('#abrows').insertAdjacentHTML('beforeend', abRowHTML(rid, guess)); bindRows(); updEx();
    };
  }
  upd();
  d.querySelectorAll('.dlg-h button[value], .dlg-f button[value]').forEach(b => b.onclick = () => {
    if (b.value === 'del' && edit) { d.close(); removeStep(edit.i); return; }
    if (b.value !== 'go') { d.close(); return; }
    const tv = parseFloat(d.querySelector('#tv').value); const tu = d.querySelector('#tu').value;
    const h = tu === 'm' ? tv / 60 : tu === 'g' ? tv * 24 : tv;
    const rp = Math.max(1, Math.min(6, parseInt(d.querySelector('#reps').value) || 1));
    const ag = r.phase === 'proc' ? false : d.querySelector('#agit').checked;
    let ents = null;
    if (isAb) ents = [...d.querySelectorAll('[data-row]')].map(row => {
      const en = Object.fromEntries([...row.querySelectorAll('select')].map(s => [s.dataset.k, s.value]));
      if (rid === 'primary') { en.meohTested = en.meoh !== 'na'; en.meohSens = en.meoh === 'sens'; }
      if (rid === 'nanobody' && CB.NB[en.nb]) en.fp = CB.NB[en.nb].fp;
      return en;
    });
    const flags = Object.fromEntries(checks.map(([k]) => [k, d.querySelector('#ck-' + k).checked]));
    const dilEl = d.querySelector('#dil'); const diluent = dilEl && dilEl.value ? dilEl.value : undefined;
    if (!edit) app.last[rid] = Object.assign({ concs: selC.slice(), desc, tv, tu, temp: tempSel, reps: rp, agit: ag, entries: ents, diluent: diluent || '' }, flags);
    const stock = src ? src.name : (edit ? edit.step.stock : undefined); const srcKey = src && src.key ? src.key : (edit ? edit.step.src : undefined);
    const list = concs ? orderC().map(c => Object.assign({ rid, conc: c, t: h, reps: rp, temp: tempSel, agit: ag, stock, src: srcKey }, flags)) : [Object.assign({ rid, conc: fixedConc, t: h, reps: rp, temp: tempSel, agit: ag, entries: ents || undefined, diluent, stock, src: srcKey }, flags)];
    d.close();
    if (edit) editStep(edit.i, list[0]); else runSteps(list);
  });
  d.showModal();
}

/* ---------- stock preparation ---------- */
// stocks that may be used inside the stock being edited (not itself, nothing that already contains it)
const usableStocks = selfId => app.stocks.filter(x => !selfId || (x.id !== selfId && !CB.stockUses(x, selfId)));
function chemOptions(sel, selfId, liquidsOnly) {
  const st = usableStocks(selfId);
  const mine = st.length ? `<optgroup label="My stocks">${st.map(x => opt('stk:' + x.id, x.name + ' (stock)', 'stk:' + x.id === sel)).join('')}</optgroup>` : '';
  const missing = CB.isStk(sel) && !st.some(x => 'stk:' + x.id === sel) ? opt(sel, 'Missing stock', true) : '';
  return missing + mine + CB.CHEM_GROUPS.map(g => { const l = CB.CHEMS.filter(c => c.grp === g.id && (!liquidsOnly || (c.st === 'l' && !c.expand))); return l.length ? `<optgroup label="${esc(g.name)}">${l.map(c => opt(c.id, c.name, c.id === sel)).join('')}</optgroup>` : ''; }).join('');
}
const unitsOf = chem => CB.isStk(chem) ? ['v'] : (CB.CHEM[chem] || CB.CHEMS[0]).u;
function unitOptions(chem, sel) { return unitsOf(chem).map(u => opt(u, CB.UNIT_LABEL[u], u === sel)).join(''); }
function prepRowHTML(row, selfId) {
  const id = CB.isStk(row.chem) ? row.chem : (CB.CHEM[row.chem] || CB.CHEMS[0]).id;
  const units = unitsOf(id); const unit = units.includes(row.unit) ? row.unit : units[0];
  return `<div class="prow" data-row>
    <select class="inp" data-k="chem" aria-label="Component">${chemOptions(id, selfId)}</select>
    <input class="inp mono" data-k="amt" type="number" min="0" step="any" value="${unit === 'tr' ? '' : esc(row.amt ?? '')}" ${unit === 'tr' ? 'disabled placeholder="to pH"' : ''} aria-label="Amount">
    <select class="inp" data-k="unit" aria-label="Unit">${unitOptions(id, unit)}</select>
    <button class="x" data-del aria-label="Remove component">✕</button></div>`;
}
const PHASE_NAME = { aq: 'aqueous', alc: 'alcohol / organic (water-miscible)', hyd: 'hydrophobic organic' };
function openPrep(stockId, opt0 = {}) {
  const d = $('#dlg-prep'); const editing = stockId ? stockById(stockId) : null;
  let draft = editing ? JSON.parse(JSON.stringify(editing)) : { id: null, name: '', base: 'pbs', rows: [] };
  if (opt0.chem) { const c = CB.CHEM[opt0.chem]; draft.rows.push({ chem: c.id, amt: '', unit: c.u[0] }); }
  const selfId = editing ? editing.id : null;
  let vol = app.prepVol || 50; let named = !!(editing && editing.name);
  const recipeOpts = (() => {
    const seen = {}; return CB.RECIPES.map(rx => { const i = seen[rx.rid] = (seen[rx.rid] ?? -1) + 1; return [`${rx.rid}#${i}`, CB.recipeName(rx)]; })
      .filter(([v]) => { const st = CB.recipeStock(v.split('#')[0], +v.split('#')[1]); return st && st.rows.length; })
      .sort((a, b) => a[1].localeCompare(b[1]));
  })();
  const QUICK = [['pbs', 'PBS 1×'], ['pbs10', '10× PBS'], ['dh2o', 'dH₂O'], ['triton', 'Triton X-100'], ['tween', 'Tween-20'], ['dmso', 'DMSO'], ['glycine', 'Glycine'], ['heparin', 'Heparin'], ['dserum', 'Donkey serum'], ['bsa', 'BSA'], ['azide', 'NaN₃'], ['sds', 'SDS']];
  d.innerHTML = `
    <div class="dlg-h"><div><p class="eyebrow">Stock solution</p><h2>${editing ? 'Edit stock' : 'Prepare a stock solution'}</h2></div><button class="x" value="x" aria-label="Close">✕</button></div>
    <div class="dlg-b prep">
      <div class="prep-form">
        ${app.exam ? '<div class="callout">Exam mode: the recipe book and recipe recognition are hidden. Compose the solutions from memory.</div>' : `<div class="field"><span class="lab">Start from a validated recipe (optional)</span><select class="inp" id="pr-recipe"><option value="">Choose a recipe…</option>${recipeOpts.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select></div>`}
        <div class="prep-two">
          <label class="field"><span class="lab">Name</span><input class="inp" id="pr-name" value="${esc(draft.name)}" placeholder="e.g. Permeabilization solution" maxlength="60"></label>
          <label class="field"><span class="lab" id="pr-vol-lab">Volume to prepare (mL)</span><input class="inp mono" id="pr-vol" type="number" min="0.1" step="any" value="${vol}"></label>
        </div>
        <div class="field"><span class="lab">Components (final concentration)</span><div class="prows" id="pr-rows"></div>
          <select class="inp addsel" id="pr-addsel" aria-label="Add a component"><option value="">+ Add a component (any chemical, buffer or stock)</option>${chemOptions('', selfId)}</select>
          <div class="qadd"><span class="note">Quick add</span>${QUICK.map(([id, l]) => `<button type="button" class="qbtn" data-q="${id}">${esc(l)}</button>`).join('')}</div>
          <p class="note" style="margin:0">Add each chemical as its own row at its final concentration: PBS (or 10% of 10× PBS), water, detergents, salts, sera, solvents or one of your stocks. The solvent below fills the remaining volume. CUBIC-type recipes are given in % (w/w).</p></div>
        <label class="field"><span class="lab" id="pr-base-lab">Fill up to volume with</span><select class="inp" id="pr-base">${chemOptions(draft.base || 'pbs', selfId, true)}</select></label>
      </div>
      <aside class="prep-out" id="pr-out" aria-live="polite"></aside>
    </div>
    <div class="dlg-f"><button class="btn" value="x">Cancel</button><button class="btn" value="save">Save</button><button class="btn primary" value="use">Save and use</button></div>`;
  const rowsEl = d.querySelector('#pr-rows');
  const drawRows = () => { rowsEl.innerHTML = draft.rows.map(r => prepRowHTML(r, selfId)).join('') || '<p class="note" style="margin:0">No components yet: the solvent alone.</p>'; bindRows(); };
  const addRow = chem => {
    draft.rows = readRows();
    const have = draft.rows.findIndex(r => r.chem === chem);
    if (have < 0) draft.rows.push({ chem, amt: '', unit: unitsOf(chem)[0] });
    drawRows(); upd();
    const k = have < 0 ? draft.rows.length - 1 : have; const el = rowsEl.querySelectorAll('[data-k="amt"]')[k];
    if (el && !el.disabled) el.focus();
    if (have >= 0) toast(`${CB.isStk(chem) ? stockById(chem.slice(4)).name : CB.CHEM[chem].name} is already in the list`);
  };
  const readRows = () => [...rowsEl.querySelectorAll('[data-row]')].map(row => { const a = row.querySelector('[data-k="amt"]').value; return { chem: row.querySelector('[data-k="chem"]').value, amt: a === '' ? '' : parseFloat(a) || 0, unit: row.querySelector('[data-k="unit"]').value }; });
  const bindRows = () => {
    rowsEl.querySelectorAll('[data-row]').forEach((row, i) => {
      row.querySelector('[data-k="chem"]').onchange = e => { draft.rows = readRows(); draft.rows[i].unit = unitsOf(e.target.value)[0]; draft.rows[i].amt = ''; drawRows(); upd(); };
      row.querySelector('[data-k="unit"]').onchange = () => { draft.rows = readRows(); drawRows(); upd(); };
      row.querySelector('[data-k="amt"]').oninput = () => { draft.rows = readRows(); upd(); };
      row.querySelector('[data-del]').onclick = () => { draft.rows = readRows(); draft.rows.splice(i, 1); drawRows(); upd(); };
    });
  };
  const baseEl = d.querySelector('#pr-base'); baseEl.value = draft.base || 'pbs';
  const nameEl = d.querySelector('#pr-name'); const volEl = d.querySelector('#pr-vol');
  const upd = () => {
    draft.base = baseEl.value; vol = parseFloat(volEl.value) || 0;
    const id = CB.identify(draft); const P = id.props;
    if (!named && !app.exam) nameEl.placeholder = id.status === 'match' ? id.label : 'e.g. My mixture';
    let card;
    if (app.exam) card = `<div class="idcard ${id.issues.length ? 'bad' : ''}"><b>${id.issues.length ? 'Check the composition' : 'Recognition hidden in exam mode'}</b></div>`;
    else if (id.status === 'match') card = `<div class="idcard ok"><b>Recognized: ${esc(id.label)}</b><span>${esc(CB.R[id.rid].full)}</span>${id.alt ? `<span>${esc(id.alt)}</span>` : ''}</div>`;
    else if (id.status === 'invalid') card = `<div class="idcard bad"><b>This mixture has a problem</b><span>${esc(id.nearText)}</span></div>`;
    else card = `<div class="idcard warn"><b>Custom mixture</b><span>${esc(id.nearText)}</span><span>Steps that call for a validated solution will count it as a deviation.</span></div>`;
    const byW = id.norm.byWeight;
    d.querySelector('#pr-vol-lab').textContent = byW ? 'Amount to prepare (g, by weight)' : 'Volume to prepare (mL)';
    d.querySelector('#pr-base-lab').textContent = byW ? 'Make up to the total weight with' : 'Fill up to volume with';
    const lines = vol > 0 ? CB.prepLines(draft, vol) : [];
    const notes = app.exam ? id.notes.filter(n => CB.CHEMS.some(c => n.startsWith(c.name + ':'))) : id.notes;
    d.querySelector('#pr-out').innerHTML = `${card}
      ${id.issues.length ? `<ul class="issues">${id.issues.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <div class="kv2"><span>Phase</span><b>${P.split ? 'two phases (does not mix)' : esc(PHASE_NAME[P.phase])}</b><span>Refractive index</span><b class="mono">n ≈ ${P.ri.toFixed(3)}</b><span>Density</span><b class="mono">≈ ${P.rho.toFixed(2)} g/mL</b><span>Viscosity</span><b>${P.eta < 3 ? 'water-like' : P.eta < 30 ? 'slightly viscous' : P.eta < 300 ? 'viscous' : 'very viscous'}</b>${P.mp != null ? `<span>Freezes</span><b>below about ${P.mp} °C</b>` : ''}${P.bp != null ? `<span>Boils</span><b>at about ${P.bp} °C; do not heat</b>` : ''}<span>Hazards</span><b>${esc(P.haz.join(', ') || 'none listed')}</b><span>Fume hood</span><b>${P.hood ? 'required' : 'not required'}</b></div>
      ${lines.length ? `<p class="eyebrow" style="margin:6px 0 4px">To make ${esc(CB.fnum(vol))} ${byW ? 'g (weigh every component)' : 'mL'}</p><ol class="recipe">${lines.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
      ${notes.length ? `<p class="eyebrow" style="margin:8px 0 4px">Notes</p><ul class="pnotes">${notes.slice(0, 5).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}`;
  };
  drawRows(); upd();
  const rsel = d.querySelector('#pr-recipe');
  const loadRecipe = v => { const [rid, i] = v.split('#'); const st = CB.recipeStock(rid, +i); if (!st) return; draft.rows = st.rows.map(x => Object.assign({}, x)); baseEl.value = draft.base = st.base; if (!named) { nameEl.value = st.name; } drawRows(); upd(); };
  if (rsel) rsel.onchange = () => { if (rsel.value) loadRecipe(rsel.value); };
  if (rsel && typeof opt0.recipe === 'string' && !editing) { rsel.value = opt0.recipe; loadRecipe(opt0.recipe); }
  baseEl.onchange = upd; volEl.oninput = upd;
  nameEl.oninput = () => { named = !!nameEl.value.trim(); };
  const addSel = d.querySelector('#pr-addsel');
  addSel.onchange = () => { const v = addSel.value; addSel.value = ''; if (v) addRow(v); };
  d.querySelectorAll('[data-q]').forEach(b => b.onclick = () => addRow(b.dataset.q));
  d.querySelectorAll('.dlg-h button[value], .dlg-f button[value]').forEach(b => b.onclick = () => {
    if (b.value === 'x') { d.close(); return; }
    draft.rows = readRows().filter(x => x.unit === 'tr' || x.amt > 0); draft.base = baseEl.value;
    const id = CB.identify(draft);
    let name = nameEl.value.trim() || (id.status === 'match' && !app.exam ? id.label : '') || `Stock ${app.stocks.length + 1}`;
    if (app.stocks.some(x => x.name === name && x !== editing)) name += ` (${app.stocks.length + 1})`;
    app.prepVol = vol || 50;
    const rec = { id: editing ? editing.id : 'st' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name, base: draft.base, rows: draft.rows };
    if (editing) app.stocks[app.stocks.indexOf(editing)] = rec; else app.stocks.push(rec);
    saveStocks(); renderShelf(); d.close();
    toast(`${name} saved to My stocks`);
    if (b.value === 'use' && app.tissue) useItem('s:' + rec.id);
  });
  d.showModal();
  if (opt0.recipe === true && rsel) rsel.focus();
}

function imagingNote() {
  const rid = app.S && app.S.medium ? app.S.medium.rid : null; const r = rid && CB.R[rid]; if (!r) return '';
  const n = riOf(rid, app.S.medium.conc);
  if ((rid === 'dbe' || rid === 'eci') && app.steps.some(s => s.rid === 'hcramp')) return `Image soon: DBE slowly degrades the HCR signal (TRISCO); ECi is a less toxic alternative with similar clearing. Use a solvent-resistant chamber and a dipping objective (n ≈ ${num(n)}).`;
  if (['dbe', 'sdbe', 'babb', 'babb95', 'babbd4', 'msbb', 'bbpeg'].includes(rid)) return `Image in the same medium (n ≈ ${num(n)}) in a solvent-resistant glass or metal chamber with a solvent-dipping objective: DBE and BABB dissolve many plastics and adhesives (glue samples with cyanoacrylate). Keep tubes full and closed to limit oxidation.`;
  if (rid === 'fast3d') return `Image in the clearing solution or in Cargille type A immersion oil (n 1.515); transparency is the same in both (Kosmidis et al., 2021). Store at 4 °C in the dark.`;
  if (rid === 'hfruit') return `Blot the sample, then image in hFRUIT (n ≈ ${num(n)}) or in a 1:1 mineral : silicone oil mix of similar index (Hildebrand et al., 2020).`;
  if (rid === 'eci') return `Image in ECi (n ≈ ${num(n)}); it is the low-toxicity solvent medium and a published substitute for DBE. Use solvent-resistant chambers.`;
  if (rid === 'cubicR' || rid === 'cubicRM') return 'Image in CUBIC-R+ and fill the chamber with an immersion oil mix of matching index (HIVAC-F4 : mineral oil ≈ 3:2, n 1.522). For several organs, embed them in 2% agarose made in CUBIC-R+(N) (multiwell protocol). Do not keep CUBIC-R+ at 4 °C: it crystallizes.';
  if (rid === 'cubic2') return 'Image in CUBIC-2; for long sessions immerse in a 1:1 silicone : mineral oil mix of similar index.';
  if (rid === 'focms' || rid === 'focm') return `Blot off the buffer, clear in ${r.name} and mount the slice in the same solution under a coverslip at once, because DMSO takes up water from the air (n ≈ ${num(n)}). The method was made for confocal and two-photon imaging of slices.`;
  if (rid === 'macsClear' || rid === 'macsDeepClear') return 'Keep the sample in polypropylene or glass; store and image in MACS Imaging Solution.';
  if (r.rim && r.phase === 'aq') return `Aqueous medium (n ≈ ${num(n)}): fill the chamber with the same solution and use an objective corrected for this index.`;
  return 'The final medium is not an RI-matching solution; transfer the sample into its imaging medium before light-sheet imaging.';
}

/* ---------- incubation ---------- */
function ringSVG(p) {
  const C = 2 * Math.PI * 15;
  return `<svg viewBox="0 0 38 38" aria-hidden="true"><circle cx="19" cy="19" r="15" fill="none" stroke="var(--line-2)" stroke-width="4"/>
    <circle cx="19" cy="19" r="15" fill="none" stroke="var(--accent)" stroke-width="4" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - p)}" transform="rotate(-90 19 19)"/></svg>`;
}
function animateStep(from, to, step, idx, total) {
  return new Promise(res => {
    if (reduceMotion) { paintVial(to); res(); return; }
    const box = $('#incub'); box.hidden = false;
    const dur = Math.min(1500, 650 + 160 * Math.log2(1 + step.t * (step.reps || 1)));
    const label = `${CB.stepLabel(step)} · ${stepTimeText(step)} · ${CB.TEMPS[step.temp].label}`;
    const t0 = performance.now();
    const tick = now => {
      const p = clamp((now - t0) / dur);
      const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      paintVial(mixLook(from, to, e));
      box.innerHTML = `<div class="incub-card">${ringSVG(p)}<div><b>Incubation${total > 1 ? ` ${idx + 1}/${total}` : ''}</b><div class="note">${esc(label)}</div></div></div>`;
      if (p < 1) requestAnimationFrame(tick); else { box.hidden = true; res(); }
    };
    requestAnimationFrame(tick);
  });
}
async function runSteps(list, opts = {}) {
  app.busy = true;
  for (let k = 0; k < list.length; k++) {
    const step = list[k];
    app.snaps.push(CB.clone(app.S));
    const from = app.look;
    const ev = CB.applyStep(app.S, step);
    app.steps.push(step); app.events.push(ev); app.hist.push({ add: true });
    app.look = lookOf(app.S);
    app.sel = app.steps.length - 1;
    if (!opts.instant) { await animateStep(from, app.look, step, k, list.length); }
    renderAll(); showObs(app.sel);
  }
  if (opts.instant) { paintVial(app.look); }
  app.busy = false;
}
const lastDel = () => { const h = app.hist[app.hist.length - 1]; return h && h.del != null ? h : null; };
function openEdit(i) {
  if (app.busy || !(i >= 0 && i < app.steps.length)) return;
  const s = app.steps[i];
  openStep(s.rid, editSrc(s), { i, step: s });
}
function applyChange(list, sel, msg) {
  replay(list); app.sel = sel;
  app.keepScroll = true; renderAll(); app.keepScroll = false;
  showObs(sel, [{ sev: 'info', text: msg }, ...(app.events[sel] || [])]);
}
function editStep(i, ns) {
  const prev = app.steps[i]; const list = app.steps.slice(); list[i] = ns;
  app.hist.push({ edit: i, prev });
  applyChange(list, i, `Step ${i + 1} updated; this and the following steps were recalculated.`);
  toast(`Step ${i + 1} updated`);
}
function moveStep(from, to, quiet) {
  if (app.busy) return;
  const n = app.steps.length; if (to < 0 || to >= n || from === to || from < 0 || from >= n) return;
  const list = app.steps.slice(); const [st] = list.splice(from, 1); list.splice(to, 0, st);
  if (!quiet) app.hist.push({ move: [from, to] });
  applyChange(list, to, `${CB.stepLabel(st)} moved from position ${from + 1} to ${to + 1}; the protocol was recalculated from the start.`);
  const c = document.querySelector(`#timeline .chip[data-i="${to}"]`); if (c) c.focus();
}
function replay(steps) {
  app.S = CB.newState(app.tissue, app.opts); app.steps = []; app.snaps = []; app.events = [];
  for (const st of steps) { app.snaps.push(CB.clone(app.S)); const ev = CB.applyStep(app.S, st); app.steps.push(st); app.events.push(ev); }
  app.look = lookOf(app.S);
}
function removeStep(i) {
  if (app.busy || !(i >= 0 && i < app.steps.length)) return;
  const removed = app.steps[i]; const lbl = CB.stepLabel(removed);
  const rest = app.steps.slice(); rest.splice(i, 1);
  app.hist.push({ del: i, step: removed });
  replay(rest);
  app.sel = app.steps.length ? Math.min(i, app.steps.length - 1) : null;
  app.keepScroll = true; renderAll(); app.keepScroll = false;
  showObs(null, [{ sev: 'info', text: `Step ${i + 1} (${lbl}) was removed from the protocol; the following steps were recalculated from the tissue's new state.` }]);
  toast(`${lbl} removed · Undo brings it back`);
  const next = document.querySelector(`#timeline .chip-x[data-x="${Math.min(i, app.steps.length - 1)}"]`);
  if (next) next.focus(); else $('#btn-undo').focus();
}
function undo() {
  if (app.busy) return;
  const top = app.hist[app.hist.length - 1];
  if (top && top.edit != null) { app.hist.pop(); const list = app.steps.slice(); list[top.edit] = top.prev; applyChange(list, top.edit, `Edit of step ${top.edit + 1} undone.`); return; }
  if (top && top.move) { app.hist.pop(); moveStep(top.move[1], top.move[0], true); return; }
  const h = lastDel();
  if (h) {
    app.hist.pop();
    const rest = app.steps.slice(); rest.splice(h.del, 0, h.step);
    replay(rest); app.sel = h.del;
    app.keepScroll = true; renderAll(); app.keepScroll = false;
    showObs(app.sel, [{ sev: 'info', text: `Step ${h.del + 1} (${CB.stepLabel(h.step)}) was restored.` }, ...(app.events[h.del] || [])]);
    return;
  }
  if (!app.steps.length) return;
  if (app.hist.length) app.hist.pop();
  app.S = CB.restore(app.snaps.pop()); app.steps.pop(); app.events.pop();
  app.look = lookOf(app.S); app.sel = app.steps.length ? app.steps.length - 1 : null;
  renderAll(); showObs(app.sel, app.sel == null ? [{ sev: 'info', text: 'Returned to the starting state.' }] : null);
}

/* ---------- hint ---------- */
function ctxNow() { return { tissue: app.tissue, goal: app.opts.goal, opts: app.opts, strict: app.exam }; }
function showHint(keep) {
  const hb = $('#hintbar');
  if (!keep && !hb.hidden) { hb.hidden = true; return; }
  const h = CB.hint(app.steps, ctxNow());
  const n = h.next;
  let nextTxt = 'The chain looks complete; you can evaluate it.';
  if (n) {
    const [rid, cc] = n.acc[0].split('@');
    const tt = CB.stageTTt(n, app.tissue);
    const sc = tt || n.noScale ? 1 : Math.max(app.tissue.ts, n.minScale || 0);
    const how = stageHow(n, app.tissue);
    nextTxt = `Next step: <b>${esc(n.name)}</b> (${esc(CB.stepLabel({ rid, conc: cc != null ? +cc : null }))}, ≥ ${CB.fmtH((tt ? tt[0] : n.min) * sc)}, ${n.temps.map(t => CB.TEMPS[t].label).join(' / ')}${how ? ', ' + how : ''})`;
  }
  const rec = h.flow.rec.map(id => CB.PROTO[id].name);
  const alt = h.flow.alt.map(id => CB.PROTO[id].name);
  if (h.flow.none && !app.steps.length) { hb.innerHTML = 'No method in this program is suitable for this goal in this tissue. Choose another imaging goal or tissue.'; hb.hidden = false; return; }
  const lead = app.steps.length ? `Closest route: <b>${esc(h.proto.name)}</b> <span class="badge b-${h.suit}">${CB.SUIT_LABEL[h.suit]}</span>. `
    : rec.length || alt.length ? `${rec.length ? `By the selection flowchart (adapted from Molbay et al., 2021): <b>${esc(rec.join(', '))}</b>. ` : 'The methods of the selection flowchart (Molbay et al., 2021) do not suit this tissue. '}${alt.length ? `Rated ideal or suitable for this tissue: <b>${esc(alt.join(', '))}</b>. ` : ''}Suggested start: <b>${esc(h.proto.name)}</b>. ` : `Ideal methods for this tissue: <b>${esc(h.ideal.join(', ') || 'none')}</b>. `;
  hb.innerHTML = lead + nextTxt;
  hb.hidden = false;
}

/* ---------- library ---------- */
// how a stage has to be delivered on this tissue (shown in the library table and the hint bar)
function stageHow(s, t) {
  return [t.vasc && s.perfWB && 'through the vasculature', s.perfDye && t.perf && 'injected i.v. before perfusion', s.needSonic && 'sonicated', s.presto && 'PRESTO'].filter(Boolean).join(', ');
}
const normQ = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('en');
function filterLib(d) {
  const q = normQ(app.libQuery).trim(); const words = q.split(/\s+/).filter(Boolean);
  let shown = 0;
  d.querySelectorAll('.lib-list button[data-p]').forEach(b => { const hit = words.every(w => b.dataset.q.includes(w)); b.hidden = !hit; if (hit) shown++; });
  d.querySelectorAll('.lib-list .lib-fam').forEach(h => { let n = h.nextElementSibling, any = false; while (n && !n.classList.contains('lib-fam')) { if (n.matches('button') && !n.hidden) any = true; n = n.nextElementSibling; } h.hidden = !any; });
  const c = d.querySelector('#libq-n'); if (c) c.textContent = q ? (shown ? `${shown} method${shown > 1 ? 's' : ''}` : 'No method matches') : `${d.querySelectorAll('.lib-list button[data-p]').length} methods`;
}
function compatBadge(c) { return `<span class="badge b-${c[0]}">${CB.SUIT_LABEL[c[0]]}</span>${c[1] ? ' ' + esc(c[1]) : ''}`; }
function flowHTML(ctx) {
  const f = CB.flowchart(ctx);
  return `<div class="flow">${f.path.map((x, i) => `<div class="flow-step"><span class="flow-n">${i + 1}</span><div><div class="flow-q">${esc(x.q)}</div><div class="flow-a">${esc(x.a)}</div></div></div>`).join('')}</div>
    <div><p class="eyebrow" style="margin:6px 0">Recommended methods · ${esc(ctx.tissue.name)}</p>
    <div class="suitgrid">${f.rec.length || f.alt.length ? f.rec.concat(f.alt).map(id => { const P = CB.PROTO[id]; const s = CB.suitFor(P, ctx.tissue)[0]; return `<button class="chipbtn" data-p="${id}"><span>${esc(P.name)}</span><span class="badge b-${s}">${CB.SUIT_LABEL[s]}</span></button>`; }).join('') : f.none ? '<p class="note" style="margin:0">No method in this program is suitable for this goal in this tissue. Choose another imaging goal or tissue.</p>' : '<p class="note" style="margin:0">Small dyes (lectin, dextran, PI) are used together with one of the methods below; for clearing only, choose a method suited to the tissue.</p>'}</div>${f.alt.length ? '<p class="note" style="margin:6px 0 0">No method of this flowchart branch is rated better than limited for this tissue, so the methods rated ideal or suitable for it in this program are listed too.</p>' : ''}</div>
    <p class="note" style="margin:0">Adapted from the decision tree of Molbay et al. (2021, <i>A guidebook for DISCO tissue clearing</i>, Figure 5). Added to its branches: the MACS® Clearing Kit and MACS Deep Clearing Kit (Miltenyi Biotec application protocols), the methanol-free iDISCO pretreatment (iDISCO+ bench protocol, Dec 2016), wildDISCO (Mai et al., 2024) and an RNA branch (TRISCO, Li et al., 2026). The goal and fluorescent protein options are set when you go to the bench.</p>`;
}
function openLibrary(pid, tab) {
  const d = $('#dlg-lib'); const t = app.tissue; const ctx = ctxNow();
  app.libTab = tab || app.libTab || 'methods';
  const fl = CB.flowchart(ctx); const firstRec = fl.alt[0] || fl.rec[0];
  pid = pid || app.libPid || firstRec || (CB.SIM.find(p => CB.suitFor(p, t)[0] === 'ideal') || CB.SIM[0]).id;
  app.libPid = pid;
  const P = CB.PROTO[pid]; const su = CB.suitFor(P, t);
  const rows = (P.stages || []).map(s => {
    const st = CB.stageStatus(s, ctx);
    if (st === 'na') return '';
    const tt = CB.stageTTt(s, t);
    const sc = tt || s.noScale ? 1 : Math.max(t.ts, s.minScale || 0);
    const mn = tt ? tt[0] : s.min, mx = tt ? tt[1] : s.max;
    const how = stageHow(s, t);
    const [rid, cc] = s.acc[0].split('@');
    const alt = s.acc.length > 1 ? ' / ' + s.acc.slice(1).map(a => CB.stepLabel({ rid: a.split('@')[0], conc: a.includes('@') ? +a.split('@')[1] : null })).join(' / ') : '';
    const tm = s.times ? Object.entries(s.times).map(([k, v]) => `${CB.R[k].name}: ≥ ${CB.fmtH(v[0] * sc)}`).join('; ') + `; passive ≥ ${CB.fmtH(mn * sc)}` : `≥ ${CB.fmtH(mn * sc)}${mx ? ' (typical ≤ ' + CB.fmtH(mx * sc) + ')' : ''}`;
    return `<tr class="${st === 'opt' ? 'opt-row' : ''}"><td>${esc(s.name)}${st === 'opt' ? ' <span class="note">(optional)</span>' : ''}${how ? ` <span class="note">(${esc(how)})</span>` : ''}</td>
      <td>${esc(CB.stepLabel({ rid, conc: cc != null ? +cc : null }))}${esc(alt)}${s.reps ? ` × ${s.reps}` : ''}</td><td class="mono">${tm}</td><td>${s.temps.map(x => CB.TEMPS[x].label).join(' / ')}</td></tr>`;
  }).join('');
  const fam = CB.FAMILIES.find(f => f.id === P.family);
  const sols = []; const seenR = new Set();
  (P.stages || []).forEach(sg => { if (CB.stageStatus(sg, ctx) === 'na') return; [...sg.acc, ...(sg.dil || [])].forEach(a => { const [rid, c] = a.split('@'); const key = CB.RECIPES.some(x => x.rid === rid && x.conc != null) ? a : rid; if (seenR.has(key)) return; seenR.add(key); const st = CB.recipeStock(rid, c != null ? CB.recipeIdx(rid, c) : CB.recipeFor(rid, P.id)); if (st && st.rows.length) sols.push(Object.assign(st, { rid })); }); });
  const nav = CB.FAMILIES.map(f => {
    const list = CB.PROTOCOLS.filter(p => p.family === f.id);
    if (!list.length) return '';
    return `<p class="lib-fam">${esc(f.name)}</p>` + list.map(p => { const s = CB.suitFor(p, t)[0]; return `<button data-p="${p.id}" aria-current="${p.id === pid}" data-q="${esc(normQ([p.name, p.reagents, p.ref, f.name, p.rimName, p.catNote].join(' ')))}"><span>${esc(p.name)}</span><small>${p.stages ? `<span class="badge b-${s}">${CB.SUIT_LABEL[s]}</span>` : '<span class="badge b-bilgi">Info card</span>'}</small></button>`; }).join('');
  }).join('');
  const detail = `
        <div class="row" style="gap:6px"><span class="badge b-fam">${esc(fam ? fam.name : '')}</span>${P.approx ? '<span class="badge b-sinirli">Approximate times</span>' : ''}${P.kit ? '<span class="badge b-uygun">Commercial kit</span>' : ''}</div>
        <div class="deck">
          <div><span class="k">Main reagents</span><span>${esc(P.reagents || 'not given')}</span></div>
          <div><span class="k">Advantages</span><span>${esc(P.pros || 'not given')}</span></div>
          <div><span class="k">Limitations</span><span>${esc(P.cons || 'not given')}</span></div>
          ${P.when ? `<div><span class="k">When?</span><span>${esc(P.when)}</span></div>` : ''}
          ${P.timeNote ? `<div><span class="k">Timeline</span><span>${esc(P.timeNote)}</span></div>` : ''}
          <div><span class="k">Source</span><span>${esc(P.ref || 'not given')}${P.rimName ? ` · RI medium: ${esc(P.rimName)}` : ''}</span></div>
          ${P.catNote ? `<div><span class="k">Category</span><span>${esc(P.catNote)}</span></div>` : ''}
          ${sols.length ? `<div><span class="k">Solutions to prepare</span><span><ul class="sols">${sols.map(x => `<li><b>${esc(x.name)}</b>: ${esc(CB.fmtStock(x))}</li>`).join('')}</ul></span></div>` : ''}
        </div>
        ${P.stages ? `
        <div class="row"><span class="badge b-${su[0]}">${esc(t.name)}: ${CB.SUIT_LABEL[su[0]]}</span>${su[1] ? `<span class="note">${esc(su[1])}</span>` : ''}</div>
        <div class="kv"><span>GFP ${compatBadge(CB.fpCompat(P, 'gfp'))}</span></div>
        <div class="kv"><span>tdTomato ${compatBadge(CB.fpCompat(P, 'tdt'))}</span></div>
        <div class="kv"><span>Antibody ${compatBadge(P.ab || ['uygun', ''])}</span></div>
        ${P.rna ? `<div class="kv"><span>RNA in situ (HCR) ${compatBadge(P.rna)}</span></div>` : ''}
        <div class="tbl-wrap"><table><thead><tr><th>Step</th><th>Reagent</th><th>Time (${esc(t.name.toLocaleLowerCase('en'))})</th><th>Temperature</th></tr></thead><tbody>${rows}</tbody></table></div>
        <div><p class="eyebrow" style="margin-bottom:6px">Suitability by tissue</p><div class="suitgrid">${CB.TISSUES.map(tt => { const s = (P.suit[tt.id] || ['uygun'])[0]; return `<div title="${esc((P.suit[tt.id] || [])[1] || '')}"><span>${esc(tt.name)}</span><span class="badge b-${s}">${CB.SUIT_LABEL[s]}</span></div>`; }).join('')}</div></div>`
        : `<div class="callout"><b>Not simulated.</b> ${esc(P.notSim || 'This method cannot be modeled on the tissues of the simulator.')}</div>
        ${P.published ? `<div class="tbl-wrap"><table><thead><tr><th>Published step</th><th>Time</th><th>Temperature</th></tr></thead><tbody>${P.published.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td class="mono">${esc(b || 'not given')}</td><td>${esc(c || 'not given')}</td></tr>`).join('')}</tbody></table></div>` : ''}`}`;
  d.innerHTML = `
    <div class="dlg-h"><div><p class="eyebrow">Protocol library · original papers, protocols and application notes</p><h2>${app.libTab === 'flow' ? 'Method selection by tissue' : esc(P.name)}</h2></div>
      <div class="row" style="gap:8px"><div class="seg" id="libtab"><button data-t="methods" aria-pressed="${app.libTab === 'methods'}">Methods</button><button data-t="flow" aria-pressed="${app.libTab === 'flow'}">Selection flowchart</button></div><button class="x" value="x" aria-label="Kapat">✕</button></div></div>
    ${app.libTab === 'flow' ? `<div class="lib-detail" style="max-height:70vh">${flowHTML(ctx)}</div>` : `
    <div class="lib">
      <nav class="lib-list"><div class="lib-search"><input class="search" id="libq" type="search" placeholder="Search name, reagent or source" aria-label="Search the protocol library" value="${esc(app.libQuery || '')}" autocomplete="off"><span class="note" id="libq-n"></span></div>${nav}</nav>
      <div class="lib-detail">${detail}</div>
    </div>`}
    <div class="dlg-f">${app.libTab === 'methods' && P.stages ? `<span class="note" style="margin-right:auto;align-self:center">The demo clears the current steps and applies this protocol to the ${esc(t.name.toLocaleLowerCase('en'))}.</span>` : ''}<button class="btn" value="x">Close</button>${app.libTab === 'methods' && sols.length ? '<button class="btn" value="stocks">Add its solutions to My stocks</button>' : ''}${app.libTab === 'methods' && P.stages ? '<button class="btn primary" value="demo">Apply as demo</button>' : ''}</div>`;
  d.querySelectorAll('.lib-list button[data-p]').forEach(b => b.onclick = () => openLibrary(b.dataset.p, 'methods'));
  const lq = d.querySelector('#libq');
  if (lq) {
    lq.oninput = () => { app.libQuery = lq.value; filterLib(d); };
    lq.onkeydown = e => { if (e.key === 'Escape' && lq.value) { e.preventDefault(); e.stopPropagation(); lq.value = ''; app.libQuery = ''; filterLib(d); }
      if (e.key === 'Enter') { const first = d.querySelector('.lib-list button[data-p]:not([hidden])'); if (first) first.click(); } };
    filterLib(d);
  }
  d.querySelectorAll('.chipbtn').forEach(b => b.onclick = () => openLibrary(b.dataset.p, 'methods'));
  d.querySelectorAll('#libtab button').forEach(b => b.onclick = () => openLibrary(app.libPid, b.dataset.t));
  d.querySelectorAll('.dlg-h button[value], .dlg-f button[value]').forEach(b => b.onclick = async () => {
    if (b.value === 'stocks') {
      let n = 0;
      sols.forEach(x => { if (app.stocks.some(y => y.name === x.name)) return; app.stocks.push({ id: 'st' + Date.now().toString(36) + (n++), name: x.name, base: x.base, rows: x.rows }); });
      saveStocks(); renderShelf(); toast(n ? `${n} solution${n > 1 ? 's' : ''} added to My stocks` : 'These solutions are already in My stocks');
      return;
    }
    if (b.value === 'demo') {
      d.close();
      resetSteps();
      const steps = CB.referenceSteps(pid, ctx);
      await runSteps(steps, { instant: true });
      renderAll(); showObs(app.sel);
      toast(`${P.name} demo protocol applied: ${steps.length} steps`);
    } else d.close();
  });
  if (!d.open) d.showModal();
  const cur = d.querySelector('.lib-list button[aria-current="true"]'); if (cur) cur.scrollIntoView({ block: 'nearest' });
}
function resetSteps() {
  app.S = CB.newState(app.tissue, app.opts); app.steps = []; app.snaps = []; app.events = []; app.hist = []; app.sel = null; app.look = lookOf(app.S);
  renderAll();
}

/* ---------- protocol text ---------- */
function protocolText() {
  const t = app.tissue;
  const lines = [`Tissue clearing protocol: ${tisLabel(t)} (${t.sub}); ${t.prefixed ? 'formalin-fixed' : app.opts.perfused ? 'perfused' : 'unperfused'}; goal: ${goalLabel(app.opts)}`];
  app.steps.forEach((s, i) => {
    let extra = '';
    if (s.entries) extra = ' [' + s.entries.map(e => e.rna ? `${CB.RNA[e.rna].name} probes, ${e.init}` : e.init ? `${e.init} hairpins, ${CB.FLUOR[e.fluor].name}` : e.target ? `${CB.TARGET[e.target].name} (${CB.HOSTS[e.host]}${e.meoh === 'ok' ? ', methanol test passed' : e.meoh === 'sens' ? ', methanol-sensitive' : ''})` : e.fluor ? `anti-${CB.HOSTS[e.anti]} ${CB.FLUOR[e.fluor].name}` : e.fp ? (e.nb && CB.NB[e.nb] ? CB.NB[e.nb].name : `anti-${e.fp === 'gfp' ? 'GFP' : 'RFP'} nanobody`) : CB.FLUOR[e.dye].name).join('; ') + ']';
    const fl = [s.perf && 'through the vasculature', s.sonic && 'sonicated', s.presto && 'PRESTO', s.hood && 'fume hood', s.taped && 'gas vented', s.light && 'under light', s.filtered && '0.2 µm filter', s.dark && 'dark'].filter(Boolean);
    const dil = s.diluent && CB.R[s.diluent] ? ` in ${CB.R[s.diluent].name}` : '';
    const stk = s.stock && s.stock !== CB.stepLabel(s) ? ` {stock: ${s.stock}}` : '';
    lines.push(`${i + 1}. ${CB.stepLabel(s)}${extra}${dil}${stk}, ${stepTimeText(s)}, ${CB.TEMPS[s.temp].label}${s.agit ? ', agitated' : ''}${fl.length ? ' (' + fl.join(', ') + ')' : ''}`);
  });
  const used = [...new Set(app.steps.map(s => s.stock).filter(Boolean))].map(n => app.stocks.find(x => x.name === n)).filter(Boolean);
  if (used.length) { lines.push('', 'Stock solutions:'); used.forEach(x => lines.push(`- ${x.name}: ${CB.fmtStock(x)}`)); }
  lines.push(`Total time: ${CB.fmtTotal(app.S.totalH)}`);
  return lines.join('\n');
}
async function copyProtocol() {
  const txt = protocolText();
  try { await navigator.clipboard.writeText(txt); toast('Protocol copied to the clipboard'); }
  catch (e) {
    const d = $('#dlg-confirm');
    d.innerHTML = `<div class="dlg-h"><h2>Protocol text</h2><button class="x" value="x" aria-label="Kapat">✕</button></div><div class="dlg-b"><textarea class="inp mono" id="ptxt" rows="14" style="width:100%;font-size:12px">${esc(txt)}</textarea><p class="note" style="margin:0">Text selected; press Ctrl/⌘ + C to copy.</p></div><div class="dlg-f"><button class="btn primary" value="x">Close</button></div>`;
    d.querySelectorAll('button[value]').forEach(b => b.onclick = () => d.close());
    d.showModal(); const ta = d.querySelector('#ptxt'); ta.focus(); ta.select();
  }
}

/* ---------- evaluation ---------- */
const VERDICT = { basarili: 'Successful', kismi: 'Partial success', basarisiz: 'Failed' };
function evaluateNow() {
  if (app.busy) return;
  const ctx = ctxNow();
  const res = CB.evaluate(app.S, app.steps, ctx);
  const d = $('#dlg-result'); const m = res.m;
  const ruleFail = (res.fatal.length || res.safety.length) && res.T >= 0.5;
  const sz = Math.round((m.size - 1) * 100);
  const chs = res.panel.channels;
  const depth = imagingDepth(app.S, res);
  const line = res.verdict === 'basarili' ? 'The protocol matches a validated chain; the tissue is ready for imaging.' : res.verdict === 'kismi' ? 'The tissue can be imaged, but parts of the protocol need correcting.' : 'This attempt failed. Fix the reasons below and try again.';
  d.innerHTML = `
    <div class="dlg-h"><div><p class="eyebrow">Evaluation · ${esc(app.tissue.name)} · ${esc(goalLabel(app.opts))}</p><h2>Result and light-sheet image</h2></div><button class="x" value="x" aria-label="Kapat">✕</button></div>
    <div class="dlg-b">
      <div class="verdict ${res.verdict}">
        <svg class="vicon" width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="15" fill="none" stroke="currentColor" stroke-width="2.5" style="color:var(--${res.verdict === 'basarili' ? 'good' : res.verdict === 'kismi' ? 'warn' : 'bad'})"/>${res.verdict === 'basarili' ? '<path d="M10 17.5l5 5 9-10" fill="none" stroke="var(--good)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>' : res.verdict === 'kismi' ? '<path d="M17 9v10M17 24v.5" stroke="var(--warn)" stroke-width="2.8" stroke-linecap="round"/>' : '<path d="M11.5 11.5l11 11M22.5 11.5l-11 11" stroke="var(--bad)" stroke-width="2.8" stroke-linecap="round"/>'}</svg>
        <div><div class="vt">${VERDICT[res.verdict]}</div><div class="note" style="color:var(--ink)">${esc(line)}</div></div>
        <div class="sc">${res.score}<small>/100</small></div>
      </div>
      <div class="tiles">
        <div class="tile"><div class="k">Identified method</div><div class="v">${esc(res.proto.name)}</div><div class="s"><span class="badge b-${res.suit[0]}">${CB.SUIT_LABEL[res.suit[0]]}</span></div></div>
        <div class="tile"><div class="k">Transparency</div><div class="v">${pct(res.T)}%</div><div class="s">edge ${pct(m.Te)}% · core ${pct(m.Tc)}%</div></div>
        <div class="tile"><div class="k">Signal</div><div class="v">${app.opts.goal === 'none' ? 'n/a' : pct(res.signal) + '%'}</div><div class="s">${esc(goalLabel(app.opts))}</div></div>
        <div class="tile"><div class="k">Integrity</div><div class="v">${pct(m.integ)}%</div><div class="s">Size ${sz > 0 ? '+' : ''}${sz}%</div></div>
        <div class="tile"><div class="k">Imaging depth</div><div class="v">${depth}</div><div class="s">signal > 20%</div></div>
        <div class="tile"><div class="k">Total time</div><div class="v">${esc(CB.fmtTotal(res.totalH))}</div><div class="s">${app.steps.length} steps</div></div>
      </div>
      ${res.flow && res.flow.path.length ? `<details class="flowbox"><summary>Method selection flowchart (adapted from Molbay et al., 2021)${res.flow.rec.length ? ': ' + esc(res.flow.rec.map(id => CB.PROTO[id].name).join(', ')) : ''}</summary>${flowHTML(ctxNow())}</details>` : ''}
      <div class="scope"><canvas id="scope" width="960" height="380" aria-label="Simulated light-sheet image"></canvas>
        ${ruleFail ? '<div class="void"><span>Protocol violation: result counted as invalid</span></div>' : ''}
        <div class="scope-legend" id="scope-legend"></div></div>
      ${ruleFail ? '' : `<p class="note" style="margin:0">${esc(imagingNote())}</p>`}
      <div class="lists">
        ${res.safety.length ? `<div class="lst bad"><h4>Laboratory safety violations</h4><ul>${res.safety.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
        ${res.fatal.length ? `<div class="lst bad"><h4>Reasons for failure</h4><ul>${res.fatal.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
        ${res.warn.length ? `<div class="lst warn"><h4>Warnings</h4><ul>${res.warn.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
        ${res.good.length ? `<div class="lst good"><h4>Done correctly</h4><ul>${res.good.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
        ${res.info && res.info.length ? `<div class="lst info"><h4>Selection flowchart and notes</h4><ul>${res.info.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
      </div>
      ${chs.length ? `<div class="tbl-wrap"><table><thead><tr><th>Target</th><th>Fluorophore</th><th>Channel</th><th>Penetration (edge / core)</th><th>Status</th></tr></thead><tbody>
        ${chs.map(c => `<tr><td>${esc(c.label)}</td><td>${esc(c.fname)}</td><td class="mono"><i style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${CB.CH_COLOR[c.ch]};margin-right:5px"></i>${CB.CH_NAME[c.ch]}</td>
          <td class="mono">${pct(c.pen.e)}% / ${pct(c.pen.c)}%</td><td>${c.clash ? '<span class="badge b-uygunsuz">Channel clash</span>' : c.mixed ? '<span class="badge b-uygunsuz">Indistinguishable</span>' : !c.inTissue ? '<span class="badge b-sinirli">Not in tissue</span>' : c.health < 0.5 ? '<span class="badge b-sinirli">Quenched</span>' : '<span class="badge b-ideal">Separable</span>'}</td></tr>`).join('')}
      </tbody></table></div>` : ''}
      ${['idisco', 'idiscoplus', 'idiscoMF', '3disco'].includes(res.proto.id) && res.fatal.some(f => f.includes('ECi')) ? '<p class="note" style="margin:0">Note: ECi and DBE have similar refractive indices; the simulation grades adherence to the validated protocol chain and counts an off-chain medium as an error.</p>' : ''}
    </div>
    <div class="dlg-f"><button class="btn" value="copy">Copy protocol</button><button class="btn" value="new">New attempt (same tissue)</button><button class="btn primary" value="x">Back to protocol</button></div>`;
  d.querySelectorAll('.dlg-h button[value], .dlg-f button[value]').forEach(b => b.onclick = () => {
    if (b.value === 'copy') { copyProtocol(); return; }
    d.close();
    if (b.value === 'new') { resetSteps(); showObs(null, [{ sev: 'info', text: 'New attempt started.' }]); }
  });
  d.querySelectorAll('.chipbtn').forEach(b => b.onclick = () => { d.close(); openLibrary(b.dataset.p, 'methods'); });
  d.showModal();
  drawScope($('#scope'), app.S, res, app.opts.goal);
}
function imagingDepth(S, res) {
  const o = CB.metrics(S).o; const Lmm = S.tissue.L * S.size;
  const prof = depthProfile(o);
  let y = 0;
  for (let i = 0; i <= 100; i++) { const yy = i / 50; if (prof.att(yy) > 0.2) y = yy; else break; }
  const mm = Math.min(y, 2) * Lmm;
  if (y >= 2) return `Full thickness (${num(2 * Lmm, 1)} mm)`;
  return `${num(mm, 1)} mm`;
}
function depthProfile(o) {
  const N = 100; const tau = new Float64Array(N + 1), sct = new Float64Array(N + 1);
  const ss = z => { const t = clamp((z - 0.1) / 0.8); return t * t * (3 - 2 * t); };
  for (let i = 1; i <= N; i++) {
    const y = (i - 0.5) / N * 2; const z = Math.min(y, 2 - y);
    const mu = lerp(o.e.mu, o.c.mu, ss(z)); const sc = lerp(o.e.scat, o.c.scat, ss(z));
    tau[i] = tau[i - 1] + mu * o.Lp * (2 / N) * 0.5; sct[i] = sct[i - 1] + sc * o.Lp * (2 / N) * 0.5;
  }
  const at = (arr, y) => arr[Math.round(clamp(y / 2) * N)];
  return { att: y => Math.exp(-at(tau, y)), blur: y => 1 - Math.exp(-at(sct, y)), ss };
}

/* ---------- light-sheet drawing ---------- */
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function hash(str) { let h = 2166136261; for (const ch of str) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const DENS = { nuclei: 34, dense: 46, sparse: 3, cells: 4.5, astro: 4, micro: 3.4, fibers: 0.5, tracts: 0.18, vessels: 0.3, arteries: 0.14, puncta: 40, neurons: 1.6, auto: 30, purkinje: 0.28 };
function genEls(pattern, R, w, h) {
  const n = Math.max(1, Math.round((DENS[pattern] || 5) * w * h / 10000));
  const els = [];
  for (let i = 0; i < n; i++) {
    const x = R() * w, y = R() * h;
    if (['nuclei', 'dense', 'sparse', 'cells', 'puncta', 'auto'].includes(pattern)) {
      const r = { nuclei: 1.7, dense: 1.5, sparse: 2.2, cells: 3.4, puncta: 0.8, auto: 1.3 }[pattern] * (0.75 + R() * 0.5);
      els.push({ k: 'dot', x, y, r, a: pattern === 'auto' ? 0.25 + R() * 0.3 : 0.65 + R() * 0.35 });
    } else if (pattern === 'astro' || pattern === 'micro') {
      const arms = []; const na = pattern === 'astro' ? 5 + Math.floor(R() * 3) : 4;
      for (let k = 0; k < na; k++) { const a = R() * Math.PI * 2, L = (pattern === 'astro' ? 6 : 5) + R() * 5; arms.push([Math.cos(a) * L, Math.sin(a) * L, a]); }
      els.push({ k: 'star', x, y, arms, r: pattern === 'astro' ? 1.6 : 1.3, a: 0.8, branch: pattern === 'micro' });
    } else if (pattern === 'fibers' || pattern === 'vessels' || pattern === 'arteries' || pattern === 'neurons') {
      const segs = []; let px = x, py = y, ang = R() * Math.PI * 2;
      const nS = pattern === 'neurons' ? 4 : pattern === 'arteries' ? 14 : 12;
      const L = pattern === 'neurons' ? 5 : pattern === 'vessels' ? 9 : 12;
      for (let k = 0; k < nS; k++) { ang += (R() - 0.5) * 0.9; const nx = px + Math.cos(ang) * L, ny = py + Math.sin(ang) * L; segs.push([px, py, nx, ny]); if (pattern === 'vessels' && R() < 0.35) { const ba = ang + (R() < 0.5 ? 1 : -1) * (0.6 + R() * 0.6); segs.push([nx, ny, nx + Math.cos(ba) * L * 0.9, ny + Math.sin(ba) * L * 0.9]); } px = nx; py = ny; }
      els.push({ k: 'path', segs, lw: pattern === 'arteries' ? 2.4 : pattern === 'vessels' ? 1.4 : 0.9, soma: pattern === 'neurons' ? 3 : 0, x, y, a: 0.85 });
    } else if (pattern === 'purkinje') {
      const ang = (R() - 0.5) * 0.5; const len = 90 + R() * 90; const nC = Math.round(len / 9);
      for (let k = 0; k < nC; k++) {
        const u = k / nC - 0.5; const cx = x + Math.cos(ang) * u * len, cy = y + Math.sin(ang) * u * len + Math.sin(u * 5) * 3;
        els.push({ k: 'dot', x: cx, y: cy, r: 2.6 + R() * 0.8, a: 0.9 });
        const segs = []; const up = -Math.PI / 2 + ang;
        for (let b = 0; b < 3; b++) { const a2 = up + (b - 1) * 0.45 + (R() - 0.5) * 0.2, L2 = 6 + R() * 5; const mx = cx + Math.cos(a2) * L2, my = cy + Math.sin(a2) * L2; segs.push([cx, cy, mx, my]); segs.push([mx, my, mx + Math.cos(a2 - 0.4) * 4, my + Math.sin(a2 - 0.4) * 4]); segs.push([mx, my, mx + Math.cos(a2 + 0.4) * 4, my + Math.sin(a2 + 0.4) * 4]); }
        els.push({ k: 'path', segs, lw: 0.8, x: cx, y: cy, a: 0.7 });
      }
    } else if (pattern === 'tracts') {
      const segs = []; const ang = (R() - 0.5) * 0.8; const len = 60 + R() * 80;
      for (let k = 0; k < 7; k++) { const off = (k - 3) * 2.2; const sx = x - Math.cos(ang) * len / 2 - Math.sin(ang) * off, sy = y - Math.sin(ang) * len / 2 + Math.cos(ang) * off; segs.push([sx, sy, sx + Math.cos(ang) * len, sy + Math.sin(ang) * len]); }
      els.push({ k: 'path', segs, lw: 0.9, x, y, a: 0.7 });
    }
  }
  return els;
}
function drawEls(g, els, color, ox, oy, intensityAt, blurAt) {
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const e of els) {
    const I = intensityAt(e.y); if (I < 0.015) continue;
    const b = blurAt(e.y); const a = clamp(I * e.a);
    if (e.k === 'dot') {
      const r = e.r * (1 + b * 2.2);
      g.globalAlpha = a * (1 - 0.65 * b); g.fillStyle = color; g.beginPath(); g.arc(ox + e.x, oy + e.y, r, 0, Math.PI * 2); g.fill();
      if (b > 0.05) { g.globalAlpha = a * b * 0.35; g.beginPath(); g.arc(ox + e.x, oy + e.y, r * 3, 0, Math.PI * 2); g.fill(); }
    } else if (e.k === 'star') {
      g.globalAlpha = a * (1 - 0.6 * b); g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 0.8 + b * 2;
      g.beginPath(); g.arc(ox + e.x, oy + e.y, e.r * (1 + b), 0, Math.PI * 2); g.fill();
      g.beginPath(); for (const [dx, dy, an] of e.arms) { g.moveTo(ox + e.x, oy + e.y); g.lineTo(ox + e.x + dx, oy + e.y + dy); if (e.branch) { g.moveTo(ox + e.x + dx * 0.6, oy + e.y + dy * 0.6); g.lineTo(ox + e.x + dx * 0.6 + Math.cos(an + 0.8) * 3, oy + e.y + dy * 0.6 + Math.sin(an + 0.8) * 3); } } g.stroke();
    } else {
      g.strokeStyle = color; g.lineCap = 'round';
      for (const [x1, y1, x2, y2] of e.segs) {
        const Ii = clamp(intensityAt((y1 + y2) / 2) * e.a); if (Ii < 0.015) continue; const bb = blurAt((y1 + y2) / 2);
        g.globalAlpha = Ii * (1 - 0.6 * bb); g.lineWidth = e.lw * (1 + bb * 2.5);
        g.beginPath(); g.moveTo(ox + x1, oy + y1); g.lineTo(ox + x2, oy + y2); g.stroke();
      }
      if (e.soma) { g.globalAlpha = a; g.fillStyle = color; g.beginPath(); g.arc(ox + e.x, oy + e.y, e.soma * (1 + b), 0, Math.PI * 2); g.fill(); }
    }
  }
  g.restore();
}
function drawScope(cv, S, res, goal) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = 960, H = 380; cv.width = W * dpr; cv.height = H * dpr;
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#05080b'; g.fillRect(0, 0, W, H);
  const m = CB.metrics(S); const o = m.o; const prof = depthProfile(o);
  const P = { xz: { x: 8, y: 26, w: 590, h: 344 }, s: { x: 616, y: 26, w: 336, h: 160 }, c: { x: 616, y: 210, w: 336, h: 160 } };
  g.font = '600 12px IBM Plex Sans, system-ui, sans-serif'; g.fillStyle = '#c7d3da';
  g.fillText('XZ section · surface to opposite surface', P.xz.x, 17); g.fillText('XY · near surface', P.s.x, 17); g.fillText('XY · tissue core', P.c.x, P.c.y - 9);
  for (const k of ['xz', 's', 'c']) { const p = P[k]; g.fillStyle = '#000'; g.fillRect(p.x, p.y, p.w, p.h); }
  // channels
  let chans;
  if (goal === 'none' || !res.panel.channels.length) chans = [{ label: 'Autofluorescence', ch: '488', pattern: 'auto', pen: { e: 1, c: 1 }, health: 1, inTissue: true, auto: true }];
  else chans = res.panel.channels.slice();
  const antigen = S.antigen; const blockBg = S.block > 0.5 ? 0.05 : 0.18;
  const unb = 0.4 * S.zones.e.unb + 0.6 * S.zones.c.unb;
  const leg = [];
  chans.forEach((c, ci) => {
    const color = CB.CH_COLOR[c.ch];
    const amp = (c.inTissue ? 1 : 0) * clamp(c.health) * (c.fp || c.dye || c.auto ? 1 : c.rna ? S.rna : antigen) * (c.ch === '488' && !c.fp && !c.auto ? 0.75 : 1) * (c.auto ? 0.5 : 1) * (c.meohLoss ? 0.12 : 1);
    const penAt = y => { const z = Math.min(y, 2 - y); return lerp(c.pen.e, c.pen.c, prof.ss(z)); };
    const seed = hash((c.target || c.label) + c.pattern);
    // XZ
    const xzH = P.xz.h; const toY = py => py / xzH * 2;
    const elsXZ = genEls(c.pattern, rng(seed), P.xz.w, xzH);
    drawEls(g, elsXZ, color, P.xz.x, P.xz.y, py => amp * penAt(toY(py)) * prof.att(toY(py)), py => prof.blur(toY(py)));
    // XY slices
    for (const [k, yy] of [['s', 0.12], ['c', 1.0]]) {
      const p = P[k]; const els = genEls(c.pattern, rng(seed ^ (k === 's' ? 0x9e37 : 0x51ab)), p.w, p.h);
      const I = amp * penAt(yy) * prof.att(yy); const B = prof.blur(yy);
      drawEls(g, els, color, p.x, p.y, () => I, () => B);
    }
    // background
    if (!c.auto && !c.fp) {
      const bg = (blockBg + unb * 0.3) * amp;
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(bg * 0.12); g.fillStyle = color;
      for (const k of ['xz', 's', 'c']) { const p = P[k]; g.fillRect(p.x, p.y, p.w, p.h); } g.restore();
    }
    leg.push(`<span><i style="background:${color}"></i>${esc(c.label)} · ${esc(c.fname || CB.CH_NAME[c.ch])}${c.clash ? ' (clash)' : c.mixed ? ' (indistinguishable)' : !c.inTissue ? ' (not in tissue)' : c.meohLoss ? ' (epitope lost in methanol)' : ''}</span>`);
  });
  const sprinkle = (color, seed, per, rmin, rmax, label) => {
    const R = rng(seed); g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = color;
    for (const k of ['xz', 's', 'c']) { const p = P[k]; const n = Math.round(p.w * p.h / per); for (let i = 0; i < n; i++) { const py = R() * p.h; const yy = k === 'xz' ? py / p.h * 2 : k === 's' ? 0.12 : 1; g.globalAlpha = clamp((0.45 + R() * 0.55) * prof.att(yy)); g.beginPath(); g.arc(p.x + R() * p.w, p.y + py, rmin + R() * (rmax - rmin), 0, Math.PI * 2); g.fill(); } }
    g.restore(); leg.push(`<span><i style="background:${color}"></i>${label}</span>`);
  };
  if (S.flags.aggregates) { const sc = chans.find(c => !c.fp && !c.dye && !c.auto); if (sc) sprinkle(CB.CH_COLOR[sc.ch], 77, 2600, 1.8, 4, 'Bright dots: unfiltered secondary aggregates'); }
  if (S.tissue.lipofuscin) sprinkle('#e8d27a', 91, 1800, 1, 2.6, 'Lipofuscin autofluorescence (488–561 nm)');
  // scattering haze
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 40; i++) {
    const y0 = i / 40 * 2, b = prof.blur(y0), a = prof.att(y0);
    g.globalAlpha = clamp(b * a * 0.12); g.fillStyle = '#9fb3bf';
    g.fillRect(P.xz.x, P.xz.y + i / 40 * P.xz.h, P.xz.w, P.xz.h / 40 + 1);
  }
  g.restore();
  // scale bar and labels
  const Lmm = 2 * S.tissue.L * S.size; const pxPerMm = P.xz.h / Lmm;
  const opts = [0.1, 0.2, 0.5, 1, 2, 5]; let bar = opts[0]; for (const v of opts) if (v * pxPerMm <= P.xz.w * 0.3) bar = v;
  g.strokeStyle = '#e6edf1'; g.lineWidth = 3; g.beginPath(); g.moveTo(P.xz.x + P.xz.w - 16 - bar * pxPerMm, P.xz.y + P.xz.h - 14); g.lineTo(P.xz.x + P.xz.w - 16, P.xz.y + P.xz.h - 14); g.stroke();
  g.fillStyle = '#e6edf1'; g.font = '11px IBM Plex Mono, monospace'; g.textAlign = 'right';
  g.fillText(`${String(bar)} mm`, P.xz.x + P.xz.w - 16, P.xz.y + P.xz.h - 20);
  g.textAlign = 'left'; g.fillStyle = 'rgba(230,237,241,.65)';
  g.setLineDash([4, 5]); g.strokeStyle = 'rgba(230,237,241,.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(P.xz.x, P.xz.y + P.xz.h / 2); g.lineTo(P.xz.x + P.xz.w, P.xz.y + P.xz.h / 2); g.stroke(); g.setLineDash([]);
  g.fillText('surface', P.xz.x + 6, P.xz.y + 13); g.fillText('core', P.xz.x + 6, P.xz.y + P.xz.h / 2 - 5); g.fillText('opposite surface', P.xz.x + 6, P.xz.y + P.xz.h - 6);
  const lg = $('#scope-legend'); if (lg) lg.innerHTML = leg.join('') + `<span style="color:#8fa1ad">Thickness ${num(Lmm, 1)} mm · scale and signal are simulated</span>`;
}

/* ---------- events ---------- */
function bind() {
  $('#search').addEventListener('input', renderShelf);
  const vb = $('#vialbox');
  vb.addEventListener('dragover', e => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; vb.classList.add('drop'); });
  vb.addEventListener('dragleave', e => { if (!vb.contains(e.relatedTarget)) vb.classList.remove('drop'); });
  vb.addEventListener('drop', e => { e.preventDefault(); vb.classList.remove('drop'); const k = e.dataTransfer.getData('text/plain'); if (k.startsWith('step:')) return; if (/^[rsc]:/.test(k)) useItem(k); else if (CB.R[k]) openStep(k); });
  $('#btn-undo').onclick = undo;
  $('#btn-hint').onclick = () => showHint(false);
  $('#btn-lib').onclick = () => openLibrary();
  $('#btn-copy').onclick = copyProtocol;
  $('#btn-eval').onclick = evaluateNow;
  $('#btn-tissue').onclick = async () => {
    if (app.busy) return;
    if (app.steps.length && !(await confirmDlg('Change tissue', 'The current protocol is cleared and you return to tissue selection.', 'Back to tissue selection'))) return;
    $('#picker').hidden = false; $('#benchview').hidden = true; $('#session').hidden = true; $('#actions').hidden = true; $('#hintbar').hidden = true; document.body.classList.remove('in-session');
    app.tissue = null; window.scrollTo({ top: 0 });
  };
  $('#exam').onchange = e => {
    app.exam = e.target.checked;
    $('#btn-hint').hidden = app.exam; $('#btn-lib').hidden = app.exam; if (app.exam) $('#hintbar').hidden = true;
    renderShelf(); if (app.tissue) renderTimeline();
    toast(app.exam ? 'Exam mode: library, hints, recipe book and recipe recognition hidden; strict grading' : 'Exam mode off');
  };
  document.addEventListener('keydown', e => {
    const chipEl = e.target.closest && e.target.closest('#timeline .chip');
    if ((e.key === 'Delete' || e.key === 'Backspace') && chipEl) { e.preventDefault(); removeStep(+chipEl.dataset.i); return; }
    if (chipEl && e.altKey && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) { e.preventDefault(); const i = +chipEl.dataset.i; moveStep(i, i + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1)); return; }
    if (chipEl && (e.key === 'e' || e.key === 'E') && !e.ctrlKey && !e.metaKey) { e.preventDefault(); openEdit(+chipEl.dataset.i); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !document.querySelector('dialog[open]') && app.tissue) { e.preventDefault(); undo(); }
  });
}

/* ---------- terms of use ---------- */
function termsGate() {
  const d = $('#dlg-terms'); if (!d) return;
  let accepted = false;
  const others = [...document.body.children].filter(el => el !== d && el.tagName !== 'SCRIPT');
  const lock = on => others.forEach(el => { if (on) el.setAttribute('inert', ''); else el.removeAttribute('inert'); });
  const view = declined => {
    $('#terms-main').hidden = declined; $('#terms-declined').hidden = !declined;
    $(declined ? '#terms-back' : '#terms-h').focus();
  };
  d.addEventListener('cancel', e => e.preventDefault());
  d.addEventListener('close', () => { if (!accepted) setTimeout(() => { if (!d.open) d.showModal(); }, 0); });
  $('#terms-yes').onclick = () => {
    accepted = true; lock(false); document.documentElement.classList.remove('tcb-gate'); d.close();
  };
  $('#terms-no').onclick = () => view(true);
  $('#terms-back').onclick = () => view(false);
  lock(true); document.documentElement.classList.add('tcb-gate');
  d.showModal(); view(false);
}

renderPicker(); bind(); termsGate();
window.__app = app;
})();
