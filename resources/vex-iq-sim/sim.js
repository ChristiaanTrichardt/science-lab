/* =====================================================================
   VEX IQ Practice Field: simulator engine
   Units: millimetres, seconds, degrees. Field interior is 8 ft x 6 ft.
   Robot angle a: radians, 0 = facing right (+x), increases clockwise on
   screen, so "turn right" increases heading just like the real gyro.
   ===================================================================== */
(function () {
'use strict';
const FW = 2438.4, FH = 1828.8, TILE = 304.8, RAD = Math.PI / 180;
class StopSignal extends Error { constructor() { super('stopped'); this.stop = true; } }

/* ---------- geometry ---------- */
function rectPoly(cx, cy, w, h, a) { // w along heading, h across
  const c = Math.cos(a), s = Math.sin(a), hw = w / 2, hh = h / 2;
  return [[hw, hh], [hw, -hh], [-hw, -hh], [-hw, hh]].map(([u, v]) => [cx + u * c - v * s, cy + u * s + v * c]);
}
const boxPoly = o => [[o.x, o.y], [o.x + o.w, o.y], [o.x + o.w, o.y + o.h], [o.x, o.y + o.h]];
function project(P, ax, ay) { let mn = Infinity, mx = -Infinity; for (const [x, y] of P) { const d = x * ax + y * ay; if (d < mn) mn = d; if (d > mx) mx = d; } return [mn, mx]; }
function polysOverlap(A, B) {
  let best = Infinity, bx = 0, by = 0;
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length]; let ax = y1 - y2, ay = x2 - x1; const l = Math.hypot(ax, ay); ax /= l; ay /= l;
    const [a0, a1] = project(A, ax, ay), [b0, b1] = project(B, ax, ay);
    const o = Math.min(a1, b1) - Math.max(a0, b0); if (o <= 0) return null;
    if (o < best) { best = o; bx = ax; by = ay; }
  }
  return {depth: best, nx: bx, ny: by};
}
// push a circle out of a convex polygon; returns [dx,dy] or null
function circleOutOfPoly(cx, cy, r, P) {
  let pos = 0, neg = 0, best = null;
  for (let i = 0; i < P.length; i++) {
    const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length], ex = x2 - x1, ey = y2 - y1, L = ex * ex + ey * ey;
    let t = ((cx - x1) * ex + (cy - y1) * ey) / L; t = Math.max(0, Math.min(1, t));
    const px = x1 + ex * t, py = y1 + ey * t, d = Math.hypot(cx - px, cy - py);
    const side = (ex * (cy - y1) - ey * (cx - x1)); if (side > 0) pos++; else if (side < 0) neg++;
    if (!best || d < best.d) best = {d, px, py};
  }
  const inside = pos === 0 || neg === 0; // same side of every edge, whichever way the polygon winds
  if (inside) { const dx = best.px - cx, dy = best.py - cy, d = Math.hypot(dx, dy) || 1; return [dx / d * (best.d + r), dy / d * (best.d + r)]; }
  if (best.d < r) { const dx = cx - best.px, dy = cy - best.py, d = Math.hypot(dx, dy) || 1; return [dx / d * (r - best.d), dy / d * (r - best.d)]; }
  return null;
}
function raySeg(ox, oy, dx, dy, x1, y1, x2, y2) {
  const ex = x2 - x1, ey = y2 - y1, den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) return null;
  const t = ((x1 - ox) * ey - (y1 - oy) * ex) / den, u = ((x1 - ox) * dy - (y1 - oy) * dx) / den;
  return t >= 0 && u >= 0 && u <= 1 ? t : null;
}
function rayCircle(ox, oy, dx, dy, cx, cy, r) { const fx = ox - cx, fy = oy - cy, b = fx * dx + fy * dy, c = fx * fx + fy * fy - r * r, h = b * b - c; if (h < 0) return null; const t = -b - Math.sqrt(h); return t >= 0 ? t : null; }

/* ---------- robot presets ---------- */
const ROBOTS = {
  basebot: {name: 'IQ BaseBot', length: 250, width: 210, wheelTravel: 200, track: 173, gear: 1, colour: '#f2f2f2',
    motors: [], sensors: [{name: 'BrainInertial', type: 'inertial'}]},
  clawbot: {name: 'IQ Clawbot', length: 300, width: 210, wheelTravel: 200, track: 173, gear: 1, colour: '#f2f2f2',
    motors: [{name: 'ArmMotor', type: 'arm', gear: 1}, {name: 'ClawMotor', type: 'claw', gear: 1}],
    sensors: [{name: 'BrainInertial', type: 'inertial'}, {name: 'Distance1', type: 'distance'}, {name: 'Bumper1', type: 'bumper'}, {name: 'Optical1', type: 'optical'}]},
  intakebot: {name: 'Intake bot', length: 280, width: 230, wheelTravel: 200, track: 180, gear: 1, colour: '#f2f2f2',
    motors: [{name: 'IntakeMotor', type: 'intake', gear: 1}, {name: 'LiftMotor', type: 'arm', gear: 1}],
    sensors: [{name: 'BrainInertial', type: 'inertial'}, {name: 'Distance1', type: 'distance'}, {name: 'Optical1', type: 'optical'}]}
};
const MAX_RPM = 127;

/* ---------- the simulator ---------- */
function Sim() {
  this.field = {items: [], start: {x: 400, y: FH / 2, a: 0}};
  this.cfg = JSON.parse(JSON.stringify(ROBOTS.clawbot));
  this.calib = {dist: 1, turn: 1};
  this.trail = []; this.log = []; this.listeners = [];
  this.reset();
}
Sim.prototype.setRobot = function (cfg) { this.cfg = JSON.parse(JSON.stringify(cfg)); this.reset(); };
Sim.prototype.setField = function (f) { this.field = JSON.parse(JSON.stringify(f)); this.reset(); };
Sim.prototype.reset = function () {
  const s = this.field.start;
  this.t = 0; this.timer0 = 0;
  this.r = {x: s.x, y: s.y, a: s.a * RAD, v: 0, w: 0, enc: 0, rot: 0, heading0: s.a, headingSet: 0, stalled: 0, bumped: false, hits: 0, held: []};
  this.drive = {mode: 'idle', dir: 1, remain: 0, timeoutAt: 0, waiters: []};
  this.dv = 50; this.tv = 50; this.timeout = 0;
  this.motors = {};
  (this.cfg.motors || []).forEach(m => { this.motors[m.name] = {cfg: m, pos: 0, vel: 50, mode: 'idle', dir: 1, target: 0, waiters: [], lastEject: 0}; });
  this.items = JSON.parse(JSON.stringify(this.field.items)).map((it, i) => Object.assign(it, {id: i}));
  this.items.forEach(it => { if (it.kind === 'target') it.hit = false; });
  this.screen = {rows: [''], row: 0}; this.events = [];
  this.trail = [[this.r.x, this.r.y]];
  this.manual = null;
  this.emit();
};
Sim.prototype.emit = function () { this.listeners.forEach(f => f(this)); };
Sim.prototype.vmax = function () { return MAX_RPM / 60 * this.cfg.wheelTravel / (this.cfg.gear || 1); };
Sim.prototype.heading = function () { // what the inertial sensor reports (0..360)
  let h = (this.r.rot + this.r.headingSet) % 360; if (h < 0) h += 360; return h;
};
Sim.prototype.robotPoly = function (x, y, a) { return rectPoly(x == null ? this.r.x : x, y == null ? this.r.y : y, this.cfg.length, this.cfg.width, a == null ? this.r.a : a); };
Sim.prototype.solids = function () { return this.items.filter(i => i.kind === 'wall' || (i.kind === 'goal' && i.solid)); };
Sim.prototype.posts = function () { return this.items.filter(i => i.kind === 'post'); };
Sim.prototype.armHeight = function () { let h = 0; for (const n in this.motors) if (this.motors[n].cfg.type === 'arm') h = Math.max(h, this.motors[n].pos); return h; };
Sim.prototype.blocked = function (P) {
  for (const [x, y] of P) if (x < 0 || y < 0 || x > FW || y > FH) return true;
  for (const w of this.solids()) if (polysOverlap(P, boxPoly(w))) return true;
  for (const p of this.posts()) if (circleOutOfPoly(p.x, p.y, p.r, P)) return true;
  return false;
};

/* ---------- one physics step ---------- */
Sim.prototype.step = function (dt) {
  this.t += dt;
  const r = this.r, d = this.drive, vmax = this.vmax(), wmaxDeg = 2 * vmax / this.cfg.track / RAD, acc = 1400, wacc = 2 * acc / this.cfg.track / RAD;
  // ---- drivetrain targets
  let vT = 0, wT = 0;
  if (this.manual) { vT = this.manual.v * vmax; wT = this.manual.w * wmaxDeg * .6; }
  else if (d.mode === 'drive') vT = d.dir * this.dv / 100 * vmax;
  else if (d.mode === 'driveFor') { const cap = Math.sqrt(2 * acc * Math.max(0, d.remain)) + 20; vT = d.dir * Math.min(this.dv / 100 * vmax, cap); }
  else if (d.mode === 'turn') wT = d.dir * this.tv / 100 * wmaxDeg;
  else if (d.mode === 'turnFor') { const cap = Math.sqrt(2 * wacc * Math.max(0, d.remain)) + 8; wT = d.dir * Math.min(this.tv / 100 * wmaxDeg, cap); }
  const approach = (cur, tgt, a) => cur < tgt ? Math.min(tgt, cur + a * dt) : Math.max(tgt, cur - a * dt);
  r.v = approach(r.v, vT, acc * (vT === 0 ? 2 : 1)); r.w = approach(r.w, wT, wacc * (wT === 0 ? 2 : 1));
  // ---- encoders (what the robot THINKS happened)
  const ds = r.v * dt, dth = r.w * dt;
  r.enc += ds; r.rot += dth;
  if (d.mode === 'driveFor') { d.remain -= Math.abs(ds); if (d.remain <= .4) { r.v = 0; this.finishDrive(); } }
  if (d.mode === 'turnFor') { d.remain -= Math.abs(dth); if (d.remain <= .15) { r.w = 0; this.finishDrive(); } }
  if (d.timeoutAt && this.t >= d.timeoutAt && (d.mode === 'driveFor' || d.mode === 'turnFor')) this.finishDrive();
  // ---- what ACTUALLY happens (calibration = slip / overshoot of the real robot)
  const na = r.a + dth * RAD * this.calib.turn, nx = r.x + Math.cos(na) * ds * this.calib.dist, ny = r.y + Math.sin(na) * ds * this.calib.dist;
  const P = this.robotPoly(nx, ny, na);
  r.bumped = false;
  if (this.blocked(P)) {
    // try rotation only, else stay put (wheels slip against the wall)
    const P2 = this.robotPoly(r.x, r.y, na);
    if (!this.blocked(P2)) r.a = na;
    if (Math.abs(ds) > .01) { r.stalled += dt; r.bumped = ds > 0; if (r.stalled > .05 && r.stalled - dt <= .05) r.hits++; }
  } else { r.x = nx; r.y = ny; r.a = na; r.stalled = 0; }
  // ---- motors
  for (const name in this.motors) {
    const m = this.motors[name], rate = m.vel / 100 * MAX_RPM * 6 / (m.cfg.gear || 1);
    let mv = 0;
    if (m.mode === 'spin') mv = m.dir * rate * dt;
    else if (m.mode === 'spinFor' || m.mode === 'spinTo') { const diff = m.target - m.pos; mv = Math.sign(diff) * Math.min(Math.abs(diff), rate * dt); if (Math.abs(diff) <= .5) { m.pos = m.target; this.finishMotor(m); } }
    const lim = m.cfg.type === 'arm' ? [-5, 300] : m.cfg.type === 'claw' ? [-10, 95] : null;
    let np = m.pos + mv;
    if (lim) { if (np < lim[0] || np > lim[1]) { np = Math.max(lim[0], Math.min(lim[1], np)); if (m.mode === 'spinFor' || m.mode === 'spinTo') this.finishMotor(m); } }
    const was = m.pos; m.pos = np;
    if (m.cfg.type === 'claw') {
      if (was < 50 && np >= 50) this.grab(1);
      if (was >= 50 && np < 50) this.release(r.held.length);
    }
    if (m.cfg.type === 'intake') {
      if (mv > 0) this.grab(2, true);
      if (mv < 0 && this.t - m.lastEject > .45 && r.held.length) { m.lastEject = this.t; this.release(1); }
    }
  }
  // ---- game pieces
  const RP = this.robotPoly();
  for (const it of this.items) {
    if (it.kind !== 'piece' || it.held || it.scored) continue;
    const push = circleOutOfPoly(it.x, it.y, it.r, RP);
    if (push) { it.x += push[0]; it.y += push[1]; }
    for (const w of this.solids()) { const p = circleOutOfPoly(it.x, it.y, it.r, boxPoly(w)); if (p) { it.x += p[0]; it.y += p[1]; } }
    for (const q of this.posts()) { const dx = it.x - q.x, dy = it.y - q.y, dd = Math.hypot(dx, dy) || 1, o = q.r + it.r - dd; if (o > 0) { it.x += dx / dd * o; it.y += dy / dd * o; } }
    it.x = Math.max(it.r, Math.min(FW - it.r, it.x)); it.y = Math.max(it.r, Math.min(FH - it.r, it.y));
  }
  const ps = this.items.filter(i => i.kind === 'piece' && !i.held && !i.scored);
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
    const a = ps[i], b = ps[j], dx = b.x - a.x, dy = b.y - a.y, dd = Math.hypot(dx, dy), o = a.r + b.r - dd;
    if (o > 0 && dd > 0) { const ux = dx / dd, uy = dy / dd; a.x -= ux * o / 2; a.y -= uy * o / 2; b.x += ux * o / 2; b.y += uy * o / 2; }
  }
  // pieces carried by the robot ride along
  r.held.forEach((it, i) => { const off = this.cfg.length / 2 - it.r * .6 - i * it.r * 1.6; it.x = r.x + Math.cos(r.a) * off; it.y = r.y + Math.sin(r.a) * off; });
  // ---- targets
  for (const it of this.items) if (it.kind === 'target' && !it.hit && Math.hypot(it.x - r.x, it.y - r.y) < (it.r || 70)) { it.hit = true; it.hitAt = this.t; }
  // ---- trail
  const last = this.trail[this.trail.length - 1];
  if (Math.hypot(last[0] - r.x, last[1] - r.y) > 8) { this.trail.push([r.x, r.y]); if (this.trail.length > 4000) this.trail.shift(); }
};
/* front "grab zone" for claws and intakes */
Sim.prototype.inFront = function (it, reach) {
  const r = this.r, dx = it.x - r.x, dy = it.y - r.y, c = Math.cos(r.a), s = Math.sin(r.a);
  const along = dx * c + dy * s, across = -dx * s + dy * c;
  return along > this.cfg.length / 2 - it.r && along < this.cfg.length / 2 + it.r + reach && Math.abs(across) < this.cfg.width / 2;
};
Sim.prototype.grab = function (cap, intake) {
  const r = this.r; if (this.field.carry) cap = Math.min(cap, this.field.carry); if (r.held.length >= cap) return;
  const cand = this.items.filter(i => i.kind === 'piece' && !i.held && !i.scored && this.inFront(i, intake ? 25 : 60)).sort((a, b) => Math.hypot(a.x - r.x, a.y - r.y) - Math.hypot(b.x - r.x, b.y - r.y));
  for (const it of cand) { if (r.held.length >= cap) break; it.held = true; r.held.push(it); }
};
Sim.prototype.release = function (n) {
  const r = this.r;
  for (let k = 0; k < n && r.held.length; k++) {
    const it = r.held.shift(); it.held = false;
    const off = this.cfg.length / 2 + it.r + 6; it.x = r.x + Math.cos(r.a) * off; it.y = r.y + Math.sin(r.a) * off;
    this.tryScore(it);
  }
};

/* ---------- raised goals: a released piece scores if the arm is high enough ---------- */
Sim.LEVEL_PTS = [1, 3, 6, 12, 16];
Sim.prototype.colourOk = function (piece, goal) { return !this.colourRule || goal.color === 'any' || piece.color === 'yellow' || piece.color === goal.color; };
Sim.prototype.tryScore = function (it) {
  const goals = this.items.filter(g => g.kind === 'goal' && g.level >= 1); if (!goals.length) return;
  const inside = g => g.shape === 'circle' ? Math.hypot(it.x - g.x, it.y - g.y) < g.r + 30 : it.x > g.x - 20 && it.x < g.x + g.w + 20 && it.y > g.y - 20 && it.y < g.y + g.h + 20;
  const arm = this.armHeight(), here = goals.filter(inside);
  if (!here.length) return;
  const ok = here.filter(g => arm >= g.arm).sort((a, b) => b.level - a.level)[0];
  if (!ok) { // too low: the bag hits the side of the goal and drops in front of it
    const r = this.r; it.x = r.x + Math.cos(r.a) * (this.cfg.length / 2 + it.r + 2); it.y = r.y + Math.sin(r.a) * (this.cfg.length / 2 + it.r + 2);
    this.events.push({t: this.t, text: 'Arm too low! The bag bounced off the goal.', bad: true}); return; }
  it.scored = {level: ok.level, goal: ok.id};
  if (!this.colourOk(it, ok)) this.events.push({t: this.t, text: `A ${it.color} bag in a ${ok.color} goal doesn't count.`, bad: true});
  else this.events.push({t: this.t, text: `Scored in L${ok.level}! +${Sim.LEVEL_PTS[ok.level]}`});
};
Sim.prototype.points = function () {
  const out = {total: 0, byLevel: [0, 0, 0, 0, 0]};
  const floors = this.items.filter(g => g.kind === 'goal' && g.level === 0);
  for (const p of this.items) {
    if (p.kind !== 'piece' || p.held) continue;
    if (p.scored) { const g = this.items.find(i => i.id === p.scored.goal); if (g && this.colourOk(p, g)) { out.byLevel[g.level]++; out.total += Sim.LEVEL_PTS[g.level]; } continue; }
    const f = floors.find(g => p.x > g.x && p.x < g.x + g.w && p.y > g.y && p.y < g.y + g.h && this.colourOk(p, g));
    if (f) { out.byLevel[0]++; out.total += 1; }
  }
  return out;
};

/* ---------- waiting on things ---------- */
Sim.prototype.finishDrive = function () {
  const d = this.drive; d.mode = 'idle'; d.timeoutAt = 0; const w = d.waiters; d.waiters = []; if (w.length) this.woke = true; w.forEach(f => f.res());
};
Sim.prototype.finishMotor = function (m) { m.mode = 'idle'; const w = m.waiters; m.waiters = []; if (w.length) this.woke = true; w.forEach(f => f.res()); };

/* ---------- sensors ---------- */
Sim.prototype.ray = function (maxD) {
  const r = this.r, c = Math.cos(r.a), s = Math.sin(r.a), ox = r.x + c * this.cfg.length / 2, oy = r.y + s * this.cfg.length / 2;
  let best = maxD, what = null;
  const segs = [[0, 0, FW, 0], [FW, 0, FW, FH], [FW, FH, 0, FH], [0, FH, 0, 0]];
  this.solids().forEach(w => { const P = boxPoly(w); for (let i = 0; i < 4; i++) segs.push([...P[i], ...P[(i + 1) % 4]]); });
  for (const sg of segs) { const t = raySeg(ox, oy, c, s, ...sg); if (t != null && t < best) { best = t; what = {kind: 'wall'}; } }
  for (const it of this.items) if (it.kind === 'piece' && !it.held && !it.scored) { const t = rayCircle(ox, oy, c, s, it.x, it.y, it.r); if (t != null && t < best) { best = t; what = it; } }
  for (const q of this.posts()) { const t = rayCircle(ox, oy, c, s, q.x, q.y, q.r); if (t != null && t < best) { best = t; what = {kind: 'wall'}; } }
  return {d: best, what, ox, oy};
};
Sim.prototype.sensor = function (name) { return (this.cfg.sensors || []).find(s => s.name === name); };

/* ---------- the API that student code calls ---------- */
Sim.prototype.makeApi = function (onPrint, onWarn) {
  const sim = this, run = {stopped: false, pending: new Set()};
  const wait = (register) => new Promise((res, rej) => {
    if (run.stopped) return rej(new StopSignal());
    const h = {res: () => { run.pending.delete(h); res(); }, rej: () => { run.pending.delete(h); rej(new StopSignal()); }};
    run.pending.add(h); register(h);
  });
  sim.timeWaiters = sim.timeWaiters || [];
  const until = t => wait(h => sim.timeWaiters.push({t, h}));
  const motor = n => { const m = sim.motors[n]; if (!m) { onWarn(`There's no motor called "${n}" on this robot. Check the Robot setup.`); } return m; };
  const sens = (n, type) => { const s = sim.sensor(n); if (!s) onWarn(`There's no sensor called "${n}" on this robot. Check the Robot setup.`); return s && s.type === type; };
  const startDrive = (mode, dir, amount, w) => {
    const d = sim.drive;
    d.waiters.splice(0).forEach(f => f.res()); // a new command replaces the old one
    d.mode = mode; d.dir = dir; d.remain = amount; d.timeoutAt = sim.timeout ? sim.t + sim.timeout : 0;
    if (amount === 0 && (mode === 'driveFor' || mode === 'turnFor')) { d.mode = 'idle'; return Promise.resolve(); }
    if (w && (mode === 'driveFor' || mode === 'turnFor')) return wait(h => d.waiters.push(h));
    return Promise.resolve();
  };
  const num = (v, name) => { const n = Number(v); if (!isFinite(n)) { onWarn(`"${v}" isn't a number${name ? ' for ' + name : ''}.`); return 0; } return n; };
  const api = {
    run,
    async yield() { return until(sim.t); },
    async wait(s) { return until(sim.t + Math.max(0, num(s, 'wait'))); },
    // drivetrain
    drive(dir) { return startDrive('drive', dir === 'rev' ? -1 : 1, 0, false); },
    driveFor(dir, dist, units, w) { let mm = num(dist, 'distance') * (units === 'in' ? 25.4 : 1); let sgn = dir === 'rev' ? -1 : 1; if (mm < 0) { mm = -mm; sgn = -sgn; } return startDrive('driveFor', sgn, mm, w); },
    turn(dir) { return startDrive('turn', dir === 'left' ? -1 : 1, 0, false); },
    turnFor(dir, deg, w) { let a = num(deg, 'angle'), sgn = dir === 'left' ? -1 : 1; if (a < 0) { a = -a; sgn = -sgn; } return startDrive('turnFor', sgn, a, w); },
    turnToHeading(h, w) { let diff = ((num(h, 'heading') - sim.heading()) % 360 + 540) % 360 - 180; return startDrive('turnFor', diff < 0 ? -1 : 1, Math.abs(diff), w); },
    turnToRotation(rot, w) { const diff = num(rot) - sim.r.rot; return startDrive('turnFor', diff < 0 ? -1 : 1, Math.abs(diff), w); },
    stopDriving() { sim.drive.waiters.splice(0).forEach(f => f.res()); sim.drive.mode = 'idle'; sim.r.v = 0; sim.r.w = 0; },
    setDriveVelocity(p) { sim.dv = Math.max(0, Math.min(100, num(p, 'velocity'))); },
    setTurnVelocity(p) { sim.tv = Math.max(0, Math.min(100, num(p, 'velocity'))); },
    setDriveHeading(h) { sim.r.headingSet = num(h) - sim.r.rot; },
    setDriveRotation(v) { sim.r.headingSet += sim.r.rot - num(v); sim.r.rot = num(v); },
    setDriveTimeout(s) { sim.timeout = Math.max(0, num(s)); },
    setDriveStopping() {},
    driveDone() { return sim.drive.mode !== 'driveFor' && sim.drive.mode !== 'turnFor'; },
    driveMoving() { return Math.abs(sim.r.v) > 1 || Math.abs(sim.r.w) > .5; },
    heading() { return Math.round(sim.heading() * 100) / 100; },
    rotation() { return Math.round(sim.r.rot * 100) / 100; },
    // motors
    spin(n, dir) { const m = motor(n); if (!m) return; m.waiters.splice(0).forEach(f => f.res()); m.mode = 'spin'; m.dir = dir === 'rev' ? -1 : 1; },
    spinFor(n, dir, amt, units, w) { const m = motor(n); if (!m) return Promise.resolve(); m.waiters.splice(0).forEach(f => f.res()); const deg = num(amt) * (units === 'turns' ? 360 : 1) * (dir === 'rev' ? -1 : 1);
      m.mode = 'spinFor'; m.target = m.pos + deg; return w ? wait(h => m.waiters.push(h)) : Promise.resolve(); },
    spinTo(n, deg, w) { const m = motor(n); if (!m) return Promise.resolve(); m.waiters.splice(0).forEach(f => f.res()); m.mode = 'spinTo'; m.target = num(deg); return w ? wait(h => m.waiters.push(h)) : Promise.resolve(); },
    stopMotor(n) { const m = motor(n); if (m) { m.waiters.splice(0).forEach(f => f.res()); m.mode = 'idle'; } },
    setMotorVelocity(n, p) { const m = motor(n); if (m) m.vel = Math.max(0, Math.min(100, num(p))); },
    setMotorPosition(n, deg) { const m = motor(n); if (m) m.pos = num(deg); },
    motorPos(n) { const m = motor(n); return m ? Math.round(m.pos * 100) / 100 : 0; },
    motorDone(n) { const m = motor(n); return m ? m.mode !== 'spinFor' && m.mode !== 'spinTo' : true; },
    // sensors
    distance(n, units) { if (!sens(n, 'distance')) return 0; const q = sim.ray(2000); const mm = q.what ? q.d : 9999; return units === 'in' ? Math.round(mm / 25.4 * 100) / 100 : Math.round(mm); },
    found(n) { if (!sens(n, 'distance')) return false; return !!sim.ray(2000).what; },
    optical(n, col) { if (!sens(n, 'optical')) return false; const q = sim.ray(60); return !!(q.what && q.what.kind === 'piece' && q.what.color === col); },
    opticalNear(n) { if (!sens(n, 'optical')) return false; const q = sim.ray(60); return !!(q.what && q.what.kind === 'piece'); },
    bumper(n) { if (!sens(n, 'bumper')) return false; const r = sim.r, c = Math.cos(r.a), s = Math.sin(r.a);
      const P = sim.robotPoly(r.x + c * 6, r.y + s * 6, r.a); if (sim.blocked(P)) return true;
      return sim.items.some(i => i.kind === 'piece' && !i.held && sim.inFront(i, 4) && Math.hypot(i.x - r.x, i.y - r.y) < sim.cfg.length / 2 + i.r + 5); },
    timer() { return Math.round((sim.t - sim.timer0) * 1000) / 1000; },
    resetTimer() { sim.timer0 = sim.t; },
    // brain screen
    print(x) { const sc = sim.screen; sc.rows[sc.row] = (sc.rows[sc.row] || '') + (typeof x === 'number' ? String(Math.round(x * 100) / 100) : String(x)); onPrint(); },
    nextRow() { const sc = sim.screen; sc.row++; if (sc.row > 8) { sc.rows.shift(); sc.row = 8; } sc.rows[sc.row] = sc.rows[sc.row] || ''; onPrint(); },
    clearScreen() { sim.screen = {rows: [''], row: 0}; onPrint(); },
    random(a, b) { a = Math.ceil(num(a)); b = Math.floor(num(b)); if (a > b) [a, b] = [b, a]; return a + Math.floor(Math.random() * (b - a + 1)); },
    stopProject() { throw new StopSignal(); }
  };
  return api;
};
/* one small step of simulated time; wakes any code that was waiting. Returns true if code was woken. */
Sim.SUB = 1 / 240;
Sim.prototype.tick = function () {
  this.woke = false; this.step(Sim.SUB);
  if (this.timeWaiters && this.timeWaiters.length) {
    const due = this.timeWaiters.filter(w => w.t <= this.t + 1e-9);
    if (due.length) { this.timeWaiters = this.timeWaiters.filter(w => w.t > this.t + 1e-9); due.forEach(w => w.h.res()); return true; }
  }
  return this.woke;
};
Sim.prototype.stopAll = function (api) {
  if (api) { api.run.stopped = true; [...api.run.pending].forEach(h => h.rej()); }
  this.timeWaiters = [];
  this.drive.waiters = []; this.drive.mode = 'idle';
  for (const n in this.motors) { this.motors[n].mode = 'idle'; this.motors[n].waiters = []; }
};
Sim.prototype.score = function () {
  const tg = this.items.filter(i => i.kind === 'target'), zones = this.items.filter(i => i.kind === 'zone');
  let inZone = 0;
  this.items.filter(i => i.kind === 'piece' && !i.held && !i.scored).forEach(p => { if (zones.some(z => p.x > z.x && p.x < z.x + z.w && p.y > z.y && p.y < z.y + z.h && (!z.color || z.color === 'any' || z.color === p.color))) inZone++; });
  const pts = this.items.some(i => i.kind === 'goal') ? this.points() : null;
  return {pts, targets: tg.filter(t => t.hit).length, targetTotal: tg.length, inZone, pieces: this.items.filter(i => i.kind === 'piece').length, hasZones: zones.length > 0, hits: this.r.hits};
};

window.IQSIM = {Sim, ROBOTS, FW, FH, TILE, RAD, StopSignal, rectPoly, boxPoly};
})();
