"""Erzeugt src/data/hexmap.json – die hexagonale Europakarte von EUROLITY.

Quellen (alle Natural Earth, gemeinfrei, siehe MAP_SOURCES.md):
  countries.json   Admin 0 Countries 1:50m (GeoJSON)
  lakes50.zip      Lakes 1:50m
  rivers10.zip     Rivers and Lake Centerlines 1:10m
  shaded.zip       Shaded Relief SR_50M (Rauheit -> Gebirge/Hügel)
  hypso.zip        Cross-blended Hypsometric Tints HYP_50M_SR_W (Farbton -> Vegetation)

Aufruf:
  <venv>/bin/python scripts/geo/build_hexmap.py <ordner-mit-geodaten> [--preview bild.png]

Das Ergebnis ist deterministisch. Es wird eingecheckt; das Spiel braucht die Rohdaten nicht.
"""
from __future__ import annotations
import io, json, math, re, sys, heapq, zipfile
from pathlib import Path

import numpy as np
import shapefile
from PIL import Image, ImageDraw
from pyproj import Transformer
from shapely import make_valid, delaunay_triangles
from shapely.geometry import shape, Point, MultiPoint, LineString, box
from shapely.ops import unary_union, transform
from shapely.prepared import prep

Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parents[2]
GEO = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.home() / 'Documents/Codex/2026-12-02/new-chat/work/geo'
PREVIEW = sys.argv[sys.argv.index('--preview') + 1] if '--preview' in sys.argv else None

# ---------------------------------------------------------------- Parameter
NEIGHBOUR_KM = 110          # Abstand zweier Feldmittelpunkte
RADIUS = 23                 # Brettradius in Feldern (regelmäßiges Sechseck)
CENTER_LAEA = (4335000, 2985000)  # Mitte zwischen Lissabon/Moskau und Athen/Helsinki
S = NEIGHBOUR_KM * 1000 / math.sqrt(3)   # Mittelpunkt bis Ecke in Metern

# Spielbare Hauptstädte (heutige Hauptstädte, Koordinaten aus src/data/board.ts / atlas3.ts im
# Git-Tag v4.0.0-beta.1, dort aus Natural Earth Populated Places übernommen).
CAPITALS = [
    'London', 'Dublin', 'Paris', 'Brüssel', 'Amsterdam', 'Berlin', 'Bern', 'Wien', 'Prag',
    'Warschau', 'Budapest', 'Rom', 'Madrid', 'Lissabon', 'Athen', 'Sofia', 'Bukarest', 'Belgrad',
    'Zagreb', 'Ljubljana', 'Kopenhagen', 'Oslo', 'Stockholm', 'Helsinki', 'Tallinn', 'Riga',
    'Vilnius', 'Minsk', 'Kyjiw', 'Moskau', 'Chișinău',
]
RIVERS = {  # name_de in Natural Earth -> Anzeigename
    'Donau': 'Donau', 'Rhein': 'Rhein', 'Seine': 'Seine', 'Elbe': 'Elbe', 'Weichsel': 'Weichsel',
    'Themse': 'Themse', 'Po': 'Po', 'Dnepr': 'Dnepr', 'Dnipro': 'Dnepr', 'Wolga': 'Wolga',
    'Loire': 'Loire', 'Oder': 'Oder', 'Rhône': 'Rhône', 'Rhone': 'Rhône', 'Tajo': 'Tajo',
    'Ebro': 'Ebro', 'Düna': 'Düna', 'Dnister': 'Dnister', 'Memel': 'Memel', 'Don': 'Don',
}

to_laea = Transformer.from_crs(4326, 3035, always_xy=True).transform
to_geo = Transformer.from_crs(3035, 4326, always_xy=True).transform
E0, N0 = CENTER_LAEA
CENTER_LONLAT = tuple(round(v, 3) for v in to_geo(E0, N0))


def world(e: float, n: float) -> tuple[float, float]:
    """LAEA-Meter -> Brettkoordinaten in Feldgrößen (x nach Osten, y nach Süden)."""
    return (e - E0) / S, (N0 - n) / S


def hex_center(q: int, r: int) -> tuple[float, float]:
    return math.sqrt(3) * (q + r / 2), 1.5 * r


def axial_round(x: float, y: float) -> tuple[int, int]:
    q = math.sqrt(3) / 3 * x - y / 3
    r = 2 / 3 * y
    s = -q - r
    rq, rr, rs = round(q), round(r), round(s)
    dq, dr, ds = abs(rq - q), abs(rr - r), abs(rs - s)
    if dq > dr and dq > ds:
        rq = -rr - rs
    elif dr > ds:
        rr = -rq - rs
    return int(rq), int(rr)


DIRS = [(1, 0), (1, -1), (0, -1), (-1, 0), (-1, 1), (0, 1)]


def dist(a, b):
    return (abs(a[0] - b[0]) + abs(a[0] + a[1] - b[0] - b[1]) + abs(a[1] - b[1])) // 2


tiles = [(q, r) for q in range(-RADIUS, RADIUS + 1) for r in range(-RADIUS, RADIUS + 1)
         if abs(q + r) <= RADIUS]
tile_set = set(tiles)


def to_lonlat(x: float, y: float):
    return to_geo(x * S + E0, N0 - y * S)


# ---------------------------------------------------------------- Land und Wasser
countries = json.load(open(GEO / 'countries.json'))
area = box(-32, 25, 75, 75)
land_geo = unary_union([make_valid(shape(f['geometry'])).intersection(area)
                        for f in countries['features']
                        if shape(f['geometry']).intersects(area)])
land = prep(transform(lambda x, y, z=None: world(*to_laea(x, y)), land_geo))
z = zipfile.ZipFile(GEO / 'lakes50.zip')
names = {Path(n).suffix: n for n in z.namelist()}
lr = shapefile.Reader(shp=io.BytesIO(z.read(names['.shp'])), dbf=io.BytesIO(z.read(names['.dbf'])))
lakes = unary_union([shape(s.__geo_interface__) for s in lr.shapes()])
lakes = prep(transform(lambda x, y, z=None: world(*to_laea(x, y)), lakes.intersection(area)))

SAMPLE = [(0, 0)] + [(0.62 * math.cos(math.pi / 6 + k * math.pi / 3), 0.62 * math.sin(math.pi / 6 + k * math.pi / 3)) for k in range(6)]
is_land = {}
for t in tiles:
    cx, cy = hex_center(*t)
    hits = 0
    for dx, dy in SAMPLE:
        p = Point(cx + dx, cy + dy)
        if land.contains(p) and not lakes.contains(p):
            hits += 1
    is_land[t] = hits >= 4

# ---------------------------------------------------------------- Raster (Rauheit, Farbton)
def raster(zipname: str, member: str, mode: str):
    zz = zipfile.ZipFile(GEO / zipname)
    return np.asarray(Image.open(io.BytesIO(zz.read(member))).convert(mode))


shade = raster('shaded.zip', 'SR_50M.tif', 'L').astype(np.float32)
hyp = raster('hypso.zip', 'HYP_50M_SR_W.tif', 'RGB').astype(np.float32)
H, W = shade.shape

def pixel(lon, lat):
    return min(W - 1, max(0, int((lon + 180) / 360 * W))), min(H - 1, max(0, int((90 - lat) / 180 * H)))

INNER = [(a * 0.85 * math.cos(b), a * 0.85 * math.sin(b)) for a in (0, 0.33, 0.66, 1.0)
         for b in np.linspace(0, 2 * math.pi, 12, endpoint=False)]
rough, tint = {}, {}
for t in tiles:
    if not is_land[t]:
        continue
    cx, cy = hex_center(*t)
    vals, cols = [], []
    for dx, dy in INNER:
        lon, lat = to_lonlat(cx + dx, cy + dy)
        px, py = pixel(lon, lat)
        win = shade[max(0, py - 2):py + 3, max(0, px - 2):px + 3]
        vals.extend(win.ravel().tolist())
        cols.append(hyp[py, px])
    rough[t] = float(np.std(vals))
    tint[t] = np.mean(cols, axis=0)

land_tiles = [t for t in tiles if is_land[t]]
rs = np.array([rough[t] for t in land_tiles])
T_MOUNT, T_HILL = np.percentile(rs, 90), np.percentile(rs, 72)

# ---------------------------------------------------------------- Hauptstädte
cities = {}
import subprocess
for f in ('src/data/board.ts', 'src/data/atlas3.ts'):
    # Die Dateien stammen aus EUROPA 4.0 und liegen seit EUROLITY nur noch im Git-Tag v4.0.0-beta.1.
    path = ROOT / f
    text = path.read_text() if path.exists() else subprocess.run(
        ['git', 'show', f'v4.0.0-beta.1:{f}'], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    for m in re.finditer(r"id: '([^']+)',\s*name: '([^']+)',\s*country: '([^']+)',[\s\S]*?lon: ([-\d.]+),\s*lat: ([-\d.]+)", text):
        cities.setdefault(m.group(1), dict(id=m.group(1), name=m.group(2), country=m.group(3),
                                           lon=float(m.group(4)), lat=float(m.group(5))))
missing = [c for c in CAPITALS if c not in cities]
assert not missing, missing

capital_at: dict[tuple[int, int], str] = {}
moved = []
caps = []
for cid in CAPITALS:
    c = cities[cid]
    x, y = world(*to_laea(c['lon'], c['lat']))
    t = axial_round(x, y)
    if t in capital_at or any(dist(t, o) < 2 for o in capital_at) or not is_land[t]:
        # nächstes freies Landfeld; wird in MAP_SOURCES dokumentiert
        cand = sorted((dist(t, u), (hex_center(*u)[0] - x) ** 2 + (hex_center(*u)[1] - y) ** 2, u)
                      for u in tiles if is_land[u] and all(dist(u, o) >= 2 for o in capital_at))
        old, t = t, cand[0][2]
        moved.append((cid, old, t))
    assert t in tile_set, cid
    capital_at[t] = cid
    is_land[t] = True
    caps.append(dict(c, q=t[0], r=t[1], x=round(x, 3), y=round(y, 3)))

# ---------------------------------------------------------------- Gelände
terrain = {}
for t in tiles:
    if not is_land[t]:
        terrain[t] = 'sea'
        continue
    lon, lat = to_lonlat(*hex_center(*t))
    rgh = rough.get(t, 0)
    r, g, b = tint.get(t, (120, 140, 100))
    if rgh >= T_MOUNT:
        kind = 'mountain'
    elif rgh >= T_HILL:
        kind = 'hill'
    else:
        # Farbton der Hypsometrie: kräftiges, dunkles Grün = feuchte Waldlandschaft (Näherung),
        # nördlich von 58° überwiegt boreale Landschaft.
        green = g - (r + b) / 2
        kind = 'forest' if (green > 14 and g < 175) or (lat > 58.5 and green > 4) else 'plain'
    terrain[t] = kind
for t in tiles:
    if terrain[t] in ('plain', 'forest') and any(terrain.get((t[0] + dq, t[1] + dr)) == 'sea' for dq, dr in DIRS):
        terrain[t] = 'coast'

# ---------------------------------------------------------------- Flüsse
z = zipfile.ZipFile(GEO / 'rivers10.zip')
names = {Path(n).suffix: n for n in z.namelist()}
rr = shapefile.Reader(shp=io.BytesIO(z.read(names['.shp'])), dbf=io.BytesIO(z.read(names['.dbf'])))
river_lines: dict[str, list] = {}
for sh, rec in zip(rr.shapes(), rr.records()):
    d = rec.as_dict()
    label = RIVERS.get(d.get('name_de') or '')
    if not label or d.get('featurecla') != 'River':
        continue
    g = transform(lambda x, y, z=None: world(*to_laea(x, y)), shape(sh.__geo_interface__))
    river_lines.setdefault(label, []).append(g)
rivers = []
river_tiles: dict[tuple[int, int], set] = {}
bound = MultiPoint([hex_center(*t) for t in tiles]).convex_hull.buffer(-0.6)
for label, parts in sorted(river_lines.items()):
    merged = unary_union(parts).intersection(bound)
    geoms = getattr(merged, 'geoms', [merged])
    for g in geoms:
        if g.is_empty or g.length < 1.5:
            continue
        s = g.simplify(0.12)
        pts = [(round(x, 2), round(y, 2)) for x, y in s.coords]
        rivers.append(dict(name=label, points=pts))
        for i in range(len(pts) - 1):
            seg = LineString([pts[i], pts[i + 1]])
            n = max(2, int(seg.length * 4))
            for k in range(n + 1):
                p = seg.interpolate(k / n, normalized=True)
                t = axial_round(p.x, p.y)
                if t in tile_set and is_land[t]:
                    river_tiles.setdefault(t, set()).add(label)

# ---------------------------------------------------------------- Verbindungen
COST = dict(plain=1, coast=1, forest=1.3, hill=1.7, mountain=3.2, sea=4.0)


def route(a, b):
    """A* über die Felder. Andere Hauptstädte werden umfahren."""
    open_ = [(0, 0, a, None)]
    seen = {}
    while open_:
        f, g, t, prev = heapq.heappop(open_)
        if t in seen:
            continue
        seen[t] = prev
        if t == b:
            path = [t]
            while seen[path[-1]] is not None:
                path.append(seen[path[-1]])
            return g, path[::-1]
        for dq, dr in DIRS:
            u = (t[0] + dq, t[1] + dr)
            if u not in tile_set or u in seen:
                continue
            if u in capital_at and u != b:
                continue
            c = COST[terrain[u]]
            heapq.heappush(open_, (g + c + dist(u, b), g + c, u, t))
    return None


pts = MultiPoint([hex_center(c['q'], c['r']) for c in caps])
edges = set()
lookup = {hex_center(c['q'], c['r']): c['id'] for c in caps}
for tri in delaunay_triangles(pts).geoms:
    cs = list(tri.exterior.coords)[:3]
    ids = [lookup[min(lookup, key=lambda k: (k[0] - x) ** 2 + (k[1] - y) ** 2)] for x, y in cs]
    for i in range(3):
        a, b = sorted((ids[i], ids[(i + 1) % 3]))
        edges.add((a, b))
cap = {c['id']: c for c in caps}
cand, spare = [], []
for a, b in sorted(edges):
    ta, tb = (cap[a]['q'], cap[a]['r']), (cap[b]['q'], cap[b]['r'])
    res = route(ta, tb)
    if not res:
        continue
    cost, path = res
    inner = path[1:-1]
    sea = sum(terrain[t] == 'sea' for t in inner)
    if dist(ta, tb) > 8 or sea > 4 or (sea and sea < len(inner) * 0.25 and dist(ta, tb) > 6):
        if dist(ta, tb) <= 11 and sea == 0:
            spare.append(dict(a=a, b=b, cost=cost, path=path, sea=sea))
        continue
    cand.append(dict(a=a, b=b, cost=cost, path=path, sea=sea))
# Hauptstädte mit nur einer Verbindung erhalten die günstigste längere Landverbindung
for _ in range(2):
    deg = {}
    for e in cand:
        deg[e['a']] = deg.get(e['a'], 0) + 1
        deg[e['b']] = deg.get(e['b'], 0) + 1
    for c in CAPITALS:
        if deg.get(c, 0) < 2:
            extra = sorted((e for e in spare if c in (e['a'], e['b']) and e not in cand), key=lambda e: e['cost'])
            if extra:
                cand.append(extra[0])
                deg[extra[0]['a']] = deg.get(extra[0]['a'], 0) + 1
                deg[extra[0]['b']] = deg.get(extra[0]['b'], 0) + 1
# lange Dreieckskanten entfernen, wenn ein Umweg über eine dritte Stadt kaum länger ist
by = {}
for e in cand:
    by.setdefault(e['a'], {})[e['b']] = e['cost']
    by.setdefault(e['b'], {})[e['a']] = e['cost']
links = []
for e in sorted(cand, key=lambda e: e['cost']):
    via = [by[e['a']][m] + by[m][e['b']] for m in by[e['a']] if m in by.get(e['b'], {}) and m not in (e['a'], e['b'])]
    deg_a, deg_b = len(by[e['a']]), len(by[e['b']])
    if via and min(via) < e['cost'] * 1.12 and deg_a > 2 and deg_b > 2:
        del by[e['a']][e['b']], by[e['b']][e['a']]
        continue
    inner = e['path'][1:-1]
    hard = e['sea'] > 0 or sum(terrain[t] == 'mountain' for t in inner) >= 1
    links.append(dict(id=f"{e['a']}-{e['b']}", a=e['a'], b=e['b'], kind='hard' if hard else 'normal',
                      ferry=e['sea'] > 0, path=[list(t) for t in e['path']]))

degree = {c['id']: 0 for c in caps}
for l in links:
    degree[l['a']] += 1
    degree[l['b']] += 1

for c in caps:
    t = (c['q'], c['r'])
    c['terrain'] = terrain[t]
    c['mountains'] = sum(terrain.get((t[0] + dq, t[1] + dr)) == 'mountain' for dq, dr in DIRS)
    c['mountainBonus'] = c['mountains'] >= 2 or terrain[t] == 'mountain'
    c['links'] = degree[c['id']]

out = dict(
    note='Erzeugt von scripts/geo/build_hexmap.py aus Natural-Earth-Daten. Nicht von Hand ändern.',
    neighbourKm=NEIGHBOUR_KM, radius=RADIUS, center=CENTER_LONLAT,
    tiles=[[q, r, terrain[(q, r)][0], *sorted(river_tiles.get((q, r), []))] for q, r in tiles],
    capitals=[{k: c[k] for k in ('id', 'name', 'country', 'lon', 'lat', 'q', 'r', 'x', 'y', 'terrain', 'mountainBonus', 'links')} for c in caps],
    links=links,
    rivers=rivers,
    moved=[dict(id=c, from_=list(a), to=list(b)) for c, a, b in moved],
)
(ROOT / 'src/data/hexmap.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')))

from collections import Counter
print('Felder', len(tiles), Counter(terrain.values()))
print('Hauptstädte', len(caps), 'verschoben', moved)
print('Verbindungen', len(links), 'aufwendig', sum(l['kind'] == 'hard' for l in links), 'Fähren', sum(l['ferry'] for l in links))
print('Grad', sorted(degree.items(), key=lambda kv: kv[1]))
print('Gebirgsbonus', [c['id'] for c in caps if c['mountainBonus']])
print('Flüsse', Counter(r['name'] for r in rivers))
outside = [c['id'] for c in caps if max(abs(c['q']), abs(c['r']), abs(c['q'] + c['r'])) > RADIUS - 2]
print('Randnah', outside)

if PREVIEW:
    K = 14
    img = Image.new('RGB', (int(K * math.sqrt(3) * (2 * RADIUS + 2)), int(K * 1.5 * (2 * RADIUS + 2) + K)), (40, 40, 40))
    d = ImageDraw.Draw(img)
    ox, oy = img.width / 2, img.height / 2
    color = dict(s=(114, 158, 184), p=(167, 190, 124), f=(80, 120, 72), h=(150, 160, 100), m=(150, 150, 145), c=(205, 200, 150))
    for q, r in tiles:
        cx, cy = hex_center(q, r)
        poly = [(ox + K * (cx + math.cos(math.pi / 6 + k * math.pi / 3)), oy + K * (cy + math.sin(math.pi / 6 + k * math.pi / 3))) for k in range(6)]
        d.polygon(poly, fill=color[terrain[(q, r)][0]], outline=(60, 60, 60))
    for rv in rivers:
        d.line([(ox + K * x, oy + K * y) for x, y in rv['points']], fill=(40, 90, 200), width=2)
    for l in links:
        d.line([(ox + K * hex_center(*t)[0], oy + K * hex_center(*t)[1]) for t in l['path']],
               fill=(120, 60, 20) if l['kind'] == 'hard' else (250, 240, 220), width=2)
    for c in caps:
        cx, cy = hex_center(c['q'], c['r'])
        d.ellipse([ox + K * cx - 5, oy + K * cy - 5, ox + K * cx + 5, oy + K * cy + 5], fill=(200, 30, 30) if c['mountainBonus'] else (255, 255, 255))
        d.text((ox + K * cx + 6, oy + K * cy - 6), c['name'], fill=(0, 0, 0))
    img.save(PREVIEW)
