// Chorraha — Toshkent shahri 1:1 (OpenStreetMap). Tayllarni oqim bilan yuklab, 3D qilib chizadi.
import * as THREE from '../../avtodrom3d/three.module.min.js';
import { TILE, loadTile } from './tiles.js';

const BASE = new URL('../tiles', import.meta.url).href;
const isMobile = matchMedia('(pointer:coarse)').matches || innerWidth < 900;
const RADIUS = isMobile ? 1300 : 2100;          // tayllar shu masofagacha yuklanadi (m)
const DROP = RADIUS + TILE * 1.5;
const PLACES = [
  { uz: 'Amir Temur xiyoboni', ru: 'Сквер Амира Темура', x: 0, z: 0 },
  { uz: 'Mustaqillik maydoni', ru: 'Площадь Независимости', lat: 41.3158, lon: 69.2715 },
  { uz: 'Chorsu', ru: 'Чорсу', lat: 41.3265, lon: 69.2349 },
  { uz: 'Teleminora', ru: 'Телебашня', lat: 41.3456, lon: 69.2847 },
  { uz: 'Toshkent City', ru: 'Tashkent City', lat: 41.3164, lon: 69.2489 },
  { uz: 'Yunusobod', ru: 'Юнусабад', lat: 41.3669, lon: 69.2886 },
];

// ---------- sahna ----------
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.5 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const SKY = new THREE.Color('#bcd3e8');
scene.background = SKY;
scene.fog = new THREE.Fog(SKY, RADIUS * 0.45, RADIUS * 0.98);
const camera = new THREE.PerspectiveCamera(55, 1, 1, RADIUS * 1.2);
scene.add(new THREE.HemisphereLight('#eaf3ff', '#5b5a4f', 1.6));
const sun = new THREE.DirectionalLight('#fff3df', 2.2);
sun.position.set(-0.5, 1, 0.35).multiplyScalar(1000);
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshLambertMaterial({ color: '#c9c2b0' }));
ground.rotation.x = -Math.PI / 2; ground.scale.set(RADIUS * 3, RADIUS * 3, 1); ground.position.y = -0.05;
scene.add(ground);

const matBuild = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const matFlat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
const matRoad = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const matMark = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
const matPole = new THREE.MeshLambertMaterial({ color: '#3a3f47' });
const matTree = new THREE.MeshLambertMaterial({ color: '#4f7f3a' });
const matTrunk = new THREE.MeshLambertMaterial({ color: '#6b4f35' });
const matLight = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });

// ---------- geometriya yig'uvchi ----------
class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  get count() { return this.p.length / 3; }
  vert(x, y, z, nx, ny, nz, col) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(col.r, col.g, col.b); return this.count - 1; }
  build() {
    if (!this.i.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    return g;
  }
}
const C = (h) => new THREE.Color(h);
const BCOL = [C('#e7dccb'), C('#efe1c8'), C('#e2d6c4'), C('#d9d2c8'), C('#c9d3dc'), C('#cfc7bb'), C('#ead3b8'), C('#eef0f2'), C('#f2ead8'), C('#b9b3a8'), C('#cfcfcf'), C('#e9dcc4'), C('#e8d2b0'), C('#efe8dc'), C('#d8dde2')];
const ACOL = [null, C('#a8c98a'), C('#7fa866'), C('#8fbbe0'), C('#9cc48a'), C('#b8b8b4'), C('#b2bf9c'), C('#cfd6a4'), C('#e3d6b0'), C('#c7c1b6')];
const ROAD = { // [kenglik (m), rang]
  1: [16, '#55585e'], 2: [14, '#5a5d63'], 3: [12, '#5e6167'], 4: [10, '#62656b'], 5: [8.5, '#666970'], 6: [6.5, '#6b6e74'],
  7: [4.5, '#74777c'], 8: [6, '#6b6e74'], 9: [5, '#7a7c80'], 10: [5, '#bdb7ab'], 11: [2, '#cbc3b3'], 12: [2, '#b98d74'], 13: [3, '#a89b80'], 14: [2, '#c2bcae'],
};
const WHITE = C('#f4f4f2'), YEL = C('#f2c94c');
const lineCol = [null, C('#57514a'), C('#6a6a6a'), null, null, null, null, null, null, null, null, C('#7fb2dc'), C('#7fb2dc'), C('#8fbfe4'), C('#9bc6e6'), C('#9bc6e6')];

function shade(col, k) { return new THREE.Color(col.r * k, col.g * k, col.b * k); }

function addPolygon(geo, ring, holes, y, col) {
  const contour = []; for (let i = 0; i < ring.length; i += 2) contour.push(new THREE.Vector2(ring[i], ring[i + 1]));
  const hs = holes.map((h) => { const a = []; for (let i = 0; i < h.length; i += 2) a.push(new THREE.Vector2(h[i], h[i + 1])); return a; });
  if (contour.length < 3) return;
  let tris;
  try { tris = THREE.ShapeUtils.triangulateShape(contour, hs); } catch { return; }
  const all = contour.concat(...hs);
  const base = geo.count;
  for (const v of all) geo.vert(v.x, y, v.y, 0, 1, 0, col);
  for (const t of tris) geo.i.push(base + t[0], base + t[2], base + t[1]);
}

function addWalls(geo, ring, y0, y1, col) {
  const n = ring.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ax = ring[i * 2], az = ring[i * 2 + 1], bx = ring[j * 2], bz = ring[j * 2 + 1];
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1;
    const nx = dz / L, nz = -dx / L;
    const k = 0.78 + 0.22 * Math.abs(nx * 0.6 + nz * 0.8); // yorug'lik yo'nalishiga qarab soya
    const c = shade(col, k);
    const a = geo.vert(ax, y0, az, nx, 0, nz, c), b = geo.vert(bx, y0, bz, nx, 0, nz, c);
    const d = geo.vert(ax, y1, az, nx, 0, nz, c), e = geo.vert(bx, y1, bz, nx, 0, nz, c);
    geo.i.push(a, b, e, a, e, d);
  }
}

function signedArea(r) { let s = 0; for (let i = 0, n = r.length / 2; i < n; i++) { const j = (i + 1) % n; s += r[i * 2] * r[j * 2 + 1] - r[j * 2] * r[i * 2 + 1]; } return s / 2; }
function orient(r, cw) { const a = signedArea(r); if ((a < 0) === cw) return r; const o = new Float32Array(r.length); for (let i = 0, n = r.length / 2; i < n; i++) { o[i * 2] = r[(n - 1 - i) * 2]; o[i * 2 + 1] = r[(n - 1 - i) * 2 + 1]; } return o; }

function ribbon(geo, pts, w, y, col) {
  const n = pts.length / 2; if (n < 2) return;
  const hw = w / 2; let prev = -1;
  for (let i = 0; i < n; i++) {
    const x = pts[i * 2], z = pts[i * 2 + 1];
    const px = pts[Math.max(0, i - 1) * 2], pz = pts[Math.max(0, i - 1) * 2 + 1];
    const qx = pts[Math.min(n - 1, i + 1) * 2], qz = pts[Math.min(n - 1, i + 1) * 2 + 1];
    let dx = qx - px, dz = qz - pz; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    const ox = -dz * hw, oz = dx * hw;
    const a = geo.vert(x + ox, y, z + oz, 0, 1, 0, col), b = geo.vert(x - ox, y, z - oz, 0, 1, 0, col);
    if (prev >= 0) geo.i.push(prev, b, prev + 1, prev, a, b);
    prev = a;
  }
}

function dashed(geo, pts, w, y, col, dash, gap) {
  const n = pts.length / 2; let carry = 0, on = true;
  for (let i = 0; i < n - 1; i++) {
    const ax = pts[i * 2], az = pts[i * 2 + 1], bx = pts[i * 2 + 2], bz = pts[i * 2 + 3];
    const L = Math.hypot(bx - ax, bz - az); if (L < 0.01) continue;
    let t = 0;
    while (t < L) {
      const seg = Math.min((on ? dash : gap) - carry, L - t);
      if (on) { const s0 = t / L, s1 = (t + seg) / L; ribbon(geo, [ax + (bx - ax) * s0, az + (bz - az) * s0, ax + (bx - ax) * s1, az + (bz - az) * s1], w, y, col); }
      t += seg; carry += seg;
      if (carry >= (on ? dash : gap) - 1e-6) { carry = 0; on = !on; }
    }
  }
}

// ---------- bitta taylni qurish ----------
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const coneGeo = new THREE.ConeGeometry(1, 1, 7); coneGeo.translate(0, 0.5, 0);
const trunkGeo = new THREE.CylinderGeometry(0.12, 0.16, 1, 5); trunkGeo.translate(0, 0.5, 0);

function buildTile(t, names) {
  const group = new THREE.Group();
  group.position.set(t.cx, 0, t.cz);
  const flat = new Geo(), roads = new Geo(), marks = new Geo(), bld = new Geo(), lights = new Geo();
  // hududlar
  for (const a of t.areas) { const col = ACOL[a.kind]; if (col) addPolygon(flat, orient(a.ring, false), a.holes, a.kind === 3 ? 0.03 : 0.02, col); }
  // ariq va temir yo'l
  for (const l of t.lines) { const col = lineCol[l.kind]; if (!col) continue; const w = l.kind === 11 ? 14 : l.kind === 12 ? 8 : l.kind > 12 ? 3 : 2.6; ribbon(flat, l.pts, w, 0.04, col); }
  // yo'llar
  const segs = [];
  for (const r of t.roads) {
    if (r.flags & 4) continue; // tunnel — yer ostida
    const spec = ROAD[r.type] || ROAD[8];
    let w = spec[0];
    if (r.lanes) w = Math.max(r.type >= 10 ? 2 : 3, r.lanes * 3.3 + (r.type <= 3 ? 1.5 : 0.6));
    if (r.flags & 1) w = Math.min(w, 7);
    const y = 0.06 + (r.type >= 10 ? 0 : 0.01) + (r.layer > 0 ? r.layer * 0.02 : 0);
    ribbon(roads, r.pts, w, y, C(spec[1]));
    if (r.type <= 6 || r.type === 8) {
      if (r.oneway === 0 && w >= 6) dashed(marks, r.pts, 0.15, y + 0.01, r.type <= 3 && w >= 12 ? WHITE : WHITE, r.type <= 3 ? 4 : 3, r.type <= 3 ? 6 : 6);
      if (w >= 9) { // chekka chiziqlar
        const n = r.pts.length / 2; const L = [], R = [];
        for (let i = 0; i < n; i++) {
          const x = r.pts[i * 2], z = r.pts[i * 2 + 1];
          const px = r.pts[Math.max(0, i - 1) * 2], pz = r.pts[Math.max(0, i - 1) * 2 + 1], qx = r.pts[Math.min(n - 1, i + 1) * 2], qz = r.pts[Math.min(n - 1, i + 1) * 2 + 1];
          let dx = qx - px, dz = qz - pz; const ll = Math.hypot(dx, dz) || 1; dx /= ll; dz /= ll;
          const off = w / 2 - 0.5; L.push(x - dz * off, z + dx * off); R.push(x + dz * off, z - dx * off);
        }
        ribbon(marks, L, 0.15, y + 0.01, WHITE); ribbon(marks, R, 0.15, y + 0.01, WHITE);
      }
    }
    if (r.name !== 0xFFFF && r.type <= 9) segs.push({ name: names[r.name], pts: r.pts, cx: t.cx, cz: t.cz, max: r.maxspeed, lanes: r.lanes, oneway: r.oneway });
  }
  // binolar
  for (const b of t.buildings) {
    const col = BCOL[b.kind] || BCOL[0];
    const ring = orient(b.ring, false);
    const y0 = b.minh || 0, y1 = Math.max(y0 + 0.5, b.h);
    addWalls(bld, ring, y0, y1, col);
    for (const h of b.holes) addWalls(bld, orient(h, true), y0, y1, col);
    addPolygon(bld, ring, b.holes, y1, shade(col, 0.92));
  }
  // nuqtalar: svetofor, daraxt, belgilar
  const trees = t.points.filter((p) => p.kind === 6);
  const signals = t.points.filter((p) => p.kind === 1 || p.kind === 2 || p.kind === 3 || p.kind === 9);
  if (trees.length) {
    const crown = new THREE.InstancedMesh(coneGeo, matTree, trees.length), trunk = new THREE.InstancedMesh(trunkGeo, matTrunk, trees.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    trees.forEach((tr, i) => {
      const h = 6 + ((i * 7919) % 5);
      m.compose(p.set(tr.x, 1.6, tr.z), q, s.set(2.2, h - 1.6, 2.2)); crown.setMatrixAt(i, m);
      m.compose(p.set(tr.x, 0, tr.z), q, s.set(1, 2, 1)); trunk.setMatrixAt(i, m);
    });
    group.add(crown, trunk);
  }
  if (signals.length) {
    const poles = new THREE.InstancedMesh(unitBox, matPole, signals.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    signals.forEach((sg, i) => {
      m.compose(p.set(sg.x, 2.2, sg.z), q, s.set(0.18, 4.4, 0.18)); poles.setMatrixAt(i, m);
      if (sg.kind === 1) { // svetofor kallagi: qizil / sariq / yashil
        const cols = [C('#e5484d'), C('#f5c542'), C('#3ecf6e')];
        cols.forEach((cc, k) => { const y = 4.9 - k * 0.42; box(lights, sg.x, y, sg.z, 0.36, 0.36, 0.36, cc); });
        box(bld, sg.x, 4.48, sg.z, 0.46, 1.4, 0.46, C('#23272e'));
      } else if (sg.kind === 2) { box(lights, sg.x, 4.5, sg.z, 0.9, 0.9, 0.08, C('#d62f2f')); }
      else if (sg.kind === 3) { box(lights, sg.x, 4.5, sg.z, 0.9, 0.8, 0.08, C('#f4f4f2')); }
      else if (sg.kind === 9) { box(lights, sg.x, 4.3, sg.z, 0.5, 0.35, 0.5, C('#20242a')); }
    });
    group.add(poles);
  }
  for (const [geo, mat] of [[flat, matFlat], [roads, matRoad], [marks, matMark], [bld, matBuild], [lights, matLight]]) {
    const g = geo.build(); if (g) group.add(new THREE.Mesh(g, mat));
  }
  group.userData.segs = segs;
  group.userData.stats = { b: t.buildings.length, r: t.roads.length, s: signals.length };
  return group;
}
function box(geo, x, y, z, w, h, d, col) {
  const X = [x - w / 2, x + w / 2], Y = [y - h / 2, y + h / 2], Z = [z - d / 2, z + d / 2];
  const F = [ // [normal, 4 burchak (ix,iy,iz)] — soat strelkasiga teskari, tashqaridan qaraganda
    [[1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]], [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]],
    [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]], [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
    [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]], [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]],
  ];
  for (const [n, q] of F) {
    const v = q.map(([i, j, k]) => geo.vert(X[i], Y[j], Z[k], n[0], n[1], n[2], col));
    geo.i.push(v[0], v[1], v[2], v[0], v[2], v[3]);
  }
}

// ---------- oqim bilan yuklash ----------
const tiles = new Map(); // key -> {state, group}
let index = null, names = [];
let queue = [];
const hud = { t: document.getElementById('st'), place: document.getElementById('place'), road: document.getElementById('road') };

function wantTiles(cx, cz) {
  const r = Math.ceil(RADIUS / TILE);
  const ix0 = Math.floor(cx / TILE), iz0 = Math.floor(cz / TILE);
  const list = [];
  for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const ix = ix0 + dx, iz = iz0 + dz, key = ix + ',' + iz;
    if (!index.tiles[key]) continue;
    const d = Math.hypot((ix + 0.5) * TILE - cx, (iz + 0.5) * TILE - cz);
    if (d <= RADIUS + TILE * 0.7) list.push({ key, ix, iz, d });
  }
  return list.sort((a, b) => a.d - b.d);
}
let loading = 0;
async function pump(cx, cz) {
  if (!index) return;
  for (const w of wantTiles(cx, cz)) if (!tiles.has(w.key)) { tiles.set(w.key, { state: 'queued' }); queue.push(w); }
  queue.sort((a, b) => Math.hypot((a.ix + 0.5) * TILE - cx, (a.iz + 0.5) * TILE - cz) - Math.hypot((b.ix + 0.5) * TILE - cx, (b.iz + 0.5) * TILE - cz));
  while (loading < 4 && queue.length) {
    const w = queue.shift(); loading++;
    loadTile(BASE, w.ix, w.iz).then((t) => {
      const rec = tiles.get(w.key); if (!rec) return;
      if (!t) { rec.state = 'empty'; return; }
      rec.data = t; rec.state = 'ready';
    }).catch(() => { tiles.delete(w.key); }).finally(() => { loading--; });
  }
  for (const [key, rec] of tiles) {
    const [ix, iz] = key.split(',').map(Number);
    if (Math.hypot((ix + 0.5) * TILE - cx, (iz + 0.5) * TILE - cz) > DROP) {
      if (rec.group) { scene.remove(rec.group); rec.group.traverse((o) => { if (o.isMesh && o.geometry !== unitBox && o.geometry !== coneGeo && o.geometry !== trunkGeo) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); }
      tiles.delete(key); queue = queue.filter((q) => q.key !== key);
    }
  }
}
function buildReady(budgetMs) {
  const t0 = performance.now();
  const ready = [...tiles.values()].filter((r) => r.state === 'ready');
  ready.sort((a, b) => Math.hypot(a.data.cx - cam.target.x, a.data.cz - cam.target.z) - Math.hypot(b.data.cx - cam.target.x, b.data.cz - cam.target.z));
  for (const rec of ready) {
    rec.group = buildTile(rec.data, names); rec.data = null; rec.state = 'shown'; scene.add(rec.group);
    if (performance.now() - t0 > budgetMs) break;
  }
}

// ---------- kamera (dron) ----------
const cam = { target: new THREE.Vector3(0, 0, 0), dist: 420, yaw: -0.6, pitch: 0.62 };
const keys = new Set();
addEventListener('keydown', (e) => keys.add(e.code));
addEventListener('keyup', (e) => keys.delete(e.code));
let drag = null; const pointers = new Map();
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); drag = { x: e.clientX, y: e.clientY, btn: e.button, pinch: null }; });
canvas.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  const prev = pointers.get(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (drag.pinch) cam.dist = THREE.MathUtils.clamp(cam.dist * drag.pinch / d, 25, 2200);
    drag.pinch = d; return;
  }
  const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
  if (drag.btn === 2 || e.shiftKey) { cam.yaw -= dx * 0.005; cam.pitch = THREE.MathUtils.clamp(cam.pitch + dy * 0.004, 0.12, 1.45); }
  else { const k = cam.dist * 0.0022; const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw); cam.target.x -= (dx * c + dy * s) * k; cam.target.z -= (-dx * s + dy * c) * k; }
});
const endPtr = (e) => { pointers.delete(e.pointerId); if (!pointers.size) drag = null; else if (drag) drag.pinch = null; };
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.dist = THREE.MathUtils.clamp(cam.dist * (1 + Math.sign(e.deltaY) * 0.12), 25, 2200); }, { passive: false });
document.getElementById('rotL').onclick = () => (cam.yaw += 0.5);
document.getElementById('rotR').onclick = () => (cam.yaw -= 0.5);
document.getElementById('tilt').onclick = () => (cam.pitch = cam.pitch > 1 ? 0.45 : 1.35);

function toXZ(p) { if ('x' in p) return { x: p.x, z: p.z }; const lat0 = index.origin[0] * Math.PI / 180; return { x: (p.lon - index.origin[1]) * 111320 * Math.cos(lat0), z: -(p.lat - index.origin[0]) * 110574 }; }
function flyTo(p) { const q = toXZ(p); cam.target.set(q.x, 0, q.z); cam.dist = 380; }

// eng yaqin ko'cha nomi
function nearestRoad(x, z) {
  let best = null, bd = 60;
  for (const rec of tiles.values()) {
    if (!rec.group) continue;
    for (const s of rec.group.userData.segs) {
      const p = s.pts;
      for (let i = 0; i < p.length - 2; i += 2) {
        const ax = p[i] + s.cx, az = p[i + 1] + s.cz, bx = p[i + 2] + s.cx, bz = p[i + 3] + s.cz;
        const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz || 1; let t = ((x - ax) * vx + (z - az) * vz) / L2; t = Math.max(0, Math.min(1, t));
        const d = Math.hypot(ax + vx * t - x, az + vz * t - z); if (d < bd) { bd = d; best = s; }
      }
    }
  }
  return best;
}

function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

let last = performance.now(), acc = 0, roadT = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const sp = cam.dist * 1.1 * dt * (keys.has('ShiftLeft') ? 3 : 1);
  const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
  if (keys.has('KeyW') || keys.has('ArrowUp')) { cam.target.x -= s * sp; cam.target.z -= c * sp; }
  if (keys.has('KeyS') || keys.has('ArrowDown')) { cam.target.x += s * sp; cam.target.z += c * sp; }
  if (keys.has('KeyA') || keys.has('ArrowLeft')) { cam.target.x -= c * sp; cam.target.z += s * sp; }
  if (keys.has('KeyD') || keys.has('ArrowRight')) { cam.target.x += c * sp; cam.target.z -= s * sp; }
  if (keys.has('KeyQ')) cam.yaw += dt * 1.2;
  if (keys.has('KeyE')) cam.yaw -= dt * 1.2;
  const cp = Math.cos(cam.pitch);
  camera.position.set(cam.target.x + Math.sin(cam.yaw) * cam.dist * cp, cam.dist * Math.sin(cam.pitch), cam.target.z + Math.cos(cam.yaw) * cam.dist * cp);
  camera.lookAt(cam.target);
  ground.position.x = cam.target.x; ground.position.z = cam.target.z;
  acc += dt;
  if (acc > 0.25) { acc = 0; pump(cam.target.x, cam.target.z); }
  buildReady(isMobile ? 8 : 14);
  roadT += dt;
  if (roadT > 0.5 && index) {
    roadT = 0;
    const r = nearestRoad(cam.target.x, cam.target.z);
    hud.road.textContent = r ? r.name + (r.max ? ` · ${r.max} km/soat` : '') + (r.oneway ? ' · bir tomonlama' : '') : '';
    let shown = 0, b = 0; for (const rec of tiles.values()) if (rec.group) { shown++; b += rec.group.userData.stats.b; }
    hud.t.textContent = `${shown} kvadrat · ${b.toLocaleString('uz')} bino`;
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

async function init() {
  try {
    index = await fetch(BASE + '/index.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
    names = await fetch(BASE + '/names.json').then((r) => r.json());
  } catch (e) {
    document.getElementById('err').hidden = false; return;
  }
  const box = document.getElementById('places');
  for (const p of PLACES) { const b = document.createElement('button'); b.textContent = p.uz; b.onclick = () => flyTo(p); box.appendChild(b); }
  const st = index.stats || {};
  document.getElementById('total').textContent = `${(st.buildings || 0).toLocaleString('uz')} bino · ${(st.roads || 0).toLocaleString('uz')} ko'cha · ${(st.points || 0).toLocaleString('uz')} belgi/svetofor/daraxt`;
  pump(0, 0);
  requestAnimationFrame(frame);
}
init();
