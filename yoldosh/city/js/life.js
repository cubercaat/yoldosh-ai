// Chorraha — Toshkent 3D: shahar hayoti. Yo'llarda mashinalar (O'zbekistonda ko'p uchraydigan modellar) va
// piyodalar. Hammasi InstancedMesh bilan chiziladi: mashina turi x material = bitta chizish chaqiruvi.
//
// Mashina modellari (yoldosh/sim/models/vehicles/*/CREDITS.txt — Sketchfab, CC BY 4.0).
// Yo'llar grafi tayllardagi ko'cha bo'laklaridan yig'iladi: bo'lak uchlari bir nuqtada bo'lsa — ulangan.
import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/three/addons/utils/BufferGeometryUtils.js';

const MODELS = [ // url, ulushi (shaharda qanchalik ko'p), faqat kompyuterda
  { id: 'matiz', url: 'matiz/matiz.ai.glb', w: 5 },
  { id: 'cobalt', url: 'cobalt/cobalt.ai.glb', w: 6 },
  { id: 'spark', url: 'spark/spark.ai.glb', w: 4, desk: true },
  { id: 'gentra', url: 'gentra/gentra.ai.glb', w: 5, desk: true },
  { id: 'onix', url: 'onix/onix.ai.glb', w: 3, desk: true },
  { id: 'isuzu', url: 'isuzu/isuzu.glb', w: 0.6, desk: true, bus: true },
];
// Toshkent ko'chalaridagi ranglar: oq ko'pchilik, keyin kumush, qora, kulrang
const PAINT = [['#f4f5f7', 46], ['#c9ccd1', 14], ['#1b1d21', 12], ['#7d8288', 9], ['#2c4f8a', 4], ['#8a1f23', 3], ['#d8cbb0', 4], ['#3a5a40', 2], ['#5c3a2e', 2], ['#e9e3d6', 4]]
  .flatMap(([c, n]) => Array(n).fill(c)).map((c) => new THREE.Color(c));
const SHIRT = ['#2f3e56', '#e9e6df', '#7a1f2b', '#3d6b4f', '#1f1f22', '#c8a46a', '#5a6f8f', '#8c8f94', '#b9463b', '#d9cfb8', '#2b5d7a', '#6a4a7a'].map((c) => new THREE.Color(c));
const PANTS = ['#26292f', '#2f3c55', '#3b3f45', '#4a3d30', '#1d2433', '#5b5f66'].map((c) => new THREE.Color(c));
const SKIN = ['#e0b994', '#c9996f', '#f0cdaa', '#b98760', '#d6a880'].map((c) => new THREE.Color(c));

// yo'l turi -> [mashina zichligi, tezlik km/soat]
const ROADW = { 1: [9, 90], 2: [8, 70], 3: [7, 60], 4: [5, 60], 5: [3, 50], 6: [1, 40], 7: [0.25, 20], 8: [1.4, 40], 9: [0.2, 20] };
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];

// ---------- model -> material bo'yicha birlashtirilgan geometriyalar ----------
function toFloat(attr, n) {
  const a = new Float32Array(attr.count * n);
  for (let i = 0; i < attr.count; i++) { a[i * n] = attr.getX(i); if (n > 1) a[i * n + 1] = attr.getY(i); if (n > 2) a[i * n + 2] = attr.getZ(i); }
  return a;
}
function bakeGeo(geo, mtx, group) {
  const src = geo;
  const g = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(toFloat(src.attributes.position, 3), 3);
  g.setAttribute('position', pos);
  if (src.attributes.normal) g.setAttribute('normal', new THREE.BufferAttribute(toFloat(src.attributes.normal, 3), 3));
  g.setAttribute('uv', src.attributes.uv ? new THREE.BufferAttribute(toFloat(src.attributes.uv, 2), 2) : new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
  const uv1 = src.attributes.uv1 || src.attributes.uv2;
  g.setAttribute('uv1', uv1 ? new THREE.BufferAttribute(toFloat(uv1, 2), 2) : g.attributes.uv.clone()); // ba'zi teksturalar 2-UV kanalida
  if (src.index) {
    let idx = Array.from(src.index.array);
    if (group) idx = idx.slice(group.start, group.start + group.count);
    g.setIndex(idx);
  } else {
    const a = group ? group.start : 0, b = group ? group.start + group.count : pos.count;
    const idx = []; for (let i = a; i < b; i++) idx.push(i); g.setIndex(idx);
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  g.applyMatrix4(mtx);
  return g;
}
const PAINT_RE = /paint|primary|carpaint|^body$|^doors$/i;
function tuneMaterial(m) {
  m = m.clone();
  if (m.transmission) { m.transmission = 0; m.transparent = true; m.opacity = Math.min(m.opacity ?? 1, 0.55); }
  if (m.isMeshStandardMaterial) { m.metalness = Math.min(m.metalness ?? 0, 0.55); m.envMapIntensity = 0.9; }
  const paint = PAINT_RE.test(m.name || '');
  if (paint) { m.map = null; m.color = new THREE.Color('#ffffff'); if (m.isMeshStandardMaterial) { m.metalness = 0.15; m.roughness = 0.42; m.envMapIntensity = 0.7; } }
  if (/rear.*light|redglass|rear_lamp|brake_light|lightred/i.test(m.name || '')) { m.emissive = new THREE.Color('#ff2a1a'); m.emissiveIntensity = 0.5; }
  return { m, paint };
}
async function bakeModel(loader, url) {
  const gltf = await loader.loadAsync(url);
  const root = gltf.scene; root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const shift = new THREE.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z);
  const byMat = new Map();
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    const mtx = new THREE.Matrix4().multiplyMatrices(shift, o.matrixWorld);
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const groups = Array.isArray(o.material) && o.geometry.groups.length ? o.geometry.groups : [null];
    groups.forEach((gr) => {
      const mat = gr ? mats[gr.materialIndex] : mats[0]; if (!mat) return;
      let rec = byMat.get(mat.uuid); if (!rec) byMat.set(mat.uuid, (rec = { mat, geos: [] }));
      try { rec.geos.push(bakeGeo(o.geometry, mtx, gr)); } catch { /* buzuq bo'lak — o'tkazib yuboramiz */ }
    });
  });
  const parts = [];
  for (const { mat, geos } of byMat.values()) {
    if (!geos.length) continue;
    const g = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (!g) continue;
    const { m, paint } = tuneMaterial(mat);
    parts.push({ geo: g, mat: m, paint });
  }
  return { parts, len: size.z, width: size.x };
}

// ---------- uzoqdagi va hali yuklanmagan mashinalar uchun oddiy model ----------
function proxyCarGeo(len = 4.4, wid = 1.8) {
  const body = new THREE.BoxGeometry(wid, 0.75, len); body.translate(0, 0.62, 0);
  const cab = new THREE.BoxGeometry(wid * 0.86, 0.6, len * 0.48); cab.translate(0, 1.27, -len * 0.04);
  const g = mergeGeometries([body.toNonIndexed(), cab.toNonIndexed()]);
  return g;
}

// ---------- piyoda: tana (ko'ylak), bosh (teri), ikki oyoq (shim) ----------
function personGeos() {
  const torso = new THREE.CylinderGeometry(0.2, 0.23, 0.62, 8); torso.translate(0, 1.22, 0);
  const armL = new THREE.BoxGeometry(0.11, 0.58, 0.12); armL.translate(-0.27, 1.2, 0);
  const armR = armL.clone(); armR.translate(0.54, 0, 0);
  const upper = mergeGeometries([torso.toNonIndexed(), armL.toNonIndexed(), armR.toNonIndexed()]);
  const head = new THREE.SphereGeometry(0.13, 10, 8); head.translate(0, 1.67, 0);
  const leg = new THREE.BoxGeometry(0.15, 0.9, 0.17); leg.translate(0, -0.45, 0); // son bo'g'imidan pastga
  return { upper, head, leg };
}

export class Life {
  constructor({ scene, loader, isMobile }) {
    this.scene = scene; this.loader = loader; this.isMobile = isMobile;
    this.maxCars = isMobile ? 22 : 46;
    this.maxPeople = isMobile ? 28 : 60;
    this.nearModel = isMobile ? 70 : 120;          // shu masofagacha haqiqiy model, undan keyin oddiy
    this.nodes = new Map();                         // "x,z" -> [{seg, end}]
    this.segs = new Map();                          // id -> seg
    this.byTile = new Map();                        // tile key -> [seg ids]
    this.walks = new Map();                         // tile key -> [walk paths]
    this.cars = []; this.people = [];
    this.models = []; this.nextId = 1;
    const proxyMat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    this.proxy = new THREE.InstancedMesh(proxyCarGeo(), proxyMat, this.maxCars); this.proxy.count = 0;
    this.proxy.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.maxCars * 3), 3);
    this.proxy.frustumCulled = false; scene.add(this.proxy);
    const pg = personGeos(), pm = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    const mk = (g, n) => { const m = new THREE.InstancedMesh(g, pm, n); m.count = 0; m.frustumCulled = false; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); scene.add(m); return m; };
    this.pUpper = mk(pg.upper, this.maxPeople); this.pHead = mk(pg.head, this.maxPeople);
    this.pLegL = mk(pg.leg, this.maxPeople); this.pLegR = mk(pg.leg, this.maxPeople);
    this.models = MODELS.filter((m) => !(isMobile && m.desk));
    this.weights = this.models.map((m) => m.w);
    this.models.forEach((m) => { m.ready = false; m.meshes = []; m.count = 0; });
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(1, 1, 1); this._p = new THREE.Vector3(); this._e = new THREE.Euler();
    this.loadModels();
  }

  async loadModels() {
    for (const m of this.models) {
      try {
        const baked = await bakeModel(this.loader, new URL('../../sim/models/vehicles/' + m.url, import.meta.url).href);
        m.len = baked.len; m.width = baked.width;
        m.meshes = baked.parts.map((p) => {
          const im = new THREE.InstancedMesh(p.geo, p.mat, this.maxCars);
          im.count = 0; im.frustumCulled = false;
          if (p.paint) im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.maxCars * 3), 3);
          this.scene.add(im); return im;
        });
        m.ready = true;
      } catch (e) { console.warn('model', m.id, e); }
    }
  }

  // ---------- yo'l grafi ----------
  nodeKey(x, z) { return Math.round(x * 2) + ',' + Math.round(z * 2); }
  addTile(key, segs, walks) {
    if (this.byTile.has(key)) return;
    const ids = [];
    for (const s of segs) {
      if (!ROADW[s.type]) continue;
      const n = s.pts.length / 2; if (n < 2) continue;
      const pts = new Float32Array(s.pts.length);
      for (let i = 0; i < n; i++) { pts[i * 2] = s.pts[i * 2] + s.cx; pts[i * 2 + 1] = s.pts[i * 2 + 1] + s.cz; }
      const cum = new Float32Array(n); for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
      const len = cum[n - 1]; if (len < 1) continue;
      const id = this.nextId++;
      const seg = { id, pts, cum, len, type: s.type, oneway: s.oneway, w: s.w, lanes: s.lanes || 0, limit: s.max || ROADW[s.type][1], tile: key,
        a: this.nodeKey(pts[0], pts[1]), b: this.nodeKey(pts[(n - 1) * 2], pts[(n - 1) * 2 + 1]) };
      this.segs.set(id, seg); ids.push(id);
      for (const [k, end] of [[seg.a, 0], [seg.b, 1]]) { let l = this.nodes.get(k); if (!l) this.nodes.set(k, (l = [])); l.push({ seg: id, end }); }
    }
    this.byTile.set(key, ids);
    const wl = [];
    for (const w of walks) {
      const n = w.pts.length / 2; if (n < 2) continue;
      const pts = new Float32Array(w.pts.length);
      for (let i = 0; i < n; i++) { pts[i * 2] = w.pts[i * 2] + w.cx; pts[i * 2 + 1] = w.pts[i * 2 + 1] + w.cz; }
      const cum = new Float32Array(n); for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
      if (cum[n - 1] > 8) wl.push({ pts, cum, len: cum[n - 1] });
    }
    this.walks.set(key, wl);
  }
  removeTile(key) {
    const ids = this.byTile.get(key); if (!ids) return;
    for (const id of ids) {
      const s = this.segs.get(id); if (!s) continue;
      for (const k of [s.a, s.b]) { const l = this.nodes.get(k); if (!l) continue; const f = l.filter((e) => e.seg !== id); if (f.length) this.nodes.set(k, f); else this.nodes.delete(k); }
      this.segs.delete(id);
    }
    this.byTile.delete(key); this.walks.delete(key);
    this.cars = this.cars.filter((c) => this.segs.has(c.seg));
    this.people = this.people.filter((p) => p.tile !== key);
  }

  // polyline bo'yicha s masofadagi nuqta va yo'nalish
  sample(seg, s, out) {
    const { pts, cum } = seg; const n = cum.length;
    s = Math.max(0, Math.min(seg.len, s));
    let i = out.i ?? 0; if (i >= n - 1 || cum[i] > s) i = 0;
    while (i < n - 2 && cum[i + 1] < s) i++;
    out.i = i;
    const L = cum[i + 1] - cum[i] || 1, t = (s - cum[i]) / L;
    const ax = pts[i * 2], az = pts[i * 2 + 1], bx = pts[i * 2 + 2], bz = pts[i * 2 + 3];
    out.x = ax + (bx - ax) * t; out.z = az + (bz - az) * t; out.dx = (bx - ax) / L; out.dz = (bz - az) / L;
    return out;
  }

  laneOffset(seg) {
    if (seg.oneway) { const lanes = seg.lanes || (seg.w >= 9 ? 2 : 1); if (lanes < 2) return 0; const k = (Math.random() * lanes) | 0; return (k - (lanes - 1) / 2) * 3.2; }
    const lanesPerDir = Math.max(1, Math.round((seg.lanes || Math.max(2, Math.floor(seg.w / 3.3))) / 2));
    const k = (Math.random() * lanesPerDir) | 0; return Math.min(seg.w / 2 - 1.6, 1.7 + k * 3.2);
  }

  spawnCar(fx, fz) {
    // og'irlik: yo'l turi + markazga yaqinlik (tirbandlik ko'p) — fokus atrofidagi 80..360 m
    const cand = []; let tot = 0;
    for (const s of this.segs.values()) {
      const mx = s.pts[0], mz = s.pts[1], d = Math.hypot(mx - fx, mz - fz);
      if (d < 60 || d > 380) continue;
      const jam = 1 + 2.2 * Math.exp(-Math.hypot(mx, mz) / 3500);
      const wgt = ROADW[s.type][0] * jam * Math.min(1, s.len / 60);
      if (wgt <= 0) continue; tot += wgt; cand.push([s, tot]);
    }
    if (!cand.length) return;
    const r = Math.random() * tot; const s = cand.find((c) => c[1] >= r)[0];
    let dir = s.oneway === 1 ? 1 : s.oneway === -1 ? -1 : (Math.random() < 0.5 ? 1 : -1);
    let mi = 0; { let t = Math.random() * this.weights.reduce((a, b) => a + b, 0); for (; mi < this.weights.length - 1; mi++) { t -= this.weights[mi]; if (t <= 0) break; } }
    const model = this.models[mi];
    if (model.bus && s.type > 4) return; // avtobus faqat katta ko'chalarda
    const car = { seg: s.id, dir, s: Math.random() * s.len, v: 0, lane: this.laneOffset(s), model: mi, color: model.bus ? new THREE.Color('#e9e7e1') : pick(PAINT), h: 0, x: 0, z: 0, smp: {}, stopT: 0, wait: 0 };
    car.v = Math.min(s.limit, ROADW[s.type][1]) / 3.6 * rnd(0.6, 0.95);
    this.place(car, true);
    if (Math.hypot(car.x - fx, car.z - fz) < 45) return;        // ko'z oldida paydo bo'lmasin
    for (const o of this.cars) if (Math.hypot(o.x - car.x, o.z - car.z) < 9) return; // juda yaqin — qo'ymaymiz
    this.cars.push(car);
  }

  place(car, snap) {
    const seg = this.segs.get(car.seg); if (!seg) return;
    const p = this.sample(seg, car.dir > 0 ? car.s : seg.len - car.s, car.smp);
    let dx = p.dx * car.dir, dz = p.dz * car.dir;
    const rx = -dz, rz = dx; // o'ng tomon
    car.x = p.x + rx * car.lane; car.z = p.z + rz * car.lane;
    const h = Math.atan2(dx, -dz);
    if (snap) car.h = h; else { let d = h - car.h; d = Math.atan2(Math.sin(d), Math.cos(d)); car.h += d * 0.25; }
    car.fx = Math.sin(car.h); car.fz = -Math.cos(car.h);
  }

  nextSeg(car) {
    const seg = this.segs.get(car.seg);
    const endKey = car.dir > 0 ? seg.b : seg.a;
    const opts = (this.nodes.get(endKey) || []).filter((e) => e.seg !== seg.id).map((e) => {
      const s = this.segs.get(e.seg); if (!s) return null;
      const dir = e.end === 0 ? 1 : -1;               // uchidan kirsak — teskari yo'nalishda
      if ((s.oneway === 1 && dir < 0) || (s.oneway === -1 && dir > 0)) return null;
      return { s, dir, w: ROADW[s.type][0] + 0.3 };
    }).filter(Boolean);
    if (!opts.length) {
      if (!seg.oneway) { car.dir = -car.dir; car.s = 0; car.lane = this.laneOffset(seg); return true; }
      return false;
    }
    let t = Math.random() * opts.reduce((a, o) => a + o.w, 0); let o = opts[0];
    for (const x of opts) { t -= x.w; if (t <= 0) { o = x; break; } }
    car.seg = o.s.id; car.dir = o.dir; car.s = 0; car.smp = {}; car.lane = this.laneOffset(o.s);
    return true;
  }

  // ---------- har kadr ----------
  update(dt, focus, active, ctx) {
    const show = active;
    this.proxy.visible = show; this.models.forEach((m) => m.meshes.forEach((im) => (im.visible = show)));
    [this.pUpper, this.pHead, this.pLegL, this.pLegR].forEach((m) => (m.visible = show && ctx.ground));
    if (!show) return;
    const fx = focus.x, fz = focus.z;
    // tug'ilish / yo'qolish
    this.cars = this.cars.filter((c) => Math.hypot(c.x - fx, c.z - fz) < 430);
    for (let k = 0; k < 3 && this.cars.length < this.maxCars; k++) this.spawnCar(fx, fz);
    // harakat
    if (this.frozen) { this.drawCars(focus); return; }
    for (const car of this.cars) {
      const seg = this.segs.get(car.seg); if (!seg) { car.dead = true; continue; }
      let want = Math.min(seg.limit, ROADW[seg.type][1]) / 3.6 * (car.mood || (car.mood = rnd(0.75, 1)));
      // oldindagi mashina yoki o'yinchi
      let gap = 1e9;
      for (const o of this.cars) {
        if (o === car) continue;
        const dx = o.x - car.x, dz = o.z - car.z, along = dx * car.fx + dz * car.fz;
        if (along <= 0 || along > 30) continue;
        const side = Math.abs(dx * -car.fz + dz * car.fx); if (side > 1.8) continue;
        if (o.fx * car.fx + o.fz * car.fz < 0.3) continue; // qarama-qarshi yo'nalish
        gap = Math.min(gap, along);
      }
      if (ctx.player) {
        const dx = ctx.player.x - car.x, dz = ctx.player.z - car.z, along = dx * car.fx + dz * car.fz, side = Math.abs(dx * -car.fz + dz * car.fx);
        if (along > 0 && along < 30 && side < 2.2) gap = Math.min(gap, along);
      }
      // svetofor: qizil yoki sariqda to'xtash chizig'idan oldin
      const sg = ctx.signalAhead(car.x, car.z, car.fx, car.fz, 40);
      if (sg && sg.state !== 'g') {
        const stopAt = sg.d - 7; // chorraha markazidan 7 m oldin
        if (stopAt > -1 && (sg.state === 'r' || stopAt > car.v * 1.2)) gap = Math.min(gap, stopAt + 5.5);
      }
      if (gap < 1e8) want = Math.min(want, Math.max(0, (gap - 6) * 0.9));
      const acc = want > car.v ? 2.2 : -6.5;
      car.v = Math.max(0, car.v + Math.max(-Math.abs(car.v - want) / dt, Math.min(Math.abs(want - car.v) / dt, acc)) * dt);
      car.s += car.v * dt;
      if (car.s >= seg.len) { car.s -= seg.len; if (!this.nextSeg(car)) { car.dead = true; continue; } }
      this.place(car, false);
    }
    this.cars = this.cars.filter((c) => !c.dead);
    this.drawCars(focus);
    if (ctx.ground) this.updatePeople(dt, fx, fz, ctx.time); else this.pUpper.count = this.pHead.count = this.pLegL.count = this.pLegR.count = 0;
  }

  drawCars(focus) {
    const m = this._m, q = this._q, p = this._p, s = this._s, e = this._e;
    let pc = 0; this.models.forEach((md) => (md.count = 0));
    for (const car of this.cars) {
      const md = this.models[car.model];
      const near = md.ready && Math.hypot(car.x - focus.x, car.z - focus.z) < this.nearModel;
      e.set(0, Math.PI - car.h, 0); q.setFromEuler(e); p.set(car.x, 0.02, car.z);
      if (near) {
        m.compose(p, q, s.set(1, 1, 1));
        const i = md.count++;
        for (const im of md.meshes) { im.setMatrixAt(i, m); if (im.instanceColor) im.setColorAt(i, car.color); }
      } else {
        const len = md.len || 4.3;
        m.compose(p, q, s.set((md.width || 1.8) / 1.8, md.bus ? 2 : 1, len / 4.4));
        this.proxy.setMatrixAt(pc, m); this.proxy.setColorAt(pc, car.color); pc++;
      }
    }
    this.proxy.count = pc; this.proxy.instanceMatrix.needsUpdate = true; this.proxy.instanceColor.needsUpdate = true;
    for (const md of this.models) for (const im of md.meshes) { im.count = md.count; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
  }

  // o'yinchi mashinasi bilan to'qnashuv: chiqarish vektori
  collide(x, z, r) {
    let ox = 0, oz = 0, hit = null;
    for (const c of this.cars) {
      const md = this.models[c.model], hl = (md.len || 4.4) / 2 - 0.4, hw = (md.width || 1.8) / 2;
      // mashinani 3 ta doira bilan taxminlaymiz
      for (const k of [-1, 0, 1]) {
        const cx = c.x + c.fx * hl * k * 0.8, cz = c.z + c.fz * hl * k * 0.8;
        const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), R = r + hw;
        if (d < R && d > 1e-3) { ox += dx / d * (R - d); oz += dz / d * (R - d); hit = c; }
      }
    }
    if (hit) hit.v = 0;
    return hit ? [ox, oz] : null;
  }

  // ---------- piyodalar ----------
  updatePeople(dt, fx, fz, time) {
    const all = [];
    for (const [key, wl] of this.walks) for (const w of wl) { const d = Math.hypot(w.pts[0] - fx, w.pts[1] - fz); if (d < 230) all.push([key, w]); }
    this.people = this.people.filter((p) => Math.hypot(p.x - fx, p.z - fz) < 260);
    for (let k = 0; k < 4 && this.people.length < this.maxPeople && all.length; k++) {
      const [tile, w] = pick(all);
      this.people.push({ tile, w, s: Math.random() * w.len, dir: Math.random() < 0.5 ? 1 : -1, v: rnd(1.0, 1.55), side: rnd(-0.8, 0.8), x: 0, z: 0, h: 0,
        shirt: pick(SHIRT), pants: pick(PANTS), skin: pick(SKIN), ph: Math.random() * 6, smp: {}, sc: rnd(0.92, 1.08) });
    }
    const m = this._m, q = this._q, p = this._p, s = this._s, e = this._e;
    let n = 0;
    for (const pp of this.people) {
      pp.s += pp.v * dt * pp.dir;
      if (pp.s > pp.w.len) { pp.s = pp.w.len; pp.dir = -1; } else if (pp.s < 0) { pp.s = 0; pp.dir = 1; }
      const r = this.sample(pp.w, pp.s, pp.smp);
      const dx = r.dx * pp.dir, dz = r.dz * pp.dir;
      pp.x = r.x + -dz * pp.side; pp.z = r.z + dx * pp.side; pp.h = Math.atan2(dx, -dz);
      const ph = time * pp.v * 4.2 + pp.ph, swing = Math.sin(ph) * 0.45, bob = Math.abs(Math.cos(ph)) * 0.04;
      e.set(0, Math.PI - pp.h, 0); q.setFromEuler(e); s.setScalar(pp.sc);
      m.compose(p.set(pp.x, bob, pp.z), q, s); this.pUpper.setMatrixAt(n, m); this.pUpper.setColorAt(n, pp.shirt);
      this.pHead.setMatrixAt(n, m); this.pHead.setColorAt(n, pp.skin);
      const hip = 0.92 * pp.sc;
      for (const [im, sw, off] of [[this.pLegL, swing, -0.1], [this.pLegR, -swing, 0.1]]) {
        e.set(sw, Math.PI - pp.h, 0, 'YXZ'); q.setFromEuler(e);
        const ox = Math.cos(pp.h) * off * pp.sc, oz = Math.sin(pp.h) * off * pp.sc;
        m.compose(p.set(pp.x + ox, hip + bob, pp.z + oz), q, s); im.setMatrixAt(n, m); im.setColorAt(n, pp.pants);
      }
      e.order = 'XYZ';
      n++;
    }
    for (const im of [this.pUpper, this.pHead, this.pLegL, this.pLegR]) { im.count = n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  }
}
