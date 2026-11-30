/* Sun & Breeze House: 2D floor plan editor */
(function () {
'use strict';
const E = ENGINE, O = E.O, LC = E.LOT_C, LR = E.LOT_R, key = E.key;
const SIDE = {N: [-1, 0], E: [0, 1], S: [1, 0], W: [0, -1]};
const OPP = {N: 'S', S: 'N', E: 'W', W: 'E'};
const DIRS = ['North', 'North-East', 'East', 'South-East', 'South', 'South-West', 'West', 'North-West'];

function isCond(D, r, c) { const t = D.cells[key(r, c)]; return !!t && t !== 'garage'; }
function isHouse(D, r, c) { return !!D.cells[key(r, c)]; }
function exterior(D, r, c, s) { if (!isCond(D, r, c)) return false; const [dr, dc] = SIDE[s]; return !isHouse(D, r + dr, c + dc); }
function cleanWindows(D) { for (const k in D.win) { const [r, c, s] = k.split(','); if (!exterior(D, +r, +c, s)) delete D.win[k]; } }

/* ---------- drawing ---------- */
function layout(W) { const pad = Math.max(10, W * .02), cs = (W - pad * 2) / LC; return {pad, cs, ox: pad, oy: pad, H: pad * 2 + LR * cs + cs * .9}; }
function draw(ctx, D, L, hover, opts) {
  opts = opts || {};
  if (!(L.cs > 2)) return;
  const {cs, ox, oy} = L, W = ox * 2 + LC * cs, H = L.H;
  const X = c => ox + c * cs, Y = r => oy + r * cs;
  ctx.save();
  ctx.fillStyle = '#d6e6cb'; ctx.fillRect(0, 0, W, H);
  // street
  ctx.fillStyle = '#5b5e63'; ctx.fillRect(0, Y(LR) + cs * .15, W, cs * .75);
  ctx.strokeStyle = '#f3d36b'; ctx.lineWidth = Math.max(1.5, cs * .04); ctx.setLineDash([cs * .4, cs * .35]);
  ctx.beginPath(); ctx.moveTo(0, Y(LR) + cs * .52); ctx.lineTo(W, Y(LR) + cs * .52); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#e9e6df'; ctx.font = `700 ${cs * .24}px Outfit, sans-serif`; ctx.textAlign = 'left'; ctx.fillText('STREET', ox + 4, Y(LR) + cs * .44);
  // lot (lawn)
  ctx.fillStyle = '#b8d9a0'; ctx.fillRect(X(0), Y(0), LC * cs, LR * cs);
  ctx.strokeStyle = 'rgba(70,110,50,.16)'; ctx.lineWidth = 1;
  for (let c = 0; c <= LC; c++) { ctx.beginPath(); ctx.moveTo(X(c), Y(0)); ctx.lineTo(X(c), Y(LR)); ctx.stroke(); }
  for (let r = 0; r <= LR; r++) { ctx.beginPath(); ctx.moveTo(X(0), Y(r)); ctx.lineTo(X(LC), Y(r)); ctx.stroke(); }
  ctx.strokeStyle = '#7a6a4f'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.strokeRect(X(0), Y(0), LC * cs, LR * cs); ctx.setLineDash([]);
  // yard items (ground-level first)
  const yard = Object.entries(D.yard).map(([k, y]) => { const [r, c] = k.split(',').map(Number); return {r, c, y}; });
  yard.forEach(({r, c, y}) => {
    const x = X(c), yy = Y(r);
    if (y === 'paving') { ctx.fillStyle = '#d8d2c4'; ctx.fillRect(x, yy, cs, cs); ctx.strokeStyle = '#bdb5a3'; ctx.lineWidth = 1; for (let i = 1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x + i * cs / 3, yy); ctx.lineTo(x + i * cs / 3, yy + cs); ctx.moveTo(x, yy + i * cs / 3); ctx.lineTo(x + cs, yy + i * cs / 3); ctx.stroke(); } }
    if (y === 'garden') { ctx.fillStyle = '#8b6b4b'; rr(ctx, x + cs * .08, yy + cs * .08, cs * .84, cs * .84, cs * .12); ctx.fill();
      const cols = ['#f6c945', '#ef6f8f', '#b07fe0', '#fff', '#6fbf5b']; for (let i = 0; i < 9; i++) { ctx.fillStyle = cols[i % 5]; ctx.beginPath(); ctx.arc(x + cs * (.22 + (i % 3) * .28), yy + cs * (.22 + Math.floor(i / 3) * .28), cs * .07, 0, 7); ctx.fill(); } }
    if (y === 'pool') { ctx.fillStyle = '#e8e2d4'; ctx.fillRect(x, yy, cs, cs); ctx.fillStyle = '#5cc0e8'; rr(ctx, x + cs * .1, yy + cs * .1, cs * .8, cs * .8, cs * .1); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + cs * .25, yy + cs * .4); ctx.quadraticCurveTo(x + cs * .4, yy + cs * .3, x + cs * .55, yy + cs * .4); ctx.stroke(); }
    if (y === 'tank') { ctx.fillStyle = '#7f9a86'; ctx.beginPath(); ctx.arc(x + cs / 2, yy + cs / 2, cs * .32, 0, 7); ctx.fill(); ctx.strokeStyle = '#5f7a66'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + cs / 2, yy + cs / 2, cs * .2, 0, 7); ctx.stroke(); }
    if (y === 'line') { ctx.strokeStyle = '#8d8f94'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + cs * .15, yy + cs * .15); ctx.lineTo(x + cs * .85, yy + cs * .85); ctx.moveTo(x + cs * .85, yy + cs * .15); ctx.lineTo(x + cs * .15, yy + cs * .85); ctx.stroke(); ctx.strokeRect(x + cs * .3, yy + cs * .3, cs * .4, cs * .4); }
  });
  // house
  const cells = Object.entries(D.cells).map(([k, t]) => { const [r, c] = k.split(',').map(Number); return {r, c, t}; });
  cells.forEach(({r, c, t}) => {
    ctx.fillStyle = O.rooms[t].col; ctx.fillRect(X(c), Y(r), cs + .5, cs + .5);
    if (t === 'garage') { ctx.strokeStyle = 'rgba(0,0,0,.08)'; ctx.lineWidth = 2; for (let i = -1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(X(c) + i * cs / 2, Y(r) + cs); ctx.lineTo(X(c) + (i + 1) * cs / 2, Y(r)); ctx.stroke(); } }
  });
  // eaves (dashed outline offset outwards)
  if (D.eaves > 0) {
    const off = D.eaves / E.CELL * cs; ctx.strokeStyle = 'rgba(90,70,40,.55)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
    cells.forEach(({r, c}) => { for (const s in SIDE) { const [dr, dc] = SIDE[s]; if (isHouse(D, r + dr, c + dc)) continue; ctx.beginPath();
      if (s === 'N') { ctx.moveTo(X(c) - (isHouse(D, r, c - 1) ? 0 : off), Y(r) - off); ctx.lineTo(X(c + 1) + (isHouse(D, r, c + 1) ? 0 : off), Y(r) - off); }
      if (s === 'S') { ctx.moveTo(X(c) - (isHouse(D, r, c - 1) ? 0 : off), Y(r + 1) + off); ctx.lineTo(X(c + 1) + (isHouse(D, r, c + 1) ? 0 : off), Y(r + 1) + off); }
      if (s === 'W') { ctx.moveTo(X(c) - off, Y(r) - (isHouse(D, r - 1, c) ? 0 : off)); ctx.lineTo(X(c) - off, Y(r + 1) + (isHouse(D, r + 1, c) ? 0 : off)); }
      if (s === 'E') { ctx.moveTo(X(c + 1) + off, Y(r) - (isHouse(D, r - 1, c) ? 0 : off)); ctx.lineTo(X(c + 1) + off, Y(r + 1) + (isHouse(D, r + 1, c) ? 0 : off)); }
      ctx.stroke(); } });
    ctx.setLineDash([]);
  }
  // partitions + walls + windows
  const wallW = Math.max(3, cs * .085);
  cells.forEach(({r, c, t}) => {
    for (const s in SIDE) {
      const [dr, dc] = SIDE[s], nt = D.cells[key(r + dr, c + dc)];
      const [x1, y1, x2, y2] = s === 'N' ? [X(c), Y(r), X(c + 1), Y(r)] : s === 'S' ? [X(c), Y(r + 1), X(c + 1), Y(r + 1)] : s === 'W' ? [X(c), Y(r), X(c), Y(r + 1)] : [X(c + 1), Y(r), X(c + 1), Y(r + 1)];
      if (nt && nt === t) continue;
      if (nt && (s === 'S' || s === 'E')) continue; // draw shared walls once (from the N/W cell)
      if (nt && !(nt === 'garage' || t === 'garage')) { ctx.strokeStyle = '#8b7f6a'; ctx.lineWidth = Math.max(1.5, cs * .03); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); continue; }
      ctx.strokeStyle = '#3f372c'; ctx.lineWidth = wallW; ctx.lineCap = 'square'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.lineCap = 'butt';
      const w = !nt && D.win[`${r},${c},${s}`];
      if (w) { const ww = O.win[w].w / E.CELL, mx = (x1 + x2) / 2, my = (y1 + y2) / 2, hx = (x2 - x1) * ww / 2, hy = (y2 - y1) * ww / 2;
        ctx.strokeStyle = '#fff'; ctx.lineWidth = wallW + 1; ctx.beginPath(); ctx.moveTo(mx - hx, my - hy); ctx.lineTo(mx + hx, my + hy); ctx.stroke();
        ctx.strokeStyle = w === 'door' ? '#2c7fc7' : '#58b4ef'; ctx.lineWidth = wallW * .55; ctx.beginPath(); ctx.moveTo(mx - hx, my - hy); ctx.lineTo(mx + hx, my + hy); ctx.stroke();
        if (w === 'door') { ctx.fillStyle = '#2c7fc7'; ctx.font = `800 ${cs * .16}px Outfit`; ctx.textAlign = 'center'; const nx = dc * cs * .2, ny = dr * cs * .2; ctx.fillText('DOOR', mx + nx, my + ny + cs * .05); } }
    }
  });
  // room labels (one per connected group)
  const seen = new Set();
  cells.forEach(cell => {
    const k0 = key(cell.r, cell.c); if (seen.has(k0)) return;
    const grp = [], st = [cell]; seen.add(k0);
    while (st.length) { const q = st.pop(); grp.push(q); for (const s in SIDE) { const [dr, dc] = SIDE[s], nk = key(q.r + dr, q.c + dc); if (!seen.has(nk) && D.cells[nk] === cell.t) { seen.add(nk); st.push({r: q.r + dr, c: q.c + dc, t: cell.t}); } } }
    const mr = grp.reduce((a, g) => a + g.r, 0) / grp.length, mc = grp.reduce((a, g) => a + g.c, 0) / grp.length;
    const best = grp.reduce((b, g) => Math.hypot(g.r - mr, g.c - mc) < Math.hypot(b.r - mr, b.c - mc) ? g : b, grp[0]);
    const lx = grp.some(g => g.r === best.r && g.c === best.c) ? X(mc + .5) : X(best.c + .5), ly = Y(mr + .5);
    ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.font = `${cs * .34}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`; ctx.fillText(O.rooms[cell.t].icon, lx, ly);
    ctx.fillStyle = '#3f372c'; ctx.font = `700 ${Math.max(9, cs * .17)}px Outfit, sans-serif`; ctx.fillText(O.rooms[cell.t].label, lx, ly + cs * .27);
  });
  // tall yard items on top (trees, pergolas, patios)
  yard.forEach(({r, c, y}) => {
    const x = X(c) + cs / 2, yy = Y(r) + cs / 2;
    if (y === 'pergola' || y === 'patio') {
      ctx.fillStyle = y === 'patio' ? 'rgba(150,140,125,.85)' : 'rgba(0,0,0,0)'; ctx.fillRect(X(c) + 2, Y(r) + 2, cs - 4, cs - 4);
      ctx.strokeStyle = '#8b5e34'; ctx.lineWidth = Math.max(2, cs * .05);
      if (y === 'pergola') { for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(X(c) + cs * (.1 + i * .2), Y(r) + cs * .08); ctx.lineTo(X(c) + cs * (.1 + i * .2), Y(r) + cs * .92); ctx.stroke(); }
        ctx.fillStyle = 'rgba(95,160,70,.75)'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(X(c) + cs * (.2 + (i * .37 % .7)), Y(r) + cs * (.2 + (i * .23 % .65)), cs * .12, 0, 7); ctx.fill(); } }
      else { ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; for (let i = -2; i < 4; i++) { ctx.beginPath(); ctx.moveTo(X(c) + i * cs / 3, Y(r) + cs); ctx.lineTo(X(c) + (i + 2) * cs / 3, Y(r)); ctx.stroke(); } ctx.strokeStyle = '#6e665b'; ctx.lineWidth = 2; ctx.strokeRect(X(c) + 2, Y(r) + 2, cs - 4, cs - 4); }
    }
    if (y === 'tree_d' || y === 'tree_e') {
      ctx.fillStyle = 'rgba(40,60,30,.25)'; ctx.beginPath(); ctx.ellipse(x + cs * .1, yy + cs * .1, cs * .62, cs * .55, 0, 0, 7); ctx.fill();
      if (y === 'tree_d') { const g = ctx.createRadialGradient(x - cs * .2, yy - cs * .2, cs * .1, x, yy, cs * .65); g.addColorStop(0, '#a6d97c'); g.addColorStop(1, '#5b9b43'); ctx.fillStyle = g;
        ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; ctx.arc(x + Math.cos(a) * cs * .32, yy + Math.sin(a) * cs * .32, cs * .3, 0, 7); } ctx.fill(); }
      else { ctx.fillStyle = '#2f6b45'; ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, rad = i % 2 ? cs * .3 : cs * .55; ctx.lineTo(x + Math.cos(a) * rad, yy + Math.sin(a) * rad); } ctx.closePath(); ctx.fill(); ctx.fillStyle = '#3f8a5a'; ctx.beginPath(); ctx.arc(x, yy, cs * .2, 0, 7); ctx.fill(); }
    }
  });
  // compass + sun direction
  const rad = cs * .78, ccx = X(LC) - rad - cs * .15, ccy = Y(0) + rad + cs * .15, ang = -D.rot * Math.PI / 180;
  ctx.fillStyle = 'rgba(255,253,248,.92)'; ctx.beginPath(); ctx.arc(ccx, ccy, rad, 0, 7); ctx.fill(); ctx.strokeStyle = '#c9bfa8'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.save(); ctx.translate(ccx, ccy); ctx.rotate(ang);
  ctx.fillStyle = '#c8643a'; ctx.beginPath(); ctx.moveTo(0, -rad * .78); ctx.lineTo(rad * .2, 0); ctx.lineTo(-rad * .2, 0); ctx.fill();
  ctx.fillStyle = '#9a9384'; ctx.beginPath(); ctx.moveTo(0, rad * .78); ctx.lineTo(rad * .2, 0); ctx.lineTo(-rad * .2, 0); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = `800 ${rad * .3}px Outfit`; ctx.textAlign = 'center'; ctx.fillText('N', 0, -rad * .2);
  ctx.restore();
  // sun hint toward north (the midday sun is in the northern sky)
  const sx = ccx + Math.sin(ang) * rad * 1.35, sy = ccy - Math.cos(ang) * rad * 1.35;
  if (sx > 0 && sy > 0) { ctx.font = `${rad * .5}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`; ctx.fillStyle = '#000'; ctx.fillText('☀️', sx, sy + rad * .18); }
  // hover
  if (hover) {
    ctx.strokeStyle = '#f0a92a'; ctx.lineWidth = Math.max(3, cs * .07);
    if (hover.edge) { const {r, c, s} = hover.edge; const [x1, y1, x2, y2] = s === 'N' ? [X(c), Y(r), X(c + 1), Y(r)] : s === 'S' ? [X(c), Y(r + 1), X(c + 1), Y(r + 1)] : s === 'W' ? [X(c), Y(r), X(c), Y(r + 1)] : [X(c + 1), Y(r), X(c + 1), Y(r + 1)]; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
    else if (hover.cell) { ctx.lineWidth = 2.5; ctx.strokeRect(X(hover.cell.c) + 1, Y(hover.cell.r) + 1, cs - 2, cs - 2); }
  }
  // scale
  if (!opts.noScale) { ctx.fillStyle = '#2b2a24'; ctx.fillRect(X(0) + 6, Y(LR) - 12, cs, 3); ctx.font = `700 ${Math.max(9, cs * .17)}px Outfit`; ctx.textAlign = 'left'; ctx.fillText('3 m', X(0) + 8 + cs, Y(LR) - 8); }
  ctx.restore();
}
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

/* ---------- editor ---------- */
let canvas, ctx, L, hover = null, api;
function init(cv, a) {
  canvas = cv; ctx = cv.getContext('2d'); api = a;
  const resize = () => { const W = canvas.parentElement.clientWidth; if (W < 80) return; const dpr = window.devicePixelRatio || 1; L = layout(W); canvas.width = W * dpr; canvas.height = L.H * dpr; canvas.style.height = L.H + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); render(); };
  new ResizeObserver(resize).observe(canvas.parentElement); resize();
  let painting = false, lastK = null;
  const pos = ev => { const r = canvas.getBoundingClientRect(); return [(ev.clientX - r.left - L.ox) / L.cs, (ev.clientY - r.top - L.oy) / L.cs]; };
  const target = ev => {
    if (!L) return null;
    const [fx, fy] = pos(ev), c = Math.floor(fx), r = Math.floor(fy), tool = api.tool();
    if (r < 0 || c < 0 || r >= LR || c >= LC) return null;
    if (tool.kind === 'win') {
      const D = api.D(), u = fx - c, v = fy - r, d = {N: v, S: 1 - v, W: u, E: 1 - u};
      const order = Object.keys(d).sort((a, b) => d[a] - d[b]);
      for (const s of order.slice(0, 2)) {
        if (exterior(D, r, c, s)) return {edge: {r, c, s}};
        const [dr, dc] = SIDE[s]; if (exterior(D, r + dr, c + dc, OPP[s])) return {edge: {r: r + dr, c: c + dc, s: OPP[s]}};
      }
      return {cell: {r, c}, bad: true};
    }
    return {cell: {r, c}};
  };
  const apply = (t, first) => {
    if (!t) return;
    const D = api.D(), tool = api.tool();
    if (tool.kind === 'win') {
      if (!t.edge) { if (first) api.say('🪟 Click on an OUTSIDE wall of a room (not the garage) to add a window.'); return; }
      const k = `${t.edge.r},${t.edge.c},${t.edge.s}`;
      if (tool.v === 'none' || (first && D.win[k] === tool.v)) delete D.win[k]; else D.win[k] = tool.v;
      api.changed(); return;
    }
    const k = key(t.cell.r, t.cell.c); if (!first && k === lastK) return; lastK = k;
    if (tool.kind === 'room') { D.cells[k] = tool.v; delete D.yard[k]; }
    else if (tool.kind === 'yard') { if (D.cells[k]) { if (first) api.say('That spot is inside the house. Outdoor items go on the yard.'); return; } if (tool.v === 'lawn') delete D.yard[k]; else D.yard[k] = tool.v; }
    else if (tool.kind === 'erase') { if (D.cells[k]) delete D.cells[k]; else delete D.yard[k]; }
    cleanWindows(D); api.changed();
  };
  canvas.addEventListener('pointerdown', ev => { ev.preventDefault(); api.snapshot(); painting = true; lastK = null; try { canvas.setPointerCapture(ev.pointerId); } catch (e) {} apply(target(ev), true); });
  canvas.addEventListener('pointermove', ev => { const t = target(ev); hover = t; if (painting && api.tool().kind !== 'win') apply(t, false); render(); });
  const stop = () => { painting = false; lastK = null; };
  canvas.addEventListener('pointerup', stop); canvas.addEventListener('pointercancel', stop);
  canvas.addEventListener('pointerleave', () => { hover = null; render(); });
}
function render() { if (!ctx || !L) return; const D = api.D(); ctx.clearRect(0, 0, canvas.width, canvas.height); draw(ctx, D, L, hover); }
/* high resolution image for sharing */
function image(D, W) {
  const cv = document.createElement('canvas'), Lx = layout(W); cv.width = W; cv.height = Lx.H; draw(cv.getContext('2d'), D, Lx, null); return cv;
}
window.PLAN = {init, render, image, cleanWindows, exterior, DIRS};
})();
