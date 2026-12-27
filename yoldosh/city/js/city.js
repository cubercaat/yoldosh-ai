// Chorraha — Toshkent shahri 1:1 (OpenStreetMap). Tayllarni oqim bilan yuklab, 3D qilib chizadi.
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../../vendor/three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from '../../vendor/three/addons/environments/RoomEnvironment.js';
import { TILE, loadTile } from './tiles.js';
import { Life } from './life.js';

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
{ const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); }
const SKY = new THREE.Color('#bcd3e8');
scene.background = SKY;
scene.fog = new THREE.Fog(SKY, RADIUS * 0.45, RADIUS * 0.98);
const camera = new THREE.PerspectiveCamera(55, 1, 1, RADIUS * 1.2);
scene.add(new THREE.HemisphereLight('#eaf3ff', '#5b5a4f', 1.6));
const sun = new THREE.DirectionalLight('#fff3df', 2.2);
sun.position.set(-0.5, 1, 0.35).multiplyScalar(1000);
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshLambertMaterial({ color: '#c7c9b0' }));
ground.rotation.x = -Math.PI / 2; ground.scale.set(RADIUS * 3, RADIUS * 3, 1); ground.position.y = -0.05;
scene.add(ground);

const matBuild = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const matFlat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
const matRoad = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const matMark = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
const matPole = new THREE.MeshLambertMaterial({ color: '#3a3f47' });
const matTree = new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true });
const TREE_COL = ['#5d8f40', '#6c9c48', '#527f38', '#7aa652', '#63903f'].map((c) => new THREE.Color(c));
const matTrunk = new THREE.MeshLambertMaterial({ color: '#6b4f35' });
const matLampHead = new THREE.MeshLambertMaterial({ color: '#6a717a' });
const _up = new THREE.Vector3(0, 1, 0);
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
  } else if (style === 5) { // Chilonzor 9 qavatlisi: yaxlit lodjiya tasmasi, tepada keng deraza
    glass(10, 16, 108, 50); g.fillStyle = '#f4f4f4'; g.fillRect(62, 16, 4, 50); g.fillRect(36, 16, 3, 50); g.fillRect(89, 16, 3, 50);
    g.fillStyle = '#dcdcdc'; g.fillRect(0, 72, S, 40); g.fillStyle = '#cbcbcb'; for (let x = 0; x < S; x += 6) g.fillRect(x, 76, 2, 32);
    g.fillStyle = '#efefef'; g.fillRect(0, 70, S, 4); g.fillRect(0, 110, S, 4);
  } else if (style === 6) { // yangi turar-joy: baland deraza, to'q rom, oynali balkon
    g.fillStyle = '#6b5a4a'; g.fillRect(30, 14, 68, 92);
    glass(34, 18, 60, 84, '#2e3b48', '#6a8197'); g.fillStyle = '#6b5a4a'; g.fillRect(62, 18, 4, 84); g.fillRect(34, 60, 60, 3);
    g.fillStyle = 'rgba(190,215,230,.55)'; g.fillRect(26, 84, 76, 22); g.fillStyle = '#e8e8e8'; g.fillRect(26, 82, 76, 3);
  } else { // oddiy devor
    g.fillStyle = '#f3f3f3'; g.fillRect(0, S - 6, S, 6);
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.generateMipmaps = true;
  return t;
}
const matWalls = [0, 1, 2, 3, 4, 5, 6].map((st) => new THREE.MeshLambertMaterial({ vertexColors: true, map: facadeTex(st), side: THREE.DoubleSide }));
const matRoof = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const hx = (h) => (typeof h === 'number' ? new THREE.Color().setHex(h, THREE.SRGBColorSpace) : new THREE.Color(h));
const PAL = [
  // 0 — panel / ko'p qavatli turar-joy: oq, krem, sariq, shaftoli, pushti, och ko'k va yashil (Toshkent panel uylari)
  ['#f2efe8', '#efe3c6', '#f1d9a8', '#f3cfae', '#eebfa6', '#e8c7c0', '#cfdde6', '#c9dcc8', '#e9e2cf', '#f5ead0', '#ddd6c8', '#e7d2b4', '#d7c3a3', '#f0e6dc'],
  // 1 — hovli uylari: qizil/sariq g'isht, oq va sariq suvoq, loy rang
  ['#b5563f', '#c46a48', '#a84b35', '#d9b27a', '#e6c88f', '#f2ede2', '#efe0bd', '#d8b896', '#c98f62', '#e9d6b4', '#bf7b52', '#f0e3c8'],
  // 2 — shisha ofis va minoralar
  ['#86a9c4', '#9cbad2', '#6f93b1', '#a9c4d6', '#7fa3a8', '#5f7f9e', '#b7c9d6'],
  // 3 — ombor / zavod
  ['#cfccc5', '#c3c0b9', '#b8c2c8', '#d6cdb8', '#a9b3a0'],
  // 4 — jamoat binolari, masjid, sport
  ['#f2ede2', '#e9dcc0', '#efe6d2', '#e3d3b2'],
].map((a) => a.map(hx));
const TIN = ['#3d7a55', '#3a6f9e', '#9a4a3e', '#7a5440', '#4f8a6e', '#8f9ca4', '#a65a45', '#466a8f', '#77904a', '#8a3d3a', '#9aa3a8', '#5d7f96'].map(hx); // rangli tunuka tomlar
const FLAT_ROOF = ['#8f8b84', '#7d7a74', '#a19c94', '#6e6b66', '#b3aea5', '#8a8f93', '#9a8f80'].map(hx);
const ACCENT = ['#7a3b2e', '#2f4f5f', '#8a6a3a', '#3f5f4a', '#5b4a7a', '#a8432f', '#2f2f35', '#c9a35a'].map(hx); // do'kon qavati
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

// ---------- mahallalar: har hududga o'ziga xos rang (Esri/Bing sputnik suratlari bo'yicha umumiy ko'rinish) ----------
const O_LAT = 41.3111, O_LON = 69.2797, MXc = 111320 * Math.cos(O_LAT * Math.PI / 180), MZc = 110574;
const geoXZ = (lat, lon) => ({ x: (lon - O_LON) * MXc, z: -(lat - O_LAT) * MZc });
const ZONES = [
  { ...geoXZ(41.3265, 69.2349), r: 2300, name: 'Eski shahar',   // pastak hovlilar: g'isht, loy suvoq, yashil/ko'k tunuka tom
    pal: { 1: ['#d9b27a', '#c98f62', '#e6c88f', '#b5563f', '#efe0bd', '#c46a48', '#f2ede2', '#d6a670', '#e9d6b4'], 4: ['#e4d6bd', '#d9c7a6'] }, tin: ['#3d7a55', '#3a6f9e', '#9a4a3e', '#4f8a6e', '#466a8f', '#8f9ca4', '#77904a', '#5d7f96'] },
  { ...geoXZ(41.2835, 69.2045), r: 3600, name: 'Chilonzor',     // sovet panel uylari: oq-kulrang, bej
    pal: { 0: ['#f2efe8', '#efe3c6', '#f1d9a8', '#e8c7c0', '#cfdde6', '#c9dcc8', '#f3cfae', '#e9e2cf', '#dcd6c8', '#eebfa6'] } },
  { ...geoXZ(41.3655, 69.2885), r: 3200, name: 'Yunusobod',     // panel + yangi turar-joylar
    pal: { 0: ['#f2efe8', '#e7d2b4', '#f1d9a8', '#d7c3a3', '#cfdde6', '#eebfa6', '#efe3c6', '#c4a07a', '#e9e2cf'] } },
  { ...geoXZ(41.3445, 69.3355), r: 3000, name: 'Mirzo Ulug\'bek',
    pal: { 0: ['#f2efe8', '#efe3c6', '#cfdde6', '#f3cfae', '#c9dcc8', '#e9e2cf'], 1: ['#b5563f', '#e6c88f', '#f2ede2', '#c98f62', '#efe0bd'] } },
  { ...geoXZ(41.3164, 69.2489), r: 750, name: 'Toshkent City', glass: true },
].map((z) => ({ ...z, pal: z.pal && Object.fromEntries(Object.entries(z.pal).map(([k, a]) => [k, a.map(hx)])), tin: z.tin && z.tin.map(hx) }));
function zoneAt(x, z) {
  let best = null, bd = 1;
  for (const zn of ZONES) { const d = Math.hypot(x - zn.x, z - zn.z) / zn.r; if (d < bd) { bd = d; best = zn; } }
  return best;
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
const coneGeo = new THREE.IcosahedronGeometry(1, 1); coneGeo.scale(1, 0.85, 1); coneGeo.translate(0, 0.85, 0); // keng bargli daraxt toji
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

function roadWidth(r) {
  const spec = ROAD[r.type] || ROAD[8];
  let w = spec[0];
  if (r.lanes) w = Math.max(r.type >= 10 ? 2 : 3, r.lanes * 3.3 + (r.type <= 3 ? 1.5 : 0.6));
  if (r.flags & 1) w = Math.min(w, 7);
  return w;
}
// tayl ichidagi eng yaqin haydaladigan yo'l nuqtasi (tayl koordinatasida)
function nearestRoadPt(t, x, z, maxD) {
  let best = null, bd = maxD;
  for (const r of t.roads) {
    if (r.type > 9 || (r.flags & 4)) continue; const p = r.pts;
    for (let i = 0; i < p.length - 2; i += 2) {
      const ax = p[i], az = p[i + 1], vx = p[i + 2] - ax, vz = p[i + 3] - az, L2 = vx * vx + vz * vz; if (L2 < 1e-4) continue;
      let u = ((x - ax) * vx + (z - az) * vz) / L2; u = Math.max(0, Math.min(1, u));
      const qx = ax + vx * u, qz = az + vz * u, d = Math.hypot(x - qx, z - qz);
      if (d < bd) { bd = d; const L = Math.sqrt(L2); best = { x: qx, z: qz, d, dx: vx / L, dz: vz / L, w: roadWidth(r), oneway: r.oneway, max: r.maxspeed, type: r.type }; }
    }
  }
  if (best && best.oneway === -1) { best.dx = -best.dx; best.dz = -best.dz; best.oneway = 1; }
  return best;
}
function onRoad(t, x, z, pad) { const r = nearestRoadPt(t, x, z, 20); return !!r && r.d < r.w / 2 + pad; }
function offsetLine(pts, off) {
  const n = pts.length / 2, o = new Float32Array(pts.length);
  for (let i = 0; i < n; i++) {
    const px = pts[Math.max(0, i - 1) * 2], pz = pts[Math.max(0, i - 1) * 2 + 1], qx = pts[Math.min(n - 1, i + 1) * 2], qz = pts[Math.min(n - 1, i + 1) * 2 + 1];
    let dx = qx - px, dz = qz - pz; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    o[i * 2] = pts[i * 2] - dz * off; o[i * 2 + 1] = pts[i * 2 + 1] + dx * off;
  }
  return o;
}
function shelter(geo, x, z, ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const at = (u, v) => [x + c * u + s * v, z - s * u + c * v];
  for (const u of [-1.6, 1.6]) { const [px, pz] = at(u, 0.6); box(geo, px, 1.25, pz, 0.1, 2.5, 0.1, C('#5b6470')); }
  const [rx2, rz2] = at(0, 0.2); box(geo, rx2, 2.55, rz2, Math.abs(c) * 3.6 + Math.abs(s) * 1.6, 0.1, Math.abs(s) * 3.6 + Math.abs(c) * 1.6, C('#3e7cb1'));
  const [bx, bz] = at(0, 0.6); box(geo, bx, 0.45, bz, Math.abs(c) * 2.8 + Math.abs(s) * 0.4, 0.08, Math.abs(s) * 2.8 + Math.abs(c) * 0.4, C('#8a6a4a'));
}

function buildTile(t, names) {
  const group = new THREE.Group();
  group.position.set(t.cx, 0, t.cz);
  const flat = new Geo(), roads = new Geo(), marks = new Geo(), bld = new Geo(), lights = new Geo(), roofs = new Geo(), walls = [0, 1, 2, 3, 4, 5, 6].map(() => new Geo(true));
  // hududlar
  for (const a of t.areas) { const col = ACOL[a.kind]; if (col) addPolygon(flat, orient(a.ring, false), a.holes, a.kind === 3 ? 0.03 : 0.02, col); }
  // ariq va temir yo'l
  for (const l of t.lines) { const col = lineCol[l.kind]; if (!col) continue; const w = l.kind === 11 ? 14 : l.kind === 12 ? 8 : l.kind > 12 ? 3 : 2.6; ribbon(flat, l.pts, w, 0.04, col); }
  // yo'llar
  const segs = [], walks = [];
  for (const r of t.roads) {
    if (r.flags & 4) continue; // tunnel — yer ostida
    const spec = ROAD[r.type] || ROAD[8];
    const w = roadWidth(r);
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
    // piyoda yo'laklari: trotuarlar (katta ko'chalar chetida) va piyoda yo'llari
    if (r.type === 10 || r.type === 11) walks.push({ pts: r.pts, cx: t.cx, cz: t.cz });
    else if (r.type >= 3 && r.type <= 6 && !(r.flags & 2)) { walks.push({ pts: offsetLine(r.pts, w / 2 + 1.6), cx: t.cx, cz: t.cz }); walks.push({ pts: offsetLine(r.pts, -(w / 2 + 1.6)), cx: t.cx, cz: t.cz }); }
  }
  // binolar
  for (const b of t.buildings) {
    const ring = orient(b.ring, false);
    const n = ring.length / 2;
    let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += ring[i * 2]; cz += ring[i * 2 + 1]; } cx = cx / n + t.cx; cz = cz / n + t.cz;
    const hsh = hash2(cx, cz);
    const lm = b.name !== 0xFFFF ? landmark(names[b.name]) : null;
    const zn = zoneAt(cx, cz);
    let st = lm && lm.style !== undefined ? lm.style : styleOf(b);
    if (zn && zn.glass && !lm && b.h > 20 && st !== 3) st = 2;
    const pal = (zn && zn.pal && zn.pal[st]) || PAL[st];
    if (st === 0 && !lm) st = [0, 0, 5, 6][(hsh >>> 3) % 4]; // panel uylari har xil fasadda
    const col = b.wall >= 0 ? hx(b.wall) : lm && lm.wall ? hx(lm.wall) : pal[hsh % pal.length];
    if (lm && lm.roof && b.roof < 0) b.roof = new THREE.Color(lm.roof).getHex(THREE.SRGBColorSpace);
    const y0 = b.minh || 0, y1 = Math.max(y0 + 0.5, b.h);
    const floorH = b.levels ? Math.max(2.6, Math.min(5, (y1 - y0) / b.levels)) : (st === 3 ? 6 : st === 2 ? 3.8 : 3.0);
    const bay = st === 2 ? 2.4 : st === 3 ? 6 : st === 1 ? 3.6 : 3.2;
    const shop = (b.kind === 3 || (y1 >= 12 && st !== 2 && (hsh >>> 9) % 3 === 0)) && y0 < 1 && y1 > 7;
    if (b.kind !== 10 && shop) {
      const ac = ACCENT[(hsh >>> 12) % ACCENT.length], sy = Math.min(4.2, floorH * 1.2);
      addWalls(walls[4], ring, y0, sy, ac, sy, bay * 1.6); addWalls(walls[st], ring, sy, y1, col, floorH, bay);
      for (const h of b.holes) addWalls(walls[st], orient(h, true), y0, y1, col, floorH, bay);
    } else if (b.kind !== 10) {
      addWalls(walls[st], ring, y0, y1, col, floorH, bay);
      for (const h of b.holes) addWalls(walls[st], orient(h, true), y0, y1, col, floorH, bay);
    }
    const small = y1 <= 8 && (b.kind === 1 || b.kind === 0 || b.kind === 9) && n === 4 && !b.holes.length;
    if (b.roofShape === 4 || b.roofShape === 5) {
      const rc = b.roof >= 0 ? hx(b.roof) : (b.kind === 8 ? hx('#3f8fbf') : FLAT_ROOF[0]);
      addPolygon(roofs, ring, b.holes, y1, rc); dome(roofs, ring, y1, rc, b.roofShape === 5);
    } else if (small && (b.roofShape === 0 || b.roofShape === 2 || b.roofShape === 1)) {
      const tin = (zn && zn.tin) || TIN;
      const rc = b.roof >= 0 ? hx(b.roof) : tin[(hsh >>> 4) % tin.length];
      const sh = Math.min(Math.hypot(ring[2] - ring[0], ring[3] - ring[1]), Math.hypot(ring[4] - ring[2], ring[5] - ring[3]));
      hipRoof(roofs, ring, y1, Math.min(2.2, Math.max(0.8, sh * 0.28)), rc);
    } else {
      // pastak hovli uylari ko'pincha rangli tunuka bilan yopilgan
      const area = Math.abs(signedArea(ring));
      let ext = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; ext = Math.max(ext, Math.hypot(ring[j * 2] - ring[i * 2], ring[j * 2 + 1] - ring[i * 2 + 1])); }
      const lowHouse = y1 <= 9 && (b.kind === 0 || b.kind === 1) && area > 40 && area < 450 && ext < 32 && (hsh >>> 6) % 10 < 7; // garaj qatorlari — yo'q
      const rc = b.roof >= 0 ? hx(b.roof) : lowHouse ? ((zn && zn.tin) || TIN)[(hsh >>> 4) % ((zn && zn.tin) || TIN).length] : FLAT_ROOF[(hsh >>> 4) % FLAT_ROOF.length];
      addPolygon(roofs, ring, b.holes, y1, rc);
    }
  }
  // ---- Toshkent ko'chalari: yo'l bo'yida chinor qatorlari, gazon tasmasi, chiroq ustunlari ----
  const BC = 24, bgrid = new Map();
  for (const b of t.buildings) {
    const r = b.ring; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); }
    for (let i = Math.floor(x0 / BC); i <= Math.floor(x1 / BC); i++) for (let k = Math.floor(z0 / BC); k <= Math.floor(z1 / BC); k++) { const key = i * 4099 + k; let a = bgrid.get(key); if (!a) bgrid.set(key, (a = [])); a.push(r); }
  }
  const inBuilding = (x, z, pad = 1.5) => {
    for (const [ox, oz] of [[0, 0], [pad, 0], [-pad, 0], [0, pad], [0, -pad]]) {
      const px = x + ox, pz = z + oz, list = bgrid.get(Math.floor(px / BC) * 4099 + Math.floor(pz / BC)); if (!list) continue;
      for (const r of list) { let inside = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i], zi = r[i + 1], xj = r[j], zj = r[j + 1]; if ((zi > pz) !== (zj > pz) && px < (xj - xi) * (pz - zi) / (zj - zi) + xi) inside = !inside; } if (inside) return true; }
    }
    return false;
  };
  const streetTrees = [], lampPosts = [];
  const GRASS = C('#8db36a');
  for (const r of t.roads) {
    if (r.type < 2 || r.type > 6 || (r.flags & 7)) continue; // bog'lovchi, ko'prik, tunnel — yo'q
    const w = roadWidth(r), n = r.pts.length / 2, p = r.pts;
    let total = 0; for (let i = 0; i < n - 1; i++) total += Math.hypot(p[i * 2 + 2] - p[i * 2], p[i * 2 + 3] - p[i * 2 + 1]);
    if (total < 25) continue;
    if (r.type <= 5) for (const k of [1, -1]) ribbon(flat, offsetLine(p, k * (w / 2 + 2.6)), 3.0, 0.035, GRASS);
    const step = r.type <= 4 ? 9 : 12, offT = w / 2 + 2.6, offL = w / 2 + 0.6, lampStep = 34;
    let s0 = (hash2(p[0], p[1]) % 7), sl = 10, run = 0;
    for (let i = 0; i < n - 1; i++) {
      const ax = p[i * 2], az = p[i * 2 + 1], bx = p[i * 2 + 2], bz = p[i * 2 + 3], L = Math.hypot(bx - ax, bz - az); if (L < 0.5) continue;
      const dx = (bx - ax) / L, dz = (bz - az) / L, rx = -dz, rz = dx;
      for (; s0 < L; s0 += step) {
        const along = run + s0; if (along < 11 || along > total - 11) continue; // chorrahalar yaqinida yo'q
        const x = ax + dx * s0, z = az + dz * s0;
        for (const k of [1, -1]) { const tx = x + rx * offT * k, tz = z + rz * offT * k; if (!onRoad(t, tx, tz, 1.2) && !inBuilding(tx, tz)) streetTrees.push({ x: tx, z: tz }); }
      }
      s0 -= L;
      if (r.type <= 4) for (; sl < L; sl += lampStep) {
        const along = run + sl; if (along < 8 || along > total - 8) continue;
        const x = ax + dx * sl, z = az + dz * sl;
        for (const k of [1, -1]) { const lx = x + rx * offL * k, lz = z + rz * offL * k; if (!inBuilding(lx, lz, 0.5)) lampPosts.push([lx, lz, -rx * k, -rz * k]); }
      }
      sl -= L; run += L;
    }
  }
  if (lampPosts.length) {
    const poleM = new THREE.InstancedMesh(unitBox, matPole, lampPosts.length), headM = new THREE.InstancedMesh(unitBox, matLampHead, lampPosts.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
    lampPosts.forEach(([x, z, nx, nz], i) => {
      m.compose(ps.set(x, 4.25, z), q, sc.set(0.11, 8.5, 0.11)); poleM.setMatrixAt(i, m);
      q.setFromAxisAngle(_up, Math.atan2(nx, nz)); m.compose(ps.set(x + nx * 1.1, 8.4, z + nz * 1.1), q, sc.set(0.35, 0.16, 2.2)); headM.setMatrixAt(i, m); q.identity();
    });
    group.add(poleM, headM);
  }
  // nuqtalar: svetofor, daraxt, belgilar
  const trees = t.points.filter((p) => p.kind === 6 && !onRoad(t, p.x, p.z, 1.2)).concat(streetTrees);
  const signals = t.points.filter((p) => p.kind === 1 || p.kind === 2 || p.kind === 3 || p.kind === 9);
  const sigList = [];
  if (trees.length) {
    const crown = new THREE.InstancedMesh(coneGeo, matTree, trees.length), trunk = new THREE.InstancedMesh(trunkGeo, matTrunk, trees.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    trees.forEach((tr, i) => {
      const h = 6 + ((i * 7919) % 5);
      const rr = 2.2 + ((i * 131) % 7) * 0.25;
      m.compose(p.set(tr.x, 2.2, tr.z), q, s.set(rr, (h - 2.2) / 1.7, rr)); crown.setMatrixAt(i, m); crown.setColorAt(i, TREE_COL[(i * 37) % TREE_COL.length]);
      m.compose(p.set(tr.x, 0, tr.z), q, s.set(1.3, 2.6, 1.3)); trunk.setMatrixAt(i, m);
    });
    crown.instanceColor.needsUpdate = true;
    group.add(crown, trunk);
  }
  // svetofor, belgi, radar, bekat: OSM nuqtasi ko'pincha yo'l o'rtasida turadi — ustunni yo'l chetiga chiqaramiz
  const poleList = [], cams = [];
  for (const sg of signals.concat(t.points.filter((p) => p.kind === 5))) {
    const rd = nearestRoadPt(t, sg.x, sg.z, 16);
    const onIt = rd && rd.d < rd.w / 2 + 1.2;
    const fx = rd ? rd.dx : 0, fz = rd ? rd.dz : 1, rx = -fz, rz = fx; // +yo'nalish va uning o'ng tomoni
    const edge = rd ? rd.w / 2 + 0.9 : 0;
    const side = (k) => onIt ? { x: rd.x + rx * edge * k, z: rd.z + rz * edge * k } : { x: sg.x, z: sg.z };
    if (sg.kind === 1) {
      // ikki tomonlama yo'lda ikkala tomonda, bir tomonlamada harakat yo'nalishining o'ng tomonida
      const ks = !onIt ? [0] : rd.oneway === 1 ? [1] : rd.oneway === -1 ? [-1] : [1, -1];
      for (const k of ks) {
        const ps = k ? side(k) : { x: sg.x, z: sg.z };
        poleList.push([ps.x, ps.z, 4.4]);
        box(bld, ps.x, 4.6, ps.z, 0.5, 1.2, 0.5, C('#23272e'));
        sigList.push({ x: sg.x + t.cx, z: sg.z + t.cz, lx: ps.x, lz: ps.z, axis: rd ? axisOfDir(rd.dx, rd.dz) : roadAxisNear(t, sg.x, sg.z), off: sigOffset(sg.x + t.cx, sg.z + t.cz) });
      }
    } else if (sg.kind === 2 || sg.kind === 3) {
      const ps = side(1); poleList.push([ps.x, ps.z, 2.6]);
      if (sg.kind === 2) box(lights, ps.x, 2.7, ps.z, 0.8, 0.8, 0.06, C('#d62f2f')); else box(lights, ps.x, 2.7, ps.z, 0.85, 0.75, 0.06, C('#f4f4f2'));
    } else if (sg.kind === 9) {
      const k = (hash2(sg.x, sg.z) & 1) && rd && !rd.oneway ? -1 : 1;
      const ps = side(k); poleList.push([ps.x, ps.z, 5.2]);
      box(bld, ps.x, 5.4, ps.z, 0.45, 0.32, 0.7, C('#20242a')); box(lights, ps.x, 5.4, ps.z, 0.12, 0.12, 0.74, C('#ff4d4d'));
      const lim = sg.extra || (rd && rd.max) || (rd && rd.type <= 2 ? 80 : 60);
      cams.push({ x: sg.x + t.cx, z: sg.z + t.cz, lim, dx: rd ? rd.dx * k : 0, dz: rd ? rd.dz * k : 0 });
    } else if (sg.kind === 5 && onIt) { // avtobus bekati: soyabon + o'rindiq
      const e2 = rd.w / 2 + 2.4, bx = rd.x + rx * e2, bz = rd.z + rz * e2;
      const ang = Math.atan2(fx, fz);
      shelter(bld, bx, bz, ang);
    }
  }
  if (poleList.length) {
    const poles = new THREE.InstancedMesh(unitBox, matPole, poleList.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    poleList.forEach(([x, z, h], i) => { m.compose(p.set(x, h / 2, z), q, s.set(0.16, h, 0.16)); poles.setMatrixAt(i, m); });
    group.add(poles);
  }
  // piyodalar o'tish joyi (zebra)
  for (const cr of t.points) {
    if (cr.kind !== 4) continue;
    const rd = nearestRoadPt(t, cr.x, cr.z, 6); if (!rd || rd.type > 9) continue;
    const fx = rd.dx, fz = rd.dz, rx = -fz, rz = fx, y = 0.09;
    for (let o = -rd.w / 2 + 0.6; o <= rd.w / 2 - 0.5; o += 1.1) {
      const cx2 = rd.x + rx * o, cz2 = rd.z + rz * o;
      ribbon(marks, [cx2 - fx * 1.6, cz2 - fz * 1.6, cx2 + fx * 1.6, cz2 + fz * 1.6], 0.55, y, WHITE);
    }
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
  group.userData.cams = cams;
  group.userData.walks = walks;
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
const gltf = new GLTFLoader(); gltf.setMeshoptDecoder(MeshoptDecoder);
const life = new Life({ scene, loader: gltf, isMobile });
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
      life.removeTile(key);
      if (rec.group) { scene.remove(rec.group); rec.group.traverse((o) => { if (o.isMesh && o.geometry !== unitBox && o.geometry !== coneGeo && o.geometry !== trunkGeo) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); }
      tiles.delete(key); queue = queue.filter((q) => q.key !== key);
    }
  }
}
function buildReady(budgetMs) {
  const t0 = performance.now();
  const ready = [...tiles.entries()].filter(([, r]) => r.state === 'ready');
  ready.sort((a, b) => Math.hypot(a[1].data.cx - cam.target.x, a[1].data.cz - cam.target.z) - Math.hypot(b[1].data.cx - cam.target.x, b[1].data.cz - cam.target.z));
  for (const [key, rec] of ready) {
    rec.group = buildTile(rec.data, names); rec.data = null; rec.state = 'shown'; scene.add(rec.group);
    life.addTile(key, rec.group.userData.segs, rec.group.userData.walks);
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
  const focus = drive.on ? { x: drive.x, z: drive.z } : cam.target;
  life.update(dt, focus, drive.on || cam.dist < 700, { player: drive.on ? { x: drive.x, z: drive.z } : null, signalAhead, ground: drive.on || cam.dist < 280, time: simTime });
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
  toast: document.getElementById('toast'), cam: document.getElementById('camAhead'), car: document.getElementById('carPick'), flash: document.getElementById('flash'),
};
function flash() { const f = dhud.flash; if (!f) return; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
const WB = 2.75, MAXV = 150 / 3.6, REV = -18 / 3.6, CAR_R = 1.05;
const fwd = (h) => [Math.sin(h), -Math.cos(h)]; // h=0 — shimolga (-z)

// o'yinchi mashinasi — O'zbekistonda ko'p uchraydigan modellar (Sketchfab, CC BY 4.0; CREDITS.txt)
const CARS = [
  { id: 'cobalt', name: 'Cobalt', url: 'cobalt/cobalt.glb' }, { id: 'gentra', name: 'Gentra', url: 'gentra/gentra.glb' },
  { id: 'nexia', name: 'Nexia 3', url: 'nexia/nexia.glb' }, { id: 'spark', name: 'Spark', url: 'spark/spark.glb' },
  { id: 'matiz', name: 'Matiz', url: 'matiz/matiz.glb' }, { id: 'onix', name: 'Onix', url: 'onix/onix.glb' },
  { id: 'malibu', name: 'Malibu', url: 'malibu/malibu.glb' },
];
let carIdx = 0; try { const v = +localStorage.getItem('chq_city_car'); if (v >= 0 && v < CARS.length) carIdx = v; } catch {}
const carHolder = new THREE.Group(); scene.add(carHolder); carHolder.visible = false;
const placeholder = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.4, 4.5), new THREE.MeshLambertMaterial({ color: '#f2f4f7' }));
placeholder.position.y = 0.75; carHolder.add(placeholder);
let wheels = [];
const carCache = new Map();
function loadCarModel() {
  const spec = CARS[carIdx]; if (dhud.car) dhud.car.textContent = '🚘 ' + spec.name;
  const show = (wrap) => { carHolder.clear(); carHolder.add(wrap); drive.model = wrap; wheels = wrap.userData.wheels || []; };
  if (carCache.has(spec.id)) { show(carCache.get(spec.id)); return; }
  carHolder.clear(); carHolder.add(placeholder);
  gltf.load(new URL('../../sim/models/vehicles/' + spec.url, import.meta.url).href, (g) => {
    const car = g.scene, box = new THREE.Box3().setFromObject(car), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const wrap = new THREE.Group(); car.position.set(-c.x, -box.min.y, -c.z); wrap.add(car);
    if (size.x > size.z) wrap.rotation.y = Math.PI / 2; // uzun tomoni z bo'ylab
    const ws = [];
    car.traverse((o) => {
      if (/^wheel[_ ]?(fl|fr|rl|rr|lf|rf|lb|rb)\b/i.test(o.name)) ws.push(o);
      if (!o.isMesh || !o.material) return;
      const m = o.material.clone(); o.material = m;
      if (/primary|realistic_car_paint|carpaint|car_paint/i.test(m.name)) { m.color = new THREE.Color('#f4f5f7'); m.metalness = 0.35; m.roughness = 0.3; }
      if (m.transmission) { m.transmission = 0; m.transparent = true; m.opacity = 0.5; }
      if (/rear_light|lightred|redglass|rear_lamp/i.test(m.name)) { m.emissive = new THREE.Color('#ff2a1a'); m.emissiveIntensity = 1.2; }
      if (/front_light|lightwarm|lightcold|clearglass/i.test(m.name)) { m.emissive = new THREE.Color('#fff1cc'); m.emissiveIntensity = 1.2; }
    });
    wrap.userData.wheels = ws; carCache.set(spec.id, wrap);
    if (CARS[carIdx].id === spec.id) show(wrap);
  }, undefined, () => {});
}
function nextCar() { carIdx = (carIdx + 1) % CARS.length; try { localStorage.setItem('chq_city_car', carIdx); } catch {} loadCarModel(); }

function toast(text, bad = true) {
  dhud.toast.textContent = text; dhud.toast.className = 'toast show' + (bad ? ' bad' : '');
  clearTimeout(toast._t); toast._t = setTimeout(() => (dhud.toast.className = 'toast'), 3200);
}
function fine(rule, pts, text) {
  drive.lastBy = drive.lastBy || {};
  if (simTime - (drive.lastBy[rule] ?? -99) < 2) return;
  drive.lastBy[rule] = simTime; drive.lastFine = simTime; drive.points += pts; drive.fines.push({ rule, pts, text, t: simTime });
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
  loadCarModel();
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
  for (const s of [1.3, -1.3]) {
    const o = life.collide(nx + fx * s, nz + fz * s, 0.95);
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
  // radar (tezlik kamerasi): yonidan o'tganda tezlik chegarasidan +10 km/soat ortiq bo'lsa — jarima
  let camAhead = null;
  for (const rec of tiles.values()) {
    const cams = rec.group && rec.group.userData.cams; if (!cams || !cams.length) continue;
    for (const c of cams) {
      const dx = c.x - drive.x, dz = c.z - drive.z; if (dx * dx + dz * dz > 250 * 250) continue;
      const along = dx * fx + dz * fz, side = Math.abs(dx * -fz + dz * fx);
      if (side > 16) continue;
      if (c.dx || c.dz) { if (c.dx * fx + c.dz * fz < 0.3) continue; } // kamera boshqa yo'nalishga qaragan
      if (along > 0 && (!camAhead || along < camAhead.d)) camAhead = { d: along, c };
      const prev = drive.passed.get(c); drive.passed.set(c, along);
      if (prev !== undefined && prev > 0 && along <= 0 && drive.v > 0) {
        if (kmh > c.lim + 10) { flash(); fine('radar', 5, `📷 Radar: ${Math.round(kmh)} km/soat (chegara ${c.lim})`); }
        else toast(`📷 Radar: ${Math.round(kmh)} km/soat — qoidaga muvofiq`, false);
      }
    }
  }
  if (dhud.cam) { if (camAhead && camAhead.d < 220) { dhud.cam.hidden = false; dhud.cam.querySelector('b').textContent = Math.round(camAhead.d) + ' m · ' + camAhead.c.lim; } else dhud.cam.hidden = true; }
  if (drive.passed.size > 400) drive.passed.clear();
}
function signalAhead(x, z, fx, fz, maxD) {
  let best = null; const axis = axisOfDir(fx, fz);
  const ti = Math.floor(x / TILE), tk = Math.floor(z / TILE);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const rec = tiles.get((ti + a) + ',' + (tk + b)); const sigs = rec && rec.group && rec.group.userData.sigs; if (!sigs) continue;
    for (const sg of sigs) {
      if (sg.axis !== axis) continue;
      const dx = sg.x - x, dz = sg.z - z, along = dx * fx + dz * fz; if (along < 1 || along > maxD) continue;
      const side = Math.abs(dx * -fz + dz * fx); if (side > 9) continue;
      if (!best || along < best.d) best = { d: along, sg };
    }
  }
  if (best) best.state = sigState(best.sg, simTime);
  return best;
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
if (dhud.car) dhud.car.onclick = nextCar;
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
window.__city = { life, drive, cam, tiles }; // tekshiruv uchun
