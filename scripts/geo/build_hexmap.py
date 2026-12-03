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

Neben Feldern, Hauptstädten, Verbindungen und Flüssen schreibt das Skript die Diorama-Daten:
Netzprüfung (network), Höhen (h, hc, ridges), feine Küsten (coast), Stadtzonen (cityZones),
Straßenführung (links[].route/segments/style/corridor, junctions, corridorTiles).
Beschreibung: MAP_SOURCES.md, Abschnitt „Diorama-Daten“. Prüfung: scripts/geo/check_routes.py.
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
lakes_geo = lakes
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
links_before = list(links)
# ---------------------------------------------------------------- Netzprüfung
# Regeln (dokumentiert in MAP_SOURCES.md, Abschnitt „Diorama-Daten“):
#  R1  Ein Weg darf kein Feld im Umkreis 1 um eine dritte Hauptstadt berühren.
#  R2  Zwei Verbindungen einer Stadt dürfen nicht fast parallel laufen (< 20° zwischen den
#      Luftlinien zu den Nachbarstädten oder zwischen den Wegrichtungen der ersten drei Felder).
#  R3  Ein Weg darf höchstens 1,35-mal so viele Felder haben wie der Feldabstand.
#  R4  Jede Hauptstadt hat mindestens 2 Verbindungen, und das Netz bleibt 2-fach kantenzusammenhängend.
# Verstöße werden zuerst umgeleitet; nur wenn das nicht geht und die Verbindung über eine
# dritte Stadt ersetzbar ist, wird sie gestrichen. Jede Änderung landet in out['networkChanges'].
PARALLEL_DEG = 20
DETOUR_MAX = 1.35
tile_of = {c['id']: (c['q'], c['r']) for c in caps}
ring = {cid: {t} | {(t[0] + dq, t[1] + dr) for dq, dr in DIRS} for cid, t in tile_of.items()}


def route2(a, b, blocked=frozenset(), sea_ok=True, land_radius=None):
    """A* wie route(), zusätzlich mit gesperrten Feldern, optional ohne Meer.
    land_radius=(ra, rb): Seeweg – Land nur im Umkreis ra um a und rb um b."""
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
            if u not in tile_set or u in seen or (u in blocked and u != b):
                continue
            if u in capital_at and u != b:
                continue
            if terrain[u] == 'sea' and not sea_ok:
                continue
            if land_radius and terrain[u] != 'sea' and dist(u, a) > land_radius[0] and dist(u, b) > land_radius[1]:
                continue
            c = COST[terrain[u]]
            heapq.heappush(open_, (g + c + dist(u, b), g + c, u, t))
    return None


def third_blocked(a, b):
    s = set()
    for cid, rg in ring.items():
        if cid not in (a, b):
            s |= rg
    return frozenset(s - {tile_of[a], tile_of[b]})


def through(l):
    return sorted(c for c in CAPITALS if c not in (l['a'], l['b'])
                  and any(tuple(t) in ring[c] for t in l['path']))


def detour(l):
    return (len(l['path']) - 1) / dist(tile_of[l['a']], tile_of[l['b']])


def make_link(a, b, path):
    a, b = sorted((a, b))
    if tuple(path[0]) != tile_of[a]:
        path = path[::-1]
    inner = [tuple(t) for t in path[1:-1]]
    sea = sum(terrain[t] == 'sea' for t in inner)
    hard = sea > 0 or sum(terrain[t] == 'mountain' for t in inner) >= 1
    return dict(id=f'{a}-{b}', a=a, b=b, kind='hard' if hard else 'normal', ferry=sea > 0,
                path=[list(t) for t in path])


def angle(u, v):
    return abs(math.degrees(math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])))


def headings(l, c):
    """Luftlinie und Wegrichtung (Mittel der Felder 1–3) von Stadt c aus."""
    o = l['b'] if l['a'] == c else l['a']
    p0 = hex_center(*tile_of[c])
    po = hex_center(*tile_of[o])
    path = l['path'] if l['a'] == c else l['path'][::-1]
    pts = [hex_center(*t) for t in path[1:4]]
    mx, my = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
    return (po[0] - p0[0], po[1] - p0[1]), (mx - p0[0], my - p0[1])


def parallel_pairs(ls):
    res = []
    for c in CAPITALS:
        mine = [l for l in ls if c in (l['a'], l['b'])]
        for i in range(len(mine)):
            for j in range(i + 1, len(mine)):
                s1, h1 = headings(mine[i], c)
                s2, h2 = headings(mine[j], c)
                a_s, a_h = angle(s1, s2), angle(h1, h2)
                if a_s < PARALLEL_DEG and a_h < PARALLEL_DEG * 2:
                    res.append((c, mine[i], mine[j], a_s))
    return res


def degrees(ls):
    d = {c: 0 for c in CAPITALS}
    for l in ls:
        d[l['a']] += 1
        d[l['b']] += 1
    return d


def edge_connectivity(ls, s, t, banned=()):
    """Anzahl kantendisjunkter Wege s→t (Ford-Fulkerson, Kapazität 1 je Richtung)."""
    adj = {}
    for l in ls:
        if l['a'] in banned or l['b'] in banned:
            continue
        adj.setdefault(l['a'], {})[l['b']] = 1
        adj.setdefault(l['b'], {})[l['a']] = 1
    flow = 0
    while True:
        prev = {s: None}
        queue = [s]
        while queue and t not in prev:
            x = queue.pop(0)
            for y in sorted(adj.get(x, {})):
                if adj[x][y] > 0 and y not in prev:
                    prev[y] = x
                    queue.append(y)
        if t not in prev:
            return flow
        y = t
        while prev[y] is not None:
            x = prev[y]
            adj[x][y] -= 1
            adj[y][x] = adj[y].get(x, 0) + 1
            y = x
        flow += 1


def two_edge_connected(ls):
    return all(edge_connectivity(ls, CAPITALS[0], c) >= 2 for c in CAPITALS[1:])


changes = []
net = {l['id']: l for l in links}


def log(kind, lid, why, **extra):
    changes.append(dict(art=kind, verbindung=lid, grund=why, **extra))


# Einzelentscheidungen, wo die allgemeinen Regeln eine unplausible Führung ergeben.
# 'see': Seeweg, Land nur im Umkreis (ra, rb) Felder um die Endpunkte. Alle genannten Seewege
# folgen heute oder historisch befahrenen Fährkorridoren (siehe MAP_SOURCES.md).
DECISIONS = {
    'Athen-Bukarest': ('streichen', 'R1/R2: läuft über Sofia und fast parallel zu Athen-Sofia (19°); '
                       'eine Umleitung östlich von Sofia führt nur über das Schwarze Meer'),
    'Athen-Rom': ('see', (2, 4), 'R4: Athen hätte sonst nur 1 Verbindung; Fährkorridor über die Straße von Otranto'),
    'Dublin-Paris': ('see', (1, 4), 'R1: der Landweg führt durch London; Fährkorridor Rosslare–Roscoff'),
    'Lissabon-Paris': ('see', (1, 4), 'R4: Lissabon hat nur 1 Verbindung; Landweg liefe parallel zu '
                       'Madrid-Paris (11°); Seeweg über die Biskaya in die Bretagne'),
}
for lid, dec in sorted(DECISIONS.items()):
    a, b = lid.split('-')
    if dec[0] == 'streichen':
        if lid in net:
            del net[lid]
            log('gestrichen', lid, dec[1])
        continue
    res = route2(tile_of[a], tile_of[b], third_blocked(a, b), land_radius=dec[1])
    assert res, lid
    new = make_link(a, b, res[1])
    if lid in net:
        old = net[lid]
        log('umgeleitet', lid, dec[2], felderVorher=len(old['path']) - 1, felderNachher=len(new['path']) - 1,
            faehreVorher=old['ferry'], faehreNachher=new['ferry'])
    else:
        log('ergänzt', lid, dec[2], felder=len(new['path']) - 1, faehre=new['ferry'])
    net[lid] = new


# R1 und R3: umleiten
for lid in sorted(net):
    if lid in DECISIONS:
        continue
    l = net[lid]
    thr, dt = through(l), detour(l)
    if not thr and dt <= DETOUR_MAX:
        continue
    why = []
    if thr:
        why.append('führt an ' + ', '.join(thr) + ' vorbei (Umkreis 1)')
    if dt > DETOUR_MAX:
        why.append(f'Umweg {dt:.2f}-fach')
    res = route2(tile_of[l['a']], tile_of[l['b']], third_blocked(l['a'], l['b']))
    new = make_link(l['a'], l['b'], res[1]) if res else None
    if new and detour(new) <= DETOUR_MAX:
        net[lid] = new
        log('umgeleitet', lid, '; '.join(why),
            felderVorher=len(l['path']) - 1, felderNachher=len(new['path']) - 1,
            faehreVorher=l['ferry'], faehreNachher=new['ferry'])
        continue
    # ersetzbar über eine dritte Stadt? Dann streichen, sofern die Grade reichen.
    deg = degrees(net.values())
    via = [m for m in CAPITALS if f'{min(l["a"], m)}-{max(l["a"], m)}' in net
           and f'{min(l["b"], m)}-{max(l["b"], m)}' in net]
    if via and deg[l['a']] > 2 and deg[l['b']] > 2:
        del net[lid]
        log('gestrichen', lid, '; '.join(why) + '; ersetzbar über ' + ', '.join(via))
    else:
        log('belassen', lid, '; '.join(why) + '; keine bessere Führung, Stadt braucht die Verbindung')

# R2: fast parallele Paare – die längere Verbindung wird umgeleitet oder gestrichen
kept = set()
for _ in range(20):
    pairs = [p for p in parallel_pairs(net.values()) if (p[0], p[1]['id'], p[2]['id']) not in kept]
    if not pairs:
        break
    c, l1, l2, a_s = pairs[0]
    long_, short = (l1, l2) if len(l1['path']) >= len(l2['path']) else (l2, l1)
    deg = degrees(net.values())
    blocked = set(third_blocked(long_['a'], long_['b'])) | {tuple(t) for t in short['path'][1:4]}
    blocked -= {tile_of[long_['a']], tile_of[long_['b']]}
    res = route2(tile_of[long_['a']], tile_of[long_['b']], frozenset(blocked))
    new = make_link(long_['a'], long_['b'], res[1]) if res else None
    if new and detour(new) <= DETOUR_MAX and not any(
            {p[1]['id'], p[2]['id']} == {long_['id'], short['id']}
            for p in parallel_pairs([new if x['id'] == new['id'] else x for x in net.values()])):
        net[long_['id']] = new
        log('umgeleitet', long_['id'], f'fast parallel zu {short["id"]} bei {c} ({a_s:.0f}°)',
            felderVorher=len(long_['path']) - 1, felderNachher=len(new['path']) - 1,
            faehreVorher=long_['ferry'], faehreNachher=new['ferry'])
    elif deg[long_['a']] > 2 and deg[long_['b']] > 2 and two_edge_connected(
            [x for x in net.values() if x['id'] != long_['id']]):
        del net[long_['id']]
        log('gestrichen', long_['id'], f'fast parallel zu {short["id"]} bei {c} ({a_s:.0f}°)')
    else:
        log('belassen', long_['id'], f'fast parallel zu {short["id"]} bei {c} ({a_s:.0f}°), aber unverzichtbar')
        kept.add((c, l1['id'], l2['id']))

# R4: Städte mit weniger als 2 Verbindungen bekommen die beste regelkonforme Ergänzung
for c in CAPITALS:
    while degrees(net.values())[c] < 2:
        best = None
        for o in CAPITALS:
            key = f'{min(c, o)}-{max(c, o)}'
            if o == c or key in net or dist(tile_of[c], tile_of[o]) > 16:
                continue
            # erst direkt, dann mit gesperrten Anfangsfeldern der Verbindungen, zu denen er parallel liefe
            blocked = set(third_blocked(c, o))
            for _try in range(3):
                res = route2(tile_of[c], tile_of[o], frozenset(blocked))
                if not res:
                    break
                cand_ = make_link(c, o, res[1])
                if detour(cand_) > DETOUR_MAX or through(cand_):
                    break
                trial = list(net.values()) + [cand_]
                par = [p for p in parallel_pairs(trial) if cand_['id'] in (p[1]['id'], p[2]['id'])]
                if not par:
                    if best is None or res[0] < best[0]:
                        best = (res[0], cand_)
                    break
                for p in par:
                    other = p[2] if p[1]['id'] == cand_['id'] else p[1]
                    op = other['path'] if other['a'] == p[0] else other['path'][::-1]
                    blocked |= {tuple(t) for t in op[1:5]}
                blocked -= {tile_of[c], tile_of[o]}
        assert best, c
        net[best[1]['id']] = best[1]
        log('ergänzt', best[1]['id'], f'{c} hatte nur {degrees(net.values())[c] - 1} Verbindung(en)',
            felder=len(best[1]['path']) - 1, faehre=best[1]['ferry'])

links = sorted(net.values(), key=lambda l: (len(l['path']), l['id']))
deg = degrees(links)
assert min(deg.values()) >= 2, deg
fair = {c: min(edge_connectivity(links, c, o) for o in CAPITALS if o != c) for c in CAPITALS}
assert min(fair.values()) >= 2, fair
# Zusatzprüfung: kantendisjunkte Wege, wenn eine beliebige andere Startstadt (Gegner) gesperrt ist
blockable = {}
for c in CAPITALS:
    worst = 9
    for v in CAPITALS:
        if v == c:
            continue
        rest = [o for o in CAPITALS if o not in (c, v)]
        worst = min(worst, max(edge_connectivity(links, c, o, banned=(v,)) for o in rest))
    blockable[c] = worst
network_report = dict(vorher=len(links_before), nachher=len(links), aenderungen=changes,
                      kantendisjunkteWege=fair, mitGesperrterNachbarstadt=blockable)
for ch in changes:
    print('Netz:', ch)
print('Netz: kantendisjunkte Wege je Stadt (min)', min(fair.values()),
      '| mit einer gesperrten Stadt', sorted(blockable.items(), key=lambda kv: kv[1])[:5])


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

# ================================================================ Diorama-Daten
# Alles ab hier ergänzt hexmap.json um Höhen, feine Küsten, Stadtzonen und Straßenführungen.
# Einheiten: x/y in Feldgrößen wie hex_center (Mittelpunkt bis Ecke = 1, ≈ 63,5 km), Höhen in Metern.
import shapely
from shapely.geometry import Polygon

UNIT_KM = S / 1000
CORNERS = [(math.cos(math.pi / 6 + k * math.pi / 3), math.sin(math.pi / 6 + k * math.pi / 3)) for k in range(6)]


def hex_poly(t, scale=1.0):
    cx, cy = hex_center(*t)
    return Polygon([(cx + scale * dx, cy + scale * dy) for dx, dy in CORNERS])


# ---------------------------------------------------------------- Brettraster
RES = 8                                   # Rasterpunkte je Feldgröße (≈ 7,9 km)
XMIN, YMIN = -42.0, -37.0
NX, NY = int(84 * RES) + 1, int(74 * RES) + 1
gx = XMIN + np.arange(NX) / RES
gy = YMIN + np.arange(NY) / RES
GX, GY = np.meshgrid(gx, gy)
lon_g, lat_g = to_geo(GX * S + E0, N0 - GY * S)

land_world = transform(lambda x, y, z=None: world(*to_laea(x, y)), land_geo)
lakes_world = transform(lambda x, y, z=None: world(*to_laea(x, y)), lakes_geo.intersection(area))
water_free = make_valid(land_world.difference(lakes_world))      # Land ohne große Seen
shapely.prepare(water_free)
is_land_px = shapely.contains_xy(water_free, GX, GY)
lakes_prep = make_valid(lakes_world)
shapely.prepare(lakes_prep)
is_lake_px = shapely.contains_xy(lakes_prep, GX, GY)


def box_mean(a, k):
    """Mittel über ein (2k+1)²-Fenster per Summenbild."""
    p = np.pad(a, k + 1, mode='edge').cumsum(0).cumsum(1)
    n = 2 * k + 1
    return (p[n:, n:] - p[:-n, n:] - p[n:, :-n] + p[:-n, :-n])[:a.shape[0], :a.shape[1]] / n / n


# Ausschnitt der Weltraster um Europa, damit die Fensterfilter schnell bleiben
cx0, cy0 = pixel(-35, 78)
cx1, cy1 = pixel(80, 22)
sh_c = shade[cy0:cy1, cx0:cx1]
hy_c = hyp[cy0:cy1, cx0:cx1]
m1 = box_mean(sh_c, 3)
m2 = box_mean(sh_c * sh_c, 3)
rough_c = np.sqrt(np.maximum(0, m2 - m1 * m1))                   # Reliefrauheit (13×13 Pixel ≈ 48 km)
tint_c = box_mean(hy_c[..., 0] - (hy_c[..., 1] + hy_c[..., 2]) / 2, 1)  # Rot gegen Grün/Blau
pxs = np.clip(((lon_g + 180) / 360 * W).astype(int), 0, W - 1) - cx0
pys = np.clip(((90 - lat_g) / 180 * H).astype(int), 0, H - 1) - cy0
pxs = np.clip(pxs, 0, sh_c.shape[1] - 1)
pys = np.clip(pys, 0, sh_c.shape[0] - 1)
TINT_LOW, TINT_HIGH = -38.0, 25.0        # Farbwert flaches Tiefland bzw. Hochland (siehe MAP_SOURCES.md)
H_TINT, H_ROUGH, ROUGH0 = 900.0, 32.0, 8.0
t_norm = np.clip((tint_c[pys, pxs] - TINT_LOW) / (TINT_HIGH - TINT_LOW), 0, 1)
rg_px = rough_c[pys, pxs]
# Trockene Tiefländer (Sahara, Meseta-Ränder) sind in der Einfärbung ebenfalls bräunlich. Deshalb zählt
# der Farbton auf glattem Relief nur zur Hälfte, auf rauem Relief voll.
raw_h = H_TINT * t_norm * (0.5 + 0.5 * np.minimum(1, rg_px / 18)) + H_ROUGH * np.maximum(0, rg_px - ROUGH0)
raw_h = np.where(is_land_px, raw_h, 0.0)


def gauss_blur(a, sigma):
    r = int(3 * sigma)
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, mode='edge'), k, 'valid'), 1, a)
    return np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, mode='edge'), k, 'valid'), 0, a)


SMOOTH_SIGMA = 0.4                       # Glättung in Feldgrößen
field = gauss_blur(raw_h, SMOOTH_SIGMA * RES)
field = np.where(is_land_px, np.maximum(field, 2.0), np.minimum(field, 0.0) * 0)


def sample(x, y, f=None):
    """Bilineare Abtastung des Höhenfelds an Brettkoordinaten."""
    f = field if f is None else f
    fx = (np.asarray(x, dtype=float) - XMIN) * RES
    fy = (np.asarray(y, dtype=float) - YMIN) * RES
    x0 = np.clip(np.floor(fx).astype(int), 0, NX - 2)
    y0 = np.clip(np.floor(fy).astype(int), 0, NY - 2)
    ax, ay = np.clip(fx - x0, 0, 1), np.clip(fy - y0, 0, 1)
    return (f[y0, x0] * (1 - ax) * (1 - ay) + f[y0, x0 + 1] * ax * (1 - ay)
            + f[y0 + 1, x0] * (1 - ax) * ay + f[y0 + 1, x0 + 1] * ax * ay)


def water_at(x, y):
    fx = int(round((x - XMIN) * RES))
    fy = int(round((y - YMIN) * RES))
    return not is_land_px[min(NY - 1, max(0, fy)), min(NX - 1, max(0, fx))]


def lake_at(x, y):
    fx = int(round((x - XMIN) * RES))
    fy = int(round((y - YMIN) * RES))
    return bool(is_lake_px[min(NY - 1, max(0, fy)), min(NX - 1, max(0, fx))])


# ---------------------------------------------------------------- Gebirgskämme
# Grober Verlauf der Hauptkämme als Wegpunkte (Länge, Breite) nach allgemeinen Atlasangaben.
# Zwischen den Wegpunkten folgt der Kamm den höchsten Feldern (Dijkstra über die Felder).
RANGES = {
    'Alpen': [(7.0, 44.2), (7.0, 45.9), (8.3, 46.5), (10.5, 46.6), (12.5, 47.1), (15.0, 47.5)],
    'Pyrenäen': [(-1.6, 43.0), (0.6, 42.7), (2.4, 42.5)],
    'Karpaten': [(17.6, 48.6), (20.1, 49.2), (22.6, 49.0), (24.6, 47.9), (25.6, 46.6), (25.4, 45.5),
                 (23.5, 45.4), (22.3, 45.0)],
    'Balkangebirge': [(23.9, 42.95), (24.9, 42.72), (26.4, 42.75), (27.6, 42.75)],
    'Skandinavisches Gebirge': [(7.0, 59.2), (8.0, 61.5), (12.5, 63.0), (14.5, 65.5), (17.5, 68.0), (20.0, 69.2)],
    'Apennin': [(8.8, 44.4), (11.5, 44.0), (13.2, 42.6), (14.5, 41.4), (15.8, 40.3), (16.1, 38.9)],
}


def tile_of_lonlat(lon, lat):
    t = axial_round(*world(*to_laea(lon, lat)))
    return min((u for u in tiles if is_land[u]), key=lambda u: (dist(u, t), u))


tile_h0 = {t: float(sample(*hex_center(*t))) if is_land[t] else 0.0 for t in tiles}
HMAX = max(tile_h0.values())


def ridge_path(a, b):
    open_ = [(0.0, a, None)]
    seen = {}
    while open_:
        g, t, prev = heapq.heappop(open_)
        if t in seen:
            continue
        seen[t] = prev
        if t == b:
            p = [t]
            while seen[p[-1]] is not None:
                p.append(seen[p[-1]])
            return p[::-1]
        for dq, dr in DIRS:
            u = (t[0] + dq, t[1] + dr)
            # Meeresfelder nur als teure Lücke (z. B. Kalabrien). Hauptstadtfelder sind gesperrt und ihre
            # Nachbarn teuer, weil die Stadtzonen später eingeebnet werden und den Kamm sonst unterbrächen.
            if u in tile_set and u not in seen and u not in capital_at:
                near_cap = any(dist(u, o) <= 1 for o in capital_at)
                heapq.heappush(open_, (g + 1 + 4 * (HMAX - tile_h0[u]) / HMAX + (0 if is_land[u] else 8)
                                       + (2 if near_cap else 0), u, t))
    raise ValueError((a, b))


def chaikin(pts, n=2):
    for _ in range(n):
        out_ = [pts[0]]
        for p, q in zip(pts, pts[1:]):
            out_ += [(0.75 * p[0] + 0.25 * q[0], 0.75 * p[1] + 0.25 * q[1]),
                     (0.25 * p[0] + 0.75 * q[0], 0.25 * p[1] + 0.75 * q[1])]
        out_.append(pts[-1])
        pts = out_
    return pts


RIDGE_WIDTH = 0.9                      # Halbbreite des Kammprofils in Feldgrößen
ridges = []
ridge_lines = {}
lift = np.zeros_like(field)
for name, wps in RANGES.items():
    ts = [tile_of_lonlat(*p) for p in wps]
    path = [ts[0]]
    for a, b in zip(ts, ts[1:]):
        path += ridge_path(a, b)[1:]
    hs = sorted(tile_h0[t] for t in path if is_land[t])
    floor = hs[int(0.6 * (len(hs) - 1))]           # 60-%-Wert der Höhen entlang des Kamms
    line = chaikin([hex_center(*t) for t in path], 3)
    L = LineString(line)
    near = (GX > L.bounds[0] - 1.5) & (GX < L.bounds[2] + 1.5) & (GY > L.bounds[1] - 1.5) & (GY < L.bounds[3] + 1.5)
    d = shapely.distance(L, shapely.points(GX[near], GY[near]))
    prof = np.where(d < RIDGE_WIDTH, floor * (0.5 + 0.5 * np.cos(np.pi * np.minimum(d / RIDGE_WIDTH, 1))), 0)
    lift[near] = np.maximum(lift[near], prof)
    raised = sum(tile_h0[t] < floor for t in path if is_land[t])
    ridge_lines[name] = line
    ridges.append(dict(name=name, floor=int(round(floor, -1)), raisedTiles=raised,
                       points=[[round(x, 2), round(y, 2)] for x, y in line[::3] + [line[-1]]]))
field = np.where(is_land_px, np.maximum(field, lift), field)

# Stadtplateaus: Das Spiel setzt jede Hauptstadt auf die Feldmitte, die bis zu 55 km vom echten Ort
# entfernt liegt (Bern z. B. im Berner Oberland). Die Stadtzone wird deshalb auf die geschätzte Höhe am
# echten Stadtort eingeebnet und weich (Kosinus) in das umgebende Gelände übergeblendet.
CITY_FLAT, CITY_BLEND = 0.82, 0.6
city_plateau = {}
for c in caps:
    cx, cy = hex_center(c['q'], c['r'])
    # Hauptstädte liegen meist in Becken und Tälern: 20-%-Wert der ungeglätteten Schätzung im Umkreis
    # von 0,3 Feldgrößen (≈ 19 km) um den echten Ort
    near_city = np.hypot(GX - c['x'], GY - c['y']) < 0.3
    vals = raw_h[near_city & is_land_px]
    ph = max(2.0, float(np.percentile(vals, 20)) if vals.size else float(sample(c['x'], c['y'])))
    city_plateau[c['id']] = ph
    d = np.hypot(GX - cx, GY - cy)
    wgt = np.clip((CITY_FLAT + CITY_BLEND - d) / CITY_BLEND, 0, 1)
    wgt = 0.5 - 0.5 * np.cos(np.pi * wgt)
    field = np.where(is_land_px, field * (1 - wgt) + ph * wgt, field)

# Prüfung: Der Kamm ist durchgehend, wenn das Höhenfeld entlang der Kammlinie nirgends unter 90 % des
# Kammwerts fällt. Punkte, deren Rasternachbarn Wasser enthalten (Fjorde, Seen, Küste), zählen nicht. Das Ergebnis steht in ridges[].minimum.
for rg in ridges:
    line_pts = [p for p in LineString(ridge_lines[rg['name']]).segmentize(0.1).coords]
    vals = []
    for x, y in line_pts:
        i0, j0 = int((x - XMIN) * RES), int((y - YMIN) * RES)
        if is_land_px[j0:j0 + 2, i0:i0 + 2].all():
            vals.append(float(sample(x, y)))
    rg['minimum'] = int(round(min(vals), -1))
    rg['durchgehend'] = min(vals) >= 0.9 * rg['floor']

corner_cache = {}


def corner_h(x, y):
    key = (round(x * 1000), round(y * 1000))
    if key not in corner_cache:
        corner_cache[key] = int(round(float(sample(x, y)), -1))
    return corner_cache[key]


tile_h, tile_hc = {}, {}
for t in tiles:
    cx, cy = hex_center(*t)
    tile_h[t] = max(1, int(round(float(sample(cx, cy)), -1))) if is_land[t] else 0
    tile_hc[t] = [corner_h(cx + dx, cy + dy) for dx, dy in CORNERS]
print('Höhen: max', max(tile_h.values()), 'Kämme', [(r['name'], r['floor'], r['minimum'], r['durchgehend']) for r in ridges])

from collections import Counter

# ---------------------------------------------------------------- Feine Küstenlinie
COAST_SIMPLIFY = 0.02
coast = {}
for t in tiles:
    hp = hex_poly(t)
    inter = hp.intersection(water_free)
    frac = inter.area / hp.area
    if not 0.005 < frac < 0.995:
        continue
    polys = []
    for g in sorted(getattr(inter, 'geoms', [inter]), key=lambda g: -g.area):
        if g.geom_type != 'Polygon' or g.area < 0.003:
            continue
        g = g.simplify(COAST_SIMPLIFY, preserve_topology=True)
        rings = [g.exterior] + [r for r in g.interiors if Polygon(r).area >= 0.003]
        polys.append([[[round(x, 2), round(y, 2)] for x, y in r.coords[:-1]] for r in rings])
    if polys:
        coast[f'{t[0]},{t[1]}'] = polys

# ---------------------------------------------------------------- Stadtzonen
ZONE_R = 0.38          # Bebauungsradius
ZONE_EDGE = 0.6        # Zonenrand mit den Anschlusspunkten der Straßen
ZONE_OUT = 0.82        # erster Straßenpunkt außerhalb der Zone (radiale Ausfahrt)
MIN_SEP = 40.0         # Mindestwinkel zwischen zwei Anschlüssen einer Stadt
landmark_src = (ROOT / 'src/data/landmarks.ts').read_text()
landmarks_by_city: dict[str, list] = {}
for m in re.finditer(r"\bl\(\s*'([^']+)',\s*'((?:[^'\\]|\\.)*)',\s*'([^']+)',\s*'([^']+)'", landmark_src):
    landmarks_by_city.setdefault(m.group(3), []).append(dict(id=m.group(1), size=m.group(4)))
center_of = {c['id']: hex_center(c['q'], c['r']) for c in caps}


def land_pt(x, y):
    return not water_at(x, y)


def ang_diff(a, b):
    return abs((a - b + 180) % 360 - 180)


conn_angle = {}        # (stadt, link) -> Winkel in Grad (0 = Osten, 90 = Süden)
for c in CAPITALS:
    cx, cy = center_of[c]
    mine = sorted((l for l in links if c in (l['a'], l['b'])), key=lambda l: l['id'])
    want = {}
    for l in mine:
        path = l['path'] if l['a'] == c else l['path'][::-1]
        pts = [hex_center(*t) for t in path[1:3]]
        mx, my = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
        want[l['id']] = math.degrees(math.atan2(my - cy, mx - cx)) % 360
    ang = dict(want)
    for _ in range(200):             # Winkel auseinanderschieben, bis MIN_SEP erfüllt ist
        moved_ = False
        ids = sorted(ang, key=lambda k: (ang[k], k))
        for i in range(len(ids)):
            a_, b_ = ids[i], ids[(i + 1) % len(ids)]
            if len(ids) < 2:
                break
            gap = (ang[b_] - ang[a_]) % 360
            if gap < MIN_SEP:
                push = (MIN_SEP - gap) / 2 + 0.5
                ang[a_] = (ang[a_] - push) % 360
                ang[b_] = (ang[b_] + push) % 360
                moved_ = True
        if not moved_:
            break
    for lid, a_ in ang.items():
        # Anschluss auf Land legen (bei Küstenstädten kann der Wunschwinkel im Wasser liegen)
        best = a_
        for k in range(0, 91, 5):
            hit = [a2 for a2 in ((a_ + k) % 360, (a_ - k) % 360)
                   if land_pt(cx + ZONE_EDGE * math.cos(math.radians(a2)), cy + ZONE_EDGE * math.sin(math.radians(a2)))
                   and land_pt(cx + ZONE_OUT * math.cos(math.radians(a2)), cy + ZONE_OUT * math.sin(math.radians(a2)))
                   and all(ang_diff(a2, o) >= MIN_SEP * 0.75 for l2, o in ang.items() if l2 != lid)]
            if hit:
                best = hit[0]
                break
        ang[lid] = best
        conn_angle[(c, lid)] = best


def hpt(x, y):
    return [round(x, 3), round(y, 3), int(round(float(sample(x, y)), -1)) if land_pt(x, y) else 0]


# ---------------------------------------------------------------- Straßenführung
# Feines Planungsraster: 4 Zellen je Feldkante (Kantenlänge 1 → Zellweite 0,25 ≈ 16 km).
GS = 0.25
GXN, GYN = int(84 / GS) + 1, int(74 / GS) + 1
cell_x = [XMIN + i * GS for i in range(GXN)]
cell_y = [YMIN + j * GS for j in range(GYN)]
CX, CY = np.meshgrid(np.array(cell_x), np.array(cell_y))
cell_h = sample(CX, CY).ravel().tolist()
fxi = np.clip(np.round((CX - XMIN) * RES).astype(int), 0, NX - 1)
fyi = np.clip(np.round((CY - YMIN) * RES).astype(int), 0, NY - 1)
cell_water = (~is_land_px[fyi, fxi]).ravel().tolist()
cell_lake = is_lake_px[fyi, fxi].ravel().tolist()
river_geom = shapely.MultiLineString([r['points'] for r in rivers])
cell_river = (shapely.distance(river_geom, shapely.points(CX.ravel(), CY.ravel())) < GS * 0.6).tolist()
ZONE_BLOCK = ZONE_EDGE + 0.12
zone_d = np.full(CX.shape, 99.0)
for c in CAPITALS:
    zone_d = np.minimum(zone_d, np.hypot(CX - center_of[c][0], CY - center_of[c][1]))
cell_zone = (zone_d < ZONE_BLOCK).ravel().tolist()


def axial_round_np(x, y):
    q = math.sqrt(3) / 3 * x - y / 3
    r = 2 / 3 * y
    s = -q - r
    rq, rr_, rs = np.round(q), np.round(r), np.round(s)
    dq, dr, ds = np.abs(rq - q), np.abs(rr_ - r), np.abs(rs - s)
    fixq = (dq > dr) & (dq > ds)
    fixr = ~fixq & (dr > ds)
    rq = np.where(fixq, -rr_ - rs, rq)
    rr_ = np.where(fixr, -rq - rs, rr_)
    return rq.astype(int), rr_.astype(int)


cq, cr = axial_round_np(CX.ravel(), CY.ravel())
cell_tile = list(zip(cq.tolist(), cr.tolist()))
occ = np.full(CX.size, 99.0)            # Abstand zu bereits geplanten Straßen
NB = [(1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1),
      (1, 2), (2, 1), (-1, 2), (-2, 1), (1, -2), (2, -1), (-1, -2), (-2, -1)]
NB = [(di, dj, GS * math.hypot(di, dj)) for di, dj in NB]

W_SLOPE, W_ALT, W_RIVER = 0.5, 0.12, 0.35
W_SEA_FERRY, W_SEA_LAND, W_LAKE, W_HARBOUR = 1.8, 40.0, 200.0, 4.0
REPEL_D, REPEL_W, CROSS_D, CROSS_W = 0.42, 2.5, 0.14, 14.0


_step_cache = {}


def step_water(i, j, ni, nj):
    """Wasseranteil, Seeanteil und Zahl der Land/Wasser-Wechsel entlang eines Rasterschritts
    (6 Stichproben auf dem 8er-Raster, damit schmale Seen nicht übersprungen werden)."""
    key = (i, j, ni, nj)
    if key not in _step_cache:
        ws, ls = [], []
        for k in range(7):
            x = cell_x[i] + (cell_x[ni] - cell_x[i]) * k / 6
            y = cell_y[j] + (cell_y[nj] - cell_y[j]) * k / 6
            px_ = min(NX - 1, max(0, int(round((x - XMIN) * RES))))
            py_ = min(NY - 1, max(0, int(round((y - YMIN) * RES))))
            ws.append(not is_land_px[py_, px_])
            ls.append(bool(is_lake_px[py_, px_]))
        _step_cache[key] = (sum(ws) / 7, sum(ls) / 7, sum(a != b for a, b in zip(ws, ws[1:])))
    return _step_cache[key]


def cell_of(x, y):
    i = min(GXN - 1, max(0, int(round((x - XMIN) / GS))))
    j = min(GYN - 1, max(0, int(round((y - YMIN) / GS))))
    return j * GXN + i


def plan(l, p_from, p_to, ring_w):
    """A* auf dem feinen Raster zwischen den beiden Ausfahrtspunkten."""
    allowed_tiles = {(t[0] + dq, t[1] + dr) for t in map(tuple, l['path']) for dq, dr in DIRS + [(0, 0)]}
    if ring_w >= 2:
        allowed_tiles |= {(t[0] + dq, t[1] + dr) for t in allowed_tiles for dq, dr in DIRS}
    ferry = l['ferry']
    s0, g0 = cell_of(*p_from), cell_of(*p_to)
    gx_, gy_ = p_to
    openh = [(math.dist(p_from, p_to), 0.0, s0)]
    best = {s0: 0.0}
    prev = {s0: None}
    done = set()
    while openh:
        f, g, cidx = heapq.heappop(openh)
        if cidx in done:
            continue
        done.add(cidx)
        if cidx == g0:
            path = [cidx]
            while prev[path[-1]] is not None:
                path.append(prev[path[-1]])
            return path[::-1]
        j, i = divmod(cidx, GXN)
        for di, dj, L in NB:
            ni, nj = i + di, j + dj
            if not (0 <= ni < GXN and 0 <= nj < GYN):
                continue
            n = nj * GXN + ni
            if n in done or (cell_zone[n] and n != g0) or cell_tile[n] not in allowed_tiles:
                continue
            mid = (j + dj // 2 if abs(dj) == 2 else j + (dj if abs(di) == 2 else 0)) * GXN + \
                  (i + di // 2 if abs(di) == 2 else i + (di if abs(dj) == 2 else 0))
            if abs(di) + abs(dj) == 3 and cell_zone[mid]:
                continue
            c_ = L * (1 + W_ALT * cell_h[n] / 1000)
            grade = abs(cell_h[n] - cell_h[cidx]) / (L * UNIT_KM * 10)       # Prozent
            c_ += L * W_SLOPE * max(0.0, grade - 1.0)
            wf, lf, trans = step_water(i, j, ni, nj)
            if wf:
                c_ += L * (lf * W_LAKE + (wf - lf) * (W_SEA_FERRY if ferry else W_SEA_LAND))
            c_ += trans * W_HARBOUR
            if cell_river[n] and not cell_river[cidx]:
                c_ += W_RIVER
            d = occ[n]
            if d < CROSS_D:
                c_ += L * CROSS_W
            elif d < REPEL_D:
                c_ += L * REPEL_W * (1 - d / REPEL_D)
            ng = g + c_
            if ng < best.get(n, 1e18):
                best[n] = ng
                prev[n] = cidx
                heapq.heappush(openh, (ng + math.dist((cell_x[ni], cell_y[nj]), (gx_, gy_)), ng, n))
    return None


def densify(pts, step):
    out_ = [pts[0]]
    for p, q in zip(pts, pts[1:]):
        n = max(1, math.ceil(math.dist(p, q) / step))
        out_ += [(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n) for k in range(1, n + 1)]
    return out_


def zone_hit(pts, own):
    """Liegt ein Punkt (außer den Anschlüssen) in einer Stadtzone?"""
    for k, (x, y) in enumerate(densify(pts, 0.05)):
        for c in CAPITALS:
            d = math.dist((x, y), center_of[c])
            if d < ZONE_EDGE - 1e-6 and not (c in own and d > ZONE_EDGE - 0.02):
                return c
    return None


ROUTE_STEP = 0.2


def plan_routes():
    global occ
    occ = np.full(CX.size, 99.0)
    placed = {}                                     # link-id -> LineString
    route_info = {}
    for l in sorted(links, key=lambda l: (math.dist(center_of[l['a']], center_of[l['b']]), l['id'])):
        ends = []
        for c in (l['a'], l['b']):
            a_ = math.radians(conn_angle[(c, l['id'])])
            cx, cy = center_of[c]
            ends.append(((cx + ZONE_EDGE * math.cos(a_), cy + ZONE_EDGE * math.sin(a_)),
                         (cx + ZONE_OUT * math.cos(a_), cy + ZONE_OUT * math.sin(a_))))
        (pa, pa_out), (pb, pb_out) = ends
        cells = plan(l, pa_out, pb_out, 1) or plan(l, pa_out, pb_out, 2)
        assert cells, l['id']
        raw = [pa_out] + [(cell_x[c % GXN], cell_y[c // GXN]) for c in cells[1:-1]] + [pb_out]
        raw_water = [cell_water[c] for c in cells]
        raw_wlen = sum(water_at(*p) for p in densify([pa] + raw + [pb], 0.05))
        others = [g for k, g in placed.items()]
        chosen = None
        for tol, it in ((0.07, 2), (0.04, 1), (0.0, 0)):
            inner = list(LineString(raw).simplify(tol).coords) if tol and len(raw) > 2 else raw
            # Wasserübergänge (Hafen) bleiben als feste Punkte erhalten
            if any(raw_water):
                inner = raw
            sm = chaikin(inner, it) if it else inner
            pts = [pa] + densify(sm, ROUTE_STEP) + [pb]
            pts = [pts[0]] + [p for p, q in zip(pts[1:], pts[:-1]) if math.dist(p, q) > 1e-6]
            if zone_hit(pts, (l['a'], l['b'])):
                continue
            ls_ = LineString(pts)
            new_cross = sum(ls_.crosses(o) for o in others)
            raw_cross = sum(LineString([pa] + raw + [pb]).crosses(o) for o in others)
            if new_cross > raw_cross:
                continue
            if not l['ferry'] and sum(water_at(*p) for p in densify(pts, 0.05)) > raw_wlen + 3:
                continue
            chosen = pts
            break
        assert chosen, l['id']
        ls_ = LineString(chosen)
        placed[l['id']] = ls_
        bx0, by0, bx1, by1 = ls_.bounds
        sel = np.flatnonzero((CX.ravel() > bx0 - 1) & (CX.ravel() < bx1 + 1) & (CY.ravel() > by0 - 1) & (CY.ravel() < by1 + 1))
        occ[sel] = np.minimum(occ[sel], shapely.distance(ls_, shapely.points(CX.ravel()[sel], CY.ravel()[sel])))
        route_info[l['id']] = chosen
    return route_info, placed


def end_bearings(route_info):
    """Richtung jeder Straße 1,5 Feldgrößen vor der Stadt (für die Reihenfolge der Anschlüsse)."""
    res = {}
    for l in links:
        pts = route_info[l['id']]
        for c, seq in ((l['a'], pts), (l['b'], pts[::-1])):
            cx, cy = center_of[c]
            p = next((p for p in seq if math.dist(p, (cx, cy)) >= 1.5), seq[-1])
            res[(c, l['id'])] = math.degrees(math.atan2(p[1] - cy, p[0] - cx)) % 360
    return res


# Zwei Durchgänge: Nach dem ersten werden die Anschlusswinkel einer Stadt so getauscht, dass ihre
# Reihenfolge der tatsächlichen Abfahrtsrichtung der Straßen entspricht. Das vermeidet Kreuzungen am Stadtrand.
route_info, placed = plan_routes()
bear = end_bearings(route_info)
swapped = 0
for c in CAPITALS:
    keys = sorted(k for k in conn_angle if k[0] == c)
    if len(keys) < 2:
        continue
    angs = sorted(conn_angle[k] for k in keys)
    order = sorted(keys, key=lambda k: bear[k])
    best = None
    for rot in range(len(angs)):
        cand_ = {k: angs[(i + rot) % len(angs)] for i, k in enumerate(order)}
        cost = sum(ang_diff(cand_[k], bear[k]) for k in keys)
        if best is None or cost < best[0] - 1e-9:
            best = (cost, cand_)
    for k, a_ in best[1].items():
        if a_ != conn_angle[k]:
            swapped += 1
        conn_angle[k] = a_
if swapped:
    route_info, placed = plan_routes()
print('Anschlüsse getauscht:', swapped)

city_zones = {}
for c in CAPITALS:
    cx, cy = center_of[c]
    used = [a for (cc, _), a in conn_angle.items() if cc == c]

    def place(radius, avoid, min_gap):
        cands = []
        for k in range(24):
            a_ = k * 15.0
            for rr_ in (radius, radius * 0.8, radius * 0.6, radius * 1.15):
                x, y = cx + rr_ * math.cos(math.radians(a_)), cy + rr_ * math.sin(math.radians(a_))
                if not land_pt(x, y):
                    continue
                gap = min([ang_diff(a_, u) for u in used] + [360])
                near = min([math.dist((x, y), p) for p in avoid] + [9])
                if near < min_gap:
                    continue
                cands.append((-(min(gap, 90) + 40 * min(near, 0.4)), abs(rr_ - radius), k, x, y, a_))
                break
        if not cands:
            return cx, cy, None
        best = min(cands)
        return best[3], best[4], best[5]

    taken = []
    fx, fy, fa = place(0.27, taken, 0.18)
    taken.append((fx, fy))
    ix, iy, ia = place(0.27, taken, 0.22)
    taken.append((ix, iy))
    lms = []
    order = {'wahrzeichen': 0, 'bedeutend': 1, 'klein': 2}
    for lm in sorted(landmarks_by_city.get(c, []), key=lambda m: order.get(m['size'], 3)):
        lx, ly, _ = place(0.13 if not lms else 0.2, taken, 0.14)
        taken.append((lx, ly))
        lms.append(dict(id=lm['id'], pos=hpt(lx, ly)))
    conns = []
    for (cc, lid), a_ in sorted(conn_angle.items()):
        if cc != c:
            continue
        r_ = math.radians(a_)
        conns.append(dict(link=lid, angle=round(a_, 1),
                          pos=hpt(cx + ZONE_EDGE * math.cos(r_), cy + ZONE_EDGE * math.sin(r_))))
    city_zones[c] = dict(center=hpt(cx, cy), radius=ZONE_R, edge=ZONE_EDGE,
                         factory=hpt(fx, fy), institute=hpt(ix, iy), landmarks=lms, connections=conns)


# ---------------------------------------------------------------- Abschnitte, Höhen und Stil
TUNNEL_H = 1500        # Boden über diesem Wert auf einer Gebirgsstraße → Tunnel
SERP_GRADE = 3.0       # Steigung in % ab der Serpentinen gezeichnet werden
MIN_GAP = 0.03         # Mindestabstand zweier Routenpunkte
MEERENGE = 0.5         # Wasserstrecken einer Landverbindung bis zu dieser Länge sind Brücken
river_lines_out = [(r['name'], LineString(r['points'])) for r in rivers]


def grade_pct(p, q):
    d = math.dist(p[:2], q[:2]) * UNIT_KM * 1000
    return abs(q[2] - p[2]) / d * 100 if d > 0 else 0.0


junctions = []
corridor_all = set()
for l in links:
    pts = route_info[l['id']]
    # Flussquerungen als eigene kurze Abschnitte einfügen
    out_pts, bridge_at, locked = [pts[0]], [], {0}
    for p, q in zip(pts, pts[1:]):
        seg = LineString([p, q])
        hits = []
        for name, rl in river_lines_out:
            x_ = seg.intersection(rl)
            for g in getattr(x_, 'geoms', [x_]):
                if g.geom_type == 'Point':
                    hits.append((seg.project(g), name))
        for s_, name in sorted(hits):
            if water_at(*seg.interpolate(s_).coords[0]):
                continue
            a_ = max(0.0, s_ - 0.04)
            b_ = min(seg.length, s_ + 0.04)
            pa_ = seg.interpolate(a_).coords[0]
            pb_ = seg.interpolate(b_).coords[0]
            # Punkte enger als MIN_GAP werden zusammengelegt, damit keine Scheinsteigungen entstehen
            if math.dist(out_pts[-1], pa_) >= MIN_GAP:
                out_pts.append(pa_)
            elif len(out_pts) - 1 not in locked:
                out_pts[-1] = pa_
            bridge_at.append((len(out_pts) - 1, name))
            out_pts.append(pb_)
            locked |= {len(out_pts) - 2, len(out_pts) - 1}
        last = q is pts[-1]
        if math.dist(out_pts[-1], q) >= MIN_GAP:
            out_pts.append(q)
        elif last or len(out_pts) - 1 not in locked:
            out_pts[-1] = q
    pts = out_pts
    wat = [water_at(*p) for p in pts]
    hs = [0 if w else int(round(float(sample(*p)))) for p, w in zip(pts, wat)]
    n = len(pts)
    kind = ['road'] * (n - 1)
    extra = [dict() for _ in range(n - 1)]
    # Wasserstrecken: Fähre bzw. Meerenge
    k = 0
    while k < n:
        if not wat[k]:
            k += 1
            continue
        s_ = k
        while k < n and wat[k]:
            k += 1
        a_, b_ = max(0, s_ - 1), min(n - 1, k)
        length = sum(math.dist(pts[i], pts[i + 1]) for i in range(a_, b_))
        lake = any(lake_at(*pts[i]) for i in range(s_, k))
        # Fährverbindung des Spiels oder breiteres Wasser → Fähre; kurze Meerengen und Seearme → Brücke
        if l['ferry'] or length > MEERENGE:
            typ, ex = 'ferry', {}
        else:
            typ, ex = 'bridge', dict(water='See' if lake else 'Meer')
        for i in range(a_, b_):
            kind[i] = typ
            extra[i] = dict(ex)
        if typ == 'bridge':
            deck = max(hs[a_], hs[b_])
            for i in range(a_ + 1, b_):
                hs[i] = deck
    for i, name in bridge_at:
        if kind[i] == 'road':
            kind[i] = 'bridge'
            extra[i] = dict(river=name)
            deck = (hs[i] + hs[i + 1]) // 2
            hs[i] = hs[i + 1] = deck
    # Tunnel: zusammenhängende Punkte über TUNNEL_H
    k = 0
    while k < n:
        if hs[k] < TUNNEL_H or wat[k]:
            k += 1
            continue
        s_ = k
        while k < n and hs[k] >= TUNNEL_H and not wat[k]:
            k += 1
        a_, b_ = max(0, s_ - 1), min(n - 1, k)
        for i in range(a_ + 1, b_):
            hs[i] = int(round(hs[a_] + (hs[b_] - hs[a_]) * (i - a_) / (b_ - a_)))
        for i in range(a_, b_):
            kind[i] = 'tunnel'
            extra[i] = dict(portals=[[round(pts[a_][0], 3), round(pts[a_][1], 3), hs[a_]],
                                     [round(pts[b_][0], 3), round(pts[b_][1], 3), hs[b_]]])
    route = [[round(x, 3), round(y, 3), h] for (x, y), h in zip(pts, hs)]
    for i in range(n - 1):
        if kind[i] == 'road' and grade_pct(route[i], route[i + 1]) >= SERP_GRADE:
            extra[i] = dict(serpentine=True)
    segs = []
    for i in range(n - 1):
        key = (kind[i], json.dumps(extra[i], sort_keys=True))
        if segs and segs[-1][0] == key and segs[-1][2] == i:
            segs[-1][2] = i + 1
        else:
            segs.append([key, i, i + 1])
    segments = [dict(type=k_[0], **{'from': a_, 'to': b_}, **json.loads(k_[1])) for k_, a_, b_ in segs]
    # Stil
    land_tiles_ = [axial_round(x, y) for (x, y), w in zip(pts, wat) if not w]
    tt = [terrain.get(t, 'sea') for t in land_tiles_] or ['plain']
    share = lambda *ks: sum(x in ks for x in tt) / len(tt)
    maxg = max([grade_pct(route[i], route[i + 1]) for i in range(n - 1) if kind[i] == 'road'] + [0])
    ground_max = max(hs)
    tunnels = any(s['type'] == 'tunnel' for s in segments)
    if tunnels or ground_max >= 1000 or share('mountain') >= 0.25:
        style = 'gebirge'
    elif l['ferry'] or share('coast') >= 0.4:
        style = 'kueste'
    elif share('forest') >= 0.5:
        style = 'wald'
    elif share('plain', 'coast') >= 0.6 and maxg < 2 and deg[l['a']] >= 4 and deg[l['b']] >= 4:
        style = 'autobahn'
    else:
        style = 'land'
    corridor = []
    for x, y in densify([tuple(p[:2]) for p in route], 0.1):
        t = axial_round(x, y)
        if t in tile_set and t not in corridor and not water_at(x, y):
            corridor.append(t)
    corridor_all |= set(corridor)
    l['route'] = route
    l['segments'] = segments
    l['style'] = style
    l['corridor'] = [list(t) for t in corridor]

# Kreuzungen
lids = sorted(l['id'] for l in links)
geom = {l['id']: LineString([p[:2] for p in l['route']]) for l in links}
for i, a_ in enumerate(lids):
    for b_ in lids[i + 1:]:
        x_ = geom[a_].intersection(geom[b_])
        for g in getattr(x_, 'geoms', [x_]):
            if g.is_empty:
                continue
            p = g.centroid if g.geom_type != 'Point' else g
            junctions.append(dict(pos=hpt(p.x, p.y), links=[a_, b_],
                                  art='Fähre' if water_at(p.x, p.y) else 'Kreuzung'))
print('Routen:', len(links), 'Kreuzungen', len(junctions), 'Stile',
      Counter(l['style'] for l in links), 'Abschnitte', Counter(s['type'] for l in links for s in l['segments']))

out = dict(
    note='Erzeugt von scripts/geo/build_hexmap.py aus Natural-Earth-Daten. Nicht von Hand ändern.',
    neighbourKm=NEIGHBOUR_KM, radius=RADIUS, center=CENTER_LONLAT,
    tiles=[[q, r, terrain[(q, r)][0], *sorted(river_tiles.get((q, r), []))] for q, r in tiles],
    capitals=[{k: c[k] for k in ('id', 'name', 'country', 'lon', 'lat', 'q', 'r', 'x', 'y', 'terrain', 'mountainBonus', 'links')} for c in caps],
    links=links,
    rivers=rivers,
    moved=[dict(id=c, from_=list(a), to=list(b)) for c, a, b in moved],
    # ---- Diorama-Daten (siehe MAP_SOURCES.md, Abschnitt „Diorama-Daten“)
    units=dict(xy='Feldgrößen wie hexCenter (Mittelpunkt–Ecke = 1, ≈ 63,5 km), x nach Osten, y nach Süden',
               h='Meter über dem Meer, Näherung aus Natural-Earth-Rastern, auf 10 m gerundet',
               hc='Ecke k liegt bei Winkel 30° + k·60° (0° = Osten, 90° = Süden)'),
    h=[tile_h[t] for t in tiles],
    hc=[tile_hc[t] for t in tiles],
    ridges=ridges,
    coast=coast,
    cityZones=city_zones,
    junctions=junctions,
    corridorWidth=0.18,
    corridorTiles=sorted([list(t) for t in corridor_all]),
    network=network_report,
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
    segcol = dict(road=(250, 240, 220), bridge=(255, 200, 0), tunnel=(200, 0, 0), ferry=(20, 20, 160))
    for l in links:
        for sg in l['segments']:
            d.line([(ox + K * p[0], oy + K * p[1]) for p in l['route'][sg['from']:sg['to'] + 1]],
                   fill=segcol[sg['type']], width=2)
    for jn in junctions:
        x, y = jn['pos'][:2]
        d.rectangle([ox + K * x - 3, oy + K * y - 3, ox + K * x + 3, oy + K * y + 3], outline=(255, 0, 255))
    for cz in city_zones.values():
        x, y = cz['center'][:2]
        d.ellipse([ox + K * (x - ZONE_EDGE), oy + K * (y - ZONE_EDGE), ox + K * (x + ZONE_EDGE), oy + K * (y + ZONE_EDGE)], outline=(0, 0, 0))
    for c in caps:
        cx, cy = hex_center(c['q'], c['r'])
        d.ellipse([ox + K * cx - 5, oy + K * cy - 5, ox + K * cx + 5, oy + K * cy + 5], fill=(200, 30, 30) if c['mountainBonus'] else (255, 255, 255))
        d.text((ox + K * cx + 6, oy + K * cy - 6), c['name'], fill=(0, 0, 0))
    img.save(PREVIEW)
    # zweites Vorschaubild: Höhenfeld mit Kämmen
    hv = np.clip(field / 2500, 0, 1)
    rgb = np.stack([60 + 195 * hv, 120 + 120 * hv, 60 + 160 * hv], -1)
    rgb[~is_land_px] = (90, 130, 170)
    himg = Image.fromarray(rgb.astype(np.uint8)).resize((NX * 2, NY * 2))
    hd = ImageDraw.Draw(himg)
    P2 = lambda x, y: ((x - XMIN) * RES * 2, (y - YMIN) * RES * 2)
    for rg in ridges:
        hd.line([P2(*p) for p in rg['points']], fill=(200, 0, 0), width=2)
    for c in caps:
        x, y = P2(*hex_center(c['q'], c['r']))
        hd.text((x + 4, y - 6), c['name'], fill=(0, 0, 0))
    himg.save(PREVIEW.replace('.png', '_hoehe.png'))
