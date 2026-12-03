import * as THREE from 'three'

/** Architectural toys, modelled in metres relative to a one-unit tabletop footprint.
 * Geometry and material belong to this library; scene instances only own their groups.
 * The small facets, carved openings and painted roof tiles remain legible at board scale.
 */
export const stone = '#e5cda0',
  pale = '#f5e4bd',
  ochre = '#b98d5d',
  gold = '#e4b85c'
export const slate = '#405b64',
  verdigris = '#4f8677',
  tile = '#a64b37',
  brick = '#b66b4c'
export const glass = '#354e52',
  iron = '#57483e',
  blue = '#52788b'
const lacquer = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.81,
  metalness: 0.035,
})
const moulds = new Map<string, THREE.BufferGeometry>()
type Point = [number, number, number]
export type Paint = string

export class Workshop {
  private positions: number[] = []
  private normals: number[] = []
  private colors: number[] = []

  private stamp(
    raw: THREE.BufferGeometry,
    color: Paint,
    position: Point,
    scale: Point = [1, 1, 1],
    rotation = new THREE.Quaternion()
  ) {
    const shape = raw.index ? raw.toNonIndexed() : raw
    const transform = new THREE.Matrix4().compose(
      new THREE.Vector3(...position),
      rotation,
      new THREE.Vector3(...scale)
    )
    shape.applyMatrix4(transform)
    const points = shape.getAttribute('position'),
      normals = shape.getAttribute('normal')
    const tint = new THREE.Color(color)
    for (let i = 0; i < points.count; i++) {
      this.positions.push(points.getX(i), points.getY(i), points.getZ(i))
      this.normals.push(normals.getX(i), normals.getY(i), normals.getZ(i))
      this.colors.push(tint.r, tint.g, tint.b)
    }
    shape.dispose()
    if (raw !== shape) raw.dispose()
  }

  block(
    x: number,
    bottom: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    color: Paint,
    yaw = 0
  ) {
    this.stamp(
      new THREE.BoxGeometry(width, height, depth),
      color,
      [x, bottom + height / 2, z],
      [1, 1, 1],
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
    )
  }
  drum(
    x: number,
    bottom: number,
    z: number,
    base: number,
    top: number,
    height: number,
    color: Paint,
    sides = 12
  ) {
    this.stamp(new THREE.CylinderGeometry(top, base, height, sides, 1), color, [
      x,
      bottom + height / 2,
      z,
    ])
  }
  wire(from: Point, to: Point, r: number, color: Paint, sides = 6) {
    const a = new THREE.Vector3(...from),
      b = new THREE.Vector3(...to),
      axis = b.clone().sub(a)
    const mid = a.add(b).multiplyScalar(0.5)
    this.stamp(
      new THREE.CylinderGeometry(r, r, axis.length(), sides),
      color,
      [mid.x, mid.y, mid.z],
      [1, 1, 1],
      new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        axis.normalize()
      )
    )
  }
  /** A closed architectural face extruded in local z. */
  profile(
    x: number,
    y: number,
    z: number,
    outline: [number, number][],
    depth: number,
    color: Paint,
    yaw = 0
  ) {
    const shape = new THREE.Shape(outline.map((p) => new THREE.Vector2(...p)))
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: false,
      curveSegments: 4,
    })
    geometry.translate(0, 0, -depth / 2)
    this.stamp(
      geometry,
      color,
      [x, y, z],
      [1, 1, 1],
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
    )
  }
  dome(
    x: number,
    bottom: number,
    z: number,
    r: number,
    h: number,
    color: Paint
  ) {
    this.stamp(
      new THREE.SphereGeometry(1, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2),
      color,
      [x, bottom, z],
      [r, h, r]
    )
  }
  onion(
    x: number,
    bottom: number,
    z: number,
    r: number,
    h: number,
    color: Paint
  ) {
    const profile = [
      [0.54, 0],
      [0.68, 0.04],
      [0.97, 0.23],
      [1, 0.39],
      [0.86, 0.56],
      [0.43, 0.77],
      [0.15, 0.88],
      [0.06, 1],
    ]
    const curve = profile.map(
      ([radius, level]) => new THREE.Vector2(radius * r, level * h)
    )
    this.stamp(new THREE.LatheGeometry(curve, 12), color, [x, bottom, z])
    this.drum(x, bottom + h, z, 0.012, 0.003, 0.065, gold, 6)
  }
  gable(
    x: number,
    bottom: number,
    z: number,
    w: number,
    rise: number,
    d: number,
    color: Paint,
    yaw = 0
  ) {
    this.profile(
      x,
      bottom,
      z,
      [
        [-w / 2, 0],
        [w / 2, 0],
        [0, rise],
      ],
      d,
      color,
      yaw
    )
  }
  windowRow(
    x: number,
    bottom: number,
    z: number,
    span: number,
    count: number,
    w: number,
    h: number,
    trim = glass
  ) {
    for (let i = 0; i < count; i++) {
      const left = x + ((i + 0.5) / count - 0.5) * span
      this.block(left, bottom, z, w, h, 0.014, trim)
      this.block(left, bottom - 0.009, z + 0.004, w + 0.019, 0.012, 0.023, pale)
    }
  }
  cottage(
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    wall = stone,
    roof = tile
  ) {
    this.block(x, 0, z, w, h, d, wall)
    this.gable(x, h, z, w + 0.055, w * 0.4, d + 0.055, roof)
    this.block(x, h * 0.63, z - d * 0.24, w * 0.13, h * 0.67, w * 0.12, brick)
    this.windowRow(x, h * 0.4, z + d / 2 + 0.002, w, 2, w * 0.13, h * 0.26)
    this.block(x, 0.002, z + d / 2 + 0.003, w * 0.13, h * 0.27, 0.018, iron)
  }
  // Twin voussoirs form a real opening with visible sky beneath the soffit.
  arch(
    x: number,
    bottom: number,
    z: number,
    w: number,
    h: number,
    depth: number,
    color = stone,
    yaw = 0
  ) {
    const opening = w * 0.31,
      spring = h * 0.43
    const outline: [number, number][] = [
      [-w / 2, 0],
      [-w / 2, h],
      [w / 2, h],
      [w / 2, 0],
      [opening, 0],
      [opening, spring],
    ]
    for (let k = 1; k <= 10; k++)
      outline.push([
        Math.cos((k * Math.PI) / 10) * opening,
        spring + Math.sin((k * Math.PI) / 10) * (h * 0.41),
      ])
    outline.push([-opening, 0])
    this.profile(x, bottom, z, outline, depth, color, yaw)
  }
  finish() {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(this.positions, 3)
    )
    geo.setAttribute(
      'normal',
      new THREE.Float32BufferAttribute(this.normals, 3)
    )
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    geo.computeBoundingBox()
    const bounds = geo.boundingBox!,
      center = bounds.getCenter(new THREE.Vector3()),
      size = bounds.getSize(new THREE.Vector3())
    const factor = Math.min(1 / Math.max(size.x, size.z), 1.65 / size.y)
    geo.translate(-center.x, -bounds.min.y, -center.z)
    geo.scale(factor, factor, factor)
    geo.computeBoundingSphere()
    return geo
  }
}

export function toy(key: string, construct: (p: Workshop) => void) {
  let geometry = moulds.get(key)
  if (!geometry) {
    const p = new Workshop()
    construct(p)
    geometry = p.finish()
    moulds.set(key, geometry)
  }
  const assembled = new THREE.Group(),
    piece = new THREE.Mesh(geometry, lacquer)
  assembled.name = key
  piece.castShadow = true
  piece.receiveShadow = true
  assembled.add(piece)
  return assembled
}

export function spire(
  p: Workshop,
  x: number,
  z: number,
  bottom: number,
  r: number,
  h: number,
  body: Paint = stone,
  tip: Paint = slate
) {
  p.drum(x, bottom, z, r, r * 0.79, h * 0.58, body, 8)
  p.drum(x, bottom + h * 0.53, z, r * 0.95, r * 0.86, h * 0.09, pale, 8)
  p.drum(x, bottom + h * 0.62, z, r * 0.9, 0.008, h * 0.38, tip, 8)
}
export function column(
  p: Workshop,
  x: number,
  z: number,
  bottom: number,
  r: number,
  h: number
) {
  p.drum(x, bottom, z, r * 1.35, r * 1.35, 0.043, pale, 8)
  p.drum(x, bottom + 0.043, z, r, r * 0.83, h - 0.085, stone, 10)
  p.block(x, bottom + h - 0.042, z, r * 2.7, 0.042, r * 2.7, pale)
}
export function towerClock(
  p: Workshop,
  x: number,
  y: number,
  z: number,
  front: boolean
) {
  const axis: Point = front ? [0, 0, 0.012] : [0.012, 0, 0]
  p.wire([x, y, z], [x + axis[0], y, z + axis[2]], 0.079, gold, 16)
  p.wire(
    [x + axis[0], y, z + axis[2]],
    [x + 2 * axis[0], y, z + 2 * axis[2]],
    0.065,
    pale,
    16
  )
  const cx = x + 2.6 * axis[0],
    cz = z + 2.6 * axis[2]
  p.wire([cx, y, cz], [cx, y + 0.042, cz], 0.006, iron)
  p.wire(
    [cx, y, cz],
    [cx + (front ? 0.028 : 0), y - 0.014, cz + (front ? 0 : 0.028)],
    0.006,
    iron
  )
}
function eiffel(p: Workshop) {
  const levels = [
    [0, 0.43],
    [0.38, 0.238],
    [0.7, 0.147],
    [1.14, 0.057],
    [1.44, 0.023],
  ]
  const ironwork = '#936346'
  for (let i = 0; i < levels.length - 1; i++) {
    const [y, base] = levels[i],
      [top, r] = levels[i + 1]
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        p.wire(
          [a * base, y, b * base],
          [a * r, top, b * r],
          i === 0 ? 0.046 : 0.022,
          ironwork,
          5
        )
        if (i) {
          p.wire(
            [a * base, y, b * base],
            [-a * r, top, b * r],
            0.013,
            ironwork,
            5
          )
          p.wire(
            [a * base, y, b * base],
            [a * r, top, -b * r],
            0.013,
            ironwork,
            5
          )
        }
      }
    if (i < 3) p.block(0, top - 0.026, 0, r * 2.45, 0.052, r * 2.45, ochre)
  }
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      p.block(a * 0.43, 0, b * 0.43, 0.14, 0.045, 0.14, stone)
  for (const s of [-1, 1])
    for (const k of [-1, 1]) {
      p.wire(
        [s * 0.4, 0.04, k * 0.4],
        [s * 0.21, 0.32, k * 0.28],
        0.022,
        ironwork
      )
      p.wire([s * 0.21, 0.32, k * 0.28], [0, 0.39, k * 0.24], 0.021, ironwork)
    }
  p.drum(0, 1.43, 0, 0.046, 0.023, 0.09, ironwork, 8)
  p.wire([0, 1.52, 0], [0, 1.65, 0], 0.011, gold)
}
function berlin(p: Workshop) {
  p.block(0, 0, 0, 1.0, 0.07, 0.45, ochre)
  for (const z of [-0.145, 0.145])
    for (let i = 0; i < 6; i++)
      column(p, (i - 2.5) * 0.168, z, 0.07, 0.044, 0.41)
  p.block(0, 0.48, 0, 1.01, 0.082, 0.44, stone)
  p.block(0, 0.562, 0, 1.06, 0.044, 0.48, pale)
  p.block(0, 0.605, 0, 0.45, 0.06, 0.36, ochre)
  // Quadriga in profile, facing the broad side of the gate.
  for (const x of [-0.134, -0.047, 0.047, 0.134]) {
    p.block(x, 0.69, 0.038, 0.071, 0.061, 0.14, verdigris)
    p.wire([x, 0.72, 0.08], [x, 0.79, 0.112], 0.024, verdigris)
    p.block(x, 0.773, 0.127, 0.04, 0.034, 0.054, verdigris)
    for (const z of [-0.01, 0.09])
      p.wire([x, 0.657, z], [x, 0.714, z + 0.016], 0.012, verdigris)
  }
  p.drum(0, 0.68, -0.102, 0.045, 0.02, 0.14, verdigris, 7)
  p.wire([0.038, 0.78, -0.108], [0.038, 0.91, -0.108], 0.008, gold)
}
function westminster(p: Workshop) {
  p.block(-0.15, 0, 0, 0.71, 0.25, 0.32, ochre)
  p.gable(-0.15, 0.25, 0, 0.36, 0.15, 0.74, slate, Math.PI / 2)
  p.windowRow(-0.15, 0.06, 0.169, 0.66, 6, 0.053, 0.13)
  for (const x of [-0.49, -0.28, -0.05, 0.14])
    spire(p, x, 0.155, 0.2, 0.035, 0.23, stone, slate)
  p.block(0.33, 0, 0, 0.23, 0.91, 0.23, ochre)
  for (const x of [0.227, 0.433])
    for (const z of [-0.103, 0.103])
      p.block(x, 0.08, z, 0.028, 0.78, 0.028, pale)
  p.windowRow(0.33, 0.31, 0.12, 0.19, 3, 0.023, 0.25)
  p.block(0.33, 0.8, 0, 0.26, 0.055, 0.26, pale)
  p.block(0.33, 0.855, 0, 0.25, 0.22, 0.25, ochre)
  towerClock(p, 0.33, 0.964, 0.129, true)
  towerClock(p, 0.457, 0.964, 0, false)
  p.block(0.33, 1.074, 0, 0.285, 0.041, 0.285, pale)
  p.drum(0.33, 1.115, 0, 0.178, 0.088, 0.15, slate, 4)
  p.drum(0.33, 1.265, 0, 0.074, 0.04, 0.095, stone, 8)
  p.drum(0.33, 1.36, 0, 0.077, 0.003, 0.17, slate, 8)
}
function colosseum(p: Workshop) {
  const segments = 24
  for (let i = 0; i < segments; i++) {
    const a = ((i + 0.5) / segments) * Math.PI * 2,
      x = Math.sin(a) * 0.5,
      z = Math.cos(a) * 0.365
    const stories = a < 1.6 || a > 4.82 ? 2 : 3
    const yaw = Math.atan2(0.365 * Math.sin(a), 0.5 * Math.cos(a))
    const span =
      2 *
      Math.sin(Math.PI / segments) *
      Math.hypot(0.5 * Math.cos(a), 0.365 * Math.sin(a))
    for (let k = 0; k < stories; k++) {
      const y = k * 0.145
      p.arch(x, y, z, span * 1.03, 0.132, 0.066, k === 1 ? pale : stone, yaw)
      p.block(x, y + 0.13, z, span * 1.07, 0.018, 0.082, ochre, yaw)
    }
  }
  for (let k = 0; k < 3; k++) {
    // The stepped elliptical seating remains visible from the open side.
    const r = 0.26 + k * 0.05
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2
      p.block(
        Math.sin(a) * r,
        k * 0.033,
        Math.cos(a) * r * 0.69,
        0.113,
        0.035,
        0.045,
        ochre,
        a
      )
    }
  }
}
function athens(p: Workshop) {
  p.block(0, 0, 0, 0.65, 0.062, 1.05, ochre)
  p.block(0, 0.062, 0, 0.61, 0.038, 1, stone)
  p.block(0, 0.1, 0, 0.33, 0.265, 0.61, stone)
  for (const z of [-0.43, 0.43])
    for (let i = 0; i < 6; i++) column(p, (i - 2.5) * 0.098, z, 0.1, 0.03, 0.35)
  for (const x of [-0.246, 0.246])
    for (let i = -2; i <= 2; i++) column(p, x, 0.139 * i, 0.1, 0.03, 0.35)
  for (const x of [-0.25, 0.25]) p.block(x, 0.45, 0, 0.094, 0.048, 0.96, pale)
  for (const z of [-0.447, 0.447]) {
    p.block(0, 0.45, z, 0.603, 0.048, 0.073, pale)
    p.gable(0, 0.498, z, 0.62, 0.112, 0.088, stone)
  }
  p.gable(0, 0.509, 0.494, 0.48, 0.079, 0.014, ochre)
  p.block(0, 0.365, 0, 0.2, 0.027, 0.56, ochre)
}
function brussels(p: Workshop) {
  p.block(0, 0, 0, 0.94, 0.33, 0.35, stone)
  p.gable(0, 0.33, 0, 0.4, 0.19, 0.96, slate, Math.PI / 2)
  p.windowRow(0, 0.068, 0.181, 0.9, 9, 0.044, 0.11)
  p.windowRow(0, 0.231, 0.181, 0.9, 11, 0.037, 0.089)
  for (const x of [-0.42, -0.22, 0.19, 0.41])
    p.gable(x, 0.38, 0.12, 0.11, 0.08, 0.105, pale)
  p.block(-0.055, 0, 0.045, 0.183, 0.66, 0.25, pale)
  p.drum(-0.055, 0.66, 0.045, 0.111, 0.075, 0.22, stone, 8)
  p.drum(-0.055, 0.87, 0.045, 0.092, 0.047, 0.18, pale, 8)
  for (const x of [-0.12, 0.01]) {
    p.block(x, 0.42, 0.174, 0.022, 0.261, 0.033, ochre)
    spire(p, x, 0.15, 0.665, 0.022, 0.1, pale, slate)
  }
  p.windowRow(-0.055, 0.498, 0.175, 0.103, 2, 0.022, 0.127)
  p.windowRow(-0.055, 0.73, 0.139, 0.104, 3, 0.017, 0.089)
  p.drum(-0.055, 1.05, 0.045, 0.064, 0.006, 0.235, slate, 8)
  p.wire([-0.055, 1.27, 0.045], [-0.055, 1.365, 0.045], 0.009, gold)
}
function vienna(p: Workshop) {
  p.block(-0.05, 0, 0, 0.8, 0.35, 0.37, stone)
  p.gable(-0.05, 0.35, 0, 0.415, 0.32, 0.82, verdigris, Math.PI / 2)
  for (const x of [-0.37, -0.23, -0.09, 0.05, 0.19, 0.33])
    for (const y of [0, 1]) {
      const z = 0.143 - y * 0.067
      p.wire(
        [x - 0.046, 0.454 + y * 0.1, z],
        [x, 0.529 + y * 0.1, z - 0.047],
        0.012,
        gold,
        4
      )
      p.wire(
        [x, 0.529 + y * 0.1, z - 0.047],
        [x + 0.046, 0.454 + y * 0.1, z],
        0.012,
        gold,
        4
      )
    }
  p.block(0.19, 0, 0.218, 0.173, 0.58, 0.178, pale)
  spire(p, 0.19, 0.218, 0.58, 0.113, 0.7, stone, slate)
  for (const x of [0.109, 0.271]) {
    p.block(x, 0.18, 0.305, 0.032, 0.37, 0.036, ochre)
    spire(p, x, 0.292, 0.55, 0.033, 0.257, pale, slate)
  }
  p.windowRow(0.19, 0.331, 0.312, 0.106, 2, 0.026, 0.148)
  p.windowRow(0.19, 0.695, 0.309, 0.09, 2, 0.017, 0.157)
  for (const x of [-0.438, 0.34])
    spire(p, x, -0.14, 0.3, 0.043, 0.31, stone, verdigris)
  p.windowRow(-0.15, 0.11, 0.191, 0.55, 5, 0.053, 0.14)
}
function prague(p: Workshop) {
  for (let i = -1; i <= 1; i++)
    p.arch(i * 0.31, 0.018, 0, 0.32, 0.25, 0.26, stone)
  p.block(0, 0.263, 0, 0.99, 0.037, 0.3, ochre)
  for (const z of [-0.14, 0.14]) {
    p.block(0, 0.3, z, 0.99, 0.045, 0.025, pale)
    for (let i = -2; i < 3; i++) {
      p.drum(i * 0.162, 0.345, z, 0.018, 0.012, 0.08, iron, 6)
      p.dome(i * 0.162, 0.424, z, 0.012, 0.013, iron)
    }
  }
  p.block(0.37, 0.3, 0, 0.188, 0.31, 0.265, ochre)
  p.windowRow(0.37, 0.456, 0.136, 0.16, 2, 0.038, 0.085)
  p.gable(0.37, 0.609, 0, 0.22, 0.17, 0.285, slate)
  for (const x of [0.282, 0.458])
    spire(p, x, -0.127, 0.59, 0.025, 0.17, stone, slate)
}
function budapest(p: Workshop) {
  p.block(0, 0, 0, 1, 0.25, 0.35, pale)
  p.gable(0, 0.25, 0, 0.39, 0.135, 0.99, tile, Math.PI / 2)
  p.block(0, 0.21, 0, 0.31, 0.16, 0.41, stone)
  p.drum(0, 0.37, 0, 0.17, 0.166, 0.134, pale, 12)
  p.dome(0, 0.503, 0, 0.18, 0.224, tile)
  p.drum(0, 0.718, 0, 0.04, 0.021, 0.063, pale, 8)
  p.wire([0, 0.78, 0], [0, 0.86, 0], 0.009, gold)
  for (const x of [-0.47, -0.25, 0.25, 0.47])
    for (const z of [-0.164, 0.164])
      spire(p, x, z, 0.19, 0.042, 0.225, stone, tile)
  p.windowRow(0, 0.074, 0.181, 1, 15, 0.032, 0.106)
}
function sofia(p: Workshop) {
  p.block(0, 0, 0, 0.81, 0.21, 0.46, pale)
  for (const x of [-0.29, 0.29])
    for (const z of [-0.144, 0.144]) {
      p.drum(x, 0.15, z, 0.129, 0.125, 0.095, stone)
      p.dome(x, 0.245, z, 0.135, 0.108, verdigris)
    }
  p.drum(-0.068, 0.2, 0, 0.25, 0.229, 0.158, stone, 14)
  p.dome(-0.068, 0.358, 0, 0.244, 0.193, gold)
  p.block(0.298, 0.12, 0, 0.183, 0.23, 0.23, pale)
  p.drum(0.298, 0.35, 0, 0.124, 0.11, 0.176, stone, 8)
  p.dome(0.298, 0.526, 0, 0.125, 0.139, gold)
  p.wire([0.298, 0.651, 0], [0.298, 0.744, 0], 0.01, gold)
  p.windowRow(0.298, 0.363, 0.107, 0.144, 3, 0.022, 0.093)
  p.windowRow(-0.05, 0.047, 0.234, 0.58, 6, 0.037, 0.092)
  p.windowRow(-0.068, 0.235, 0.215, 0.21, 4, 0.02, 0.08)
  p.arch(0.304, 0.006, 0.194, 0.191, 0.177, 0.14, ochre)
  p.drum(-0.068, 0.55, 0, 0.02, 0.008, 0.055, gold)
  p.wire([-0.068, 0.596, 0], [-0.068, 0.654, 0], 0.007, gold)
}
function moscow(p: Workshop) {
  p.block(0, 0, 0, 0.57, 0.17, 0.54, brick)
  p.drum(0, 0.17, 0, 0.18, 0.147, 0.38, brick, 8)
  p.drum(0, 0.55, 0, 0.154, 0.055, 0.47, tile, 8)
  p.onion(0, 1.01, 0, 0.07, 0.136, gold)
  const caps = [verdigris, blue, tile, '#d7a043']
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      x = Math.sin(a) * 0.277,
      z = Math.cos(a) * 0.277,
      h = i % 2 ? 0.34 : 0.53,
      r = i % 2 ? 0.092 : 0.119
    p.drum(x, 0.06, z, r * 1.12, r, 0.14, pale, 8)
    p.drum(x, 0.2, z, r * 0.94, r * 0.82, h - 0.1, brick, 8)
    p.drum(x, 0.1 + h, z, r * 0.96, r * 0.96, 0.045, pale, 8)
    p.onion(x, 0.145 + h, z, r * 1.09, r * 1.9, caps[i % 4])
    if (i % 2 === 0)
      p.drum(x, 0.145 + h + r * 0.52, z, r * 1.1, r * 1.11, 0.017, pale, 12)
    const n = new THREE.Vector3(Math.sin(a), 0, Math.cos(a))
    for (let j = 0; j < 2; j++)
      p.block(
        x + n.x * r * 0.89,
        0.22 + j * 0.13,
        z + n.z * r * 0.89,
        0.041,
        0.067,
        0.012,
        iron,
        a
      )
    p.drum(x, 0.27, z, r * 0.95, r * 0.95, 0.017, pale, 8)
  }
}
function winterPalace(p: Workshop) {
  const mint = '#5f9e89'
  p.block(0, 0, 0, 1, 0.37, 0.45, mint)
  for (const y of [0.035, 0.192, 0.345])
    p.block(0, y, 0, 1.025, 0.025, 0.475, pale)
  for (const x of [-0.435, 0, 0.435]) {
    p.block(x, 0, 0.09, 0.16, 0.4, 0.35, mint)
    p.block(x, 0.394, 0.09, 0.173, 0.03, 0.37, pale)
  }
  p.windowRow(0, 0.095, 0.232, 0.95, 10, 0.041, 0.084)
  p.windowRow(0, 0.232, 0.232, 0.95, 10, 0.043, 0.089)
  for (const x of [-0.47, -0.39, -0.07, 0.07, 0.39, 0.47])
    column(p, x, 0.263, 0.095, 0.015, 0.281)
  p.block(0, 0.375, 0, 0.97, 0.033, 0.432, slate)
  for (let i = -5; i <= 5; i++)
    p.drum(i * 0.091, 0.4, -0.198, 0.013, 0.008, 0.047, pale, 6)
}
function canalHouses(p: Workshop, baltic = false) {
  const facades = baltic
    ? ['#ded7ab', '#ceb66a', '#abb489']
    : ['#9b5447', '#d6ae77', '#854844', '#bf8766']
  const step = baltic ? 0.3 : 0.23
  facades.forEach((face, i) => {
    const x = (i - (facades.length - 1) / 2) * step,
      w = step * 0.92,
      h = [0.43, 0.55, 0.49, 0.42][i],
      d = 0.294
    p.block(x, 0, 0, w, h, d, face)
    p.gable(x, h, 0, w + 0.022, 0.138, d + 0.017, baltic ? tile : slate)
    if (i % 2 === 0) {
      for (let j = 0; j < 3; j++)
        p.block(x, h + j * 0.045, 0.15, w * (1 - j * 0.25), 0.049, 0.03, face)
    } else {
      p.profile(
        x,
        h,
        0.151,
        [
          [-w / 2, 0],
          [w / 2, 0],
          [w * 0.28, 0.048],
          [w * 0.2, 0.124],
          [0, 0.166],
          [-w * 0.2, 0.124],
          [-w * 0.28, 0.048],
        ],
        0.031,
        face
      )
    }
    p.windowRow(x, 0.111, 0.156, w, 2, 0.042, 0.09)
    p.windowRow(x, 0.282, 0.156, w, 2, 0.042, 0.085)
    p.block(x - 0.035, 0, 0.159, 0.047, 0.082, 0.014, iron)
  })
}
function tallinn(p: Workshop) {
  p.block(0, 0, 0, 0.78, 0.235, 0.13, stone)
  for (let k = -4; k <= 4; k++)
    p.block(k * 0.081, 0.234, 0, 0.047, 0.045, 0.128, pale)
  for (const x of [-0.37, 0.37]) {
    p.drum(x, 0, 0, 0.143, 0.126, 0.42, stone, 12)
    p.drum(x, 0.42, 0, 0.155, 0.004, 0.292, tile, 12)
    p.windowRow(x, 0.27, 0.12, 0.17, 2, 0.025, 0.061)
  }
  p.cottage(-0.07, -0.126, 0.21, 0.23, 0.17, pale, tile)
}
function vilnius(p: Workshop) {
  p.drum(0, 0, 0, 0.423, 0.36, 0.13, '#979462', 11)
  p.drum(0, 0.13, 0, 0.278, 0.269, 0.52, brick, 8)
  for (const y of [0.18, 0.43, 0.648])
    p.drum(0, y, 0, 0.278, 0.276, 0.022, ochre, 8)
  for (const z of [-0.253, 0.253])
    p.windowRow(0, 0.476, z, 0.262, 2, 0.058, 0.103, iron)
  p.drum(0, 0.669, 0, 0.256, 0.242, 0.029, slate, 8)
  p.wire([0.06, 0.687, 0], [0.06, 1.04, 0], 0.011, iron)
  for (const [i, c] of [gold, '#547351', '#a65346'].entries())
    p.block(0.132, 0.98 - i * 0.028, 0, 0.144, 0.029, 0.012, c)
}
function kyiv(p: Workshop) {
  p.block(0, 0, 0, 0.81, 0.25, 0.61, pale)
  for (const x of [-0.26, 0, 0.26])
    for (const z of [-0.17, 0.17]) {
      p.drum(x, 0.24, z, 0.137, 0.121, 0.135, stone, 10)
      p.onion(x, 0.375, z, 0.126, 0.18, verdigris)
    }
  p.drum(0, 0.28, 0, 0.181, 0.145, 0.22, pale, 12)
  p.onion(0, 0.5, 0, 0.17, 0.272, gold)
  p.windowRow(0, 0.064, 0.31, 0.72, 7, 0.044, 0.108)
}
function belgrade(p: Workshop) {
  // The fortified gate, flanked by crenellated bastions above the riverbank.
  p.drum(0, 0, 0, 0.495, 0.451, 0.12, '#93936a', 7)
  p.arch(0, 0.12, 0.08, 0.46, 0.294, 0.243, stone)
  for (const x of [-0.27, 0.27]) {
    p.drum(x, 0.095, 0.085, 0.155, 0.145, 0.37, ochre, 10)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      p.block(
        x + Math.sin(a) * 0.127,
        0.465,
        0.085 + Math.cos(a) * 0.127,
        0.048,
        0.055,
        0.039,
        stone,
        a
      )
    }
    p.block(x, 0.12, -0.16, 0.124, 0.19, 0.33, brick)
  }
  p.block(0, 0.12, -0.28, 0.6, 0.18, 0.107, ochre)
}
function istanbul(p: Workshop) {
  p.block(0, 0, 0, 0.64, 0.27, 0.52, '#d4a08a')
  for (const z of [-0.23, 0.23]) {
    p.drum(0, 0.15, z, 0.19, 0.162, 0.1, stone)
    p.dome(0, 0.25, z, 0.175, 0.125, slate)
  }
  p.windowRow(0, 0.083, 0.267, 0.51, 7, 0.035, 0.086)
  for (const x of [-0.259, 0.259])
    p.block(x, 0.06, 0.215, 0.061, 0.17, 0.13, ochre)
  p.drum(0, 0.267, 0, 0.245, 0.224, 0.128, stone, 16)
  p.dome(0, 0.395, 0, 0.244, 0.18, slate)
  for (const x of [-0.355, 0.355])
    for (const z of [-0.295, 0.295]) {
      p.drum(x, 0, z, 0.065, 0.044, 0.17, ochre, 9)
      p.drum(x, 0.17, z, 0.036, 0.027, 0.419, pale, 9)
      p.drum(x, 0.493, z, 0.046, 0.042, 0.027, stone, 10)
      p.drum(x, 0.589, z, 0.034, 0.001, 0.16, slate, 9)
    }
}
function helsinki(p: Workshop) {
  p.block(0, 0, 0, 0.82, 0.055, 0.69, stone)
  p.block(0, 0.055, 0, 0.67, 0.042, 0.56, pale)
  p.block(0, 0.097, 0, 0.7, 0.25, 0.3, pale)
  p.block(0, 0.097, 0, 0.4, 0.25, 0.56, pale)
  for (const x of [-0.24, 0.24])
    for (const z of [-0.16, 0.16]) {
      p.drum(x, 0.29, z, 0.064, 0.062, 0.105, pale)
      p.dome(x, 0.395, z, 0.07, 0.075, verdigris)
    }
  p.drum(0, 0.34, 0, 0.135, 0.123, 0.155, pale)
  p.dome(0, 0.495, 0, 0.142, 0.118, verdigris)
  p.drum(0, 0.61, 0, 0.029, 0.018, 0.042, stone)
  p.dome(0, 0.652, 0, 0.022, 0.028, verdigris)
  for (let i = 0; i < 5; i++)
    column(p, (i - 2) * 0.071, 0.306, 0.097, 0.019, 0.19)
  p.gable(0, 0.287, 0.277, 0.409, 0.093, 0.125, pale)
}
export const sculptors: Partial<Record<string, (p: Workshop) => void>> = {
  Paris: eiffel,
  Berlin: berlin,
  London: westminster,
  Rom: colosseum,
  Athen: athens,
  Brüssel: brussels,
  Wien: vienna,
  Prag: prague,
  Budapest: budapest,
  Sofia: sofia,
  Moskau: moscow,
  'Sankt Petersburg': winterPalace,
  Riga: (p) => canalHouses(p, true),
  Tallinn: tallinn,
  Vilnius: vilnius,
  Kyjiw: kyiv,
  Belgrad: belgrade,
  Istanbul: istanbul,
  Amsterdam: (p) => canalHouses(p),
  Helsinki: helsinki,
}
function town(p: Workshop) {
  p.cottage(-0.168, 0, 0.29, 0.27, 0.34, '#c7ab82', tile)
  p.cottage(0.142, -0.065, 0.255, 0.36, 0.31, pale, slate)
}
export function landmark(city: string): THREE.Group {
  const sculpt = sculptors[city]
  return toy(sculpt ? 'Wahrzeichen ' + city : 'Stadthäuser', sculpt ?? town)
}

type BuildingKind = 'office' | 'center' | 'research' | 'culture'
export function building(kind: BuildingKind, color: string): THREE.Group {
  return toy('Gebäude ' + kind + ' ' + color, (p) => {
    p.block(0, 0, 0, 0.91, 0.054, 0.65, ochre)
    p.block(0, 0.054, 0, 0.87, 0.027, 0.61, pale)
    if (kind === 'office') {
      p.block(0, 0.08, 0, 0.71, 0.32, 0.45, '#dbad7b')
      p.gable(0, 0.4, 0, 0.5, 0.23, 0.77, color, Math.PI / 2)
      p.block(-0.25, 0.41, -0.09, 0.072, 0.211, 0.075, brick)
      p.windowRow(0, 0.18, 0.234, 0.65, 3, 0.09, 0.124)
      p.block(0.195, 0.08, 0.231, 0.092, 0.164, 0.021, iron)
      p.block(-0.165, 0.264, 0.296, 0.285, 0.035, 0.145, color)
      p.block(-0.346, 0.09, -0.038, 0.035, 0.29, 0.37, '#936340')
    } else if (kind === 'center') {
      p.block(0, 0.08, 0, 0.81, 0.44, 0.47, stone)
      p.block(0, 0.273, 0, 0.84, 0.026, 0.495, pale)
      p.windowRow(0, 0.354, 0.244, 0.75, 6, 0.065, 0.1)
      p.windowRow(0, 0.117, 0.244, 0.75, 6, 0.067, 0.117)
      p.gable(0, 0.52, 0, 0.52, 0.201, 0.85, color, Math.PI / 2)
      p.block(0, 0.08, 0.2, 0.203, 0.429, 0.17, pale)
      p.gable(0, 0.509, 0.2, 0.236, 0.13, 0.2, color)
      p.arch(0, 0.08, 0.295, 0.171, 0.22, 0.042, ochre)
      for (const x of [-0.371, 0.371])
        p.block(x, 0.486, -0.15, 0.074, 0.246, 0.086, brick)
    } else if (kind === 'research') {
      p.block(0, 0.08, 0, 0.72, 0.32, 0.42, stone)
      p.gable(0, 0.4, 0, 0.45, 0.1, 0.74, slate, Math.PI / 2)
      p.windowRow(0, 0.189, 0.218, 0.64, 5, 0.065, 0.12)
      p.drum(0, 0.375, 0, 0.175, 0.148, 0.151, pale, 12)
      p.dome(0, 0.526, 0, 0.177, 0.167, color)
      p.drum(0, 0.691, 0, 0.021, 0.014, 0.056, gold, 6)
      p.block(0, 0.08, 0.238, 0.21, 0.041, 0.112, ochre)
      p.block(0, 0.121, 0.227, 0.162, 0.033, 0.089, pale)
    } else {
      p.block(0, 0.082, -0.065, 0.75, 0.34, 0.405, '#cb987a')
      p.block(0, 0.412, -0.055, 0.81, 0.041, 0.445, pale)
      p.gable(0, 0.45, -0.04, 0.8, 0.166, 0.485, color)
      for (const x of [-0.302, -0.101, 0.101, 0.302])
        column(p, x, 0.219, 0.08, 0.032, 0.32)
      p.block(0, 0.4, 0.218, 0.78, 0.047, 0.118, pale)
      p.gable(0, 0.447, 0.215, 0.807, 0.144, 0.14, stone)
      p.gable(0, 0.455, 0.289, 0.62, 0.098, 0.013, color)
    }
  })
}
export function transport(kind: 'train' | 'ship'): THREE.Group {
  return toy('Verkehr ' + kind, (p) => {
    if (kind === 'train') {
      p.block(0, 0.113, 0, 0.87, 0.09, 0.283, '#782e27')
      for (const x of [-0.285, -0.058, 0.191, 0.345])
        for (const z of [-0.145, 0.145]) {
          const direction = Math.sign(z)
          p.wire(
            [x, 0.112, z],
            [x, 0.112, z + direction * 0.039],
            0.109,
            iron,
            12
          )
          p.wire(
            [x, 0.112, z + direction * 0.04],
            [x, 0.112, z + direction * 0.054],
            0.047,
            gold,
            10
          )
        }
      p.wire([-0.221, 0.32, 0], [0.395, 0.32, 0], 0.138, '#466e64', 14)
      for (const x of [-0.139, 0.239])
        p.wire([x, 0.32, 0], [x + 0.026, 0.32, 0], 0.143, gold, 14)
      p.block(-0.308, 0.199, 0, 0.234, 0.352, 0.281, '#386156')
      for (const z of [-0.146, 0.146])
        p.block(-0.307, 0.347, z, 0.147, 0.123, 0.016, '#b3c1b0')
      p.block(-0.313, 0.55, 0, 0.291, 0.049, 0.348, slate)
      p.drum(0.263, 0.418, 0, 0.044, 0.05, 0.155, iron)
      p.drum(0.263, 0.571, 0, 0.048, 0.081, 0.05, iron)
      p.dome(0.056, 0.44, 0, 0.059, 0.067, gold)
    } else {
      const hull: [number, number][] = [
        [-0.51, 0.17],
        [-0.43, 0.045],
        [-0.31, 0],
        [0.32, 0],
        [0.48, 0.105],
        [0.52, 0.17],
      ]
      p.profile(0, 0, 0, hull, 0.272, '#344e5a')
      p.block(0, 0.17, 0, 0.93, 0.036, 0.286, ochre)
      p.block(0.032, 0.206, 0, 0.566, 0.105, 0.226, pale)
      p.block(-0.015, 0.311, 0, 0.4, 0.07, 0.181, stone)
      p.block(-0.015, 0.381, 0, 0.43, 0.019, 0.204, pale)
      for (const z of [-0.119, 0.119])
        p.windowRow(0.033, 0.246, z, 0.52, 7, 0.036, 0.029, glass)
      p.drum(-0.083, 0.4, 0, 0.055, 0.048, 0.112, tile, 10)
      p.drum(-0.083, 0.512, 0, 0.049, 0.045, 0.041, iron, 10)
      p.wire([0.263, 0.31, 0], [0.251, 0.614, 0], 0.011, ochre)
      p.wire([0.251, 0.6, 0], [0.445, 0.2, 0], 0.005, iron, 4)
    }
  })
}
