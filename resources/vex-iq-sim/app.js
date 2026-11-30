/* VEX IQ Practice Field: app (UI, field drawing, running code) */
(function () {
'use strict';
const {Sim, ROBOTS, FW, FH, TILE, RAD, rectPoly} = IQSIM;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const KEY = 'vexiq-practice-v1';
const COLORS = {red: '#e5484d', blue: '#3e8ef7', green: '#30a46c', yellow: '#f5c518', purple: '#8e4ec6'};

/* ---------- practice fields ---------- */
const T = (x, y, n) => ({kind: 'target', x, y, r: 70, n});
const BALL = (x, y, color) => ({kind: 'piece', shape: 'ball', x, y, r: 40, color});
const CUBE = (x, y, color) => ({kind: 'piece', shape: 'cube', x, y, r: 38, color});
const ZONE = (x, y, w, h, color, label) => ({kind: 'zone', x, y, w, h, color, label});
const WALL = (x, y, w, h) => ({kind: 'wall', x, y, w, h});
/* ---------- this season: Level Up (layout read from the official field picture; positions approximate) ---------- */
const BAG = (tx, ty, color) => ({kind: 'piece', shape: 'bag', x: tx * TILE, y: ty * TILE, r: 45, color});
const GOAL = (level, color, x, y, w, h, solid) => ({kind: 'goal', level, color, shape: 'rect', x, y, w, h, solid: !!solid, arm: [0, 40, 100, 170, 250][level]});
const FUNNEL = (x, y) => ({kind: 'goal', level: 4, color: 'any', shape: 'circle', x, y, r: 150, arm: 250});
const POST = (x, y) => ({kind: 'post', x, y, r: 100});
const LEVELUP = {
  name: '🏆 Level Up (2026–27 season)', season: true, carry: 1,
  desc: 'Score bean bags in goals: floor 1 · L1 3 · L2 6 · L3 12 · L4 16 points. Raise the arm high enough BEFORE releasing (the needed arm position is shown on each goal). One bag at a time!',
  start: {x: 500, y: 1250, a: 0},
  items: [
    // floor goals along the side walls (between the coloured line and the wall)
    GOAL(0, 'red', 0, 380, 183, 960), GOAL(0, 'blue', 0, 1340, 183, 489), GOAL(0, 'red', FW - 183, 0, 183, 300), GOAL(0, 'blue', FW - 183, 300, 183, 1149),
    // stepped goals in opposite corners
    GOAL(1, 'red', 0, 0, 610, 380, true), GOAL(2, 'red', 0, 0, 430, 270), GOAL(3, 'red', 0, 0, 250, 160),
    GOAL(1, 'blue', FW - 610, FH - 380, 610, 380, true), GOAL(2, 'blue', FW - 430, FH - 270, 430, 270), GOAL(3, 'blue', FW - 250, FH - 160, 250, 160),
    // centre posts, the two L4 funnels on top of two of them, and the long yellow barriers
    POST(914, 731), POST(1524, 731), POST(914, 1097), POST(1524, 1097), FUNNEL(914, 731), FUNNEL(1524, 1097),
    Object.assign({kind: 'wall', x: 884, y: 0, w: 60, h: 631}, {yellow: true}), Object.assign({kind: 'wall', x: 1494, y: 1197, w: 60, h: 632}, {yellow: true}),
    // bean bags
    ...[[2.5, .5], [1.4, 1.5], [1.3, 2.4], [2.6, 2.4], [1.2, 3.4], [1.6, 5.2], [2.7, 5.2], [4.0, 2.4]].map(([x, y]) => BAG(x, y, 'blue')),
    ...[[5.5, 5.5], [6.6, 4.5], [6.7, 3.6], [5.4, 3.6], [6.8, 2.6], [6.4, .8], [5.3, .8], [4.0, 3.6]].map(([x, y]) => BAG(x, y, 'red')),
    ...[[3.6, 2.4], [4.4, 2.4], [3.6, 3.6], [4.4, 3.6]].map(([x, y]) => BAG(x, y, 'yellow'))
  ]
};
const FIELDS = {
  levelup: LEVELUP,
  empty: {name: 'Empty practice field', desc: 'A blank 8 × 6 ft field. Use ✏️ Edit to add your own targets, pieces and walls.', start: {x: 450, y: FH / 2, a: 0}, items: []},
  targets: {name: 'Challenge 1: Target practice', desc: 'Drive over all 3 targets. Plan each distance and turn with the 📏 measuring tool.', start: {x: 350, y: 1450, a: 0},
    items: [T(1050, 1450, 1), T(1050, 700, 2), T(1900, 400, 3)]},
  square: {name: 'Challenge 2: The perfect square', desc: 'Drive a 600 mm square and finish back at the start. Use a repeat block!', start: {x: 700, y: 1300, a: 0},
    items: [T(1300, 1300, 1), T(1300, 700, 2), T(700, 700, 3), T(700, 1300, 4)]},
  push: {name: 'Challenge 3: Push to the zone', desc: 'Push all 3 cubes into the green zone.', start: {x: 350, y: FH / 2, a: 0},
    items: [CUBE(900, 600, 'blue'), CUBE(900, 914, 'red'), CUBE(900, 1230, 'blue'), ZONE(1830, 300, 600, 1230, 'green', 'GOAL')]},
  slalom: {name: 'Challenge 4: Slalom', desc: 'Weave between the pillars without touching them, then stop on the finish.', start: {x: 300, y: 450, a: 0},
    items: [WALL(700, 0, 120, 1100), WALL(1250, 730, 120, 1100), WALL(1800, 0, 120, 1100), T(2200, 1500, 1)]},
  pickup: {name: 'Challenge 5: Pick and place', desc: 'Use the claw or intake to move each ball into the zone of the same colour.', start: {x: 450, y: FH / 2, a: 0},
    items: [BALL(1200, 500, 'red'), BALL(1200, 1330, 'blue'), BALL(1600, 914, 'red'), ZONE(2030, 100, 400, 600, 'red', 'RED'), ZONE(2030, 1130, 400, 600, 'blue', 'BLUE')]},
  sensors: {name: 'Challenge 6: Stop at the wall', desc: 'Use the distance sensor: drive until you are 150 mm from the wall, then stop. No measuring allowed!', start: {x: 400, y: FH / 2, a: 0},
    items: [WALL(1900, 500, 140, 830), T(1660, FH / 2, 1)]}
};

/* ---------- state ---------- */
let saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })();
const sim = new Sim();
let robotCfg = saved.robot || JSON.parse(JSON.stringify(ROBOTS.clawbot));
sim.calib = saved.calib || {dist: 1, turn: 1};
let fieldKey = saved.fieldKey || 'levelup', customField = saved.customField || null;
let mode = 'run', running = false, api = null, speed = 1, matchTimer = !!saved.match, resetOnRun = saved.resetOnRun !== false, runStart = 0, endMsg = '', warnings = [];
let sel = null, drag = null, measure = null, keys = {};
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify({ws: Blockly.serialization.workspaces.save(ws), robot: robotCfg, calib: sim.calib, fieldKey, customField, match: matchTimer, resetOnRun, colourRule: sim.colourRule})); } catch (e) {} };
const currentField = () => fieldKey === 'custom' && customField ? customField : FIELDS[fieldKey] || FIELDS.empty;

/* ---------- Blockly workspace ---------- */
IQBLOCKS.setRobot(robotCfg);
const ws = Blockly.inject('blockly', {
  toolbox: IQBLOCKS.TOOLBOX, renderer: 'zelos', trashcan: true, sounds: false, media: 'https://unpkg.com/blockly@10.4.3/media/',
  zoom: {controls: true, wheel: true, startScale: .72, maxScale: 1.6, minScale: .35},
  move: {scrollbars: true, drag: true, wheel: false}, grid: {spacing: 40, length: 2, colour: '#e3e8f0', snap: false},
  theme: Blockly.Theme.defineTheme('iqTheme', {base: Blockly.Themes.Classic, componentStyles: {workspaceBackgroundColour: '#f9fafc', toolboxBackgroundColour: '#ffffff', toolboxForegroundColour: '#33415c', flyoutBackgroundColour: '#f2f4f8', flyoutOpacity: 1, scrollbarColour: '#c9d1de'}, fontStyle: {family: 'Inter, system-ui, sans-serif', weight: '600', size: 11}})
});
function starter() {
  return {blocks: {languageVersion: 0, blocks: [{type: 'iq_start', x: 40, y: 40, next: {block: {type: 'iq_drive_for', fields: {DIR: 'fwd', UNITS: 'mm', WAIT: 'wait'}, inputs: {DIST: {shadow: {type: 'math_number', fields: {NUM: 150}}}},
    next: {block: {type: 'iq_turn_for', fields: {DIR: 'left', WAIT: 'wait'}, inputs: {DEG: {shadow: {type: 'math_number', fields: {NUM: 90}}}},
      next: {block: {type: 'iq_drive_for', fields: {DIR: 'fwd', UNITS: 'mm', WAIT: 'wait'}, inputs: {DIST: {shadow: {type: 'math_number', fields: {NUM: 300}}}},
        next: {block: {type: 'iq_print', fields: {NL: 'nl'}, inputs: {TEXT: {shadow: {type: 'text', fields: {TEXT: 'Hello Level Up!'}}}}}}}}}}}}}]}};
}
try { Blockly.serialization.workspaces.load(saved.ws || starter(), ws); } catch (e) { Blockly.serialization.workspaces.load(starter(), ws); }
let saveT = null; ws.addChangeListener(e => { if (e.isUiEvent) return; clearTimeout(saveT); saveT = setTimeout(persist, 400); });
window.addEventListener('resize', () => Blockly.svgResize(ws));

/* ---------- field canvas ---------- */
const cv = $('#field'), ctx = cv.getContext('2d');
let VIEW = {s: 1, ox: 0, oy: 0, W: 0, H: 0};
const BORDER = 70;
function resizeCanvas() {
  const W = cv.parentElement.clientWidth; if (W < 50) return;
  const H = W * (FH + BORDER * 2) / (FW + BORDER * 2), dpr = window.devicePixelRatio || 1;
  cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px';
  VIEW = {s: W / (FW + BORDER * 2), ox: BORDER, oy: BORDER, W, H, dpr}; draw();
}
new ResizeObserver(resizeCanvas).observe(cv.parentElement);
const toField = ev => { const r = cv.getBoundingClientRect(); return [(ev.clientX - r.left) / VIEW.s - VIEW.ox, (ev.clientY - r.top) / VIEW.s - VIEW.oy]; };

function draw() {
  const {s, ox, oy, dpr} = VIEW; if (!dpr) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, VIEW.W, VIEW.H);
  ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * s * ox, dpr * s * oy);
  const px = 1 / s;
  // walls of the field
  ctx.fillStyle = '#2a2f3a'; ctx.fillRect(-BORDER, -BORDER, FW + BORDER * 2, FH + BORDER * 2);
  ctx.fillStyle = '#d7dbe2'; ctx.fillRect(-14, -14, FW + 28, FH + 28);
  // foam tiles
  for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { ctx.fillStyle = (i + j) % 2 ? '#4a5160' : '#4f5767'; ctx.fillRect(i * TILE, j * TILE, TILE, TILE); }
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2 * px;
  for (let i = 0; i <= 8; i++) { ctx.beginPath(); ctx.moveTo(i * TILE, 0); ctx.lineTo(i * TILE, FH); ctx.stroke(); }
  for (let j = 0; j <= 6; j++) { ctx.beginPath(); ctx.moveTo(0, j * TILE); ctx.lineTo(FW, j * TILE); ctx.stroke(); }
  // zones
  for (const it of sim.items) if (it.kind === 'zone') {
    const c = COLORS[it.color] || '#30a46c'; ctx.fillStyle = c + '38'; ctx.fillRect(it.x, it.y, it.w, it.h);
    ctx.strokeStyle = c; ctx.lineWidth = 4 * px; ctx.setLineDash([14 * px, 8 * px]); ctx.strokeRect(it.x, it.y, it.w, it.h); ctx.setLineDash([]);
    if (it.label) { ctx.fillStyle = c; ctx.font = `800 ${Math.min(90, it.w / 4)}px Inter, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalAlpha = .55; ctx.fillText(it.label, it.x + it.w / 2, it.y + it.h / 2); ctx.globalAlpha = 1; }
  }
  // targets
  for (const it of sim.items) if (it.kind === 'target') {
    const R = it.r || 70; ctx.lineWidth = 6 * px;
    [1, .62, .28].forEach((k, i) => { ctx.beginPath(); ctx.arc(it.x, it.y, R * k, 0, 7); ctx.fillStyle = it.hit ? (i % 2 ? '#0d3d22' : '#30a46c') : (i % 2 ? '#fff' : '#e5484d'); ctx.fill(); });
    ctx.fillStyle = '#fff'; ctx.font = `800 ${R * .55}px Inter, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (it.n) { ctx.fillStyle = it.hit ? '#fff' : '#111'; ctx.fillText(it.hit ? '✓' : it.n, it.x, it.y + R * 1.45 > FH ? it.y - R * 1.4 : it.y + R * 1.45); }
  }
  // floor goals and raised goals
  const AC = c => c === 'red' ? '#e5484d' : c === 'blue' ? '#3e8ef7' : '#f5c518';
  for (const g of sim.items) if (g.kind === 'goal' && g.level === 0) { ctx.fillStyle = AC(g.color) + '30'; ctx.fillRect(g.x, g.y, g.w, g.h); ctx.fillStyle = AC(g.color); const inner = g.x < FW / 2 ? g.x + g.w - 10 : g.x; ctx.fillRect(inner, g.y, 10, g.h);
    ctx.save(); ctx.translate(g.x + g.w / 2, g.y + g.h / 2); ctx.rotate(-Math.PI / 2); ctx.fillStyle = AC(g.color); ctx.globalAlpha = .7; ctx.font = '800 44px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; if (g.h > 280) ctx.fillText('FLOOR 1', 0, 0); ctx.restore(); }
  for (const g of sim.items.filter(i => i.kind === 'goal' && i.shape === 'rect' && i.level >= 1).sort((a, b) => a.level - b.level)) {
    ctx.fillStyle = ['', '#3a3f4b', '#2f333d', '#24272f'][g.level]; ctx.fillRect(g.x, g.y, g.w, g.h);
    ctx.strokeStyle = AC(g.color); ctx.lineWidth = 8; ctx.strokeRect(g.x + 4, g.y + 4, g.w - 8, g.h - 8);
    const near = g.x < FW / 2; ctx.fillStyle = '#fff'; ctx.font = '800 40px Inter'; ctx.textAlign = near ? 'right' : 'left'; ctx.textBaseline = near ? 'bottom' : 'top';
    const lx = near ? g.x + g.w - 16 : g.x + 16, ly = near ? g.y + g.h - 12 : g.y + 12;
    ctx.fillText(`L${g.level}`, lx, ly); ctx.font = '700 24px Inter'; ctx.fillStyle = '#ffd60a'; ctx.fillText(`arm ≥ ${g.arm}°`, lx, near ? ly - 42 : ly + 44);
  }
  for (const p of sim.items) if (p.kind === 'post') { ctx.fillStyle = '#1b1d22'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); ctx.fillStyle = '#f5c518'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * .38, 0, 7); ctx.fill(); }
  for (const g of sim.items) if (g.kind === 'goal' && g.shape === 'circle') {
    ctx.strokeStyle = '#111'; ctx.lineWidth = 26; ctx.beginPath(); for (let k = 0; k <= 8; k++) { const a = k / 8 * Math.PI * 2 + Math.PI / 8; ctx[k ? 'lineTo' : 'moveTo'](g.x + Math.cos(a) * g.r, g.y + Math.sin(a) * g.r); } ctx.stroke();
    ctx.strokeStyle = '#d8dce3'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '800 34px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('L4', g.x, g.y - g.r - 34); ctx.font = '700 22px Inter'; ctx.fillStyle = '#ffd60a'; ctx.fillText(`arm ≥ ${g.arm}°`, g.x, g.y + g.r + 30);
  }
  // obstacles
  for (const it of sim.items) if (it.kind === 'wall' && it.yellow) { ctx.fillStyle = '#f5c518'; ctx.fillRect(it.x, it.y, it.w, it.h); ctx.strokeStyle = '#9c7d00'; ctx.lineWidth = 4 * px; ctx.strokeRect(it.x, it.y, it.w, it.h); }
  for (const it of sim.items) if (it.kind === 'wall' && !it.yellow) {
    ctx.fillStyle = '#b8bfcc'; ctx.fillRect(it.x, it.y, it.w, it.h); ctx.strokeStyle = '#7c8596'; ctx.lineWidth = 4 * px; ctx.strokeRect(it.x, it.y, it.w, it.h);
    ctx.save(); ctx.beginPath(); ctx.rect(it.x, it.y, it.w, it.h); ctx.clip(); ctx.strokeStyle = 'rgba(80,90,110,.35)'; ctx.lineWidth = 6 * px;
    for (let k = -it.h; k < it.w; k += 40) { ctx.beginPath(); ctx.moveTo(it.x + k, it.y + it.h); ctx.lineTo(it.x + k + it.h, it.y); ctx.stroke(); } ctx.restore();
  }
  // trail
  if (sim.trail.length > 1) { ctx.strokeStyle = 'rgba(56,225,255,.75)'; ctx.lineWidth = 6 * px; ctx.setLineDash([16 * px, 10 * px]); ctx.beginPath(); sim.trail.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.lineTo(sim.r.x, sim.r.y); ctx.stroke(); ctx.setLineDash([]); }
  // start position ghost
  const st = sim.field.start;
  ctx.save(); ctx.translate(st.x, st.y); ctx.rotate(st.a * RAD); ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 3 * px; ctx.setLineDash([10 * px, 8 * px]);
  ctx.strokeRect(-robotCfg.length / 2, -robotCfg.width / 2, robotCfg.length, robotCfg.width); ctx.setLineDash([]); ctx.restore();
  // pieces
  for (const it of sim.items) if (it.kind === 'piece') drawPiece(it);
  // distance sensor beam
  const dsn = (robotCfg.sensors || []).some(x => x.type === 'distance');
  if (dsn && $('#beam').checked) { const q = sim.ray(2000); ctx.strokeStyle = 'rgba(255,70,70,.8)'; ctx.lineWidth = 3 * px; ctx.setLineDash([8 * px, 6 * px]); ctx.beginPath(); ctx.moveTo(q.ox, q.oy); ctx.lineTo(q.ox + Math.cos(sim.r.a) * q.d, q.oy + Math.sin(sim.r.a) * q.d); ctx.stroke(); ctx.setLineDash([]);
    if (q.what) { ctx.fillStyle = '#ff4646'; ctx.beginPath(); ctx.arc(q.ox + Math.cos(sim.r.a) * q.d, q.oy + Math.sin(sim.r.a) * q.d, 12, 0, 7); ctx.fill(); } }
  drawRobot();
  sim.r.held.forEach(drawPiece);
  // selection / measuring
  if (mode === 'edit' && sel) { const b = bounds(sel); ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 5 * px; ctx.setLineDash([12 * px, 8 * px]); ctx.strokeRect(b.x - 10, b.y - 10, b.w + 20, b.h + 20); ctx.setLineDash([]);
    if (sel.kind === 'zone' || sel.kind === 'wall') { ctx.fillStyle = '#ffd60a'; ctx.fillRect(sel.x + sel.w - 18, sel.y + sel.h - 18, 36, 36); }
    if (sel === 'start') { const h = startHandle(); ctx.fillStyle = '#ffd60a'; ctx.beginPath(); ctx.arc(h[0], h[1], 26, 0, 7); ctx.fill(); ctx.fillStyle = '#111'; ctx.font = '800 32px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('↻', h[0], h[1] + 2); } }
  if (measure) drawMeasure();
}
function drawPiece(it) {
  const c = COLORS[it.color] || '#888';
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.arc(it.x + 6, it.y + 8, it.r, 0, 7); ctx.fill();
  if (it.shape === 'bag') {
    ctx.save(); ctx.translate(it.x, it.y); ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-51, -38, 102, 76, 16) : ctx.rect(-51, -38, 102, 76); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-22, 10); ctx.lineTo(0, -12); ctx.lineTo(22, 10); ctx.stroke();
    if (it.scored) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.strokeRect(-55, -42, 110, 84); ctx.fillStyle = '#fff'; ctx.font = '800 30px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('L' + it.scored.level, 0, 56); }
    ctx.restore(); return;
  }
  if (it.shape === 'cube') { ctx.fillStyle = c; const r = it.r; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(it.x - r, it.y - r, r * 2, r * 2, 10) : ctx.rect(it.x - r, it.y - r, r * 2, r * 2); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 4; ctx.strokeRect(it.x - r * .55, it.y - r * .55, r * 1.1, r * 1.1); }
  else { const g = ctx.createRadialGradient(it.x - it.r * .35, it.y - it.r * .35, 2, it.x, it.y, it.r); g.addColorStop(0, '#fff'); g.addColorStop(.25, c); g.addColorStop(1, c); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(it.x, it.y, it.r, 0, 7); ctx.fill(); }
}
function drawRobot() {
  const r = sim.r, L = robotCfg.length, W = robotCfg.width;
  ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.a);
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(-L / 2 + 8, -W / 2 + 10, L, W);
  // wheels
  ctx.fillStyle = '#16181d'; const wl = Math.min(90, L * .35), wt = 26;
  [[-L * .28, -W / 2 - 4], [L * .28, -W / 2 - 4], [-L * .28, W / 2 + 4], [L * .28, W / 2 + 4]].forEach(([x, y]) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - wl / 2, y - wt / 2, wl, wt, 8) : ctx.rect(x - wl / 2, y - wt / 2, wl, wt); ctx.fill(); });
  // chassis
  ctx.fillStyle = robotCfg.colour || '#f2f2f2'; ctx.strokeStyle = r.bumped ? '#ff4646' : '#1c2a4a'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-L / 2, -W / 2, L, W, 16) : ctx.rect(-L / 2, -W / 2, L, W); ctx.fill(); ctx.stroke();
  // brain
  ctx.fillStyle = '#1c2a4a'; ctx.fillRect(-L * .3, -W * .28, L * .42, W * .56); ctx.fillStyle = '#4fd1ff'; ctx.fillRect(-L * .25, -W * .2, L * .3, W * .4);
  // front arrow
  ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.moveTo(L / 2 - 6, 0); ctx.lineTo(L / 2 - 44, -24); ctx.lineTo(L / 2 - 44, 24); ctx.closePath(); ctx.fill();
  // mechanisms
  for (const n in sim.motors) { const m = sim.motors[n], t = m.cfg.type;
    if (t === 'arm') { const lift = Math.max(0, Math.min(1, m.pos / 300)); ctx.fillStyle = `rgba(255,122,26,${.5 + lift * .5})`; ctx.fillRect(-L * .05, -10, L * .55 + lift * 30, 20); ctx.fillStyle = '#fff'; ctx.font = '700 26px Inter'; ctx.textAlign = 'left'; ctx.fillText('↑' + Math.round(lift * 100) + '%', -L * .05, -18); }
    if (t === 'claw') { const open = 1 - Math.max(0, Math.min(1, m.pos / 90)); ctx.strokeStyle = '#ffb000'; ctx.lineWidth = 12; ctx.lineCap = 'round';
      [-1, 1].forEach(sgn => { ctx.beginPath(); ctx.moveTo(L / 2, sgn * 30); ctx.lineTo(L / 2 + 70, sgn * (14 + open * 46)); ctx.stroke(); }); ctx.lineCap = 'butt'; }
    if (t === 'intake') { ctx.fillStyle = m.mode === 'spin' || m.mode === 'spinFor' ? '#3e8ef7' : '#6b7a99'; [-1, 1].forEach(sgn => { ctx.beginPath(); ctx.arc(L / 2 + 6, sgn * W * .3, 26, 0, 7); ctx.fill(); }); } }
  ctx.restore();
}
function drawMeasure() {
  const {a, b} = measure, px = 1 / VIEW.s, d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 5 * px; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
  [a, b].forEach(p => { ctx.fillStyle = '#ffd60a'; ctx.beginPath(); ctx.arc(p[0], p[1], 12, 0, 7); ctx.fill(); });
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) / RAD;
  let turn = ((ang - sim.r.a / RAD) % 360 + 540) % 360 - 180;
  const lines = [`${Math.round(d)} mm  ·  ${(d / 25.4).toFixed(1)} in`];
  const fromRobot = Math.hypot(a[0] - sim.r.x, a[1] - sim.r.y) < 120;
  lines.push(fromRobot ? `From the robot: turn ${turn >= 0 ? 'right' : 'left'} ${Math.abs(Math.round(turn))}°, then drive ${Math.round(d)} mm` : `Angle from the robot's direction: ${turn >= 0 ? 'right' : 'left'} ${Math.abs(Math.round(turn))}°`);
  if (fromRobot) lines.push(`(that puts the robot's MIDDLE there. Stop ${Math.round(robotCfg.length / 2)} mm early to touch it with the front)`);
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, fs = 15 * px;
  ctx.font = `800 ${fs}px Inter, sans-serif`; const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + 24 * px;
  const bx = Math.max(10, Math.min(FW - w - 10, mx - w / 2)), by = Math.max(10, my - 70 * px);
  ctx.fillStyle = 'rgba(15,20,30,.9)'; ctx.fillRect(bx, by, w, (lines.length * 20 + 14) * px);
  ctx.fillStyle = '#ffd60a'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; lines.forEach((l, i) => { ctx.fillStyle = i ? '#fff' : '#ffd60a'; ctx.fillText(l, bx + 12 * px, by + (8 + i * 20) * px); });
}

/* ---------- running student code ---------- */
const drain = (() => { const ch = new MessageChannel(), q = []; ch.port1.onmessage = () => q.shift()(); return () => new Promise(r => { q.push(r); ch.port2.postMessage(0); }); })();
function msg(html, kind) { const el = $('#msg'); el.className = 'msg ' + (kind || ''); el.innerHTML = html; el.classList.toggle('hidden', !html); }
function warn(t) { if (!warnings.includes(t)) { warnings.push(t); msg('⚠️ ' + warnings.map(esc).join('<br>⚠️ '), 'warn'); } }
async function run() {
  if (running) stop(true);
  if (mode !== 'run') setMode('run');
  if (resetOnRun) sim.reset();
  warnings = []; msg('');
  sim.screen = {rows: [''], row: 0}; renderScreen();
  let prog;
  try { prog = IQBLOCKS.compile(ws); } catch (e) { msg('😕 Something in the blocks couldn\'t be read: ' + esc(e.message), 'bad'); return; }
  if (!prog.count) { msg('🟡 Add a <b>when started</b> block (from <b>Events</b>) and attach your code under it.', 'warn'); return; }
  const AsyncFn = Object.getPrototypeOf(async function () {}).constructor;
  let fn; try { fn = new AsyncFn('api', prog.code); } catch (e) { msg('😕 Code error: ' + esc(e.message), 'bad'); return; }
  api = sim.makeApi(renderScreen, warn);
  running = true; endMsg = ''; runStart = sim.t; sim.resetTimer = 0; sim.timer0 = sim.t; setRunUI();
  const myApi = api;
  fn(myApi).then(() => { if (api === myApi) api.done = true; }).catch(e => { if (api !== myApi) return; if (e && e.stop) { api.done = true; return; } running = false; sim.stopAll(myApi); setRunUI(); msg('😕 ' + esc(e && e.message ? e.message : e), 'bad'); });
}
function stop(silent) {
  if (api) sim.stopAll(api);
  running = false; api = null; sim.manual = null; setRunUI();
  if (!silent) msg(`⏹ Stopped at ${(sim.t - runStart).toFixed(1)} s.`, 'info');
}
function setRunUI() { $('#runBtn').classList.toggle('hidden', running); $('#stopBtn').classList.toggle('hidden', !running); }
let last = performance.now(), busy = false;
async function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (!busy && (running || mode === 'drive')) {
    busy = true;
    try {
      let steps = Math.round(dt * speed / Sim.SUB);
      if (mode === 'drive') { const up = keys.ArrowUp || keys.w, dn = keys.ArrowDown || keys.s, lf = keys.ArrowLeft || keys.a, rt = keys.ArrowRight || keys.d; sim.manual = {v: (up ? 1 : 0) - (dn ? 1 : 0), w: (rt ? 1 : 0) - (lf ? 1 : 0)};
        for (const n in sim.motors) { const m = sim.motors[n]; const fw = m.cfg.type === 'arm' ? keys.r : keys.e, bw = m.cfg.type === 'arm' ? keys.f : keys.q; if (fw || bw) { m.mode = 'spin'; m.dir = fw ? 1 : -1; m.vel = 80; } else if (m.mode === 'spin') m.mode = 'idle'; } }
      for (let i = 0; i < steps; i++) {
        const woke = sim.tick();
        if (woke && running) { for (let k = 0; k < 3; k++) await drain(); }
        if (running && matchTimer && sim.t - runStart >= 60) { stop(true); msg('⏱ Time\'s up! 60 second match is over.', 'info'); break; }
        if (running && api && api.done && sim.drive.mode === 'idle' && Object.values(sim.motors).every(m => m.mode === 'idle') && Math.abs(sim.r.v) < 1 && Math.abs(sim.r.w) < .5) {
          const t = (sim.t - runStart).toFixed(1); running = false; api = null; setRunUI(); finished(t); break; }
        if (running && sim.t - runStart > 600) { stop(true); msg('⏹ Stopped after 10 minutes.', 'info'); break; }
      }
      if (running && api) { // let waiting loops run at least once per frame
        await drain(); }
    } finally { busy = false; }
  }
  draw(); status();
  requestAnimationFrame(loop);
}
function finished(t) {
  const sc = sim.score();
  let txt = `✅ Program finished in <b>${t} s</b>.`;
  if (sc.targetTotal) txt += ` Targets: <b>${sc.targets}/${sc.targetTotal}</b>${sc.targets === sc.targetTotal ? ' 🎉' : ''}.`;
  if (sc.pts) { const L = sc.pts.byLevel, names = ['Floor', 'L1', 'L2', 'L3', 'L4']; txt += ' 🏆 Score: <b>' + sc.pts.total + (sc.pts.total === 1 ? ' point' : ' points') + '</b>' + (sc.pts.total ? ' (' + L.map((n, i) => n ? names[i] + ' ×' + n : '').filter(Boolean).join(', ') + ')' : '') + '.'; }
  if (sc.hasZones) txt += ` Pieces in zones: <b>${sc.inZone}/${sc.pieces}</b>${sc.inZone === sc.pieces ? ' 🎉' : ''}.`;
  if (sc.hits) txt += ` Hit a wall ${sc.hits} time${sc.hits > 1 ? 's' : ''} 🧱.`;
  if (warnings.length) txt += '<br>⚠️ ' + warnings.map(esc).join('<br>⚠️ ');
  msg(txt, 'good');
}
function status() {
  const r = sim.r, sc = sim.score(), t = running ? sim.t - runStart : null;
  const parts = [`<span>⏱ ${t == null ? '-' : (matchTimer ? Math.max(0, 60 - t).toFixed(1) + ' s left' : t.toFixed(1) + ' s')}</span>`, `<span>🧭 ${sim.heading().toFixed(0)}°</span>`, `<span>📍 ${Math.round(r.x)}, ${Math.round(r.y)} mm</span>`];
  if ((robotCfg.sensors || []).some(s => s.type === 'distance')) { const q = sim.ray(2000); parts.push(`<span>📡 ${q.what ? Math.round(q.d) + ' mm' : 'nothing'}</span>`); }
  if (sc.pts) parts.push('<span class="pts">🏆 ' + sc.pts.total + ' pts</span>');
  const ev = sim.events && sim.events[sim.events.length - 1]; if (ev && sim.t - ev.t < 2.5) parts.push('<span class="' + (ev.bad ? 'bump' : 'pts') + '">' + esc(ev.text) + '</span>');
  if (sc.targetTotal) parts.push(`<span>🎯 ${sc.targets}/${sc.targetTotal}</span>`);
  if (sc.hasZones) parts.push(`<span>📦 ${sc.inZone}/${sc.pieces} in zone</span>`);
  if (r.bumped) parts.push('<span class="bump">🧱 Bump!</span>');
  const h = parts.join(''); if (status.h !== h) { $('#status').innerHTML = h; status.h = h; }
}
function renderScreen() { $('#brain').innerHTML = sim.screen.rows.slice(0, 9).map(r => `<div>${esc(r) || '&nbsp;'}</div>`).join(''); }

/* ---------- modes: run / edit field / measure / drive ---------- */
function setMode(m) {
  if (running && m !== 'run') stop(true);
  if (mode === 'drive' && m !== 'drive') sim.manual = null;
  mode = m; sel = null; measure = null;
  $$('.modebtn').forEach(b => b.classList.toggle('on', b.dataset.m === m));
  $('#editBar').classList.toggle('hidden', m !== 'edit');
  $('#driveHelp').classList.toggle('hidden', m !== 'drive');
  cv.style.cursor = m === 'measure' ? 'crosshair' : m === 'edit' ? 'pointer' : 'default';
  if (m === 'edit') { sim.reset(); msg('✏️ Drag things to move them. Add items with the buttons. Changes save as <b>My custom field</b>.', 'info'); }
  else if (m === 'measure') msg('📏 Drag on the field to measure. Start the line on the robot to get "turn … then drive …" instructions.', 'info');
  else if (m === 'drive') { sim.reset(); msg('🎮 Drive with the arrow keys (or W A S D). R/F moves the arm, Q/E spins the claw or intake.', 'info'); cv.focus(); }
  else msg('');
}
$$('.modebtn').forEach(b => b.onclick = () => setMode(mode === b.dataset.m ? 'run' : b.dataset.m));
function bounds(it) {
  if (it === 'start') { const P = rectPoly(sim.field.start.x, sim.field.start.y, robotCfg.length, robotCfg.width, sim.field.start.a * RAD); const xs = P.map(p => p[0]), ys = P.map(p => p[1]); return {x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys)}; }
  if (it.kind === 'zone' || it.kind === 'wall') return {x: it.x, y: it.y, w: it.w, h: it.h};
  const r = it.r || 70; return {x: it.x - r, y: it.y - r, w: r * 2, h: r * 2};
}
const startHandle = () => { const s = sim.field.start, a = s.a * RAD, d = robotCfg.length / 2 + 70; return [s.x + Math.cos(a) * d, s.y + Math.sin(a) * d]; };
function hit(x, y) {
  if (Math.hypot(x - startHandle()[0], y - startHandle()[1]) < 50 && sel === 'start') return {what: 'rotate'};
  for (const it of sim.items.slice().reverse()) {
    if ((it.kind === 'zone' || it.kind === 'wall') && sel === it && x > it.x + it.w - 40 && x < it.x + it.w + 20 && y > it.y + it.h - 40 && y < it.y + it.h + 20) return {what: 'resize', it};
    if (it.kind === 'piece' && Math.hypot(x - it.x, y - it.y) < it.r + 15) return {what: 'move', it};
    if (it.kind === 'target' && Math.hypot(x - it.x, y - it.y) < (it.r || 70)) return {what: 'move', it};
  }
  const s = sim.field.start; if (Math.hypot(x - s.x, y - s.y) < Math.max(robotCfg.length, robotCfg.width) / 2) return {what: 'move', it: 'start'};
  for (const it of sim.items.slice().reverse()) if ((it.kind === 'wall' || it.kind === 'zone') && x > it.x && x < it.x + it.w && y > it.y && y < it.y + it.h) return {what: 'move', it};
  return null;
}
function commitCustom() {
  // edits always become "My custom field"
  const f = {name: 'My custom field', desc: 'Your own layout. Saved in this browser.', start: Object.assign({}, sim.field.start), items: sim.items.map(i => { const c = Object.assign({}, i); delete c.id; delete c.hit; delete c.held; delete c.hitAt; return c; })};
  customField = f; fieldKey = 'custom'; sim.field = JSON.parse(JSON.stringify(f)); renderFieldSelect(); persist();
}
cv.addEventListener('pointerdown', ev => {
  const [x, y] = toField(ev); cv.focus();
  if (mode === 'measure') { measure = {a: [x, y], b: [x, y]}; drag = {measure: true}; }
  else if (mode === 'edit') { const h = hit(x, y); if (!h) { sel = null; draw(); return; } sel = h.what === 'rotate' ? 'start' : h.it; drag = Object.assign({x0: x, y0: y}, h, {orig: JSON.parse(JSON.stringify(h.it === 'start' ? sim.field.start : h.what === 'rotate' ? sim.field.start : h.it))}); propsBar(); }
  else return;
  try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
});
cv.addEventListener('pointermove', ev => {
  if (!drag) return; const [x, y] = toField(ev);
  if (drag.measure) { measure.b = [x, y]; return draw(); }
  const dx = x - drag.x0, dy = y - drag.y0, o = drag.orig;
  if (drag.what === 'rotate') { const s = sim.field.start; let a = Math.atan2(y - s.y, x - s.x) / RAD; a = Math.round(a / 15) * 15; s.a = (a + 360) % 360; sim.r.a = s.a * RAD; }
  else if (drag.what === 'resize') { drag.it.w = Math.max(60, o.w + dx); drag.it.h = Math.max(60, o.h + dy); }
  else if (drag.it === 'start') { const s = sim.field.start; s.x = clamp(o.x + dx, 0, FW); s.y = clamp(o.y + dy, 0, FH); sim.r.x = s.x; sim.r.y = s.y; sim.trail = [[s.x, s.y]]; }
  else { drag.it.x = clamp(o.x + dx, 0, FW - (drag.it.w || 0)); drag.it.y = clamp(o.y + dy, 0, FH - (drag.it.h || 0)); }
  draw();
});
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const endDrag = () => { if (drag && !drag.measure && mode === 'edit') { commitCustom(); sim.reset(); sel = sel && sel !== 'start' ? sim.items.find(i => i.x === sel.x && i.y === sel.y) || null : sel; propsBar(); } drag = null; };
cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
document.addEventListener('keydown', e => {
  if (/input|textarea|select/i.test(e.target.tagName) || e.target.closest('.blocklyWidgetDiv,.blocklyHtmlInput')) return;
  if (mode === 'drive') { keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = true; if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault(); }
  if (mode === 'edit' && sel && sel !== 'start' && (e.key === 'Delete' || e.key === 'Backspace') && document.activeElement === cv) { delSel(); e.preventDefault(); }
});
document.addEventListener('keyup', e => { keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = false; });
function delSel() { const i = sim.items.indexOf(sel); if (i >= 0) { sim.items.splice(i, 1); sel = null; commitCustom(); sim.reset(); propsBar(); draw(); } }
function addItem(kind, extra) {
  const c = [FW / 2 + (Math.random() - .5) * 300, FH / 2 + (Math.random() - .5) * 300];
  const it = kind === 'target' ? T(c[0], c[1], sim.items.filter(i => i.kind === 'target').length + 1) : kind === 'ball' ? BALL(c[0], c[1], extra || 'red') : kind === 'cube' ? CUBE(c[0], c[1], extra || 'blue') : kind === 'zone' ? ZONE(c[0] - 250, c[1] - 200, 500, 400, 'green', 'ZONE') : WALL(c[0] - 60, c[1] - 300, 120, 600);
  sim.items.push(it); commitCustom(); sim.reset(); sel = sim.items[sim.items.length - 1]; propsBar(); draw();
}
$$('[data-add]').forEach(b => b.onclick = () => addItem(b.dataset.add));
$('#clearField').onclick = () => { if (!confirm('Remove everything from this field?')) return; sim.items = []; commitCustom(); sim.reset(); sel = null; propsBar(); draw(); };
function propsBar() {
  const p = $('#props');
  if (!sel) { p.innerHTML = '<span class="muted">Tap an item on the field to select it.</span>'; return; }
  if (sel === 'start') { p.innerHTML = `<b>🤖 Start position</b> <span class="muted">Drag to move. Drag the ↻ handle to turn (15° steps).</span>`; return; }
  const colorBtns = ['red', 'blue', 'green', 'yellow', 'purple'].map(c => `<button class="sw${sel.color === c ? ' on' : ''}" style="background:${COLORS[c]}" data-col="${c}" title="${c}"></button>`).join('');
  p.innerHTML = `<b>${({piece: sel.shape === 'cube' ? '🟦 Cube' : '⚽ Ball', target: '🎯 Target', zone: '🟩 Zone', wall: '🧱 Wall'})[sel.kind]}</b>
    ${sel.kind === 'piece' || sel.kind === 'zone' ? colorBtns : ''}
    ${sel.kind === 'zone' ? `<input class="mini" id="zlab" value="${esc(sel.label || '')}" placeholder="Label" maxlength="10">` : ''}
    <button class="btn sm danger" id="delBtn">🗑 Delete</button>`;
  $$('[data-col]').forEach(b => b.onclick = () => { sel.color = b.dataset.col; commitCustom(); const k = [sel.x, sel.y]; sim.reset(); sel = sim.items.find(i => i.x === k[0] && i.y === k[1]); propsBar(); draw(); });
  const zl = $('#zlab'); if (zl) zl.oninput = () => { sel.label = zl.value.toUpperCase(); commitCustom(); draw(); };
  $('#delBtn').onclick = delSel;
}

/* ---------- field picker ---------- */
function renderFieldSelect() {
  const s = $('#fieldSel');
  s.innerHTML = Object.entries(FIELDS).map(([k, f]) => `<option value="${k}">${esc(f.name)}</option>`).join('') + (customField ? '<option value="custom">✏️ My custom field</option>' : '') ;
  s.value = fieldKey;
  $('#fieldDesc').textContent = currentField().desc || '';
  $('#colWrap').classList.toggle('hidden', !currentField().items.some(i => i.kind === 'goal'));
}
$('#fieldSel').onchange = () => { stop(true); fieldKey = $('#fieldSel').value; sim.setField(currentField()); renderFieldSelect(); persist(); msg(''); draw(); };

/* ---------- toolbar ---------- */
$('#runBtn').onclick = run;
$('#stopBtn').onclick = () => stop();
$('#resetBtn').onclick = () => { stop(true); sim.reset(); renderScreen(); msg(''); };
$('#speed').onchange = () => { speed = +$('#speed').value; };
$('#matchT').checked = matchTimer; $('#matchT').onchange = () => { matchTimer = $('#matchT').checked; persist(); };
$('#resetRun').checked = resetOnRun; $('#resetRun').onchange = () => { resetOnRun = $('#resetRun').checked; persist(); };
$('#beam').onchange = draw;
sim.colourRule = saved.colourRule !== false; $('#colRule').checked = sim.colourRule; $('#colRule').onchange = () => { sim.colourRule = $('#colRule').checked; saved.colourRule = sim.colourRule; persist(); };

/* ---------- robot setup ---------- */
function modal(html, wire) { const m = $('#modal'); m.innerHTML = `<div class="mcard">${html}</div>`; m.classList.remove('hidden'); m.onclick = e => { if (e.target === m) m.classList.add('hidden'); }; if (wire) wire(m); }
const close = () => $('#modal').classList.add('hidden');
$('#robotBtn').onclick = () => robotModal(JSON.parse(JSON.stringify(robotCfg)));
function robotModal(c) {
  const motorRow = (m, i) => `<div class="mrow"><input class="mini" data-mn="${i}" value="${esc(m.name)}" placeholder="Motor name"><select class="mini" data-mt="${i}">${[['arm', 'Arm / lift'], ['claw', 'Claw'], ['intake', 'Intake / roller'], ['other', 'Other']].map(([v, l]) => `<option value="${v}"${m.type === v ? ' selected' : ''}>${l}</option>`).join('')}</select><label class="muted">gear ratio <input class="mini num" type="number" step=".1" min=".1" data-mg="${i}" value="${m.gear || 1}"></label><button class="btn sm" data-mdel="${i}">✕</button></div>`;
  const sensRow = (s, i) => s.type === 'inertial' ? '' : `<div class="mrow"><input class="mini" data-sn="${i}" value="${esc(s.name)}" placeholder="Sensor name"><select class="mini" data-st="${i}">${[['distance', 'Distance (front)'], ['optical', 'Optical (front)'], ['bumper', 'Bumper (front)']].map(([v, l]) => `<option value="${v}"${s.type === v ? ' selected' : ''}>${l}</option>`).join('')}</select><button class="btn sm" data-sdel="${i}">✕</button></div>`;
  modal(`<h2>🤖 Robot setup</h2>
    <p class="muted">Start from a preset, then match it to your real robot. <b>Use the same motor and sensor names as in VEXcode</b> so your blocks look the same.</p>
    <div class="row">${Object.entries(ROBOTS).map(([k, r]) => `<button class="btn sm" data-preset="${k}">${esc(r.name)}</button>`).join('')}</div>
    <div class="grid">
      <label>Robot name<input class="mini" id="rName" value="${esc(c.name)}"></label>
      <label>Length (front to back), mm<input class="mini" type="number" id="rLen" value="${c.length}"></label>
      <label>Width (side to side), mm<input class="mini" type="number" id="rWid" value="${c.width}"></label>
      <label>Wheel travel, mm <small class="muted">(200 for standard IQ wheels)</small><input class="mini" type="number" id="rWt" value="${c.wheelTravel}"></label>
      <label>Track width, mm <small class="muted">(between left and right wheels)</small><input class="mini" type="number" id="rTr" value="${c.track}"></label>
      <label>Drive gear ratio <small class="muted">(motor turns per wheel turn)</small><input class="mini" type="number" step=".1" id="rGr" value="${c.gear}"></label>
    </div>
    <h3>Motors (not the drivetrain)</h3><div id="mList">${(c.motors || []).map(motorRow).join('')}</div><button class="btn sm" id="addM">＋ Add motor</button>
    <h3>Sensors</h3><p class="muted" style="margin:0 0 6px">The drivetrain always has a BrainInertial gyro.</p><div id="sList">${(c.sensors || []).map(sensRow).join('')}</div><button class="btn sm" id="addS">＋ Add sensor</button>
    <div class="row end"><button class="btn" data-x="c">Cancel</button><button class="btn go" data-x="ok">Save robot</button></div>`, m => {
    const read = () => {
      c.name = m.querySelector('#rName').value || 'My robot'; c.length = clamp(+m.querySelector('#rLen').value || 250, 120, 600); c.width = clamp(+m.querySelector('#rWid').value || 210, 120, 600);
      c.wheelTravel = clamp(+m.querySelector('#rWt').value || 200, 50, 600); c.track = clamp(+m.querySelector('#rTr').value || 173, 60, 600); c.gear = clamp(+m.querySelector('#rGr').value || 1, .1, 10);
      m.querySelectorAll('[data-mn]').forEach(e => c.motors[+e.dataset.mn].name = e.value.trim().replace(/\s+/g, '_') || 'Motor');
      m.querySelectorAll('[data-mt]').forEach(e => c.motors[+e.dataset.mt].type = e.value);
      m.querySelectorAll('[data-mg]').forEach(e => c.motors[+e.dataset.mg].gear = clamp(+e.value || 1, .1, 20));
      m.querySelectorAll('[data-sn]').forEach(e => c.sensors[+e.dataset.sn].name = e.value.trim().replace(/\s+/g, '_') || 'Sensor');
      m.querySelectorAll('[data-st]').forEach(e => c.sensors[+e.dataset.st].type = e.value);
    };
    m.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => robotModal(JSON.parse(JSON.stringify(ROBOTS[b.dataset.preset]))));
    m.querySelector('#addM').onclick = () => { read(); c.motors.push({name: 'Motor' + (c.motors.length + 1), type: 'arm', gear: 1}); robotModal(c); };
    m.querySelector('#addS').onclick = () => { read(); c.sensors.push({name: 'Distance' + (c.sensors.length + 1), type: 'distance'}); robotModal(c); };
    m.querySelectorAll('[data-mdel]').forEach(b => b.onclick = () => { read(); c.motors.splice(+b.dataset.mdel, 1); robotModal(c); });
    m.querySelectorAll('[data-sdel]').forEach(b => b.onclick = () => { read(); c.sensors.splice(+b.dataset.sdel, 1); robotModal(c); });
    m.querySelector('[data-x=c]').onclick = close;
    m.querySelector('[data-x=ok]').onclick = () => { read(); if (!c.sensors.some(s => s.type === 'inertial')) c.sensors.unshift({name: 'BrainInertial', type: 'inertial'});
      robotCfg = c; stop(true); sim.setRobot(c); IQBLOCKS.setRobot(c); persist(); close(); $('#robotName').textContent = c.name; msg(`🤖 Robot updated: <b>${esc(c.name)}</b>.`, 'info'); };
  });
}

/* ---------- calibration ---------- */
$('#calBtn').onclick = () => modal(`<h2>📏 Match your real robot</h2>
  <p class="muted">Real robots slip a little and don't always turn perfectly. Measure your real robot once, and the simulator will move the same way.</p>
  <div class="cal"><b>1. Driving.</b> On the real robot run <code>drive forward for 600 mm</code>. Measure how far it ACTUALLY went:
    <div class="row"><input class="mini num" type="number" id="cD" value="${Math.round(600 * sim.calib.dist)}"> mm</div></div>
  <div class="cal"><b>2. Turning.</b> On the real robot run <code>turn right for 360 degrees</code>. How far did it ACTUALLY turn? (A full circle = 360°)
    <div class="row"><input class="mini num" type="number" id="cT" value="${Math.round(360 * sim.calib.turn)}"> degrees</div></div>
  <div class="row end"><button class="btn" data-x="reset">Reset to perfect</button><button class="btn" data-x="c">Cancel</button><button class="btn go" data-x="ok">Save</button></div>`, m => {
  m.querySelector('[data-x=c]').onclick = close;
  m.querySelector('[data-x=reset]').onclick = () => { sim.calib = {dist: 1, turn: 1}; persist(); close(); msg('📏 Calibration reset: the robot drives perfectly.', 'info'); };
  m.querySelector('[data-x=ok]').onclick = () => { const d = clamp(+m.querySelector('#cD').value / 600 || 1, .5, 1.5), t = clamp(+m.querySelector('#cT').value / 360 || 1, .5, 1.5); sim.calib = {dist: d, turn: t}; persist(); close();
    msg(`📏 Calibrated: the robot travels ${Math.round(d * 100)}% of the distance and turns ${Math.round(t * 100)}% of the angle it's told to.`, 'info'); };
});

/* ---------- save / load my code ---------- */
$('#saveBtn').onclick = () => {
  const data = {app: 'vexiq-practice', v: 1, blocks: Blockly.serialization.workspaces.save(ws), robot: robotCfg, calib: sim.calib, field: fieldKey === 'custom' ? customField : fieldKey};
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], {type: 'application/json'})); a.download = (robotCfg.name || 'robot').replace(/[^\w-]+/g, '-') + '-practice.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  msg('💾 Downloaded your code, robot and field. Use 📂 Open to load it again.', 'info');
};
$('#openBtn').onclick = () => $('#fileIn').click();
$('#fileIn').onchange = async () => {
  const f = $('#fileIn').files[0]; if (!f) return;
  try { const j = JSON.parse(await f.text());
    if (j.app !== 'vexiq-practice') throw new Error(/iqblocks$/i.test(f.name) ? 'VEXcode project files can\'t be opened yet. That\'s coming soon!' : 'That isn\'t a practice-field file.');
    stop(true); ws.clear(); Blockly.serialization.workspaces.load(j.blocks, ws);
    if (j.robot) { robotCfg = j.robot; sim.setRobot(robotCfg); IQBLOCKS.setRobot(robotCfg); $('#robotName').textContent = robotCfg.name; }
    if (j.calib) sim.calib = j.calib;
    if (typeof j.field === 'string' && FIELDS[j.field]) fieldKey = j.field; else if (j.field && j.field.items) { customField = j.field; fieldKey = 'custom'; }
    sim.setField(currentField()); renderFieldSelect(); persist(); msg('📂 Opened!', 'good');
  } catch (e) { msg('😕 ' + esc(e.message), 'bad'); }
  $('#fileIn').value = '';
};
$('#newBtn').onclick = () => { if (!confirm('Clear all your blocks and start again?')) return; ws.clear(); Blockly.serialization.workspaces.load({blocks: {languageVersion: 0, blocks: [{type: 'iq_start', x: 40, y: 40}]}}, ws); persist(); };

/* ---------- help ---------- */
$('#helpBtn').onclick = () => modal(`<h2>❓ How to use the practice field</h2>
  <ol class="muted" style="line-height:1.65;padding-left:20px">
    <li><b>🤖 Robot:</b> pick a preset or enter your real robot's size, wheels and motors. Use the <b>same names as in VEXcode</b>.</li>
    <li><b>📏 Calibrate:</b> measure your real robot once so the simulator drives the way it does.</li>
    <li>Pick a <b>field</b> or challenge, then drag blocks under <b>when started</b> and press <b>▶ Run</b>.</li>
    <li>Use the <b>📏 Measure</b> tool. Drag from the middle of the robot to where you want to go, and it tells you the turn and the distance.</li>
    <li>When it works here, build the <b>same blocks</b> in VEXcode IQ and test on the real field. Expect to tweak numbers a little!</li>
  </ol>
  <p class="muted"><b>The simulator can't copy everything:</b> real robots slip on tiles, battery level changes speed, and game pieces bounce differently. Use it to get your plan close, then fine-tune on the real robot.</p>
  <div class="row end"><button class="btn go" data-x="c">Got it</button></div>`, m => m.querySelector('[data-x=c]').onclick = close);

/* ---------- mobile: switch between blocks and field ---------- */
$$('#paneTabs button').forEach(b => b.onclick = () => { $$('#paneTabs button').forEach(x => x.classList.toggle('on', x === b)); document.body.dataset.pane = b.dataset.p; setTimeout(() => { Blockly.svgResize(ws); resizeCanvas(); }, 30); });

/* ---------- start ---------- */
sim.setRobot(robotCfg); sim.setField(currentField());
$('#robotName').textContent = robotCfg.name;
renderFieldSelect(); renderScreen(); setRunUI(); resizeCanvas();
requestAnimationFrame(loop);
if (!saved.ws) setTimeout(() => $('#helpBtn').click(), 400);
window.__iq = {sim, ws, run, stop, loop, get running() { return running; }, setMode, FIELDS, set speed(v) { speed = v; }};
})();
