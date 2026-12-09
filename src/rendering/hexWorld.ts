/**
 * Dreidimensionales Diorama von EUROLITY.
 *
 * Bausteine:
 * - `terrain.ts`: zusammenhängendes Gelände mit Höhen, Küsten, Feldern, Fels, Schnee, Hexfugen; Wasser
 * - `vegetation.ts`: Wälder aus sechs Baumformen
 * - `roads.ts`: geplante Routen, gebaute Straßen, Brücken, Tunnel, Fähren
 * - `board.ts`: Holzrahmen, Messing, Tisch, Licht und Lichtstimmungen
 * - Städte an den Ankerpunkten der Stadtzonen; Beschriftung als HTML über der Szene
 *
 * Die Szene kennt keine Spielregeln: Sie zeigt einen Spielstand und meldet Klicks.
 */
import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { capitals, capitalById, hexCenter, rivers } from '../core/map'
import { colorHex, colorSymbol, type GameState } from '../core/model'
import { landmarksIn } from '../data/landmarks'
import { buildBoard, buildLights, type Mood } from './board'
import { cityZones, corridorWidth, elev, metersAt, routes } from './geo'
import { landmarkModel } from './models'
import { regionalSettlement } from './settlements'
import { buildRoads } from './roads'
import { blobShadow, waterNormal } from './textures'
import { boardRadius, buildTerrain, insideBoard, type Quality } from './terrain'
import { buildVegetation } from './vegetation'
import { territoryCells, type TerritoryMode } from './territory'
import { buildTable, type SupplyKind } from './table'
import { nextRotation, SPIN_MS } from '../game/Compass'
import type { SectorId } from '../core/balance'

export interface WorldView {
  /** Hervorgehobene Ziele (gültige Bauplätze, Ziele eines Effekts). */
  cities: Set<string>
  links: Set<string>
  selected: string | null
  /** Eigene Delegation (für Beschriftung und „Eigene hervorheben“). */
  me: number
  /** Darstellung der Territorien (Einstellung „Besitz anzeigen“). */
  territory?: TerritoryMode
}
export type CameraMode = 'perspective' | 'top'
export interface World {
  update(s: GameState, view: WorldView): void
  /** Auf ein Bauziel fahren (Stadt oder Strecke) und dort bleiben, bis `release` */
  focus(target: { kind: 'city' | 'link' | 'area'; id: string }): void
  /** Zurück in die Grundstellung */
  release(): void
  /** Freier Streifen unten (Pixel) für das Bedien-Dock */
  setInset(px: number): void
  /** Sofort zurück in die Ruheansicht (Knopf „Zurück zum Tisch“) */
  home(): void
  setMode(mode: CameraMode): void
  setMood(mood: Mood): void
  setGrid(strength: number): void
  /** Langsame Kamerafahrt (Hauptmenü, Siegerehrung); Bedienung ist dabei gesperrt. */
  cinematic(on: boolean): void
  /** Kompass am Tischrand drehen: Kamera fährt hin, onStop beim Stillstand, danach zurück. */
  spinCompass(result: { sector: SectorId; angle: number; player?: number }, onStop: () => void): void
  /** HTML-Anker über dem Kompass am Tisch (folgt der Kamera, schneidet nie in die Karte). */
  readonly compassAnchor: HTMLElement
  /** Kurzer Effekt an einer Stadt: Bau, Sabotage, Gewinn. */
  effect(city: string, kind: 'build' | 'shake' | 'glow'): void
  dispose(): void
  readonly canvas: HTMLCanvasElement
}

export function createWorld(
  host: HTMLElement,
  opts: {
    onPick: (kind: 'city' | 'link' | 'supply', id: string) => void
    quality: Quality
    /** Porträt einer Delegation als Bildquelle (für die Aufsteller am Tisch) */
    portrait?: (avatar: number) => Promise<string>
    onCompassTick?: () => void
    reducedMotion: boolean
    onLost?: () => void
    mood?: Mood
    grid?: number
    /** Die Kamera hat die Ruheansicht verlassen (true) oder ist zurück (false) */
    onAway?: (away: boolean) => void
  }
): World {
  const renderer = new T.WebGLRenderer({ antialias: opts.quality !== 'low', powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, opts.quality === 'low' ? 1 : opts.quality === 'high' ? 2 : 1.5))
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.shadowMap.enabled = opts.quality !== 'low'
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.0
  host.appendChild(renderer.domElement)
  renderer.domElement.className = 'world-canvas'
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    opts.onLost?.()
  })

  const scene = new T.Scene()
  // Warmer, gedämpfter Raum hinter dem Tisch (Kartenzimmer), kein greller Hintergrund
  scene.background = new T.Color('#4b3b2e')
  scene.fog = new T.Fog('#4b3b2e', 160, 340)
  const lights = buildLights(scene, renderer, opts.quality)
  if (opts.mood) lights.setMood(opts.mood)

  // ---------------------------------------------------------------- Kameras
  // Unten bleibt ein Streifen für das Bedien-Dock frei: Die Kamera rahmt nur die Fläche darüber,
  // darunter ist einfach mehr vom Tisch zu sehen (setViewOffset).
  let inset = 0
  const usedH = () => Math.max(1, host.clientHeight - inset)
  const aspect = () => Math.max(0.3, host.clientWidth / usedH())
  const persp = new T.PerspectiveCamera(34, aspect(), 0.2, 500)
  const ortho = new T.OrthographicCamera(-30, 30, 20, -20, 0.5, 400)
  let camera: T.Camera = persp
  let mode: CameraMode = 'perspective'
  const controls = new OrbitControls(persp, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.screenSpacePanning = false
  controls.zoomSpeed = 0.8
  controls.rotateSpeed = 0.55
  // Blick aus dem eigenen Platz im Süden: Brett, eigene Karten vorn, die anderen Delegationen dahinter
  const HOME = { target: new T.Vector3(0, -2, 8), pos: new T.Vector3(0, 60, 96) }
  /** Hochformat (Tablet hochkant, Telefon): steilerer Blick, damit der Tisch mehr von der Bildhöhe nutzt */
  const homeFor = (a: number) => {
    const t = Math.max(0, Math.min(1, (1.3 - a) / 0.6))
    // Telefon: nur das Brett im Bild (Kompass dreht dort im Fenster, Ressourcen stehen in der unteren Leiste)
    const p = Math.max(0, Math.min(1, (0.8 - a) / 0.3))
    const elev = ((35 + 20 * t) * Math.PI) / 180
    const dist = Math.hypot(62, 88) * (1 - 0.24 * p)
    HOME.target.set(0, -2, 8 - 6 * p)
    HOME.pos.set(0, HOME.target.y + Math.sin(elev) * dist, HOME.target.z + Math.cos(elev) * dist)
  }
  homeFor(aspect())
  persp.position.copy(HOME.pos)
  controls.target.copy(HOME.target)
  controls.update()

  // ---------------------------------------------------------------- Kamera: Ruheansicht, Nachsehen, Rückkehr
  // Die Kamera ruht in der Grundstellung oder (beim Bauen) über dem gewählten Ziel. Mit Maus oder Fingern
  // kann man sich umsehen (drehen, kippen, zoomen und verschieben). Erst nach 8 s ohne Bedienung kehrt sie
  // von selbst in die Ruheansicht zurück; „Zurück zum Tisch“ (World.home) holt sie sofort zurück.
  let anchor: { target: T.Vector3; pos: T.Vector3 } | null = null
  const rest = () => anchor ?? HOME
  let camAnim = 0
  let moving = false
  let interacting = false
  let locked = false // Kompass, Siegerehrung
  let returnTimer: ReturnType<typeof setTimeout> | undefined
  function wideLimits() {
    controls.minAzimuthAngle = -Infinity
    controls.maxAzimuthAngle = Infinity
    controls.minPolarAngle = 0
    controls.maxPolarAngle = Math.PI
    controls.minDistance = 0.5
    controls.maxDistance = 400
  }
  /** Spielraum zum Umsehen rund um die Ruheansicht */
  function peekLimits() {
    const r = rest()
    const off = r.pos.clone().sub(r.target)
    const dist = off.length()
    const az = Math.atan2(off.x, off.z)
    const polar = Math.acos(Math.max(-1, Math.min(1, off.y / dist)))
    controls.minAzimuthAngle = az - 0.8
    controls.maxAzimuthAngle = az + 0.8
    controls.minPolarAngle = Math.max(0.04, polar - 0.45)
    controls.maxPolarAngle = Math.min(1.28, polar + 0.3)
    controls.minDistance = dist * 0.32
    controls.maxDistance = dist * 1.15
  }
  const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)
  /** Gesteuerte Kamerafahrt; die Bedienung ruht währenddessen */
  function moveCam(toT: T.Vector3, toP: T.Vector3, dur: number, done?: () => void) {
    const id = ++camAnim
    setAway(false)
    const fromT = controls.target.clone(),
      fromP = persp.position.clone()
    moving = true
    wideLimits()
    controls.enabled = false
    animate(
      dur,
      (k) => {
        if (id !== camAnim) return
        const e = ease(k)
        controls.target.lerpVectors(fromT, toT, e)
        persp.position.lerpVectors(fromP, toP, e)
      },
      () => {
        if (id !== camAnim) return
        moving = false
        if (!locked) {
          peekLimits()
          controls.enabled = mode === 'perspective'
          flushInset()
        }
        done?.()
      }
    )
  }
  let away = false
  const setAway = (v: boolean) => {
    if (away === v) return
    away = v
    opts.onAway?.(v)
  }
  const atRest = () => {
    const r = rest()
    return persp.position.distanceTo(r.pos) < 0.05 && controls.target.distanceTo(r.target) < 0.05
  }
  function goRest(dur = 900) {
    clearTimeout(returnTimer)
    const r = rest()
    setAway(false)
    moveCam(r.target.clone(), r.pos.clone(), dur)
  }
  /** Rückkehr nach einer Pause ohne Bedienung – lang genug, um die Karte in Ruhe anzusehen */
  const RETURN_MS = 8000
  function scheduleReturn(delay = RETURN_MS) {
    clearTimeout(returnTimer)
    returnTimer = setTimeout(() => {
      if (interacting || locked || mode !== 'perspective') return
      const r = rest()
      if (persp.position.distanceTo(r.pos) < 0.05 && controls.target.distanceTo(r.target) < 0.05) return setAway(false)
      goRest(1100)
    }, delay)
  }
  controls.addEventListener('start', () => {
    interacting = true
    clearTimeout(returnTimer)
  })
  controls.addEventListener('end', () => {
    interacting = false
    if (mode === 'perspective' && !locked && !atRest()) setAway(true)
    scheduleReturn()
  })
  // Beim Verschieben nicht zu weit von der Ruheansicht weg
  controls.addEventListener('change', () => {
    if (moving || locked) return
    const t = controls.target
    const c = rest().target
    const lim = anchor ? 6 : 14
    const dx = t.x - c.x,
      dz = t.z - c.z
    const d = Math.hypot(dx, dz)
    if (d > lim) {
      t.x = c.x + (dx * lim) / d
      t.z = c.z + (dz * lim) / d
    }
    t.y = Math.max(-2.5, Math.min(1, t.y))
  })
  peekLimits()

  // ---------------------------------------------------------------- Welt
  const terrain = buildTerrain(opts.quality, opts.grid ?? 0.5)
  scene.add(terrain.mesh, terrain.water)
  scene.add(buildBoard(boardRadius, opts.quality))
  const table = buildTable(boardRadius, opts.quality, { portrait: opts.portrait, onTick: opts.onCompassTick })
  scene.add(table.group)
  const veg = buildVegetation({ quality: opts.quality, heightAt: terrain.heightAt, isLand: terrain.isLand })
  scene.add(veg.group)
  // Kleine Segel- und Fischerboote auf offenem Wasser (stilisiert), schaukeln leicht
  const boats = (() => {
    const n = opts.quality === 'low' ? 0 : opts.quality === 'medium' ? 36 : 64
    const hullShape = new T.Shape()
    hullShape.moveTo(-0.16, 0)
    hullShape.quadraticCurveTo(0, -0.07, 0.2, 0.02)
    hullShape.lineTo(0.16, 0.05)
    hullShape.lineTo(-0.16, 0.05)
    hullShape.closePath()
    const hullGeo = new T.ExtrudeGeometry(hullShape, { depth: 0.08, bevelEnabled: false })
    hullGeo.translate(0, 0, -0.04)
    const sailGeo = new T.BufferGeometry()
    sailGeo.setAttribute('position', new T.Float32BufferAttribute([0, 0.05, 0, 0, 0.3, 0, 0.14, 0.06, 0], 3))
    sailGeo.computeVertexNormals()
    const hulls = new T.InstancedMesh(hullGeo, new T.MeshStandardMaterial({ color: '#7a4b2c', roughness: 0.6 }), n)
    const sails = new T.InstancedMesh(sailGeo, new T.MeshStandardMaterial({ color: '#f3efe4', roughness: 0.8, side: T.DoubleSide }), n)
    const spots: { x: number; z: number; yaw: number; ph: number }[] = []
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let tries = 0; spots.length < n && tries < n * 60; tries++) {
      const x = (rnd() * 2 - 1) * boardRadius * 0.95,
        z = (rnd() * 2 - 1) * boardRadius * 0.82
      if (!insideBoard(x, z, boardRadius - 1.5) || terrain.heightAt(x, z) > -0.12) continue
      if (spots.some((p) => Math.hypot(p.x - x, p.z - z) < 2.2)) continue
      spots.push({ x, z, yaw: rnd() * Math.PI * 2, ph: rnd() * 6 })
    }
    hulls.count = sails.count = spots.length
    const m = new T.Matrix4(),
      q = new T.Quaternion(),
      e = new T.Euler()
    const set = (t: number) => {
      spots.forEach((p, i) => {
        e.set(Math.sin(t / 900 + p.ph) * 0.06, p.yaw, Math.cos(t / 1100 + p.ph) * 0.05)
        q.setFromEuler(e)
        m.compose(new T.Vector3(p.x, 0.01 + Math.sin(t / 700 + p.ph) * 0.006, p.z), q, new T.Vector3(1.4, 1.4, 1.4))
        hulls.setMatrixAt(i, m)
        sails.setMatrixAt(i, m)
      })
      hulls.instanceMatrix.needsUpdate = sails.instanceMatrix.needsUpdate = true
    }
    set(0)
    const g = new T.Group()
    g.name = 'boats'
    g.add(hulls, sails)
    return { group: g, tick: (t: number) => spots.length && set(t) }
  })()
  scene.add(boats.group)

  // Flüsse: Bänder im eingeschnittenen Tal, Breite nach Bedeutung
  const big = new Set(['Donau', 'Rhein', 'Wolga', 'Dnepr', 'Weichsel', 'Elbe', 'Loire', 'Rhone', 'Rhône', 'Po', 'Oder', 'Seine', 'Düna', 'Don'])
  const riverNormal = waterNormal().clone()
  riverNormal.repeat.set(1, 6)
  const riverMat = new T.MeshStandardMaterial({ color: '#4d8aa3', roughness: 0.2, metalness: 0.05, normalMap: riverNormal, normalScale: new T.Vector2(0.2, 0.2), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  const bankMat = new T.MeshStandardMaterial({ color: '#a59a77', roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
  for (const rv of rivers) {
    const pts: T.Vector3[] = []
    for (let i = 0; i < rv.points.length - 1; i++) {
      const [ax, az] = rv.points[i],
        [bx, bz] = rv.points[i + 1]
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.06))
      for (let k = 0; k < n; k++) pts.push(new T.Vector3(ax + ((bx - ax) * k) / n, 0, az + ((bz - az) * k) / n))
    }
    const last = rv.points[rv.points.length - 1]
    pts.push(new T.Vector3(last[0], 0, last[1]))
    const w = big.has(rv.name) ? 0.085 : 0.055
    // Höhe über die ganze Bandbreite (mit Ufer) prüfen, damit Hänge das Band nicht durchstoßen
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)],
        b = pts[Math.min(pts.length - 1, i + 1)]
      const dl = Math.hypot(b.x - a.x, b.z - a.z) || 1
      const nx = -(b.z - a.z) / dl,
        nz = (b.x - a.x) / dl
      const half = (w + 0.05) / 2
      let h = terrain.heightAt(p.x, p.z)
      for (const sd of [-1, -0.5, 0.5, 1]) h = Math.max(h, terrain.heightAt(p.x + nx * half * sd, p.z + nz * half * sd))
      p.y = Math.max(h, 0) + 0.006
    })
    const bank = ribbon(pts, w + 0.05, bankMat, -0.002)
    const water = ribbon(pts, w, riverMat, 0.002, true)
    if (bank) scene.add(bank)
    if (water) scene.add(water)
  }
  function ribbon(pts: T.Vector3[], width: number, mat: T.Material, lift: number, taper = false) {
    if (pts.length < 2) return null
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
      const k = taper ? 0.45 + 0.55 * (i / (pts.length - 1)) : 1
      const sx = (-dz / dl) * (width / 2) * k,
        sz = (dx / dl) * (width / 2) * k
      if (i) len += p.distanceTo(pts[i - 1])
      for (const s of [1, -1]) {
        const x = p.x + sx * s,
          z = p.z + sz * s
        pos.push(x, Math.max(p.y, terrain.heightAt(x, z) + 0.004) + lift, z)
      }
      uv.push(0, len * 2, 1, len * 2)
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

  const roads = buildRoads(terrain.heightAt, opts.quality)
  scene.add(roads.group)
  // Prüfansicht ?debug=routes: Routen nach Abschnittsart, Korridore, Stadtzonen
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('debug') === 'routes') scene.add(debugRoutes(terrain.heightAt))

  // ---------------------------------------------------------------- Hauptstädte
  const cityLayer = new T.Group()
  scene.add(cityLayer)
  const pickMat = new T.MeshBasicMaterial({ visible: false })
  const plazaMat = new T.MeshStandardMaterial({ color: '#cfc6b2', roughness: 0.9 })
  const ringGeo = new T.TorusGeometry(0.62, 0.035, 6, 40)
  const shadowMat = new T.MeshBasicMaterial({ map: blobShadow(), transparent: true, depthWrite: false })
  interface CityNode {
    root: T.Group
    ring: T.Mesh
    border: T.Mesh
    content: T.Group
    sig: string
    y: number
    center: T.Vector3
    anchors: { landmarks: Map<string, T.Vector3> }
  }
  const cityNodes = new Map<string, CityNode>()
  for (const c of capitals) {
    const z = cityZones[c.id]
    const [hx, hz] = hexCenter(c.q, c.r)
    const cx = z?.center[0] ?? hx,
      cz = z?.center[1] ?? hz
    const y = Math.max(terrain.heightAt(cx, cz), elev(z?.center[2] ?? metersAt(cx, cz)), 0.03)
    const root = new T.Group()
    root.position.set(cx, y, cz)
    // Stadtplatz
    const plaza = new T.Mesh(new T.CylinderGeometry(0.2, 0.24, 0.03, 18), plazaMat)
    plaza.position.y = 0.0
    plaza.receiveShadow = true
    const border = new T.Mesh(new T.TorusGeometry(0.45, 0.032, 8, 56), new T.MeshStandardMaterial({ color: '#f4f0e5', roughness: 0.4, emissive: '#000000' }))
    border.rotation.x = -Math.PI / 2
    border.position.y = 0.012
    border.visible = false
    const ring = new T.Mesh(ringGeo, new T.MeshStandardMaterial({ color: '#f2c94c', emissive: '#a77d12', emissiveIntensity: 0.9, transparent: true, opacity: 0.9 }))
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.05
    ring.visible = false
    const pick = new T.Mesh(new T.CylinderGeometry(0.6, 0.6, 1.2, 12), pickMat)
    pick.position.y = 0.45
    pick.userData.pick = { kind: 'city', id: c.id }
    const content = new T.Group()
    root.add(plaza, border, ring, pick, content)
    cityLayer.add(root)
    const rel = (p?: [number, number, number], fallback?: [number, number]) => {
      const [px, pz] = p ? [p[0], p[1]] : fallback!
      const v = new T.Vector3(px - cx, 0, pz - cz)
      v.y = Math.max(0, terrain.heightAt(px, pz) - y)
      return v
    }
    const anchors = {
      landmarks: new Map((z?.landmarks ?? []).map((l) => [l.id, rel(l.pos)])),
    }
    cityNodes.set(c.id, { root, ring, border, content, sig: '', y, center: root.position.clone(), anchors })
  }

  // ---------------------------------------------------------------- Beschriftung (HTML)
  const labelLayer = document.createElement('div')
  labelLayer.className = 'world-labels'
  host.appendChild(labelLayer)
  // Anker für die Beschriftung des Kompasses (wer dreht, Ergebnis): eine HTML-Ebene über dem Bild,
  // keine Fläche im Raum – sie kann deshalb nicht in die Kartenplatte schneiden
  const compassAnchor = document.createElement('div')
  compassAnchor.className = 'compass-anchor'
  labelLayer.appendChild(compassAnchor)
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

  // ---------------------------------------------------------------- Städte (Inhalt)
  function place(obj: T.Object3D, at: T.Vector3, scale: number, center: T.Vector3 | null, minDist = 0) {
    const p = at.clone()
    if (center && minDist > 0) {
      const flat = new T.Vector3(p.x, 0, p.z)
      if (flat.length() < minDist) flat.setLength(minDist)
      p.x = flat.x
      p.z = flat.z
    }
    obj.position.copy(p)
    obj.scale.multiplyScalar(scale)
    // zur Stadtmitte ausrichten
    obj.rotation.y = Math.atan2(-p.x, -p.z)
    const sh = new T.Mesh(new T.PlaneGeometry(0.5 * scale * 2, 0.5 * scale * 2), shadowMat)
    sh.rotation.x = -Math.PI / 2
    sh.position.set(p.x, p.y + 0.004, p.z)
    return [obj, sh]
  }
  const ownerPlateGeo = new T.CylinderGeometry(0.43, 0.45, 0.024, 48)
  const poleGeo = new T.CylinderGeometry(0.012, 0.014, 1, 8)
  const poleMat = new T.MeshStandardMaterial({ color: '#d9c18a', metalness: 0.7, roughness: 0.35 })
  function ownerBanner(color: string, big: boolean) {
    const g = new T.Group()
    const h = big ? 0.95 : 0.75
    const pole = new T.Mesh(poleGeo, poleMat)
    pole.scale.y = h
    pole.position.y = h / 2
    const w = big ? 0.34 : 0.28
    const flagGeo = new T.PlaneGeometry(w, w * 0.62, 6, 1)
    // leicht gewellt
    const p = flagGeo.getAttribute('position')
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / w + 0.5) * Math.PI * 1.6) * 0.025)
    flagGeo.translate(w / 2 + 0.012, 0, 0)
    const flag = new T.Mesh(flagGeo, new T.MeshStandardMaterial({ color, roughness: 0.6, side: T.DoubleSide, emissive: color, emissiveIntensity: 0.12 }))
    flag.position.y = h - w * 0.36
    const knob = new T.Mesh(new T.SphereGeometry(0.025, 10, 8), poleMat)
    knob.position.y = h + 0.01
    g.add(pole, flag, knob)
    g.position.set(0.34, 0.02, -0.3)
    return g
  }
  function cityContent(s: GameState, id: string, me: number) {
    const x = s.settlements[id]
    const node = cityNodes.get(id)!
    const built = landmarksIn(id).filter((l) => s.landmarks[l.id] !== undefined)
    const sig = x ? `${x.owner}|${x.level}|${x.level >= 2 && s.round >= 3}|${built.map((l) => l.id).join(',')}` : 'free|' + built.map((l) => l.id).join(',')
    if (sig === node.sig) return false
    const fresh = node.sig !== ''
    // Neue Siedlung oder Ausbau: Figur fliegt erst vom Vorrat (bzw. vom Platz der Delegation) aufs Brett
    const prev = node.sig.split('|')
    const flight: SupplyKind | null = !fresh || !x ? null : prev[0] !== String(x.owner) ? 'settle' : prev[1] === '1' && x.level === 2 ? 'upgrade' : null
    node.sig = sig
    node.content.clear()
    node.border.visible = !!x
    if (x) {
      const color = colorHex[s.players[x.owner].color]
      const bm = node.border.material as T.MeshStandardMaterial
      bm.color.set(color)
      bm.emissive.set(color).multiplyScalar(0.25)
      // Besitzplatte in der Farbe der Delegation (wie ein Spielstein-Sockel)
      const plate = new T.Mesh(ownerPlateGeo, new T.MeshStandardMaterial({ color, roughness: 0.55 }))
      plate.position.y = 0.006
      node.content.add(plate)
      const m = regionalSettlement(id, x.level >= 2 ? 3 : 1, color, s.round)
      node.content.add(...place(m, new T.Vector3(0, 0.03, 0), 0.82, null))
      // großes Banner am Platzrand
      node.content.add(ownerBanner(color, x.level >= 2))
    }
    built.forEach((l, i) => {
      const anchor = node.anchors.landmarks.get(l.id) ?? new T.Vector3(Math.cos(i * 2.1 - 1.2) * 0.45, 0, Math.sin(i * 2.1 - 1.2) * 0.45)
      node.content.add(...place(landmarkModel(l.id), anchor, 0.3, node.center, 0.55))
    })
    node.content.traverse((o) => {
      if ((o as T.Mesh).isMesh && !((o as T.Mesh).material as T.Material).transparent) {
        o.castShadow = opts.quality !== 'low'
        o.receiveShadow = true
      }
    })
    if (fresh && flight && x) {
      node.content.visible = false
      flyPiece(flight, x.owner, colorHex[s.players[x.owner].color], me, node.center.clone().setY(node.y + 0.05), () => {
        node.content.visible = true
        growStaggered(node.content)
      })
    } else if (fresh) growStaggered(node.content)
    return true
  }

  /** Spielfigur fliegt in einem Bogen vom Vorrat vor dir bzw. vom Aufsteller einer anderen Delegation zum Ziel. */
  function flyPiece(kind: SupplyKind, owner: number, color: string, me: number, to: T.Vector3, done: () => void) {
    if (opts.reducedMotion || mode !== 'perspective') return done()
    const from = owner === me ? table.supplyAt(kind) : (table.seatAt(owner) ?? new T.Vector3(0, 6, -boardRadius))
    const piece = table.pieceModel(kind, color)
    // Startgröße wie im Vorrat am Tisch (bzw. etwas kleiner am fremden Platz), am Ziel Brettgröße
    const big = owner === me ? 1 : 0.75
    piece.scale.setScalar(big)
    piece.position.copy(from)
    scene.add(piece)
    const peak = Math.max(from.y, to.y) + 7 + from.distanceTo(to) * 0.12
    const spinY = (Math.random() - 0.5) * 2
    animate(
      760,
      (k) => {
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2
        piece.position.lerpVectors(from, to, e)
        piece.position.y = (1 - e) * (1 - e) * from.y + 2 * (1 - e) * e * peak + e * e * to.y
        piece.rotation.y = spinY * (1 - e)
        piece.scale.setScalar(big * (1 - (1 - 0.28 / big) * e * e))
      },
      () => {
        scene.remove(piece)
        done()
      }
    )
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
  function reveal(obj: T.Object3D) {
    // Straße entsteht vom Start zum Ziel: Bänder wachsen über ihren Zeichenbereich, Kleinteile
    // (Leitplanken, Meilensteine, Fahne, Brückenpfeiler) erscheinen danach.
    obj.visible = true
    const ribbons: { g: T.BufferGeometry; n: number }[] = []
    const parts: T.Object3D[] = []
    obj.traverse((o) => {
      const m = o as T.Mesh
      if (!m.isMesh) return
      const idx = m.geometry.index
      if (idx && idx.count > 60 && !(m as unknown as T.InstancedMesh).isInstancedMesh) ribbons.push({ g: m.geometry, n: idx.count })
      else parts.push(m)
    })
    parts.forEach((p) => (p.visible = false))
    ribbons.forEach((r) => r.g.setDrawRange(0, 0))
    animate(
      1300,
      (k) => {
        const e = k * k * (3 - 2 * k)
        for (const r of ribbons) r.g.setDrawRange(0, Math.floor((r.n * e) / 6) * 6)
        if (k > 0.8) parts.forEach((p) => (p.visible = true))
      },
      () => {
        for (const r of ribbons) r.g.setDrawRange(0, Infinity)
        parts.forEach((p) => (p.visible = true))
      }
    )
  }
  /** Gestaffelter Aufbau: Bauteile einer Siedlung wachsen nacheinander aus dem Boden. */
  function growStaggered(root: T.Object3D) {
    const pieces: T.Object3D[] = []
    for (const c of root.children) {
      if (c.children.length > 3) pieces.push(...c.children)
      else pieces.push(c)
    }
    if (opts.reducedMotion || pieces.length > 160) return grow(root)
    pieces.forEach((o, i) => {
      const target = o.scale.clone()
      const y = o.position.y
      o.scale.set(target.x, 0.001, target.z)
      const delay = Math.min(1, i / pieces.length) * 0.6
      animate(1100, (k) => {
        const t = Math.max(0, Math.min(1, (k - delay) / 0.4))
        const e = 1 - Math.pow(1 - t, 3)
        o.scale.set(target.x, Math.max(0.001, target.y * e), target.z)
        o.position.y = y
      })
    })
  }

  // ---------------------------------------------------------------- Picking
  const ray = new T.Raycaster()
  const pickables: T.Object3D[] = [...roads.pickables, ...[...cityNodes.values()].map((n) => n.root.children[3]), ...table.pickables]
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
  let roadSig = ''
  let terrSig = ''
  let frozen = false
  function update(s: GameState, v: WorldView) {
    if (frozen) return
    const mode = v.territory ?? 'normal'
    const tsig = JSON.stringify([s.roads, s.settlements, v.me, mode, s.players.map((p) => p.color)])
    if (tsig !== terrSig) {
      terrSig = tsig
      terrain.setTerritory(territoryCells(s, v.me, mode), mode === 'grenzen' ? 0 : mode === 'eigene' ? 0.46 : 0.34, mode === 'grenzen' ? 1.3 : 1.15)
    }
    const sig = JSON.stringify(s.roads)
    if (sig !== roadSig) {
      const first = roadSig === ''
      roadSig = sig
      const owners: Record<string, string> = {}
      for (const [id, o] of Object.entries(s.roads)) owners[id] = colorHex[s.players[o].color]
      const fresh = roads.setOwners(owners)
      if (!first)
        for (const f of fresh) {
          const to = roads.midpoint(f.id)
          const owner = s.roads[f.id]
          f.node.visible = false
          if (to && owner !== undefined) flyPiece('road', owner, colorHex[s.players[owner].color], v.me, to.clone().setY(to.y + 0.1), () => reveal(f.node))
          else reveal(f.node)
        }
    }
    for (const c of capitals) cityContent(s, c.id, v.me)
    table.update(s, v.me)
    roads.highlight(v.links)
    for (const [id, n] of cityNodes) {
      n.ring.visible = v.cities.has(id) || v.selected === id
      ;(n.ring.material as T.MeshStandardMaterial).color.set(v.selected === id ? '#ffffff' : '#f2c94c')
      const lab = labels.get(id)!
      const x = s.settlements[id]
      const c = capitalById.get(id)!
      lab.textContent = x ? `${colorSymbol[s.players[x.owner].color]} ${c.name}` : c.name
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
      animate(700, (k) => n.root.position.set(base.x + Math.sin(k * 40) * 0.05 * (1 - k), base.y, base.z), () => n.root.position.copy(base))
    } else {
      const ring = new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: kind === 'glow' ? '#f2c94c' : '#ffffff', transparent: true }))
      ring.rotation.x = -Math.PI / 2
      ring.position.y = 0.1
      n.root.add(ring)
      animate(
        900,
        (k) => {
          ring.scale.setScalar(1 + k * 1.4)
          ;(ring.material as T.MeshBasicMaterial).opacity = 1 - k
        },
        () => n.root.remove(ring)
      )
    }
  }

  // ---------------------------------------------------------------- Kamerasteuerung
  function setMode(m: CameraMode) {
    mode = m
    if (m === 'top') {
      camera = ortho
      ortho.position.set(0, 100, 0.01)
      ortho.lookAt(0, 0, 0)
      resize()
    } else camera = persp
    controls.enabled = m === 'perspective' && !moving && !locked
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight
    renderer.setSize(w, h, false)
    persp.aspect = aspect()
    // Schmale Bildschirme (Tablet hochkant, Telefon): waagerechten Bildwinkel halten, damit der ganze Tisch sichtbar bleibt
    persp.fov = persp.aspect >= 1.6 ? 34 : (2 * Math.atan(Math.tan((17 * Math.PI) / 180) * (1.6 / persp.aspect)) * 180) / Math.PI
    persp.fov = Math.min(persp.fov, 78)
    if (inset > 0 && h > inset) persp.setViewOffset(w, h - inset, 0, 0, w, h)
    else persp.clearViewOffset()
    persp.updateProjectionMatrix()
    // Ruht die Kamera, folgt sie dem neuen Seitenverhältnis
    homeFor(persp.aspect)
    if (!moving && !interacting && !locked) {
      const r = rest()
      persp.position.copy(r.pos)
      controls.target.copy(r.target)
      peekLimits()
    }
    const half = boardRadius * 1.02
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
    // Dock-Streifen: Bild nach unten verlängern
    if (inset > 0 && h > inset) ortho.bottom -= ((ortho.top - ortho.bottom) * inset) / (h - inset)
    ortho.updateProjectionMatrix()
  }
  /** Dockhöhe, die während einer Kamerafahrt eintraf */
  let pendingInset: number | null = null
  function flushInset() {
    if (pendingInset === null) return
    inset = pendingInset
    pendingInset = null
    resize()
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
  // hinterer Rand der Kompassscheibe (Radius ≈ 7,7) mit der Drehung des Kompasses am Tisch
  const compassLift = new T.Vector3(0, 2.2, -8.8).applyAxisAngle(new T.Vector3(0, 1, 0), -0.3)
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
      terrain.tick(t)
      riverNormal.offset.y = -(t / 9000) % 1
      boats.tick(t)
      for (const n of cityNodes.values()) if (n.ring.visible) n.ring.scale.setScalar(1 + Math.sin(t / 260) * 0.05)
    }
    roads.tick(t, opts.reducedMotion)
    table.tick(t, opts.reducedMotion)
    if (mode === 'perspective') controls.update()
    renderer.render(scene, camera)
    // Beschriftungen
    const w = host.clientWidth,
      h = host.clientHeight
    const dist = mode === 'top' ? 60 : persp.position.distanceTo(controls.target)
    const shown: { lab: HTMLElement; x: number; y: number; key: boolean }[] = []
    for (const c of capitals) {
      const n = cityNodes.get(c.id)!
      proj.set(n.root.position.x, n.y + 0.55, n.root.position.z).project(camera)
      const lab = labels.get(c.id)!
      const off = proj.z > 1 || proj.x < -1.1 || proj.x > 1.1 || proj.y < -1.1 || proj.y > 1.1
      lab.style.display = off ? 'none' : ''
      lab.classList.toggle('small', dist > 70 && !lab.classList.contains('target') && !lab.classList.contains('mine'))
      if (off) continue
      const x = ((proj.x + 1) / 2) * w,
        y = ((1 - proj.y) / 2) * h
      lab.style.transform = `translate(-50%, -100%) translate(${x}px, ${y}px)`
      const cl = lab.classList
      shown.push({ lab, x, y, key: cl.contains('target') || cl.contains('mine') || cl.contains('owned') || cl.contains('selected') })
    }
    // Kompass-Anker: über dem hinteren Rand der Scheibe (dort sitzt der Zeiger)
    if (mode === 'perspective') {
      proj.copy(table.compassAt).add(compassLift).project(camera)
      const off = proj.z > 1 || proj.x < -1.05 || proj.x > 1.05 || proj.y < -1.05 || proj.y > 1.05
      compassAnchor.style.display = off ? 'none' : ''
      if (!off) compassAnchor.style.transform = `translate(${Math.round(((proj.x + 1) / 2) * w)}px, ${Math.round(((1 - proj.y) / 2) * h)}px)`
    } else compassAnchor.style.display = 'none'
    // Überdeckungen: wichtige Namen (eigene, besetzte, Ziele) bleiben immer sichtbar; einfache Namen,
    // die einen bereits gezeigten Namen überdecken würden, werden ausgeblendet (beim Hineinzoomen erscheinen sie)
    const kept: number[][] = []
    shown.sort((a, b) => Number(b.key) - Number(a.key))
    for (const it of shown) {
      const sz = labelSize(it.lab)
      const r = [it.x - sz.w / 2 - 2, it.y - sz.h - 1, it.x + sz.w / 2 + 2, it.y + 1]
      const hit = !it.key && kept.some((k) => r[0] < k[2] && r[2] > k[0] && r[1] < k[3] && r[3] > k[1])
      it.lab.classList.toggle('covered', hit)
      if (!hit) kept.push(r)
    }
  }
  /** Größe einer Beschriftung; neu gemessen nur, wenn sich Text oder Klassen ändern */
  const labelSizes = new WeakMap<HTMLElement, { k: string; w: number; h: number }>()
  function labelSize(lab: HTMLElement) {
    const k = lab.className.replace(' covered', '') + '|' + lab.textContent
    let v = labelSizes.get(lab)
    if (!v || v.k !== k) {
      v = { k, w: lab.offsetWidth, h: lab.offsetHeight }
      labelSizes.set(lab, v)
    }
    return v
  }
  frame()

  // Testschnittstelle nur in der Entwicklung (Kamerapositionen für Bildschirmfotos)
  if (import.meta.env.DEV)
    (window as unknown as { __eurolityWorld?: unknown }).__eurolityWorld = {
      scene,
      look: (x: number, y: number, z: number, tx: number, ty: number, tz: number) => {
        // feste Perspektive für Bildschirmfotos: keine Grenzen, keine Rückkehr
        camAnim++
        moving = false
        locked = true
        clearTimeout(returnTimer)
        wideLimits()
        persp.position.set(x, y, z)
        controls.target.set(tx, ty, tz)
        controls.update()
      },
      city: (id: string) => cityNodes.get(id)?.center.toArray(),
      link: (id: string) => roads.midpoint(id)?.toArray(),
      trees: veg.count,
      height: (x: number, z: number) => terrain.heightAt(x, z),
      maxY: () => {
        const p = terrain.mesh.geometry.getAttribute('position')
        let m = -1
        for (let i = 0; i < p.count; i++) m = Math.max(m, p.getY(i))
        return m
      },
      info: () => renderer.info.render,
      cam: () => ({ pos: persp.position.toArray().map((v) => +v.toFixed(2)), target: controls.target.toArray().map((v) => +v.toFixed(2)), home: HOME.pos.toArray().map((v) => +v.toFixed(2)), enabled: controls.enabled }),
      show: (s: GameState) => {
        frozen = false
        update(s, { cities: new Set(), links: new Set(), selected: null, me: 0 })
        frozen = true
      },
    }

  let compassBusy = 0
  function spinCompass(result: { sector: SectorId; angle: number; player?: number }, onStop: () => void) {
    const id = ++compassBusy
    const to = nextRotation(table.compass.angle, result, opts.reducedMotion)
    const stop = () => onStop()
    if (opts.reducedMotion || mode !== 'perspective' || frozen) {
      table.compass.spinTo(to, 0, stop)
      return
    }
    // Kamera zum Kompass, nach dem Stillstand zurück in die Ruheansicht
    clearTimeout(returnTimer)
    locked = true
    interacting = false
    const at = table.compassAt.clone()
    moveCam(at, at.clone().add(new T.Vector3(-5, 24, 22)), 650)
    setTimeout(() => {
      table.compass.spinTo(to, SPIN_MS, () => {
        stop()
        setTimeout(() => {
          if (id !== compassBusy) return
          locked = false
          flushInset()
          goRest(800)
        }, 1700)
      })
    }, 420)
  }

  return {
    canvas: renderer.domElement,
    update,
    effect,
    spinCompass,
    compassAnchor,
    focus(t) {
      const at = (kind: string, id: string) => (kind === 'c' || kind === 'city' ? cityNodes.get(id)?.root.position.clone() : roads.midpoint(id)?.clone())
      let p: T.Vector3 | undefined
      let near = t.kind === 'city' ? 15 : 19
      if (t.kind === 'area') {
        // mehrere Ziele (Bauen): Mittelpunkt, Abstand nach Ausdehnung
        const pts = t.id
          .split(' ')
          .map((k) => at(k.slice(0, 1), k.slice(2)))
          .filter((v): v is T.Vector3 => !!v)
        if (!pts.length) return
        p = pts.reduce((a, b) => a.add(b), new T.Vector3()).divideScalar(pts.length)
        const spread = Math.max(...pts.map((v) => Math.hypot(v.x - p!.x, v.z - p!.z)))
        near = Math.max(19, Math.min(44, 17 + spread * 1.7))
      } else p = at(t.kind, t.id)
      if (!p) return
      // Blickrichtung wie in der Grundstellung, nur näher
      const dir = HOME.pos.clone().sub(HOME.target).normalize()
      anchor = { target: p, pos: p.clone().add(dir.multiplyScalar(near)) }
      if (mode === 'perspective' && !locked) goRest(900)
    },
    home() {
      if (mode === 'perspective' && !locked) goRest(700)
    },
    release() {
      if (!anchor) return
      anchor = null
      if (mode === 'perspective' && !locked) goRest(900)
    },
    setInset(px: number) {
      const v = Math.max(0, Math.round(px))
      // Während einer Kamerafahrt (Kompass) erst danach übernehmen – sonst springt das Bild
      if (moving || locked) {
        pendingInset = v === inset ? null : v
        return
      }
      pendingInset = null
      if (v === inset) return
      inset = v
      resize()
    },
    setMode,
    setMood: lights.setMood,
    cinematic(on: boolean) {
      controls.autoRotate = on && !opts.reducedMotion
      controls.autoRotateSpeed = 0.35
      labelLayer.style.display = on ? 'none' : ''
      if (on) {
        locked = true
        ++camAnim
        moving = false
        clearTimeout(returnTimer)
        wideLimits()
        controls.enabled = false
        persp.position.set(-14, 20, 30)
        controls.target.set(2, 0, 2)
      } else if (locked) {
        locked = false
        anchor = null
        goRest(900)
      }
    },
    setGrid: terrain.setGrid,
    dispose() {
      cancelAnimationFrame(raf)
      clearTimeout(returnTimer)
      ro.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      controls.dispose()
      table.dispose()
      renderer.dispose()
      renderer.domElement.remove()
      labelLayer.remove()
    },
  }
}

/** Prüfansicht der Routenplanung: Straße weiß, Brücke gelb, Tunnel rot, Fähre cyan; Stadtzonen magenta, Korridorränder grau. */
function debugRoutes(heightAt: (x: number, z: number) => number) {
  const g = new T.Group()
  g.name = 'debug-routes'
  const COL = { road: '#ffffff', bridge: '#ffd400', tunnel: '#ff2a2a', ferry: '#00e5ff' } as const
  const y = (x: number, z: number) => Math.max(heightAt(x, z), 0) + 0.05
  const mats = new Map<string, T.MeshBasicMaterial>()
  const mat = (c: string, o = 1) => {
    const k = c + o
    if (!mats.has(k)) mats.set(k, new T.MeshBasicMaterial({ color: c, depthTest: false, transparent: o < 1, opacity: o, fog: false, toneMapped: false, side: T.DoubleSide }))
    return mats.get(k)!
  }
  /** flaches Band (WebGL-Linien wären nur 1 Pixel breit) */
  const band = (pts: [number, number][], w: number, m: T.Material) => {
    if (pts.length < 2) return
    const pos: number[] = []
    const idx: number[] = []
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)],
        b = pts[Math.min(pts.length - 1, i + 1)]
      const dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const nx = -(b[1] - a[1]) / dl,
        nz = (b[0] - a[0]) / dl
      for (const sd of [1, -1]) {
        const x = p[0] + nx * w * sd,
          z = p[1] + nz * w * sd
        pos.push(x, y(x, z), z)
      }
      if (i) idx.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1)
    })
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setIndex(idx)
    const mesh = new T.Mesh(geo, m)
    mesh.renderOrder = 20
    g.add(mesh)
  }
  for (const r of routes) {
    for (const seg of r.segments) band(r.points.slice(seg.from, seg.to + 1).map((p) => [p[0], p[1]]), 0.025, mat(COL[seg.type]))
    for (const side of [-1, 1]) {
      const off: [number, number][] = r.points.map((p, i) => {
        const a = r.points[Math.max(0, i - 1)],
          b = r.points[Math.min(r.points.length - 1, i + 1)]
        const dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
        return [p[0] - ((b[1] - a[1]) / dl) * corridorWidth * side, p[1] + ((b[0] - a[0]) / dl) * corridorWidth * side]
      })
      band(off, 0.008, mat('#9aa0a6', 0.7))
    }
  }
  for (const z of Object.values(cityZones)) {
    const ring: [number, number][] = Array.from({ length: 41 }, (_, k) => [z.center[0] + Math.cos((k / 40) * Math.PI * 2) * z.radius, z.center[1] + Math.sin((k / 40) * Math.PI * 2) * z.radius])
    band(ring, 0.015, mat('#ff3df2'))
  }
  return g
}
