"""Prüft die Straßenführung in src/data/hexmap.json.

Gemeldet werden:
  1. Schnittpunkte zweier Straßen ohne Eintrag in `junctions`
  2. Straßen durch Stadtzonen (außer am eigenen Anschlusspunkt)
  3. Steigungssprünge (Steigung über dem Grenzwert des Abschnittstyps)
  4. Überlagerungen (zwei Straßen näher als 0,1 Feldgrößen auf einer Strecke)
Zusätzlich: Anfang und Ende jeder Straße liegen auf den Anschlusspunkten der Stadtzonen,
Abschnitte decken die Route lückenlos ab, Einträge in `junctions` gehören zu echten Schnittpunkten.

Aufruf:  python3 scripts/geo/check_routes.py [hexmap.json]
Kommt ohne Zusatzpakete aus. Rückgabewert 0 = keine Probleme, 1 = Probleme gefunden.
"""
from __future__ import annotations
import json, math, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'src/data/hexmap.json'
UNIT_M = 110000 / math.sqrt(3)          # eine Feldgröße in Metern

# Grenzwerte der Steigung in Prozent je Abschnittstyp
MAX_GRADE = dict(road=3.0, serpentine=10.0, bridge=3.0, tunnel=3.0, ferry=0.0)
OVERLAP_D = 0.1        # Mindestabstand zweier Straßen in Feldgrößen
JUNCTION_R = 0.15      # Umkreis, in dem ein Schnittpunkt als Kreuzung gilt
EPS = 1e-6

data = json.loads(SRC.read_text())
links = data['links']
zones = data['cityZones']
junctions = data.get('junctions', [])
problems: list[str] = []


def seg_inter(p1, p2, p3, p4):
    """Schnittpunkt zweier Strecken oder None."""
    d = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0])
    if abs(d) < 1e-12:
        return None
    t = ((p3[0] - p1[0]) * (p4[1] - p3[1]) - (p3[1] - p1[1]) * (p4[0] - p3[0])) / d
    u = ((p3[0] - p1[0]) * (p2[1] - p1[1]) - (p3[1] - p1[1]) * (p2[0] - p1[0])) / d
    if -EPS <= t <= 1 + EPS and -EPS <= u <= 1 + EPS:
        return p1[0] + t * (p2[0] - p1[0]), p1[1] + t * (p2[1] - p1[1])
    return None


def pt_seg(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    L2 = dx * dx + dy * dy
    t = 0 if L2 == 0 else max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2))
    return math.dist(p, (a[0] + t * dx, a[1] + t * dy))


def densify(pts, step):
    out = [pts[0]]
    for p, q in zip(pts, pts[1:]):
        n = max(1, math.ceil(math.dist(p, q) / step))
        out += [(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n) for k in range(1, n + 1)]
    return out


def bbox(pts, pad=0.0):
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return min(xs) - pad, min(ys) - pad, max(xs) + pad, max(ys) + pad


def boxes_meet(a, b):
    return a[0] <= b[2] and b[0] <= a[2] and a[1] <= b[3] and b[1] <= a[3]


xy = {l['id']: [tuple(p[:2]) for p in l['route']] for l in links}
box = {k: bbox(v, OVERLAP_D) for k, v in xy.items()}
ids = sorted(xy)

# ---------------------------------------------------------------- 0. Grundform
for l in links:
    r = l['route']
    if len(r) < 2:
        problems.append(f'{l["id"]}: Route hat weniger als 2 Punkte')
        continue
    for c, p in ((l['a'], r[0]), (l['b'], r[-1])):
        z = zones[c]
        conn = [x for x in z['connections'] if x['link'] == l['id']]
        if not conn or math.dist(conn[0]['pos'][:2], p[:2]) > 1e-3:
            problems.append(f'{l["id"]}: beginnt/endet nicht am Anschlusspunkt von {c}')
        if math.dist(z['center'][:2], p[:2]) < z['edge'] - 1e-3:
            problems.append(f'{l["id"]}: beginnt/endet innerhalb der Stadtzone von {c}')
    pos = 0
    for s in l['segments']:
        if s['from'] != pos or s['to'] <= s['from']:
            problems.append(f'{l["id"]}: Abschnitte lückenhaft bei Punkt {pos}')
        pos = s['to']
        if s['type'] == 'bridge' and not (s.get('river') or s.get('water')):
            problems.append(f'{l["id"]}: Brücke ohne Gewässer')
        if s['type'] == 'tunnel' and len(s.get('portals', [])) != 2:
            problems.append(f'{l["id"]}: Tunnel ohne zwei Portale')
    if pos != len(r) - 1:
        problems.append(f'{l["id"]}: Abschnitte enden bei {pos}, Route hat {len(r) - 1} Strecken')

# ---------------------------------------------------------------- 1. Schnittpunkte
crossings = []
for i, a in enumerate(ids):
    for b in ids[i + 1:]:
        if not boxes_meet(box[a], box[b]):
            continue
        pa, pb = xy[a], xy[b]
        for k in range(len(pa) - 1):
            sa = bbox(pa[k:k + 2])
            for m in range(len(pb) - 1):
                if not boxes_meet(sa, bbox(pb[m:m + 2])):
                    continue
                x = seg_inter(pa[k], pa[k + 1], pb[m], pb[m + 1])
                if x:
                    crossings.append((a, b, x))
for a, b, x in crossings:
    if not any(set(j['links']) == {a, b} and math.dist(j['pos'][:2], x) < JUNCTION_R for j in junctions):
        problems.append(f'Schnittpunkt ohne Kreuzung: {a} × {b} bei ({x[0]:.2f}, {x[1]:.2f})')
for j in junctions:
    if not any({a, b} == set(j['links']) and math.dist(j['pos'][:2], x) < JUNCTION_R for a, b, x in crossings):
        problems.append(f'Kreuzung ohne Schnittpunkt: {" × ".join(j["links"])}')

# ---------------------------------------------------------------- 2. Stadtzonen
for l in links:
    pts = densify(xy[l['id']], 0.05)
    hit = set()
    for c, z in zones.items():
        cx, cy = z['center'][:2]
        for k, p in enumerate(pts):
            d = math.dist(p, (cx, cy))
            if d < z['edge'] - 1e-3:
                own_end = c in (l['a'], l['b']) and d > z['edge'] - 0.02
                if not own_end:
                    hit.add(c)
                    break
    for c in sorted(hit):
        problems.append(f'{l["id"]}: führt durch die Stadtzone von {c}')

# ---------------------------------------------------------------- 3. Steigungen
for l in links:
    r = l['route']
    for s in l['segments']:
        kind = 'serpentine' if s.get('serpentine') else s['type']
        for k in range(s['from'], s['to']):
            p, q = r[k], r[k + 1]
            d = math.dist(p[:2], q[:2]) * UNIT_M
            g = abs(q[2] - p[2]) / d * 100 if d > 0 else 0
            if kind == 'ferry':
                continue
            if g > MAX_GRADE[kind] + 1e-9:
                problems.append(f'{l["id"]}: Steigungssprung {g:.1f} % ({kind}) zwischen Punkt {k} und {k + 1}')

# ---------------------------------------------------------------- 4. Überlagerungen
def near_zone(p):
    return any(math.dist(p, z['center'][:2]) < z['edge'] + 0.3 for z in zones.values())


def near_junction(p):
    return any(math.dist(p, j['pos'][:2]) < JUNCTION_R + OVERLAP_D for j in junctions)


for i, a in enumerate(ids):
    for b in ids[i + 1:]:
        if not boxes_meet(box[a], box[b]):
            continue
        pb = xy[b]
        run = 0
        worst = None
        for p in densify(xy[a], 0.05):
            if near_zone(p) or near_junction(p):
                run = 0
                continue
            close = any(pt_seg(p, pb[m], pb[m + 1]) < OVERLAP_D for m in range(len(pb) - 1)
                        if boxes_meet((p[0], p[1], p[0], p[1]), bbox(pb[m:m + 2], OVERLAP_D)))
            run = run + 1 if close else 0
            if run >= 2 and worst is None:
                worst = p
        if worst:
            problems.append(f'Überlagerung: {a} und {b} bei ({worst[0]:.2f}, {worst[1]:.2f})')

print(f'Geprüft: {len(links)} Straßen, {sum(len(l["route"]) for l in links)} Punkte, '
      f'{len(crossings)} Schnittpunkte, {len(junctions)} Kreuzungen')
if problems:
    print(f'{len(problems)} Problem(e):')
    for p in problems:
        print('  -', p)
    sys.exit(1)
print('0 Probleme')
