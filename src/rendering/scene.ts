import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { landmark, building, transport } from './miniatures'
import {
  box,
  cylinder,
  face,
  material,
  polygonLayer,
  polygonXY,
  compass,
  seat,
  sectorAngle,
  projectObject,
  texture,
} from './tableObjects'
import { tableCities, tableRoutes } from '../data/tableAtlas'
import { atlasBounds } from '../data/atlas3'
import {
  colors,
  epoch,
  eventIndex,
  projects,
  type GameState,
  type BuildingKind,
} from '../engine/model'
import { projectCities, sectorWeights } from '../engine/tableRules'
import { validateAction } from '../engine/rules'
import landscape from './landscape.json'
import type { Target } from '../game/Board'
export type TableView = 'table' | 'overview' | 'map'
export type SceneMode = 'build' | 'route' | 'invest' | null
type Pick = (id: string) => void
type Label = {
  node: HTMLButtonElement
  pt: T.Vector3
  id: string
  rank: number
}
const up = new T.Vector3(0, 1, 0),
  radius = 12.8
const brass = '#cba467'
const priority = [
  'Moskau',
  'Paris',
  'London',
  'Rom',
  'Berlin',
  'Athen',
  'Reykjavík',
  'Sofia',
  'Riga',
  'Kyjiw',
  'Madrid',
  'Oslo',
  'Istanbul',
  'Wien',
  'Sankt Petersburg',
]
export function createScene(
  host: HTMLElement,
  s0: GameState,
  pick: Pick,
  onLost: () => void,
  quality: 'low' | 'medium' | 'high' = 'medium'
) {
  const renderer = new T.WebGLRenderer({
    antialias: quality !== 'low',
    alpha: false,
    powerPreference: quality === 'high' ? 'high-performance' : 'default',
  })
  const low = quality === 'low' || host.clientWidth < 760
  renderer.setPixelRatio(
    Math.min(
      window.devicePixelRatio,
      quality === 'low' ? 1 : quality === 'high' ? 2 : low ? 1.4 : 1.6
    )
  )
  renderer.domElement.dataset.quality = quality
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.shadowMap.enabled = quality !== 'low'
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.domElement.setAttribute(
    'aria-label',
    'Dreidimensionales Spielbrett mit ' + s0.players.length + ' Seiten'
  )
  renderer.domElement.dataset.sides = String(s0.players.length)
  host.appendChild(renderer.domElement)
  const scene = new T.Scene()
  scene.background = new T.Color('#364239')
  scene.fog = new T.FogExp2('#3a443b', 0.014)
  const perspective = new T.PerspectiveCamera(36, 1, 0.1, 160),
    ortho = new T.OrthographicCamera(-16, 16, 16, -16, 0.1, 160)
  let camera: T.PerspectiveCamera | T.OrthographicCamera = perspective
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.minDistance = 4
  controls.maxDistance = 64
  controls.maxPolarAngle = Math.PI * 0.438
  controls.minPolarAngle = 0.045
  controls.enableDamping = false
  controls.enablePan = true
  controls.screenSpacePanning = false
  controls.maxZoom = 9
  controls.minZoom = 0.65
  const board = new T.Group()
  scene.add(board)
  const hemi = new T.HemisphereLight('#fff5dc', '#88958b', 1.8)
  scene.add(hemi)
  const sun = new T.DirectionalLight('#fff0d6', 2.2)
  sun.position.set(-11, 21, 6)
  sun.castShadow = true
  sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048)
  Object.assign(sun.shadow.camera, {
    left: -17,
    right: 17,
    top: 17,
    bottom: -17,
    far: 65,
  })
  sun.shadow.normalBias = 0.018
  sun.shadow.bias = -0.0003
  scene.add(sun)
  const n = s0.players.length,
    apothem = radius * Math.cos(Math.PI / n)
  const floor = texture(512, 512, (c) => {
    c.fillStyle = '#594332'
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 560; i++) {
      const y = (i * 17.89) % 512
      c.strokeStyle = i % 3 ? '#3e2d242e' : '#ac89613b'
      c.lineWidth = (i % 3) * 0.35 + 0.3
      c.beginPath()
      c.moveTo(0, y)
      c.bezierCurveTo(120, y + Math.sin(i) * 10, 385, y - 7, 512, y)
      c.stroke()
    }
    c.fillStyle = '#221d1855'
    c.fillRect(0, 0, 512, 2)
  })
  floor.wrapS = floor.wrapT = T.RepeatWrapping
  floor.repeat.set(5, 5)
  const ground = new T.Mesh(
    new T.PlaneGeometry(120, 120),
    new T.MeshStandardMaterial({ map: floor, roughness: 0.88 })
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.63
  ground.receiveShadow = true
  scene.add(ground)
  polygonLayer(board, n, radius, -0.53, 0.31, '#4e3729')
  polygonLayer(board, n, radius - 0.045, -0.2, 0.06, brass)
  polygonLayer(board, n, radius - 0.1, -0.12, 0.2, '#3c5143')
  const points = polygonXY(n, radius - 0.34),
    shape = new T.Shape(points),
    geo = new T.ShapeGeometry(shape)
  geo.rotateX(-Math.PI / 2)
  const size = apothem * 2.08
  const centerX = atlasBounds.x + 450,
    centerY = atlasBounds.y + 450
  // Fit every playable point inside all sides, with room for its miniature.
  const raw = (x: number, y: number) =>
    new T.Vector3(((x - centerX) * size) / 900, 0, ((y - centerY) * size) / 900)
  let scale = 1
  for (const c of tableCities) {
    const pt = raw(c.x, c.y)
    for (let j = 0; j < n; j++) {
      const a = (j * Math.PI * 2) / n
      scale = Math.min(
        scale,
        (apothem - 0.94) /
          Math.max(0.1, pt.x * Math.sin(a) + pt.z * Math.cos(a))
      )
    }
  }
  const span = size * scale,
    pt = (x: number, y: number, h = 0.16) =>
      new T.Vector3(
        ((x - centerX) * span) / 900,
        h,
        ((y - centerY) * span) / 900
      )
  const positions = geo.getAttribute('position'),
    uv = geo.getAttribute('uv')
  for (let i = 0; i < positions.count; i++)
    uv.setXY(
      i,
      0.5 + positions.getX(i) / (2 * radius),
      0.5 - positions.getZ(i) / (2 * radius)
    )
  const paint = texture(2048, 2048, (c) => {
    c.fillStyle = '#344e49'
    c.fillRect(0, 0, 2048, 2048)
    c.strokeStyle = '#c2ab7020'
    c.lineWidth = 0.9
    for (let pos = -2048; pos < 4096; pos += 14) {
      c.beginPath()
      c.moveTo(pos, 0)
      c.lineTo(pos + 2048, 2048)
      c.moveTo(pos, 0)
      c.lineTo(pos - 2048, 2048)
      c.stroke()
    }
  })
  const mapMaterial = new T.MeshStandardMaterial({
    map: paint,
    roughness: 0.93,
  })
  const top = new T.Mesh(geo, mapMaterial)
  top.position.y = 0.137
  top.receiveShadow = true
  board.add(top)
  let dead = false,
    dirty = true,
    shadow = true
  const img = new Image()
  img.onload = () => {
    if (dead) return
    const c = (paint.image as HTMLCanvasElement).getContext('2d')!,
      w = (2048 * span) / (radius * 2),
      o = (2048 - w) / 2
    c.drawImage(img, o, o, w, w)
    c.strokeStyle = '#d3b887'
    c.lineWidth = 3
    c.strokeRect(o, o, w, w)
    for (const inset of [0.48, 0.54]) {
      c.beginPath()
      polygonXY(n, radius - inset).forEach((p, i) => {
        const x = 1024 * (1 + p.x / radius),
          y = 1024 * (1 - p.y / radius)
        if (i) c.lineTo(x, y)
        else c.moveTo(x, y)
      })
      c.closePath()
      c.lineWidth = inset === 0.48 ? 3 : 1
      c.stroke()
    }
    paint.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    paint.needsUpdate = true
    dirty = true
  }
  img.src = '/art/atlas3.webp'
  const coords = new Map(tableCities.map((c) => [c.id, pt(c.x, c.y)]))
  const scenery = new T.Group()
  board.add(scenery)
  const dummy = new T.Object3D()
  function grove(
    points: T.Vector3[],
    geom: T.BufferGeometry,
    c: string,
    width: number,
    height: number
  ) {
    const mesh = new T.InstancedMesh(geom, material(c), points.length)
    points.forEach((v, i) => {
      const k = 0.68 + ((i * 37) % 85) / 100
      dummy.position.copy(v)
      dummy.position.y += (height * k) / 2
      dummy.rotation.set(0, i * 1.3, 0)
      dummy.scale.set(width * k, height * k, width * k)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.castShadow = true
    mesh.receiveShadow = true
    scenery.add(mesh)
  }
  const mt: T.Vector3[] = [],
    trees: T.Vector3[] = []
  for (const chain of landscape.mountains)
    for (let i = 1; i < chain.length; i++) {
      const a = pt(chain[i - 1][0], chain[i - 1][1]),
        b = pt(chain[i][0], chain[i][1])
      for (let k = 0; k < 4; k++) mt.push(a.clone().lerp(b, k / 4))
    }
  for (const [x, y] of landscape.forests)
    for (let k = 0; k < 17; k++)
      trees.push(pt(x + Math.sin(k * 3.1) * 12, y + Math.cos(k * 1.2) * 9))
  const clear = (v: T.Vector3) =>
    ![...coords.values()].some((p) => p.distanceTo(v) < 0.28)
  grove(mt.filter(clear), new T.ConeGeometry(1, 1, 5), '#999b86', 0.27, 0.34)
  grove(
    trees.filter(clear),
    new T.ConeGeometry(1, 1, 6),
    '#496d55',
    0.105,
    0.27
  )
  const routeMeshes = new Map<string, T.Mesh>(),
    routes = new T.Group()
  board.add(routes)
  const unit = new T.CylinderGeometry(1, 1, 1, 6),
    sharedEdge = new T.MeshStandardMaterial({ color: '#81745d', roughness: 1 })
  function link(
    g: T.Group,
    a: T.Vector3,
    b: T.Vector3,
    r: number,
    mat: T.Material
  ) {
    const m = new T.Mesh(unit, mat)
    const dir = b.clone().sub(a)
    m.position.copy(a).lerp(b, 0.5)
    m.quaternion.setFromUnitVectors(up, dir.clone().normalize())
    m.scale.set(r, dir.length(), r)
    g.add(m)
    return m
  }
  for (const r of tableRoutes) {
    const a = coords.get(r.a)!,
      b = coords.get(r.b)!,
      m = link(routes, a, b, 0.023, r.sea ? material('#587f86') : sharedEdge)
    m.userData.pick = 'route:' + r.id
    routeMeshes.set(r.id, m)
  }
  const labels: Label[] = [],
    labelLayer = document.createElement('div')
  labelLayer.className = 'scene-labels'
  host.appendChild(labelLayer)
  for (const c of tableCities) {
    const pos = coords.get(c.id)!,
      m = landmark(c.id)
    m.scale.setScalar(0.54)
    m.position.copy(pos)
    m.userData.pick = 'city:' + c.id
    scenery.add(m)
    const node = document.createElement('button')
    node.type = 'button'
    node.textContent = c.name
    node.dataset.city = c.id
    node.setAttribute('aria-label', 'Stadt ' + c.name)
    node.onclick = () => pick('city:' + c.id)
    labelLayer.appendChild(node)
    labels.push({
      node,
      pt: pos.clone().add(new T.Vector3(0, 0.01, 0.23)),
      id: c.id,
      rank: priority.indexOf(c.id) < 0 ? 50 : priority.indexOf(c.id),
    })
  }
  const wheel = compass(board)
  // Kompass und Chronik liegen wie Spielmaterial auf dem Tisch neben dem eigenen Tableau,
  // nicht mehr auf dem Atlantik der Karte.
  wheel.base.position.set(4.55, -0.62, apothem + 1.85)
  wheel.base.rotation.y = 0
  const deck = new T.Group()
  board.add(deck)
  deck.position.set(-4.35, -0.62, apothem + 1.7)
  deck.rotation.y = -0.12
  deck.userData.pick = 'history'
  for (let i = 0; i < 4; i++)
    box(
      deck,
      0.018 * i,
      0.035 + i * 0.055,
      0,
      1.52,
      0.053,
      2.1,
      i % 2 ? '#eeddbf' : '#cab38e'
    )
  const card = texture(192, 256, (c) => {
    c.fillStyle = '#244e49'
    c.fillRect(0, 0, 192, 256)
    c.strokeStyle = '#c9a665'
    c.lineWidth = 3
    c.strokeRect(9, 9, 174, 238)
    c.strokeRect(14, 14, 164, 228)
    c.textAlign = 'center'
    c.fillStyle = '#e7d0a1'
    c.font = '18px Georgia'
    c.fillText('E U R O P A', 96, 48)
    c.font = '67px Georgia'
    c.fillText('✥', 96, 148)
    c.font = '17px Georgia'
    c.fillText('CHRONIK', 96, 211)
  })
  face(deck, 0.052, 0.23, 0, 1.49, 2.06, card)
  const dynamic = new T.Group()
  board.add(dynamic)
  const ray = new T.Raycaster(),
    ndc = new T.Vector2()
  type Flight = {
    piece: T.Object3D
    from: T.Vector3
    to: T.Vector3
    start: number
    place?: boolean
  }
  let flights: Flight[] = []
  const seatPosition = (i: number) =>
    new T.Vector3(
      Math.sin((i * 2 * Math.PI) / n) * (apothem + 0.68),
      0.7,
      Math.cos((i * 2 * Math.PI) / n) * (apothem + 0.68)
    )
  let target: Target | null = null,
    state = s0,
    view: TableView = 'table',
    mode: SceneMode = null,
    spinTime = 0,
    spinFrom = 0,
    spinTo = 0,
    duration = 700,
    dialWeights: number[] | undefined,
    prevSeq = -1,
    reduced = false,
    travel: T.Group | null = null,
    travelEnds: T.Vector3[] = []
  const previewMaterial = new T.MeshStandardMaterial({
    color: '#fff1a5',
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    roughness: 0.55,
  })
  function freeDynamic() {
    dynamic.traverse((o) => {
      if (
        o instanceof T.Mesh &&
        o.material instanceof T.MeshStandardMaterial &&
        o.material.map
      ) {
        o.material.map.dispose()
        o.material.dispose()
        o.geometry.dispose()
      }
    })
    dynamic.clear()
    travel = null
  }
  function update(
    s: GameState,
    m: SceneMode,
    sel: Target | null,
    reduce: boolean,
    kind: BuildingKind | null
  ) {
    const before = state,
      changed = prevSeq >= 0 && s.history.length !== prevSeq,
      last = s.history.at(-1),
      now = performance.now()
    state = s
    mode = m
    target = sel
    reduced = reduce
    freeDynamic()
    flights = []
    function flight(from: T.Vector3, to: T.Vector3, c: string) {
      if (reduced) return
      const piece = cylinder(dynamic, from.x, from.y, from.z, 0.12, 0.1, c)
      flights.push({ piece, from, to, start: now })
    }
    if (
      (changed && before.offer && last?.type === 'reply' && last.accept) ||
      (changed &&
        last?.type === 'offer' &&
        s.table!.trades > before.table!.trades)
    ) {
      const o =
        before.offer ??
        (last?.type === 'offer' ? { from: before.active, to: last.to } : null)
      if (o) {
        flight(seatPosition(o.from), seatPosition(o.to), '#d0aa54')
        flight(seatPosition(o.to), seatPosition(o.from), '#799389')
      }
    }
    if (changed && before.phase === 'income')
      for (const p of s.players)
        for (const b of p.buildings)
          flight(
            coords.get(b.city)!.clone(),
            seatPosition(p.id),
            colors[p.color]
          )
    if (eventIndex(s) >= 3 && eventIndex(s) < 6) {
      const v = coords.get('Berlin')!
      for (let i = 0; i < 5; i++) {
        const wall = box(
          dynamic,
          v.x - 0.33 + i * 0.12,
          0.295,
          v.z - 0.23,
          0.11,
          0.24,
          0.055,
          '#a09a89'
        )
        wall.userData.pick = 'city:Berlin'
      }
    }
    if (epoch(s) >= 2) {
      const c = coords.get('Frankfurt')!
      box(dynamic, c.x - 0.23, 0.32, c.z - 0.29, 0.15, 0.3, 0.15, '#70959b')
    }
    if (epoch(s) >= 4) {
      const c = coords.get('Helsinki')!
      for (let i = 0; i < 3; i++)
        box(
          dynamic,
          c.x + 0.13 + i * 0.11,
          0.23,
          c.z + 0.23,
          0.09,
          0.13 + i * 0.05,
          0.1,
          '#628b8a'
        )
    }

    for (let i = 0; i < n; i++) seat(dynamic, s, i, apothem + 0.68)
    for (const p of s.players) {
      for (const b of p.buildings) {
        const idx = s.players
          .filter((v) => v.buildings.some((x) => x.city === b.city))
          .findIndex((v) => v.id === p.id)
        const pos = coords.get(b.city)!,
          model = building(b.level === 2 ? 'center' : 'office', colors[p.color])
        model.scale.setScalar(0.59)
        model.position.copy(pos).add(new T.Vector3(idx ? -0.27 : 0.27, 0, 0.24))
        model.userData.pick = 'city:' + b.city
        dynamic.add(model)
        if (
          changed &&
          !reduce &&
          last?.type === 'build' &&
          last.city === b.city &&
          p.id === before.active
        )
          flights.push({
            piece: model,
            from: model.position.clone().add(new T.Vector3(0, 0.95, 0)),
            to: model.position.clone(),
            start: now,
            place: true,
          })
        if (b.extension) {
          const ext = building(b.extension, colors[p.color])
          ext.scale.setScalar(0.45)
          ext.position.copy(model.position).add(new T.Vector3(0.26, 0, 0.21))
          ext.userData.pick = model.userData.pick
          dynamic.add(ext)
        }
      }
    }
    for (const r of tableRoutes) {
      const line = routeMeshes.get(r.id)!,
        owners = s.players.filter((p) => p.routes.includes(r.id)),
        available =
          m === 'route' && !validateAction(s, { type: 'route', route: r.id })
      line.material =
        available || sel?.id === r.id
          ? material('#e4aa27')
          : r.sea
            ? material('#587f86')
            : sharedEdge
      line.scale.x = line.scale.z =
        available || sel?.id === r.id ? 0.073 : 0.025
      owners.forEach((p, j) => {
        const a = coords.get(r.a)!.clone(),
          b = coords.get(r.b)!.clone(),
          dir = b.clone().sub(a).normalize(),
          side = new T.Vector3(-dir.z * 0.075 * j, 0.062, dir.x * 0.075 * j)
        a.add(side)
        b.add(side)
        const rail = link(dynamic, a, b, 0.051, material(colors[p.color]))
        rail.userData.pick = 'route:' + r.id
        if (!j && !r.sea) {
          const sleepers = Math.min(20, Math.floor(a.distanceTo(b) * 5))
          for (let k = 1; k < sleepers; k++) {
            const v = a.clone().lerp(b, k / sleepers)
            const tie = box(
              dynamic,
              v.x,
              0.193,
              v.z,
              0.18,
              0.04,
              0.055,
              '#68533d'
            )
            tie.rotation.y = Math.atan2(dir.x, dir.z)
            tie.userData.pick = rail.userData.pick
          }
        }
      })
    }
    for (const c of tableCities) {
      const legalKind =
        m === 'build'
          ? (kind
              ? [kind]
              : (['office', 'center', 'research', 'culture'] as const)
            ).find(
              (k) => !validateAction(s, { type: 'build', city: c.id, kind: k })
            )
          : undefined
      const valid = !!legalKind
      if (legalKind && sel?.kind === 'city' && sel.id === c.id) {
        const ghost = building(legalKind, colors[s.players[s.active].color])
        const pos = coords.get(c.id)!
        ghost.position.copy(pos).add(new T.Vector3(0.26, 0.26, 0.25))
        ghost.scale.setScalar(0.66)
        ghost.traverse((o) => {
          if (o instanceof T.Mesh) {
            o.material = previewMaterial
            o.castShadow = false
          }
        })
        ghost.userData.pick = 'city:' + c.id
        dynamic.add(ghost)
      }
      if (valid || sel?.id === c.id) {
        const pos = coords.get(c.id)!
        const ring = cylinder(
          dynamic,
          pos.x,
          0.166,
          pos.z,
          0.39,
          0.025,
          sel?.id === c.id ? '#efb739' : '#dbbd64'
        )
        ring.userData.pick = 'city:' + c.id
      }
    }
    projects.forEach((pr, i) => {
      const ct = s.contributions[i].length
      if (pr.unlock > eventIndex(s) || (!ct && m !== 'invest')) return
      const base = coords.get(projectCities[i])!,
        obj = projectObject(i, ct, n, m === 'invest')
      obj.position.copy(base).add(new T.Vector3(-0.44, 0, 0.42))
      obj.userData.pick = 'project:' + i
      dynamic.add(obj)
      if (!reduce && changed && ct === n && before.contributions[i].length < n)
        flights.push({
          piece: obj,
          from: obj.position.clone().add(new T.Vector3(0, 0.72, 0)),
          to: obj.position.clone(),
          start: now,
          place: true,
        })
      if (ct === n && !travel) {
        travel = transport(i === 1 ? 'ship' : 'train')
        travel.scale.setScalar(0.51)
        dynamic.add(travel)
        const rt = tableRoutes.find(
          (r) =>
            (r.a === projectCities[i] || r.b === projectCities[i]) &&
            (i !== 1 || r.sea)
        )
        travelEnds = rt
          ? [coords.get(rt.a)!, coords.get(rt.b)!]
          : [base, base.clone().add(new T.Vector3(1, 0, 0))]
      }
    })
    // Die Felder des Kompasses zeigen die Gewichte der nächsten Drehung der aktiven Delegation.
    if (s.table && (s.table.sector === null || !dialWeights)) {
      dialWeights = sectorWeights(s)
      wheel.setWeights(dialWeights)
    }
    if (
      s.table?.sector != null &&
      prevSeq !== s.history.length &&
      s.history.at(-1)?.type === 'spin'
    ) {
      spinFrom = wheel.rotor.rotation.y
      const dest = sectorAngle(s.table.sector, dialWeights, s.history.length)
      spinTo =
        spinFrom +
        Math.PI * 2 * (s.active === 0 ? 3 : 1) +
        ((((dest - spinFrom) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2))
      // Eigene Drehungen dauern etwa 2,4 Sekunden, Bot-Drehungen sind kürzer.
      duration = reduce ? 0 : s.active === 0 ? 2400 : 1100
      spinTime = performance.now()
      if (!duration) wheel.rotor.rotation.y = spinTo
    } else if (!spinTime && s.table?.sector != null)
      wheel.rotor.rotation.y = sectorAngle(
        s.table.sector,
        dialWeights,
        s.history.length
      )
    prevSeq = s.history.length
    hemi.color.set(
      ['#ffe7c6', '#ffeccc', '#fff0d0', '#f8f0db', '#eff3de', '#f0f3eb'][
        epoch(s)
      ]
    )
    dirty = shadow = true
  }
  function screenLabels() {
    const w = host.clientWidth,
      h = host.clientHeight,
      placed: { x: number; y: number; w: number }[] = []
    const ranks = (l: Label) =>
      target?.id === l.id
        ? -300
        : mode === 'build' &&
            state.players[0].buildings.some((b) => b.city === l.id)
          ? -100 + l.rank
          : l.rank
    const sorted = [...labels].sort((a, b) => ranks(a) - ranks(b))
    for (const l of sorted) {
      const pos = l.pt.clone().project(camera),
        x = (pos.x * 0.5 + 0.5) * w,
        y = (-pos.y * 0.5 + 0.5) * h,
        lw = l.id.length * 6 + 7
      const visible =
        x > 7 &&
        x < w - 7 &&
        y > 6 &&
        y < h - 15 &&
        !placed.some(
          (q) =>
            Math.abs(q.x - x) < (q.w + lw) / 2 + 4 && Math.abs(q.y - y) < 17
        )
      l.node.style.display = visible ? '' : 'none'
      if (visible) {
        l.node.style.left = x + 'px'
        l.node.style.top = y + 'px'
        l.node.classList.toggle('picked', l.id === target?.id)
        placed.push({ x, y, w: lw })
      }
    }
  }
  function resize() {
    const w = Math.max(host.clientWidth, 1),
      h = Math.max(host.clientHeight, 1)
    renderer.setSize(w, h, false)
    perspective.aspect = w / h
    perspective.updateProjectionMatrix()
    ortho.left = (-12 * w) / h
    ortho.right = (12 * w) / h
    ortho.top = 12
    ortho.bottom = -12
    ortho.updateProjectionMatrix()
    dirty = true
  }
  function reset(v: TableView = view) {
    cameraTrip = null
    view = v
    camera = v === 'overview' ? ortho : perspective
    controls.object = camera
    controls.target.set(0, 0, 1.1)
    const aspect = host.clientWidth / Math.max(1, host.clientHeight),
      fit = Math.max(1, 0.98 / aspect)
    if (v === 'overview') {
      ortho.zoom = 1.5 / fit
      ortho.position.set(0, 31, 0.7)
      ortho.updateProjectionMatrix()
    } else perspective.position.set(1.1 * fit, 12.6 * fit, 13.4 * fit)
    controls.update()
    // Brett, eigenes Tableau, Kompass und Chronik haben Vorrang. Die Tableaus der
    // Gegendelegationen dürfen am Bildrand angeschnitten sein.
    const extent = [
      ...polygonXY(n, radius - 1.1).map((p) => new T.Vector3(p.x, 0, -p.y)),
      new T.Vector3(-2, 0.35, apothem + 1.3),
      new T.Vector3(2, 0.35, apothem + 1.3),
      wheel.base.position.clone().add(new T.Vector3(0.6, 0, 0.6)),
    ]
    for (let i = 0; i < 40; i++) {
      camera.updateMatrixWorld()
      if (
        extent.every((v) => {
          const p = v.clone().project(camera)
          return Math.abs(p.x) < 0.97 && Math.abs(p.y) < 0.97
        })
      )
        break
      if (camera === ortho) {
        ortho.zoom /= 1.03
        ortho.updateProjectionMatrix()
      } else
        perspective.position
          .sub(controls.target)
          .multiplyScalar(1.03)
          .add(controls.target)
      controls.update()
    }
    dirty = true
  }
  let cameraTrip: {
    from: T.Vector3
    to: T.Vector3
    start: T.Vector3
    end: T.Vector3
    time: number
  } | null = null
  controls.addEventListener('start', () => {
    cameraTrip = null
  })
  function focus(id: string) {
    const v =
      id === 'reserve'
        ? seatPosition(0)
        : id === 'compass'
          ? wheel.base.position
          : coords.get(id)
    if (!v) return
    const dir = camera.position.clone().sub(controls.target).normalize()
    if (!reduced && camera === perspective) {
      cameraTrip = {
        from: camera.position.clone(),
        to: v.clone().addScaledVector(dir, 8.5),
        start: controls.target.clone(),
        end: v.clone(),
        time: performance.now(),
      }
      return
    }
    controls.target.copy(v)
    camera.position.copy(v).addScaledVector(dir, 8.5)
    if (camera === ortho) {
      ortho.zoom = 2.8
      ortho.updateProjectionMatrix()
    }
    controls.update()
    dirty = true
  }
  function zoom(mult: number) {
    if (camera === ortho) {
      ortho.zoom = T.MathUtils.clamp(ortho.zoom * mult, 0.65, 9)
      ortho.updateProjectionMatrix()
    } else {
      const v = camera.position.clone().sub(controls.target)
      camera.position
        .copy(controls.target)
        .addScaledVector(
          v,
          T.MathUtils.clamp(v.length() / mult, 4, 64) / v.length()
        )
    }
    controls.update()
    dirty = true
  }
  let startX = 0,
    startY = 0
  const pointerDown = (e: PointerEvent) => {
    startX = e.clientX
    startY = e.clientY
  }
  const pointerUp = (e: PointerEvent) => {
    if (
      Math.hypot(e.clientX - startX, e.clientY - startY) > 5 ||
      e.button !== 0
    )
      return
    const rect = renderer.domElement.getBoundingClientRect()
    ndc.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      (-(e.clientY - rect.top) / rect.height) * 2 + 1
    )
    ray.setFromCamera(ndc, camera)
    for (const hit of ray.intersectObjects(board.children, true)) {
      let obj: T.Object3D | null = hit.object
      while (obj && !obj.userData.pick) obj = obj.parent
      if (obj) {
        pick(obj.userData.pick as string)
        break
      }
    }
  }
  const canvas = renderer.domElement
  canvas.addEventListener('pointerdown', pointerDown)
  canvas.addEventListener('pointerup', pointerUp)
  const lost = (e: Event) => {
    e.preventDefault()
    onLost()
  }
  canvas.addEventListener('webglcontextlost', lost)
  controls.addEventListener('change', () => {
    controls.target.x = T.MathUtils.clamp(controls.target.x, -14, 14)
    controls.target.z = T.MathUtils.clamp(controls.target.z, -14, 14)
    dirty = true
  })
  const ro = new ResizeObserver(resize)
  ro.observe(host)
  resize()
  reset()
  let frame = 0,
    lastPaint = 0
  function tick(now: number) {
    frame = requestAnimationFrame(tick)
    if (document.hidden) return
    if (cameraTrip) {
      const t = Math.min(1, (now - cameraTrip.time) / 440),
        p = t * t * (3 - 2 * t)
      controls.target.copy(cameraTrip.start).lerp(cameraTrip.end, p)
      camera.position.copy(cameraTrip.from).lerp(cameraTrip.to, p)
      controls.update()
      dirty = true
      if (t === 1) cameraTrip = null
    }
    if (flights.length) {
      for (const f of flights) {
        const t = Math.min(1, (now - f.start) / 670),
          p = t * t * (3 - 2 * t)
        f.piece.position.copy(f.from).lerp(f.to, p)
        if (!f.place) f.piece.position.y += Math.sin(t * Math.PI) * 2
        if (t === 1 && !f.place) f.piece.visible = false
      }
      flights = flights.filter((f) => now - f.start < 670)
      dirty = true
    }
    if (spinTime) {
      const progress = duration ? Math.min(1, (now - spinTime) / duration) : 1
      // Kurzes Anlaufen, danach langsames Ausrollen wie bei einer echten Drehscheibe.
      const eased =
        progress < 0.12
          ? 0.5 * (progress / 0.12) ** 2 * 0.12
          : 0.06 + 0.94 * (1 - (1 - (progress - 0.12) / 0.88) ** 4)
      wheel.rotor.rotation.y = spinFrom + (spinTo - spinFrom) * eased
      if (progress === 1) spinTime = 0
      dirty = true
    }
    if (travel && travelEnds.length === 2 && !reduced && now - lastPaint > 60) {
      const t = (Math.sin(now * 0.00044) + 1) / 2
      travel.position.copy(travelEnds[0]).lerp(travelEnds[1], t)
      travel.position.y = 0.25
      travel.rotation.y = Math.atan2(
        travelEnds[1].x - travelEnds[0].x,
        travelEnds[1].z - travelEnds[0].z
      )
      dirty = true
    }
    if (dirty) {
      renderer.shadowMap.needsUpdate = shadow
      renderer.render(scene, camera)
      screenLabels()
      dirty = shadow = false
      lastPaint = now
    }
  }
  frame = requestAnimationFrame(tick)
  return {
    update,
    reset,
    focus,
    zoom,
    dispose() {
      dead = true
      cancelAnimationFrame(frame)
      ro.disconnect()
      controls.dispose()
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('pointerdown', pointerDown)
      canvas.removeEventListener('pointerup', pointerUp)
      const gs = new Set<T.BufferGeometry>(),
        ms = new Set<T.Material>(),
        ts = new Set<T.Texture>()
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          gs.add(o.geometry)
          for (const mat of Array.isArray(o.material)
            ? o.material
            : [o.material]) {
            ms.add(mat)
            if (mat.map) ts.add(mat.map)
          }
        }
      })
      for (const t of ts) t.dispose()
      for (const m of ms) m.dispose()
      for (const g of gs) g.dispose()
      previewMaterial.dispose()
      renderer.dispose()
      canvas.remove()
      labelLayer.remove()
    },
  }
}
