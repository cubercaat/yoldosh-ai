#!/usr/bin/env python3
"""Chorraha — Toshkent shahri xaritasini OSM'dan 1:1 tayllarga aylantirish.

Ishlatish:
    python3 build_city.py toshkent.osm.pbf out_dir

Natija (out_dir):
    index.json        — tayllar ro'yxati, koordinata boshlanishi, masshtab
    names.json        — ko'cha / bino / joy nomlari
    t_<ix>_<iz>.bin.gz — har bir 512 m lik kvadrat (gzip qilingan ikkilik)

Koordinatalar: metr, boshlanish nuqtasi — Amir Temur xiyoboni.
  x = sharqqa, z = janubga (three.js: -z = shimol).
Tayl ichida nuqtalar int16 decimetr, tayl markaziga nisbatan.
Xarita ma'lumotlari: © OpenStreetMap contributors (ODbL).
"""
import gzip
import json
import math
import os
import struct
import sys
from collections import defaultdict

import osmium

ORIGIN = (41.3111, 69.2797)  # Amir Temur xiyoboni (lat, lon)
TILE = 512.0                  # metr
MAX_SEG = 150.0               # uzun segmentlar shu uzunlikda bo'linadi
LAT0 = math.radians(ORIGIN[0])
MX = 111320.0 * math.cos(LAT0)  # 1 gradus uzunlik -> metr
MZ = 110574.0                    # 1 gradus kenglik -> metr


def proj(lon, lat):
    return ((lon - ORIGIN[1]) * MX, -(lat - ORIGIN[0]) * MZ)


def tile_of(x, z):
    return (math.floor(x / TILE), math.floor(z / TILE))


ROAD_TYPES = {
    'motorway': 1, 'trunk': 2, 'primary': 3, 'secondary': 4, 'tertiary': 5,
    'residential': 6, 'service': 7, 'unclassified': 8, 'living_street': 9,
    'pedestrian': 10, 'footway': 11, 'cycleway': 12, 'track': 13, 'steps': 14,
    'path': 11, 'road': 8, 'busway': 7,
}
BUILDING_KINDS = {
    'yes': 0, 'house': 1, 'detached': 1, 'residential': 2, 'apartments': 2, 'dormitory': 2,
    'commercial': 3, 'retail': 3, 'supermarket': 3, 'office': 4, 'industrial': 5, 'warehouse': 5,
    'school': 6, 'university': 6, 'college': 6, 'kindergarten': 6, 'hospital': 7, 'clinic': 7,
    'mosque': 8, 'church': 8, 'religious': 8, 'cathedral': 8, 'synagogue': 8,
    'garage': 9, 'garages': 9, 'shed': 9, 'roof': 10, 'hotel': 11, 'train_station': 12,
    'government': 13, 'civic': 13, 'public': 13, 'stadium': 14, 'sports_hall': 14,
}
DEFAULT_LEVELS = {0: 2, 1: 1.5, 2: 5, 3: 2, 4: 6, 5: 2, 6: 3, 7: 4, 8: 2, 9: 1, 10: 1, 11: 8, 12: 3, 13: 4, 14: 3}
AREA_KINDS = {
    ('leisure', 'park'): 1, ('leisure', 'garden'): 1, ('landuse', 'grass'): 1, ('landuse', 'recreation_ground'): 1,
    ('leisure', 'playground'): 1, ('landuse', 'village_green'): 1, ('natural', 'grassland'): 1,
    ('landuse', 'forest'): 2, ('natural', 'wood'): 2, ('natural', 'scrub'): 2,
    ('natural', 'water'): 3, ('waterway', 'riverbank'): 3, ('landuse', 'reservoir'): 3, ('landuse', 'basin'): 3,
    ('leisure', 'pitch'): 4, ('leisure', 'stadium'): 4, ('leisure', 'sports_centre'): 4,
    ('amenity', 'parking'): 5, ('landuse', 'cemetery'): 6, ('amenity', 'grave_yard'): 6,
    ('landuse', 'farmland'): 7, ('landuse', 'orchard'): 7, ('landuse', 'meadow'): 7, ('landuse', 'vineyard'): 7,
    ('natural', 'sand'): 8, ('landuse', 'construction'): 8, ('landuse', 'brownfield'): 8,
    ('landuse', 'industrial'): 9, ('landuse', 'railway'): 9,
}
POINT_KINDS = {
    ('highway', 'traffic_signals'): 1, ('highway', 'stop'): 2, ('highway', 'give_way'): 3,
    ('highway', 'crossing'): 4, ('highway', 'bus_stop'): 5, ('public_transport', 'platform'): 5,
    ('natural', 'tree'): 6, ('highway', 'street_lamp'): 7, ('amenity', 'fuel'): 8,
    ('highway', 'speed_camera'): 9, ('enforcement', 'maxspeed'): 9, ('railway', 'level_crossing'): 10,
    ('highway', 'mini_roundabout'): 11, ('railway', 'subway_entrance'): 12,
}
WATERWAYS = {'river': 1, 'canal': 2, 'stream': 3, 'ditch': 4, 'drain': 4}
RAILWAYS = {'rail': 1, 'tram': 2, 'subway': 3, 'light_rail': 2, 'narrow_gauge': 1}


CSS = {
    'white': 0xffffff, 'whitesmoke': 0xf5f5f5, 'ivory': 0xfffff0, 'beige': 0xf5f5dc, 'linen': 0xfaf0e6, 'wheat': 0xf5deb3,
    'cream': 0xf3e9c6, 'tan': 0xd2b48c, 'khaki': 0xf0e68c, 'yellow': 0xf2d25b, 'gold': 0xe8c04a, 'orange': 0xe8913a,
    'brown': 0x8b5a3c, 'sienna': 0xa0522d, 'chocolate': 0xb06a32, 'maroon': 0x7a2e2e, 'red': 0xb8423a, 'darkred': 0x8b1e1e,
    'pink': 0xe8b4b8, 'salmon': 0xe39a84, 'coral': 0xe07a5f, 'grey': 0x9a9a9a, 'gray': 0x9a9a9a, 'lightgrey': 0xcfcfcf,
    'lightgray': 0xcfcfcf, 'silver': 0xc0c0c0, 'darkgrey': 0x6e6e6e, 'darkgray': 0x6e6e6e, 'dimgray': 0x6a6a6a,
    'black': 0x2a2a2a, 'blue': 0x4a78b8, 'lightblue': 0xa9c8e8, 'skyblue': 0x8cc3e8, 'navy': 0x2c3e6b, 'teal': 0x3b8a8a,
    'turquoise': 0x4fc1b8, 'cyan': 0x7fd0d8, 'green': 0x5a9a5a, 'darkgreen': 0x2f6b3a, 'lightgreen': 0xa8d8a0, 'olive': 0x8a8a3a,
    'purple': 0x7a4f8a, 'violet': 0xa07ac0, 'peru': 0xcd853f, 'burlywood': 0xdeb887, 'sandybrown': 0xf4a460, 'bisque': 0xffe4c4,
}
MATERIALS = {'concrete': 1, 'panel': 1, 'reinforced_concrete': 1, 'brick': 2, 'glass': 3, 'mirror': 3, 'metal': 4, 'steel': 4,
             'plaster': 5, 'stucco': 5, 'wood': 6, 'stone': 7, 'marble': 7, 'granite': 7, 'tiles': 8, 'cement_block': 1}
ROOF_SHAPES = {'flat': 0, 'gabled': 1, 'hipped': 2, 'pyramidal': 3, 'dome': 4, 'onion': 5, 'skillion': 6, 'half-hipped': 2, 'round': 4}


def colour(v):
    if not v:
        return None
    v = v.strip().lower().split(';')[0]
    if v.startswith('#'):
        h = v[1:]
        if len(h) == 3:
            h = ''.join(c * 2 for c in h)
        try:
            return int(h[:6], 16)
        except ValueError:
            return None
    return CSS.get(v.replace(' ', '').replace('_', ''))


def num(v, default=0.0):
    if not v:
        return default
    try:
        return float(v.split(';')[0].replace(',', '.').replace('m', '').strip())
    except ValueError:
        return default


class Names:
    def __init__(self):
        self.idx = {}
        self.items = []

    def get(self, tags):
        n = tags.get('name:uz') or tags.get('name') or tags.get('name:ru')
        if not n:
            return 0xFFFF
        if n not in self.idx:
            if len(self.items) >= 0xFFFE:
                return 0xFFFF
            self.idx[n] = len(self.items)
            self.items.append(n)
        return self.idx[n]


def split_long(pts):
    out = [pts[0]]
    for a, b in zip(pts, pts[1:]):
        d = math.hypot(b[0] - a[0], b[1] - a[1])
        n = int(d // MAX_SEG)
        for k in range(1, n + 1):
            t = k / (n + 1)
            out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
        out.append(b)
    return out


def chop_by_tile(pts):
    """Chiziqni tayl chegarasida bo'laklarga ajratadi (chegara nuqtasi ikkalasida ham)."""
    pieces = []
    cur = [pts[0]]
    ct = tile_of(*pts[0])
    for p in pts[1:]:
        t = tile_of(*p)
        cur.append(p)
        if t != ct:
            pieces.append((ct, cur))
            cur = [p]
            ct = t
    if len(cur) >= 2:
        pieces.append((ct, cur))
    return [(t, c) for t, c in pieces if len(c) >= 2]


class Builder(osmium.SimpleHandler):
    def __init__(self, bbox):
        super().__init__()
        self.bbox = bbox
        self.names = Names()
        self.tiles = defaultdict(lambda: {'roads': [], 'buildings': [], 'areas': [], 'points': [], 'lines': []})
        self.stats = defaultdict(int)

    def inside(self, lon, lat):
        b = self.bbox
        return b[0] <= lon <= b[2] and b[1] <= lat <= b[3]

    # --- nuqtalar: svetofor, belgilar, daraxtlar ---
    def node(self, n):
        t = n.tags
        if not len(t):
            return
        kind = 0
        for (k, v), code in POINT_KINDS.items():
            if t.get(k) == v:
                kind = code
                break
        if not kind:
            return
        if not n.location.valid() or not self.inside(n.location.lon, n.location.lat):
            return
        x, z = proj(n.location.lon, n.location.lat)
        d = t.get('direction') or t.get('traffic_signals:direction') or ''
        dcode = 1 if d == 'forward' else 2 if d == 'backward' else 0
        self.tiles[tile_of(x, z)]['points'].append((kind, x, z, dcode, int(num(t.get('maxspeed'))), self.names.get(t)))
        self.stats['points'] += 1

    # --- chiziqlar: yo'llar, temir yo'l, ariqlar ---
    def way(self, w):
        t = w.tags
        hw = t.get('highway')
        rw = t.get('railway')
        ww = t.get('waterway')
        if not (hw or rw in RAILWAYS or ww in WATERWAYS):
            return
        if hw and t.get('area') == 'yes':
            return
        try:
            pts = [proj(n.lon, n.lat) for n in w.nodes if n.location.valid()]
        except osmium.InvalidLocationError:
            return
        if len(pts) < 2:
            return
        lon, lat = w.nodes[0].lon, w.nodes[0].lat
        if not self.inside(lon, lat) and not self.inside(w.nodes[-1].lon, w.nodes[-1].lat):
            return
        pts = split_long(pts)
        if hw:
            base = hw[:-5] if hw.endswith('_link') else hw
            code = ROAD_TYPES.get(base)
            if not code:
                return
            flags = (1 if hw.endswith('_link') else 0) | (2 if t.get('bridge') not in (None, 'no') else 0) \
                | (4 if t.get('tunnel') not in (None, 'no') else 0) | (8 if t.get('junction') == 'roundabout' else 0) \
                | (16 if t.get('lit') == 'yes' else 0)
            ow = t.get('oneway')
            oneway = 1 if ow in ('yes', '1', 'true') or t.get('junction') == 'roundabout' or base == 'motorway' else -1 if ow == '-1' else 0
            lanes = int(num(t.get('lanes'))) & 0xFF
            maxspeed = int(num(t.get('maxspeed'))) & 0xFF
            layer = max(-5, min(5, int(num(t.get('layer')))))
            name = self.names.get(t)
            for tl, piece in chop_by_tile(pts):
                self.tiles[tl]['roads'].append((code, flags, oneway, lanes, maxspeed, layer, name, piece))
            self.stats['roads'] += 1
        else:
            kind = (RAILWAYS[rw] if rw in RAILWAYS else 10 + WATERWAYS[ww])
            for tl, piece in chop_by_tile(pts):
                self.tiles[tl]['lines'].append((kind, piece))
            self.stats['lines'] += 1

    # --- yuzalar: binolar, bog'lar, suv ---
    def area(self, a):
        t = a.tags
        b = t.get('building') or t.get('building:part')
        akind = 0
        if not b:
            for (k, v), code in AREA_KINDS.items():
                if t.get(k) == v:
                    akind = code
                    break
            if not akind:
                return
        try:
            polys = []
            for outer in a.outer_rings():
                ring = [proj(n.lon, n.lat) for n in outer]
                holes = [[proj(n.lon, n.lat) for n in inner] for inner in a.inner_rings(outer)]
                if len(ring) >= 4:
                    polys.append((ring[:-1], [h[:-1] for h in holes if len(h) >= 4]))
        except osmium.InvalidLocationError:
            return
        for ring, holes in polys:
            cx = sum(p[0] for p in ring) / len(ring)
            cz = sum(p[1] for p in ring) / len(ring)
            lon = ORIGIN[1] + cx / MX
            lat = ORIGIN[0] - cz / MZ
            if not self.inside(lon, lat):
                continue
            tl = tile_of(cx, cz)
            if b:
                kind = BUILDING_KINDS.get(b, 0)
                lv = num(t.get('building:levels'))
                h = num(t.get('height'))
                if not h:
                    h = (lv if lv else DEFAULT_LEVELS.get(kind, 2)) * 3.2 + (1.0 if kind not in (9, 10) else 0)
                minh = num(t.get('min_height')) or num(t.get('building:min_level')) * 3.2
                if kind == 10 and not minh:
                    minh = max(0.0, h - 0.6)
                h = max(2.5, min(h, 400.0))
                wc = colour(t.get('building:colour') or t.get('colour'))
                rc = colour(t.get('roof:colour'))
                mat = MATERIALS.get((t.get('building:material') or t.get('building:facade:material') or '').lower(), 0)
                rs = ROOF_SHAPES.get((t.get('roof:shape') or '').lower(), 0)
                lvn = int(lv) if lv else 0
                if wc is not None: self.stats['wall_colour'] += 1
                if rc is not None: self.stats['roof_colour'] += 1
                if mat: self.stats['material'] += 1
                if rs: self.stats['roof_shape'] += 1
                if lvn: self.stats['levels'] += 1
                self.tiles[tl]['buildings'].append((kind, h, minh, self.names.get(t), ring, holes, wc, rc, mat, rs, lvn))
                self.stats['buildings'] += 1
            else:
                self.tiles[tl]['areas'].append((akind, ring, holes))
                self.stats['areas'] += 1


def dm(v, c):
    q = int(round((v - c) * 10))
    return max(-32767, min(32767, q))


def pack_pts(buf, pts, cx, cz):
    buf += struct.pack('<H', len(pts))
    for x, z in pts:
        buf += struct.pack('<hh', dm(x, cx), dm(z, cz))


def write_tile(path, key, d):
    ix, iz = key
    cx, cz = (ix + 0.5) * TILE, (iz + 0.5) * TILE
    b = bytearray(b'TKT1')
    b += struct.pack('<Hii', 2, ix, iz)
    b += struct.pack('<IIIII', len(d['roads']), len(d['buildings']), len(d['areas']), len(d['points']), len(d['lines']))
    for code, flags, oneway, lanes, maxspeed, layer, name, pts in d['roads']:
        b += struct.pack('<BBbBBbH', code, flags, oneway, lanes, maxspeed, layer, name)
        pack_pts(b, pts, cx, cz)
    for kind, h, minh, name, ring, holes, wc, rc, mat, rs, lvn in d['buildings']:
        b += struct.pack('<BHHHB', kind, int(min(h * 10, 65535)), int(min(minh * 10, 65535)), name, len(holes))
        fl = (1 if wc is not None else 0) | (2 if rc is not None else 0)
        w_, r_ = wc or 0, rc or 0
        b += struct.pack('<BBBBBBBBBB', fl, (w_ >> 16) & 255, (w_ >> 8) & 255, w_ & 255, (r_ >> 16) & 255, (r_ >> 8) & 255, r_ & 255, mat, rs, min(lvn, 255))
        pack_pts(b, ring, cx, cz)
        for hl in holes:
            pack_pts(b, hl, cx, cz)
    for kind, ring, holes in d['areas']:
        b += struct.pack('<BB', kind, len(holes))
        pack_pts(b, ring, cx, cz)
        for hl in holes:
            pack_pts(b, hl, cx, cz)
    for kind, x, z, dcode, extra, name in d['points']:
        b += struct.pack('<BhhBBH', kind, dm(x, cx), dm(z, cz), dcode, extra & 0xFF, name)
    for kind, pts in d['lines']:
        b += struct.pack('<B', kind)
        pack_pts(b, pts, cx, cz)
    with gzip.open(path, 'wb', compresslevel=9) as f:
        f.write(bytes(b))
    return len(b)


def main():
    src, out = sys.argv[1], sys.argv[2]
    bbox = tuple(float(v) for v in (sys.argv[3].split(',') if len(sys.argv) > 3 else '69.10,41.17,69.48,41.44'.split(',')))
    os.makedirs(out, exist_ok=True)
    h = Builder(bbox)
    h.apply_file(src, locations=True, idx='flex_mem')
    index = {'v': 1, 'origin': ORIGIN, 'tile': TILE, 'bbox': bbox, 'attribution': '© OpenStreetMap contributors (ODbL)',
             'stats': dict(h.stats), 'tiles': {}}
    raw = 0
    for key, d in sorted(h.tiles.items()):
        name = 't_%d_%d.bin.gz' % key
        raw += write_tile(os.path.join(out, name), key, d)
        index['tiles']['%d,%d' % key] = [len(d['roads']), len(d['buildings']), len(d['areas']), len(d['points'])]
    with open(os.path.join(out, 'index.json'), 'w') as f:
        json.dump(index, f, separators=(',', ':'))
    with open(os.path.join(out, 'names.json'), 'w', encoding='utf-8') as f:
        json.dump(h.names.items, f, ensure_ascii=False, separators=(',', ':'))
    gz = sum(os.path.getsize(os.path.join(out, n)) for n in os.listdir(out) if n.endswith('.gz'))
    print(json.dumps({'tiles': len(h.tiles), 'stats': h.stats, 'raw_mb': round(raw / 1e6, 1), 'gz_mb': round(gz / 1e6, 1),
                      'names': len(h.names.items)}, ensure_ascii=False))


if __name__ == '__main__':
    main()
