/**
 * Dreidimensionale Hexkarte von EUROLITY.
 *
 * - Gelände: ein InstancedMesh je Geländetyp (1.657 Felder in 6 Zeichenaufrufen)
 * - Gebirge, Hügel und Wälder als Instanzen
 * - Flüsse, Feldwege, Straßen und Fähren als flache Bänder
 * - Siedlungen, Gebäude und Sehenswürdigkeiten werden nur bei Änderungen neu gesetzt
 * Die Szene kennt keine Spielregeln: Sie zeigt einen Spielstand und meldet Klicks.
 */
import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { capitals, capitalById, hexCenter, links, linkById, rivers, tiles, tileMap, tileId, mapRadius, type Terrain } from '../core/map'
import { colorHex, colorSymbol, type GameState } from '../core/model'
import { landmarksIn } from '../data/landmarks'
import { factoryModel, flagModel, instituteModel, landmarkModel, settlementModel } from './models'

export interface WorldView {
  /** Hervorgehobene Ziele (gültige Bauplätze, Ziele eines Effekts). */
  cities: Set<string>
  links: Set<string>
  selected: string | null
  /** Eigene Delegation (für Beschriftung). */
  me: number
}
export type CameraMode = 'perspective' | 'top'
export interface World {
  update(s: GameState, view: WorldView): void
  focus(city: string): void
  overview(): void
  zoom(factor: number): void
  rotate(angle: number): void
  setMode(mode: CameraMode): void
  /** Kurzer Effekt an einer Stadt: Bau, Sabotage, Gewinn. */
  effect(city: string, kind: 'build' | 'shake' | 'glow'): void
  dispose(): void
  readonly canvas: HTMLCanvasElement
}

const TOP: Record<Terrain, number> = { sea: -0.32, coast: 0.1, plain: 0.16, forest: 0.18, hill: 0.3, mountain: 0.42 }
const TINT: Record<Terrain, string> = {
  sea: '#3f6f8c',
  coast: '#c9c39a',
  plain: '#a7be7c',
  forest: '#61805b',
  hill: '#93a56c',
  mountain: '#9b9e99',
}
const WATER = 0

/** Kleiner deterministischer Zufall je Feld (Variation ohne Einfluss auf das Spiel). */
const hash = (a: number, b: number, k = 0) => {
  let h = Math.imul(a * 73856093 + b * 19349663 + k * 83492791, 2654435761) >>> 0
  h ^= h >>> 13
  return (h % 10007) / 10007
}
const pos = (q: number, r: number): [number, number] => hexCenter(q, r)

export function createWorld(
  host: HTMLElement,
  opts: { onPick: (kind: 'city' | 'link', id: string) => void; quality: 'low' | 'medium' | 'high'; reducedMotion: boolean; onLost?: () => void }
): World {
  const renderer = new T.WebGLRenderer({ antialias: opts.quality !== 'low', powerPreference: 'default' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, opts.quality === 'low' ? 1 : opts.quality === 'high' ? 2 : 1.5))
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.shadowMap.enabled = opts.quality !== 'low'
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  host.appendChild(renderer.domElement)
  renderer.domElement.className = 'world-canvas'
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    opts.onLost?.()
  })

  const scene = new T.Scene()
  scene.background = new T.Color('#dfe6e4')
  scene.fog = new T.Fog('#dfe6e4', 70, 140)

  // ---------------------------------------------------------------- Licht
  scene.add(new T.HemisphereLight('#f4f0e5', '#4b5d56', 1.25))
  const sun = new T.DirectionalLight('#fff3dc', 2.1)
  sun.position.set(-18, 40, 22)
  sun.castShadow = renderer.shadowMap.enabled
  sun.shadow.mapSize.set(opts.quality === 'high' ? 4096 : 2048, opts.quality === 'high' ? 4096 : 2048)
  const sc = sun.shadow.camera as T.OrthographicCamera
  sc.left = sc.bottom = -45
  sc.right = sc.top = 45
  sc.near = 1
  sc.far = 120
  sun.shadow.bias = -0.0006
  scene.add(sun)

  // ---------------------------------------------------------------- Kameras
  const aspect = () => Math.max(0.3, host.clientWidth / Math.max(1, host.clientHeight))
  const persp = new T.PerspectiveCamera(38, aspect(), 0.5, 400)
  const ortho = new T.OrthographicCamera(-30, 30, 20, -20, 0.5, 400)
  let camera: T.Camera = persp
  let mode: CameraMode = 'perspective'
  const controls = new OrbitControls(persp, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.09
  controls.minDistance = 8
  controls.maxDistance = 95
  controls.maxPolarAngle = 1.22
  controls.screenSpacePanning = false
  const HOME = { target: new T.Vector3(0, 0, 2), pos: new T.Vector3(0, 62, 46) }
  persp.position.copy(HOME.pos)
  controls.target.copy(HOME.target)
  controls.update()

  // ---------------------------------------------------------------- Gelände
  const hexGeo = new T.CylinderGeometry(0.985, 0.985, 1, 6, 1)
  hexGeo.translate(0, -0.5, 0) // Oberkante bei y = 0
  const terrainGroups = new Map<Terrain, { q: number; r: number }[]>()
  for (const t of tiles) {
    if (!terrainGroups.has(t.terrain)) terrainGroups.set(t.terrain, [])
    terrainGroups.get(t.terrain)!.push(t)
  }
  const m4 = new T.Matrix4(),
    q4 = new T.Quaternion(),
    v3 = new T.Vector3(),
    s3 = new T.Vector3(),
    col = new T.Color()
  for (const [terrain, list] of terrainGroups) {
    const mat = new T.MeshStandardMaterial({ color: '#ffffff', roughness: terrain === 'sea' ? 0.5 : 0.92, flatShading: true })
    const mesh = new T.InstancedMesh(hexGeo, mat, list.length)
    mesh.name = 'terrain-' + terrain
    list.forEach((t, i) => {
      const [x, z] = pos(t.q, t.r)
      const top = TOP[terrain] + (terrain === 'sea' ? 0 : (hash(t.q, t.r) - 0.5) * 0.04)
      m4.compose(v3.set(x, top, z), q4.identity(), s3.set(1, top + 1.2, 1))
      mesh.setMatrixAt(i, m4)
      col.set(TINT[terrain]).offsetHSL((hash(t.q, t.r, 1) - 0.5) * 0.02, (hash(t.q, t.r, 2) - 0.5) * 0.06, (hash(t.q, t.r, 3) - 0.5) * 0.06)
      mesh.setColorAt(i, col)
    })
    mesh.receiveShadow = true
    mesh.castShadow = false
    scene.add(mesh)
  }
  // Meer: halbtransparente Wasserfläche mit langsam wanderndem Wellenmuster
  const waterTex = (() => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d')!
    g.fillStyle = '#4f86a3'
    g.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 260; i++) {
      g.strokeStyle = `rgba(255,255,255,${0.04 + hash(i, 7) * 0.07})`
      g.lineWidth = 1 + hash(i, 3) * 1.5
      const x = hash(i, 1) * 256,
        y = hash(i, 2) * 256,
        w = 10 + hash(i, 4) * 26
      g.beginPath()
      g.moveTo(x, y)
      g.quadraticCurveTo(x + w / 2, y - 3, x + w, y)
      g.stroke()
    }
    const t = new T.CanvasTexture(c)
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.repeat.set(14, 14)
    t.colorSpace = T.SRGBColorSpace
    return t
  })()
  const extent = mapRadius * 1.75 + 2
  const water = new T.Mesh(
    new T.CircleGeometry(extent, 6),
    new T.MeshStandardMaterial({ map: waterTex, color: '#8fb6c9', roughness: 0.25, metalness: 0.05, transparent: true, opacity: 0.86 })
  )
  water.rotation.x = -Math.PI / 2
  water.rotation.z = Math.PI / 6
  water.position.y = WATER
  water.receiveShadow = true
  scene.add(water)
  // Tischplatte unter dem Brett
  const table = new T.Mesh(new T.CylinderGeometry(extent + 2.5, extent + 3, 1.2, 6), new T.MeshStandardMaterial({ color: '#26333c', roughness: 0.8 }))
  table.rotation.y = Math.PI / 6
  table.position.y = -1.05
  scene.add(table)
  const rim = new T.Mesh(new T.CylinderGeometry(extent + 0.9, extent + 1.1, 0.5, 6, 1, true), new T.MeshStandardMaterial({ color: '#c6a15b', roughness: 0.5, metalness: 0.3, side: T.DoubleSide }))
  rim.rotation.y = Math.PI / 6
  rim.position.y = -0.2
  scene.add(rim)

  // ---------------------------------------------------------------- Gebirge, Hügel, Wälder
  function scatter(list: { q: number; r: number }[], per: number, geo: T.BufferGeometry, color: string, size: [number, number], lift: number, salt: number, vary = 0.08, castShadow = true) {
    const n = list.length * per
    const mesh = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, flatShading: true }), n)
    let i = 0
    for (const t of list)
      for (let k = 0; k < per; k++) {
        const [x, z] = pos(t.q, t.r)
        const a = hash(t.q, t.r, salt + k) * Math.PI * 2,
          d = (k === 0 && per > 2 ? 0.1 : 0.32 + hash(t.q, t.r, salt + k + 9) * 0.3) * (per > 1 ? 1 : 0.2)
        const sz = size[0] + hash(t.q, t.r, salt + k + 17) * (size[1] - size[0])
        m4.compose(v3.set(x + Math.cos(a) * d, lift, z + Math.sin(a) * d), q4.setFromAxisAngle(new T.Vector3(0, 1, 0), a), s3.set(sz, sz * (0.9 + hash(t.q, t.r, k + 30) * 0.4), sz))
        mesh.setMatrixAt(i, m4)
        mesh.setColorAt(i, col.set(color).offsetHSL(0, 0, (hash(t.q, t.r, salt + k + 40) - 0.5) * vary))
        i++
      }
    mesh.castShadow = castShadow && opts.quality !== 'low'
    mesh.receiveShadow = true
    scene.add(mesh)
    return mesh
  }
  const free = (t: { q: number; r: number }) => !capitals.some((c) => c.q === t.q && c.r === t.r)
  const mountains = (terrainGroups.get('mountain') ?? []).filter(free)
  const peak = new T.ConeGeometry(0.62, 1, 5)
  peak.translate(0, 0.5, 0)
  scatter(mountains, 2, peak, '#8c8f88', [0.7, 1.05], TOP.mountain, 11)
  const snow = new T.ConeGeometry(0.62 * 0.38, 0.38, 5)
  snow.translate(0, 1 - 0.19, 0)
  scatter(mountains, 2, snow, '#f4f2ec', [0.7, 1.05], TOP.mountain + 0.002, 11, 0.02, false)
  const hillGeo = new T.SphereGeometry(0.5, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2)
  scatter((terrainGroups.get('hill') ?? []).filter(free), 2, hillGeo, '#8aa063', [0.5, 0.8], TOP.hill - 0.04, 21)
  const tree = new T.ConeGeometry(0.17, 0.5, 6)
  tree.translate(0, 0.25, 0)
  const forest = (terrainGroups.get('forest') ?? []).filter(free)
  if (opts.quality !== 'low') scatter(forest, 5, tree, '#3f6248', [0.75, 1.2], TOP.forest, 31, 0.12)
  else scatter(forest, 3, tree, '#3f6248', [0.85, 1.2], TOP.forest, 31, 0.12)

  // ---------------------------------------------------------------- Bänder (Flüsse, Wege)
  function ribbon(points: T.Vector3[], width: number, mat: T.Material, samples = 8) {
    if (points.length < 2) return null
    const curve = new T.CatmullRomCurve3(points, false, 'centripetal')
    const n = Math.max(2, (points.length - 1) * samples)
    const pts = curve.getSpacedPoints(n)
    const posArr: number[] = [],
      uv: number[] = [],
      idx: number[] = []
    let len = 0
    for (let i = 0; i <= n; i++) {
      const p = pts[i]
      const next = pts[Math.min(n, i + 1)],
        prev = pts[Math.max(0, i - 1)]
      const dir = next.clone().sub(prev).setY(0).normalize()
      const side = new T.Vector3(-dir.z, 0, dir.x).multiplyScalar(width / 2)
      if (i > 0) len += p.distanceTo(pts[i - 1])
      posArr.push(p.x + side.x, p.y, p.z + side.z, p.x - side.x, p.y, p.z - side.z)
      uv.push(0, len, 1, len)
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(posArr, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    const mesh = new T.Mesh(geo, mat)
    mesh.receiveShadow = true
    return mesh
  }
  const tileTop = (q: number, r: number) => {
    const t = tileMap.get(tileId(q, r))
    return t ? Math.max(TOP[t.terrain], WATER) : WATER
  }
  const riverMat = new T.MeshStandardMaterial({ color: '#5b93b3', roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 })
  for (const rv of rivers) {
    const pts = rv.points.map(([x, z]) => new T.Vector3(x, 0, z))
    // Höhe aus dem nächstgelegenen Feld
    for (const p of pts) {
      const rr = Math.round(p.z / 1.5),
        qq = Math.round(p.x / Math.sqrt(3) - rr / 2)
      p.y = tileTop(qq, rr) + 0.012
    }
    const m = ribbon(pts, 0.16, riverMat, 4)
    if (m) scene.add(m)
  }

  // Wege zwischen Hauptstädten
  const linkPoints = new Map<string, T.Vector3[]>()
  for (const l of links) {
    const a = capitalById.get(l.a)!,
      b = capitalById.get(l.b)!
    const pts = l.path.map(([q, r]) => {
      const [x, z] = pos(q, r)
      return new T.Vector3(x, tileTop(q, r) + 0.02, z)
    })
    pts[0] = new T.Vector3(...xz(a.q, a.r, tileTop(a.q, a.r) + 0.02))
    pts[pts.length - 1] = new T.Vector3(...xz(b.q, b.r, tileTop(b.q, b.r) + 0.02))
    if (pts.length === 2) pts.splice(1, 0, pts[0].clone().lerp(pts[1], 0.5))
    linkPoints.set(l.id, pts)
  }
  function xz(q: number, r: number, y: number): [number, number, number] {
    const [x, z] = pos(q, r)
    return [x, y, z]
  }
  const dirtTex = (() => {
    const c = document.createElement('canvas')
    c.width = 32
    c.height = 64
    const g = c.getContext('2d')!
    g.fillStyle = '#c8ad7c'
    g.fillRect(0, 0, 32, 64)
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(110,85,50,${0.1 + hash(i, 5) * 0.2})`
      g.fillRect(hash(i, 6) * 32, hash(i, 8) * 64, 2, 2)
    }
    const t = new T.CanvasTexture(c)
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.colorSpace = T.SRGBColorSpace
    return t
  })()
  const dirtMat = new T.MeshStandardMaterial({ map: dirtTex, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3 })
  const hardMat = new T.MeshStandardMaterial({ map: dirtTex, color: '#b98f7a', roughness: 1, polygonOffset: true, polygonOffsetFactor: -3 })
  const ferryMat = new T.MeshStandardMaterial({ color: '#f4f0e5', roughness: 0.6, transparent: true, opacity: 0.8, polygonOffset: true, polygonOffsetFactor: -3 })
  const hiMat = new T.MeshStandardMaterial({ color: '#f2c94c', emissive: '#7a5a10', emissiveIntensity: 0.6, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4 })
  const pickMat = new T.MeshBasicMaterial({ visible: false })
  const linkMeshes = new Map<string, { base: T.Mesh; hi: T.Mesh; pick: T.Mesh }>()
  const linkLayer = new T.Group()
  scene.add(linkLayer)
  for (const l of links) {
    const pts = linkPoints.get(l.id)!
    let base: T.Mesh
    if (l.ferry) {
      // gestrichelte Fährlinie
      const g = new T.Group()
      const curve = new T.CatmullRomCurve3(pts)
      const n = Math.max(6, Math.round(curve.getLength() / 0.55))
      for (let i = 0; i < n; i += 2) {
        const seg = ribbon([curve.getPointAt(i / n), curve.getPointAt(Math.min(1, (i + 1) / n))], 0.12, ferryMat, 1)
        if (seg) g.add(seg)
      }
      linkLayer.add(g)
      base = ribbon(pts, 0.1, ferryMat)!
      base.visible = false
    } else base = ribbon(pts, l.kind === 'hard' ? 0.2 : 0.18, l.kind === 'hard' ? hardMat : dirtMat)!
    const hi = ribbon(pts.map((p) => p.clone().setY(p.y + 0.01)), 0.34, hiMat)!
    hi.visible = false
    const pick = ribbon(pts, 0.8, pickMat, 3)!
    pick.userData.pick = { kind: 'link', id: l.id }
    linkLayer.add(base, hi, pick)
    linkMeshes.set(l.id, { base, hi, pick })
  }
  // Fährschiffchen
  const boatGeo = new T.BoxGeometry(0.42, 0.14, 0.18)
  for (const l of links.filter((x) => x.ferry)) {
    const pts = linkPoints.get(l.id)!
    const mid = new T.CatmullRomCurve3(pts).getPointAt(0.5)
    const boat = new T.Mesh(boatGeo, new T.MeshStandardMaterial({ color: '#f4f0e5' }))
    boat.position.set(mid.x, WATER + 0.08, mid.z)
    boat.castShadow = true
    linkLayer.add(boat)
  }

  // ---------------------------------------------------------------- Hauptstädte
  const cityLayer = new T.Group()
  scene.add(cityLayer)
  const markerGeo = new T.CylinderGeometry(0.42, 0.5, 0.12, 6)
  const ringGeo = new T.TorusGeometry(0.85, 0.07, 6, 30)
  const cityNodes = new Map<string, { root: T.Group; marker: T.Mesh; ring: T.Mesh; content: T.Group; sig: string; y: number }>()
  for (const c of capitals) {
    const y = tileTop(c.q, c.r)
    const root = new T.Group()
    const [x, z] = pos(c.q, c.r)
    root.position.set(x, y, z)
    const marker = new T.Mesh(markerGeo, new T.MeshStandardMaterial({ color: '#f4f0e5', roughness: 0.6 }))
    marker.position.y = 0.06
    marker.castShadow = true
    const ring = new T.Mesh(ringGeo, new T.MeshStandardMaterial({ color: '#f2c94c', emissive: '#a77d12', emissiveIntensity: 0.8 }))
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.08
    ring.visible = false
    const pick = new T.Mesh(new T.CylinderGeometry(1, 1, 1.6, 6), pickMat)
    pick.position.y = 0.6
    pick.userData.pick = { kind: 'city', id: c.id }
    const content = new T.Group()
    root.add(marker, ring, pick, content)
    cityLayer.add(root)
    cityNodes.set(c.id, { root, marker, ring, content, sig: '', y })
  }

  // ---------------------------------------------------------------- Beschriftung (HTML)
  const labelLayer = document.createElement('div')
  labelLayer.className = 'world-labels'
  host.appendChild(labelLayer)
  const labels = new Map<string, HTMLButtonElement>()
  for (const c of capitals) {
    const b = document.createElement('button')
    b.className = 'world-label'
    b.type = 'button'
    b.dataset.city = c.id
    b.textContent = c.name
    b.addEventListener('click', (e) => {
      e.stopPropagation()
      opts.onPick('city', c.id)
    })
    labelLayer.appendChild(b)
    labels.set(c.id, b)
  }

  // ---------------------------------------------------------------- Straßen (Besitz)
  const roadLayer = new T.Group()
  scene.add(roadLayer)
  const asphalt = (() => {
    const c = document.createElement('canvas')
    c.width = 32
    c.height = 64
    const g = c.getContext('2d')!
    g.fillStyle = '#3c4247'
    g.fillRect(0, 0, 32, 64)
    g.fillStyle = '#f4f0e5'
    g.fillRect(15, 6, 2, 24)
    const t = new T.CanvasTexture(c)
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.colorSpace = T.SRGBColorSpace
    return t
  })()
  const roadMats = new Map<string, T.MeshStandardMaterial>()
  const edgeMat = (color: string) => {
    let m = roadMats.get(color)
    if (!m) roadMats.set(color, (m = new T.MeshStandardMaterial({ color, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -5 })))
    return m
  }
  const asphaltMat = new T.MeshStandardMaterial({ map: asphalt, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -6 })
  const roadNodes = new Map<string, T.Group>()
  let roadSig = ''

  function rebuildRoads(s: GameState) {
    const sig = JSON.stringify(s.roads)
    if (sig === roadSig) return
    const before = roadSig ? (JSON.parse(roadSig) as Record<string, number[]>) : {}
    roadSig = sig
    for (const [id, owners] of Object.entries(s.roads)) {
      const key = id + ':' + owners.join(',')
      if (roadNodes.has(key)) continue
      // alte Fassung dieser Verbindung entfernen
      for (const [k, g] of roadNodes)
        if (k.startsWith(id + ':')) {
          roadLayer.remove(g)
          roadNodes.delete(k)
        }
      const l = linkById.get(id)!
      const pts = linkPoints.get(id)!
      const g = new T.Group()
      const n = owners.length
      owners.forEach((o, i) => {
        const off = (i - (n - 1) / 2) * 0.3
        const shifted = offsetLine(pts, off, 0.035)
        const color = colorHex[s.players[o].color]
        if (!l.ferry) {
          const edge = ribbon(shifted, 0.3, edgeMat(color))
          const road = ribbon(shifted.map((p) => p.clone().setY(p.y + 0.004)), 0.2, asphaltMat)
          if (edge) g.add(edge)
          if (road) {
            ;(road.geometry.getAttribute('uv') as T.BufferAttribute).needsUpdate = true
            g.add(road)
          }
        } else {
          const curve = new T.CatmullRomCurve3(shifted)
          const k = Math.max(6, Math.round(curve.getLength() / 0.5))
          for (let j = 0; j < k; j += 2) {
            const seg = ribbon([curve.getPointAt(j / k), curve.getPointAt(Math.min(1, (j + 1) / k))], 0.16, edgeMat(color), 1)
            if (seg) g.add(seg)
          }
        }
        const flag = flagModel(color)
        const mid = new T.CatmullRomCurve3(shifted).getPointAt(0.5)
        flag.position.copy(mid)
        flag.scale.setScalar(0.7)
        g.add(flag)
      })
      roadLayer.add(g)
      roadNodes.set(key, g)
      if (before[id]?.length !== owners.length) grow(g)
    }
  }
  function offsetLine(pts: T.Vector3[], off: number, lift: number) {
    return pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)],
        b = pts[Math.min(pts.length - 1, i + 1)]
      const d = b.clone().sub(a).setY(0).normalize()
      return new T.Vector3(p.x - d.z * off, p.y + lift, p.z + d.x * off)
    })
  }

  // ---------------------------------------------------------------- Städte (Inhalt)
  function cityContent(s: GameState, id: string) {
    const x = s.settlements[id]
    const node = cityNodes.get(id)!
    const built = landmarksIn(id).filter((l) => s.landmarks[l.id] !== undefined)
    const sig = x ? `${x.owner}|${x.level}|${x.factory}|${x.institute}|${built.map((l) => l.id).join(',')}` : 'free|' + built.map((l) => l.id).join(',')
    if (sig === node.sig) return false
    const fresh = node.sig !== ''
    node.sig = sig
    node.content.clear()
    const c = capitalById.get(id)!
    void c
    ;(node.marker.material as T.MeshStandardMaterial).color.set(x ? colorHex[s.players[x.owner].color] : '#f4f0e5')
    node.marker.scale.setScalar(x ? 1.5 : 1)
    if (x) {
      const color = colorHex[s.players[x.owner].color]
      const m = settlementModel(x.level, color)
      m.scale.setScalar(0.85 + x.level * 0.22)
      m.position.y = 0.12
      node.content.add(m)
      if (x.factory) {
        const f = factoryModel(color)
        f.scale.setScalar(0.62)
        f.position.set(-0.75, 0.02, 0.45)
        node.content.add(f)
      }
      if (x.institute) {
        const f = instituteModel(color)
        f.scale.setScalar(0.62)
        f.position.set(0.75, 0.02, 0.45)
        node.content.add(f)
      }
    }
    built.forEach((l, i) => {
      const m = landmarkModel(l.id)
      const a = -Math.PI / 2 + (i - (built.length - 1) / 2) * 1.1
      m.position.set(Math.cos(a) * 1.05, 0.02, Math.sin(a) * 1.05)
      m.scale.multiplyScalar(0.95)
      node.content.add(m)
    })
    if (fresh) grow(node.content)
    return true
  }

  // ---------------------------------------------------------------- Animationen
  type Anim = { t0: number; dur: number; step: (k: number) => void; done?: () => void }
  const anims: Anim[] = []
  const now = () => performance.now()
  function animate(dur: number, step: (k: number) => void, done?: () => void) {
    if (opts.reducedMotion) {
      step(1)
      done?.()
      return
    }
    anims.push({ t0: now(), dur, step, done })
  }
  function grow(obj: T.Object3D) {
    const target = obj.scale.clone()
    obj.scale.setScalar(0.001)
    animate(650, (k) => {
      const e = 1 - Math.pow(1 - k, 3)
      const over = 1 + Math.sin(k * Math.PI) * 0.12
      obj.scale.copy(target).multiplyScalar(Math.max(0.001, e * over))
    })
  }

  // ---------------------------------------------------------------- Picking
  const ray = new T.Raycaster()
  const pickables = [...[...linkMeshes.values()].map((x) => x.pick), ...[...cityNodes.values()].map((n) => n.root.children[2])]
  let down: { x: number; y: number } | null = null
  renderer.domElement.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY }))
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return
    const r = renderer.domElement.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera)
    const hits = ray.intersectObjects(pickables, false)
    // Städte haben Vorrang vor Straßen
    const hit = hits.find((h) => h.object.userData.pick?.kind === 'city') ?? hits[0]
    if (hit) opts.onPick(hit.object.userData.pick.kind, hit.object.userData.pick.id)
  })

  // ---------------------------------------------------------------- Update
  let view: WorldView = { cities: new Set(), links: new Set(), selected: null, me: 0 }
  let state: GameState | null = null
  function update(s: GameState, v: WorldView) {
    state = s
    view = v
    rebuildRoads(s)
    for (const c of capitals) cityContent(s, c.id)
    for (const [id, m] of linkMeshes) m.hi.visible = v.links.has(id)
    for (const [id, n] of cityNodes) {
      n.ring.visible = v.cities.has(id) || v.selected === id
      ;(n.ring.material as T.MeshStandardMaterial).color.set(v.selected === id ? '#ffffff' : '#f2c94c')
      const lab = labels.get(id)!
      const x = s.settlements[id]
      const c = capitalById.get(id)!
      lab.textContent = x ? `${colorSymbol[s.players[x.owner].color]} ${c.name}${'·'.repeat(0)}` : c.name
      lab.classList.toggle('owned', !!x)
      lab.classList.toggle('mine', x?.owner === v.me)
      lab.classList.toggle('target', v.cities.has(id))
      lab.classList.toggle('selected', v.selected === id)
      lab.style.setProperty('--owner', x ? colorHex[s.players[x.owner].color] : 'transparent')
      lab.title = x ? `${c.name} – ${s.players[x.owner].name}, Stufe ${x.level}` : `${c.name} – frei`
    }
  }

  function effect(city: string, kind: 'build' | 'shake' | 'glow') {
    const n = cityNodes.get(city)
    if (!n) return
    if (kind === 'shake') {
      const base = n.root.position.clone()
      animate(700, (k) => n.root.position.set(base.x + Math.sin(k * 40) * 0.12 * (1 - k), base.y, base.z), () => n.root.position.copy(base))
    } else {
      const ring = new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: kind === 'glow' ? '#f2c94c' : '#ffffff', transparent: true }))
      ring.rotation.x = -Math.PI / 2
      ring.position.y = 0.2
      n.root.add(ring)
      animate(
        900,
        (k) => {
          ring.scale.setScalar(1 + k * 1.6)
          ;(ring.material as T.MeshBasicMaterial).opacity = 1 - k
        },
        () => n.root.remove(ring)
      )
    }
  }

  // ---------------------------------------------------------------- Kamerasteuerung
  function flyTo(target: T.Vector3, distance: number) {
    const fromT = controls.target.clone(),
      fromP = persp.position.clone()
    const dir = fromP.clone().sub(fromT).normalize()
    const toP = target.clone().add(dir.multiplyScalar(distance))
    animate(700, (k) => {
      const e = k * k * (3 - 2 * k)
      controls.target.lerpVectors(fromT, target, e)
      persp.position.lerpVectors(fromP, toP, e)
    })
  }
  function setMode(m: CameraMode) {
    mode = m
    if (m === 'top') {
      camera = ortho
      ortho.position.set(0, 100, 0.01)
      ortho.lookAt(0, 0, 0)
      resize()
    } else camera = persp
    controls.enabled = m === 'perspective'
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight
    renderer.setSize(w, h, false)
    persp.aspect = aspect()
    persp.updateProjectionMatrix()
    const half = extent * 1.02
    const a = aspect()
    if (a > 1) {
      ortho.top = half
      ortho.bottom = -half
      ortho.left = -half * a
      ortho.right = half * a
    } else {
      ortho.left = -half
      ortho.right = half
      ortho.top = half / a
      ortho.bottom = -half / a
    }
    ortho.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(host)
  resize()

  // ---------------------------------------------------------------- Renderschleife
  let raf = 0
  let visible = true
  const onVis = () => (visible = document.visibilityState === 'visible')
  document.addEventListener('visibilitychange', onVis)
  const proj = new T.Vector3()
  function frame() {
    raf = requestAnimationFrame(frame)
    if (!visible) return
    const t = now()
    for (let i = anims.length - 1; i >= 0; i--) {
      const a = anims[i]
      const k = Math.min(1, (t - a.t0) / a.dur)
      a.step(k)
      if (k >= 1) {
        anims.splice(i, 1)
        a.done?.()
      }
    }
    if (!opts.reducedMotion) {
      waterTex.offset.set((t / 90000) % 1, (t / 140000) % 1)
      for (const n of cityNodes.values()) if (n.ring.visible) n.ring.scale.setScalar(1 + Math.sin(t / 260) * 0.06)
    }
    if (mode === 'perspective') controls.update()
    renderer.render(scene, camera)
    // Beschriftungen
    const w = host.clientWidth,
      h = host.clientHeight
    const dist = mode === 'top' ? 60 : persp.position.distanceTo(controls.target)
    for (const c of capitals) {
      const n = cityNodes.get(c.id)!
      proj.set(n.root.position.x, n.y + 1.4, n.root.position.z).project(camera)
      const lab = labels.get(c.id)!
      const off = proj.z > 1 || proj.x < -1.1 || proj.x > 1.1 || proj.y < -1.1 || proj.y > 1.1
      lab.style.display = off ? 'none' : ''
      if (!off) lab.style.transform = `translate(-50%, -100%) translate(${((proj.x + 1) / 2) * w}px, ${((1 - proj.y) / 2) * h}px)`
      lab.classList.toggle('small', dist > 70 && !lab.classList.contains('target') && !lab.classList.contains('mine'))
    }
    void state
    void view
  }
  frame()

  return {
    canvas: renderer.domElement,
    update,
    effect,
    focus(city) {
      const n = cityNodes.get(city)
      if (!n) return
      if (mode !== 'perspective') setMode('perspective')
      flyTo(n.root.position.clone(), 22)
    },
    overview() {
      if (mode !== 'perspective') setMode('perspective')
      const fromT = controls.target.clone(),
        fromP = persp.position.clone()
      animate(700, (k) => {
        const e = k * k * (3 - 2 * k)
        controls.target.lerpVectors(fromT, HOME.target, e)
        persp.position.lerpVectors(fromP, HOME.pos, e)
      })
    },
    zoom(f) {
      if (mode === 'top') {
        ortho.zoom = Math.min(4, Math.max(0.6, ortho.zoom * (1 / f)))
        ortho.updateProjectionMatrix()
        return
      }
      const d = persp.position.clone().sub(controls.target)
      const len = Math.min(controls.maxDistance, Math.max(controls.minDistance, d.length() * f))
      flyTo(controls.target.clone(), len)
    },
    rotate(angle) {
      if (mode !== 'perspective') return
      const off = persp.position.clone().sub(controls.target)
      const from = Math.atan2(off.x, off.z)
      const r = Math.hypot(off.x, off.z)
      animate(450, (k) => {
        const a = from + angle * (k * k * (3 - 2 * k))
        persp.position.set(controls.target.x + Math.sin(a) * r, persp.position.y, controls.target.z + Math.cos(a) * r)
      })
    },
    setMode,
    dispose() {
      cancelAnimationFrame(raf)
      ro.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      controls.dispose()
      renderer.dispose()
      renderer.domElement.remove()
      labelLayer.remove()
    },
  }
}
