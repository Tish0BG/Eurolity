/**
 * Wälder und Baumgruppen als Instanzen.
 *
 * - 3 Nadelbaum- und 3 Laubbaumformen; Kronen aus mehreren Kegeln bzw. Kugelclustern,
 *   Stamm und Krone mit Vertexfarben, Farbvariation je Instanz.
 * - Dichte nach Geländetyp und Rauschen (Lichtungen); Nadelbäume im Norden und in der Höhe.
 * - Straßenkorridore, Flüsse, Stadtzonen und Wasser bleiben frei.
 */
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { capitals, hexCenter, rivers, tiles } from '../core/map'
import { cityZones, corridorWidth, LineGrid, routes } from './geo'
import type { Quality } from './terrain'
import { fbm, noise2 } from './terrain'

function paint(g: T.BufferGeometry, color: string, jitter = 0.06, seed = 1) {
  const c = new T.Color(color)
  const n = g.getAttribute('position').count
  const arr = new Float32Array(n * 3)
  const p = g.getAttribute('position')
  for (let i = 0; i < n; i++) {
    const k = 1 + (noise2(p.getX(i) * 9 + seed, p.getY(i) * 9 + p.getZ(i) * 7) - 0.5) * jitter * 2
    arr[i * 3] = c.r * k
    arr[i * 3 + 1] = c.g * k
    arr[i * 3 + 2] = c.b * k
  }
  g.setAttribute('color', new T.BufferAttribute(arr, 3))
  return g
}
function lumpy(g: T.BufferGeometry, amount: number, seed: number) {
  const p = g.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const k = 1 + (noise2(x * 6 + seed, z * 6 + y * 4) - 0.5) * amount
    p.setXYZ(i, x * k, y * (1 + (k - 1) * 0.5), z * k)
  }
  g.computeVertexNormals()
  return g
}
const trunk = (h: number, r = 0.035) => paint(new T.CylinderGeometry(r * 0.7, r, h, 5).translate(0, h / 2, 0), '#5d4631', 0.05)

/** Baumformen, Höhe etwa 1 (wird beim Platzieren skaliert). */
function treeShapes(fine: boolean) {
  const conifer = (tiers: number, width: number, height: number, color: string, seed: number) => {
    const parts = [trunk(0.22)]
    for (let i = 0; i < tiers; i++) {
      const k = 1 - i / tiers
      const h = (height / tiers) * 1.5
      const cone = new T.ConeGeometry(width * (0.45 + k * 0.55), h, fine ? 7 : 6, 1)
      cone.translate(0, 0.18 + (i * height) / tiers + h / 2, 0)
      parts.push(paint(lumpy(cone, 0.18, seed + i), color, 0.1, seed + i))
    }
    return mergeGeometries(parts.map((g) => g.toNonIndexed()))!
  }
  const broad = (blobs: [number, number, number, number][], color: string, seed: number, trunkH = 0.3) => {
    const parts = [trunk(trunkH, 0.045)]
    blobs.forEach(([x, y, z, r], i) => {
      // Kronen aus wenigen Flächen (im Stil der Miniaturen); feiner nur in der höchsten Grafikstufe
      const s = new T.IcosahedronGeometry(r, fine ? 1 : 0)
      s.translate(x, y, z)
      parts.push(paint(lumpy(s, 0.35, seed + i * 3), color, 0.12, seed + i))
    })
    return mergeGeometries(parts.map((g) => g.toNonIndexed()))!
  }
  return {
    conifer: [
      conifer(4, 0.26, 0.85, '#2f5238', 3), // Fichte
      conifer(3, 0.32, 0.7, '#3a5d3a', 7), // Tanne, breiter
      (() => {
        // Kiefer: hoher Stamm, flache Krone
        const parts = [trunk(0.55, 0.03)]
        ;[
          [0, 0.62, 0, 0.17],
          [0.09, 0.7, 0.04, 0.12],
          [-0.08, 0.69, -0.05, 0.12],
        ].forEach(([x, y, z, r], i) => {
          const s = new T.SphereGeometry(r, fine ? 7 : 6, fine ? 4 : 3)
          s.scale(1, 0.55, 1)
          s.translate(x, y, z)
          parts.push(paint(lumpy(s, 0.3, 11 + i), '#3c5a34', 0.12, 11 + i))
        })
        return mergeGeometries(parts.map((g) => g.toNonIndexed()))!
      })(),
    ],
    broad: [
      broad(
        [
          [0, 0.55, 0, 0.27],
          [0.15, 0.48, 0.08, 0.2],
          [-0.14, 0.5, -0.06, 0.2],
          [0.02, 0.72, -0.04, 0.18],
        ],
        '#5a7d3c',
        21
      ), // Eiche
      broad(
        [
          [0, 0.62, 0, 0.22],
          [0.05, 0.82, 0.02, 0.16],
          [-0.06, 0.45, 0.04, 0.18],
        ],
        '#6b8c40',
        31,
        0.34
      ), // Buche, schlanker
      broad(
        [
          [0, 0.42, 0, 0.24],
          [0.18, 0.38, 0, 0.18],
          [-0.16, 0.4, 0.05, 0.17],
          [0.02, 0.4, 0.17, 0.16],
          [0.02, 0.4, -0.17, 0.16],
        ],
        '#7d8a45',
        41,
        0.2
      ), // Olive/Strauch (Süden)
    ],
  }
}

export function buildVegetation(opts: {
  quality: Quality
  heightAt: (x: number, z: number) => number
  isLand: (x: number, z: number) => boolean
}) {
  const group = new T.Group()
  group.name = 'vegetation'
  const shapes = treeShapes(opts.quality === 'high')
  const kinds = [...shapes.conifer, ...shapes.broad]
  const per = opts.quality === 'high' ? 30 : opts.quality === 'medium' ? 16 : 7
  const roadGrid = new LineGrid(routes.map((r) => r.points.map((p) => [p[0], p[1]] as [number, number])), 1)
  const riverGrid = new LineGrid(rivers.map((r) => r.points), 1)
  const zones = capitals.map((c) => {
    const z = cityZones[c.id]
    const [x, y] = z ? [z.center[0], z.center[1]] : hexCenter(c.q, c.r)
    return { x, y, r: (z?.radius ?? 0.4) + 0.32 }
  })
  const lists: T.Matrix4[][] = kinds.map(() => [])
  const colors: T.Color[][] = kinds.map(() => [])
  const m = new T.Matrix4(),
    q = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0)
  let seed = 0
  for (const t of tiles) {
    const ter = t.terrain
    const density = ter === 'forest' ? 1 : ter === 'hill' ? 0.28 : ter === 'mountain' ? 0.22 : ter === 'plain' ? 0.06 : ter === 'coast' ? 0.05 : 0
    if (!density) continue
    const [cx, cz] = hexCenter(t.q, t.r)
    const n = Math.round(per * density + 0.4)
    for (let k = 0; k < n; k++) {
      seed++
      const a = noise2(seed * 0.37, 3.1) * Math.PI * 2 + k * 2.39996
      const d = Math.sqrt((k + 0.5) / Math.max(1, n)) * 0.95 + (noise2(seed, 7.7) - 0.5) * 0.16
      const x = cx + Math.cos(a) * d,
        z = cz + Math.sin(a) * d * 0.95
      // Lichtungen und Waldränder
      const clump = fbm(x * 1.6, z * 1.6, 3)
      if (clump < (ter === 'forest' ? 0.33 : 0.52)) continue
      if (!opts.isLand(x, z)) continue
      const y = opts.heightAt(x, z)
      if (y < 0.03) continue
      if (roadGrid.dist(x, z, corridorWidth + 0.1) < corridorWidth + 0.04) continue
      if (riverGrid.dist(x, z, 0.12) < 0.09) continue
      if (zones.some((zn) => Math.hypot(x - zn.x, z - zn.y) < zn.r)) continue
      // Baumart
      const north = Math.max(0, Math.min(1, (-z - 4) / 18))
      const south = Math.max(0, Math.min(1, (z - 12) / 14))
      const high = Math.max(0, Math.min(1, (y - 0.35) / 0.45))
      const coniferP = Math.min(0.95, 0.25 + north * 0.7 + high * 0.6 + (ter === 'mountain' ? 0.4 : 0))
      const r = noise2(seed * 1.3, 9.1)
      let kind: number
      if (r < coniferP) kind = high > 0.6 ? 2 : Math.floor(noise2(seed, 2.2) * 2)
      else kind = south > 0.4 && noise2(seed, 5.5) < south ? 5 : 3 + Math.floor(noise2(seed, 4.4) * 2)
      // Schneegrenze: keine Bäume oberhalb
      const snowLine = 0.05 + 0.00042 * (1250 + z * 24) - 0.1
      if (y > snowLine) continue
      const s = (0.13 + noise2(seed, 8.8) * 0.08) * (kind >= 3 ? 1 : 1.1)
      q.setFromAxisAngle(up, noise2(seed, 6.6) * Math.PI * 2)
      m.compose(new T.Vector3(x, y - 0.01, z), q, new T.Vector3(s, s * (0.85 + noise2(seed, 1.1) * 0.35), s))
      lists[kind].push(m.clone())
      colors[kind].push(new T.Color().setHSL(0, 0, 0.88 + noise2(seed, 3.3) * 0.24))
    }
  }
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 })
  kinds.forEach((g, i) => {
    if (!lists[i].length) return
    const mesh = new T.InstancedMesh(g, mat, lists[i].length)
    lists[i].forEach((x, k) => {
      mesh.setMatrixAt(k, x)
      mesh.setColorAt(k, colors[i][k])
    })
    mesh.castShadow = opts.quality !== 'low'
    mesh.receiveShadow = true
    group.add(mesh)
  })
  return { group, count: lists.reduce((a, l) => a + l.length, 0) }
}
