import { LIB } from './landmarks.js?v=14';
import { geocode, liveTile, blankTile, LP } from './live.js?v=14';
import { tr, trn, LANG, LOC, localizeReg, applyDOM, setLang } from './i18n.js?v=14';
import * as THREE from './vendor/three.module.js';
const $ = id => document.getElementById(id);
let N = 128, NN = N * N, NC = N / 16; const CELL = 16, CH = 16;
// tipos de celda
const EMPTY = 0, ROAD = 1, WATER = 2, PARK = 3, FOREST = 4, RES = 5, COM = 6, IND = 7, CIVIC = 8, PLANT = 9, FIRE = 10, POLICE = 11, SCHOOL = 12, HOSP = 13, BRIDGE = 14;
const BUILT = new Set([RES, COM, IND, CIVIC]), SERVICE = new Set([PLANT, FIRE, POLICE, SCHOOL, HOSP]);
const POP = [0, 2, 6, 15, 36], JOBC = [0, 3, 10, 28, 65], JOBI = [0, 5, 14, 28, 40];
const view = $('view');

// ================= utilidades =================
const hash = (x, y, k = 0) => { let n = Math.imul(x + 11, 73856093) ^ Math.imul(y + 7, 19349663) ^ Math.imul(k + 3, 83492791); n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16; return ((n >>> 0) % 10000) / 10000; };
const pick = (a, r) => a[Math.floor(r * a.length) % a.length];
const tmpC = new THREE.Color();
function jit(hex, r1, r2, amt = .06) { tmpC.set(hex); tmpC.offsetHSL((r1 - .5) * .04, (r2 - .5) * amt * 2, (r1 - .5) * amt * 1.5); return '#' + tmpC.getHexString(); }
const WALL_RES = ['#f2e3c9', '#e8c9a0', '#d9b79a', '#efe6d8', '#c9d6c2', '#d8c3b5', '#f0d9a8', '#cfd8e6', '#e9d0d0'];
const ROOF_RES = ['#a8453a', '#7a3b2e', '#4b5563', '#8a5a3b', '#2f4f6f', '#6b3f3f', '#5d7a4a'];
const WALL_COM = ['#e8a33d', '#7fa9d8', '#d9607f', '#8fb8c9', '#c9a9d8', '#e0c070', '#9bc4a0'];
const WALL_IND = ['#9a9a8a', '#8a8f7a', '#a39a8a', '#7f8a96'];
function msg(t, ms = 1800) { const m = $('toast'); m.textContent = t; m.style.display = 'block'; clearTimeout(msg.t); msg.t = setTimeout(() => m.style.display = 'none', ms); }

// ================= escena =================
const _q = new URLSearchParams(location.search), LITE = _q.has('hq') ? false : (_q.has('lite') || localStorage.getItem('sac_q') === 'lite' || (localStorage.getItem('sac_q') !== 'hq' && (matchMedia('(pointer:coarse)').matches || innerWidth < 820)));
const renderer = new THREE.WebGLRenderer({ antialias: !LITE, alpha: true, preserveDrawingBuffer: !LITE, powerPreference: 'default' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.setClearColor(0, 0); renderer.domElement.className = 'gl';
view.insertBefore(renderer.domElement, view.firstChild);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, 1, 3000);
scene.fog = new THREE.Fog(0xcfe4f7, 100, 900);
const hemi = new THREE.HemisphereLight(0xdfefff, 0x6b7a55, 1.0); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 2.0); sun.position.set(-50, 90, 40); sun.castShadow = true; sun.shadow.mapSize.set(LITE ? 1024 : 4096, LITE ? 1024 : 4096); if (LITE) { sun.castShadow = false; renderer.shadowMap.enabled = false; }
Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 10, far: 300 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .04; scene.add(sun, sun.target);
let night = false, shadows = !LITE, ang = .8, elev = .78, dist = 80; const target = new THREE.Vector3(0, 0, 0);
function setCam() {
  cam.position.set(target.x + Math.sin(ang) * Math.cos(elev) * dist, Math.sin(elev) * dist, target.z + Math.cos(ang) * Math.cos(elev) * dist); cam.lookAt(target.x, 0, target.z);
  scene.fog.near = dist * 1.3 + 40; scene.fog.far = dist * 3.5 + 420; sun.target.position.set(target.x, 0, target.z); sun.position.set(target.x - 50, 90, target.z + 40); sun.target.updateMatrixWorld();
  const R = Math.min(70, dist * .8 + 14); Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R }); sun.shadow.camera.updateProjectionMatrix();
}
function resize() { const w = view.clientWidth, h = view.clientHeight; renderer.setPixelRatio(LITE ? 1 : Math.min(devicePixelRatio, 1.5)); renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }
addEventListener('resize', resize);

// ---- texturas / materiales ----
function tile(lit) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = lit ? '#000' : '#fff'; x.fillRect(0, 0, 64, 64);
  if (lit) { x.fillStyle = '#ffd98a'; x.fillRect(16, 14, 32, 30); } else { x.fillStyle = '#5f7f9e'; x.fillRect(14, 12, 36, 34); x.fillStyle = '#9ec3e0'; x.fillRect(16, 14, 32, 14); x.fillStyle = '#ddd'; x.fillRect(14, 46, 36, 4); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = lit ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const matWin = new THREE.MeshLambertMaterial({ map: tile(false), emissiveMap: tile(true), emissive: 0xffffff, emissiveIntensity: 0 });
const matPlain = new THREE.MeshLambertMaterial(), matWater = new THREE.MeshPhongMaterial({ specular: 0xbbd4ff, shininess: 90 }), matLamp = new THREE.MeshBasicMaterial();
const GEO = { box: new THREE.BoxGeometry(1, 1, 1), cone4: new THREE.ConeGeometry(.5, 1, 4).rotateY(Math.PI / 4), cone8: new THREE.ConeGeometry(.5, 1, 8), cyl: new THREE.CylinderGeometry(.5, .5, 1, 12), tower: new THREE.CylinderGeometry(.42, .55, 1, 14, 1, true), sphere: new THREE.IcosahedronGeometry(.5, 1) };
{ const sh = new THREE.Shape(); sh.moveTo(-.5, 0); sh.lineTo(.5, 0); sh.lineTo(0, 1); sh.closePath(); GEO.gable = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false }).translate(0, 0, -.5); }
const FH = .42, bodyGeos = new Map();
function bodyGeo(w, d, F) {
  const key = `${w}_${d}_${F}`; let g = bodyGeos.get(key); if (g) return g;
  g = new THREE.BoxGeometry(w, F * FH, d); const uv = g.attributes.uv, wT = Math.max(1, Math.round(w * 2.2)), dT = Math.max(1, Math.round(d * 2.2));
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v, u = uv.getX(i), vv = uv.getY(i); if (f === 2 || f === 3) uv.setXY(i, .03, .03); else uv.setXY(i, u * (f < 2 ? dT : wT), vv * F); }
  g.translate(0, F * FH / 2, 0); bodyGeos.set(key, g); return g;
}
let G = new Map();
const add = (key, geo, mat, x, y, z, rot, sx, sy, sz, color) => { let g = G.get(key); if (!g) { g = { geo, mat, a: [] }; G.set(key, g); } g.a.push([x, y, z, rot, sx, sy, sz, color]); };
const pb = (x, y0, z, w, h, d, color, rot = 0) => add('box' + (rot ? 'r' : ''), GEO.box, matPlain, x, y0 + h / 2, z, rot, w, h, d, color);
const pc = (x, y0, z, r, h, color, key = 'cyl', geo = GEO.cyl) => add(key, geo, matPlain, x, y0 + h / 2, z, 0, r * 2, h, r * 2, color);
const q5 = v => Math.round(v * 20) / 20;
function body(x, y0, z, w, d, F, rot, color) { w = q5(w); d = q5(d); add(`b${w}_${d}_${F}`, bodyGeo(w, d, F), matWin, x, y0, z, rot, 1, 1, 1, color); return y0 + F * FH; }
const off = (lx, lz, rot) => [lx * Math.cos(rot) + lz * Math.sin(rot), -lx * Math.sin(rot) + lz * Math.cos(rot)];
const gableRoof = (x, y, z, w, d, rh, rot, c) => add('gable', GEO.gable, matPlain, x, y, z, rot, w * 1.12, rh, d * 1.1, c);
const hipRoof = (x, y, z, w, d, rh, rot, c) => add('hip', GEO.cone4, matPlain, x, y + rh / 2, z, rot, w * 1.45, rh, d * 1.45, c);
function tree(x, y0, z, r) {
  const s = Math.floor(r * 21) % 3, sz = .75 + (r * 13 % 1) * .6, col = pick(['#2f7a3a', '#3b8a3f', '#4a9a45', '#27693a', '#5aa04a'], r * 5.3 % 1);
  pc(x, y0, z, .04, .16 * sz, '#6b4a2b');
  if (s === 0) add('canopy', GEO.sphere, matPlain, x, y0 + .29 * sz, z, 0, .34 * sz, .3 * sz, .34 * sz, col);
  else if (s === 1) { add('pine', GEO.cone8, matPlain, x, y0 + .3 * sz, z, 0, .32 * sz, .44 * sz, .32 * sz, col); add('pine', GEO.cone8, matPlain, x, y0 + .5 * sz, z, 0, .24 * sz, .34 * sz, .24 * sz, col); }
  else add('canopy', GEO.sphere, matPlain, x, y0 + .36 * sz, z, 0, .26 * sz, .5 * sz, .26 * sz, col);
}
const lamp = (x, y0, z) => { pc(x, y0, z, .012, .3, '#555a60'); add('lamp', GEO.sphere, matLamp, x, y0 + .31, z, 0, .07, .05, .07, '#ffe9a8'); };

// ================= estado de la ciudad =================
const S = {
  type: new Uint8Array(NN), zone: new Uint8Array(NN), level: new Uint8Array(NN), hh: new Uint8Array(NN), rc: new Uint8Array(NN),
  value: new Float32Array(NN), poll: new Float32Array(NN), power: new Uint8Array(NN), acc: new Uint8Array(NN), fireC: new Uint8Array(NN), polC: new Uint8Array(NN), schC: new Uint8Array(NN), hosC: new Uint8Array(NN),
  real: new Uint8Array(NN), rr: new Uint8Array(NN), B: [], R: [], skip: new Set(), money: 150000, day: 0, tax: 9, dem: { R: 0, C: 0, I: 0 }, pop: 0, jobs: 0, happy: 50, place: '', gx0: 0, gz0: 0, speed: 1
};
let META = null, groundPlane = null, gcv = null;
const GC = { 0: [168, 178, 140], 1: [64, 68, 76], 2: [70, 130, 195], 3: [104, 170, 90], 4: [78, 140, 74], 5: [206, 182, 150], 6: [170, 182, 205], 7: [176, 176, 160], 8: [185, 180, 165], 9: [220, 100, 60], 10: [220, 70, 60], 11: [70, 100, 200], 12: [230, 200, 70], 13: [245, 245, 245], 14: [120, 125, 130] };
function drawGround() { const g = gcv.getContext('2d'), im = g.createImageData(N, N); for (let k = 0; k < NN; k++) { const t = S.type[k], c = GC[t] || [0, 0, 0], f = t === 5 || t === 6 || t === 7 ? .75 + .25 * Math.min(1, S.level[k] / 3) : 1; im.data[k * 4] = c[0] * f; im.data[k * 4 + 1] = c[1] * f; im.data[k * 4 + 2] = c[2] * f; im.data[k * 4 + 3] = 255; } g.putImageData(im, 0, 0); g.lineCap = 'round'; const byC = { a: [], b: [], c: [], d: [] }; for (const r of S.R) if (S.rr[r.k]) (byC[r.c] || byC.d).push(r); const W = { a: 1.8, b: 1.3, c: 1, d: .7 }, CO = { a: '#3a3e46', b: '#454a52', c: '#555a62', d: '#6a6f77' }; for (const c of ['d', 'c', 'b', 'a']) { g.strokeStyle = CO[c]; g.lineWidth = W[c]; g.beginPath(); for (const r of byC[c]) { g.moveTo(r.x0 + N / 2, r.z0 + N / 2); g.lineTo(r.x1 + N / 2, r.z1 + N / 2); } g.stroke(); } groundPlane.userData.tex.needsUpdate = true; }
function setGrid(n) {
  N = n; NN = N * N; NC = N / CH; const a = (T, v) => new T(NN);
  Object.assign(S, { type: a(Uint8Array), zone: a(Uint8Array), level: a(Uint8Array), hh: a(Uint8Array), rc: a(Uint8Array), value: a(Float32Array), poll: a(Float32Array), power: a(Uint8Array), acc: a(Uint8Array), fireC: a(Uint8Array), polC: a(Uint8Array), schC: a(Uint8Array), hosC: a(Uint8Array), real: a(Uint8Array), rr: a(Uint8Array), zt: a(Uint8Array) });
  chunks = new Array(NC * NC).fill(null); const mn = document.getElementById('mini'); mn.width = mn.height = N;
  if (groundPlane) { scene.remove(groundPlane); groundPlane.geometry.dispose(); }
  gcv = document.createElement('canvas'); gcv.width = gcv.height = N; const tex = new THREE.CanvasTexture(gcv); tex.magFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace; groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(N, N).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, color: 0xd8d8d8 })); groundPlane.position.y = -.02; scene.add(groundPlane); groundPlane.userData.tex = tex;
}
const idx = (i, j) => j * N + i, inb = (i, j) => i >= 0 && j >= 0 && i < N && j < N;
const isRoad = (i, j) => inb(i, j) && (S.type[idx(i, j)] === ROAD || S.type[idx(i, j)] === BRIDGE);

// ================= importación: geometría real -> rejilla =================
function pipFlat(x, z, f) { let c = false; const n = f.length; for (let a = 0, b = n - 2; a < n; b = a, a += 2) { const xi = f[a], zi = f[a + 1], xj = f[b], zj = f[b + 1]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi + 1e-12) + xi) c = !c; } return c; }
function clusterBlocks() {
  const B = S.B, n = B.length, par = new Int32Array(n); for (let i = 0; i < n; i++) par[i] = i; const find = a => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  const bb = new Float32Array(n * 4), grid = new Map(), E = .05;
  for (let i = 0; i < n; i++) { const r = B[i].ring; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let q = 0; q < r.length; q += 2) { x0 = Math.min(x0, r[q]); x1 = Math.max(x1, r[q]); z0 = Math.min(z0, r[q + 1]); z1 = Math.max(z1, r[q + 1]); } bb[i * 4] = x0 - E; bb[i * 4 + 1] = x1 + E; bb[i * 4 + 2] = z0 - E; bb[i * 4 + 3] = z1 + E;
    for (let a = Math.floor(x0); a <= Math.floor(x1); a++) for (let b = Math.floor(z0); b <= Math.floor(z1); b++) { const k = a * 4096 + b; let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(i); } }
  for (const l of grid.values()) { if (l.length > 60) continue; for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) { const i = l[a], j = l[b]; if (bb[i * 4] <= bb[j * 4 + 1] && bb[j * 4] <= bb[i * 4 + 1] && bb[i * 4 + 2] <= bb[j * 4 + 3] && bb[j * 4 + 2] <= bb[i * 4 + 3]) { const ra = find(i), rb = find(j); if (ra !== rb) par[ra] = rb; } } }
  const groups = new Map(); for (let i = 0; i < n; i++) { const r = find(i); B[i].cl = r; let g = groups.get(r); if (!g) groups.set(r, g = []); g.push(B[i]); }
  for (const g of groups.values()) { g.forEach(b => b.cn = g.length); if (g.length < 3) continue; const hs = g.map(b => b.h).sort((a, b) => a - b), med = hs[hs.length >> 1], kc = {}; g.forEach(b => kc[b.kind] = (kc[b.kind] || 0) + 1); const kind = Object.keys(kc).sort((a, b) => kc[b] - kc[a])[0];
    g.forEach(b => { const r = hash(b.id, 5, 7); b.h = Math.max(6.6, med + (r < .25 ? -3.3 : r > .85 ? 3.3 : 0)); b.kind = kind; }); }
}
const ZK = { port: 1, air: 2, ind: 3, com: 4, uni: 5, hos: 6, sta: 7, tour: 8 };
function rasterize(tiles) {
  S.zt.fill(0);
  S.D = null; S.B = []; S.R = []; const gx0 = S.gx0, gz0 = S.gz0, cov = { r: new Float32Array(NN), c: new Float32Array(NN), i: new Float32Array(NN), p: new Float32Array(NN), w: new Float32Array(NN) }, hs = new Float32Array(NN);
  const water = new Uint8Array(NN), wcnt = new Int8Array(NN), whole = new Uint8Array(NN), park = new Uint8Array(NN), forest = new Uint8Array(NN), road = new Uint8Array(NN), br = new Uint8Array(NN);
  const cellRange = (f) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < f.length; k += 2) { x0 = Math.min(x0, f[k]); x1 = Math.max(x1, f[k]); z0 = Math.min(z0, f[k + 1]); z1 = Math.max(z1, f[k + 1]); } return [Math.max(0, Math.floor((x0 - gx0) / CELL)), Math.min(N - 1, Math.floor((x1 - gx0) / CELL)), Math.max(0, Math.floor((z0 - gz0) / CELL)), Math.min(N - 1, Math.floor((z1 - gz0) / CELL))]; };
  const fillPoly = (f, cb) => { const [i0, i1, j0, j1] = cellRange(f); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { let c = 0; for (const [a, b] of [[.25, .25], [.75, .25], [.25, .75], [.75, .75]]) if (pipFlat(gx0 + (i + a) * CELL, gz0 + (j + b) * CELL, f)) c++; if (c >= 2) cb(idx(i, j)); } };
  const walk = (f, cb) => {
    let prev = -1, pi = 0, pj = 0;
    for (let k = 0; k + 3 < f.length; k += 2) {
      const x0 = f[k], z0 = f[k + 1], x1 = f[k + 2], z1 = f[k + 3], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 3));
      for (let s = 0; s <= n; s++) {
        const i = Math.floor((x0 + (x1 - x0) * s / n - gx0) / CELL), j = Math.floor((z0 + (z1 - z0) * s / n - gz0) / CELL); if (!inb(i, j)) { prev = -1; continue; }
        if (prev >= 0 && (i !== pi || j !== pj)) { if (i !== pi && j !== pj) cb(idx(i, pj)); }
        if (i !== pi || j !== pj || prev < 0) cb(idx(i, j)); prev = 1; pi = i; pj = j;
      }
    }
  };
  for (const d of tiles) {
    for (const [ring, holes] of d.water) { fillPoly(ring, k => { if (wcnt[k] < 100) wcnt[k]++; }); if (holes) for (const h of holes) fillPoly(h, k => { whole[k] = 1; }); }
    for (const [zk, zf] of d.zones || []) fillPoly(zf, k => { S.zt[k] = ZK[zk] || 0; });
    for (const [, pts] of d.wlines) walk(pts, k => water[k] = 1);
    for (const [kind, ring] of d.green) fillPoly(ring, k => { if (kind === 'w') forest[k] = 1; else park[k] = 1; });
    for (const [cls, w, b, pts] of d.roads) {
      for (let q = 0; q + 3 < pts.length; q += 2) { const x0 = (pts[q] - gx0) / CELL - N / 2, z0 = (pts[q + 1] - gz0) / CELL - N / 2, x1 = (pts[q + 2] - gx0) / CELL - N / 2, z1 = (pts[q + 3] - gz0) / CELL - N / 2, ci = Math.floor(x0 + N / 2), cj = Math.floor(z0 + N / 2); if (inb(ci, cj)) S.R.push({ k: idx(ci, cj), x0, z0, x1, z1, w: Math.max(.1, Math.min(.7, (w || 6) / 16)), c: cls, b }); } const c = cls === 'a' ? 3 : cls === 'b' ? 2 : cls === 'c' ? 1 : 0; if (!c) continue; walk(pts, k => { if (c > road[k]) road[k] = c; if (b) br[k] = 1; }); }
    for (const [h, kind, bcol, rf, hf] of d.blds) {
      { let cx = 0, cz = 0, n = rf.length / 2; for (let q = 0; q < rf.length; q += 2) { cx += rf[q]; cz += rf[q + 1]; } const ci = Math.floor((cx / n - gx0) / CELL), cj = Math.floor((cz / n - gz0) / CELL); if (inb(ci, cj)) { const w = []; for (let q = 0; q < rf.length; q += 2) w.push((rf[q] - gx0) / CELL - N / 2, (rf[q + 1] - gz0) / CELL - N / 2); const hw = hf.map(hh => { const o = []; for (let q = 0; q < hh.length; q += 2) o.push((hh[q] - gx0) / CELL - N / 2, (hh[q + 1] - gz0) / CELL - N / 2); return o; }); S.B.push({ k: idx(ci, cj), h, kind, bcol, ring: w, holes: hw, id: S.B.length }); } }
      const [i0, i1, j0, j1] = cellRange(rf); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        let c = 0; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const x = gx0 + (i + (a + .5) / 4) * CELL, z = gz0 + (j + (b + .5) / 4) * CELL; if (pipFlat(x, z, rf)) { let inh = false; for (const hh of hf) if (pipFlat(x, z, hh)) { inh = true; break; } if (!inh) c++; } }
        if (c) { const k = idx(i, j), fr = c / 16; cov[kind === 'w' ? 'p' : kind][k] += fr; hs[k] += fr * h; }
      }
    }
  }
  for (let k = 0; k < NN; k++) if (wcnt[k] > 0 && !whole[k]) water[k] = 1;
  const T = S.type; T.fill(0); S.zone.fill(0); S.level.fill(0); S.hh.fill(1); S.rc.fill(0);
  for (let k = 0; k < NN; k++) {
    if (water[k]) { if (road[k]) { T[k] = BRIDGE; S.rc[k] = road[k]; } else T[k] = WATER; continue; }
    if (road[k]) { T[k] = br[k] ? BRIDGE : ROAD; S.rc[k] = road[k]; continue; }
    const tot = cov.r[k] + cov.c[k] + cov.i[k] + cov.p[k];
    if (tot >= .22) {
      const ah = hs[k] / tot, m = Math.max(cov.r[k], cov.c[k], cov.i[k], cov.p[k]);
      T[k] = m === cov.r[k] ? RES : m === cov.c[k] ? COM : m === cov.i[k] ? IND : CIVIC; S.level[k] = ah < 8 ? 1 : ah < 16 ? 2 : ah < 30 ? 3 : 4; S.hh[k] = Math.max(1, Math.min(9, Math.round(ah / 3.2 - 1)));
      S.zone[k] = T[k] === CIVIC ? COM : T[k]; continue;
    }
    T[k] = forest[k] ? FOREST : park[k] ? PARK : EMPTY;
  }
  clusterBlocks();
  S.rr.fill(0); for (const r of S.R) S.rr[r.k] = 1; for (let k = 0; k < NN; k++) if (T[k] === ROAD || T[k] === BRIDGE) S.rr[k] = 1;
  S.real.fill(0); for (let k = 0; k < NN; k++) if (BUILT.has(T[k])) S.real[k] = 1; for (const b of S.B) { const t = T[b.k]; if (t === RES || t === COM || t === IND || t === CIVIC || t === EMPTY) S.real[b.k] = 1; }
  // puente solo si tiene agua al lado
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (T[idx(i, j)] === BRIDGE) { let w = false; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inb(i + a, j + b) && T[idx(i + a, j + b)] === WATER) w = true; if (!w) T[idx(i, j)] = ROAD; }
}

// ================= simulación =================
function neigh4(i, j, f) { f(i + 1, j); f(i - 1, j); f(i, j + 1); f(i, j - 1); }
function recomputeAccess() { // distancia a calle (<=3)
  const A = S.acc; A.fill(9); const q = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (isRoad(i, j)) { A[idx(i, j)] = 0; q.push(i, j); }
  for (let h = 0; h < q.length; h += 2) { const i = q[h], j = q[h + 1], d = A[idx(i, j)]; if (d >= 3) continue; neigh4(i, j, (a, b) => { if (inb(a, b) && A[idx(a, b)] > d + 1) { A[idx(a, b)] = d + 1; q.push(a, b); } }); }
}
function recomputePower() { // conducción: calles y celdas no vacías propagan desde las centrales
  const P = S.power; P.fill(0); const q = [];
  for (let k = 0; k < NN; k++) if (S.type[k] === PLANT) { P[k] = 1; q.push(k % N, (k / N) | 0); }
  const cond = k => { const t = S.type[k]; return t !== EMPTY && t !== WATER && t !== FOREST && t !== PARK || S.zone[k] > 0; };
  for (let h = 0; h < q.length; h += 2) { const i = q[h], j = q[h + 1]; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { if (!a && !b) continue; const x = i + a, y = j + b; if (inb(x, y) && !P[idx(x, y)] && cond(idx(x, y))) { P[idx(x, y)] = 1; q.push(x, y); } } }
}
function recomputeFields() {
  S.fireC.fill(0); S.polC.fill(0); S.schC.fill(0); S.hosC.fill(0); S.poll.fill(0); const V = S.value; V.fill(.35);
  const spread = (k, r, arr, v) => { const i0 = k % N, j0 = (k / N) | 0; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const x = i0 + a, y = j0 + b; if (!inb(x, y)) continue; const d = Math.hypot(a, b); if (d <= r) arr[idx(x, y)] = Math.min(255, arr[idx(x, y)] + v); } };
  const addf = (k, r, arr, v) => { const i0 = k % N, j0 = (k / N) | 0; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const x = i0 + a, y = j0 + b; if (!inb(x, y)) continue; const d = Math.hypot(a, b); if (d <= r) arr[idx(x, y)] += v * (1 - d / (r + 1)); } };
  for (let k = 0; k < NN; k++) {
    const t = S.type[k];
    if (t === FIRE) spread(k, 14, S.fireC, 1); else if (t === POLICE) spread(k, 14, S.polC, 1); else if (t === SCHOOL) spread(k, 12, S.schC, 1); else if (t === HOSP) spread(k, 18, S.hosC, 1);
    else if (t === PARK) { if (((k % N) + ((k / N) | 0)) % 2 === 0) addf(k, 4, V, .24); } else if (t === FOREST) { if (((k % N) & 1) === 0 && ((((k / N) | 0)) & 1) === 0) addf(k, 3, V, .2); } else if (t === WATER) { if ((k % N) % 3 === 0 && ((k / N) | 0) % 3 === 0) { const i0 = k % N, j0 = (k / N) | 0; if (inb(i0 + 1, j0) && S.type[k + 1] !== WATER || inb(i0 - 1, j0) && S.type[k - 1] !== WATER || inb(i0, j0 + 1) && S.type[k + N] !== WATER || inb(i0, j0 - 1) && S.type[k - N] !== WATER) addf(k, 3, V, .36); } }
    else if (t === IND) { addf(k, 5, S.poll, .5 * S.level[k]); addf(k, 5, V, -.1 * S.level[k]); } else if (t === PLANT) { addf(k, 7, S.poll, 3); addf(k, 6, V, -.3); }
    else if (t === ROAD || t === BRIDGE) addf(k, 2, S.poll, .08 * S.rc[k]);
    else if (t === COM && S.level[k] > 1) addf(k, 3, V, .03);
  }
  for (let k = 0; k < NN; k++) V[k] = Math.max(0, Math.min(1, V[k] + (S.fireC[k] ? .06 : 0) + (S.polC[k] ? .06 : 0) + (S.schC[k] ? .08 : 0) + (S.hosC[k] ? .05 : 0) - S.poll[k] * .05));
}
function totals() {
  let pop = 0, jc = 0, ji = 0, ok = 0, n = 0;
  for (let k = K0(); k < K1(); k++) { if (!inK(k)) continue; const t = S.type[k], l = S.level[k]; if (t === RES) { pop += POP[l]; n++; if (S.power[k] && S.acc[k] <= 3) ok += S.value[k]; } else if (t === COM) jc += JOBC[l]; else if (t === IND) ji += JOBI[l]; else if (t === CIVIC) jc += 8; }
  S.pop = pop; S.jobs = jc + ji; S.jc = jc; S.ji = ji;
  const cl = v => Math.max(-1, Math.min(1, v)), tb = (9 - S.tax) * .06;
  const ep = S.ext ? S.ext.pop : 0, ej = S.ext ? S.ext.jobs : 0, bs = S.bias || { R: 0, C: 0, I: 0 }, jE = S.jobs + ej, pE = pop + ep;
  S.dem.R = cl((jE * 1.1 - pop * .5) / (pop * .5 + jE + 60) * 2 + tb + .2 + bs.R); S.dem.C = cl((pE * .32 - jc) / (pE * .32 + jc + 60) * 2 + tb + bs.C); S.dem.I = cl((pE * .12 - ji) / (pE * .12 + ji + 60) * 2 + tb + bs.I);
  const unemp = pop > 0 ? Math.max(0, 1 - S.jobs / (pop * .5)) : 0; let sv = 0; let svn = 0; for (let k = K0(); k < K1(); k += 7) { if (!inK(k)) continue; svn++; sv += S.fireC[k] + S.polC[k] + S.schC[k] > 0 ? 1 : 0; }
  S.happy = Math.round(Math.max(0, Math.min(100, 70 - unemp * 40 - Math.max(0, S.tax - 10) * 4 + (ok / Math.max(1, n)) * 40 - 5 + Math.min(15, sv / Math.max(1, svn) * 20))));
}
const K0 = () => S.D ? S.D.j0 * N : 0, K1 = () => S.D ? (S.D.j1 + 1) * N : NN, inK = k => !S.D || ((k % N) >= S.D.i0 && (k % N) <= S.D.i1), rk = () => { if (!S.D) return (Math.random() * NN) | 0; const D = S.D; return (D.j0 + ((Math.random() * (D.j1 - D.j0 + 1)) | 0)) * N + D.i0 + ((Math.random() * (D.i1 - D.i0 + 1)) | 0); };
let dirty = new Set(), dirtyAll = false;
function markCell(i, j) { for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b; if (inb(x, y)) dirty.add(((y / CH) | 0) * NC + ((x / CH) | 0)); } }
let topoDirty = true, fieldsDirty = true;
function simTick() {
  S.day++;
  if (topoDirty) { recomputeAccess(); recomputePower(); topoDirty = false; fieldsDirty = true; }
  if ((fieldsDirty && S.day - (S._fd || -99) >= 20) || S.day % 60 === 0) { recomputeFields(); fieldsDirty = false; S._fd = S.day; }
  if (S.day % 5 === 1) totals();
  if (S.day % 10 === 0) { advisorTick(); goalsTick(); } if (S.day % 45 === 0 && Math.random() < .55) fireEvent();
  for (let s = 0, SM = Math.min(8000, (S.D ? S.D.n : NN) * .03 | 0); s < SM; s++) {
    const k = rk(), t = S.type[k], z = S.zone[k], i = k % N, j = (k / N) | 0, ok = S.power[k] && S.acc[k] <= 3;
    if (z && !BUILT.has(t) && t === EMPTY) { // parcela zonificada vacía
      const dm = z === RES ? S.dem.R : z === COM ? S.dem.C : S.dem.I;
      if (ok && dm > 0 && Math.random() < dm * .35 * (.4 + S.value[k])) { S.type[k] = z; S.level[k] = 1; S.hh[k] = 1 + (Math.random() * 2 | 0); markCell(i, j); fieldsDirty = true; }
    } else if (BUILT.has(t) && t !== CIVIC) {
      const dm = t === RES ? S.dem.R : t === COM ? S.dem.C : S.dem.I, l = S.level[k];
      if (!ok) { if (Math.random() < .08) { S.level[k] = Math.max(0, l - 1); if (!S.level[k]) { S.type[k] = EMPTY; S.hh[k] = 1; S.real[k] = 0; } else S.hh[k] = Math.max(1, S.hh[k] - 2); markCell(i, j); fieldsDirty = true; } continue; }
      const need = t === RES ? S.value[k] > [.2, .35, .5, .65][l - 1 > 3 ? 3 : l - 1] : true, svc = l < 3 || (S.fireC[k] && S.polC[k]) || (l < 4 && S.fireC[k]);
      if (l < 4 && dm > .15 && need && svc && Math.random() < dm * .08) { S.level[k] = l + 1; S.hh[k] = Math.min(9, S.hh[k] + 2); markCell(i, j); fieldsDirty = true; }
      else if (l > 1 && dm < -.9 && Math.random() < .03) { S.level[k] = l - 1; S.hh[k] = Math.max(1, S.hh[k] - 2); markCell(i, j); fieldsDirty = true; }
    }
  }
  if (S.day % 3 === 0) for (let k = K0(); k < K1(); k++) { if (!inK(k)) continue; const z = S.zone[k]; if (z && S.type[k] === EMPTY && !S.real[k]) { const dm = z === RES ? S.dem.R : z === COM ? S.dem.C : S.dem.I; if (dm > 0 && S.power[k] && S.acc[k] <= 3 && Math.random() < dm * .5 * (.4 + S.value[k])) { S.type[k] = z; S.level[k] = 1; S.hh[k] = 1 + (Math.random() * 2 | 0); markCell(k % N, (k / N) | 0); fieldsDirty = true; } } }
  if (S.day % 30 === 0) { // mensual
    let roads = 0, upkeep = 0; for (let k = K0(); k < K1(); k++) { if (!inK(k)) continue; const t = S.type[k]; if (t === ROAD || t === BRIDGE) roads++; else if (t === PLANT) upkeep += 3000; else if (t === FIRE || t === POLICE) upkeep += 900; else if (t === SCHOOL) upkeep += 700; else if (t === HOSP) upkeep += 1500; }
    const inc = (S.pop * ((S.D || S.small) ? 11 : 1) + S.jobs * ((S.D || S.small) ? 6 : .6)) * S.tax / 100; S.money += Math.round(inc - roads * .5 - upkeep); S.last = { inc: Math.round(inc), exp: Math.round(roads * .5 + upkeep) }; S.debt = S.money < -30000 ? (S.debt || 0) + 1 : 0; if (S.D && S.debt >= 8 && !S._end) { S._end = 1; endModal(false); }
  }
}

// ================= render por chunks =================
let chunks = new Array(NC * NC).fill(null);
const ZC = { 5: '#b9dba7', 6: '#a9c2e6', 7: '#e6dca0' };
function cellDraw(i, j) {
  const k = idx(i, j), t = S.type[k], X = i - N / 2 + .5, Z = j - N / 2 + .5, r1 = hash(i, j, 1), r2 = hash(i, j, 2), r3 = hash(i, j, 3), r4 = hash(i, j, 4), r5 = hash(i, j, 5), hh = S.hh[k], l = S.level[k], z = S.zone[k];
  const road = (a, b) => isRoad(a, b), at = (a, b) => inb(a, b) ? S.type[idx(a, b)] : -1;
  let rot = 0; for (const [dx, dy, r] of [[0, -1, Math.PI], [1, 0, Math.PI / 2], [0, 1, 0], [-1, 0, -Math.PI / 2]]) if (road(i + dx, j + dy)) { rot = r; break; }
  if (t === WATER) { const deep = at(i + 1, j) === WATER && at(i - 1, j) === WATER && at(i, j + 1) === WATER && at(i, j - 1) === WATER; add('water', GEO.box, matWater, X, -.02, Z, 0, 1, .16, 1, deep ? '#2f74ba' : '#4a95d6'); return; }
  let gc;
  if ((t === ROAD || t === BRIDGE) && S.rr[k] === 1) gc = '#b4b2aa';
  else if (t === ROAD || t === BRIDGE) gc = S.rc[k] === 3 ? '#383c44' : '#4a4f57';
  else if (t === EMPTY) gc = z ? ZC[z] : jit('#a3b98a', r1, r2, .05);
  else if (t === PARK) gc = jit('#5fb257', r1, r2, .05); else if (t === FOREST) gc = jit('#4f9a4a', r1, r2, .05);
  else if (t === RES) gc = jit('#8fbf78', r1, r2, .04); else if (t === COM || t === CIVIC) gc = '#a8aaa3'; else if (t === IND) gc = '#a09f94'; else gc = '#a3a69c';
  add('ground', GEO.box, matPlain, X, 0, Z, 0, 1, .2, 1, gc); const y0 = .1;
  if ((t === ROAD || t === BRIDGE) && S.rr[k] === 1) return;
  if (t === ROAD || t === BRIDGE) {
    if (t === BRIDGE) { pb(X, y0, Z, 1, .1, 1, '#8a8f95'); for (const s of [-1, 1]) { if (road(i - 1, j) || road(i + 1, j)) pb(X, .2, Z + s * .46, 1, .1, .05, '#c7ccd2'); if (road(i, j - 1) || road(i, j + 1)) pb(X + s * .46, .2, Z, .05, .1, 1, '#c7ccd2'); } }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = at(i + dx, j + dy); if (a >= 0 && a !== ROAD && a !== BRIDGE && a !== WATER && t !== BRIDGE) { pb(X + dx * .43, y0, Z + dy * .43, dx ? .14 : 1, .035, dy ? .14 : 1, '#b9bbb5'); if (r1 < .2 && (i + j) % 2 === 0) lamp(X + dx * .43, y0 + .035, Z + dy * .43); } }
    const hz = road(i - 1, j) && road(i + 1, j), vt = road(i, j - 1) && road(i, j + 1);
    if (hz !== vt) { const ln = S.rc[k] === 3 ? '#f2d34d' : '#d7d7d0'; if (hz) { pb(X - .25, .2, Z, .22, .004, .035, ln); pb(X + .25, .2, Z, .22, .004, .035, ln); } else { pb(X, .2, Z - .25, .035, .004, .22, ln); pb(X, .2, Z + .25, .035, .004, .22, ln); } }
    else if (hz && vt) for (let q = -2; q <= 2; q++) { pb(X + q * .17, .2, Z - .39, .08, .004, .16, '#e8e8e8'); pb(X + q * .17, .2, Z + .39, .08, .004, .16, '#e8e8e8'); }
    return;
  }
  if (S.real[k] && (t === EMPTY || BUILT.has(t))) return;
  const wall = () => jit(pick(WALL_RES, r1), r2, r3), roof = () => pick(ROOF_RES, r4);
  switch (t) {
    case EMPTY: if (r1 < .18) tree(X + (r2 - .5) * .7, y0, Z + (r3 - .5) * .7, r4); if (z) { pb(X, y0, Z, .9, .01, .9, ZC[z]); } break;
    case FOREST: for (let q = 0; q < 2 + (r3 > .5 ? 1 : 0); q++) tree(X + (hash(i, j, 10 + q) - .5) * .7, y0, Z + (hash(i, j, 20 + q) - .5) * .7, hash(i, j, 30 + q)); break;
    case PARK: if (r3 < .6) tree(X + (r1 - .5) * .6, y0, Z + (r2 - .5) * .6, r4); for (let q = 0; q < 3; q++) if (hash(i, j, 40 + q) < .5) pb(X + (hash(i, j, 50 + q) - .5) * .8, y0, Z + (hash(i, j, 60 + q) - .5) * .8, .05, .06, .05, pick(['#ff6b8a', '#ffd93d', '#fff', '#c77dff'], hash(i, j, 70 + q))); pb(X, y0, Z, .12, .01, 1, '#d8cfae'); break;
    case RES: {
      if (l <= 1) { const F = hh >= 2 ? 2 : 1, w = .46 + r2 * .22, d = .46 + r3 * .18, top = body(X, y0, Z, w, d, F, rot, wall()); if (r4 < .55) gableRoof(X, top, Z, w, d, .22 + r5 * .12, rot, roof()); else hipRoof(X, top, Z, w, d, .2 + r5 * .1, rot, roof()); if (r1 < .4) { const [ox, oz] = off(w * .25, 0, rot); pb(X + ox, top + .12, Z + oz, .07, .22, .07, '#7a6a5a'); } if (r2 < .45) { const [ox, oz] = off(-w * .3, d * .5 + .12, rot); tree(X + ox, y0, Z + oz, r3); } }
      else if (l === 2) { const F = Math.min(5, 2 + Math.max(1, hh - 1)), top = body(X, y0, Z, .84, .62, F, rot, wall()); pb(X, top, Z, .88, .05, .66, '#8a8f95'); if (r1 < .6) pb(X + .2, top + .05, Z, .16, .1, .14, '#9aa0a6'); }
      else if (l === 3) { const F = Math.min(8, 3 + hh), top = body(X, y0, Z, .84, .66, F, rot, wall()); pb(X, top, Z, .88, .05, .7, '#8a8f95'); pb(X - .15, top + .05, Z, .2, .12, .18, '#9aa0a6'); }
      else { const F = Math.min(13, 5 + hh); let top = body(X, y0, Z, .56, .56, F, rot, jit(pick(['#c9a9b4', '#b8a9d0', '#d0b79a', '#a9c0d0'], r1), r2, r3)); top = body(X, top, Z, .38, .38, 1, rot, '#9aa0a6'); pc(X, top, Z, .015, .3, '#bbb'); }
      break;
    }
    case COM: {
      const col = jit(pick(WALL_COM, r1), r2, r3);
      if (l <= 1) { const top = body(X, y0, Z, .86, .62, 1 + (hh > 2 ? 1 : 0), rot, col); pb(X, top, Z, .9, .05, .66, '#6b6f75'); const [ox, oz] = off(0, .39, rot); pb(X + ox, y0 + .22, Z + oz, .78, .04, .18, pick(['#d94f4f', '#3d8bd9', '#f2c14e', '#4fbf7a'], r4), rot); if (r5 < .3) pb(X, top + .05, Z, .5, .12, .3, '#d95f3b'); }
      else if (l === 2) { const F = Math.min(8, 3 + hh), w = .7 + r1 * .1, top = body(X, y0, Z, w, .64, F, rot, jit(pick(['#7fa9d8', '#8fb8c9', '#9bb0d0'], r3), r4, r5)); pb(X, top, Z, w + .02, .04, .68, '#6b7a8a'); pb(X + .1, top + .04, Z, .18, .1, .18, '#9aa0a6'); }
      else if (l === 3) { const F = Math.min(11, 5 + hh), top = body(X, y0, Z, .78, .55, F, rot, jit('#b79ad8', r1, r2)); pb(X, top, Z, .82, .1, .59, pick(['#6a3fa0', '#a03f6a', '#3f6aa0'], r3)); }
      else { const base = body(X, y0, Z, .88, .88, 2, rot, '#7f93ab'); const F = Math.min(14, 6 + Math.round(hh * 1.1)); let top = body(X, base, Z, .6, .6, F, rot, jit('#5b86bd', r1, r2)); top = body(X, top, Z, .4, .4, 2, rot, '#6f8fb8'); pc(X, top, Z, .012, .5 + r3 * .3, '#cfd5dc'); add('lamp', GEO.sphere, matLamp, X, top + .55 + r3 * .3, Z, 0, .06, .06, .06, '#ff5050'); }
      break;
    }
    case IND: {
      if (r1 < .4) { const top = body(X, y0, Z, .94, .82, 1, rot, jit(pick(WALL_IND, r2), r3, r4)); pb(X, top, Z, .96, .04, .84, '#6b7078'); const [ox, oz] = off(0, .42, rot); pb(X + ox, y0, Z + oz, .4, .22, .02, '#3a3f47', rot); }
      else { const F = 1 + (l > 2 ? 1 : 0), top = body(X, y0, Z, .92, .78, F, rot, jit(pick(WALL_IND, r2), r3, r4)); for (let q = -1; q <= 1; q++) { const [ox, oz] = off(q * .3, 0, rot); gableRoof(X + ox, top, Z + oz, .3, .76, .18, rot + Math.PI / 2, '#7b8088'); } if (r4 < .75) { const [ox, oz] = off(.35, -.25, rot); pc(X + ox, top, Z + oz, .07, .6 + l * .15, '#8a5a4a'); } }
      break;
    }
    case CIVIC: { const c = Math.floor(r1 * 3); if (c === 0) { body(X, y0, Z, .5, .82, 2, rot, '#e6dfcf'); gableRoof(X, y0 + 2 * FH, Z, .5, .82, .25, rot, '#7a4a3a'); const [ox, oz] = off(0, .35, rot); const top = body(X + ox, y0, Z + oz, .26, .26, 4, rot, '#e6dfcf'); add('cone4', GEO.cone4, matPlain, X + ox, top + .3, Z + oz, 0, .36, .6, .36, '#5a4a6a'); } else if (c === 1) { const top = body(X, y0, Z, .9, .62, 3, rot, '#e0cf9a'); add('canopy', GEO.sphere, matPlain, X, top + .1, Z, 0, .4, .36, .4, '#3f8f8a'); } else { const top = body(X, y0, Z, .9, .6, 2, rot, '#c9ad8a'); pb(X, top, Z, .94, .04, .64, '#8a7050'); } break; }
    case PLANT: pb(X, y0, Z, .8, .5, .5, '#a0704a'); for (const s of [-.22, .22]) add('tower', GEO.tower, matPlain, X + s, y0 + .55, Z + .15, 0, .45, 1.1, .45, '#c8c8c8'); pc(X - .2, y0 + .5, Z - .2, .05, 1.0, '#8a5a4a'); break;
    case FIRE: { const top = body(X, y0, Z, .8, .6, 2, rot, '#d9483b'); const [ox, oz] = off(0, .31, rot); pb(X + ox, y0, Z + oz, .5, .26, .02, '#e8e8e8', rot); pb(X, top, Z, .84, .04, .64, '#7a2a24'); break; }
    case POLICE: { const top = body(X, y0, Z, .8, .6, 2, rot, '#4d6fb0'); pb(X, top, Z, .84, .04, .64, '#2a3f6a'); add('lamp', GEO.sphere, matLamp, X, top + .1, Z, 0, .08, .06, .08, '#5aa0ff'); break; }
    case SCHOOL: { body(X - .2, y0, Z, .5, .8, 2, rot, '#e6c75a'); body(X + .22, y0, Z, .4, .5, 2, rot, '#e6c75a'); pb(X - .2, y0 + 2 * FH, Z, .54, .05, .84, '#b8392e'); pc(X + .38, y0, Z + .3, .01, .7, '#ccc'); break; }
    case HOSP: { const top = body(X, y0, Z, .8, .7, 4, rot, '#f1f1ee'); pb(X, top, Z, .84, .04, .74, '#c9ccd1'); pb(X, top + .04, Z, .3, .03, .08, '#e03030'); pb(X, top + .04, Z, .08, .03, .3, '#e03030'); break; }
  }
}
const matReal = new THREE.MeshLambertMaterial({ map: matWin.map, emissiveMap: matWin.emissiveMap, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true });
const geoCache = new Map(), rc = new THREE.Color();
const RWALL = { r: ['#f0dcb8', '#e6c493', '#d9a679', '#efe4cf', '#cfa890', '#e8d2a0', '#c9b79c', '#e0b89a', '#d8cfc0'], c: ['#e9c46a', '#8fb4d8', '#e07a8a', '#a8c8b8', '#d9b3e0', '#f0d9a0', '#7fb7c9'], i: ['#a8a79a', '#9aa0a6', '#b0a898'], p: ['#e8dcc0', '#d9c9a8', '#cfd4dc'] };
function realGeo(b) {
  let g = geoCache.get(b.id); if (g) return g;
  const hm = Math.max(.35, Math.min(2.6, b.h / 16 * 1.45)), pts = b.ring; const sh = new THREE.Shape(); for (let q = 0; q < pts.length; q += 2) q ? sh.lineTo(pts[q], -pts[q + 1]) : sh.moveTo(pts[q], -pts[q + 1]);
  for (const h of b.holes) { const p = new THREE.Path(); for (let q = 0; q < h.length; q += 2) q ? p.lineTo(h[q], -h[q + 1]) : p.moveTo(h[q], -h[q + 1]); sh.holes.push(p); }
  let ge; try { ge = new THREE.ExtrudeGeometry(sh, { depth: hm, bevelEnabled: false }); } catch (e) { geoCache.set(b.id, null); return null; }
  ge.rotateX(-Math.PI / 2); g = ge.index ? ge.toNonIndexed() : ge; geoCache.set(b.id, g); return g;
}
function realMesh(ci, cj) {
  const P = [], Nn = [], U = [], C = [];
  for (const b of S.B) {
    if (S.skip.has(b.id)) continue;
    const k = b.k, i = k % N, j = (k / N) | 0; if (((i / CH) | 0) !== ci || ((j / CH) | 0) !== cj || !S.real[k]) continue;
    const g = realGeo(b); if (!g) continue; const p = g.attributes.position, n = g.attributes.normal, cid = b.cn >= 3 ? b.cl : b.id, r1 = hash(cid, 1, 9), r2 = hash(cid, 2, 9), r3 = hash(cid, 3, 9), rj = hash(b.id, 8, 9);
    const pal = RWALL[b.kind] || RWALL.r; const wall = new THREE.Color(jit(pick(pal, r1), r2, r3, .05)).offsetHSL(0, 0, (rj - .5) * .04), small = b.h < 11 && b.cn < 3, roof = new THREE.Color(b.kind === 'i' ? '#6f757c' : small ? pick(['#b5533f', '#a4472f', '#8a5a44', '#9c4a3a'], r2) : pick(['#8c9299', '#a39e96', '#7a8088', '#b8a58f'], r3));
    if (small && (b.kind === 'r' || b.kind === 'c') && r1 < .85) { const hm = Math.max(.35, Math.min(2.6, b.h / 16 * 1.45)); pitched(b, hm, P, Nn, U, C, roof); }
    for (let v = 0; v < p.count; v++) {
      const x = p.getX(v), y = p.getY(v), z = p.getZ(v), top = n.getY(v) > .5; P.push(x, y, z); Nn.push(n.getX(v), n.getY(v), n.getZ(v));
      if (top) { U.push(.03, .03); C.push(roof.r, roof.g, roof.b); } else if (n.getY(v) < -.5) { U.push(.03, .03); C.push(0, 0, 0); } else { U.push((x * Math.abs(n.getZ(v)) + z * Math.abs(n.getX(v))) / .42, y / .31); C.push(wall.r, wall.g, wall.b); }
    }
  }
  if (!P.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  const m = new THREE.Mesh(g, matReal); m.position.y = .1; m.castShadow = true; m.receiveShadow = true; return m;
}
function roadMesh(ci, cj) {
  const P = [], C = [], Nn = [], U = []; const col = { a: '#2f3238', b: '#3a3e45', c: '#454a52', d: '#555a62' };
  for (const r of S.R) {
    const i = r.k % N, j = (r.k / N) | 0; if (((i / CH) | 0) !== ci || ((j / CH) | 0) !== cj || !S.rr[r.k] || S.type[r.k] === WATER) continue;
    const dx = r.x1 - r.x0, dz = r.z1 - r.z0, L = Math.hypot(dx, dz); if (L < 1e-4) continue; const nx = -dz / L * r.w / 2, nz = dx / L * r.w / 2, y = r.b ? .24 : .12, c = new THREE.Color(r.b ? '#8a8f95' : col[r.c] || col.d);
    for (const [px, pz, w2] of [[r.x0, r.z0, 1], [r.x1, r.z1, 1]]) { }
    const v = [[r.x0 - nx, r.z0 - nz], [r.x0 + nx, r.z0 + nz], [r.x1 + nx, r.z1 + nz], [r.x1 - nx, r.z1 - nz]];
    for (const q of [0, 1, 2, 0, 2, 3]) { P.push(v[q][0], y, v[q][1]); C.push(c.r, c.g, c.b); Nn.push(0, 1, 0); U.push(.03, .03); }
    const ex = dx / L * .05; const sw = r.w / 2 + .05; if (r.c !== 'd') { /* aceras */ for (const sgn of [-1, 1]) { const ax = -dz / L * sgn, az = dx / L * sgn, a0 = r.w / 2, a1 = a0 + .07, cc = new THREE.Color('#bdbab2'); const vv = [[r.x0 + ax * a0, r.z0 + az * a0], [r.x0 + ax * a1, r.z0 + az * a1], [r.x1 + ax * a1, r.z1 + az * a1], [r.x1 + ax * a0, r.z1 + az * a0]]; for (const q of [0, 1, 2, 0, 2, 3]) { P.push(vv[q][0], y + .012, vv[q][1]); C.push(cc.r, cc.g, cc.b); Nn.push(0, 1, 0); U.push(.03, .03); } } }
  }
  if (!P.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; return m;
}
function pitched(b, hm, P, Nn, U, C, roof) { // tejado a dos aguas sobre la caja orientada
  const p = b.ring; let bl = 0, ang = 0; for (let q = 0; q < p.length; q += 2) { const q2 = (q + 2) % p.length, l = Math.hypot(p[q2] - p[q], p[q2 + 1] - p[q + 1]); if (l > bl) { bl = l; ang = Math.atan2(p[q2 + 1] - p[q + 1], p[q2] - p[q]); } }
  const c = Math.cos(ang), s2 = Math.sin(ang); let u0 = 1e9, u1 = -1e9, w0 = 1e9, w1 = -1e9; for (let q = 0; q < p.length; q += 2) { const u = p[q] * c + p[q + 1] * s2, w = -p[q] * s2 + p[q + 1] * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); w0 = Math.min(w0, w); w1 = Math.max(w1, w); }
  const area = (u1 - u0) * (w1 - w0); if (area > 1.6 || area < .08) return; const rh = Math.min(.45, (w1 - w0) * .45), wm = (w0 + w1) / 2;
  const T = (u, w, y) => [u * c - w * s2, y, u * s2 + w * c]; const A = T(u0, w0, hm), B = T(u1, w0, hm), Cc = T(u1, wm, hm + rh), D = T(u0, wm, hm + rh), E = T(u1, w1, hm), F = T(u0, w1, hm);
  for (const [tri, nrm] of [[[A, B, Cc], 0], [[A, Cc, D], 0], [[F, D, Cc], 1], [[F, Cc, E], 1]]) { for (const v of tri) { P.push(...v); Nn.push(0, 1, 0); U.push(.03, .03); C.push(roof.r * (nrm ? .8 : 1.05), roof.g * (nrm ? .8 : 1.05), roof.b * (nrm ? .8 : 1.05)); } }
}
const LM = () => (typeof CI !== 'undefined' && CI.landmarks) || [], lmGroups = [], lmMat = new Map();
const landmarks = new THREE.Group(); scene.add(landmarks);
function buildLandmarks() {
  landmarks.clear(); lmGroups.length = 0; S.skip.clear(); if (!META) return; const kx = 111320 * Math.cos(META.lat0 * Math.PI / 180);
  for (const [lat, lon, id, r, lp, lname] of LM()) {
    const x = ((lon - META.lon0) * kx - S.gx0) / CELL - N / 2, z = (-(lat - META.lat0) * 111320 - S.gz0) / CELL - N / 2; if (Math.abs(x) > N / 2 - 2 || Math.abs(z) > N / 2 - 2) continue;
    const rr = r / CELL; for (const b of S.B) { const px = b.ring[0], pz = b.ring[1]; if (Math.hypot(px - x, pz - z) < rr) S.skip.add(b.id); }
    const mk = (g, c, px, py, pz, sx, sy, sz) => { const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: c })); m.position.set(px, py, pz); m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = true; landmarks.add(m); return m; };
    if (id === 'sagrada') { mk(GEO.box, '#cdbb98', x, .45, z, 2.6, .9, .85); mk(GEO.box, '#cdbb98', x, .5, z, .85, 1, 2.2); for (let q = 0; q < 8; q++) { const a = q * .55 - 1.9, h = 3 + (q % 3) * .6; mk(GEO.cyl, '#d6c5a1', x + a, h / 2, z - .5, .22, h, .22); mk(GEO.cone8, '#c8b58f', x + a, h + .45, z - .5, .26, .9, .26); } mk(GEO.cyl, '#d6c5a1', x, 2.4, z, .5, 4.8, .5); mk(GEO.cone8, '#c8b58f', x, 5.8, z, .6, 2.2, .6); mk(GEO.cone8, '#c8b58f', x + .9, 3.3, z + .5, .38, 2.6, .38); mk(GEO.cone8, '#c8b58f', x - .9, 3.3, z + .5, .38, 2.6, .38); }
    else if (id === 'camp') { const m = mk(new THREE.CylinderGeometry(1, .78, 1, 40, 1, true), '#a8aeb8', x, .45, z, 4.4, .9, 3.5); m.material.side = THREE.DoubleSide; mk(new THREE.CylinderGeometry(1, 1, .05, 40), '#3f8f4a', x, .05, z, 2.5, 1, 1.9); mk(new THREE.TorusGeometry(1, .04, 6, 40).rotateX(Math.PI / 2), '#2f4fa0', x, .95, z, 4.4, 1, 3.5); }
    else if (LIB[id]) { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = -((lp && lp.rot) || 0) * Math.PI / 180; landmarks.add(g); g.userData.c = [x, z]; lmGroups.push(g);
      const gm = col => { let m = lmMat.get(col); if (!m) { m = new THREE.MeshLambertMaterial({ color: col }); lmMat.set(col, m); } return m; };
      const c = { THREE, box: GEO.box, cyl: GEO.cyl, cone4: GEO.cone4, cone8: GEO.cone8, sphere: GEO.sphere,
        mk(geo, col, px, py, pz, sx, sy, sz) { const m = new THREE.Mesh(geo, gm(col)); m.position.set(px, py, pz); m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; },
        beam(a, b, t, col) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length(), m = new THREE.Mesh(GEO.box, gm(col)); m.position.copy(A).addScaledVector(d, .5); m.scale.set(t, t, len); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()); m.castShadow = true; g.add(m); return m; } };
      try { LIB[id](c, lp || {}); } catch (e) { console.warn('hito', id, e); } }
    else if (id === 'torre') { const m = mk(new THREE.CylinderGeometry(.55, .7, 1, 24), '#d96a4f', x, 2.4, z, 1, 4.8, 1); mk(GEO.sphere, '#d96a4f', x, 4.8, z, 1.1, 1.1, 1.1); mk(GEO.cyl, '#8fc4d8', x, 2.4, z, 1.02, 4.7, 1.02).material.transparent = true; }
  }
}
const niCache = new Map(), vcCache = new Map();
function vcMat(m) { let v = vcCache.get(m); if (!v) { v = m.clone(); v.vertexColors = true; if (m === matWin) { v.map = matWin.map; v.emissiveMap = matWin.emissiveMap; } vcCache.set(m, v); } return v; }
function buildChunk(ci, cj) {
  const old = chunks[cj * NC + ci]; if (old) { for (const m of old) { scene.remove(m); if (m.isInstancedMesh) m.dispose(); else m.geometry.dispose(); } }
  G = new Map(); for (let j = cj * CH; j < (cj + 1) * CH; j++) for (let i = ci * CH; i < (ci + 1) * CH; i++) cellDraw(i, j);
  const D = new THREE.Object3D(), col = new THREE.Color(), arr = [], mg = new Map(), v3 = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const [, g] of G) {
    let ng = niCache.get(g.geo); if (!ng) { ng = g.geo.index ? g.geo.toNonIndexed() : g.geo; niCache.set(g.geo, ng); } let o = mg.get(g.mat); if (!o) mg.set(g.mat, o = { P: [], N: [], U: [], C: [] });
    const pp = ng.attributes.position, nn = ng.attributes.normal, uu = ng.attributes.uv;
    for (const v of g.a) { D.position.set(v[0], v[1], v[2]); D.rotation.set(0, v[3], 0); D.scale.set(v[4], v[5], v[6]); D.updateMatrix(); nm.getNormalMatrix(D.matrix); col.set(v[7]);
      for (let q = 0; q < pp.count; q++) { v3.fromBufferAttribute(pp, q).applyMatrix4(D.matrix); o.P.push(v3.x, v3.y, v3.z); v3.fromBufferAttribute(nn, q).applyMatrix3(nm).normalize(); o.N.push(v3.x, v3.y, v3.z); o.U.push(uu.getX(q), uu.getY(q)); o.C.push(col.r, col.g, col.b); } }
  }
  for (const [mat, o] of mg) { const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(o.P, 3)); ge.setAttribute('normal', new THREE.Float32BufferAttribute(o.N, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(o.U, 2)); ge.setAttribute('color', new THREE.Float32BufferAttribute(o.C, 3));
    const m = new THREE.Mesh(ge, vcMat(mat)); m.castShadow = mat !== matLamp && mat !== matWater; m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); arr.push(m); }
  const rd = roadMesh(ci, cj); if (rd) { scene.add(rd); arr.push(rd); }
  const rm = realMesh(ci, cj); if (rm) { scene.add(rm); arr.push(rm); }
  chunks[cj * NC + ci] = arr;
}
function disposeChunk(c) { const o = chunks[c]; if (!o) return; for (const m of o) { scene.remove(m); if (m.isInstancedMesh) m.dispose(); else { m.geometry.dispose(); } } chunks[c] = null; }
function flush() { if (dirtyAll) { for (let c = 0; c < chunks.length; c++) disposeChunk(c); dirtyAll = false; dirty.clear(); return; } for (const c of dirty) if (chunks[c]) buildChunk(c % NC, (c / NC) | 0); dirty.clear(); }
function ensureChunks(budget = 2) {
  const ci0 = (target.x + N / 2) / CH, cj0 = (target.z + N / 2) / CH, R = Math.min(LITE ? 50 : 80, Math.max(LITE ? 32 : 40, dist * .9 + 20)) / CH;
  let loaded = 0, far = [];
  for (let c = 0; c < chunks.length; c++) if (chunks[c]) { loaded++; const d = Math.hypot((c % NC) + .5 - ci0, ((c / NC) | 0) + .5 - cj0), vis = d <= R + 1.5; if (chunks[c].vis !== vis) { chunks[c].vis = vis; for (const m of chunks[c]) m.visible = vis; } if (!vis) far.push([d, c]); }
  if (loaded > 700) { far.sort((x, y) => y[0] - x[0]); for (let q = 0; q < loaded - 700 && q < far.length; q++) disposeChunk(far[q][1]); }
  const need = []; for (let cj = Math.max(0, Math.floor(cj0 - R)); cj <= Math.min(NC - 1, Math.ceil(cj0 + R)); cj++) for (let ci = Math.max(0, Math.floor(ci0 - R)); ci <= Math.min(NC - 1, Math.ceil(ci0 + R)); ci++) { const d = Math.hypot(ci + .5 - ci0, cj + .5 - cj0); if (d <= R && !chunks[cj * NC + ci]) need.push([d, ci, cj]); }
  need.sort((a, b) => a[0] - b[0]); for (let q = 0; q < Math.min(budget, need.length); q++) buildChunk(need[q][1], need[q][2]);
}

// ================= capas (overlays) =================
let layer = 'none', overlay = null;
const LAYERS = [['none', tr('Nada')], ['zones', tr('Zonas')], ['power', tr('Energía')], ['value', tr('Valor')], ['poll', tr('Polución')], ['cover', tr('Servicios')]];
function ramp(v) { const c = new THREE.Color(); c.setHSL((1 - Math.max(0, Math.min(1, v))) * .33, .8, .5); return c; }
function buildOverlay() {
  if (overlay) { scene.remove(overlay); overlay.dispose(); overlay = null; } if (layer === 'none') return;
  const cells = []; const wr = 70, ti = Math.floor(target.x + N / 2), tj = Math.floor(target.z + N / 2); for (let wj = Math.max(0, tj - wr); wj <= Math.min(N - 1, tj + wr); wj++) for (let wi = Math.max(0, ti - wr); wi <= Math.min(N - 1, ti + wr); wi++) {
    const k = wj * N + wi; const t = S.type[k]; let c = null;
    if (layer === 'zones') { if (t === RES || S.zone[k] === RES) c = new THREE.Color('#3cb44b'); else if (t === COM || S.zone[k] === COM || t === CIVIC) c = new THREE.Color('#3a6fd8'); else if (t === IND || S.zone[k] === IND) c = new THREE.Color('#e6c229'); }
    else if (layer === 'power') { if (t !== WATER && (S.zone[k] || BUILT.has(t) || SERVICE.has(t))) c = S.power[k] ? new THREE.Color('#ffd23f') : new THREE.Color('#d33'); }
    else if (layer === 'value') { if (t !== WATER) c = ramp(1 - S.value[k]); }
    else if (layer === 'poll') { if (t !== WATER) c = ramp(Math.min(1, S.poll[k] / 6)); }
    else if (layer === 'cover') { if (t !== WATER) { const n = (S.fireC[k] ? 1 : 0) + (S.polC[k] ? 1 : 0) + (S.schC[k] ? 1 : 0) + (S.hosC[k] ? 1 : 0); c = ramp(1 - n / 4); } }
    if (c) cells.push([k, c]);
  }
  overlay = new THREE.InstancedMesh(GEO.box, new THREE.MeshBasicMaterial({ transparent: true, opacity: .5, depthWrite: false }), Math.max(1, cells.length)); const D = new THREE.Object3D();
  cells.forEach(([k, c], n) => { D.position.set(k % N - N / 2 + .5, .32, ((k / N) | 0) - N / 2 + .5); D.scale.set(.97, .03, .97); D.updateMatrix(); overlay.setMatrixAt(n, D.matrix); overlay.setColorAt(n, c); });
  overlay.count = cells.length; scene.add(overlay);
}
const lay = $('layers'); LAYERS.forEach(([id, n]) => { const b = document.createElement('button'); b.textContent = n; b.dataset.id = id; b.onclick = () => { layer = id; [...lay.children].forEach(x => x.classList.toggle('on', x.dataset.id === id)); buildOverlay(); }; if (id === 'none') b.classList.add('on'); lay.appendChild(b); });

// ================= herramientas =================
const TOOLS = [['pan', tr('Mover / info'), '🖐', 0, 'V', tr('Arrastra para mover la cámara. Pasa el ratón sobre una celda para ver su información.')], ['sec', tr('Zonas')], ['zR', tr('Residencial'), '🏠', 80, 'R', tr('Zona residencial: aquí crecen viviendas. Arrastra un rectángulo junto a una calle.')], ['zC', tr('Comercial'), '🏬', 80, 'C', tr('Zona comercial: tiendas y oficinas. Da empleo y atiende a los vecinos.')], ['zI', tr('Industrial'), '🏭', 80, 'I', tr('Zona industrial: fábricas. Mucho empleo, pero contamina: aléjala de las viviendas.')], ['sec', tr('Infraestructura')], ['road', tr('Calle'), '🛣', 50, 'T', tr('Arrastra para trazar una calle recta. Los edificios necesitan una calle a 3 celdas o menos.')], ['ave', tr('Avenida'), '🛤', 110, 'G', tr('Calle ancha. También mejora una calle existente.')], ['park', tr('Parque'), '🌳', 100, 'P', tr('Sube el valor del suelo alrededor.')], ['bull', tr('Demoler'), '🧨', 20, 'X', tr('Arrastra un rectángulo para demoler edificios y calles.')], ['sec', tr('Servicios')], ['plant', tr('Central eléctrica'), '⚡', 30000, '', tr('Da energía a toda la red conectada. Contamina un poco.')], ['fire', tr('Bomberos'), '🚒', 6000, '', tr('Cubre un radio de ~14 celdas. Apaga incendios y permite edificios altos.')], ['police', tr('Policía'), '🚓', 6000, '', tr('Cubre ~14 celdas. Sube el valor del suelo y permite edificios altos.')], ['school', tr('Escuela'), '🎓', 8000, '', tr('Cubre ~12 celdas. Sube el valor del suelo y la felicidad.')], ['hosp', tr('Hospital'), '🏥', 12000, '', tr('Cubre ~18 celdas.')]];
let tool = 'pan'; const tb = $('tools');
function selectTool(id) { tool = id; drag = null; prevClear(); [...tb.querySelectorAll('.tool')].forEach(x => x.classList.toggle('on', x.dataset.id === id)); if (typeof tutEvent === 'function') tutEvent('tool'); }
TOOLS.forEach(([id, name, ic, cost, key, tip]) => { if (id === 'sec') { const h = document.createElement('h4'); h.textContent = name; tb.appendChild(h); return; } const b = document.createElement('button'); b.className = 'tool' + (id === tool ? ' on' : ''); b.dataset.id = id; b.title = tip + (key ? tr` (tecla ${key})` : ''); b.innerHTML = `<span class="ic">${ic}</span><span class="nm">${name}</span>${cost ? `<small>$${cost.toLocaleString(LOC)}</small>` : ''}${key ? `<kbd>${key}</kbd>` : ''}`; b.onclick = () => selectTool(id); tb.appendChild(b); });
const COST = Object.fromEntries(TOOLS.filter(t => t[0] !== 'sec').map(t => [t[0], t[3]]));
function applyTool(i, j) {
  if (!inb(i, j) || tool === 'pan') return; if (S.D && !(i >= S.D.i0 && i <= S.D.i1 && j >= S.D.j0 && j <= S.D.j1)) { if (performance.now() - (applyTool._o || 0) > 1200) { msg(tr('Fuera de tu distrito: solo puedes construir dentro del marco amarillo')); applyTool._o = performance.now(); } return; } const k = idx(i, j), t = S.type[k]; let cost = COST[tool], changed = false;
  const free = (t === EMPTY && !S.real[k]) || t === PARK || t === FOREST; if (S.real[k] && t === EMPTY && tool !== 'bull') { msg(tr('Hay edificios: demuelen primero')); return; }
  const need = () => { if (S.money < cost) { if (performance.now() - (applyTool._m || 0) > 900) { msg(tr('Fondos insuficientes')); applyTool._m = performance.now(); } return false; } S.money -= cost; return true; };
  if (tool === 'bull') { if (t === WATER || (t === EMPTY && !S.zone[k] && !S.real[k])) return; if (!need()) return; S.real[k] = 0; S.rr[k] = 0; S.type[k] = t === BRIDGE ? WATER : EMPTY; S.zone[k] = 0; S.level[k] = 0; S.hh[k] = 1; S.rc[k] = 0; changed = true; }
  else if (tool === 'zR' || tool === 'zC' || tool === 'zI') { const z = tool === 'zR' ? RES : tool === 'zC' ? COM : IND; if (t !== EMPTY || S.zone[k] === z) return; if (!need()) return; S.zone[k] = z; changed = true; }
  else if (tool === 'road' || tool === 'ave') { const rc = tool === 'ave' ? 3 : 2; if (t === WATER) { cost = 300; if (!need()) return false; S.type[k] = BRIDGE; S.rc[k] = rc; changed = true; } else if (t === ROAD && S.rc[k] < rc) { if (!need()) return; S.rc[k] = rc; changed = true; } else if (free) { if (!need()) return; S.rr[k] = 0; S.type[k] = ROAD; S.rc[k] = rc; S.zone[k] = 0; changed = true; } else return; }
  else if (tool === 'park') { if (t !== EMPTY || S.zone[k]) return; if (!need()) return; S.type[k] = PARK; changed = true; }
  else { const m = { plant: PLANT, fire: FIRE, police: POLICE, school: SCHOOL, hosp: HOSP }[tool]; if (!(t === EMPTY || t === PARK || t === FOREST)) return; if (!need()) return; S.type[k] = m; S.zone[k] = 0; changed = true; }
  if (changed) { markCell(i, j); topoDirty = true; fieldsDirty = true; } return changed;
}

// ================= entrada =================
const cv = renderer.domElement; cv.oncontextmenu = e => e.preventDefault();
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.1), hit = new THREE.Vector3();
function cellAt(e) { const r = cv.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), cam); if (!ray.ray.intersectPlane(plane, hit)) return null; const i = Math.floor(hit.x + N / 2), j = Math.floor(hit.z + N / 2); return inb(i, j) ? [i, j] : null; }
const marker = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, .08, 1)), new THREE.LineBasicMaterial({ color: 0xffe14d })); marker.visible = false; scene.add(marker);
let drag = null;
const prev = new THREE.InstancedMesh(GEO.box, new THREE.MeshBasicMaterial({ transparent: true, opacity: .55, depthWrite: false }), 6400); prev.count = 0; prev.frustumCulled = false; scene.add(prev);
const SH = { zR: 'rect', zC: 'rect', zI: 'rect', park: 'rect', bull: 'rect', road: 'line', ave: 'line' }, PCOL = { zR: '#3cb44b', zC: '#3a6fd8', zI: '#e6c229', park: '#8fe06a', bull: '#ef4444', road: '#9aa3b2', ave: '#c0c8d6' };
function shapeCells(a, b) {
  const m = SH[tool] || 'point', o = []; if (m === 'point') { o.push(b); return o; }
  if (m === 'rect') { const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]); for (let j = y0; j <= y1 && o.length < 6400; j++) for (let i = x0; i <= x1 && o.length < 6400; i++) o.push([i, j]); return o; }
  const dx = Math.abs(b[0] - a[0]), dz = Math.abs(b[1] - a[1]); if (dx >= dz) { const sg = Math.sign(b[0] - a[0]) || 1; for (let i = a[0]; i !== b[0] + sg; i += sg) o.push([i, a[1]]); } else { const sg = Math.sign(b[1] - a[1]) || 1; for (let j = a[1]; j !== b[1] + sg; j += sg) o.push([a[0], j]); } return o;
}
const _pd = new THREE.Object3D(), _pc = new THREE.Color();
function prevClear() { prev.count = 0; $('cost').style.display = 'none'; }
function showPreview(cells) {
  prev.count = cells.length; _pc.set(PCOL[tool] || '#ffe14d'); const zt = tool === 'zR' || tool === 'zC' || tool === 'zI', badC = new THREE.Color('#e05555'); let nbad = 0; cells.forEach(([i, j], n) => { _pd.position.set(i - N / 2 + .5, .3, j - N / 2 + .5); _pd.scale.set(.96, .04, .96); _pd.updateMatrix(); prev.setMatrixAt(n, _pd.matrix); const bad = zt && (S.acc[idx(i, j)] > 3); if (bad) nbad++; prev.setColorAt(n, bad ? badC : _pc); }); S._nbad = nbad; prev.instanceMatrix.needsUpdate = true; if (prev.instanceColor) prev.instanceColor.needsUpdate = true;
  const c = $('cost'), tot = cells.length * (COST[tool] || 0), nm = TOOLS.find(t => t[0] === tool)[1]; c.style.display = 'block'; c.className = S.money < tot ? 'bad' : ''; c.innerHTML = `${nm}: ${cells.length > 1 ? cells.length + tr(' celdas · ') : ''}<b>$${tot.toLocaleString(LOC)}</b>${S.money < tot ? tr(' · fondos insuficientes') : ''}${S._nbad ? tr` · <span style="color:#ff9a9a">${S._nbad} sin calle cerca (rojo)</span>` : ''}`;
}
const touches = new Map(); let gest = null, gestDone = false;
const tdrop = e => { touches.delete(e.pointerId); if (touches.size < 2) gest = null; if (!touches.size) gestDone = false; };
cv.onpointercancel = e => { tdrop(e); drag = null; prevClear(); };
cv.onpointerdown = e => {
  try { cv.setPointerCapture(e.pointerId); } catch (_) { }
  if (e.pointerType === 'touch') { touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (touches.size === 2) { drag = null; prevClear(); gestDone = true; const [a, b] = [...touches.values()]; gest = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, dist0: dist, a: Math.atan2(b.y - a.y, b.x - a.x), ang0: ang, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; return; } if (touches.size > 1 || gestDone) return; }
  const c = cellAt(e);
  if (e.button === 0 && tool !== 'pan' && !e.shiftKey && c) { if (!SH[tool]) { if (applyTool(c[0], c[1])) tutEvent('built'); showPreview([c]); drag = null; return; } drag = { mode: 'shape', a: c, b: c }; showPreview(shapeCells(c, c)); }
  else drag = { mode: e.button === 2 ? 'rot' : 'pan', x: e.clientX, y: e.clientY };
};
cv.onpointerup = e => { const was = gestDone; tdrop(e); if (was) { drag = null; prevClear(); return; } if (drag && drag.mode === 'shape') { const cells = shapeCells(drag.a, drag.b); let n = 0; for (const [i, j] of cells) if (applyTool(i, j)) n++; if (n) { tutEvent('built'); if (n > 1) msg(tr`${n} celdas`, 900); } prevClear(); } drag = null; };
cv.onwheel = e => { dist = Math.max(14, Math.min(420, dist * (1 + Math.sign(e.deltaY) * .09))); e.preventDefault(); };
cv.onpointermove = e => {
  if (e.pointerType === 'touch' && touches.has(e.pointerId)) { touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (touches.size >= 2 && gest) { const [a, b] = [...touches.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, k = dist * .0022, rx = Math.cos(ang), rz = -Math.sin(ang), fx = -Math.sin(ang), fz = -Math.cos(ang), dx = mx - gest.mx, dy = my - gest.my; dist = Math.max(14, Math.min(420, gest.dist0 * gest.d / d)); ang = gest.ang0 - (Math.atan2(b.y - a.y, b.x - a.x) - gest.a); target.x = Math.max(-N / 2, Math.min(N / 2, target.x + (-rx * dx + fx * dy) * k)); target.z = Math.max(-N / 2, Math.min(N / 2, target.z + (-rz * dx + fz * dy) * k)); gest.mx = mx; gest.my = my; return; } if (gestDone) return; }
  const c = cellAt(e), inf = $('info');
  if (c) {
    marker.position.set(c[0] - N / 2 + .5, .14, c[1] - N / 2 + .5); marker.visible = true;
    if (drag && drag.mode === 'shape') { if (c[0] !== drag.b[0] || c[1] !== drag.b[1]) { drag.b = c; showPreview(shapeCells(drag.a, c)); } inf.style.display = 'none'; }
    else if (!drag) { if (tool !== 'pan') showPreview([c]); const k = idx(c[0], c[1]); const nm = [tr('vacío'), tr('calle'), tr('agua'), tr('parque'), tr('bosque'), tr('residencial'), tr('comercial'), tr('industrial'), tr('edificio público'), tr('central eléctrica'), tr('bomberos'), tr('policía'), tr('escuela'), tr('hospital'), tr('puente')][S.type[k]];
      const l = S.level[k], ppl = S.type[k] === RES ? POP[l] : 0, jb = S.type[k] === COM ? JOBC[l] : S.type[k] === IND ? JOBI[l] : S.type[k] === CIVIC ? 8 : 0, built = BUILT.has(S.type[k]) || (S.type[k] === EMPTY && S.real[k]);
      inf.style.display = 'block'; inf.style.left = (e.offsetX + 14) + 'px'; inf.style.top = (e.offsetY + 14) + 'px';
      inf.innerHTML = tr`<b>${nm}</b>${S.zone[k] && S.type[k] === EMPTY ? tr(' · zona ') + ['', '', '', '', '', tr('residencial'), tr('comercial'), tr('industrial')][S.zone[k]] + tr(' (esperando demanda)') : ''}${l ? tr(' · nivel ') + l : ''}${ppl ? '<br>' + ppl + tr(' hab.') : ''}${jb ? '<br>' + jb + tr(' empleos') : ''}<br>valor ${(S.value[k] * 100) | 0}% · polución ${S.poll[k].toFixed(1)}${built || S.zone[k] ? `<br>${S.power[k] ? tr('⚡ con energía') : tr('<span style="color:#ff8a8a">✖ sin energía</span>')} · ${S.acc[k] <= 3 ? tr('acceso a calle') : tr('<span style="color:#ff8a8a">✖ sin calle cerca</span>')}${S.fireC[k] ? '' : tr('<br><span style="color:#ffc27a">sin cobertura de bomberos</span>')}` : ''}`; }
  } else { marker.visible = false; inf.style.display = 'none'; }
  if (!drag || drag.mode === 'shape') return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
  if (drag.mode === 'rot') { ang -= dx * .006; elev = Math.max(.15, Math.min(1.5, elev + dy * .005)); }
  else { const k = dist * .0022, rx = Math.cos(ang), rz = -Math.sin(ang), fx = -Math.sin(ang), fz = -Math.cos(ang); target.x += (-rx * dx + fx * dy) * k; target.z += (-rz * dx + fz * dy) * k; target.x = Math.max(-N / 2, Math.min(N / 2, target.x)); target.z = Math.max(-N / 2, Math.min(N / 2, target.z)); }
};
cv.onpointerleave = () => { $('info').style.display = 'none'; marker.visible = false; if (!drag) prevClear(); };
const keys = {};
const KEYTOOL = { KeyV: 'pan', KeyR: 'zR', KeyC: 'zC', KeyI: 'zI', KeyT: 'road', KeyG: 'ave', KeyP: 'park', KeyX: 'bull' };
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.ctrlKey || e.metaKey) return; keys[e.code] = true;
  if (KEYTOOL[e.code]) selectTool(KEYTOOL[e.code]); else if (e.code === 'Escape') { if (drag && drag.mode === 'shape') { drag = null; prevClear(); } else selectTool('pan'); }
  else if (e.code === 'Space') { e.preventDefault(); $(S.speed ? 'sp0' : 'sp1').click(); } else if (e.code === 'Digit1') $('sp1').click(); else if (e.code === 'Digit2') $('sp2').click(); else if (e.code === 'Digit3') $('sp3').click(); else if (e.key === '?' || e.code === 'F1') { e.preventDefault(); openHelp(); }
});
addEventListener('keyup', e => keys[e.code] = false);

// ================= UI / bucle =================
const speeds = [0, 1, 3, 8];
[0, 1, 2, 3].forEach(n => $('sp' + n).onclick = () => { S.speed = n; [0, 1, 2, 3].forEach(m => $('sp' + m).classList.toggle('on', m === n)); });
$('tax').oninput = () => { S.tax = +$('tax').value; $('taxv').textContent = S.tax + '%'; };
$('bNight').onclick = () => { night = !night; applyTime(); };
$('bSh').onclick = () => { shadows = !shadows; renderer.shadowMap.enabled = shadows; sun.castShadow = shadows; $('bSh').classList.toggle('on', shadows); dirtyAll = true; scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); };
// ---- tráfico ----
const MAXCARS = LITE ? 160 : 500, carMesh = new THREE.InstancedMesh(GEO.box, new THREE.MeshLambertMaterial(), MAXCARS); carMesh.castShadow = true; carMesh.frustumCulled = false; scene.add(carMesh);
let cars = [], adj = new Map(), segs = [];
const CCOL = ['#d94f4f', '#f2c14e', '#3d8bd9', '#f4f4f4', '#2b2f38', '#4fbf7a', '#e68a3c'], _c = new THREE.Color();
let segByChunk = new Map();
function buildTraffic() {
  segs = S.R.filter(r => S.rr[r.k] && r.c !== 'd' && S.type[r.k] !== WATER); adj = new Map(); segByChunk = new Map(); const key = (x, z) => Math.round(x * 4) + ',' + Math.round(z * 4); S._key = key;
  segs.forEach((r, n) => { for (const e of [0, 1]) { const kk = key(e ? r.x1 : r.x0, e ? r.z1 : r.z0); if (!adj.has(kk)) adj.set(kk, []); adj.get(kk).push([n, e]); } const ck = (((r.k / N) | 0) / CH | 0) * NC + (((r.k % N) / CH) | 0); if (!segByChunk.has(ck)) segByChunk.set(ck, []); segByChunk.get(ck).push(n); });
  cars = []; carMesh.count = 0; if (!segs.length) return;
  for (let q = 0; q < MAXCARS; q++) { const c = { n: 0, t: 0, dir: 1, v: .6 + Math.random() * .6 }; spawnNear(c); cars.push(c); carMesh.setColorAt(q, _c.set(CCOL[q % CCOL.length])); }
  carMesh.instanceColor.needsUpdate = true;
}
function spawnNear(c) { const ci0 = ((target.x + N / 2) / CH) | 0, cj0 = ((target.z + N / 2) / CH) | 0; for (let t = 0; t < 12; t++) { const ci = ci0 + ((Math.random() * 7) | 0) - 3, cj = cj0 + ((Math.random() * 7) | 0) - 3, a = segByChunk.get(cj * NC + ci); if (a && a.length) { c.n = a[(Math.random() * a.length) | 0]; c.t = Math.random(); c.dir = Math.random() < .5 ? 1 : 0; return; } } }
const _D = new THREE.Object3D();
function moveCars(dt) {
  const n = Math.min(cars.length, Math.floor(Math.min(MAXCARS, S.pop / 1500 + 120))); carMesh.count = n;
  for (let q = 0; q < n; q++) {
    const c = cars[q]; let r = segs[c.n]; if (!r || !S.rr[r.k] || (r.x0 - target.x) ** 2 + (r.z0 - target.z) ** 2 > 5600) { spawnNear(c); r = segs[c.n]; if (!r) continue; }
    const L = Math.hypot(r.x1 - r.x0, r.z1 - r.z0) + 1e-6; c.t += c.v * dt / L;
    if (c.t >= 1) { const ex = c.dir ? [r.x1, r.z1] : [r.x0, r.z0], opts = (adj.get(S._key(ex[0], ex[1])) || []).filter(o => o[0] !== c.n); if (opts.length) { const o = opts[(Math.random() * opts.length) | 0]; c.n = o[0]; c.dir = o[1] ? 0 : 1; } else c.dir = c.dir ? 0 : 1; c.t = 0; r = segs[c.n]; }
    const a = c.dir ? c.t : 1 - c.t, x = r.x0 + (r.x1 - r.x0) * a, z = r.z0 + (r.z1 - r.z0) * a, dx = (r.x1 - r.x0) * (c.dir ? 1 : -1), dz = (r.z1 - r.z0) * (c.dir ? 1 : -1), l = Math.hypot(dx, dz) + 1e-6, off = r.w * .22;
    _D.position.set(x - dz / l * off, .17, z + dx / l * off); _D.rotation.set(0, Math.atan2(-dz, dx), 0); _D.scale.set(.32, .14, .16); _D.updateMatrix(); carMesh.setMatrixAt(q, _D.matrix);
  }
  carMesh.instanceMatrix.needsUpdate = true;
}
function applyTime() { view.classList.toggle('night', night); scene.fog.color.set(night ? 0x0b1226 : 0xcfe4f7); hemi.color.set(night ? 0x5a6fa8 : 0xdfefff); hemi.groundColor.set(night ? 0x1a1f2e : 0x6b7a55); hemi.intensity = night ? .55 : 1; sun.color.set(night ? 0x7f9bff : 0xfff1d6); sun.intensity = night ? .55 : 2; matWin.emissiveIntensity = matReal.emissiveIntensity = night ? .8 : 0; for (const [k, v] of vcCache) if (k === matWin) v.emissiveIntensity = night ? .8 : 0; else if (k === matLamp) v.color.set(night ? '#fff0b0' : '#ffe9a8'); matLamp.color.set(night ? '#fff0b0' : '#ffe9a8'); carMesh.material.emissive.set(night ? 0x66604a : 0x000000); $('bNight').textContent = night ? '☀' : '🌙'; }
const MON = [tr('Ene'), 'Feb', 'Mar', tr('Abr'), 'May', 'Jun', 'Jul', tr('Ago'), 'Sep', 'Oct', 'Nov', tr('Dic')];
function hud() {
  const y = 2026 + Math.floor(S.day / 360), m = Math.floor((S.day % 360) / 30); $('date').textContent = `${MON[m]} ${y}`; $('money').textContent = '$' + S.money.toLocaleString(LOC); $('pop').textContent = S.pop.toLocaleString(LOC); $('jobs').textContent = S.jobs.toLocaleString(LOC); $('happy').textContent = S.happy + '%';
  for (const [id, v] of [['dR', S.dem.R], ['dC', S.dem.C], ['dI', S.dem.I]]) { const e = $(id); e.style.height = Math.abs(v) * 50 + '%'; e.style.bottom = v >= 0 ? '50%' : (50 - Math.abs(v) * 50) + '%'; }
  $('detail').innerHTML = S.last ? tr`Ingresos mes: $${S.last.inc.toLocaleString(LOC)}<br>Gastos: $${S.last.exp.toLocaleString(LOC)}` : '';
}
const mini = $('mini'), mctx = mini.getContext('2d'), MC = { 0: [160, 185, 138], 1: [70, 74, 82], 2: [60, 130, 200], 3: [95, 178, 87], 4: [60, 140, 70], 5: [60, 180, 75], 6: [58, 111, 216], 7: [230, 194, 41], 8: [58, 111, 216], 9: [230, 80, 40], 10: [230, 50, 50], 11: [50, 80, 200], 12: [240, 210, 60], 13: [250, 250, 250], 14: [130, 135, 140] };
function drawMini() { const im = mctx.createImageData(N, N); for (let k = 0; k < NN; k++) { const c = MC[S.type[k]] || [0, 0, 0]; im.data.set([c[0], c[1], c[2], 255], k * 4); } mctx.putImageData(im, 0, 0); if (S.D) { mctx.strokeStyle = '#ffd23f'; mctx.lineWidth = 4; mctx.strokeRect(S.D.i0, S.D.j0, SZ, SZ); } }
mini.onclick = e => { flags.goto = true; const r = mini.getBoundingClientRect(); target.x = (e.clientX - r.left) / r.width * N - N / 2; target.z = (e.clientY - r.top) / r.height * N - N / 2; };

// ---- carga de zona ----
const COVER = !['play', 'city', 'notut', 'autoload', 'place'].some(k => new URLSearchParams(location.search).has(k)), SHOW = ['paris', 'nuevayork', 'londres', 'sanfrancisco', 'sidney', 'tokio', 'estambul', 'berlin'];
const REG = localizeReg(await (await fetch('data/cities.json')).json()), _lv0 = (() => { const q = new URLSearchParams(location.search), lv = q.get('live'); if (!lv) return 0; const [a, b] = lv.split(',').map(Number), nm = (q.get('name') || tr('Mi barrio')).replace(/[<>&"'`]/g, '').slice(0, 40); REG.live = { name: nm, center: [a, b], places: { [nm]: [a, b] }, landmarks: [] }; return 1; })(), _bl0 = (() => { const q = new URLSearchParams(location.search); if (q.get('city') !== 'blank') return 0; const nm = (q.get('name') || tr('Mi ciudad')).replace(/[<>&"'`]/g, '').slice(0, 40); REG.blank = { name: nm, center: [0, 0], places: { [nm]: [0, 0] }, landmarks: [] }; return 1; })(), CITYQ = new URLSearchParams(location.search).get('city') || (COVER ? SHOW[(Math.random() * SHOW.length) | 0] : null) || localStorage.getItem('sac_city'), CITY = REG[CITYQ] ? CITYQ : 'barcelona', CI = REG[CITY]; { const cn = (_q.get('cname') || '').replace(/[<>&"'`]/g, '').trim().slice(0, 40); if (cn) CI.name = cn; } const PLACES = { ...CI.places };
for (const l of CI.landmarks || []) if (l[5]) PLACES['★ ' + l[5]] = [l[0], l[1]];
for (const id in REG) { const o = document.createElement('option'); o.value = id; o.textContent = REG[id].name; if (id === CITY) o.selected = true; $('city').appendChild(o); }
$('city').onchange = () => { localStorage.setItem('sac_city', $('city').value); location.search = '?city=' + $('city').value + (location.search.includes('notut') ? '&notut=1' : ''); };
document.title = 'SimAnyCity — ' + CI.name; document.querySelector('.logo small').textContent = CI.name + (CITY === 'blank' ? '' : LANG === 'es' ? ' real' : ' · real map'); applyDOM(document.body);
for (const n in PLACES) { const o = document.createElement('option'); o.textContent = n; $('place').appendChild(o); }
const _cq = new URLSearchParams(location.search).get('c'), _cp = COVER && LITE ? Object.entries(PLACES).find(([n]) => n[0] === '★') : null, CEN = _cq && _cq.split(',').length === 2 ? _cq.split(',').map(Number) : (_cp ? [_cp[1][0], _cp[1][1]] : CI.center), NG = Math.max(192, Math.min(704, +(new URLSearchParams(location.search).get('n') || (CITY === 'live' || CITY === 'blank' ? 192 : COVER && LITE ? 192 : LITE ? 384 : 704)) / 16 | 0) * 16);
async function gjson(r) { const b = new Uint8Array(await r.arrayBuffer()); if (b[0] === 0x1f && b[1] === 0x8b) return await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).json(); return JSON.parse(new TextDecoder().decode(b)); }
async function loadCity() {
  $('boot').style.display = 'flex'; setGrid(NG); await new Promise(r => setTimeout(r, 30));
  let LT = null; if (CITY === 'live') { try { LT = await liveTile(CEN[0], CEN[1], 1.25, () => { const t0 = Date.now(); window.__lt = setInterval(() => { const sec = (Date.now() - t0) / 1000; $('bootmsg').textContent = tr('Descargando el mapa de OpenStreetMap…') + ' ' + Math.round(sec) + 's (' + tr('puede tardar hasta un minuto') + ')'; const p = Math.max(.9 * (1 - Math.exp(-sec / 22)), 1 - Math.exp(-LP.bytes / 3e6)); $('bootfill').style.width = (p * 65).toFixed(1) + '%'; }, 250); }); } catch (e) { clearInterval(window.__lt); $('bootmsg').innerHTML = tr('No se pudo descargar el mapa de esta zona (servidor de OpenStreetMap saturado). <a href="sim.html" style="color:#8fc2ff">Volver</a>') + '<br><small style="opacity:.6;word-break:break-all"></small> <a href="" style="color:#8fc2ff">' + tr('Reintentar') + '</a>'; $('bootmsg').querySelector('small').textContent = String(e.message).slice(0, 400); throw e; } clearInterval(window.__lt); $('bootfill').style.width = '68%'; META = LT.meta; } else if (CITY === 'blank') { LT = blankTile(CI.name); META = LT.meta; } else META = await (await fetch(`data/tiles/${CITY}/meta.json`)).json(); const kx = 111320 * Math.cos(META.lat0 * Math.PI / 180), cx = (CEN[1] - META.lon0) * kx, cz = -(CEN[0] - META.lat0) * 111320;
  S.gx0 = cx - N * CELL / 2; S.gz0 = cz - N * CELL / 2; S.place = CI.name; const T = META.T, list = [], tiles = [];
  for (let i = Math.floor(S.gx0 / T); i <= Math.floor((S.gx0 + N * CELL) / T); i++) for (let j = Math.floor(S.gz0 / T); j <= Math.floor((S.gz0 + N * CELL) / T); j++) list.push([i, j]);
  if (LT) list.length = 0; let done = 0; for (let a = 0; a < list.length; a += 12) { await Promise.all(list.slice(a, a + 12).map(async ([i, j]) => { try { const r = await fetch(`data/tiles/${CITY}/${i}_${j}.json.gz`); if (r.ok) { const d = await gjson(r); if (!d.empty) tiles.push(d); } } catch (e) { } done++; })); $('bootmsg').textContent = tr`Descargando teselas ${done}/${list.length}`; $('bootfill').style.width = (done / list.length * 60) + '%'; }
  if (LT) tiles.push(LT.tile);
  $('bootmsg').textContent = tr('Convirtiendo toda ') + CI.name + tr(' a rejilla…'); $('bootfill').style.width = '70%'; await new Promise(r => setTimeout(r, 40)); rasterize(tiles);
  S.money = 500000; S.day = 0; S.last = null; S.D = null; S.ext = null; S.bias = null; placeInitialPlant(); topoDirty = true; fieldsDirty = true; simTick(); S.day = 0; totals(); S.park0 = cnt(PARK); S.pop0 = Math.max(1000, S.pop); dirtyAll = true; flush(); buildLandmarks(); drawMini(); drawGround(); hud();
}
let fly = null;
function goTo(lat, lon, name, smooth) { const kx = 111320 * Math.cos(META.lat0 * Math.PI / 180); const nx = ((lon - META.lon0) * kx - S.gx0) / CELL - N / 2, nz = (-(lat - META.lat0) * 111320 - S.gz0) / CELL - N / 2; if (smooth) { if (FXON) fly = { x: nx, z: nz, d: Math.min(dist, 70) }; else { target.set(nx, 0, nz); dist = Math.min(dist, 70); } } else target.set(nx, 0, nz); if (name) msg(name); buildOverlay(); }
function placeInitialPlant() {
  let best = -1, bd = 1e9; for (let k = 0; k < NN; k++) { if (S.type[k] !== EMPTY && S.type[k] !== PARK) continue; const i = k % N, j = (k / N) | 0; let adj = false; neigh4(i, j, (a, b) => { if (isRoad(a, b)) adj = true; }); if (!adj) continue; const cx0 = S.D ? (S.D.i0 + S.D.i1) / 2 : N / 2, cy0 = S.D ? (S.D.j0 + S.D.j1) / 2 : N / 2; if (S.D && (i < S.D.i0 || i > S.D.i1 || j < S.D.j0 || j > S.D.j1)) continue; const d = Math.abs(i - cx0) + Math.abs(j - cy0); if (d < bd) { bd = d; best = k; } }
  if (best >= 0) { S.type[best] = PLANT; S.zone[best] = 0; }
}
$('place').onchange = () => { const p = PLACES[$('place').value]; goTo(p[0], p[1], $('place').value, true); };
$('bSave').onclick = () => { try { const b = a => btoa(String.fromCharCode(...a)); const o = { gx0: S.gx0, gz0: S.gz0, place: S.place, money: S.money, city: CITY, n: N, cen: CEN, day: S.day, tax: S.tax, D: S.D, ext: S.ext, bias: S.bias, dtype: S.dtype, small: S.small ? 1 : 0, done: [...S.done] }; for (const f of ['type', 'zone', 'level', 'hh', 'rc', 'real']) { const a = S[f], r = []; let v = a[0], c = 1; for (let k = 1; k < NN; k++) { if (a[k] === v) c++; else { r.push(v, c); v = a[k]; c = 1; } } r.push(v, c); o[f] = r; } localStorage.setItem('simanycity', JSON.stringify(o)); msg(tr('Guardado')); } catch (e) { msg(tr('No se pudo guardar')); } };
$('bLoad').onclick = () => { const s = localStorage.getItem('simanycity'); if (!s) return msg(tr('No hay partida')); const o = JSON.parse(s); if (o.city && (o.city !== CITY || (o.n && o.n !== N) || (o.cen && (o.cen[0] !== CEN[0] || o.cen[1] !== CEN[1])))) { localStorage.setItem('sac_city', o.city); location.search = '?city=' + o.city + (o.city === 'live' ? '&live=' + o.cen.join(',') + '&name=' + encodeURIComponent(o.place || '') : o.city === 'blank' ? '&name=' + encodeURIComponent(o.place || '') : (o.place && REG[o.city] && o.place !== REG[o.city].name ? '&cname=' + encodeURIComponent(o.place) : '')) + '&autoload=1&notut=1' + (o.cen ? '&c=' + o.cen.join(',') : '') + (o.n ? '&n=' + o.n : ''); return; } if (!o.D) { S.D = null; S.ext = null; S.bias = null; if (distMesh) { scene.remove(distMesh); distMesh = null; } } for (const f of ['type', 'zone', 'level', 'hh', 'rc', 'real']) { if (!o[f]) continue; if (typeof o[f] === 'string') { const bin = atob(o[f]); for (let k = 0; k < NN; k++) S[f][k] = bin.charCodeAt(k); } else { let k = 0; const r = o[f]; for (let q = 0; q < r.length; q += 2) { S[f].fill(r[q], k, k + r[q + 1]); k += r[q + 1]; } } } Object.assign(S, { gx0: o.gx0, gz0: o.gz0, place: o.place, money: o.money, day: o.day, tax: o.tax }); if (o.D) { S.D = o.D; S.ext = o.ext; S.bias = o.bias; S.dtype = o.dtype; setDGoals(o.dtype); buildFrame(); $('bDist').textContent = ARCH[o.dtype].ic + ' ' + ARCH[o.dtype].n; } S.small = !!o.small; if (o.small) { S.dtype = o.dtype || 'res'; S.bias = o.bias; S.D = null; setDGoals(S.dtype); $('bDist').textContent = '🌱 ' + CI.name; } S.done = new Set(o.done || []); renderGoals(); $('tax').value = S.tax; topoDirty = true; fieldsDirty = true; dirtyAll = true; msg(tr('Partida cargada')); };

let lastT = performance.now(), acc = 0, frames = 0, fpsT = lastT, hudT = 0, miniT = 0, ovT = 0;
function loop(now) {
  const dt = Math.min(.1, (now - lastT) / 1000); lastT = now; const sp = speeds[S.speed];
  if (sp) { acc += dt * sp * 3; while (acc >= 1) { simTick(); acc -= 1; } }
  const mv = dist * .6 * dt, fx = -Math.sin(ang), fz = -Math.cos(ang), rx = Math.cos(ang), rz = -Math.sin(ang);
  if (keys.KeyW || keys.ArrowUp) { target.x += fx * mv; target.z += fz * mv; } if (keys.KeyS || keys.ArrowDown) { target.x -= fx * mv; target.z -= fz * mv; } if (keys.KeyD || keys.ArrowRight) { target.x += rx * mv; target.z += rz * mv; } if (keys.KeyA || keys.ArrowLeft) { target.x -= rx * mv; target.z -= rz * mv; }
  if (keys.KeyQ) ang -= dt * 1.2; if (keys.KeyE) ang += dt * 1.2;
  if (dirty.size || dirtyAll) flush(); ensureChunks(2);
  if (now - hudT > 250) { hud(); fxTick(); hudT = now; } if (now - miniT > (LITE ? 4000 : 1500)) { drawMini(); if (now - (window.__gT || 0) > (LITE ? 15000 : 6000)) { drawGround(); window.__gT = now; } miniT = now; } if (layer !== 'none' && now - ovT > 2000) { buildOverlay(); ovT = now; }
  if (sp || true) moveCars(dt * (sp ? [0, 1, 2.5, 5][S.speed] : .3));
  cycleTick(now); animFires(now); if ((window.__frames || 0) % 15 === 0) for (const g of lmGroups) g.visible = Math.abs(g.userData.c[0] - target.x) < 110 && Math.abs(g.userData.c[1] - target.z) < 110;
  if (fly) { const k = 1 - Math.exp(-dt * 3.2); target.x += (fly.x - target.x) * k; target.z += (fly.z - target.z) * k; dist += (fly.d - dist) * k; if (Math.hypot(fly.x - target.x, fly.z - target.z) < .3) fly = null; }
  if (COVER) { ang += dt * .07; const p = PLACES[pn]; if (p && META) { const kx = 111320 * Math.cos(META.lat0 * Math.PI / 180); target.x = ((p[1] - META.lon0) * kx - S.gx0) / CELL - N / 2 + Math.sin(now / 9000) * 14; target.z = (-(p[0] - META.lat0) * 111320 - S.gz0) / CELL - N / 2 + Math.cos(now / 11000) * 14; } dist = 60 + Math.sin(now / 7000) * 14; elev = .36 + Math.sin(now / 13000) * .08; }
  setCam(); if (COVER) { scene.fog.color.set(0x9fb0c9); scene.fog.near = dist * .45; scene.fog.far = dist * 3.2; } if (!LITE || now - (window.__lr || 0) > 30) { window.__lr = now; renderer.render(scene, cam); } window.__frames = (window.__frames || 0) + 1; requestAnimationFrame(loop);
}
window.__sim = { fx: () => fxTick(), celebrate: t => celebrate(t), startDistrict: (...a) => startDistrict(...a), suggestD: () => suggestD(), classifyD: (...a) => classifyD(...a), get ARCH() { return ARCH; }, target, lm: lmGroups, site: () => SITE, S, simTick, loadCity, goTo, applyTool, setTool: t => tool = t, flush, get dirtyAll() { return dirtyAll; }, set dirtyAll(v) { dirtyAll = v; }, get topoDirty() { return topoDirty; }, set topoDirty(v) { topoDirty = v; }, stats: () => ({ pop: S.pop, jobs: S.jobs, dem: S.dem, money: S.money, day: S.day, happy: S.happy }) };
// ================= consejero, objetivos, eventos =================
const MON2 = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'], FEED = [];
const dstr = d => MON2[Math.floor((d % 360) / 30)] + ' ' + (2026 + Math.floor(d / 360));
function renderFeed() { $('feed').innerHTML = FEED.length ? FEED.map(f => `<div class="msg ${f.kind}"><time>${dstr(f.t)}</time><span>${f.text}</span></div>`).join('') : tr('<div class="sub">Sin avisos todavía.</div>'); }
function feedPush(key, text, kind = 'warn', toast = false) { S._adv = S._adv || {}; if (S._adv[key] !== undefined && S.day - S._adv[key] < 300) return; S._adv[key] = S.day; FEED.unshift({ t: S.day, text, kind }); if (FEED.length > 6) FEED.pop(); renderFeed(); if (toast) msg(text, 3500); }
const cnt = t => { let n = 0; const a = S.type; for (let k = K0(); k < K1(); k++) if (a[k] === t && inK(k)) n++; return n; };
function advisorTick() {
  let nb = 0, unp = 0, nof = 0; for (let k = K0(); k < K1(); k++) { if (!inK(k)) continue; const t = S.type[k]; if (BUILT.has(t) || (t === EMPTY && S.real[k])) { nb++; if (!S.power[k]) unp++; if (!S.fireC[k]) nof++; } }
  S.nb = nb; S.unp = unp; S.nof = nof;
  if (S.money < 0) feedPush('m0', tr('¡Estás en números rojos! Sube los impuestos o demuele servicios caros.'), 'bad', true); else if (S.money < 40000) feedPush('m1', tr('Te queda poco dinero. Vigila el presupuesto.'), 'warn');
  if (S.dem.I > .5) feedPush('dI', tr('Alta demanda industrial: zonifica industria (I) junto a una calle, lejos de las viviendas.'), 'warn');
  if (S.dem.R > .35) feedPush('dR', tr('Falta vivienda: zonifica residencial (R) en solares con calle y energía.'), 'warn');
  if (S.dem.C > .35) feedPush('dC', tr('Hacen falta comercios: zonifica comercial (C).'), 'warn');
  if (unp > 200) feedPush('pw', tr`${unp.toLocaleString(LOC)} edificios sin energía. Construye una central y conéctala con calles.`, 'bad');
  if (nb && nof / nb > .5) feedPush('fi', tr('Más de la mitad de la ciudad no tiene bomberos cerca. Mira la capa «Servicios». Los incendios arrasan sin cobertura.'), 'warn');
  if (S.tax > 13) feedPush('tx', tr('Impuestos altos: ingresas más pero la ciudad crece menos y la gente se enfada.'), 'warn');
  if (S.happy < 45) feedPush('hp', tr('Felicidad baja. Mejora servicios, empleo, energía y baja impuestos.'), 'bad');
}
let GOALS = [
  { id: 'g1', t: tr('Instala 2 estaciones de bomberos'), r: 8000, f: () => cnt(FIRE) >= 2 },
  { id: 'g2', t: tr('Construye policía y una escuela'), r: 12000, f: () => cnt(POLICE) >= 1 && cnt(SCHOOL) >= 1 },
  { id: 'g3', t: tr('Construye un hospital'), r: 15000, f: () => cnt(HOSP) >= 1 },
  { id: 'g4', t: tr('Planta 150 celdas de parque nuevas'), r: 25000, f: () => cnt(PARK) >= S.park0 + 150 },
  { id: 'g5', t: tr('Haz crecer la población un 15%'), r: 80000, f: () => S.pop >= S.pop0 * 1.15 },
  { id: 'g6', t: tr('Felicidad de 80% o más'), r: 50000, f: () => S.happy >= 80 },
  { id: 'g7', t: tr('Empleos ≥ 60% de la población'), r: 80000, f: () => S.jobs >= S.pop * .6 },
  { id: 'g8', t: tr('Ahorra 2.000.000 $'), r: 100000, f: () => S.money >= 2e6 }
];
S.done = new Set();
function renderGoals() { $('goals').innerHTML = GOALS.map(g => `<div class="goal ${S.done.has(g.id) ? 'done' : ''}"><i>${S.done.has(g.id) ? '✓' : '○'}</i><span>${g.t} <small>+$${g.r.toLocaleString(LOC)}</small></span></div>`).join(''); $('goalCount').textContent = `${S.done.size}/${GOALS.length}`; }
function goalsTick() { if (S.D && !S._end && GOALS.length && S.done.size >= GOALS.length) { S._end = 1; endModal(true); } for (const g of GOALS) if (!S.done.has(g.id) && g.f()) { S.done.add(g.id); S.money += g.r; celebrate(g.t); feedPush('goal' + g.id, tr`Objetivo cumplido: ${g.t}. +$${g.r.toLocaleString(LOC)}`, 'ok', true); renderGoals(); } }

// ================= modo distrito =================
const ARCH = {
  port: { n: tr('Puerto'), ic: '⚓', kinds: [1], bias: { R: 0, C: -.05, I: .28 }, d: tr('Muelles y logística: demanda industrial alta, la contaminación te enfrentará a los vecinos.'), g: [[tr('Genera 1.500 empleos industriales'), () => S.ji >= 1500], [tr('Mantén la felicidad ≥ 60% con industria'), () => S.ji >= 800 && S.happy >= 60]] },
  air: { n: tr('Aeropuerto'), ic: '✈', kinds: [2], bias: { R: -.05, C: .12, I: .12 }, d: tr('Logística y servicios de viajeros: mucho comercio e industria ligera, poca vivienda.'), g: [[tr('Genera 2.000 empleos en total'), () => S.jobs >= 2000], [tr('Equilibra: empleos ≥ población'), () => S.pop > 500 && S.jobs >= S.pop]] },
  ind: { n: tr('Polígono industrial'), ic: '🏭', kinds: [3], bias: { R: .1, C: 0, I: .3 }, d: tr('Fábricas por todas partes. Reserva sitio para vivienda o los obreros no llegarán.'), g: [[tr('Genera 2.500 empleos industriales'), () => S.ji >= 2500], [tr('Felicidad ≥ 60% con 1.000 habitantes'), () => S.pop >= 1000 && S.happy >= 60]] },
  tour: { n: tr('Centro turístico'), ic: '🏛', kinds: [8], bias: { R: -.05, C: .3, I: -.2 }, d: tr('Hoteles, museos y monumentos: crece en comercio, sin industria cerca.'), g: [[tr('Genera 2.500 empleos comerciales'), () => S.jc >= 2500], [tr('Añade 60 celdas de parque nuevas'), () => cnt(PARK) >= S.park0 + 60]] },
  uni: { n: tr('Campus y hospitales'), ic: '🎓', kinds: [5, 6], bias: { R: .22, C: .08, I: -.2 }, d: tr('Estudiantes y personal sanitario: necesitan vivienda, escuelas y hospital.'), g: [[tr('Alcanza 5.000 habitantes'), () => S.pop >= 5000], [tr('Construye 2 escuelas y 2 hospitales'), () => cnt(SCHOOL) >= 2 && cnt(HOSP) >= 2]] },
  com: { n: tr('Distrito de negocios'), ic: '🏢', kinds: [4], bias: { R: .05, C: .25, I: -.15 }, d: tr('Oficinas y comercio denso. Los empleos se llenan con gente de fuera: cuida el transporte.'), g: [[tr('Genera 4.000 empleos comerciales'), () => S.jc >= 4000], [tr('Felicidad ≥ 65%'), () => S.jc >= 1500 && S.happy >= 65]] },
  res: { n: tr('Barrio residencial'), ic: '🏘', kinds: [], bias: { R: .25, C: .05, I: -.15 }, d: tr('Un barrio para vivir: parques, escuelas y comercio de proximidad.'), g: [[tr('Alcanza 8.000 habitantes'), () => S.pop >= 8000], [tr('Felicidad ≥ 75%'), () => S.pop >= 2000 && S.happy >= 75]] }
};
const SZ = 120;
function zsat() { if (S._sat) return S._sat; const W = N + 1, sat = []; for (let q = 1; q <= 9; q++) { const a = new Int32Array(W * W); for (let j = 0; j < N; j++) { let row = 0; for (let i = 0; i < N; i++) { row += (q === 9 ? S.type[idx(i, j)] === WATER : S.zt[idx(i, j)] === q) ? 1 : 0; a[(j + 1) * W + i + 1] = a[j * W + i + 1] + row; } } sat[q] = a; } return S._sat = sat; }
function zcount(q, i0, j0, w) { const W = N + 1, a = zsat()[q], i1 = Math.min(N, i0 + w), j1 = Math.min(N, j0 + w); return a[j1 * W + i1] - a[j0 * W + i1] - a[j1 * W + i0] + a[j0 * W + i0]; }
function suggestD() { const out = []; for (const [id, A] of Object.entries(ARCH)) { if (!A.kinds.length) continue; let best = 0, bi = 0, bj = 0; for (let j = 8; j < N - SZ - 8; j += 8) for (let i = 8; i < N - SZ - 8; i += 8) { let c = 0; for (const q of A.kinds) c += zcount(q, i, j, SZ); c *= Math.min(1, (1 - zcount(9, i, j, SZ) / (SZ * SZ)) / .6); if (c > best) { best = c; bi = i; bj = j; } } if (best >= 40) out.push({ id, ci: bi + SZ / 2, cj: bj + SZ / 2, score: best }); } return out; }
function classifyD(ci, cj) { let bestId = 'res', bs = 30; for (const [id, A] of Object.entries(ARCH)) { if (!A.kinds.length) continue; let c = 0; for (const q of A.kinds) c += zcount(q, ci - SZ / 2, cj - SZ / 2, SZ); if (c > bs) { bs = c; bestId = id; } } return bestId; }
let distMesh = null;
function setDGoals(type) { const A = ARCH[type]; GOALS = [{ id: 'd1', t: tr('Instala 2 estaciones de bomberos'), r: 8000, f: () => cnt(FIRE) >= 2 }, { id: 'd2', t: tr('Construye policía y una escuela'), r: 10000, f: () => cnt(POLICE) >= 1 && cnt(SCHOOL) >= 1 }, { id: 'd3', t: tr('Construye un hospital'), r: 12000, f: () => cnt(HOSP) >= 1 }, ...A.g.map((g, q) => ({ id: 'a' + q, t: g[0], r: 40000, f: g[1] })), { id: 'd9', t: tr('Ahorra 300.000 $'), r: 60000, f: () => S.money >= 3e5 }]; }
function buildFrame() { const { i0, j0 } = S.D; if (distMesh) scene.remove(distMesh); const g = new THREE.Group(), mm = new THREE.MeshBasicMaterial({ color: 0x050a18, transparent: true, opacity: .5, depthWrite: false }), Lx = i0 - N / 2, Rx = S.D.i1 + 1 - N / 2, Tz = j0 - N / 2, Bz = S.D.j1 + 1 - N / 2, q = (x0, z0, x1, z1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), mm); m.position.set((x0 + x1) / 2, .2, (z0 + z1) / 2); g.add(m); };
  q(-N / 2, -N / 2, N / 2, Tz); q(-N / 2, Bz, N / 2, N / 2); q(-N / 2, Tz, Lx, Bz); q(Rx, Tz, N / 2, Bz);
  const fr = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(SZ, 1.6, SZ)), new THREE.LineBasicMaterial({ color: 0xffd23f })); fr.position.set((Lx + Rx) / 2, .8, (Tz + Bz) / 2); g.add(fr); scene.add(g); distMesh = g; }
function startBlank() {
  const c = N / 2 | 0; for (let d = -14; d <= 14; d++) for (const [i, j] of [[c + d, c], [c, c + d]]) { const k = idx(i, j); if (S.type[k] === EMPTY || S.type[k] === PARK || S.type[k] === FOREST) { S.type[k] = ROAD; S.rc[k] = 2; } }
  startDistrict(c, c, 'res', true); S.D = null; if (distMesh) { scene.remove(distMesh); distMesh = null; } S.small = true; S.ext = null; S.bias = ARCH.res.bias; S.dtype = 'res'; S.money = 220000; setDGoals('res'); renderGoals();
  $('bDist').textContent = '🌱 ' + CI.name; target.set(0, 0, 0); dist = 55; msg(tr('Tu ciudad nueva: ') + CI.name, 4500); topoDirty = true; fieldsDirty = true; dirtyAll = true; totals(); hud();
}
function startDistrict(ci, cj, type, scratch) {
  const h = SZ / 2, i0 = Math.max(2, Math.min(N - SZ - 2, Math.round(ci - h))), j0 = Math.max(2, Math.min(N - SZ - 2, Math.round(cj - h)));
  S.dlast = { ci, cj, type, scratch }; FXH.ms.clear(); FXH.last = null; S._end = 0; S.debt = 0;
  let po = 0, jo = 0; for (let k = 0; k < NN; k++) { const t = S.type[k], l = S.level[k]; if (t === RES) po += POP[l]; else if (t === COM) jo += JOBC[l]; else if (t === IND) jo += JOBI[l]; else if (t === CIVIC) jo += 8; }
  S.ext = { pop: po * .006, jobs: jo * .006 };
  S.D = { i0, j0, i1: i0 + SZ - 1, j1: j0 + SZ - 1, n: SZ * SZ, type }; const A = ARCH[type]; S.bias = A.bias; S.dtype = type;
  if (scratch) for (let j = j0; j <= S.D.j1; j++) for (let i = i0; i <= S.D.i1; i++) { const k = idx(i, j), t = S.type[k]; if (BUILT.has(t) || S.real[k] || SERVICE.has(t)) { S.type[k] = EMPTY; S.real[k] = 0; S.level[k] = 0; S.hh[k] = 1; S.zone[k] = 0; } }
  placeInitialPlant(); S.money = scratch ? 220000 : 400000; S.day = 0; S.done = new Set(); S.tax = 10; $('tax').value = 10; $('taxv').textContent = '10%'; S._adv = {}; FEED.length = 0;
  setDGoals(type);
  const _unused = [{ id: 'd1', t: tr('Instala 2 estaciones de bomberos'), r: 8000, f: () => cnt(FIRE) >= 2 }, { id: 'd2', t: tr('Construye policía y una escuela'), r: 10000, f: () => cnt(POLICE) >= 1 && cnt(SCHOOL) >= 1 }, { id: 'd3', t: tr('Construye un hospital'), r: 12000, f: () => cnt(HOSP) >= 1 }, ...A.g.map((g, q) => ({ id: 'a' + q, t: g[0], r: 40000, f: g[1] })), { id: 'd9', t: tr('Ahorra 300.000 $'), r: 60000, f: () => S.money >= 3e5 }];
  renderGoals(); topoDirty = true; fieldsDirty = true; dirtyAll = true; simTick(); S.day = 0; totals(); S.park0 = cnt(PARK);
  buildFrame();
  const Lx = i0 - N / 2, Rx = S.D.i1 + 1 - N / 2, Tz = j0 - N / 2, Bz = S.D.j1 + 1 - N / 2;
  target.set((Lx + Rx) / 2, 0, (Tz + Bz) / 2); dist = 70; drawMini(); hud(); $('bDist').textContent = A.ic + ' ' + A.n; msg(tr`Distrito: ${A.n}. ${A.d}`, 4500); S.speed = 1; [0, 1, 2, 3].forEach(m => $('sp' + m).classList.toggle('on', m === 1));
  feedPush('d0', tr('Empieza: 1) zonifica R junto a las calles (hay una central ya puesta); 2) añade C e I según las barras; 3) bomberos y policía en cuanto haya vecinos.'), 'ok'); setTimeout(() => feedPush('d1', tr('Mira las barras R·C·I y los objetivos de la derecha. Con poca caja, sube un poco los impuestos.'), 'warn'), 0);
}
function endModal(win) {
  const A = ARCH[S.dtype], yrs = (S.day / 360).toFixed(1), sp = S.speed; S.speed = 0; [0, 1, 2, 3].forEach(m => $('sp' + m).classList.toggle('on', m === 0));
  const stars = win ? (S.money > 5e5 && S.happy >= 75 ? 3 : S.happy >= 60 ? 2 : 1) : 0;
  modal(tr`<h2>${win ? tr('🏆 ¡Distrito completado!') : tr('💸 Bancarrota')}</h2><div class="sub">${A.ic} ${A.n} · ${CI.name} · ${yrs} años de juego</div><p style="font-size:30px;margin:8px 0">${win ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : ''}</p><p>${win ? tr('Has cumplido todos los objetivos.') : tr('Llevas 8 meses con la caja muy en números rojos y el ayuntamiento cierra el grifo.')} Población <b>${S.pop.toLocaleString(LOC)}</b> · empleos <b>${S.jobs.toLocaleString(LOC)}</b> · felicidad <b>${S.happy}%</b> · caja <b>$${S.money.toLocaleString(LOC)}</b>.</p><div class="btns"><button id="eHome">Portada</button><button id="eKeep">${win ? tr('Seguir jugando') : tr('Seguir (sin ayuda)')}</button><button class="btn-p" id="eRe">${win ? tr('Otro distrito') : tr('Reintentar')}</button></div>`);
  $('eHome').onclick = () => { location.search = ''; }; $('eKeep').onclick = () => { closeModal(); S.speed = sp; };
  $('eRe').onclick = () => { closeModal(); if (S.small) { if (!win) location.reload(); return; } if (win) distModal(); else startDistrict(S.dlast.ci, S.dlast.cj, S.dlast.type, S.dlast.scratch); };
}
function distModal() {
  const ci = target.x + N / 2, cj = target.z + N / 2, here = classifyD(ci, cj), sg = suggestD();
  const btn = (id, ci2, cj2) => { const A = ARCH[id]; return tr`<div style="margin:6px 0;padding:8px;border:1px solid #3a4150;border-radius:6px"><b>${A.ic} ${A.n}</b><div class="sub" style="margin:3px 0 6px">${A.d}</div><button class="btn-p" data-d="${id}|${ci2}|${cj2}|1">Desde cero (reto)</button> <button data-d="${id}|${ci2}|${cj2}|0">Con los edificios actuales</button></div>`; };
  modal(tr`<h3>Elige un distrito</h3><div class="sub">Juegas un cuadrado de ~${(SZ * CELL / 1000).toFixed(1)} km. El resto de la ciudad queda congelado como entorno, pero aporta gente y empleos.</div><h4>Donde estás mirando</h4>${btn(here, ci, cj)}<h4>Distritos estratégicos de ${CI.name}</h4>${sg.filter(s => s.id !== here).map(s => btn(s.id, s.ci, s.cj)).join('') || tr('<div class="sub">No hay zonas especiales en el área.</div>')}<div style="margin-top:10px"><button id="dExit">Volver a la ciudad completa</button> <button id="dClose">Cerrar</button></div>`);
  document.querySelectorAll('#modalBox [data-d]').forEach(b => b.onclick = () => { const [id, a, c, sc] = b.dataset.d.split('|'); closeModal(); startDistrict(+a, +c, id, sc === '1'); });
  $('dClose').onclick = closeModal; $('dExit').onclick = () => { closeModal(); location.reload(); };
}
$('bDist').onclick = distModal;
// incendios
const flameMesh = new THREE.InstancedMesh(GEO.cone8, new THREE.MeshBasicMaterial({ color: 0xff7a1a }), 64); flameMesh.count = 0; flameMesh.frustumCulled = false; scene.add(flameMesh); S.fires = [];
function fireEvent() {
  let k = -1; for (let t = 0; t < 80; t++) { const c = rk(); if (BUILT.has(S.type[c]) && S.level[c] >= 1) { k = c; break; } } if (k < 0) return; const i = k % N, j = (k / N) | 0;
  if (S.fireC[k]) { feedPush('fx' + S.day, tr('Los bomberos apagaron un incendio a tiempo.'), 'ok'); return; }
  let lost = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const x = i + a, y = j + b; if (!inb(x, y)) continue; const c = idx(x, y); if ((a || b) && Math.random() < .5) continue; if (BUILT.has(S.type[c]) || (S.type[c] === EMPTY && S.real[c])) { S.type[c] = EMPTY; S.real[c] = 0; S.level[c] = 0; S.zone[c] = S.zone[c]; lost++; markCell(x, y); } }
  S.fires.push({ x: i - N / 2 + .5, z: j - N / 2 + .5, t0: S.day }); topoDirty = true; fieldsDirty = true; flashScreen('#e0322b'); feedPush('fx' + S.day, tr`¡Incendio! ${lost} edificios destruidos: no había bomberos cerca.`, 'bad', true);
}
const _fd = new THREE.Object3D();
function animFires(now) { S.fires = S.fires.filter(f => S.day - f.t0 < 40); const n = Math.min(64, S.fires.length * 4); flameMesh.count = n; let q = 0; for (const f of S.fires) for (let r = 0; r < 4 && q < 64; r++, q++) { const fl = .5 + .5 * Math.sin(now * .012 + q * 1.7); _fd.position.set(f.x + (r % 2 - .5) * .5, .3 + fl * .15, f.z + (r > 1 ? .25 : -.25)); _fd.scale.set(.22, .5 + fl * .4, .22); _fd.updateMatrix(); flameMesh.setMatrixAt(q, _fd.matrix); } flameMesh.instanceMatrix.needsUpdate = true; }
// ================= tutorial y ayuda =================
const flags = { goto: false }, TUT = { on: false, i: 0, base: null, done: [] };
const cntT = (t, f) => { let n = 0; for (let k = 0; k < NN; k++) if (S.type[k] === t && (!f || f(k))) n++; return n; };
function findSite() { const W = 6, H = 3, cx = N / 2; let best = null, bd = 1e9; for (let j = 30; j < N - 30; j += 1) for (let i = 30; i < N - 30; i += 1) { const d = Math.hypot(i - cx, j - cx); if (d >= bd || d > 340) continue; let ok = true; for (let b = 0; b < H && ok; b++) for (let a = 0; a < W; a++) { const k = idx(i + a, j + b); if (S.type[k] !== EMPTY || S.real[k] || S.zone[k] || S.acc[k] > 3) { ok = false; break; } } if (!ok) continue; bd = d; best = [i, j, W, H]; } return best; }
let siteBox = null, SITE = null;
function showSite() { if (!SITE) SITE = findSite(); if (!SITE) return; const [i, j, W, H] = SITE; if (siteBox) scene.remove(siteBox); siteBox = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(W, .6, H)), new THREE.LineBasicMaterial({ color: 0xffd23f })); siteBox.position.set(i + W / 2 - N / 2, .4, j + H / 2 - N / 2); scene.add(siteBox); target.set(i + W / 2 - N / 2, 0, j + H / 2 - N / 2); dist = 38; elev = .85; }
function hideSite() { if (siteBox) { scene.remove(siteBox); siteBox = null; } }
const STEPS = [
  { t: tr('Bienvenido, alcalde/alcaldesa'), p: tr('Gobiernas una réplica de ') + CI.name + tr(' con datos reales de OpenStreetMap: ya viven cientos de miles de personas. Tu trabajo: hacerla crecer sin que se arruine ni se queme. Cuando acabes, prueba <b>🗺 Distrito</b> para jugar un barrio estratégico desde cero. Este tutorial dura unos 3 minutos. Pulsa <b>Siguiente</b>.') },
  { t: tr('Mueve la cámara'), hl: '#view', p: tr('Con la herramienta <b>Mover</b>: arrastra con el <b>botón izquierdo</b> para desplazarte, con el <b>derecho</b> para rotar, y la <b>rueda</b> para acercar o alejar. También <kbd>WASD</kbd> y <kbd>Q</kbd>/<kbd>E</kbd>.'), ck: () => Math.abs(ang - TUT.base.ang) > .25 || Math.abs(dist - TUT.base.dist) > 8 || Math.hypot(target.x - TUT.base.tx, target.z - TUT.base.tz) > 6 },
  { t: tr('Tu panel de estado'), hl: '#stats', p: tr('<b>Dinero</b> (se actualiza cada mes), <b>población</b>, <b>empleos</b> y <b>felicidad</b>. Si el dinero baja de cero o la felicidad cae mucho, la ciudad sufre.') },
  { t: tr('La demanda: R · C · I'), hl: '#rci', p: tr('Las barras dicen qué necesita la ciudad: <b>R</b>esidencial, <b>C</b>omercial, <b>I</b>ndustrial. Barra <b>hacia arriba</b> = hay demanda y las zonas nuevas crecerán. Hacia abajo = sobra.') },
  { t: tr('Capas de información'), hl: '#layers', p: tr('Pulsa <b>Energía</b>: amarillo = con corriente, rojo = sin ella. Prueba también Valor, Polución y Servicios. Vuelve a «Nada» cuando quieras.'), ck: () => layer !== 'none' },
  { t: tr('Viaja por la ciudad'), hl: '#place', p: tr('Elige un lugar en la lista y la cámara viaja allí al instante. También puedes hacer clic en el <b>minimapa</b>.'), ck: () => flags.goto },
  { t: tr('Un solar libre'), p: tr('Te llevo a un solar vacío junto a una calle (marcado en amarillo). Selecciona <b>Residencial</b> (o pulsa <kbd>R</kbd>).'), hl: '.tool[data-id=zR]', onEnter: () => { showSite(); }, ck: () => tool === 'zR' },
  { t: tr('Zonifica'), hl: '#view', p: tr('Arrastra un <b>rectángulo</b> sobre el solar y suelta. Las zonas cuestan $80 por celda. Para crecer necesitan: <b>calle cerca</b>, <b>energía</b> y <b>demanda</b>.'), ck: () => cntZones() >= TUT.base.zones + 10 },
  { t: tr('Ponlo en marcha'), hl: '#speed', p: tr('Pulsa <b>▶▶</b> (o la tecla <kbd>2</kbd>) y mira cómo aparecen edificios en tu solar. Espacio = pausa.'), ck: () => S.speed >= 2 },
  { t: tr('Calles'), hl: '.tool[data-id=road]', p: tr('Elige <b>Calle</b> (<kbd>T</kbd>) y arrastra una línea recta: la calle se traza en horizontal o vertical. Las calles dan acceso (≤3 celdas) y llevan la energía.'), ck: () => tool === 'road' },
  { t: tr('Servicios'), hl: '.tool[data-id=fire]', p: tr('Elige <b>Bomberos</b> y haz clic en el mapa. Cubre ~14 celdas: sin él, los incendios destruyen edificios, y los altos exigen cobertura. Mira la capa <b>Servicios</b> para ver huecos.'), ck: () => cntT(FIRE) > TUT.base.fire },
  { t: tr('Energía'), hl: '.tool[data-id=plant]', p: tr('Una <b>central eléctrica</b> alimenta toda la red conectada por calles y edificios. Hay una al inicio; añade otra para redundancia y crecimiento (¡contamina!).'), ck: () => cntT(PLANT) > TUT.base.plant },
  { t: tr('Impuestos'), hl: '#tax', p: tr('Mueve el deslizador. Más impuestos = más ingresos, pero frena el crecimiento y baja la felicidad. Zona cómoda: <b>8–12%</b>.'), ck: () => S.tax !== TUT.base.tax },
  { t: tr('Objetivos y consejero'), hl: '#rcol', p: tr('A la derecha ves tus <b>objetivos</b> (dan dinero) y el <b>consejero</b>, que avisa de problemas: falta de energía, bomberos, demanda, números rojos…') },
  { t: tr('¡Listo!'), p: tr('Consejos: <b>1)</b> equilibra R, C e I; <b>2)</b> industria lejos de viviendas; <b>3)</b> parques suben el valor del suelo; <b>4)</b> cubre toda la ciudad de servicios; <b>5)</b> guarda con 💾. Pulsa <b>? Ayuda</b> para ver controles y atajos. ¡A jugar!') }
];
function cntZones() { let n = 0; for (let k = 0; k < NN; k++) if (S.zone[k] && !S.real[k]) n++; return n; }
function setHL(sel) { const h = $('hl'); if (!sel) { h.style.display = 'none'; return; } const el = document.querySelector(sel); if (!el) { h.style.display = 'none'; return; } const r = el.getBoundingClientRect(); if (sel === '#view') { h.style.display = 'none'; return; } h.style.display = 'block'; h.style.left = r.left - 4 + 'px'; h.style.top = r.top - 4 + 'px'; h.style.width = r.width + 8 + 'px'; h.style.height = r.height + 8 + 'px'; }
function tutShow() {
  const st = STEPS[TUT.i]; $('tut').style.display = 'block'; $('tutT').textContent = `${TUT.i + 1}/${STEPS.length} · ${st.t}`; $('tutP').innerHTML = st.p; $('tutOk').style.display = 'none'; $('tutPrev').disabled = TUT.i === 0; $('tutNext').textContent = TUT.i === STEPS.length - 1 ? tr('Terminar') : tr('Siguiente');
  $('tutDots').innerHTML = STEPS.map((_, i) => `<i class="dot ${i === TUT.i ? 'on' : i < TUT.i ? 'd' : ''}"></i>`).join(''); setHL(st.hl);
  TUT.base = { ang, dist, tx: target.x, tz: target.z, zones: cntZones(), fire: cntT(FIRE), plant: cntT(PLANT), tax: S.tax }; if (st.onEnter) st.onEnter();
}
function tutGo(i) { if (i < 0) return; if (i >= STEPS.length) return tutEnd(true); TUT.i = i; TUT.on = true; tutShow(); }
function tutEnd(done) { TUT.on = false; $('tut').style.display = 'none'; $('hl').style.display = 'none'; hideSite(); localStorage.setItem('sac_tut', '1'); if (done) msg(tr('¡Tutorial completado! Buena suerte, alcalde/alcaldesa'), 3000); }
function tutEvent() { tutPoll(); }
function tutPoll() { if (!TUT.on) return; const st = STEPS[TUT.i]; setHL(st.hl); if (st.ck && st.ck()) { if ($('tutOk').style.display !== 'inline') { $('tutOk').style.display = 'inline'; setTimeout(() => { if (TUT.on && STEPS[TUT.i] === st) tutGo(TUT.i + 1); }, 900); } } }
setInterval(tutPoll, 400); addEventListener('resize', () => TUT.on && setHL(STEPS[TUT.i].hl));
$('tutNext').onclick = () => tutGo(TUT.i + 1); $('tutPrev').onclick = () => tutGo(TUT.i - 1); $('tutSkip').onclick = () => tutEnd(false);
function modal(html) { $('modalBox').innerHTML = html; $('modal').style.display = 'flex'; }
function closeModal() { $('modal').style.display = 'none'; }
$('modal').onclick = e => { if (e.target.id === 'modal') closeModal(); };
const HELP = {
  ctl: tr`<h3>Cámara</h3><ul><li><b>Botón izquierdo</b> (herramienta Mover) o <kbd>Mayús</kbd>+arrastrar: desplazar</li><li><b>Botón derecho</b> arrastrar: rotar e inclinar</li><li><b>Rueda</b>: zoom · <kbd>WASD</kbd>/flechas: mover · <kbd>Q</kbd><kbd>E</kbd>: rotar</li><li>Clic en el <b>minimapa</b> o elegir un lugar en la lista: viajar</li></ul>
<h3>Construir</h3><ul><li>Elige una herramienta a la izquierda. <b>Zonas, parque y demoler</b>: arrastra un rectángulo. <b>Calles</b>: arrastra una línea. <b>Servicios</b>: un clic.</li><li>Verás el coste antes de soltar. <kbd>Esc</kbd> cancela o vuelve a Mover.</li></ul>
<h3>Atajos</h3><ul><li><kbd>V</kbd> Mover · <kbd>R</kbd> Residencial · <kbd>C</kbd> Comercial · <kbd>I</kbd> Industrial</li><li><kbd>T</kbd> Calle · <kbd>G</kbd> Avenida · <kbd>P</kbd> Parque · <kbd>X</kbd> Demoler</li><li><kbd>Espacio</kbd> pausa · <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> velocidad · <kbd>?</kbd> esta ayuda</li></ul>`,
  how: tr`<h3>Modo distrito (recomendado)</h3><p>Pulsa <b>🗺 Distrito</b> y elige un barrio estratégico de la ciudad (puerto, aeropuerto, polígono, centro turístico, campus, negocios). Juegas un cuadrado de ~1,9 km <i>desde cero</i> (reto) o con sus edificios actuales; el resto de la ciudad queda congelado y atenuado, pero aporta gente y empleos. Cada tipo de distrito tiene sus propios objetivos y su demanda.</p><h3>Cómo crece un edificio</h3><p>Una zona se llena de edificios si tiene: <b>calle a ≤3 celdas</b>, <b>energía</b> (conectada a una central a través de calles y edificios) y <b>demanda</b> positiva de su tipo. Para subir de nivel (edificios más altos) hace falta además <b>valor del suelo</b> alto y <b>servicios</b> (bomberos y policía) cerca.</p>
<h3>Demanda R · C · I</h3><p>Residentes necesitan empleos; los comercios necesitan clientes; la industria sigue a la población. Los impuestos altos reducen la demanda de todo.</p>
<h3>Dinero</h3><p>Cada mes cobras impuestos (según población y empleos) y pagas mantenimiento de calles y servicios. Los objetivos dan premios.</p>
<h3>Servicios y riesgos</h3><p>Sin <b>bomberos</b>, los incendios destruyen edificios. Policía, escuelas y hospitales suben el valor del suelo y la felicidad. La <b>industria</b> y las centrales contaminan y bajan el valor cerca.</p>
<h3>Capas</h3><p>Energía, valor del suelo, polución y cobertura de servicios te enseñan dónde actuar.</p>`,
  tips: tr`<h3>Para empezar bien</h3><ul><li>Mira la capa <b>Servicios</b> y cubre los barrios sin bomberos, policía y escuela.</li><li>Zonifica en solares con calle: la periferia y las laderas tienen huecos.</li><li>Mantén los impuestos entre <b>8% y 12%</b>.</li><li>Empieza con el <b>Industrial</b> si su barra está alta (hay mucho paro).</li><li>Separa industria y viviendas con parques.</li></ul>
<h3>Si algo va mal</h3><ul><li><b>Edificios que desaparecen</b>: sin energía o sin calle cerca. Revisa la capa Energía.</li><li><b>Felicidad baja</b>: empleo, servicios, impuestos y contaminación.</li><li><b>Números rojos</b>: sube impuestos o espera a cobrar a fin de mes.</li><li>La simulación va por meses: dale tiempo (▶▶) tras cada cambio.</li></ul>
<h3>Cosas curiosas</h3><ul><li>Los edificios son las <b>huellas reales</b> de OpenStreetMap; Sagrada Família, Camp Nou y Torre Glòries tienen modelo propio.</li><li>Prueba el ciclo día/noche ⏱ y las sombras.</li></ul>`
};
function openHelp(tab = 'ctl') { modal(tr`<h2>Guía de SimAnyCity</h2><div class="tabs">${[['ctl', tr('Controles')], ['how', tr('Cómo se juega')], ['tips', tr('Consejos')]].map(([k, n]) => `<button class="${k === tab ? 'on' : ''}" onclick="window.__help('${k}')">${n}</button>`).join('')}</div>${HELP[tab]}<div class="btns"><button onclick="window.__tut()">▶ Iniciar tutorial</button><button class="btn-p" onclick="window.__close()">Cerrar</button></div>`); }
window.__help = openHelp; window.__close = closeModal; window.__tut = () => { closeModal(); tutGo(0); };
$('bHelp').onclick = () => openHelp();
function welcome() { if (COVER || localStorage.getItem('sac_tut') || /notut|mode=district|autoload/.test(location.search)) return; modal(tr`<h2>Bienvenido a SimAnyCity</h2><p>${CI.name} real, construida con datos de OpenStreetMap: calles, edificios, parques y mar de verdad. Tú decides cómo crece.</p><p>¿Quieres un tutorial guiado de ~3 minutos? Siempre puedes abrirlo luego desde <b>? Ayuda</b>.</p><div class="btns"><button onclick="window.__close()">Jugar directamente</button><button class="btn-p" onclick="window.__tut()">▶ Empezar tutorial</button></div>`); }
// ciclo día/noche
let cycle = false; $('bCycle').onclick = () => { cycle = !cycle; $('bCycle').classList.toggle('on', cycle); };
function cycleTick(now) { if (!cycle) return; const t = (now / 1000 / 100) % 1, n = t > .62 && t < .95; if (n !== night) { night = n; applyTime(); } }
// pantalla de carga: consejos
const TIPS = [tr('Consejo: sin bomberos cerca, los incendios destruyen edificios.'), tr('Consejo: la industria contamina; sepárala de las viviendas con parques.'), tr('Consejo: los impuestos entre 8% y 12% son una zona cómoda.'), tr('Dato: cada celda mide 16 m; la ciudad ocupa ~11 km.'), tr('Consejo: la capa «Servicios» muestra dónde faltan bomberos y policía.'), tr('Dato: los edificios son las huellas reales de OpenStreetMap.')];
let _tp = 0; $('tip').textContent = TIPS[0]; const tipI = setInterval(() => { $('tip').textContent = TIPS[++_tp % TIPS.length]; }, 3500);
$('place').addEventListener('change', () => { flags.goto = true; });
renderGoals();

resize(); applyTime();
const qs = new URLSearchParams(location.search), qs0 = qs;
// ================= portada =================
if (COVER) {
  $('boot').style.display = 'none'; clearInterval(tipI);
  const st = document.createElement('style'); st.textContent = `
#cover{position:fixed;inset:0;z-index:95;overflow:auto;background:linear-gradient(#0a1026 0%,#16294f 48%,#e58a5b 100%);display:flex;flex-direction:column;align-items:center;color:#fff;font-family:system-ui,'Segoe UI',sans-serif}
#cover .sky{position:absolute;inset:0;overflow:hidden;pointer-events:none}
#cover .star{position:absolute;width:2px;height:2px;background:#fff;border-radius:50%;animation:tw 3s infinite alternate}
@keyframes tw{from{opacity:.15}to{opacity:.9}}
#cover .sky .sun{position:absolute;left:50%;bottom:150px;width:340px;height:340px;margin-left:-170px;border-radius:50%;background:radial-gradient(#ffd89a,#ff9b5a 55%,transparent 70%);opacity:.55;filter:blur(6px)}
#cover .skyline{position:absolute;left:0;right:0;bottom:0;height:62%;display:flex;align-items:flex-end;gap:6px;padding:0 1%}
#cover .b{flex:1;transform-origin:bottom;transform:scaleY(0);animation:rise 1.4s cubic-bezier(.2,.8,.2,1) forwards;border-radius:2px 2px 0 0;background-image:linear-gradient(90deg,transparent 0 22%,rgba(255,225,150,.55) 22% 34%,transparent 34% 66%,rgba(255,225,150,.5) 66% 78%,transparent 78%),linear-gradient(#0c1424 0 0);background-size:100% 9px,100% 100%;position:relative}
#cover .b.f{filter:brightness(1.5)}
@media(max-width:820px){#cover .skyline,#cover .sky .sun{display:none}#cover .panel{background:rgba(10,15,30,.9)!important}}
@keyframes rise{to{transform:scaleY(1)}}
#cover .hero{position:relative;z-index:2;text-align:center;margin-top:3vh;padding:0 16px}
#cover h1{font-size:clamp(44px,8vw,92px);margin:0;letter-spacing:-2px;font-weight:900;text-shadow:0 6px 40px #0008}
#cover h1 b{background:linear-gradient(90deg,#4da3ff,#7be0c3);-webkit-background-clip:text;background-clip:text;color:transparent}
#cover .tag{font-size:clamp(14px,2vw,20px);opacity:.92;margin:4px 0 14px;text-shadow:0 2px 12px #000a}
#cover .panel{position:relative;z-index:2;width:min(980px,94vw);background:rgba(10,16,32,.62);backdrop-filter:blur(8px);border:1px solid #ffffff22;border-radius:18px;padding:12px 16px;box-shadow:0 20px 70px #0009;margin:auto 0 12px}
#cover h4{margin:0 0 8px;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#9fb4d8}
#cover .srch{display:flex;gap:6px;margin-bottom:8px}#cover .srch input{flex:1;min-width:0;padding:10px 12px;border-radius:10px;border:1px solid #ffffff33;background:#ffffff14;color:#fff;font-size:15px}#cover .srch button{padding:0 14px;border-radius:10px;border:1px solid #ffffff33;background:#2b6fd6;color:#fff;font-size:14px}#cover #cvName{width:100%;box-sizing:border-box;margin:0 0 8px;padding:9px 12px;border-radius:10px;border:1px solid #ffffff33;background:#ffffff14;color:#fff;font-size:14px}#cover #cvLoc{background:#ffffff1a;font-size:18px}
#cover #cvRes button{display:block;width:100%;text-align:left;margin:0 0 4px;padding:8px 10px;border-radius:8px;border:1px solid #ffffff1c;background:#ffffff0f;color:#fff;font-size:12px}#cover #cvSel{margin:0 0 8px;font-size:13px;color:#bfe3ff}#cover #cvSel b{color:#fff}#cover #cvSel button{margin-left:8px;background:none;border:1px solid #fff4;color:#fff;border-radius:6px;padding:1px 8px}
#cover .quick{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:0 0 8px}#cover .quick .cc{padding:9px 2px;text-align:center}#cover .quick .cc b{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}#cover .cvin{margin:0 0 8px}
#cover .back{background:none;border:0;color:#9fc4ff;font-size:14px;padding:2px 0 8px;cursor:pointer}#cover .tgt{margin:0 0 8px;font-size:15px;color:#bfe3ff}#cover .tgt b{color:#fff}#cover .tgt small{display:block;font-size:12px;opacity:.8}#cover .cvin{width:100%;box-sizing:border-box;margin:8px 0 2px;padding:10px 12px;border-radius:10px;border:1px solid #ffffff33;background:#ffffff14;color:#fff;font-size:15px}#cover .mode{display:block;width:100%;margin:0 0 8px}#cover .modes .mode.d span,#cover .mode.d span{display:block!important;font-size:12px;margin-top:2px}
#cover .cities{display:grid;grid-template-columns:repeat(auto-fill,minmax(138px,1fr));gap:7px;padding:2px 2px 10px}
#cover .cc{background:#ffffff0f;border:1px solid #ffffff1c;border-radius:10px;padding:8px 10px;text-align:left;color:#fff;cursor:pointer;transition:.15s}
#cover .cc:hover{background:#ffffff22;transform:translateY(-2px)}#cover .cc.on{background:#2b6fd6;border-color:#8fc2ff;box-shadow:0 0 0 2px #4da3ff66}
#cover .cc b{display:block;font-size:14px}#cover .cc small{color:#b5c4e0;font-size:11px}
#cover .modes{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-top:6px}
#cover .mode{border:1px solid #ffffff26;border-radius:12px;padding:9px 12px;background:#ffffff0c;color:#fff;text-align:left;cursor:pointer;font-size:13px}
#cover .mode b{display:block;font-size:16px;margin-bottom:3px}#cover .mode span{color:#b5c4e0}
#cover .mode.p{background:linear-gradient(135deg,#2f7bff,#18b394);border-color:#fff6}#cover .mode.p span{color:#e8fff8}
#cover .mode{position:relative;padding-right:34px}#cover .mode::after{content:'›';position:absolute;right:12px;top:50%;margin-top:-17px;font-size:34px;line-height:1;color:#fffc}#cover .mode:active{transform:scale(.98)}
@media(max-width:820px){#cover .cities{grid-template-columns:repeat(2,1fr);gap:6px;padding-bottom:6px}#cover .cc{padding:10px 8px;text-align:left;min-width:0;border-radius:10px}#cover .cc b{font-size:15px}#cover .cc small{display:block;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#cover .panel{margin-top:auto;padding:8px 10px;border-radius:14px}#cover h4{margin-bottom:5px;font-size:10px}#cover .mode span{display:none}#cover .mode{padding:9px 34px 9px 12px}#cover .mode b{margin:0;font-size:15px}#cover .modes{gap:6px}#cover .hero .tag{font-size:13px}#cover .foot{font-size:9px;margin:4px 0 6px}#cover h1{font-size:40px}}
#cover .mode:hover{transform:translateY(-2px);filter:brightness(1.12)}#cover .mode:disabled{opacity:.4;cursor:default;transform:none}
body.cvon #top,body.cvon #tools,body.cvon #rcol,body.cvon #mini,body.cvon #tut,body.cvon #hl{display:none!important}
#cover .foot{position:relative;z-index:2;color:#ffffffaa;font-size:11px;margin:0 0 14px;text-align:center}`;
  document.head.appendChild(st); document.body.classList.add('cvon'); setTimeout(() => resize(), 50);
  const cv0 = document.createElement('div'); cv0.id = 'cover'; let sel = CITY;
  const sky = Array.from({ length: 60 }, () => `<i class="star" style="left:${Math.random() * 100}%;top:${Math.random() * 45}%;animation-delay:${Math.random() * 3}s"></i>`).join('');
  const sk = Array.from({ length: 26 }, (_, q) => { const h = 24 + Math.random() * 76 * (1 - Math.abs(q - 13) / 22); return `<i class="b${Math.random() < .3 ? ' f' : ''}" style="height:${h}%;animation-delay:${(Math.abs(q - 13) * .07 + Math.random() * .3).toFixed(2)}s;opacity:${.55 + Math.random() * .45}"></i>`; }).join('');
  let saved = null; try { const raw = localStorage.getItem('simanycity'); if (raw) saved = JSON.parse(raw); } catch (e) { }
  cv0.innerHTML = `<div class="sky">${sky}<div class="sun"></div><div class="skyline">${sk}</div></div>
  <div class="hero"><h1>Sim<b>Any</b>City</h1><div class="tag">${tr('Construye y gestiona cualquier ciudad real del mundo, con sus calles, sus barrios y sus monumentos')}</div></div>
  <div class="panel" id="cvP"></div>
  <div class="foot">${tr('Datos © colaboradores de OpenStreetMap (ODbL) · Mapas reales, simulación propia · Pulsa ? dentro del juego para la guía')}</div>`;
  document.body.appendChild(cv0);
  const P = $('cvP'), clean = x => String(x).replace(/[<>&"'`]/g, '').trim();
  const ORDER = ['paris', 'nuevayork', 'londres', 'tokio', 'sanfrancisco', 'barcelona', 'madrid', 'berlin', 'lisboa', 'amsterdam', 'estambul', 'sidney', 'losangeles', 'chicago', 'mexico', 'buenosaires', 'moscu'];
  const hav = (la, lo, a2, b2) => Math.hypot((lo - b2) * 111320 * Math.cos(la * Math.PI / 180), (la - a2) * 111320);
  const mk = (cls, html, fn) => { const b = document.createElement('button'); b.className = cls; b.innerHTML = html; b.onclick = fn; return b; };
  const row = (ic, t, d, fn, p, dd) => mk('mode' + (p ? ' p' : '') + (dd ? ' d' : ''), `<b>${ic} ${t}</b><span>${d}</span>`, fn);
  const backB = to => mk('back', '‹ ' + tr('Volver'), () => view(to));
  const nameBox = () => { const i = document.createElement('input'); i.id = 'cvName'; i.maxLength = 40; i.placeholder = tr('✏️ Nombre de tu ciudad (opcional)'); i.className = 'cvin'; return i; };
  const goTarget = (t, m) => {
    const cn = clean(($('cvName') || { value: '' }).value), cq = cn ? '&cname=' + encodeURIComponent(cn) : '';
    if (t.live) location.search = `?city=live&live=${t.lat.toFixed(5)},${t.lon.toFixed(5)}&name=${encodeURIComponent(clean(t.name.split(',')[0]))}&play=1&notut=1&mode=${m}` + cq;
    else if (t.lat != null) location.search = `?city=${t.city}&play=1&notut=1&c=${t.lat.toFixed(5)},${t.lon.toFixed(5)}&goto=${t.lat.toFixed(5)},${t.lon.toFixed(5)}&mode=${m}` + cq;
    else { localStorage.setItem('sac_city', t.city); location.search = `?city=${t.city}&play=1&mode=${m}` + cq; }
  };
  const setCustom = r => {
    let best = null, bd = 1e12;
    for (const id in REG) { if (id === 'live' || id === 'blank') continue; const c = REG[id]; for (const [la, lo] of [c.center, ...Object.values(c.places), ...(c.landmarks || []).map(l => [l[0], l[1]])]) { const d = hav(r.lat, r.lon, la, lo); if (d < bd) { bd = d; best = id; } } }
    view('mode', bd <= 3000 ? { city: best, lat: r.lat, lon: r.lon, name: r.name } : { live: 1, lat: r.lat, lon: r.lon, name: r.name }, 'place');
  };
  const quick = () => { const g = document.createElement('div'); g.className = 'quick'; for (const id of ['paris', 'nuevayork', 'londres', 'tokio'].filter(x => REG[x])) g.append(mk('cc', `<b>${REG[id].name}</b>`, () => { sel = id; view('mode', { city: id, name: REG[id].name }, 'home'); })); return g; };
  function view(v, t, from) {
    P.innerHTML = '';
    if (v === 'home') {
      P.append(
        row('📍', tr('Jugar en mi barrio'), tr('Busca una dirección o usa tu ubicación.'), () => view('place'), true),
        row('🏙', tr('Elegir una ciudad famosa'), tr('17 ciudades con sus monumentos.'), () => view('cities')),
        row('🌱', tr('Crear mi ciudad'), tr('Terreno en blanco con río y bosques.'), () => view('create')));
      if (saved) P.append(row('📂', tr('Continuar partida'), tr('Sigue donde lo dejaste') + (saved.city && REG[saved.city] ? ' · ' + REG[saved.city].name : ''), () => { localStorage.setItem('sac_city', saved.city || sel); location.search = '?city=' + (saved.city || sel) + (saved.city === 'live' ? '&live=' + saved.cen.join(',') + '&name=' + encodeURIComponent(saved.place || '') : saved.city === 'blank' ? '&name=' + encodeURIComponent(saved.place || '') : (saved.place && REG[saved.city] && saved.place !== REG[saved.city].name ? '&cname=' + encodeURIComponent(saved.place) : '')) + '&autoload=1&play=1'; }));
    } else if (v === 'cities') {
      const g = document.createElement('div'); g.className = 'cities'; const all = [...ORDER.filter(x => REG[x]), ...Object.keys(REG).filter(x => !ORDER.includes(x) && x !== 'live' && x !== 'blank')];
      const pick = id => { sel = id; view('mode', { city: id, name: REG[id].name }, 'cities'); };
      for (const id of all.slice(0, 6)) { const l = (REG[id].landmarks || []).find(x => x[5]); g.append(mk('cc' + (id === sel ? ' on' : ''), `<b>${REG[id].name}</b><small>★ ${l ? l[5] : ''}</small>`, () => pick(id))); }
      const sl = document.createElement('select'); sl.className = 'cvin'; sl.innerHTML = '<option value="">' + tr('Más ciudades…') + '</option>' + all.slice(6).map(id => `<option value="${id}">${REG[id].name}</option>`).join(''); sl.onchange = () => { if (sl.value) pick(sl.value); };
      P.append(backB('home'), g, sl);
    } else if (v === 'place') {
      const sr = document.createElement('div'); sr.className = 'srch'; const q = document.createElement('input'); q.id = 'cvQ'; q.type = 'search'; q.enterkeyhint = 'search'; q.placeholder = tr('🔎 Busca tu barrio, ciudad o dirección…');
      const res = document.createElement('div'); res.id = 'cvRes';
      const go = async () => { const t = q.value.trim(); if (t.length < 2) return; res.innerHTML = '<div class="sub">…</div>'; try { const rs = await geocode(t); res.innerHTML = ''; if (!rs.length) { res.innerHTML = '<div class="sub">' + tr('Sin resultados.') + '</div>'; return; } for (const r of rs) res.append(mk('', clean(r.name), () => setCustom(r))); } catch (e) { res.innerHTML = '<div class="sub">' + tr('No se pudo buscar ahora mismo.') + '</div>'; } };
      q.onkeydown = e => { if (e.key === 'Enter') go(); };
      sr.append(q, mk('', tr('Buscar'), go));
      const loc = row('📍', tr('Usar mi ubicación'), '', () => { if (!navigator.geolocation) return; loc.querySelector('b').textContent = '…'; navigator.geolocation.getCurrentPosition(p => setCustom({ lat: p.coords.latitude, lon: p.coords.longitude, name: tr('Mi ubicación') }), () => { loc.querySelector('b').textContent = tr('No se pudo obtener tu ubicación.'); }, { timeout: 12000 }); }, true);
      P.append(backB('home'), loc, sr, res);
    } else if (v === 'create') {
      const n = nameBox(); n.placeholder = tr('Nombre de tu ciudad'); n.autofocus = true;
      P.append(backB('home'), n, row('🌱', tr('Crear'), tr('Terreno en blanco con río y bosques.'), () => { location.search = '?city=blank&name=' + encodeURIComponent(clean(n.value) || tr('Mi ciudad')) + '&play=1&notut=1&mode=blank'; }, true, true));
    } else if (v === 'mode') {
      const h = document.createElement('div'); h.className = 'tgt'; h.innerHTML = '📍 <b></b>' + (t.live ? '<small></small>' : ''); h.querySelector('b').textContent = clean(t.name.split(',').slice(0, 2).join(',')); if (t.live) h.querySelector('small').textContent = tr('mapa generado en directo (experimental)');
      P.append(backB(from || 'home'), h,
        row('🗺', tr('Distrito estratégico'), tr('Un barrio de 1,9 km desde cero con objetivos propios. Recomendado.'), () => goTarget(t, 'district'), true, true),
        row('🏙', tr('Ciudad completa'), tr('Toda la zona ya construida. Haz que crezca sin arruinarla.'), () => goTarget(t, 'city'), false, true));
    }
  }
  view('home');
  cv0.querySelector('.hero').insertAdjacentHTML('beforeend', tr('<div class="tag" id="cvLoad" style="font-size:12px;opacity:.7;margin:-12px 0 12px">Sobrevolando ') + CI.name + '…</div>');
}

if (qs.has('night')) { night = true; applyTime(); }
const pn = qs.get('place') && PLACES[qs.get('place')] ? qs.get('place') : (COVER && Object.keys(PLACES).find(n => n[0] === '★')) || Object.keys(PLACES)[0]; $('place').value = pn;
await loadCity(); if (location.search.includes('autoload')) setTimeout(() => $('bLoad').click(), 300); { const gt = (qs.get('goto') || '').split(',').map(Number); if (gt.length === 2 && gt.every(isFinite)) goTo(gt[0], gt[1]); else goTo(PLACES[pn][0], PLACES[pn][1]); } buildTraffic(); ensureChunks(400); $('bootfill').style.width = '100%'; clearInterval(tipI); $('boot').style.display = 'none'; S.park0 = cnt(PARK); renderGoals(); msg(tr`${CI.name}: ${S.pop.toLocaleString(LOC)} habitantes`); welcome();
if (qs.has('dist')) dist = +qs.get('dist'); if (qs.has('elev')) elev = +qs.get('elev'); if (qs.has('ang')) ang = +qs.get('ang');
if (qs.has('layer')) { layer = qs.get('layer'); buildOverlay(); }
if (qs.has('noshadow')) $('bSh').click();
if (COVER) { renderer.setClearColor(0x9fb0c9, 1); night = false; applyTime(); S.speed = 0; dist = 62; elev = .42; const c = $('cover'); c.style.background = 'linear-gradient(rgba(5,9,22,.55),rgba(5,9,22,0) 28%,rgba(5,9,22,0) 45%,rgba(5,9,22,.88) 100%)'; c.querySelectorAll('.sky').forEach(e => e.style.display = 'none'); const l = $('cvLoad'); if (l) l.textContent = '★ ' + pn.replace('★ ', '') + ' · ' + CI.name; }
window.__ready = true; requestAnimationFrame(loop); if (qs.get('mode') === 'district') { setTimeout(distModal, 300); } if (qs.get('mode') === 'blank' && !location.search.includes('autoload')) setTimeout(startBlank, 300);

$('bMenu').onclick = () => document.body.classList.toggle('menu'); $('bPanel').onclick = () => document.body.classList.toggle('panel');

$('bQ').textContent = tr('Gráficos: ') + (LITE ? tr('Ligero') : tr('Alto')); $('bQ').onclick = () => { localStorage.setItem('sac_q', LITE ? 'hq' : 'lite'); location.reload(); }; if (LITE) $('bSh').classList.remove('on');

// ================= navegador de lugares =================
function navModal() {
  const kx = 111320 * Math.cos(META.lat0 * Math.PI / 180), W = N * CELL, cx = S.gx0 + W / 2, cz = S.gz0 + W / 2;
  const items = Object.entries(PLACES).map(([n, p]) => { const x = (p[1] - META.lon0) * kx - cx, z = -(p[0] - META.lat0) * 111320 - cz; return { n, p, x, z, inside: Math.abs(x) < W / 2 - 700 && Math.abs(z) < W / 2 - 700, star: n[0] === '★' }; });
  const ext = Math.max(W / 2, ...items.filter(i => i.inside).map(i => Math.max(Math.abs(i.x), Math.abs(i.z)))) + 500, pc = v => ((Math.max(-ext * .97, Math.min(ext * .97, v)) / ext) * .5 + .5) * 100, win = (W / 2 / ext) * 50;
  modal(tr`<h2>🧭 ${CI.name}: toca un lugar</h2><div class="sub">Vuela hasta él.${NG < 704 ? tr(' Los puntos con borde discontinuo están fuera de la zona cargada y recargan el mapa allí.') : ''}</div><div id="navmap" style="position:relative;width:min(100%,70vh,640px);aspect-ratio:1;margin:10px auto;background:#0b111c;border:1px solid var(--line);border-radius:10px;overflow:hidden"><canvas id="navc" style="position:absolute;left:${50 - win}%;top:${50 - win}%;width:${win * 2}%;height:${win * 2}%;image-rendering:pixelated;opacity:.95"></canvas>${items.map((i, q) => `<button class="navd${i.star ? ' st' : ''}${i.inside ? '' : ' out'}" data-q="${q}" style="left:${pc(i.x)}%;top:${pc(i.z)}%"><i></i><span>${i.n.replace('★ ', '')}</span></button>`).join('')}<div id="navyou" style="position:absolute;width:18px;height:18px;margin:-9px;border:3px solid #fff;border-radius:50%;box-shadow:0 0 0 3px #e0322b,0 0 10px 4px #000a;z-index:6;left:${pc(target.x * CELL)}%;top:${pc(target.z * CELL)}%;pointer-events:none"></div></div><div class="btns"><button id="nvClose" class="btn-p">Cerrar</button></div>`);
  const c = $('navc'); c.width = c.height = N; c.getContext('2d').drawImage($('mini'), 0, 0);
  $('nvClose').onclick = closeModal;
  document.querySelectorAll('#modalBox .navd').forEach(b => b.onclick = () => { const it = items[+b.dataset.q], p = it.p; closeModal(); if (it.inside) { $('place').value = it.n; goTo(p[0], p[1], it.n, true); } else { localStorage.setItem('sac_city', CITY); location.search = '?city=' + CITY + '&play=1&notut=1&c=' + p[0].toFixed(5) + ',' + p[1].toFixed(5) + '&place=' + encodeURIComponent(it.n) + (LITE ? '&lite=1' : '') + (NG !== (LITE ? 384 : 704) ? '&n=' + NG : ''); } });
}
$('bNav').onclick = navModal;

// ================= ajustes =================
async function shareCity() {
  const q = new URLSearchParams(), b = location.origin + location.pathname;
  if (CITY === 'live') { q.set('city', 'live'); q.set('live', CEN.map(v => v.toFixed(5)).join(',')); q.set('name', CI.name); }
  else if (CITY === 'blank') { q.set('city', 'blank'); q.set('name', CI.name); q.set('mode', 'blank'); }
  else { q.set('city', CITY); q.set('c', CEN.map(v => v.toFixed(5)).join(',')); }
  q.set('play', '1'); q.set('notut', '1'); if (CITY !== 'blank' && S.D) q.set('mode', 'district');
  const url = b + '?' + q.toString(), text = tr`Juego en ${CI.name} con ${S.pop.toLocaleString(LOC)} habitantes en SimAnyCity`;
  try { if (navigator.share) { await navigator.share({ title: 'SimAnyCity', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text + ' ' + url); msg(tr('Enlace copiado'), 2500); } catch (e) { prompt(tr('Copia este enlace'), url); }
}
function setModal() {
  const row = (t, d, id, label, on) => `<div class="setrow"><div><b>${t}</b><small>${d}</small></div><button id="${id}" class="${on ? 'on' : ''}">${label}</button></div>`;
  modal(tr`<h2>⚙ Ajustes</h2><h3>Gráficos</h3>${row(tr('Calidad'), tr('Ligero ahorra batería y es lo mejor en móvil (recarga la página).'), 'sQ', LITE ? tr('Ligero') : tr('Alto'), false)}${row(tr('Sombras'), tr('Más realismo, más consumo.'), 'sSh', shadows ? tr('Activadas') : tr('Apagadas'), shadows)}<h3>Animaciones</h3>${row(tr('Efectos y animaciones'), tr('Confeti, carteles, números que parpadean, avisos rojos y vuelos de cámara suaves. Apágalas para ir más ligero o si te marean.'), 'sFx', FXON ? tr('Activadas') : tr('Apagadas'), FXON)}<h3>Ambiente</h3>${row(tr('Noche'), tr('Cambia entre día y noche.'), 'sNi', night ? tr('Noche') : tr('Día'), night)}${row(tr('Ciclo automático'), tr('El día y la noche se alternan solos.'), 'sCy', cycle ? tr('Activado') : tr('Apagado'), cycle)}<h3>Partida</h3>${row(tr('Guardar'), tr('En este navegador (se mantiene al cerrar).'), 'sSv', tr('💾 Guardar'), false)}${row(tr('Cargar'), tr('Recupera la última partida guardada.'), 'sLd', tr('📂 Cargar'), false)}${row('Portada', tr('Vuelve a elegir ciudad y modo.'), 'sHm', tr('🏠 Portada'), false)}${row(tr('Guía'), tr('Controles, cómo se juega y tutorial.'), 'sHp', tr('? Abrir'), false)}<div class="btns"><button id="sX" class="btn-p">Cerrar</button></div>`);
  document.querySelector('#modalBox .btns').insertAdjacentHTML('beforebegin', `<h3>${LANG === 'es' ? 'Idioma' : 'Language'}</h3><div class="setrow"><div><b>Español / English</b><small>${LANG === 'es' ? 'Por defecto usa el idioma del navegador.' : 'Uses your browser language by default.'}</small></div><button id="sLg" class="on">${LANG === 'es' ? 'Español' : 'English'}</button></div>`); $('sLg').onclick = () => setLang(LANG === 'es' ? 'en' : 'es');
  document.querySelector('#modalBox .btns').insertAdjacentHTML('beforebegin', `<h3>${tr('Compartir')}</h3>` + row(tr('Compartir ciudad'), tr('Envía un enlace al mismo lugar (no incluye tus edificios).'), 'sSn', tr('🔗 Compartir'), true)); $('sSn').onclick = shareCity;
  const go = (id, f, keep) => $(id).onclick = () => { f(); if (keep) setModal(); else closeModal(); };
  go('sQ', () => $('bQ').click()); go('sFx', () => { FXON = !FXON; localStorage.setItem('sac_fx', FXON ? 'on' : 'off'); document.body.classList.toggle('noanim', !FXON); }, 1); go('sSh', () => $('bSh').click(), 1); go('sNi', () => $('bNight').click(), 1); go('sCy', () => $('bCycle').click(), 1);
  go('sSv', () => $('bSave').click(), 1); go('sLd', () => $('bLoad').click()); go('sHm', () => $('bHome').click()); $('sHp').onclick = () => { closeModal(); openHelp(); }; $('sX').onclick = closeModal;
}
$('bSet').onclick = setModal; { const lg = document.querySelector('#top .logo') || document.querySelector('.logo'); if (lg && !COVER) { lg.style.cursor = 'pointer'; lg.title = tr('Volver a la portada'); lg.onclick = () => { if (confirm(tr('¿Volver a la portada? Se pierde el progreso no guardado.'))) location.href = location.pathname; }; } } $('bShare').onclick = shareCity;

// ================= feedback visual =================
let FXON = localStorage.getItem('sac_fx') ? localStorage.getItem('sac_fx') !== 'off' : !matchMedia('(prefers-reduced-motion: reduce)').matches; document.body.classList.toggle('noanim', !FXON);
const FXH = { m: null, p: null, h: null, g: null, last: null, ms: new Set() };
const fxEl = () => $('fx');
function floatText(el, txt, color) { if (!FXON) return; const r = el.getBoundingClientRect(), v = $('view').getBoundingClientRect(), d = document.createElement('div'); d.className = 'fl'; d.textContent = txt; d.style.color = color; d.style.left = Math.max(6, r.left - v.left) + 'px'; d.style.top = Math.max(6, r.bottom - v.top + 4) + 'px'; fxEl().appendChild(d); setTimeout(() => d.remove(), 1900); }
function banner(t, sub) { if (!FXON) return; fxEl().querySelectorAll('.banner').forEach(e => e.remove()); const d = document.createElement('div'); d.className = 'banner'; d.innerHTML = t + (sub ? `<small>${sub}</small>` : ''); fxEl().appendChild(d); setTimeout(() => d.remove(), 3300); }
function flashScreen(c) { if (!FXON) return; const d = document.createElement('div'); d.className = 'vig'; d.style.setProperty('--c', c); fxEl().appendChild(d); setTimeout(() => d.remove(), 1000); }
function celebrate(t) { if (!FXON) { msg(tr('🎉 Objetivo cumplido: ') + t, 3000); return; } banner(tr('🎉 ¡Objetivo cumplido!'), t); const n = LITE ? 22 : 46, cs = ['#ffd23f', '#4da3ff', '#4cc38a', '#ef6a6a', '#fff']; for (let q = 0; q < n; q++) { const d = document.createElement('i'); d.className = 'cf'; d.style.left = Math.random() * 100 + '%'; d.style.background = cs[q % 5]; d.style.animationDelay = Math.random() * .6 + 's'; d.style.animationDuration = 1.8 + Math.random() * 1.2 + 's'; fxEl().appendChild(d); setTimeout(() => d.remove(), 3500); } }
function gradeOf() { const emp = Math.min(1, S.jobs / Math.max(1, S.pop * .5)), bud = S.last ? (S.last.inc >= S.last.exp ? 1 : .35) : .7, sc = S.happy * .5 + emp * 25 + bud * 25 + (S.money < 0 ? -15 : 0); return sc >= 85 ? 'A' : sc >= 72 ? 'B' : sc >= 58 ? 'C' : sc >= 44 ? 'D' : 'F'; }
const GCOL = { A: '#4cc38a', B: '#9be15d', C: '#f2b84b', D: '#f08a4b', F: '#ef6a6a' };
function bump(id, v, prev) { if (!FXON || prev == null || v === prev) return; const b = $(id); b.classList.remove('up', 'dn'); void b.offsetWidth; b.classList.add(v > prev ? 'up' : 'dn'); }
function fxTick() {
  if (!S.type || !S.day && !S.pop) return;
  const g = gradeOf(), gb = $('grade'); gb.textContent = g; gb.style.color = GCOL[g]; if (FXH.g && FXH.g !== g) { gb.classList.remove('up', 'dn'); void gb.offsetWidth; gb.classList.add(g < FXH.g ? 'up' : 'dn'); } FXH.g = g;
  bump('pop', S.pop, FXH.p); bump('happy', S.happy, FXH.h); FXH.p = S.pop; FXH.h = S.happy;
  const face = S.happy >= 80 ? '😄' : S.happy >= 65 ? '🙂' : S.happy >= 50 ? '😐' : S.happy >= 35 ? '😟' : '😡'; $('happy').textContent = face + ' ' + S.happy + '%';
  $('money').parentElement.classList.toggle('warn', FXON && S.money < 0); $('happy').parentElement.classList.toggle('warn', FXON && S.happy < 40);
  for (const [id, v] of [['dR', S.dem.R], ['dC', S.dem.C], ['dI', S.dem.I]]) $(id).parentElement.classList.toggle('hot', FXON && v > .6);
  if (S.last && S.last !== FXH.last) { if (FXH.last) { const net = S.last.inc - S.last.exp; floatText($('money'), (net >= 0 ? '+$' : '−$') + Math.abs(net).toLocaleString(LOC) + tr(' este mes'), net >= 0 ? '#4cc38a' : '#ef6a6a'); } FXH.last = S.last; }
  const base = S.D ? 1000 : Math.max(1000, S.pop0 || 1000), ths = S.D ? [1000, 2500, 5000, 10000, 20000, 40000] : [1.1, 1.25, 1.5, 2, 3].map(x => Math.round(base * x));
  for (const t of ths) if (S.pop >= t && !FXH.ms.has(S.dtype + '|' + t) && S.day > 5) { FXH.ms.add(S.dtype + '|' + t); if (FXH.m != null) banner('🏙 ' + t.toLocaleString(LOC) + tr(' habitantes'), tr('Tu ciudad sigue creciendo')); }
  FXH.m = 1;
}
document.getElementById('rClose').onclick = () => document.body.classList.remove('panel');
cv.addEventListener('pointerdown', () => document.body.classList.remove('panel', 'menu'));
