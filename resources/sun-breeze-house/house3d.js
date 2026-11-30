/* Sun & Breeze House: 3D view (Three.js r128) */
(function () {
'use strict';
const E = ENGINE, O = E.O, LC = E.LOT_C, LR = E.LOT_R, CS = E.CELL, key = E.key, RAD = Math.PI / 180;
const OX = -LC * CS / 2, OZ = -LR * CS / 2, FLOOR = .3, WH = E.WALL_H, ROOF = FLOOR + WH;
const SIDE = {N: [-1, 0], E: [0, 1], S: [1, 0], W: [0, -1]};
const SEASON = {summer: {doy: 355, m: 11, label: 'Summer (21 Dec)'}, equinox: {doy: 80, m: 2, label: 'Autumn (21 Mar)'}, winter: {doy: 172, m: 5, label: 'Winter (21 Jun)'}};
let THREE_ = null, renderer, scene, camera, sun, hemi, sunBall, arcs, root, container, ok = false, pending = false;
let state = {season: 'summer', hour: 14, cutaway: false, thermal: false, D: null, a: null};
const cam = {theta: .55, phi: .9, r: 44, tx: 0, ty: 1.5, tz: 0};
const mats = {};
function mat(col, opts) {
  const k = col + JSON.stringify(opts || {});
  if (!mats[k]) mats[k] = new THREE_.MeshStandardMaterial(Object.assign({color: col, roughness: .85, metalness: 0}, opts || {}));
  return mats[k];
}
function box(w, h, d, m, x, y, z, cast = true, recv = true) {
  const me = new THREE_.Mesh(new THREE_.BoxGeometry(w, h, d), m); me.position.set(x, y, z); me.castShadow = cast; me.receiveShadow = recv; return me;
}

function init(el) {
  container = el; THREE_ = window.THREE;
  if (!THREE_) { el.innerHTML = '<div style="padding:30px;text-align:center;font-weight:700">The 3D view needs an internet connection to load. Your floor plan and results still work!</div>'; return false; }
  try { renderer = new THREE_.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); }
  catch (e) { el.innerHTML = '<div style="padding:30px;text-align:center;font-weight:700">This device can\'t show 3D graphics (WebGL is turned off). Your floor plan and results still work!</div>'; return false; }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE_.PCFSoftShadowMap;
  el.appendChild(renderer.domElement);
  scene = new THREE_.Scene();
  camera = new THREE_.PerspectiveCamera(38, 1.6, .5, 600);
  hemi = new THREE_.HemisphereLight(0xdfefff, 0x7d8a5a, .55); scene.add(hemi);
  sun = new THREE_.DirectionalLight(0xfff3dc, 1.1); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, {left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 160}); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  scene.add(sun); scene.add(sun.target);
  sunBall = new THREE_.Mesh(new THREE_.SphereGeometry(1.8, 20, 14), new THREE_.MeshBasicMaterial({color: 0xffd34d})); scene.add(sunBall);
  // ground beyond the lot
  const g = new THREE_.Mesh(new THREE_.PlaneGeometry(400, 400), mat('#a9c48a')); g.rotation.x = -Math.PI / 2; g.position.y = -.02; g.receiveShadow = true; scene.add(g);
  root = new THREE_.Group(); scene.add(root);
  arcs = new THREE_.Group(); scene.add(arcs);
  // controls
  const pts = new Map(); let pinch = 0;
  el.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); el.classList.add('drag'); try { el.setPointerCapture(e.pointerId); } catch (x) {} });
  el.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    const p = pts.get(e.pointerId), dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; return; }
    cam.theta -= dx * .008; cam.phi = Math.max(.12, Math.min(1.45, cam.phi - dy * .006)); place(); request();
  });
  const up = e => { pts.delete(e.pointerId); pinch = 0; if (!pts.size) el.classList.remove('drag'); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', e => { e.preventDefault(); zoom(1 + e.deltaY * .0012); }, {passive: false});
  el.addEventListener('dblclick', reset);
  new ResizeObserver(resize).observe(el); resize();
  ok = true; return true;
}
function zoom(f) { cam.r = Math.max(14, Math.min(120, cam.r * f)); place(); request(); }
function reset() { Object.assign(cam, {theta: .55, phi: .9, r: 44}); place(); request(); }
function place() {
  camera.position.set(cam.tx + cam.r * Math.sin(cam.phi) * Math.sin(cam.theta), cam.ty + cam.r * Math.cos(cam.phi), cam.tz + cam.r * Math.sin(cam.phi) * Math.cos(cam.theta));
  camera.lookAt(cam.tx, cam.ty, cam.tz);
}
function resize() { if (!renderer) return; const w = container.clientWidth, h = container.clientHeight || w * .62; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); place(); request(); }
function request() { if (!ok || pending) return; pending = true; requestAnimationFrame(() => { pending = false; renderer.render(scene, camera); }); }

/* convert compass (ENU) directions into scene directions */
function toScene(D, Ev, Nv, Uv) { const r = D.rot * RAD, dx = Ev * Math.cos(r) - Nv * Math.sin(r), upv = Ev * Math.sin(r) + Nv * Math.cos(r); return new THREE_.Vector3(dx, Uv, -upv); }

/* heat-leak colour scale from a U-value */
function heatCol(U) {
  const t = Math.max(0, Math.min(1, Math.log(U / .15) / Math.log(6 / .15)));
  const stops = [[0, [43, 108, 214]], [.25, [95, 195, 201]], [.5, [245, 211, 79]], [.75, [239, 125, 50]], [1, [214, 51, 43]]];
  for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) { const [t0, c0] = stops[i - 1], [t1, c1] = stops[i], f = (t - t0) / (t1 - t0); return '#' + c0.map((v, j) => Math.round(v + (c1[j] - v) * f).toString(16).padStart(2, '0')).join(''); }
  return '#d6332b';
}

function clear(g) { while (g.children.length) { const c = g.children.pop(); c.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map) o.material.map.dispose(); }); } }

function build(D, a) {
  if (!ok) return;
  state.D = D; state.a = a;
  clear(root);
  const m = SEASON[state.season].m, leafy = E.foliage(m, 'tree_d') > .5;
  const P = a ? a.P : null, th = state.thermal && P;
  const wallMat = th ? mat(heatCol(P.Uw)) : mat(O.colour[D.wallCol].wall);
  const partMat = mat('#f3efe6');
  const glassMat = th ? mat(heatCol(P.Ug), {transparent: true, opacity: .85}) : mat('#9fd3f2', {transparent: true, opacity: .38, roughness: .1, metalness: .2});
  const roofCol = th ? heatCol(P.Ur) : O.colour[D.roofCol].roof;
  const roofMat = mat(roofCol, state.cutaway ? {colorWrite: false, depthWrite: false} : {});
  const fasciaMat = mat(th ? roofCol : '#f4f1ea', state.cutaway ? {colorWrite: false, depthWrite: false} : {});
  const thick = {strawbale: .45, rammed: .35, doublebrick: .3}[D.wall] || .22;
  // lot lawn + fence + street
  root.add(box(LC * CS, .04, LR * CS, mat('#9fcd7c'), 0, 0, 0, false));
  const fence = mat('#c9a77c');
  root.add(box(LC * CS, 1, .08, fence, 0, .5, OZ)); root.add(box(.08, 1, LR * CS, fence, OX, .5, 0)); root.add(box(.08, 1, LR * CS, fence, -OX, .5, 0));
  root.add(box(LC * CS + 40, .03, 6, mat('#55595f'), 0, .01, -OZ + 4, false));
  root.add(box(LC * CS + 40, .06, 1.6, mat('#d9d4c8'), 0, .03, -OZ + .8, false));
  for (let i = -6; i <= 6; i++) root.add(box(1.6, .035, .14, mat('#f3d36b'), i * 4, .02, -OZ + 4, false));
  // compass on the ground (north arrow)
  const nv = toScene(D, 0, 1, 0).normalize(), cpos = new THREE_.Vector3(-OX + 3.2, .05, OZ - 3.2);
  const arrow = new THREE_.Mesh(new THREE_.ConeGeometry(.9, 3, 3), mat('#c8643a')); arrow.rotation.x = Math.PI / 2; arrow.rotation.z = 0;
  const ag = new THREE_.Group(); ag.add(arrow); arrow.rotation.set(-Math.PI / 2, 0, 0); ag.position.copy(cpos); ag.rotation.y = Math.atan2(-nv.x, -nv.z); root.add(ag);
  root.add(label('N', cpos.clone().add(nv.clone().multiplyScalar(2.6)).setY(.8), 1.6, '#c8643a'));
  // house
  const cells = Object.entries(D.cells).map(([k, t]) => { const [r, c] = k.split(',').map(Number); return {r, c, t}; });
  const isH = (r, c) => !!D.cells[key(r, c)];
  const night = sunDir(D).y <= 0;
  cells.forEach(({r, c, t}) => {
    const x = OX + (c + .5) * CS, z = OZ + (r + .5) * CS;
    const fc = t === 'garage' ? '#b9b6ae' : th ? heatCol(P.Uf) : new THREE_.Color(O.rooms[t].col).lerp(new THREE_.Color('#efe7d6'), .55).getStyle();
    root.add(box(CS, FLOOR, CS, mat(fc), x, FLOOR / 2, z, true, true));
    for (const s in SIDE) {
      const [dr, dc] = SIDE[s], nt = D.cells[key(r + dr, c + dc)];
      if (nt === t) continue;
      if (nt && (s === 'S' || s === 'E')) continue;
      const ext = !nt, horiz = s === 'N' || s === 'S';
      const ex = x + dc * CS / 2, ez = z + dr * CS / 2;
      const mt = (ext || nt === 'garage' || t === 'garage') ? wallMat : partMat, tk = mt === partMat ? .1 : thick;
      const wt = ext && t !== 'garage' ? D.win[`${r},${c},${s}`] : null, w = wt ? O.win[wt] : null;
      const piece = (a0, a1, y0, y1, mm, cast) => { const len = a1 - a0, mid = (a0 + a1) / 2 - CS / 2, cy = (y0 + y1) / 2, hh = y1 - y0;
        root.add(horiz ? box(len, hh, tk, mm, ex + mid, cy, ez, cast) : box(tk, hh, len, mm, ex, cy, ez + mid, cast)); };
      const ext0 = -tk / 2, ext1 = CS + tk / 2;
      if (!w) piece(ext0, ext1, FLOOR, ROOF, mt, true);
      else {
        const a0 = (CS - w.w) / 2, a1 = (CS + w.w) / 2, head = FLOOR + 2.1, sill = head - w.h;
        piece(ext0, a0, FLOOR, ROOF, mt, true); piece(a1, ext1, FLOOR, ROOF, mt, true);
        piece(a0, a1, head, ROOF, mt, true); if (sill > FLOOR + .01) piece(a0, a1, FLOOR, sill, mt, true);
        const gm = night && !th ? mat('#ffd98a', {emissive: '#ffb84d', emissiveIntensity: .9}) : glassMat;
        const gl = horiz ? box(w.w, w.h, .05, gm, ex, (sill + head) / 2, ez, false, false) : box(.05, w.h, w.w, gm, ex, (sill + head) / 2, ez, false, false);
        root.add(gl);
        // frame
        const fm = mat(D.frame === 'timber' ? '#9b6b43' : '#d8dadc');
        piece(a0, a1, head - .05, head, fm, false); piece(a0, a1, sill, sill + .05, fm, false);
      }
    }
    // roof
    root.add(box(CS, .24, CS, roofMat, x, ROOF + .12, z, true, !state.cutaway));
    const e = D.eaves;
    if (e > 0) for (const s in SIDE) {
      const [dr, dc] = SIDE[s]; if (isH(r + dr, c + dc)) continue;
      if (s === 'N' || s === 'S') root.add(box(CS, .16, e, roofMat, x, ROOF + .16, z + dr * (CS / 2 + e / 2), true, false));
      else root.add(box(e, .16, CS, roofMat, x + dc * (CS / 2 + e / 2), ROOF + .16, z, true, false));
    }
    if (e > 0) [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([dr, dc]) => { if (!isH(r + dr, c) && !isH(r, c + dc) && !isH(r + dr, c + dc)) root.add(box(e, .16, e, roofMat, x + dc * (CS / 2 + e / 2), ROOF + .16, z + dr * (CS / 2 + e / 2), true, false)); });
    // fascia line
    for (const s in SIDE) { const [dr, dc] = SIDE[s]; if (isH(r + dr, c + dc)) continue; const off = CS / 2 + e;
      if (s === 'N' || s === 'S') root.add(box(CS + (e ? 0 : .02), .1, .06, fasciaMat, x, ROOF + .04, z + dr * off, false)); else root.add(box(.06, .1, CS, fasciaMat, x + dc * off, ROOF + .04, z, false)); }
  });
  // room labels (visible when looking inside)
  if (state.cutaway) {
    const seen = new Set();
    cells.forEach(cell => { const k0 = key(cell.r, cell.c); if (seen.has(k0)) return; const grp = [], st = [cell]; seen.add(k0);
      while (st.length) { const q = st.pop(); grp.push(q); for (const s in SIDE) { const [dr, dc] = SIDE[s], nk = key(q.r + dr, q.c + dc); if (!seen.has(nk) && D.cells[nk] === cell.t) { seen.add(nk); st.push({r: q.r + dr, c: q.c + dc}); } } }
      const mr = grp.reduce((s, g) => s + g.r, 0) / grp.length, mc = grp.reduce((s, g) => s + g.c, 0) / grp.length;
      root.add(label(O.rooms[cell.t].icon + ' ' + O.rooms[cell.t].label, new THREE_.Vector3(OX + (mc + .5) * CS, 2.2, OZ + (mr + .5) * CS), 1.1));
    });
  }
  // solar panels
  if (D.pv > 0 && !state.cutaway) {
    const pAz = {N: 0, E: 90, S: 180, W: 270}[D.pvDir], phi = (pAz - D.rot) * RAD;
    const spots = []; cells.slice().sort((p, q) => (p.t === 'garage') - (q.t === 'garage') || p.r - q.r || p.c - q.c).forEach(({r, c}) => [[-.72, -.75], [.72, -.75], [-.72, .75], [.72, .75]].forEach(([u, v]) => spots.push([OX + (c + .5) * CS + u, OZ + (r + .5) * CS + v])));
    const pm = mat('#1d3a6b', {roughness: .3, metalness: .4}), fm = mat('#c9ccd1');
    for (let i = 0; i < Math.min(D.pv, spots.length); i++) {
      const g = new THREE_.Group(), p = box(1.05, .05, 1.45, pm, 0, 0, 0, true, false); g.add(p); g.add(box(1.1, .03, 1.5, fm, 0, -.03, 0, false, false));
      g.position.set(spots[i][0], ROOF + .55, spots[i][1]); g.rotation.order = 'YXZ'; g.rotation.y = -phi; g.rotation.x = -20 * RAD; root.add(g);
    }
  }
  // yard
  Object.entries(D.yard).forEach(([k, y]) => {
    const [r, c] = k.split(',').map(Number), x = OX + (c + .5) * CS, z = OZ + (r + .5) * CS;
    if (y === 'paving') root.add(box(CS, .06, CS, mat('#d6d0c2'), x, .04, z, false));
    if (y === 'garden') { root.add(box(CS - .3, .25, CS - .3, mat('#7a5a3c'), x, .13, z, true));
      const cols = ['#f6c945', '#ef6f8f', '#b07fe0', '#ffffff', '#ff8c42'];
      for (let i = 0; i < 9; i++) { const s = new THREE_.Mesh(new THREE_.IcosahedronGeometry(.32, 0), mat(i % 3 ? '#5f9e4a' : cols[i % 5], {flatShading: true})); s.position.set(x - .9 + (i % 3) * .9, .45, z - .9 + Math.floor(i / 3) * .9); s.castShadow = true; root.add(s); } }
    if (y === 'pool') { root.add(box(CS, .12, CS, mat('#ebe4d4'), x, .06, z, false)); root.add(box(CS - .6, .05, CS - .6, mat('#4fb7e3', {roughness: .1, metalness: .1}), x, .14, z, false)); }
    if (y === 'tank') { const t = new THREE_.Mesh(new THREE_.CylinderGeometry(.95, .95, 2.3, 24), mat('#7f9a86', {roughness: .6})); t.position.set(x, 1.15, z); t.castShadow = t.receiveShadow = true; root.add(t); }
    if (y === 'line') { root.add(box(.08, 2, .08, mat('#9aa0a6'), x, 1, z)); root.add(box(2.6, .04, .04, mat('#9aa0a6'), x, 1.9, z)); root.add(box(.04, .04, 2.6, mat('#9aa0a6'), x, 1.9, z));
      ['#ef6f8f', '#58b4ef', '#f6c945'].forEach((cc, i) => root.add(box(.5, .6, .03, mat(cc), x - .8 + i * .8, 1.55, z + .6))); }
    if (y === 'tree_d' || y === 'tree_e') tree(y, x, z, leafy);
    if (y === 'pergola' || y === 'patio') {
      const wm = mat('#8b5e34'), h = y === 'patio' ? 2.9 : 2.7;
      [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]].forEach(([u, v]) => root.add(box(.14, h, .14, wm, x + u, h / 2, z + v)));
      if (y === 'patio') root.add(box(CS + .2, .14, CS + .2, mat(th ? '#bbb' : '#a49d91'), x, h + .07, z));
      else { for (let i = 0; i < 6; i++) root.add(box(CS, .08, .1, wm, x, h + .06, z - 1.3 + i * .52)); root.add(box(.12, .14, CS, wm, x - 1.3, h - .05, z)); root.add(box(.12, .14, CS, wm, x + 1.3, h - .05, z));
        if (leafy) { for (let i = 0; i < 14; i++) { const s = new THREE_.Mesh(new THREE_.IcosahedronGeometry(.5, 0), mat('#5d9b45', {flatShading: true})); s.position.set(x - 1.2 + (i * .61 % 2.5), h + .25, z - 1.2 + (i * .37 % 2.5)); s.castShadow = true; root.add(s); } } }
    }
  });
  sunAndSky(D);
}
function tree(kind, x, z, leafy) {
  const trunk = new THREE_.Mesh(new THREE_.CylinderGeometry(.16, .26, kind === 'tree_e' ? 2.2 : 3, 8), mat('#6d4c33')); trunk.position.set(x, kind === 'tree_e' ? 1.1 : 1.5, z); trunk.castShadow = true; root.add(trunk);
  if (kind === 'tree_e') {
    [[3.2, 3.4, 2.4], [2.6, 3, 4.4], [1.8, 2.6, 6.2], [1.1, 2.2, 7.8]].forEach(([rr, h, y]) => { const c = new THREE_.Mesh(new THREE_.ConeGeometry(rr * .8, h, 8), mat('#2f6b45', {flatShading: true})); c.position.set(x, y, z); c.castShadow = true; c.receiveShadow = true; root.add(c); });
    return;
  }
  if (leafy) {
    [[0, 4.6, 0, 2.3], [-1.1, 4.1, .6, 1.6], [1.1, 4.3, -.5, 1.7], [.3, 5.6, .2, 1.5]].forEach(([dx, y, dz, rr]) => { const s = new THREE_.Mesh(new THREE_.IcosahedronGeometry(rr, 1), mat('#6fae4e', {flatShading: true})); s.position.set(x + dx, y, z + dz); s.castShadow = true; s.receiveShadow = true; root.add(s); });
  } else {
    const bm = mat('#7a5a40');
    [[0, 0], [60, 35], [140, -30], [220, 40], [300, -25]].forEach(([a, tilt]) => { const b = new THREE_.Mesh(new THREE_.CylinderGeometry(.05, .1, 2.6, 5), bm); b.position.set(x + Math.cos(a * RAD) * .6, 4.1, z + Math.sin(a * RAD) * .6); b.rotation.set(Math.sin(a * RAD) * tilt * RAD, 0, Math.cos(a * RAD) * tilt * RAD); b.castShadow = true; root.add(b); });
    const s = new THREE_.Mesh(new THREE_.IcosahedronGeometry(2.2, 1), mat('#b98b5f', {transparent: true, opacity: .18, flatShading: true})); s.position.set(x, 4.7, z); root.add(s);
  }
}
function label(text, pos, size, col) {
  const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = 512; cv.height = 128;
  c.font = '700 64px Outfit, sans-serif'; const w = Math.min(500, c.measureText(text).width + 40);
  c.fillStyle = 'rgba(255,253,248,.92)'; c.beginPath(); c.roundRect ? c.roundRect((512 - w) / 2, 14, w, 100, 40) : c.rect((512 - w) / 2, 14, w, 100); c.fill();
  c.fillStyle = col || '#2b2a24'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 256, 66);
  const sp = new THREE_.Sprite(new THREE_.SpriteMaterial({map: new THREE_.CanvasTexture(cv), depthTest: false, transparent: true}));
  sp.position.copy(pos); sp.scale.set(size * 4, size, 1); sp.renderOrder = 10; return sp;
}
function sunDir(D) {
  const s = E.sunVec(E.CLIMATES[D.climate].lat, SEASON[state.season].doy, state.hour);
  return toScene(D, s.E, s.N, s.U).normalize();
}
function sunAndSky(D) {
  const Cl = E.CLIMATES[D.climate], dir = sunDir(D), alt = Math.asin(Math.max(-1, Math.min(1, dir.y)));
  const day = Math.max(0, Math.min(1, alt / (12 * RAD)));
  sun.position.copy(dir.clone().multiplyScalar(80)); sun.target.position.set(0, 0, 0);
  sun.intensity = .95 * day; sun.visible = dir.y > 0;
  sun.color.set(alt < 15 * RAD ? 0xffd2a1 : 0xfff3dc);
  hemi.intensity = .22 + .33 * day;
  const sky = new THREE_.Color(dir.y > 0 ? (alt < 12 * RAD ? '#f6c79a' : '#a9d3f2') : '#1f2c4d');
  if (dir.y > 0 && alt < 12 * RAD) sky.lerp(new THREE_.Color('#a9d3f2'), alt / (12 * RAD));
  scene.background = sky;
  sunBall.position.copy(dir.clone().multiplyScalar(70)); sunBall.visible = dir.y > -.02;
  // sun paths for the three seasons
  clear(arcs);
  for (const s in SEASON) {
    const pts = [];
    for (let h = 3; h <= 21; h += .2) { const v = E.sunVec(Cl.lat, SEASON[s].doy, h); if (v.U < -.02) continue; pts.push(toScene(D, v.E, v.N, v.U).normalize().multiplyScalar(70)); }
    if (pts.length < 2) continue;
    const geo = new THREE_.BufferGeometry().setFromPoints(pts);
    const cur = s === state.season;
    const line = new THREE_.Line(geo, new THREE_.LineDashedMaterial({color: cur ? 0xffb300 : 0xffffff, dashSize: cur ? 2 : 1, gapSize: cur ? 1 : 1.5, transparent: true, opacity: cur ? .95 : .45}));
    line.computeLineDistances(); arcs.add(line);
    const mid = pts[Math.floor(pts.length / 2)];
    arcs.add(label(SEASON[s].label.split(' ')[0] + ' sun', mid.clone().add(new THREE_.Vector3(0, 3.5, 0)), 2.2, cur ? '#b36b00' : '#666'));
  }
  request();
}
function setSun(season, hour) { if (season) state.season = season; if (hour != null) state.hour = hour; if (!ok || !state.D) return; const leafyNow = E.foliage(SEASON[state.season].m, 'tree_d') > .5; if (season) build(state.D, state.a); else sunAndSky(state.D); return leafyNow; }
function setMode(o) { Object.assign(state, o); if (ok && state.D) build(state.D, state.a); }
function info(D) {
  const s = E.sunVec(E.CLIMATES[D.climate].lat, SEASON[state.season].doy, state.hour), alt = Math.asin(s.U) / RAD, az = (Math.atan2(s.E, s.N) / RAD + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return alt <= 0 ? '🌙 The sun has set' : `☀️ Sun ${Math.round(alt)}° high in the ${dirs[Math.round(az / 45) % 8]} sky`;
}
function snapshot(w, h) {
  if (!ok) return null;
  const pr = renderer.getPixelRatio(), cw = container.clientWidth, ch = container.clientHeight;
  renderer.setPixelRatio(1); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const out = document.createElement('canvas'); out.width = w; out.height = h; out.getContext('2d').drawImage(renderer.domElement, 0, 0);
  renderer.setPixelRatio(pr); if (cw) { renderer.setSize(cw, ch, false); camera.aspect = cw / ch; camera.updateProjectionMatrix(); }
  request(); return out;
}
window.H3D = {init, build, setSun, setMode, reset, info, snapshot, request, state, SEASON, heatCol, isOk: () => ok, resize};
})();
