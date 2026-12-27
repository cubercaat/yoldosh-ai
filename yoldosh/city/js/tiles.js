// Chorraha shahar tayllari — dekoder (format TKT1, tools/city/build_city.py yozadi).
// Koordinatalar metrda, tayl markaziga nisbatan; x = sharq, z = janub.
export const TILE = 512;

async function gunzip(buf) {
  if (typeof DecompressionStream === 'undefined') throw new Error('DecompressionStream yo\'q');
  const ds = new DecompressionStream('gzip');
  const stream = new Blob([buf]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export function decodeTile(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let o = 0;
  const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (magic !== 'TKT1') throw new Error('Noto\'g\'ri tayl: ' + magic);
  o = 4;
  const version = dv.getUint16(o, true); o += 2;
  const ix = dv.getInt32(o, true); o += 4;
  const iz = dv.getInt32(o, true); o += 4;
  const nR = dv.getUint32(o, true), nB = dv.getUint32(o + 4, true), nA = dv.getUint32(o + 8, true),
    nP = dv.getUint32(o + 12, true), nL = dv.getUint32(o + 16, true);
  o += 20;
  const pts = () => {
    const n = dv.getUint16(o, true); o += 2;
    const a = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      a[i * 2] = dv.getInt16(o, true) / 10; a[i * 2 + 1] = dv.getInt16(o + 2, true) / 10; o += 4;
    }
    return a;
  };
  const roads = [];
  for (let i = 0; i < nR; i++) {
    const r = {
      type: dv.getUint8(o), flags: dv.getUint8(o + 1), oneway: dv.getInt8(o + 2), lanes: dv.getUint8(o + 3),
      maxspeed: dv.getUint8(o + 4), layer: dv.getInt8(o + 5), name: dv.getUint16(o + 6, true),
    };
    o += 8; r.pts = pts(); roads.push(r);
  }
  const buildings = [];
  for (let i = 0; i < nB; i++) {
    const b = { kind: dv.getUint8(o), h: dv.getUint16(o + 1, true) / 10, minh: dv.getUint16(o + 3, true) / 10, name: dv.getUint16(o + 5, true) };
    const nh = dv.getUint8(o + 7); o += 8;
    if (version >= 2) {
      const fl = dv.getUint8(o);
      b.wall = fl & 1 ? (dv.getUint8(o + 1) << 16) | (dv.getUint8(o + 2) << 8) | dv.getUint8(o + 3) : -1;
      b.roof = fl & 2 ? (dv.getUint8(o + 4) << 16) | (dv.getUint8(o + 5) << 8) | dv.getUint8(o + 6) : -1;
      b.mat = dv.getUint8(o + 7); b.roofShape = dv.getUint8(o + 8); b.levels = dv.getUint8(o + 9); o += 10;
    } else { b.wall = -1; b.roof = -1; b.mat = 0; b.roofShape = 0; b.levels = 0; }
    b.ring = pts(); b.holes = [];
    for (let k = 0; k < nh; k++) b.holes.push(pts());
    buildings.push(b);
  }
  const areas = [];
  for (let i = 0; i < nA; i++) {
    const a = { kind: dv.getUint8(o) }; const nh = dv.getUint8(o + 1); o += 2;
    a.ring = pts(); a.holes = [];
    for (let k = 0; k < nh; k++) a.holes.push(pts());
    areas.push(a);
  }
  const points = [];
  for (let i = 0; i < nP; i++) {
    points.push({ kind: dv.getUint8(o), x: dv.getInt16(o + 1, true) / 10, z: dv.getInt16(o + 3, true) / 10, dir: dv.getUint8(o + 5), extra: dv.getUint8(o + 6), name: dv.getUint16(o + 7, true) });
    o += 9;
  }
  const lines = [];
  for (let i = 0; i < nL; i++) { const kind = dv.getUint8(o); o += 1; lines.push({ kind, pts: pts() }); }
  return { version, ix, iz, cx: (ix + 0.5) * TILE, cz: (iz + 0.5) * TILE, roads, buildings, areas, points, lines };
}

export async function loadTile(base, ix, iz) {
  const r = await fetch(`${base}/t_${ix}_${iz}.bin.gz`);
  if (!r.ok) return null;
  return decodeTile(await gunzip(await r.arrayBuffer()));
}
