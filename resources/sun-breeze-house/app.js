/* Sun & Breeze House: app (UI, results, challenges, sharing) */
(function () {
'use strict';
const E = ENGINE, O = E.O, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const fmt = n => Math.round(n).toLocaleString('en-AU');
const money = n => (n < 0 ? '−$' : '$') + fmt(Math.abs(n));
const KEY = 'sun-breeze-house-v1';
const DIRS = ['North', 'North-East', 'East', 'South-East', 'South', 'South-West', 'West', 'North-West'];

let D = E.DEFAULT(), A = null, BASE = null, hist = [], tool = {kind: 'room', v: 'living'}, view = 'plan', tab = 'build';
let dayProf = 'summer', dayMode = 'free', dirty3d = true, doneBefore = null;

/* ---------- templates ---------- */
function layoutL(D, garage) {
  const rows = [['G', 'L', 'L', 'L', 'K', 'K'], ['G', 'L', 'L', 'L', 'K', 'K'], ['B', 'B', 'W', 'W', 'B', 'B']];
  const map = {G: garage ? 'garage' : 'bedroom', L: 'living', K: 'kitchen', B: 'bedroom', W: 'bathroom'};
  rows.forEach((row, i) => row.forEach((t, j) => D.cells[(3 + i) + ',' + (3 + j)] = map[t]));
  Object.assign(D.win, {'3,4,N': 'large', '3,5,N': 'door', '3,6,N': 'large', '3,7,N': 'large', '3,8,N': 'medium', '3,8,E': 'small',
    '5,3,S': 'medium', '5,4,S': 'medium', '5,5,S': 'small', '5,7,S': 'medium', '5,8,S': 'medium', '5,8,E': 'medium', '5,3,W': 'small'});
}
const TEMPLATES = {
  starter: {icon: '🌱', label: 'Nature-smart starter', desc: 'A good layout: living areas face north, there\'s cross-ventilation and some trees. The building materials are basic, so it\'s your job to improve them!',
    make(cl) { const D = E.DEFAULT(); D.climate = cl; layoutL(D, true); D.eaves = E.bestEave(E.CLIMATES[cl]);
      Object.assign(D.yard, {'4,1': 'tree_d', '1,9': 'tree_d', '2,4': 'garden', '2,6': 'garden', '2,8': 'garden', '6,3': 'paving', '7,3': 'paving', '8,3': 'paving', '9,3': 'paving', '8,9': 'line', '6,10': 'tank'});
      D.cells['6,3'] = undefined; delete D.cells['6,3']; delete D.cells['3,3']; delete D.cells['4,3']; D.cells['3,2'] = 'garage'; D.cells['4,2'] = 'garage';
      Object.assign(D.yard, {'5,2': 'paving', '6,2': 'paving', '7,2': 'paving', '8,2': 'paving', '9,2': 'paving'}); delete D.yard['6,3']; delete D.yard['7,3']; delete D.yard['8,3']; delete D.yard['9,3'];
      D.cells['3,3'] = 'living'; D.cells['4,3'] = 'living'; D.win['3,3,N'] = 'medium';
      return D; }},
  typical: {icon: '🏘️', label: 'Typical project home', desc: 'A common design that ignores the sun: big living-room windows face the hot western sun, the roof is dark, the glass is single, and there\'s paving everywhere. Can you fix it?',
    make(cl) { const D = E.DEFAULT(); D.climate = cl; layoutL(D, true); D.rot = 270; D.roofCol = 'dark'; D.eaves = .3;
      ['2,3', '2,4', '2,5', '2,6', '2,7', '2,8', '6,3', '6,4', '6,5', '6,6', '7,3', '8,3', '9,3'].forEach(k => D.yard[k] = 'paving'); return D; }},
  blank: {icon: '📐', label: 'Empty block', desc: 'Start from scratch on an empty block. Paint rooms, add windows, then plant your garden.',
    make(cl) { const D = E.DEFAULT(); D.climate = cl; return D; }}
};

/* ---------- state helpers ---------- */
function snapshot() { hist.push(JSON.stringify(D)); if (hist.length > 60) hist.shift(); }
function undo() { const cur = JSON.stringify(D); while (hist.length && hist[hist.length - 1] === cur) hist.pop(); if (!hist.length) return say('Nothing to undo.'); D = JSON.parse(hist.pop()); renderClim(); changed(true); }
function persist() { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} }
function say(t) { let el = $('#toast'); if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; document.body.appendChild(el); }
  el.innerHTML = t; el.style.opacity = 1; clearTimeout(say.t); say.t = setTimeout(() => el.style.opacity = 0, 4500); }
function sanitize(d) {
  const base = E.DEFAULT(), out = Object.assign(base, d || {});
  ['cells', 'yard', 'win'].forEach(k => { if (typeof out[k] !== 'object' || !out[k]) out[k] = {}; });
  for (const k in out.cells) if (!O.rooms[out.cells[k]]) delete out.cells[k];
  for (const k in out.yard) if (!O.yard[out.yard[k]]) delete out.yard[k];
  for (const k in out.win) if (!O.win[out.win[k]]) delete out.win[k];
  if (out.loc && !(isFinite(out.loc.lat) && isFinite(out.loc.lon) && E.STATIONS[out.loc.station])) out.loc = null;
  if (out.climate === 'custom' && !out.loc) out.climate = 'perth';
  if (out.climate !== 'custom' && !E.CLIMATES[out.climate]) out.climate = 'perth';
  const dflt = E.DEFAULT();
  [['wall', O.wall], ['floor', O.floor], ['glazing', O.glazing], ['frame', O.frame], ['cover', O.cover], ['seal', O.seal], ['heat', O.heat], ['cool', O.cool], ['hw', O.hw], ['lights', O.lights], ['appl', O.appl], ['dry', O.dry]]
    .forEach(([k, set]) => { if (!set[out[k]]) out[k] = dflt[k]; });
  ['wallCol', 'roofCol'].forEach(k => { if (!O.colour[out[k]]) out[k] = dflt[k]; });
  if (!O.wallIns[out.wallIns]) out.wallIns = dflt.wallIns; if (!O.roofIns[out.roofIns]) out.roofIns = dflt.roofIns;
  if (!O.battery.includes(out.battery)) out.battery = 0; if (!['N', 'E', 'S', 'W'].includes(out.pvDir)) out.pvDir = 'N';
  out.heatSet = Math.max(16, Math.min(24, +out.heatSet || 20)); out.coolSet = Math.max(22, Math.min(28, +out.coolSet || 25));
  if (!O.eaves.includes(out.eaves)) out.eaves = .3;
  out.rot = ((Math.round(+out.rot / 45) * 45) % 360 + 360) % 360 || 0;
  out.pv = Math.max(0, Math.min(30, Math.round(+out.pv) || 0));
  return out;
}
let timer = null;
function changed(skipPlan) {
  PLAN.render(); persist(); updRot();
  clearTimeout(timer); timer = setTimeout(recompute, 140);
  if (skipPlan === true) renderPanel();
}

/* ---------- header ---------- */
function renderClim() {
  $('#climSeg').innerHTML = Object.entries(E.CLIMATES).map(([k, c]) => `<button data-c="${k}" class="${D.climate === k ? 'on' : ''}">${c.icon} ${c.name}</button>`).join('') +
    (D.loc ? `<button data-c="custom" class="${D.climate === 'custom' ? 'on' : ''}" title="Your real block, near ${esc(E.STATIONS[D.loc.station].name)}">📍 My block</button>` : '') +
    `<button data-loc="1" title="Use a real location from Google Maps">${D.loc ? '✏️' : '📍 Real location…'}</button>`;
  $$('#climSeg button[data-c]').forEach(b => b.onclick = () => { if (D.climate === b.dataset.c) return; snapshot(); D.climate = b.dataset.c; renderClim(); renderPanel(); changed();
    const C = E.clim(D); say(C.custom ? `📍 <b>Your block</b>: ${Math.abs(C.lat).toFixed(2)}°S, climate data from ${esc(C.near)}.` : `${C.icon} <b>${C.name}</b>: ${esc(C.tag)}.`); });
  $('#climSeg button[data-loc]').onclick = () => locationModal();
}
function updRot() { $('#rotLabel').textContent = 'Up = ' + DIRS[Math.round(D.rot / 45) % 8]; }
$('#rotL').onclick = () => { snapshot(); D.rot = (D.rot + 315) % 360; changed(); renderPanel(); };
$('#rotR').onclick = () => { snapshot(); D.rot = (D.rot + 45) % 360; changed(); renderPanel(); };
$('#undoBtn').onclick = undo;
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !/input|textarea/i.test(e.target.tagName)) { e.preventDefault(); undo(); } });

/* ---------- plan tools ---------- */
const TOOLS = [
  ['Rooms', Object.entries(O.rooms).map(([k, r]) => ({kind: 'room', v: k, label: r.label, sw: r.col}))],
  ['Windows', Object.entries(O.win).map(([k, w]) => ({kind: 'win', v: k, label: w.label.replace(' window', ''), icon: k === 'door' ? '🚪' : '🪟'})).concat([{kind: 'win', v: 'none', label: 'Remove', icon: '✖️'}])],
  ['Outdoors', ['tree_d', 'tree_e', 'garden', 'pergola', 'patio', 'lawn', 'paving', 'pool', 'tank', 'line'].map(k => ({kind: 'yard', v: k, label: O.yard[k].label, icon: O.yard[k].icon || (k === 'lawn' ? '🟩' : '⬜')}))],
  ['', [{kind: 'erase', v: 'erase', label: 'Eraser', icon: '🧽'}]]
];
const HINTS = {
  room: 'Click or drag on the block to paint rooms. The garage is not heated or cooled, but it shields the walls next to it.',
  win: 'Click an OUTSIDE wall to add a window. Click it again to remove it. Big windows let in more sun but also lose more heat.',
  yard: {tree_d: '🌳 Deciduous trees lose their leaves in winter: shade in summer, sunshine in winter. Great to the north, west or east.',
    tree_e: '🌲 Evergreen trees keep their leaves all year: great as a windbreak to the west or south, but they block winter sun if planted to the north.',
    garden: '🌼 Garden beds cool the air around the house as plants release water (transpiration).',
    pergola: '🍇 A pergola with a grapevine next to a window shades it in summer; the vine loses its leaves in winter. Place it right against a wall.',
    patio: '⛱️ A covered patio blocks the sun from the wall next to it all year. Great on the west, but on the north it blocks your winter sun!',
    lawn: '🟩 Lawn stays cooler than paving in the sun.', paving: '⬜ Paving soaks up the sun and radiates heat back at your house.',
    pool: '🏊 Fun, but the pool pump uses about 1,400 kWh of electricity a year!', tank: '🛢️ A rainwater tank waters your garden for free.', line: '👕 A clothesline uses the sun and wind to dry clothes for free.'},
  erase: 'Drag over rooms or outdoor items to remove them.'
};
function renderTools() {
  $('#planTools').innerHTML = TOOLS.map(([g, list]) => `<div class="tgroup">${g ? `<b>${g}</b>` : '<b></b>'}${list.map(t => `<button class="tool${t.kind === tool.kind && t.v === tool.v ? ' on' : ''}" data-k="${t.kind}" data-v="${t.v}">${t.sw ? `<span class="sw" style="background:${t.sw}"></span>` : `<span>${t.icon}</span>`}${esc(t.label)}</button>`).join('')}</div>`).join('') +
    `<div class="hintbar" id="toolHint">💡 ${esc(tool.kind === 'yard' ? HINTS.yard[tool.v] : HINTS[tool.kind])}</div>`;
  $$('#planTools .tool').forEach(b => b.onclick = () => { tool = {kind: b.dataset.k, v: b.dataset.v}; renderTools(); });
}
function pickTool(kind, v) { tool = {kind, v}; setView('plan'); renderTools(); $('#planWrap').scrollIntoView({behavior: 'smooth', block: 'center'}); }

/* ---------- views ---------- */
function setView(v) {
  view = v; $$('#viewSeg button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  $('#planWrap').classList.toggle('hidden', v !== 'plan'); $('#planTools').classList.toggle('hidden', v !== 'plan');
  $('#v3dWrap').classList.toggle('hidden', v !== '3d'); $('#tools3d').classList.toggle('hidden', v !== '3d');
  if (v === '3d') { H3D.resize(); if (dirty3d && A) { H3D.build(D, A); dirty3d = false; } updSunInfo(); } else PLAN.render();
}
$$('#viewSeg button').forEach(b => b.onclick = () => setView(b.dataset.v));
const hourLab = h => { const hh = Math.floor(h), mm = Math.round((h - hh) * 60); return `${((hh + 11) % 12) + 1}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${hh < 12 ? 'am' : 'pm'}`; };
function updSunInfo() { $('#sunInfo').textContent = H3D.info(D); $('#hourLab').textContent = hourLab(+$('#hour').value); }
$$('#seasonSeg button').forEach(b => b.onclick = () => { $$('#seasonSeg button').forEach(x => x.classList.toggle('on', x === b)); H3D.setSun(b.dataset.s, null); updSunInfo(); });
$('#hour').oninput = () => { H3D.setSun(null, +$('#hour').value); updSunInfo(); };
let play = null;
$('#playSun').onclick = () => {
  if (play) { clearInterval(play); play = null; $('#playSun').textContent = '▶ Play the day'; return; }
  $('#playSun').textContent = '⏸ Pause'; let h = +$('#hour').value; if (h >= 19.9) h = 5;
  play = setInterval(() => { h += .25; if (h > 20) { clearInterval(play); play = null; $('#playSun').textContent = '▶ Play the day'; return; } $('#hour').value = h; H3D.setSun(null, h); updSunInfo(); }, 120);
};
$('#roofBtn').onclick = () => { const on = !H3D.state.cutaway; $('#roofBtn').classList.toggle('go', on); $('#roofBtn').textContent = on ? '🏠 Show roof' : '👁️ Look inside'; H3D.setMode({cutaway: on}); if (on) say('👁️ Roof hidden. It still casts its shadow, so you can see where sunlight lands on the floor inside!'); };
$('#thermBtn').onclick = () => { const on = !H3D.state.thermal; $('#thermBtn').classList.toggle('go', on); $('#thermLegend').classList.toggle('hidden', !on); H3D.setMode({thermal: on}); };
$('#resetCam').onclick = () => H3D.reset();

/* ---------- side panels ---------- */
const tag = t => ({cd: '<span class="ht cd">Conduction</span>', cv: '<span class="ht cv">Convection</span>', rd: '<span class="ht rd">Radiation</span>'})[t];
function choices(field, obj, unit, descKey) {
  return `<div class="choices">${Object.entries(obj).map(([k, o]) => `<button class="choice${D[field] === k ? ' on' : ''}" data-f="${field}" data-v="${k}"><span class="dot"></span><span><b>${esc(o.label)}</b>${o[descKey || 'desc'] ? `<small>${esc(o[descKey || 'desc'])}</small>` : ''}</span><span class="cost">${o.cost ? '+$' + fmt(o.cost) + (unit || '') : 'Basic'}</span></button>`).join('')}</div>`;
}
function chips(field, list, labelFn, numeric) { return `<div class="chips">${list.map((o, i) => { const v = numeric ? (o.v !== undefined && field !== 'wallIns' && field !== 'roofIns' ? o.v : (field === 'wallIns' || field === 'roofIns') ? i : o) : o; return `<button class="chip${D[field] === v ? ' on' : ''}" data-f="${field}" data-v="${v}"${numeric ? ' data-n="1"' : ''}>${labelFn(o, i)}</button>`; }).join('')}</div>`; }
function swatches(field, which) { return `<div class="chips">${Object.entries(O.colour).map(([k, c]) => `<button class="swatch${D[field] === k ? ' on' : ''}" title="${c.label}" style="background:${c[which]}" data-f="${field}" data-v="${k}"></button>`).join('')}<span style="align-self:center;font-weight:700;font-size:.85rem;color:var(--ink2)">${O.colour[D[field]].label}: absorbs ${Math.round(O.colour[D[field]].a * 100)}% of sunlight</span></div>`; }
function toggle(field, title, small) { return `<label class="toggle"><input type="checkbox" data-f="${field}" ${D[field] ? 'checked' : ''}><span><b>${title}</b><small>${small}</small></span></label>`; }
function grp(icon, title, tags, why, body) { return `<div class="grp"><h3>${icon} ${title} ${tags.map(tag).join(' ')}</h3>${why ? `<p class="why">${why}</p>` : ''}${body}</div>`; }

function eaveSVG() {
  const C = E.clim(D), s = E.sunVec(C.lat, 355, 12), w = E.sunVec(C.lat, 172, 12);
  const altS = Math.atan2(s.U, Math.abs(s.N)) , altW = Math.atan2(w.U, Math.abs(w.N));
  const k = 52, wallX = 200, top = 30, floorY = top + 2.7 * k, head = top + .6 * k, sill = head + 1.5 * k, eave = D.eaves * k;
  const ray = (alt, col, lab, toY) => { // ray passing the eave tip
    const tipX = wallX - eave, tipY = top, dx = 1 / Math.tan(alt);
    const hitY = Math.min(floorY, tipY + (wallX - tipX) * Math.tan(alt));
    const x0 = tipX - 120, y0 = tipY - 120 * Math.tan(alt);
    let inner = '';
    if (hitY < sill) { const yIn = Math.max(hitY, head); const farX = wallX + (floorY - yIn) / Math.tan(alt);
      inner = `<path d="M${wallX} ${yIn} L${Math.min(330, farX)} ${Math.min(floorY, yIn + (330 - wallX) * Math.tan(alt))}" stroke="${col}" stroke-width="2.5" stroke-dasharray="5 4"/>`; }
    return `<path d="M${x0} ${y0} L${tipX} ${tipY} L${wallX} ${hitY}" stroke="${col}" stroke-width="3" fill="none"/>${inner}<text x="${Math.max(4, x0 + 4)}" y="${Math.max(12, y0 + 14)}" font-size="11" font-weight="800" fill="${col}">${lab} ${Math.round(alt / Math.PI * 180)}°</text>`;
  };
  const ec = E.eaveCheck(C, D.eaves);
  return `<svg viewBox="0 0 340 ${floorY + 26}" style="width:100%">
    <rect x="0" y="${floorY}" width="340" height="26" fill="#cfe3c4"/><rect x="${wallX}" y="${floorY}" width="140" height="26" fill="#d9cdb4"/>
    <rect x="${wallX}" y="${top}" width="10" height="${head - top}" fill="#8b7f6a"/><rect x="${wallX}" y="${sill}" width="10" height="${floorY - sill}" fill="#8b7f6a"/>
    <rect x="${wallX + 3}" y="${head}" width="4" height="${sill - head}" fill="#8fcdf2"/>
    <rect x="${wallX - eave}" y="${top - 8}" width="${eave + 150}" height="8" fill="#5b544a"/>
    ${ray(altS, '#e0822d', 'Summer noon', 0)}${ray(altW, '#2f8fd0', 'Winter noon', 0)}
    <text x="${wallX + 16}" y="${floorY - 6}" font-size="11" font-weight="800" fill="#5d5a4f">INSIDE</text><text x="8" y="${floorY + 17}" font-size="11" font-weight="800" fill="#2f6b3f">NORTH ◀ outside</text>
  </svg><div style="font-size:.82rem;font-weight:700;margin-top:4px">North window shaded: <span style="color:#c8643a">summer ${Math.round(ec.summer * 100)}%</span> · <span style="color:#2f8fd0">winter ${Math.round(ec.winter * 100)}%</span> · Best for ${C.name}: <b>${E.bestEave(C) * 1000} mm</b></div>`;
}

function renderPanel() {
  $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
  const C = E.clim(D);
  let h = '';
  if (tab === 'build') {
    h += grp('🧱', 'Walls', ['cd'], 'Heat <b>conducts</b> through walls from the hot side to the cold side. Insulation is full of trapped air, which is a poor conductor.', choices('wall', O.wall, '/m²') +
      '<p class="why" style="margin-top:10px"><b>Wall insulation</b></p>' + chips('wallIns', O.wallIns, o => o.label + (o.cost ? ` <small>+$${o.cost}/m²</small>` : ''), true) +
      '<p class="why" style="margin-top:10px"><b>Wall colour</b> ' + tag('rd') + ' Dark colours absorb more of the sun\'s radiation.</p>' + swatches('wallCol', 'wall'));
    h += grp('🏠', 'Roof & ceiling', ['cd', 'rd'], 'The roof gets the most sun of any surface. In summer a dark roof can reach 70 °C!', '<p class="why"><b>Ceiling insulation</b></p>' + chips('roofIns', O.roofIns, o => o.label + (o.cost ? ` <small>+$${o.cost}/m²</small>` : ''), true) +
      '<p class="why" style="margin-top:10px"><b>Roof colour</b></p>' + swatches('roofCol', 'roof') + '<div style="margin-top:8px"></div>' +
      toggle('foil', '✨ Reflective foil under the roof (+$8/m²)', 'Shiny foil reflects heat RADIATION from the hot roof back up, instead of letting it beam down into the ceiling.') +
      toggle('roofVent', '🌀 Roof vents / whirlybirds (+$600)', 'Let hot air escape from the roof space by CONVECTION: hot air rises and flows out.'));
    h += grp('🟫', 'Floor', ['cd'], 'A concrete slab is <b>thermal mass</b>: it soaks up heat slowly and releases it slowly, like a heat battery.', choices('floor', O.floor, '/m²'));
    h += grp('🪟', 'Windows', ['cd', 'rd'], 'Glass lets sunlight (radiation) in, but heat conducts out through it about 10 times faster than through an insulated wall.', choices('glazing', O.glazing, '/m²') + '<p class="why" style="margin-top:10px"><b>Window frames</b></p>' + choices('frame', O.frame, '/m²'));
    h += grp('💨', 'Air-tightness', ['cv'], 'Air sneaking through gaps carries heat with it. That\'s <b>convection</b>. A leaky house can swap ALL its air every hour!', choices('seal', O.seal));
  }
  if (tab === 'nature') {
    h += `<div class="climblurb"><span style="font-size:1.4rem">${C.icon}</span><span><b>Designing for ${C.custom ? `your block (${Math.abs(C.lat).toFixed(2)}°S, weather from ${esc(C.near)}, ${C.nearKm} km away)` : C.name}.</b> ${esc(C.blurb)}</span></div><div style="height:14px"></div>`;
    h += grp('🧭', 'Orientation', ['rd'], 'In Australia the sun travels across the <b>northern</b> sky. Turn your block so your living areas and biggest windows face north.',
      `<div class="chips"><button class="btn sm" data-rot="-45">⟲ Turn</button><span class="chip on" style="pointer-events:none">Top of plan faces ${DIRS[Math.round(D.rot / 45) % 8]}</span><button class="btn sm" data-rot="45">⟳ Turn</button></div>`);
    h += grp('☂️', 'Eaves (roof overhang)', ['rd'], 'Eaves are the clever part: the high summer sun hits the eave, but the low winter sun slides underneath into the house.',
      `<div class="slider"><input type="range" min="0" max="${O.eaves.length - 1}" step="1" value="${O.eaves.indexOf(D.eaves)}" id="eaveR"><output>${D.eaves * 1000} mm</output></div><div class="eavebox">${eaveSVG()}</div>`);
    h += grp('🌳', 'Trees & gardens', ['rd', 'cv'], 'Plants are nature\'s air-conditioners: they shade walls, and cool the air by evaporating water from their leaves. Pick one, then click on the floor plan:',
      `<div class="chips">${['tree_d', 'tree_e', 'garden', 'pergola', 'patio', 'paving'].map(k => `<button class="chip" data-tool="${k}">${O.yard[k].icon || '⬜'} ${O.yard[k].label}</button>`).join('')}</div>`);
    h += grp('🪟', 'Window coverings', ['cd', 'rd'], 'Curtains trap a layer of still air against the glass on winter nights. Blinds block sunlight on hot days.', choices('cover', O.cover, ' each') +
      '<div style="height:8px"></div>' + toggle('extShade', '🌇 External blinds on east and west windows ($600 each)', 'Low morning and afternoon sun gets under eaves. Blinds OUTSIDE the glass stop the heat before it gets in. Inside blinds only stop part of it.'));
    h += grp('🌬️', 'Living with nature (habits)', ['cv'], 'How people use a house matters as much as how it\'s built!',
      toggle('openWin', 'Open windows when it\'s cooler outside', `Let cool night air and breezes flush the heat out. ${C.breezeName ? 'Catch ' + C.breezeName + '!' : ''}`) +
      toggle('curtains', 'Close curtains on cold nights', 'Traps warmth inside, like putting on a jumper.') +
      toggle('blinds', 'Close blinds when it\'s hot', 'Stops sunshine heating the room.'));
  }
  if (tab === 'power') {
    h += grp('🔥', 'Heating', [], 'A heat pump (reverse-cycle) MOVES heat from outside air, giving 3–4 units of heat for every 1 unit of electricity.', choices('heat', O.heat, '', 'x') +
      `<p class="why" style="margin-top:8px">Efficiency: ${Object.entries(O.heat).filter(([k]) => k !== 'none').map(([k, o]) => `${o.label.split(' ')[0]} ${o.eff >= 1 ? Math.round(o.eff * 100) + '%' : Math.round(o.eff * 100) + '%'}`).join(' · ')}</p>`);
    h += grp('❄️', 'Cooling', [], 'Air-conditioners pump heat from inside to outside. Evaporative coolers use evaporating water (works best in dry heat like Perth).', choices('cool', O.cool, '', 'x') + '<div style="height:8px"></div>' +
      toggle('fans', '🌀 Ceiling fans (+$900)', 'Moving air makes your skin feel about 2 °C cooler, using about 1/50th of the power of an air-con.'));
    h += grp('🌡️', 'Thermostat', [], 'Every degree of extra heating or cooling adds about 10% to the energy used.',
      `<p class="why"><b>Heat to</b></p><div class="slider"><input type="range" min="16" max="24" step="1" value="${D.heatSet}" data-f="heatSet" data-n="1"><output>${D.heatSet} °C</output></div>
       <p class="why"><b>Cool to</b></p><div class="slider"><input type="range" min="22" max="28" step="1" value="${D.coolSet}" data-f="coolSet" data-n="1"><output>${D.coolSet} °C</output></div>`);
    h += grp('🔆', 'Solar panels', ['rd'], 'Solar cells turn the sun\'s radiation directly into electricity. Each panel is 400 W.',
      `<div class="slider"><input type="range" min="0" max="30" step="1" value="${D.pv}" data-f="pv" data-n="1"><output>${D.pv} panels · ${(D.pv * .4).toFixed(1)} kW</output></div>
       <p class="why" style="margin-top:8px"><b>Panels face</b></p>${chips('pvDir', ['N', 'E', 'S', 'W'], o => ({N: '⬆️ North', E: '➡️ East', S: '⬇️ South', W: '⬅️ West'})[o])}
       <p class="why" style="margin-top:8px"><b>Home battery</b>: stores daytime solar for the evening</p>${chips('battery', O.battery, o => o ? o + ' kWh' : 'None', true)}`);
    h += grp('🚿', 'Hot water', [], 'Heating water uses about a quarter of a home\'s energy.', choices('hw', O.hw));
    h += grp('💡', 'Lights & appliances', [], '', `<p class="why"><b>Lights</b></p>${chips('lights', Object.keys(O.lights), o => O.lights[o].label + ` (${O.lights[o].kwh} kWh)`)}
      <p class="why" style="margin-top:8px"><b>Appliances</b></p>${chips('appl', Object.keys(O.appl), o => O.appl[o].label)}
      <p class="why" style="margin-top:8px"><b>Drying clothes</b></p>${chips('dry', Object.keys(O.dry), o => O.dry[o].label)}`);
  }
  $('#panel').innerHTML = h;
  // wire up
  $$('#panel [data-f]').forEach(el => {
    const f = el.dataset.f, num = el.dataset.n || typeof D[f] === 'number';
    if (el.type === 'checkbox') el.onchange = () => { snapshot(); D[f] = el.checked; changed(); };
    else if (el.type === 'range') { el.oninput = () => { D[f] = +el.value; el.nextElementSibling.textContent = f === 'pv' ? `${D.pv} panels · ${(D.pv * .4).toFixed(1)} kW` : `${el.value} °C`; changed(); }; el.onpointerdown = snapshot; }
    else el.onclick = () => { snapshot(); D[f] = num ? +el.dataset.v : el.dataset.v; changed(); renderPanel(); };
  });
  $$('#panel [data-rot]').forEach(b => b.onclick = () => { snapshot(); D.rot = (D.rot + +b.dataset.rot + 360) % 360; changed(); renderPanel(); });
  $$('#panel [data-tool]').forEach(b => b.onclick = () => pickTool('yard', b.dataset.tool));
  const er = $('#eaveR'); if (er) { er.onpointerdown = snapshot; er.oninput = () => { D.eaves = O.eaves[+er.value]; er.nextElementSibling.textContent = D.eaves * 1000 + ' mm'; $('.eavebox').innerHTML = eaveSVG(); changed(); }; }
}
$$('#tabs button').forEach(b => b.onclick = () => { tab = b.dataset.t; renderPanel(); $('#panel').scrollTop = 0; });

/* ---------- results ---------- */
function starStr(s) { let o = ''; for (let i = 1; i <= 10; i++) o += s >= i ? '<span style="color:#e09b00">★</span>' : s >= i - .5 ? '<span style="color:#e09b00">⯪</span>' : '<span style="color:#d8cfb8">★</span>'; return o; }
const starWord = s => s >= 9 ? 'Outstanding' : s >= 8 ? 'Excellent' : s >= 6.5 ? 'Good' : s >= 5 ? 'Average' : s >= 3 ? 'Below average' : 'Poor';
function recompute() {
  A = E.assess(D);
  BASE = A ? E.assess(E.basic(D)) : null;
  renderResults();
  if (view === '3d') { H3D.build(D, A || {P: null}); dirty3d = false; updSunInfo(); } else dirty3d = true;
}
function renderResults() {
  if (!A) {
    ['#qStars', '#qEnergy', '#qBill', '#qComfort'].forEach(s => $(s).textContent = '-');
    $('#kpis').innerHTML = '<div class="card kpi" style="grid-column:1/-1"><div class="val">🏗️ Your block is empty</div><div class="sub">Paint some rooms on the floor plan to start designing. The results appear here.</div></div>';
    ['#useChart', '#monthChart', '#flows', '#dayChart', '#tips', '#chall'].forEach(s => $(s).innerHTML = ''); $('#daySum').textContent = ''; return;
  }
  const a = A, C = a.Cl;
  $('#qStars').textContent = a.stars; $('#qEnergy').textContent = fmt(a.total) + ' kWh'; $('#qBill').textContent = money(a.bill); $('#qComfort').textContent = Math.round(a.comfortFree * 100) + '%';
  const extra = a.cost.total - E.costs(E.basic(D), a.G).total, save = BASE.bill - a.bill, pay = save > 20 ? extra / save : null;
  const treesEq = Math.max(0, Math.round(a.co2 / 25));
  $('#resSub').textContent = `${C.icon} ${C.custom ? 'Your block near ' + C.near + ' (' + Math.abs(C.lat).toFixed(2) + '°S)' : C.name} · ${fmt(a.G.area)} m² heated and cooled area · ${a.G.nCells} grid squares of rooms${a.G.garage ? ' + garage' : ''}`;
  $('#kpis').innerHTML = `
    <div class="card kpi stars"><div class="lab">Energy star rating</div><div class="val">${a.stars} ★ <small style="font-size:1rem">${starWord(a.stars)}</small></div><div class="starrow">${starStr(a.stars)}</div><div class="sub">The house needs ${fmt(a.load)} MJ of heating + cooling per m² per year. Less is better.</div></div>
    <div class="card kpi"><div class="lab">⚡ Energy used / year</div><div class="val">${fmt(a.total)} <small style="font-size:1rem">kWh</small></div><div class="sub">${a.gen > 0 ? `☀️ Solar makes ${fmt(a.gen)} kWh. Net: <b>${a.net <= 0 ? 'NET ZERO! 🎉' : fmt(a.net) + ' kWh'}</b>` : 'No solar panels yet.'}</div></div>
    <div class="card kpi"><div class="lab">💰 Energy bills / year</div><div class="val">${money(a.bill)}</div><div class="sub">A basic build of this house: ${money(BASE.bill)}${save > 0 ? `. You save <b>${money(save)}</b> a year.` : '.'}</div></div>
    <div class="card kpi"><div class="lab">🌍 Carbon dioxide / year</div><div class="val">${(a.co2 / 1000).toFixed(1)} <small style="font-size:1rem">tonnes</small></div><div class="sub">${a.co2 <= 0 ? 'Your solar exports cancel out your emissions!' : `About what ${fmt(treesEq)} trees absorb in a year.`}</div></div>
    <div class="card kpi"><div class="lab">🌿 Natural comfort</div><div class="val">${Math.round(a.comfortFree * 100)}%</div><div class="sub">of waking hours are comfortable (18–26 °C) with <b>no</b> heater or air-con. With them: ${Math.round(a.comfortHVAC * 100)}%.</div></div>
    <div class="card kpi"><div class="lab">🧾 Upgrade cost</div><div class="val">${money(extra)}</div><div class="sub">extra compared with the cheapest build. ${pay ? `Pays for itself in about <b>${pay < 1 ? 'under 1' : pay.toFixed(pay < 10 ? 1 : 0)} years</b>.` : extra > 0 ? "Doesn't pay back in bills yet." : ''}</div></div>`;
  renderUse(); renderMonths(); renderFlows(); renderDay(); renderTips(); renderChall();
}
function renderUse() {
  const a = A, u = a.use, rows = [['🔥 Heating', u.heating, '#e07b39', O.heat[D.heat].label], ['❄️ Cooling', u.cooling, '#3f8fd2', O.cool[D.cool].label], ['🌀 Fans', u.fans, '#7fb3e0', ''], ['🚿 Hot water', u.hotwater, '#d65a7a', O.hw[D.hw].label], ['💡 Lights', u.lights, '#e2b81a', O.lights[D.lights].label], ['🔌 Appliances', u.appliances, '#8c7ae0', O.dry[D.dry].label], ['🏊 Pool pump', u.pool, '#4fb7e3', '']].filter(r => r[1] > 0.5);
  rows.push(['☀️ Solar panels make', -a.gen, '#4f9a5d', a.gen ? `${(D.pv * .4).toFixed(1)} kW facing ${({N: 'north', E: 'east', S: 'south', W: 'west'})[D.pvDir]}` : 'none yet']);
  const max = Math.max(1, ...rows.map(r => Math.abs(r[1]))), W = 560, rh = 34;
  let s = `<svg viewBox="0 0 ${W} ${rows.length * rh + 6}">`;
  rows.forEach(([l, v, c, sub], i) => { const y = i * rh + 4, w = Math.abs(v) / max * 260;
    s += `<text x="0" y="${y + 15}" font-size="13" font-weight="700" fill="#2b2a24">${l}</text><text x="0" y="${y + 28}" font-size="10.5" fill="#8b8777">${esc(sub)}</text>
      <rect x="170" y="${y + 4}" width="${Math.max(2, w)}" height="20" rx="5" fill="${c}"/><text x="${176 + w}" y="${y + 19}" font-size="12.5" font-weight="800" fill="#2b2a24">${v < 0 ? '−' : ''}${fmt(Math.abs(v))} kWh</text>`; });
  $('#useChart').innerHTML = s + '</svg>';
}
function renderMonths() {
  const a = A, W = 560, H = 220, l = 46, b = 24, t = 10, bw = (W - l - 10) / 12;
  const heat = a.run.months.map((r, i) => r.heat * E.DAYS[i]), cool = a.run.months.map((r, i) => r.cool * E.DAYS[i]), pv = a.pvM;
  const max = Math.max(50, ...heat, ...cool, ...pv), y = v => t + (H - t - b) * (1 - v / max);
  let s = `<svg viewBox="0 0 ${W} ${H}">`;
  for (let i = 0; i <= 4; i++) { const v = max * i / 4; s += `<line x1="${l}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#ece5d4"/><text x="${l - 6}" y="${y(v) + 4}" font-size="10" text-anchor="end" fill="#8b8777">${fmt(v)}</text>`; }
  E.MONTHS.forEach((m, i) => { const x = l + i * bw;
    s += `<rect x="${x + bw * .12}" y="${y(heat[i])}" width="${bw * .36}" height="${H - b - y(heat[i])}" rx="3" fill="#e07b39"><title>${m}: heater adds ${fmt(heat[i])} kWh of heat</title></rect>
      <rect x="${x + bw * .52}" y="${y(cool[i])}" width="${bw * .36}" height="${H - b - y(cool[i])}" rx="3" fill="#3f8fd2"><title>${m}: air-con removes ${fmt(cool[i])} kWh of heat</title></rect>
      <text x="${x + bw / 2}" y="${H - 7}" font-size="10.5" text-anchor="middle" font-weight="700" fill="#5d5a4f">${m}</text>`; });
  if (a.gen > 0) s += `<polyline fill="none" stroke="#4f9a5d" stroke-width="2.5" stroke-dasharray="6 4" points="${pv.map((v, i) => `${l + (i + .5) * bw},${y(v)}`).join(' ')}"/>`;
  s += `<text x="${l}" y="${t + 2}" font-size="10" fill="#8b8777">kWh</text></svg><div class="keyrow"><span><i style="background:#e07b39"></i>Heating needed</span><span><i style="background:#3f8fd2"></i>Cooling needed</span>${a.gen > 0 ? '<span><i style="background:#4f9a5d"></i>Solar electricity made</span>' : ''}</div>`;
  $('#monthChart').innerHTML = s;
}
function renderFlows() {
  const a = A;
  const panel = (m, title) => {
    const f = a.run.months[m].flows, rows = [
      ['🏠 Roof & ceiling', f.roof, 'var(--conduct)'], ['🧱 Walls', f.walls, 'var(--conduct)'], ['🪟 Window glass', f.windows, 'var(--conduct)'], ['🟫 Floor', f.floor, 'var(--conduct)'],
      ['💨 Air leaks', f.leaks, 'var(--convect)'], ['🌬️ Open windows', f.vent, 'var(--convect)'], ['☀️ Sun through glass', f.sun, 'var(--radiate)'],
      ['🧑 People & gadgets', f.people, '#8c7ae0'], ['🔥 Heater', f.heater, '#8c7ae0'], ['❄️ Air-con', f.aircon, '#8c7ae0']].filter(r => Math.abs(r[1]) > .05);
    const max = Math.max(1, ...rows.map(r => Math.abs(r[1])));
    const out = rows.filter(r => r[1] < 0).reduce((s, r) => s - r[1], 0);
    return `<div><h3 style="font-size:1rem">${title}</h3><p class="why" style="margin:2px 0 6px">${E.MONTHS[m]} average: ${C(a, m)}. Heat lost: <b>${out.toFixed(0)} kWh</b> per day.</p>
      <div style="display:flex;justify-content:space-between;font-size:.72rem;font-weight:800;color:#8b8777;margin-left:158px"><span>◀ HEAT OUT</span><span>HEAT IN ▶</span></div>
      ${rows.map(([l, v, c]) => { const w = Math.abs(v) / max * 50; return `<div class="flowrow"><span>${l}</span><div class="bars"><div class="mid"></div><div class="b" style="background:${c};${v < 0 ? `right:50%;width:${w}%` : `left:50%;width:${w}%`}"></div><span class="v" style="${v < 0 ? `right:${50 + w + 1}%` : `left:${50 + w + 1}%`}">${Math.abs(v).toFixed(1)}</span></div></div>`; }).join('')}</div>`;
  };
  const C = (a, m) => `${a.Cl.tmin[m]}–${a.Cl.tmax[m]} °C outside`;
  $('#flows').innerHTML = panel(a.coldM, '❄️ A typical winter day') + panel(a.hotM, '☀️ A typical summer day') + '<p class="why" style="grid-column:1/-1;margin:4px 0 0">Numbers are kWh of heat per day. Roof heat includes the sun heating the roof (radiation), which then conducts through the ceiling.</p>';
}
function renderDay() {
  const a = A, C = a.Cl, profs = [['summer', '☀️ Summer day', a.hotM, null], ['heatwave', '🔥 Heatwave', C.heatwave.m, 'heatwave'], ['winter', '❄️ Winter day', a.coldM, null], ['coldsnap', '🥶 Cold snap', C.coldsnap.m, 'coldsnap']];
  $('#dayProf').innerHTML = profs.map(p => `<button data-p="${p[0]}" class="${dayProf === p[0] ? 'on' : ''}">${p[1]}</button>`).join('');
  $$('#dayProf button').forEach(b => b.onclick = () => { dayProf = b.dataset.p; renderDay(); });
  $$('#dayMode button').forEach(b => { b.classList.toggle('on', b.dataset.m === dayMode); b.onclick = () => { dayMode = b.dataset.m; renderDay(); }; });
  const p = profs.find(x => x[0] === dayProf), rec = E.day(D, a, p[2], p[3], dayMode === 'hvac'), hrs = rec.hours;
  const W = 760, H = 260, l = 40, r = 12, t = 14, b = 28;
  const all = hrs.flatMap(h => [h.t, h.out]), lo = Math.floor(Math.min(14, ...all) / 2) * 2 - 2, hi = Math.ceil(Math.max(30, ...all) / 2) * 2 + 2;
  const X = i => l + (W - l - r) * i / 23, Y = v => t + (H - t - b) * (1 - (v - lo) / (hi - lo));
  let s = `<svg viewBox="0 0 ${W} ${H}">`;
  // sun-up shading
  a.T[p[2]].forEach((row, i) => { if (row.up) s += `<rect x="${X(i) - (W - l - r) / 46}" y="${t}" width="${(W - l - r) / 23}" height="${H - t - b}" fill="#fff6d8"/>`; });
  s += `<rect x="${l}" y="${Y(26 + (D.fans ? 2 : 0))}" width="${W - l - r}" height="${Y(18) - Y(26 + (D.fans ? 2 : 0))}" fill="#dff0d8" opacity=".8"/><text x="${W - r - 4}" y="${Y(18) - 5}" text-anchor="end" font-size="11" font-weight="800" fill="#2f6b3f">comfortable${D.fans ? ' (with fans)' : ''}</text>`;
  for (let v = lo; v <= hi; v += 4) s += `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#ece5d4"/><text x="${l - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="10.5" fill="#8b8777">${v}°</text>`;
  [0, 3, 6, 9, 12, 15, 18, 21].forEach(i => s += `<text x="${X(i)}" y="${H - 9}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#5d5a4f">${i === 0 ? '12am' : i === 12 ? '12pm' : i < 12 ? i + 'am' : (i - 12) + 'pm'}</text>`);
  s += `<polyline fill="none" stroke="#9a9384" stroke-width="2.5" stroke-dasharray="6 5" points="${hrs.map((h, i) => `${X(i)},${Y(h.out)}`).join(' ')}"/>`;
  s += `<polyline fill="none" stroke="#c8643a" stroke-width="3.5" stroke-linejoin="round" points="${hrs.map((h, i) => `${X(i)},${Y(h.t)}`).join(' ')}"/>`;
  hrs.forEach((h, i) => { if (h.vent) s += `<text x="${X(i)}" y="${t + 12}" text-anchor="middle" font-size="11">🌬️</text>`; });
  s += `<text x="${X(23) - 4}" y="${Y(hrs[23].t) - 8}" text-anchor="end" font-size="12" font-weight="800" fill="#c8643a">Inside</text><text x="${X(23) - 4}" y="${Y(hrs[23].out) + 16}" text-anchor="end" font-size="12" font-weight="800" fill="#8b8777">Outside</text></svg>`;
  $('#dayChart').innerHTML = s;
  const occ = hrs.filter((h, i) => i >= 7 && i <= 22), hiC = 26 + (D.fans ? 2 : 0), comfy = occ.filter(h => h.t >= 18 && h.t <= hiC).length;
  const tin = hrs.map(h => h.t), tout = hrs.map(h => h.out);
  $('#daySum').innerHTML = `Outside: ${Math.round(Math.min(...tout))}° to ${Math.round(Math.max(...tout))}°C. Inside: <b>${Math.round(Math.min(...tin))}° to ${Math.round(Math.max(...tin))}°C</b>. Comfortable for <b>${comfy} of 16</b> waking hours${dayMode === 'free' ? ' with nature alone' : ''}. ${hrs.some(h => h.vent) ? '🌬️ = windows open to let cooler air flow through.' : ''} Yellow shading = sun up.`;
}
function renderTips() {
  const list = E.tips(A), bad = list.filter(t => !t.good).slice(0, 6), good = list.filter(t => t.good).slice(0, 6);
  $('#tips').innerHTML = (bad.length ? bad.map(t => `<div class="tip bad"><span class="i">${t.icon}</span><span><b>Try this:</b> ${esc(t.text)}</span></div>`).join('') : '') +
    good.map(t => `<div class="tip good"><span class="i">${t.icon}</span><span>${esc(t.text)}</span></div>`).join('');
}
function challenges() {
  const a = A, C = a.Cl, hot = C.tmax.some(t => t >= 26);
  const occ = rec => rec.hours.filter((h, i) => i >= 7 && i <= 22).map(h => h.t);
  const sum = occ(a.free.months[a.hotM]), win = occ(a.free.months[a.coldM]);
  const list = [
    {e: '🌟', t: 'Seven Star Home', d: 'Get a star rating of 7 or more.', ok: a.stars >= 7, p: `${a.stars} ★`},
    {e: '🍃', t: 'Natural House', d: 'Comfortable 85% of waking hours with NO heater or air-con.', ok: a.comfortFree >= .85, p: Math.round(a.comfortFree * 100) + '%'},
    {e: '☀️', t: 'Winter Sun Trap', d: `Keep a typical ${E.MONTHS[a.coldM]} day at 16 °C or warmer while you're awake, with no heater.`, ok: Math.min(...win) >= 16, p: `coldest ${Math.min(...win).toFixed(1)} °C`}
  ];
  if (hot) list.push({e: '🌬️', t: 'Cool Without Air-con', d: `Keep a typical ${E.MONTHS[a.hotM]} day at 26 °C or below while you're awake, using only nature.`, ok: Math.max(...sum) <= 26, p: `hottest ${Math.max(...sum).toFixed(1)} °C`});
  if (hot) { const hw = E.day(D, a, C.heatwave.m, 'heatwave', false), mx = Math.max(...occ(hw)); list.push({e: '🔥', t: 'Heatwave Hero', d: `Survive a ${C.heatwave.max} °C heatwave staying at 30 °C or below inside, with no air-con.`, ok: mx <= 30, p: `hottest ${mx.toFixed(1)} °C`}); }
  list.push({e: '⚡', t: 'Net Zero Energy', d: 'Make as much energy with solar as the house uses in a year.', ok: a.net <= 0, p: a.net <= 0 ? 'done!' : `${fmt(a.net)} kWh to go`});
  list.push({e: '🌍', t: 'Climate Champion', d: 'Cut CO₂ to half a tonne a year or less.', ok: a.co2 <= 500, p: `${(a.co2 / 1000).toFixed(1)} t`});
  list.push({e: '💰', t: 'Smart Spender', d: '7 stars or more while spending under $30,000 on upgrades.', ok: a.stars >= 7 && a.cost.total - E.costs(E.basic(D), a.G).total <= 30000, p: money(a.cost.total - E.costs(E.basic(D), a.G).total)});
  const trees = Object.values(D.yard).filter(y => y === 'tree_d' || y === 'tree_e').length, gardens = Object.values(D.yard).filter(y => y === 'garden').length;
  list.push({e: '🌳', t: 'Green Thumb', d: 'Plant at least 3 trees and 3 garden beds.', ok: trees >= 3 && gardens >= 3, p: `${trees} trees, ${gardens} gardens`});
  return list;
}
function renderChall() {
  const list = challenges(), n = list.filter(c => c.ok).length;
  $('#challSub').innerHTML = `<b>${n} of ${list.length}</b> complete in ${A.Cl.name}. Try them in a cold climate too!`;
  $('#chall').innerHTML = list.map(c => `<div class="ch${c.ok ? ' done' : ''}"><span class="e">${c.ok ? '✅' : c.e}</span><span><b>${c.t}</b><small>${c.d}</small><div class="st">${c.ok ? 'Complete! ' : 'Now: '}${esc(c.p)}</div></span></div>`).join('');
  const now = new Set(list.filter(c => c.ok).map(c => c.t + D.climate));
  if (doneBefore) { const fresh = [...now].filter(t => !doneBefore.has(t)); if (fresh.length) { const c = list.find(x => x.t + D.climate === fresh[0]); say(`🏆 Challenge complete: <b>${c.t}</b>!`); } }
  doneBefore = now;
}

/* ---------- sharing ---------- */
function download(canvasOrBlob, name) {
  const go = blob => { const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); };
  if (canvasOrBlob instanceof Blob) go(canvasOrBlob); else canvasOrBlob.toBlob(go, 'image/png');
}
const fileBase = () => (($('#houseIn').value || $('#nameIn').value || 'my-house').trim().replace(/[^\w\- ]+/g, '').replace(/\s+/g, '-').toLowerCase() || 'my-house');
function titleText() { const h = $('#houseIn').value.trim(), n = $('#nameIn').value.trim(); return [h || 'My Sun & Breeze House', n ? 'designed by ' + n : ''].filter(Boolean).join(' · '); }
function header(ctx, W, h) {
  const g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#2f6b3f'); g.addColorStop(1, '#4f9a5d'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, h);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.font = `800 ${h * .36}px Fraunces, Georgia, serif`; ctx.fillText('🌿 ' + ($('#houseIn').value.trim() || 'My Sun & Breeze House'), h * .3, h * .5);
  ctx.font = `600 ${h * .2}px Outfit, sans-serif`; ctx.fillStyle = '#e2f2dc';
  const C = E.clim(D); ctx.fillText(`${$('#nameIn').value.trim() ? 'Designed by ' + $('#nameIn').value.trim() + ' · ' : ''}${C.name} · ${A ? A.G.area + ' m² · ' + A.stars + ' stars' : ''} · ${new Date().toLocaleDateString('en-AU')}`, h * .3, h * .82);
}
function planCanvas(W) {
  const img = PLAN.image(D, W), hh = Math.round(W * .09), cv = document.createElement('canvas'); cv.width = W; cv.height = img.height + hh + Math.round(W * .05);
  const c = cv.getContext('2d'); c.fillStyle = '#f6f1e6'; c.fillRect(0, 0, cv.width, cv.height); header(c, W, hh); c.drawImage(img, 0, hh);
  // legend
  let x = 20; const y = hh + img.height + W * .032; c.font = `700 ${W * .016}px Outfit`; c.textAlign = 'left';
  Object.values(O.rooms).forEach(r => { c.fillStyle = r.col; c.fillRect(x, y - W * .014, W * .018, W * .018); c.fillStyle = '#2b2a24'; c.fillText(r.label, x + W * .024, y); x += c.measureText(r.label).width + W * .05; });
  c.fillStyle = '#58b4ef'; c.fillRect(x, y - W * .008, W * .03, W * .008); c.fillStyle = '#2b2a24'; c.fillText('Window', x + W * .036, y); x += W * .12;
  c.setLineDash([5, 4]); c.strokeStyle = '#7a6a4f'; c.beginPath(); c.moveTo(x, y - W * .005); c.lineTo(x + W * .03, y - W * .005); c.stroke(); c.setLineDash([]); c.fillText(`Eaves (${D.eaves * 1000} mm)`, x + W * .036, y);
  return cv;
}
function threeCanvas(W, H) {
  if (!H3D.isOk()) return null;
  if (dirty3d && A) { H3D.build(D, A); dirty3d = false; }
  const shot = H3D.snapshot(W, H); if (!shot) return null;
  const c = shot.getContext('2d'); c.fillStyle = 'rgba(255,253,248,.88)'; c.fillRect(0, H - H * .08, W, H * .08);
  c.fillStyle = '#2b2a24'; c.font = `700 ${H * .034}px Outfit`; c.textAlign = 'left'; c.fillText(`${titleText()} · ${E.clim(D).name} · ${H3D.info(D).replace(/^\S+\s/, '')}`, W * .02, H - H * .028);
  return shot;
}
function statsCanvas(W) {
  const a = A, H = Math.round(W * .66), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), u = W / 100;
  c.fillStyle = '#f6f1e6'; c.fillRect(0, 0, W, H); header(c, W, u * 9);
  const card = (x, y, w, h, lab, val, sub, bg) => { c.fillStyle = bg || '#fffdf8'; rr(c, x, y, w, h, u * 1.4); c.fill(); c.strokeStyle = '#e3dccb'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#8b8777'; c.font = `800 ${u * 1.35}px Outfit`; c.textAlign = 'left'; c.fillText(lab.toUpperCase(), x + u * 1.5, y + u * 2.8);
    c.fillStyle = '#2b2a24'; c.font = `800 ${u * 3.6}px Fraunces, Georgia`; c.fillText(val, x + u * 1.5, y + u * 7.2);
    c.fillStyle = '#5d5a4f'; c.font = `600 ${u * 1.3}px Outfit`; wrap(c, sub, x + u * 1.5, y + u * 9.4, w - u * 3, u * 1.7); };
  const cw = u * 30.5, ch = u * 13.5, gx = u * 2, gy = u * 11;
  card(gx, gy, cw, ch, 'Energy star rating', `${a.stars} / 10 ★`, `${starWord(a.stars)}. Needs ${fmt(a.load)} MJ of heating and cooling per m² each year.`, '#fff3cc');
  card(gx + cw + u, gy, cw, ch, 'Energy used / year', `${fmt(a.total)} kWh`, a.gen ? `Solar makes ${fmt(a.gen)} kWh. ${a.net <= 0 ? 'NET ZERO!' : 'Net ' + fmt(a.net) + ' kWh.'}` : 'No solar panels.');
  card(gx + 2 * (cw + u), gy, cw, ch, 'Energy bills / year', money(a.bill), `A basic build: ${money(BASE.bill)}.`);
  card(gx, gy + ch + u, cw, ch, 'CO₂ / year', `${(a.co2 / 1000).toFixed(1)} t`, a.co2 <= 0 ? 'Solar cancels out the emissions!' : `About what ${fmt(Math.max(0, a.co2 / 25))} trees absorb in a year.`);
  card(gx + cw + u, gy + ch + u, cw, ch, 'Natural comfort', `${Math.round(a.comfortFree * 100)}%`, 'of waking hours comfortable (18–26 °C) with NO heater or air-con.', '#e5f1e2');
  const extra = a.cost.total - E.costs(E.basic(D), a.G).total;
  card(gx + 2 * (cw + u), gy + ch + u, cw, ch, 'Upgrade cost', money(extra), 'extra spent on energy-smart features.');
  // feature list
  const y0 = gy + 2 * (ch + u) + u * 2.5; c.fillStyle = '#2b2a24'; c.font = `800 ${u * 2}px Fraunces, Georgia`; c.fillText('Key design features', gx, y0);
  const feats = [`Walls: ${O.wall[D.wall].label}, ${O.wallIns[D.wallIns].label} insulation`, `Ceiling: ${O.roofIns[D.roofIns].label} insulation, ${O.colour[D.roofCol].label.toLowerCase()} roof${D.foil ? ' + foil' : ''}`, `Floor: ${O.floor[D.floor].label}`,
    `Windows: ${O.glazing[D.glazing].label}, ${O.frame[D.frame].label.toLowerCase()} frames`, `Eaves: ${D.eaves * 1000} mm · ${O.seal[D.seal].label.toLowerCase()} air-tightness`,
    `Heating: ${O.heat[D.heat].label} · Cooling: ${O.cool[D.cool].label}${D.fans ? ' + fans' : ''}`, `Hot water: ${O.hw[D.hw].label} · Solar: ${(D.pv * .4).toFixed(1)} kW${D.battery ? ' + ' + D.battery + ' kWh battery' : ''}`,
    `Garden: ${Object.values(D.yard).filter(y => y.startsWith('tree')).length} trees, ${Object.values(D.yard).filter(y => y === 'garden').length} garden beds`];
  c.font = `600 ${u * 1.4}px Outfit`; feats.forEach((f, i) => { c.fillStyle = '#2f6b3f'; c.fillText('✔', gx + (i % 2) * u * 48, y0 + u * 3 + Math.floor(i / 2) * u * 2.3); c.fillStyle = '#2b2a24'; c.fillText(f, gx + u * 2 + (i % 2) * u * 48, y0 + u * 3 + Math.floor(i / 2) * u * 2.3); });
  return cv;
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function wrap(c, text, x, y, w, lh) { const words = text.split(' '); let line = ''; for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (c.measureText(t).width > w && line) { c.fillText(line, x, y); line = wd; y += lh; } else line = t; } if (line) c.fillText(line, x, y); }
function poster() {
  const W = 2400, H = 1950, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  c.fillStyle = '#f6f1e6'; c.fillRect(0, 0, W, H); header(c, W, 170);
  const td = threeCanvas(1400, 875); if (td) { c.drawImage(td, 40, 210); c.strokeStyle = '#e3dccb'; c.lineWidth = 3; c.strokeRect(40, 210, 1400, 875); }
  const pl = PLAN.image(D, 900); c.drawImage(pl, 1470, 210, 890, 890 * pl.height / pl.width);
  const st = statsCanvas(1400), sy = Math.round(st.height * .14); c.drawImage(st, 0, sy, st.width, st.height - sy, 40, 1110, 1400, st.height - sy);
  // nature wins
  const tips = E.tips(A).filter(t => t.good).slice(0, 5); let y = 1110 + 30;
  c.fillStyle = '#2b2a24'; c.font = '800 44px Fraunces, Georgia'; c.textAlign = 'left'; c.fillText('🌿 How my house uses nature', 1470, y + 20); y += 70;
  c.font = '600 27px Outfit';
  tips.forEach(t => { c.fillStyle = '#e5f1e2'; rr(c, 1470, y - 30, 890, 100, 18); c.fill(); c.fillStyle = '#2b2a24'; c.font = '30px "Segoe UI Emoji","Apple Color Emoji",sans-serif'; c.fillText(t.icon, 1490, y + 10); c.font = '600 24px Outfit'; wrap(c, t.text, 1540, y, 800, 30); y += 112; });
  return cv;
}
$$('.sharebtn').forEach(b => b.onclick = async () => {
  const x = b.dataset.x;
  if (!A && ['poster', 'stats'].includes(x)) return say('Paint some rooms first!');
  try {
    if (x === 'plan') download(planCanvas(1800), fileBase() + '-floor-plan.png');
    if (x === '3d') { const cv = threeCanvas(1920, 1200); if (!cv) return say('3D isn\'t available on this device.'); download(cv, fileBase() + '-3d.png'); }
    if (x === 'stats') download(statsCanvas(1600), fileBase() + '-energy-stats.png');
    if (x === 'poster') download(poster(), fileBase() + '-poster.png');
    if (x === 'save') download(new Blob([JSON.stringify({app: 'sun-breeze-house', v: 1, name: $('#nameIn').value, house: $('#houseIn').value, design: D}, null, 1)], {type: 'application/json'}), fileBase() + '.json');
    if (x === 'open') $('#fileIn').click();
    if (x === 'link') { const url = location.href.split('#')[0] + '#d=' + encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(D)))));
      try { await navigator.clipboard.writeText(url); say('🔗 Link copied! Paste it anywhere to share your house.'); } catch (e) { prompt('Copy this link:', url); } return; }
    if (['plan', '3d', 'stats', 'poster', 'save'].includes(x)) say('📥 Downloaded! Check your Downloads folder.');
  } catch (e) { say('Sorry, that download didn\'t work on this browser.'); }
});
$('#fileIn').onchange = async () => {
  const f = $('#fileIn').files[0]; if (!f) return;
  try { const j = JSON.parse(await f.text()); snapshot(); D = sanitize(j.design || j); if (j.name) $('#nameIn').value = j.name; if (j.house) $('#houseIn').value = j.house; saveNames(); loaded(); say('📂 Design opened!'); }
  catch (e) { say('That file isn\'t a Sun & Breeze House design.'); }
  $('#fileIn').value = '';
};
function saveNames() { try { localStorage.setItem(KEY + '-names', JSON.stringify({n: $('#nameIn').value, h: $('#houseIn').value})); } catch (e) {} }
$('#nameIn').oninput = saveNames; $('#houseIn').oninput = saveNames;

/* ---------- real location from Google Maps ---------- */
function locationModal(fresh) {
  const m = $('#modal');
  let cur = D.loc ? {lat: D.loc.lat, lon: D.loc.lon} : null, err = '', val = D.loc ? `${D.loc.lat}, ${D.loc.lon}` : '', facing = (D.rot + 180) % 360, busy = false;
  const DIR8 = [['NW', 315], ['N', 0], ['NE', 45], ['W', 270], null, ['E', 90], ['SW', 225], ['S', 180], ['SE', 135]];
  const find = () => { const r = E.parseLocation(val); if (r.err) { err = r.err; cur = null; } else { err = ''; cur = r; } draw(); };
  const draw = () => {
    let res = '';
    if (cur) {
      const st = E.nearest(cur.lat, cur.lon), S = E.STATIONS[st.key];
      const alt = doy => Math.round(Math.asin(E.sunVec(cur.lat, doy, 12).U) * 180 / Math.PI);
      res = `<div class="locgrid">
        <div><iframe class="satmap" src="https://maps.google.com/maps?q=${cur.lat},${cur.lon}&t=k&z=19&output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Satellite view of the block"></iframe>
          <small style="color:var(--ink2);font-weight:600">🛰️ Satellite view. <b>North is at the top.</b> The pin marks your spot.</small></div>
        <div>
          <div class="locfacts"><b>📍 ${Math.abs(cur.lat).toFixed(4)}°S, ${cur.lon.toFixed(4)}°E</b>
            <span>🌡️ Climate from <b>${esc(S.name)}</b> weather station, ${Math.round(st.km)} km away. ${S.icon} ${esc(S.tag)}.</span>
            ${st.km > 250 ? `<span style="color:var(--terra)">⚠️ That's a long way from the nearest weather station in this game, so the real temperatures may differ.</span>` : ''}
            <span>☀️ Here the midday sun is <b>${alt(355)}°</b> high in midsummer and only <b>${alt(172)}°</b> in midwinter.</span></div>
          <h3 style="font-size:1rem;margin:12px 0 2px">Which way does the STREET side of the block face?</h3>
          <p class="why" style="margin:0 0 8px">Look at the photo: north is up. The street goes at the bottom of your floor plan, so this turns your plan to match the real block.</p>
          <div class="dirs">${DIR8.map(d => d ? `<button class="chip${facing === d[1] ? ' on' : ''}" data-face="${d[1]}">${d[0]}</button>` : '<span class="dc">🏠</span>').join('')}</div>
        </div></div>`;
    }
    m.innerHTML = `<div class="mcard"><h2>📍 Build on a real block</h2>
      <p style="margin-top:6px">Use an exact location, like your own home, so the sun's path, shadows and climate match a real place.</p>
      <ol class="steps"><li>Open <a href="https://www.google.com/maps" target="_blank" rel="noopener">Google Maps ↗</a> and find the block.</li>
        <li><b>Right-click</b> (or long-press on a phone or tablet) exactly on the house.</li>
        <li>Click the <b>numbers</b> at the top of the menu (like <code>-31.9523, 115.8613</code>) to copy them.</li>
        <li>Paste them below. A full Google Maps web link works too.</li></ol>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><input class="txt" id="locIn" style="flex:1 1 260px" placeholder="-31.9523, 115.8613  or a Google Maps link" value="${esc(val)}">
        <button class="btn go" id="locFind">🔎 Find</button><button class="btn" id="locGPS">${busy ? '⏳ Finding…' : '📡 Where am I?'}</button></div>
      ${err ? `<div class="msgbad">${esc(err)}</div>` : ''}${res}
      <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;margin-top:16px">
        ${D.loc && !fresh ? '<button class="btn" data-x="remove">Remove location</button>' : ''}<button class="btn" data-x="cancel">${fresh ? 'Skip: use Perth' : 'Cancel'}</button>
        ${cur ? '<button class="btn go" data-x="use" style="padding:11px 20px">Build here ▸</button>' : ''}</div></div>`;
    const inp = m.querySelector('#locIn');
    inp.oninput = () => { val = inp.value; }; inp.onkeydown = e => { if (e.key === 'Enter') find(); };
    inp.onpaste = () => setTimeout(() => { val = inp.value; find(); }, 0);
    m.querySelector('#locFind').onclick = () => { val = inp.value; find(); };
    m.querySelector('#locGPS').onclick = () => {
      if (!navigator.geolocation) { err = 'This browser can\'t share its location. Paste coordinates instead.'; return draw(); }
      busy = true; draw();
      navigator.geolocation.getCurrentPosition(p => { busy = false; val = `${p.coords.latitude.toFixed(5)}, ${p.coords.longitude.toFixed(5)}`; find(); },
        () => { busy = false; err = 'Location access was blocked. Try opening the game in its own tab (the "New tab" button at the top), or paste coordinates from Google Maps.'; draw(); }, {enableHighAccuracy: true, timeout: 12000});
    };
    m.querySelectorAll('[data-face]').forEach(b => b.onclick = () => { facing = +b.dataset.face; draw(); });
    m.querySelector('[data-x=cancel]').onclick = () => { m.classList.add('hidden'); };
    const rm = m.querySelector('[data-x=remove]'); if (rm) rm.onclick = () => { snapshot(); D.loc = null; if (D.climate === 'custom') D.climate = 'perth'; m.classList.add('hidden'); loaded(); say('Location removed.'); };
    const use = m.querySelector('[data-x=use]');
    if (use) use.onclick = () => {
      snapshot(); const st = E.nearest(cur.lat, cur.lon);
      D.loc = {lat: cur.lat, lon: cur.lon, station: st.key}; D.climate = 'custom'; D.rot = (facing + 180) % 360;
      if (fresh) D.eaves = E.bestEave(E.clim(D));
      m.classList.add('hidden'); loaded();
      say(`📍 Building on your block! Sun angles for ${Math.abs(cur.lat).toFixed(2)}°S, climate from ${esc(st.name)}. North on your plan now matches the real block.`);
    };
  };
  draw(); m.classList.remove('hidden');
  if (!cur) setTimeout(() => { const i = m.querySelector('#locIn'); if (i) i.focus(); }, 50);
}

/* ---------- welcome ---------- */
function welcome() {
  let cl = D.climate || 'perth', tp = 'starter';
  const m = $('#modal');
  const draw = () => {
    m.innerHTML = `<div class="mcard"><h2>🌿 Design a house that works with nature</h2>
      <p>The best houses stay comfortable using the <b>sun, shade, breezes and plants</b>, needing very little heating or cooling. Your job is to design one! Every choice changes how heat moves by <span class="ht cd">conduction</span> <span class="ht cv">convection</span> and <span class="ht rd">radiation</span>.</p>
      <h3 style="margin-top:16px">1. Where will you build?</h3>
      <div class="pick">${Object.entries(E.CLIMATES).map(([k, c]) => `<button class="pickc${cl === k ? ' on' : ''}" data-c="${k}"><span class="e">${c.icon}</span><b>${c.name}</b><small>${esc(c.tag)}. Winter nights ${Math.min(...c.tmin)}°C, summer days ${Math.max(...c.tmax)}°C.</small></button>`).join('')}
        <button class="pickc${cl === 'custom' ? ' on' : ''}" data-c="custom"><span class="e">📍</span><b>A real block</b><small>Paste a location from Google Maps, like your own home. The sun and climate will match that exact spot.</small></button></div>
      <h3>2. Start with…</h3>
      <div class="pick">${Object.entries(TEMPLATES).map(([k, t]) => `<button class="pickc${tp === k ? ' on' : ''}" data-t="${k}"><span class="e">${t.icon}</span><b>${t.label}</b><small>${esc(t.desc)}</small></button>`).join('')}</div>
      <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap">${hasSaved ? '<button class="btn" data-x="close">Back to my house</button>' : ''}<button class="btn go" data-x="go" style="font-size:1.05rem;padding:12px 22px">Start designing ▸</button></div></div>`;
    m.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { cl = b.dataset.c; draw(); });
    m.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tp = b.dataset.t; draw(); });
    m.querySelector('[data-x=go]').onclick = () => { snapshot(); D = sanitize(TEMPLATES[tp].make(cl === 'custom' ? 'perth' : cl)); m.classList.add('hidden'); loaded();
      if (cl === 'custom') { locationModal(true); return; } if (tp === 'blank') { tool = {kind: 'room', v: 'living'}; renderTools(); say('🖌️ Pick a room type and drag on the block to paint rooms.'); } };
    const cb = m.querySelector('[data-x=close]'); if (cb) cb.onclick = () => m.classList.add('hidden');
  };
  draw(); m.classList.remove('hidden');
}
let hasSaved = false;
$('#newBtn').onclick = () => { hasSaved = true; welcome(); };

/* ---------- start-up ---------- */
function loaded() { renderClim(); renderPanel(); renderTools(); PLAN.cleanWindows(D); changed(); dirty3d = true; if (view === '3d') setView('3d'); }
PLAN.init($('#plan'), {D: () => D, tool: () => tool, changed: () => changed(), snapshot, say});
H3D.init($('#v3d'));
try { const nm = JSON.parse(localStorage.getItem(KEY + '-names') || '{}'); $('#nameIn').value = nm.n || ''; $('#houseIn').value = nm.h || ''; } catch (e) {}
let start = null;
const hm = location.hash.match(/#d=([^&]+)/);
if (hm) { try { start = sanitize(JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(hm[1])))))); say('🔗 You\'re viewing a shared house. Changes are saved to YOUR copy.'); } catch (e) {}
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
if (!start) { try { const s = localStorage.getItem(KEY); if (s) start = sanitize(JSON.parse(s)); } catch (e) {} }
if (start) { D = start; hasSaved = true; loaded(); }
else { D = sanitize(TEMPLATES.starter.make('perth')); loaded(); welcome(); }
window.__app = {get D() { return D; }, get A() { return A; }, set(d) { D = sanitize(d); loaded(); }, challenges: () => challenges(), setView, recompute};
})();
