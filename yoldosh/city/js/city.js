// Chorraha — Toshkent shahri 1:1 (OpenStreetMap). Tayllarni oqim bilan yuklab, 3D qilib chizadi.
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../../vendor/three/addons/libs/meshopt_decoder.module.js';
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
  constructor(uv) { this.p = []; this.n = []; this.c = []; this.i = []; this.uv = uv ? [] : null; }
  get count() { return this.p.length / 3; }
  vert(x, y, z, nx, ny, nz, col, u = 0, v = 0) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(col.r, col.g, col.b); if (this.uv) this.uv.push(u, v); return this.count - 1; }
  build() {
    if (!this.i.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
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

// ---------- fasadlar (o'zimiz chizgan naqshlar) ----------
// Har bir tekstura = 1 oraliq x 1 qavat; vertex rangi bilan ko'paytiriladi.
function facadeTex(style) {
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, S, S);
  const glass = (x, y, w, h, c1 = '#3d4b5c', c2 = '#5d7187') => { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, c2); gr.addColorStop(1, c1); g.fillStyle = gr; g.fillRect(x, y, w, h); };
  if (style === 0) { // Sovet panel uyi: deraza + balkon panjarasi + panel choklari
    g.fillStyle = '#e9e9e9'; g.fillRect(0, S - 3, S, 3); g.fillRect(S - 3, 0, 3, S);
    g.fillStyle = '#d0d0d0'; g.fillRect(20, 26, 88, 66);
    glass(26, 30, 76, 58); g.fillStyle = '#f2f2f2'; g.fillRect(62, 30, 4, 58); g.fillRect(26, 56, 76, 3);
    g.fillStyle = '#cfcfcf'; g.fillRect(14, 92, 100, 18); g.fillStyle = '#bdbdbd'; for (let x = 18; x < 112; x += 8) g.fillRect(x, 94, 2, 14);
  } else if (style === 1) { // g'isht / hovli uyi: kichik deraza, g'isht teksturasi
    for (let y = 0; y < S; y += 8) for (let x = ((y / 8) % 2) * 8; x < S; x += 16) { g.fillStyle = (x * 7 + y * 13) % 5 ? '#f4f4f4' : '#e6e6e6'; g.fillRect(x, y, 15, 7); }
    g.fillStyle = '#ffffff'; g.fillRect(36, 30, 56, 64); glass(40, 34, 48, 56, '#34404c', '#55677a');
    g.fillStyle = '#f5f5f5'; g.fillRect(62, 34, 4, 56); g.fillRect(36, 94, 56, 5);
  } else if (style === 2) { // shisha ofis: butun fasad oyna, ingichka romlar
    glass(0, 0, S, S, '#6f8aa3', '#b8cddd');
    g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(0, S); g.lineTo(S * 0.6, 0); g.lineTo(S * 0.8, 0); g.lineTo(S * 0.2, S); g.fill();
    g.fillStyle = '#d9dde2'; g.fillRect(0, 0, S, 5); g.fillRect(0, 0, 4, S); g.fillRect(S / 2 - 1, 0, 3, S);
  } else if (style === 3) { // ombor / zavod: yaxlit devor, yuqorida tasma deraza
    g.fillStyle = '#f0f0f0'; for (let x = 0; x < S; x += 16) g.fillRect(x, 0, 2, S);
    glass(0, 14, S, 22, '#4a5866', '#6c7f90'); g.fillStyle = '#e2e2e2'; for (let x = 0; x < S; x += 32) g.fillRect(x, 14, 3, 22);
  } else { // oddiy devor
    g.fillStyle = '#f3f3f3'; g.fillRect(0, S - 6, S, 6);
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.generateMipmaps = true;
  return t;
}
const matWalls = [0, 1, 2, 3, 4].map((st) => new THREE.MeshLambertMaterial({ vertexColors: true, map: facadeTex(st), side: THREE.DoubleSide }));
const matRoof = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const hx = (h) => (typeof h === 'number' ? new THREE.Color().setHex(h, THREE.SRGBColorSpace) : new THREE.Color(h));
const PAL = [
  ['#ebe4d6', '#f1e9d6', '#e0d8ca', '#e8dece', '#dcdedb', '#f2ecdc', '#e6d2b6', '#dccdae', '#e9e0cf', '#d9d4ca'],   // panel
  ['#ecdab8', '#f1e5c8', '#dcc49e', '#ead6c0', '#f4ebd8', '#cfb48e', '#c4906c', '#e2cfae', '#d8b896'],             // g'isht / hovli
  ['#9fbbd0', '#aac3d4', '#8eaac0', '#b4c8d6', '#c6d3dc'],                                                       // shisha
  ['#cfccc5', '#c3c0b9', '#d8d4ca', '#bfbcb2'],                                                                  // ombor
  ['#ece7dd', '#e3ddd2', '#f2eee6'],                                                                             // oddiy
].map((a) => a.map(hx));
const TIN = ['#8e9aa2', '#7e9c7a', '#a4645a', '#6c8aa6', '#9aa3a8', '#b07a52'].map(hx);
const FLAT_ROOF = ['#a8a49d', '#9e9a93', '#b2aea6', '#97938c'].map(hx);
// Mashhur binolar: rang va uslub qo'lda (nom bo'yicha)
const LANDMARKS = [
  [/chorsu|чорсу/i, { wall: '#dcc8a2', roof: '#2f7bbf', style: 4 }],
  [/hazrati imom|хазрати имам|hast imam/i, { wall: '#e6d3ae', roof: '#2a86c9', style: 4 }],
  [/minor|минор/i, { wall: '#f3f1ec', roof: '#3f9ad6', style: 4 }],
  [/temuriylar|темуридов/i, { wall: '#f1ede4', roof: '#2f86c4', style: 4 }],
  [/masjid|мечеть|mosque|madrasa|мадраса|madrasasi/i, { wall: '#e9dcc2', roof: '#3a8fc9', style: 4 }],
  [/o.zbekiston mehmonxonasi|hotel uzbekistan|узбекистан/i, { wall: '#ece6d8', style: 0 }],
  [/oliy majlis|senat|сенат|kongress|конгресс|forumlar saroyi|форумов/i, { wall: '#f4f2ec', roof: '#b9c3c9', style: 4 }],
  [/alisher navoiy|навои|opera|театр|teatr/i, { wall: '#efe2c8', roof: '#9fa8ad', style: 4 }],
  [/oqsaroy|оксарай/i, { wall: '#f6f5f2', roof: '#c8d0d4', style: 4 }],
  [/humo|хумо/i, { wall: '#e9eef2', roof: '#cfd6db', style: 2 }],
  [/vokzal|вокзал/i, { wall: '#efe7d6', roof: '#7e8b92', style: 0 }],
];
const _lmCache = new Map();
function landmark(name) {
  if (!name) return null;
  if (_lmCache.has(name)) return _lmCache.get(name);
  let hit = null; for (const [re, v] of LANDMARKS) if (re.test(name)) { hit = v; break; }
  _lmCache.set(name, hit); return hit;
}

function hash2(x, z) { let h = Math.imul(Math.round(x * 10) | 0, 73856093) ^ Math.imul(Math.round(z * 10) | 0, 19349663); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ (h >>> 15)) >>> 0; }
function styleOf(b) {
  if (b.mat === 3) return 2; if (b.mat === 2) return 1; if (b.mat === 4) return 3;
  switch (b.kind) {
    case 1: return 1; case 2: return 0; case 4: case 11: return b.h > 24 ? 2 : 0; case 5: return 3;
    case 9: case 10: return 4; case 8: case 14: return 4; case 12: case 13: return 0;
    case 3: return b.h > 20 ? 2 : 0;
    default: return b.h <= 7.5 ? 1 : b.h > 45 ? 2 : 0;
  }
}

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

function addWalls(geo, ring, y0, y1, col, floorH = 3.2, bay = 3.2) {
  const n = ring.length / 2;
  const v0 = y0 / floorH, v1 = y1 / floorH;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ax = ring[i * 2], az = ring[i * 2 + 1], bx = ring[j * 2], bz = ring[j * 2 + 1];
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1;
    const nx = dz / L, nz = -dx / L;
    const k = 0.8 + 0.2 * Math.abs(nx * 0.6 + nz * 0.8); // yorug'lik yo'nalishiga qarab soya
    const c = shade(col, k);
    const bays = L < 1.6 ? 0.25 : Math.max(1, Math.round(L / bay)); // tor devorlarda deraza yo'q
    const a = geo.vert(ax, y0, az, nx, 0, nz, c, 0, v0), b = geo.vert(bx, y0, bz, nx, 0, nz, c, bays, v0);
    const d = geo.vert(ax, y1, az, nx, 0, nz, c, 0, v1), e = geo.vert(bx, y1, bz, nx, 0, nz, c, bays, v1);
    geo.i.push(a, b, e, a, e, d);
  }
}

// tekis ko'pburchak (3-4 nuqta), normal hisoblanadi va yuqoriga qaratiladi
const _sun = new THREE.Vector3(-0.5, 1, 0.35).normalize();
function quad3(geo, P, col) {
  const [a, b, c] = P;
  let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
  let ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
  let nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
  let Q = P; if (ny < 0) { Q = [...P].reverse(); nx = -nx; ny = -ny; nz = -nz; }
  const k = 0.82 + 0.18 * Math.max(0, nx * _sun.x + ny * _sun.y + nz * _sun.z);
  const cc = shade(col, k);
  const ids = Q.map((p) => geo.vert(p[0], p[1], p[2], nx, ny, nz, cc));
  for (let i = 1; i < ids.length - 1; i++) geo.i.push(ids[0], ids[i], ids[i + 1]);
}
// gumbaz (dome / onion) — yumaloq binolar uchun
function dome(geo, ring, y, col, onion) {
  const n = ring.length / 2; let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += ring[i * 2]; cz += ring[i * 2 + 1]; } cx /= n; cz /= n;
  let r = 0; for (let i = 0; i < n; i++) r += Math.hypot(ring[i * 2] - cx, ring[i * 2 + 1] - cz); r /= n;
  const H = onion ? r * 1.4 : r * 0.62, seg = 20, rings = 7;
  const prof = (t) => onion ? [r * Math.sin(Math.PI * t) * (1 + 0.25 * Math.sin(Math.PI * t)) * (1 - t * 0.98), H * t] : [r * Math.cos(t * Math.PI / 2), H * Math.sin(t * Math.PI / 2)];
  for (let j = 0; j < rings; j++) {
    const [r0, h0] = prof(j / rings), [r1, h1] = prof((j + 1) / rings);
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const p = (rr, hh, a) => [cx + Math.cos(a) * rr, y + hh, cz + Math.sin(a) * rr];
      quad3(geo, [p(r0, h0, a0), p(r0, h0, a1), p(r1, h1, a1), p(r1, h1, a0)], col);
    }
  }
}
// to'rt qiyali tom (4 burchakli kichik uylar uchun)
function hipRoof(geo, ring, y, rise, col) {
  const P = [0, 1, 2, 3].map((i) => [ring[i * 2], ring[i * 2 + 1]]);
  const L01 = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), L12 = Math.hypot(P[2][0] - P[1][0], P[2][1] - P[1][1]);
  const [A, B, Cc, D] = L01 >= L12 ? P : [P[1], P[2], P[3], P[0]];
  const short = Math.min(L01, L12), inset = short / 2 / Math.max(Math.hypot(B[0] - A[0], B[1] - A[1]), 0.1);
  const mAD = [(A[0] + D[0]) / 2, (A[1] + D[1]) / 2], mBC = [(B[0] + Cc[0]) / 2, (B[1] + Cc[1]) / 2];
  const r1 = [mAD[0] + (mBC[0] - mAD[0]) * inset, mAD[1] + (mBC[1] - mAD[1]) * inset];
  const r2 = [mBC[0] + (mAD[0] - mBC[0]) * inset, mBC[1] + (mAD[1] - mBC[1]) * inset];
  const V = (p, up) => [p[0], up ? y + rise : y, p[1]];
  quad3(geo, [V(A), V(B), V(r2, 1), V(r1, 1)], col); quad3(geo, [V(Cc), V(D), V(r1, 1), V(r2, 1)], col);
  quad3(geo, [V(B), V(Cc), V(r2, 1)], col); quad3(geo, [V(D), V(A), V(r1, 1)], col);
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

// ---------- svetofor vaqti ----------
const CYCLE = 50, GREEN = 22, YELLOW = 3;           // soniya: ikki yo'nalish navbat bilan
const LAMP = { r: new THREE.Color('#ff3b30'), y: new THREE.Color('#ffc21a'), g: new THREE.Color('#2fe06b') };
const lampGeo = new THREE.SphereGeometry(0.34, 10, 8);
const matLamp = new THREE.MeshBasicMaterial({ color: '#ffffff' });
function sigOffset(x, z) { return hash2(Math.round(x / 60) * 60, Math.round(z / 60) * 60) % CYCLE; } // bir chorraha — bir vaqt
function sigState(sg, time) {
  const t = (time + sg.off) % CYCLE, a = sg.axis === 0 ? t : (t + CYCLE / 2) % CYCLE;
  return a < GREEN ? 'g' : a < GREEN + YELLOW ? 'y' : 'r';
}
function axisOfDir(dx, dz) { return Math.abs(dz) >= Math.abs(dx) ? 0 : 1; } // 0: shimol-janub, 1: sharq-g'arb
function roadAxisNear(t, x, z) {
  let best = 0, bd = 1e9;
  for (const r of t.roads) {
    if (r.type > 9) continue; const p = r.pts;
    for (let i = 0; i < p.length - 2; i += 2) {
      const mx = (p[i] + p[i + 2]) / 2, mz = (p[i + 1] + p[i + 3]) / 2, d = (mx - x) ** 2 + (mz - z) ** 2;
      if (d < bd) { bd = d; best = axisOfDir(p[i + 2] - p[i], p[i + 3] - p[i + 1]); }
    }
  }
  return best;
}
// ---------- to'qnashuv: binolar devorlari (dunyo koordinatasida, 16 m katakli) ----------
const CELL = 16;
function buildCollision(t) {
  const edges = []; const cells = new Map();
  const add = (ax, az, bx, bz) => {
    const id = edges.length / 4; edges.push(ax, az, bx, bz);
    const x0 = Math.floor(Math.min(ax, bx) / CELL), x1 = Math.floor(Math.max(ax, bx) / CELL), z0 = Math.floor(Math.min(az, bz) / CELL), z1 = Math.floor(Math.max(az, bz) / CELL);
    for (let i = x0; i <= x1; i++) for (let k = z0; k <= z1; k++) { const key = i * 100003 + k; let a = cells.get(key); if (!a) cells.set(key, (a = [])); a.push(id); }
  };
  for (const b of t.buildings) {
    if (b.minh > 2.5 || b.kind === 10) continue; // ko'tarilgan qism / ayvon — tagidan o'tsa bo'ladi
    for (const ring of [b.ring, ...b.holes]) {
      const n = ring.length / 2;
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; add(ring[i * 2] + t.cx, ring[i * 2 + 1] + t.cz, ring[j * 2] + t.cx, ring[j * 2 + 1] + t.cz); }
    }
  }
  return { edges: new Float32Array(edges), cells };
}

function buildTile(t, names) {
  const group = new THREE.Group();
  group.position.set(t.cx, 0, t.cz);
  const flat = new Geo(), roads = new Geo(), marks = new Geo(), bld = new Geo(), lights = new Geo(), roofs = new Geo(), walls = [0, 1, 2, 3, 4].map(() => new Geo(true));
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
    if (r.type <= 9) segs.push({ name: r.name !== 0xFFFF ? names[r.name] : '', type: r.type, pts: r.pts, cx: t.cx, cz: t.cz, max: r.maxspeed, lanes: r.lanes, oneway: r.oneway, w });
  }
  // binolar
  for (const b of t.buildings) {
    const ring = orient(b.ring, false);
    const n = ring.length / 2;
    let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += ring[i * 2]; cz += ring[i * 2 + 1]; } cx = cx / n + t.cx; cz = cz / n + t.cz;
    const hsh = hash2(cx, cz);
    const lm = b.name !== 0xFFFF ? landmark(names[b.name]) : null;
    const st = lm && lm.style !== undefined ? lm.style : styleOf(b);
    const col = b.wall >= 0 ? hx(b.wall) : lm && lm.wall ? hx(lm.wall) : PAL[st][hsh % PAL[st].length];
    if (lm && lm.roof && b.roof < 0) b.roof = new THREE.Color(lm.roof).getHex(THREE.SRGBColorSpace);
    const y0 = b.minh || 0, y1 = Math.max(y0 + 0.5, b.h);
    const floorH = b.levels ? Math.max(2.6, Math.min(5, (y1 - y0) / b.levels)) : (st === 3 ? 6 : st === 2 ? 3.8 : 3.0);
    const bay = st === 2 ? 2.4 : st === 3 ? 6 : st === 1 ? 3.6 : 3.2;
    if (b.kind !== 10) {
      addWalls(walls[st], ring, y0, y1, col, floorH, bay);
      for (const h of b.holes) addWalls(walls[st], orient(h, true), y0, y1, col, floorH, bay);
    }
    const small = y1 <= 8 && (b.kind === 1 || b.kind === 0 || b.kind === 9) && n === 4 && !b.holes.length;
    if (b.roofShape === 4 || b.roofShape === 5) {
      const rc = b.roof >= 0 ? hx(b.roof) : (b.kind === 8 ? hx('#3f8fbf') : FLAT_ROOF[0]);
      addPolygon(roofs, ring, b.holes, y1, rc); dome(roofs, ring, y1, rc, b.roofShape === 5);
    } else if (small && (b.roofShape === 0 || b.roofShape === 2 || b.roofShape === 1)) {
      const rc = b.roof >= 0 ? hx(b.roof) : TIN[(hsh >>> 4) % TIN.length];
      const sh = Math.min(Math.hypot(ring[2] - ring[0], ring[3] - ring[1]), Math.hypot(ring[4] - ring[2], ring[5] - ring[3]));
      hipRoof(roofs, ring, y1, Math.min(2.2, Math.max(0.8, sh * 0.28)), rc);
    } else {
      const rc = b.roof >= 0 ? hx(b.roof) : FLAT_ROOF[(hsh >>> 4) % FLAT_ROOF.length];
      addPolygon(roofs, ring, b.holes, y1, rc);
    }
  }
  // nuqtalar: svetofor, daraxt, belgilar
  const trees = t.points.filter((p) => p.kind === 6);
  const signals = t.points.filter((p) => p.kind === 1 || p.kind === 2 || p.kind === 3 || p.kind === 9);
  const sigList = [];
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
      if (sg.kind === 1) { // svetofor: qora kallak + rangi o'zgaradigan chiroq (pastda)
        box(bld, sg.x, 4.6, sg.z, 0.5, 1.2, 0.5, C('#23272e'));
        sigList.push({ x: sg.x + t.cx, z: sg.z + t.cz, lx: sg.x, lz: sg.z, axis: roadAxisNear(t, sg.x, sg.z), off: sigOffset(sg.x + t.cx, sg.z + t.cz) });
      } else if (sg.kind === 2) { box(lights, sg.x, 4.5, sg.z, 0.9, 0.9, 0.08, C('#d62f2f')); }
      else if (sg.kind === 3) { box(lights, sg.x, 4.5, sg.z, 0.9, 0.8, 0.08, C('#f4f4f2')); }
      else if (sg.kind === 9) { box(lights, sg.x, 4.3, sg.z, 0.5, 0.35, 0.5, C('#20242a')); }
    });
    group.add(poles);
  }
  for (const [geo, mat] of [[flat, matFlat], [roads, matRoad], [marks, matMark], [bld, matBuild], [lights, matLight], [roofs, matRoof], ...walls.map((w, k) => [w, matWalls[k]])]) {
    const g = geo.build(); if (g) group.add(new THREE.Mesh(g, mat));
  }
  if (sigList.length) {
    const lamps = new THREE.InstancedMesh(lampGeo, matLamp, sigList.length);
    const m = new THREE.Matrix4();
    sigList.forEach((sg, i) => { m.makeTranslation(sg.lx, 4.6, sg.lz); lamps.setMatrixAt(i, m); lamps.setColorAt(i, LAMP.r); });
    lamps.instanceColor.needsUpdate = true; group.add(lamps); group.userData.lamps = lamps;
  }
  group.userData.sigs = sigList;
  group.userData.coll = buildCollision(t);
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
window.__cam = cam; // sinov va tashqi boshqaruv uchun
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
function nearestRoad(x, z, namedOnly = false, maxD = 60, maxType = 9) {
  let best = null, bd = maxD;
  for (const rec of tiles.values()) {
    if (!rec.group) continue;
    for (const s of rec.group.userData.segs) {
      const p = s.pts;
      for (let i = 0; i < p.length - 2; i += 2) {
        const ax = p[i] + s.cx, az = p[i + 1] + s.cz, bx = p[i + 2] + s.cx, bz = p[i + 3] + s.cz;
        const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz || 1; let t = ((x - ax) * vx + (z - az) * vz) / L2; t = Math.max(0, Math.min(1, t));
        if ((namedOnly && !s.name) || s.type > maxType) continue;
        const d = Math.hypot(ax + vx * t - x, az + vz * t - z); if (d < bd) { bd = d; best = s; best._p = { x: ax + vx * t, z: az + vz * t, dx: vx, dz: vz, d }; }
      }
    }
  }
  return best;
}

function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

let last = performance.now(), acc = 0, roadT = 0, lampT = 0, simTime = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  simTime += dt;
  if (drive.on) { driveStep(dt); } else {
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
  scene.fog.near = Math.max(220, cam.dist * 1.25); scene.fog.far = scene.fog.near + RADIUS * 0.8;
  }
  ground.position.x = cam.target.x; ground.position.z = cam.target.z;
  acc += dt;
  if (acc > 0.25) { acc = 0; pump(cam.target.x, cam.target.z); }
  buildReady(isMobile ? 8 : 14);
  lampT += dt; if (lampT > 0.25) { lampT = 0; updateLamps(); }
  roadT += dt;
  if (roadT > 0.5 && index) {
    roadT = 0;
    const r = drive.on ? null : nearestRoad(cam.target.x, cam.target.z, true);
    if (!drive.on) hud.road.textContent = r ? r.name + (r.max ? ` · ${r.max} km/soat` : '') + (r.oneway ? ' · bir tomonlama' : '') : '';
    let shown = 0, b = 0; for (const rec of tiles.values()) if (rec.group) { shown++; b += rec.group.userData.stats.b; }
    hud.t.textContent = `${shown} kvadrat · ${b.toLocaleString('uz')} bino`;
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ======================= HAYDASH REJIMI =======================
function updateLamps() {
  for (const rec of tiles.values()) {
    const g = rec.group; if (!g || !g.userData.lamps) continue;
    const L = g.userData.lamps, sigs = g.userData.sigs;
    for (let i = 0; i < sigs.length; i++) L.setColorAt(i, LAMP[sigState(sigs[i], simTime)]);
    L.instanceColor.needsUpdate = true;
  }
}

const drive = {
  on: false, x: 0, z: 0, h: 0, v: 0, steer: 0, model: null, obj: null,
  in: { gas: 0, brake: 0, left: 0, right: 0 },
  limit: 70, road: null, overT: 0, lastFine: -99, passed: new Map(), fines: [], points: 0, hitT: 0,
};
const dhud = {
  box: document.getElementById('drive'), spd: document.getElementById('spd'), lim: document.getElementById('lim'),
  street: document.getElementById('street'), sig: document.getElementById('sig'), fines: document.getElementById('fines'),
  toast: document.getElementById('toast'),
};
const WB = 2.75, MAXV = 150 / 3.6, REV = -18 / 3.6, CAR_R = 1.05;
const fwd = (h) => [Math.sin(h), -Math.cos(h)]; // h=0 — shimolga (-z)

// mashina modeli (Malibu, CC BY 4.0 — twr422)
const carHolder = new THREE.Group(); scene.add(carHolder); carHolder.visible = false;
const placeholder = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.4, 4.7), new THREE.MeshLambertMaterial({ color: '#f2f4f7' }));
placeholder.position.y = 0.75; carHolder.add(placeholder);
const wheels = [];
function loadCarModel() {
  const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
  l.load(new URL('../../sim/models/vehicles/malibu/malibu.glb', import.meta.url).href, (g) => {
    const car = g.scene, box = new THREE.Box3().setFromObject(car), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const wrap = new THREE.Group(); car.position.sub(c); car.position.y += size.y / 2; wrap.add(car);
    const long = Math.max(size.x, size.z); wrap.scale.setScalar(4.85 / long);
    if (size.x > size.z) wrap.rotation.y = Math.PI / 2; // uzun tomoni z bo'ylab
    car.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const m = o.material.clone(); o.material = m;
      if (m.name === 'primary' || /realistic_car_paint/i.test(m.name)) { m.color = new THREE.Color('#f4f5f7'); m.metalness = 0.4; m.roughness = 0.3; }
      if (/rear_light|lightred/i.test(m.name)) { m.emissive = new THREE.Color('#ff2a1a'); m.emissiveIntensity = 1.5; }
      if (/front_light|lightwarm|lightcold/i.test(m.name)) { m.emissive = new THREE.Color('#fff1cc'); m.emissiveIntensity = 2; }
    });
    car.traverse((o) => { if (/^Wheel_/.test(o.name)) wheels.push(o); });
    carHolder.remove(placeholder); carHolder.add(wrap); drive.model = wrap;
  }, undefined, () => {});
}

function toast(text, bad = true) {
  dhud.toast.textContent = text; dhud.toast.className = 'toast show' + (bad ? ' bad' : '');
  clearTimeout(toast._t); toast._t = setTimeout(() => (dhud.toast.className = 'toast'), 3200);
}
function fine(rule, pts, text) {
  if (simTime - drive.lastFine < 2) return;
  drive.lastFine = simTime; drive.points += pts; drive.fines.push({ rule, pts, text, t: simTime });
  dhud.fines.textContent = `${drive.fines.length} · ${drive.points} ball`;
  dhud.fines.parentElement.classList.add('pulse'); setTimeout(() => dhud.fines.parentElement.classList.remove('pulse'), 600);
  toast(`⚠ ${text}  +${pts} ball`);
  if (navigator.vibrate) try { navigator.vibrate(120); } catch {}
}

function startDrive() {
  const r = nearestRoad(cam.target.x, cam.target.z, false, 500, 6) || nearestRoad(cam.target.x, cam.target.z, false, 500);
  if (!r) { toast('Yaqinda yo\'l topilmadi — xaritani yo\'lga yaqinlashtiring', false); return; }
  const p = r._p; let dx = p.dx, dz = p.dz; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
  if (r.oneway === -1) { dx = -dx; dz = -dz; }
  drive.h = Math.atan2(dx, -dz);                 // yo'l yo'nalishi bo'yicha
  const [fx, fz] = fwd(drive.h), rx = -fz, rz = fx;  // o'ng tomon (O'zbekistonda o'ng tomonlama harakat)
  const off = r.oneway ? 0 : Math.min(r.w / 4, 3.2);
  drive.x = p.x + rx * off; drive.z = p.z + rz * off;
  drive.v = 0; drive.steer = 0; drive.passed.clear(); drive.on = true; drive.overT = 0;
  carHolder.visible = true; dhud.box.hidden = false; document.body.classList.add('driving');
  if (!drive.model) loadCarModel();
  chase.init = false;
  toast('Haydash boshlandi: tezlik chegarasi va svetoforlarga rioya qiling', false);
}
function stopDrive() {
  drive.on = false; carHolder.visible = false; dhud.box.hidden = true; document.body.classList.remove('driving');
  cam.target.set(drive.x, 0, drive.z); cam.dist = 260; cam.pitch = 0.6; cam.yaw = -drive.h;
}

function collide(px, pz) {
  // doira (px,pz,CAR_R) va devorlar: chiqarish vektori
  let ox = 0, oz = 0, hit = false;
  const ci = Math.floor(px / CELL), ck = Math.floor(pz / CELL);
  const ti = Math.floor(px / TILE), tk = Math.floor(pz / TILE);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const rec = tiles.get((ti + a) + ',' + (tk + b)); const co = rec && rec.group && rec.group.userData.coll; if (!co) continue;
    const seen = new Set();
    for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) {
      const ids = co.cells.get((ci + i) * 100003 + (ck + k)); if (!ids) continue;
      for (const id of ids) {
        if (seen.has(id)) continue; seen.add(id);
        const e = co.edges, ax = e[id * 4], az = e[id * 4 + 1], bx = e[id * 4 + 2], bz = e[id * 4 + 3];
        const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz || 1;
        let t = ((px - ax) * vx + (pz - az) * vz) / L2; t = Math.max(0, Math.min(1, t));
        const qx = ax + vx * t, qz = az + vz * t, dx = px - qx, dz = pz - qz, d = Math.hypot(dx, dz);
        if (d < CAR_R && d > 1e-4) { const push = CAR_R - d; ox += dx / d * push; oz += dz / d * push; hit = true; }
      }
    }
  }
  return hit ? [ox, oz] : null;
}

const chase = { init: false, pos: new THREE.Vector3(), look: new THREE.Vector3() };
function driveStep(dt) {
  const k = keys, I = drive.in;
  const gas = Math.max(I.gas, (k.has('KeyW') || k.has('ArrowUp')) ? 1 : 0);
  const brk = Math.max(I.brake, (k.has('KeyS') || k.has('ArrowDown') || k.has('Space')) ? 1 : 0);
  const left = Math.max(I.left, (k.has('KeyA') || k.has('ArrowLeft')) ? 1 : 0);
  const right = Math.max(I.right, (k.has('KeyD') || k.has('ArrowRight')) ? 1 : 0);
  // bo'ylama
  let v = drive.v;
  if (gas) v += (v < 0 ? 9 : 3.6 * (1 - v / MAXV)) * dt;
  if (brk) v += (v > 0.3 ? -9 : -2.5) * dt;
  if (!gas && !brk) v -= Math.sign(v) * Math.min(Math.abs(v), (0.6 + 0.0035 * v * v) * dt);
  v = Math.max(REV, Math.min(MAXV, v));
  // rul: tezlikda kamroq
  const maxSteer = 0.6 / (1 + Math.abs(v) / 9);
  const target = (right - left) * maxSteer;
  drive.steer += (target - drive.steer) * Math.min(1, dt * 6);
  drive.h += (v / WB) * Math.tan(drive.steer) * dt;
  const [fx, fz] = fwd(drive.h);
  let nx = drive.x + fx * v * dt, nz = drive.z + fz * v * dt;
  // to'qnashuv: old va orqa doira
  let bump = false;
  for (const s of [1.45, -1.45]) {
    const o = collide(nx + fx * s, nz + fz * s);
    if (o) { nx += o[0]; nz += o[1]; bump = true; }
  }
  if (bump) { if (Math.abs(v) > 5 && simTime - drive.hitT > 1.5) { drive.hitT = simTime; toast('💥 To\'qnashuv!', true); if (navigator.vibrate) try { navigator.vibrate(200); } catch {} } v *= 0.35; }
  drive.x = nx; drive.z = nz; drive.v = v;
  carHolder.position.set(drive.x, 0, drive.z); carHolder.rotation.y = -drive.h + Math.PI;
  for (const w of wheels) w.rotation.x += v * dt / 0.34;
  // kamera: orqadan
  const back = 7.5 + Math.abs(v) * 0.08, up = 2.9 + Math.abs(v) * 0.03;
  const want = new THREE.Vector3(drive.x - fx * back, up, drive.z - fz * back), look = new THREE.Vector3(drive.x + fx * 6, 1.2, drive.z + fz * 6);
  if (!chase.init) { chase.pos.copy(want); chase.look.copy(look); chase.init = true; }
  chase.pos.lerp(want, Math.min(1, dt * 4)); chase.look.lerp(look, Math.min(1, dt * 6));
  camera.position.copy(chase.pos); camera.lookAt(chase.look);
  scene.fog.near = 160; scene.fog.far = RADIUS * 0.92;
  cam.target.set(drive.x, 0, drive.z);
  rules(dt, fx, fz);
  const kmh = Math.round(Math.abs(v) * 3.6);
  dhud.spd.textContent = kmh;
}

function rules(dt, fx, fz) {
  const kmh = Math.abs(drive.v) * 3.6;
  // tezlik chegarasi
  rules.t = (rules.t || 0) + dt;
  if (rules.t > 0.4) {
    rules.t = 0;
    const r = nearestRoad(drive.x, drive.z, false, 25);
    if (r) { drive.road = r; drive.limit = r.max || (r.type === 9 ? 20 : r.type === 7 ? 20 : r.type <= 2 ? 100 : 70); }
    dhud.lim.textContent = drive.limit;
    dhud.street.textContent = r && r.name ? r.name : (r ? 'Nomsiz ko\'cha' : 'Yo\'ldan tashqarida');
    // oldindagi svetofor
    const ahead = nextSignal(fx, fz, 90);
    if (ahead) { const st = sigState(ahead.sg, simTime); dhud.sig.className = 'sig ' + st; dhud.sig.querySelector('b').textContent = Math.round(ahead.d) + ' m'; }
    else dhud.sig.className = 'sig off';
  }
  if (kmh > drive.limit + 10) { drive.overT += dt; if (drive.overT > 3 && simTime - (drive.speedFineT || -99) > 20) { drive.speedFineT = simTime; fine('speed', 3, `Tezlik oshirildi: ${Math.round(kmh)} km/soat (chegara ${drive.limit})`); } }
  else drive.overT = 0;
  // qizil chiroq: svetofor chizig'ini kesib o'tish
  const carAxis = axisOfDir(fx, fz);
  for (const rec of tiles.values()) {
    const sigs = rec.group && rec.group.userData.sigs; if (!sigs) continue;
    for (const sg of sigs) {
      const dx = sg.x - drive.x, dz = sg.z - drive.z; if (dx * dx + dz * dz > 900) continue;
      if (sg.axis !== carAxis) continue;
      const along = dx * fx + dz * fz, side = Math.abs(dx * -fz + dz * fx);
      const key = sg; const prev = drive.passed.get(key);
      drive.passed.set(key, along);
      if (prev !== undefined && prev > 0 && along <= 0 && side < 12 && kmh > 8 && drive.v > 0) {
        const st = sigState(sg, simTime - 0.4);
        if (st === 'r') fine('red', 10, 'Svetoforning qizil chirog\'ida o\'tildi');
      }
    }
  }
  if (drive.passed.size > 400) drive.passed.clear();
}
function nextSignal(fx, fz, maxD) {
  let best = null; const carAxis = axisOfDir(fx, fz);
  for (const rec of tiles.values()) {
    const sigs = rec.group && rec.group.userData.sigs; if (!sigs) continue;
    for (const sg of sigs) {
      if (sg.axis !== carAxis) continue;
      const dx = sg.x - drive.x, dz = sg.z - drive.z, along = dx * fx + dz * fz, side = Math.abs(dx * -fz + dz * fx);
      if (along > 1 && along < maxD && side < 14 && (!best || along < best.d)) best = { sg, d: along };
    }
  }
  return best;
}

// boshqaruv tugmalari (sensorli)
function holdBtn(id, prop) {
  const el = document.getElementById(id); if (!el) return;
  const on = (e) => { e.preventDefault(); drive.in[prop] = 1; el.classList.add('on'); };
  const off = (e) => { e.preventDefault(); drive.in[prop] = 0; el.classList.remove('on'); };
  el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', off);
}
holdBtn('bGas', 'gas'); holdBtn('bBrake', 'brake'); holdBtn('bLeft', 'left'); holdBtn('bRight', 'right');
document.getElementById('goDrive').onclick = startDrive;
document.getElementById('exitDrive').onclick = stopDrive;
addEventListener('keydown', (e) => { if (e.code === 'KeyH' && !drive.on && index) startDrive(); else if (e.code === 'Escape' && drive.on) stopDrive(); });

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
