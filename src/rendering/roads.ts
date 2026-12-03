/**
 * Straßen, Brücken, Tunnel und Fähren.
 *
 * Grundlage sind die geplanten Routen aus `hexmap.json` (A*-Feinplanung, siehe MAP_SOURCES.md):
 * - Unbebaute Verbindungen erscheinen als schmaler Feldweg (Fähren als gestrichelte Seelinie).
 * - Gebaute Straßen: graue Asphaltfahrbahn mit Markierung; Besitz zeigen farbige Randstreifen,
 *   Meilensteine und eine Fahne in der Spielerfarbe.
 * - Brücken (Flussquerungen) mit Pfeilern, Tunnelportale im Gebirge, Anleger an Fährhäfen.
 */
import * as T from 'three'
import { linkById, links } from '../core/map'
import { routeById, type Route } from './geo'
import { asphaltTexture, dirtTexture } from './textures'
import { flagModel } from './models'

type V = T.Vector3
type Kind = 'road' | 'bridge' | 'tunnel' | 'ferry'
interface Path {
  pts: V[]
  kind: Kind[]
  /** Teilstrecken [start, ende) für Brücken und Tunnel in Indizes von pts */
  bridges: [number, number][]
  tunnels: [number, number][]
}

const LIFT = 0.012

export function buildRoads(heightAt: (x: number, z: number) => number, quality: 'low' | 'medium' | 'high') {
  const group = new T.Group()
  group.name = 'roads'
  const planLayer = new T.Group()
  const builtLayer = new T.Group()
  const hiLayer = new T.Group()
  const pickLayer = new T.Group()
  group.add(planLayer, builtLayer, hiLayer, pickLayer)

  const ground = (x: number, z: number) => Math.max(heightAt(x, z), 0.006)

  // ---------------------------------------------------------------- Pfade verdichten
  function densify(r: Route): Path {
    const kindOf = (i: number): Kind => r.segments.find((s) => i >= s.from && i < s.to)?.type ?? 'road'
    const pts: V[] = []
    const kind: Kind[] = []
    for (let i = 0; i < r.points.length - 1; i++) {
      const [ax, ay] = r.points[i],
        [bx, by] = r.points[i + 1]
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.05))
      for (let k = 0; k < n; k++) {
        const t = k / n
        pts.push(new T.Vector3(ax + (bx - ax) * t, 0, ay + (by - ay) * t))
        kind.push(kindOf(i))
      }
    }
    const last = r.points[r.points.length - 1]
    pts.push(new T.Vector3(last[0], 0, last[1]))
    kind.push(kind[kind.length - 1] ?? 'road')
    // Glätten (Chaikin-ähnlich, Enden fest)
    for (let pass = 0; pass < 2; pass++)
      for (let i = 1; i < pts.length - 1; i++) if (kind[i] === kind[i - 1] && kind[i] === kind[i + 1]) pts[i].lerpVectors(pts[i - 1], pts[i + 1], 0.5).lerp(pts[i], 0.5)
    // Höhen
    for (const p of pts) p.y = ground(p.x, p.z) + LIFT
    const spans = (k: Kind) => {
      const out: [number, number][] = []
      let s = -1
      kind.forEach((x, i) => {
        if (x === k && s < 0) s = i
        if (x !== k && s >= 0) (out.push([Math.max(0, s - 1), i]), (s = -1))
      })
      if (s >= 0) out.push([Math.max(0, s - 1), kind.length - 1])
      return out
    }
    const bridges = spans('bridge')
    const tunnels = spans('tunnel')
    // Brücken: gerade, leicht gewölbte Fahrbahn über die Ufer
    for (const [a, b] of bridges) {
      const ya = pts[a].y,
        yb = pts[b].y
      for (let i = a; i <= b; i++) {
        const t = (i - a) / Math.max(1, b - a)
        pts[i].y = Math.max(ya + (yb - ya) * t + Math.sin(t * Math.PI) * 0.035, 0.05)
      }
    }
    // Ferry: auf Wasserhöhe
    kind.forEach((k, i) => k === 'ferry' && (pts[i].y = Math.max(pts[i].y, 0.02)))
    return { pts, kind, bridges, tunnels }
  }
  const paths = new Map<string, Path>()
  for (const l of links) {
    const r = routeById.get(l.id)
    if (r && r.points.length > 1) paths.set(l.id, densify(r))
  }

  // ---------------------------------------------------------------- Band entlang eines Pfades
  function strip(pts: V[], width: number, mat: T.Material, opts: { lift?: number; follow?: boolean; offset?: number; vScale?: number } = {}) {
    if (pts.length < 2) return null
    const { lift = 0, follow = true, offset = 0, vScale = 1 } = opts
    const pos: number[] = [],
      uv: number[] = [],
      idx: number[] = []
    let len = 0
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]
      const a = pts[Math.max(0, i - 1)],
        b = pts[Math.min(pts.length - 1, i + 1)]
      const dx = b.x - a.x,
        dz = b.z - a.z
      const dl = Math.hypot(dx, dz) || 1
      const sx = -dz / dl,
        sz = dx / dl
      if (i > 0) len += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z)
      for (const side of [1, -1]) {
        const o = offset + (side * width) / 2
        const x = p.x + sx * o,
          z = p.z + sz * o
        const y = follow ? Math.max(p.y, ground(x, z) + LIFT * 0.6) : p.y
        pos.push(x, y + lift, z)
      }
      uv.push(0, (len / width) * 0.25 * vScale, 1, (len / width) * 0.25 * vScale)
      if (i < pts.length - 1) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    const m = new T.Mesh(g, mat)
    m.receiveShadow = true
    return m
  }
  /** Teilt ein Stück in Land- und Seeabschnitte. */
  function byKind(p: Path, run: V[]) {
    const out: { ferry: boolean; pts: V[] }[] = []
    for (const pt of run) {
      const i = p.pts.indexOf(pt)
      const ferry = p.kind[i] === 'ferry'
      const last = out[out.length - 1]
      if (last && last.ferry === ferry) last.pts.push(pt)
      else {
        out.push({ ferry, pts: last ? [last.pts[last.pts.length - 1], pt] : [pt] })
      }
    }
    return out.filter((x) => x.pts.length > 1)
  }
  /** Teilstücke ohne Tunnel (dort verschwindet die Straße im Berg). */
  function visibleRuns(p: Path) {
    const runs: V[][] = []
    let cur: V[] = []
    p.pts.forEach((pt, i) => {
      const inTunnel = p.tunnels.some(([a, b]) => i > a && i < b)
      if (inTunnel) {
        if (cur.length > 1) runs.push(cur)
        cur = []
      } else cur.push(pt)
    })
    if (cur.length > 1) runs.push(cur)
    return runs
  }

  // ---------------------------------------------------------------- Materialien
  const po = (f: number) => ({ polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f })
  const dirtMat = new T.MeshStandardMaterial({ map: dirtTexture(), transparent: true, roughness: 1, ...po(-2) })
  const ferryMat = new T.MeshBasicMaterial({ color: '#f3efe2', transparent: true, opacity: 0.75, ...po(-2) })
  const asphalt1 = new T.MeshStandardMaterial({ map: asphaltTexture('single'), roughness: 0.82, ...po(-6) })
  const asphalt2 = new T.MeshStandardMaterial({ map: asphaltTexture('double'), roughness: 0.82, ...po(-6) })
  const shoulderMat = new T.MeshStandardMaterial({ color: '#b7ab8f', roughness: 0.95, ...po(-4) })
  const hiMat = new T.MeshBasicMaterial({ color: '#ffd45a', transparent: true, opacity: 0.55, depthWrite: false, ...po(-8) })
  const pickMat = new T.MeshBasicMaterial({ visible: false })
  const stoneMat = new T.MeshStandardMaterial({ color: '#b9ae99', roughness: 0.85 })
  const steelMat = new T.MeshStandardMaterial({ color: '#66737c', roughness: 0.5, metalness: 0.5 })
  const woodMat = new T.MeshStandardMaterial({ color: '#7a5c3e', roughness: 0.9 })
  const railMat = new T.MeshStandardMaterial({ color: '#c9ccd0', roughness: 0.4, metalness: 0.6 })
  const colorMats = new Map<string, T.MeshStandardMaterial>()
  const colorMat = (c: string) => colorMats.get(c) ?? (colorMats.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.55, ...po(-5) })), colorMats.get(c)!)

  // ---------------------------------------------------------------- Planungsnetz (immer sichtbar)
  const dashes = (pts: V[], mat: T.Material, w: number, on = 0.12, off = 0.1) => {
    const g = new T.Group()
    let acc = 0,
      cur: V[] = [pts[0]],
      drawing = true
    for (let i = 1; i < pts.length; i++) {
      acc += pts[i].distanceTo(pts[i - 1])
      cur.push(pts[i])
      if (acc >= (drawing ? on : off)) {
        if (drawing) {
          const m = strip(cur, w, mat, { follow: false, lift: 0.004 })
          if (m) g.add(m)
        }
        drawing = !drawing
        acc = 0
        cur = [pts[i]]
      }
    }
    return g
  }
  const piersOf = (p: Path, a: number, b: number, mat: T.Material, w: number) => {
    const g = new T.Group()
    const span = p.pts[a].distanceTo(p.pts[b])
    const n = Math.max(1, Math.round(span / 0.16))
    for (let k = 1; k < n; k++) {
      const i = Math.round(a + ((b - a) * k) / n)
      const pt = p.pts[i]
      const base = Math.min(heightAt(pt.x, pt.z), 0) - 0.06
      const h = pt.y - base
      const pier = new T.Mesh(new T.BoxGeometry(w * 0.55, h, w * 0.4), mat)
      const dir = p.pts[Math.min(p.pts.length - 1, i + 1)].clone().sub(p.pts[Math.max(0, i - 1)])
      pier.rotation.y = -Math.atan2(dir.z, dir.x)
      pier.position.set(pt.x, base + h / 2 - 0.005, pt.z)
      pier.castShadow = quality !== 'low'
      g.add(pier)
    }
    return g
  }
  const portal = (pt: V, toward: V) => {
    const g = new T.Group()
    const dir = toward.clone().sub(pt).setY(0).normalize()
    const arch = new T.Mesh(new T.TorusGeometry(0.06, 0.022, 6, 12, Math.PI), stoneMat)
    const wall = new T.Mesh(new T.BoxGeometry(0.22, 0.12, 0.05), stoneMat)
    wall.position.y = 0.05
    const hole = new T.Mesh(new T.CircleGeometry(0.058, 12, 0, Math.PI), new T.MeshBasicMaterial({ color: '#121417' }))
    hole.position.z = 0.026
    arch.position.z = 0.03
    g.add(wall, arch, hole)
    g.position.copy(pt)
    g.rotation.y = Math.atan2(dir.x, dir.z) + Math.PI
    return g
  }
  const jetty = (pt: V, toward: V) => {
    const g = new T.Group()
    const dir = toward.clone().sub(pt).setY(0).normalize()
    const deck = new T.Mesh(new T.BoxGeometry(0.06, 0.02, 0.26), woodMat)
    deck.position.set(0, 0.03, 0.13)
    g.add(deck)
    for (const z of [0.05, 0.22]) {
      const post = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 0.1, 4), woodMat)
      post.position.set(0.035, 0.0, z)
      g.add(post)
    }
    g.position.set(pt.x, 0, pt.z)
    g.rotation.y = Math.atan2(dir.x, dir.z)
    return g
  }
  const boat = (color = '#f4f0e5') => {
    const g = new T.Group()
    const hull = new T.Mesh(new T.CylinderGeometry(0.035, 0.03, 0.2, 6, 1), new T.MeshStandardMaterial({ color: '#f4f0e5', roughness: 0.6 }))
    hull.rotation.z = Math.PI / 2
    hull.scale.set(1, 1, 1.4)
    const cabin = new T.Mesh(new T.BoxGeometry(0.08, 0.035, 0.05), new T.MeshStandardMaterial({ color: '#2f4858' }))
    cabin.position.y = 0.04
    const stack = new T.Mesh(new T.CylinderGeometry(0.01, 0.012, 0.05, 6), new T.MeshStandardMaterial({ color }))
    stack.position.set(-0.02, 0.07, 0)
    g.add(hull, cabin, stack)
    g.traverse((o) => (o.castShadow = quality !== 'low'))
    return g
  }

  const boats: { obj: T.Object3D; curve: T.CatmullRomCurve3; phase: number }[] = []
  const carGeo = new T.BoxGeometry(0.03, 0.016, 0.016)
  carGeo.translate(0, 0.008, 0)
  const carMats = ['#c8433a', '#f4f0e5', '#2c3e50', '#d9a43a', '#5b7f9a'].map((c) => new T.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.3 }))
  const cars: { obj: T.Mesh; pts: V[]; phase: number; dir: number; off: number; speed: number }[] = []
  for (const [id, p] of paths) {
    const l = linkById.get(id)!
    const runs = visibleRuns(p)
    for (const run of runs) {
      // Feldweg; Seeabschnitte als gestrichelte Linie
      for (const part of byKind(p, run)) {
        if (part.ferry) planLayer.add(dashes(part.pts, ferryMat, 0.035))
        else {
          const m = strip(part.pts, 0.055, dirtMat, { lift: 0.002 })
          if (m) planLayer.add(m)
        }
      }
      const hi = strip(run, 0.28, hiMat, { lift: 0.02 })
      if (hi) {
        hi.visible = false
        hi.userData.link = id
        hiLayer.add(hi)
      }
      const pick = strip(run, 0.55, pickMat, { lift: 0.03, follow: false })
      if (pick) {
        pick.userData.pick = { kind: 'link', id }
        pickLayer.add(pick)
      }
    }
    // Brücken
    for (const [a, b] of p.bridges) {
      const span = p.pts[a].distanceTo(p.pts[b])
      const mat = span > 0.5 ? steelMat : stoneMat
      const deck = strip(p.pts.slice(a, b + 1), 0.1, mat, { follow: false, lift: -0.012 })
      if (deck) {
        deck.castShadow = quality !== 'low'
        planLayer.add(deck)
      }
      planLayer.add(piersOf(p, a, b, mat, 0.1))
      // Geländer
      for (const side of [-0.05, 0.05]) {
        const rail = strip(p.pts.slice(a, b + 1), 0.008, railMat, { follow: false, lift: 0.025, offset: side })
        if (rail) planLayer.add(rail)
      }
    }
    // Tunnelportale
    for (const [a, b] of p.tunnels) {
      planLayer.add(portal(p.pts[a], p.pts[Math.min(b, a + 2)]))
      planLayer.add(portal(p.pts[b], p.pts[Math.max(a, b - 2)]))
    }
    // Fähren: Anleger und Schiff
    if (l.ferry) {
      const f = p.kind.indexOf('ferry'),
        t = p.kind.lastIndexOf('ferry')
      if (f >= 0) {
        planLayer.add(jetty(p.pts[Math.max(0, f)], p.pts[Math.min(p.pts.length - 1, f + 3)]))
        planLayer.add(jetty(p.pts[Math.min(p.pts.length - 1, t + 1)], p.pts[Math.max(0, t - 2)]))
        const curve = new T.CatmullRomCurve3(p.pts.slice(Math.max(0, f), t + 2).map((x) => new T.Vector3(x.x, 0.03, x.z)))
        const b = boat()
        planLayer.add(b)
        boats.push({ obj: b, curve, phase: (id.length * 0.137) % 1 })
      }
    }
  }

  // ---------------------------------------------------------------- Gebaute Straßen
  const built = new Map<string, { node: T.Group; owner: string }>()
  function buildRoad(id: string, color: string) {
    const p = paths.get(id)
    const l = linkById.get(id)!
    const g = new T.Group()
    if (!p) return g
    const style = routeById.get(id)?.style ?? 'land'
    const wide = style === 'autobahn'
    const w = wide ? 0.095 : 0.07
    for (const run of visibleRuns(p)) {
      if (l.ferry) {
        for (const part of byKind(p, run)) {
          if (part.ferry) g.add(dashes(part.pts, colorMat(color), 0.05, 0.1, 0.08))
          else {
            const road = strip(part.pts, 0.07, asphalt1, { lift: 0.007, vScale: 0.6 })
            const edge = strip(part.pts, 0.094, colorMat(color), { lift: 0.005 })
            ;[edge, road].forEach((m) => m && g.add(m))
          }
        }
        continue
      }
      const sh = strip(run, w + 0.045, shoulderMat, { lift: 0.003 })
      const edge = strip(run, w + 0.024, colorMat(color), { lift: 0.005 })
      const road = strip(run, w, wide ? asphalt2 : asphalt1, { lift: 0.007, vScale: 0.6 })
      ;[sh, edge, road].forEach((m) => m && g.add(m))
      // Leitplanken im Gebirge und an der Autobahn
      if (style === 'gebirge' || wide)
        for (const side of [-(w / 2 + 0.02), w / 2 + 0.02]) {
          const rail = strip(run, 0.006, railMat, { lift: 0.022, offset: side })
          if (rail) g.add(rail)
        }
    }
    // Meilensteine in Spielerfarbe
    const stoneGeo = new T.BoxGeometry(0.018, 0.04, 0.012)
    let acc = 0
    for (let i = 1; i < p.pts.length; i++) {
      acc += p.pts[i].distanceTo(p.pts[i - 1])
      if (acc > 0.55 && p.kind[i] === 'road') {
        acc = 0
        const a = p.pts[i - 1],
          b = p.pts[i]
        const d = b.clone().sub(a).setY(0).normalize()
        const off = (l.ferry ? 0.05 : 0.1) * (i % 2 ? 1 : -1)
        const x = b.x - d.z * off,
          z = b.z + d.x * off
        const m = new T.Mesh(stoneGeo, colorMat(color))
        m.position.set(x, ground(x, z) + 0.02, z)
        m.castShadow = quality === 'high'
        g.add(m)
      }
    }
    // Fahne in der Mitte
    const mid = p.pts[Math.floor(p.pts.length / 2)]
    const d = p.pts[Math.min(p.pts.length - 1, Math.floor(p.pts.length / 2) + 1)].clone().sub(mid).setY(0).normalize()
    const flag = flagModel(color)
    const fx = mid.x - d.z * 0.12,
      fz = mid.z + d.x * 0.12
    flag.position.set(fx, l.ferry ? 0.02 : ground(fx, fz), fz)
    flag.scale.setScalar(0.14)
    g.add(flag)
    // Verkehr: zwei kleine Autos je Landstraße (nicht in der Grafikstufe „niedrig“)
    if (quality !== 'low' && !l.ferry)
      for (const run of visibleRuns(p))
        if (run.length > 12)
          for (let k = 0; k < 2; k++) {
            const car = new T.Mesh(carGeo, carMats[(cars.length + k) % carMats.length])
            car.castShadow = quality === 'high'
            g.add(car)
            cars.push({ obj: car, pts: run, phase: (k * 0.5 + (cars.length % 7) * 0.13) % 1, dir: k ? -1 : 1, off: k ? -w / 4 : w / 4, speed: 0.012 + (cars.length % 3) * 0.003 })
          }
    return g
  }

  /** Setzt den Besitz; liefert die neu gebauten Verbindungen (für Animationen). */
  function setOwners(owners: Record<string, string>) {
    const fresh: { id: string; node: T.Group }[] = []
    for (const [id, x] of built)
      if (owners[id] !== x.owner) {
        builtLayer.remove(x.node)
        built.delete(id)
        for (let i = cars.length - 1; i >= 0; i--) if (!cars[i].obj.parent?.parent) cars.splice(i, 1)
      }
    for (const [id, color] of Object.entries(owners)) {
      if (built.has(id)) continue
      const node = buildRoad(id, color)
      builtLayer.add(node)
      built.set(id, { node, owner: color })
      fresh.push({ id, node })
    }
    return fresh
  }
  function highlight(ids: Set<string>) {
    for (const m of hiLayer.children) m.visible = ids.has(m.userData.link)
  }
  function tick(t: number, reduced: boolean) {
    if (reduced) return
    for (const c of cars) {
      if (!c.obj.visible || !c.obj.parent?.visible) continue
      const n = c.pts.length - 1
      const u = (((t / 1000) * c.speed * (40 / n) + c.phase) % 1) * n
      const f = c.dir > 0 ? u : n - u
      const i = Math.min(n - 1, Math.floor(f))
      const a = c.pts[i],
        b = c.pts[i + 1]
      const k = f - i
      const dx = b.x - a.x,
        dz = b.z - a.z
      const dl = Math.hypot(dx, dz) || 1
      const x = a.x + dx * k - (dz / dl) * c.off,
        z = a.z + dz * k + (dx / dl) * c.off
      c.obj.position.set(x, a.y + (b.y - a.y) * k + 0.004, z)
      c.obj.rotation.y = -Math.atan2(dz, dx) + (c.dir > 0 ? 0 : Math.PI)
    }
    for (const b of boats) {
      const k = (t / 60000 + b.phase) % 1
      const u = k < 0.5 ? k * 2 : 2 - k * 2
      const e = u * u * (3 - 2 * u)
      const p = b.curve.getPointAt(e)
      const tan = b.curve.getTangentAt(Math.min(0.999, Math.max(0.001, e)))
      b.obj.position.copy(p)
      b.obj.rotation.y = -Math.atan2(tan.z, tan.x) + (k < 0.5 ? 0 : Math.PI)
    }
    for (const m of hiLayer.children) if (m.visible) ((m as T.Mesh).material as T.MeshBasicMaterial).opacity = 0.4 + Math.sin(t / 260) * 0.15
  }
  /** Mittelpunkt einer Verbindung (für Kamera und Effekte). */
  const midpoint = (id: string) => {
    const p = paths.get(id)
    return p ? p.pts[Math.floor(p.pts.length / 2)].clone() : null
  }
  return { group, pickables: pickLayer.children as T.Mesh[], setOwners, highlight, tick, midpoint, paths }
}
