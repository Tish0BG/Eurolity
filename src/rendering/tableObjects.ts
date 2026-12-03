import * as T from 'three'
import { sectors, supply } from '../engine/tableRules'
import { colors, symbols, type GameState } from '../engine/model'
import { building } from './miniatures'
import { score } from '../engine/missions'

export const wood = '#77503a',
  gold = '#c0914d',
  ivory = '#ecddbd',
  forest = '#2c5044'
const materials = new Map<string, T.MeshStandardMaterial>()
const cube = new T.BoxGeometry(1, 1, 1),
  disk = new T.CylinderGeometry(1, 1, 1, 48)
export function material(color: string) {
  let mat = materials.get(color)
  if (!mat) {
    mat = new T.MeshStandardMaterial({
      color,
      roughness: 0.72,
      metalness: color === gold ? 0.38 : 0.04,
    })
    materials.set(color, mat)
  }
  return mat
}
export function solid(
  parent: T.Object3D,
  geom: T.BufferGeometry,
  mat: T.Material,
  x: number,
  y: number,
  z: number
) {
  const mesh = new T.Mesh(geom, mat)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}
export function box(
  g: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: string
) {
  const m = solid(g, cube, material(c), x, y, z)
  m.scale.set(w, h, d)
  return m
}
export function cylinder(
  g: T.Object3D,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  c: string
) {
  const m = solid(g, disk, material(c), x, y, z)
  m.scale.set(r, h, r)
  return m
}
export function texture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void
) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}
export function face(
  g: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  map: T.Texture
) {
  const m = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshStandardMaterial({
      map,
      roughness: 0.87,
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  )
  m.rotation.x = -Math.PI / 2
  m.position.set(x, y, z)
  g.add(m)
  return m
}
export function polygonXY(n: number, r: number) {
  return Array.from({ length: n }, (_, i) => {
    const a = ((i + 0.5) * Math.PI * 2) / n
    return new T.Vector2(Math.sin(a) * r, -Math.cos(a) * r)
  })
}
export function polygonLayer(
  g: T.Group,
  n: number,
  r: number,
  y: number,
  h: number,
  c: string
) {
  const sh = new T.Shape(polygonXY(n, r)),
    geo = new T.ExtrudeGeometry(sh, {
      depth: h,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.055,
      bevelThickness: 0.045,
    })
  geo.rotateX(-Math.PI / 2)
  return solid(g, geo, material(c), 0, y, 0)
}
const dialFill = [
  '#d7b669',
  '#5e8985',
  '#839bb0',
  '#ae7c77',
  '#627a70',
  '#c5a577',
  '#8d6156',
  '#8c7265',
]
/** Bildzeichen statt Buchstaben: Münze, Zahnrad, Feder, Brief, Tausch, Stern, Warnung, Paragraf. */
const dialSymbols = ['◉', '⚙\uFE0E', '✎', '✉', '⇄', '★', '⚠\uFE0E', '§']
/** Start- und Endwinkel (im Uhrzeigersinn ab oben) jedes Feldes, proportional zu seinem Gewicht. */
export function sectorSpans(weights: number[]) {
  const sum = weights.reduce((a, b) => a + b, 0) || 1
  let at = -(weights[0] / sum) * Math.PI
  return weights.map((w) => {
    const span = (w / sum) * Math.PI * 2,
      from = at
    at += span
    return { from, to: at, span }
  })
}
function drawDial(c: CanvasRenderingContext2D, weights: number[]) {
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, 512, 512)
  c.translate(256, 256)
  const spans = sectorSpans(weights),
    sum = weights.reduce((a, b) => a + b, 0) || 1
  spans.forEach(({ from, to, span }, i) => {
    if (!weights[i]) return
    c.beginPath()
    c.moveTo(0, 0)
    c.arc(0, 0, 246, from - Math.PI / 2, to - Math.PI / 2)
    c.closePath()
    c.fillStyle = dialFill[i]
    c.fill()
    c.strokeStyle = '#e7d2a3'
    c.lineWidth = 3
    c.stroke()
    c.save()
    c.rotate((from + to) / 2)
    c.fillStyle = '#fff0c8'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = (span > 0.6 ? 44 : 34) + 'px "Apple Symbols", "Segoe UI Symbol", "Noto Sans Symbols 2", Georgia, sans-serif'
    c.fillText(dialSymbols[i], 0, -178)
    c.font = 'bold 19px Georgia'
    c.fillText(Math.round((weights[i] / sum) * 100) + ' %', 0, -132)
    c.restore()
  })
  // Gravierter Außenring und Kompassrose
  c.strokeStyle = '#e0c58d'
  for (let i = 0; i < 64; i++) {
    c.save()
    c.rotate((i * Math.PI) / 32)
    c.beginPath()
    c.moveTo(0, -242)
    c.lineTo(0, i % 8 ? -233 : -222)
    c.lineWidth = i % 8 ? 1.5 : 3
    c.stroke()
    c.restore()
  }
  c.beginPath()
  c.arc(0, 0, 104, 0, Math.PI * 2)
  c.fillStyle = '#294b47'
  c.fill()
  c.lineWidth = 3
  c.stroke()
  c.beginPath()
  c.arc(0, 0, 92, 0, Math.PI * 2)
  c.lineWidth = 1
  c.stroke()
  c.fillStyle = '#c9ad6c'
  for (let i = 0; i < 8; i++) {
    c.save()
    c.rotate((i * Math.PI) / 4)
    c.beginPath()
    c.moveTo(0, i % 2 ? -52 : -86)
    c.lineTo(-10, 0)
    c.lineTo(10, 0)
    c.closePath()
    c.globalAlpha = i % 2 ? 0.55 : 0.9
    c.fill()
    c.restore()
  }
}
export function compass(g: T.Group) {
  const base = new T.Group()
  g.add(base)
  base.userData.pick = 'compass'
  cylinder(base, 0, 0.2, 0, 1.52, 0.38, wood)
  cylinder(base, 0, 0.41, 0, 1.46, 0.14, gold)
  cylinder(base, 0, 0.5, 0, 1.35, 0.055, '#294d49')
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  let drawn = ''
  const dial = new T.CanvasTexture(canvas)
  dial.colorSpace = T.SRGBColorSpace
  function setWeights(weights: number[]) {
    const key = weights.join(',')
    if (key === drawn) return
    drawn = key
    drawDial(ctx, weights)
    dial.needsUpdate = true
  }
  setWeights([3, 3, 3, 3, 3, 3, 2, 2])
  face(base, 0, 0.538, 0, 2.69, 2.69, dial)
  const rotor = new T.Group()
  rotor.position.y = 0.6
  base.add(rotor)
  const arrow = new T.Shape()
  arrow.moveTo(0, 1.14)
  arrow.lineTo(-0.19, -0.25)
  arrow.lineTo(0, -0.55)
  arrow.lineTo(0.19, -0.25)
  arrow.closePath()
  const ag = new T.ExtrudeGeometry(arrow, { depth: 0.07, bevelEnabled: false })
  ag.rotateX(-Math.PI / 2)
  solid(rotor, ag, material('#f7d48e'), 0, 0, 0)
  cylinder(base, 0, 0.71, 0, 0.18, 0.17, '#946332')
  cylinder(base, 0, 0.81, 0, 0.105, 0.05, '#f8dda3')
  return { base, rotor, setWeights }
}
/**
 * Zeigerwinkel für ein Ergebnis. Der Zeiger landet innerhalb des gewichteten Feldes;
 * der Versatz ist aus der Zugnummer abgeleitet und damit beim Neuladen identisch.
 */
export const sectorAngle = (s: number, weights?: number[], seq = 0) => {
  if (!weights) return (-s * Math.PI) / 4
  const { from, to, span } = sectorSpans(weights)[s]
  const jitter = ((((seq * 0.6180339) % 1) + 1) % 1) - 0.5
  return -((from + to) / 2 + jitter * span * 0.6)
}
export function seat(g: T.Group, s: GameState, i: number, apothem: number) {
  const p = s.players[i],
    a = (i * Math.PI * 2) / s.players.length,
    group = new T.Group()
  group.position.set(Math.sin(a) * apothem, 0.17, Math.cos(a) * apothem)
  group.rotation.y = a
  group.userData.pick = 'seat:' + i
  g.add(group)
  const active = s.phase === 'turn' && s.active === i
  box(group, 0, 0.1, 0, 3.8, 0.22, 1.28, active ? '#cead68' : wood)
  box(group, 0, 0.235, 0, 3.64, 0.07, 1.15, '#2d4a47')
  const map = texture(512, 128, (c) => {
    c.fillStyle = '#294541'
    c.fillRect(0, 0, 512, 128)
    c.fillStyle = colors[p.color]
    c.fillRect(0, 0, 12, 128)
    c.fillStyle = '#fff0c8'
    c.font = 'bold 35px Georgia'
    c.fillText(symbols[p.color] + '  ' + p.name.slice(0, 21), 28, 48)
    c.font = '24px sans-serif'
    c.fillStyle = '#dfd8bd'
    c.fillText(score(s, p) + ' Europapunkte', 29, 86)
    c.fillStyle = '#b59455'
    c.fillRect(29, 102, 350, 2)
  })
  face(group, 0, 0.285, -0.13, 3.5, 0.8, map)
  for (let j = 0; j < 4; j++) {
    const kind = (['office', 'center', 'research', 'culture'] as const)[j]
    if (supply(s, p, kind) <= 0) continue
    const model = building(kind, colors[p.color])
    if (i === 0)
      model.userData.pick =
        'figure:' + ['office', 'center', 'research', 'culture'][j]
    model.scale.setScalar(0.41)
    model.position.set(-1.28 + j * 0.48, 0.3, 0.48)
    group.add(model)
  }
  if (supply(s, p, "route") > 0) {
    const rails = new T.Group()
    rails.position.set(0.56, 0.35, 0.48)
    group.add(rails)
    if (i === 0) rails.userData.pick = 'figure:route'
    for (const z of [-0.08, 0.08])
      box(rails, 0, 0.03, z, 0.37, 0.045, 0.045, colors[p.color])
    for (const x of [-0.12, 0, 0.12])
      box(rails, x, 0, 0, 0.05, 0.035, 0.23, wood)
  }
  box(group, 1.36, 0.32, 0.39, 0.39, 0.09, 0.43, '#c7ab77')
  for (const [j, key] of (
    ['kapital', 'industrie', 'wissen', 'diplomatie'] as const
  ).entries()) {
    const count = p.stock[key],
      c = ['#d0aa54', '#809397', '#6d3944', '#e7d8b8'][j],
      x = -1.24 + j * 0.78
    box(group, x, 0.15, 0.93, 0.53, 0.1, 0.39, '#735d42')
    for (let k = 0; k < count; k++) {
      const y = 0.23 + Math.floor(k / 2) * 0.048,
        z = 0.91 + (k % 2) * 0.11
      if (j === 0) cylinder(group, x + 0.12 * (k % 2), y, z, 0.115, 0.049, c)
      else box(group, x + (k % 2) * 0.09, y, z, 0.22, 0.05, 0.13, c)
    }
  }

  for (let j = 0; j < 2; j++)
    cylinder(
      group,
      0.78 + j * 0.26,
      0.33,
      0.4,
      0.115,
      0.12,
      active && s.ap > j ? '#e4be6e' : '#8c8672'
    )
  return group
}
export function projectObject(
  id: number,
  count: number,
  needed: number,
  active: boolean
) {
  const g = new T.Group(),
    ratio = count / needed,
    complete = count === needed
  box(g, 0, 0.04, 0, 1.24, 0.08, 0.75, active ? '#e7c479' : '#b89c6d')
  if (!count) {
    box(g, 0, 0.095, 0, 0.88, 0.03, 0.5, '#4e7983')
    for (let i = 0; i < 3; i++)
      box(g, -0.28 + i * 0.27, 0.114, 0, 0.02, 0.01, 0.4, '#e3dcb7')
    return g
  }
  box(g, 0, 0.12, 0, 1.04, 0.12, 0.58, '#b5a58b')
  if (id === 5) {
    for (let i = 0; i < (complete ? 3 : ratio > 0.4 ? 2 : 1); i++) {
      const x = -0.35 + i * 0.33
      box(g, x, 0.45, 0, 0.055, 0.7, 0.055, ivory)
      const fan = new T.Group()
      fan.position.set(x, 0.79, 0.02)
      g.add(fan)
      for (let n = 0; n < 3; n++) {
        const blade = new T.Group()
        blade.rotation.z = (n * 2 * Math.PI) / 3
        fan.add(blade)
        box(blade, 0, 0.145, 0, 0.038, 0.29, 0.035, ivory)
      }
    }
  } else if (id === 3 || id === 4) {
    for (let i = 0; i < 3; i++)
      box(g, -0.42 + i * 0.42, 0.23, 0, 0.12, 0.27, 0.39, '#9b856d')
    box(
      g,
      -0.5 + 0.5 * ratio,
      0.39,
      0,
      Math.max(0.3, ratio),
      0.12,
      0.39,
      id === 3 ? '#718a86' : '#b0744e'
    )
    if (complete) box(g, 0, 0.5, -0.16, 1.05, 0.1, 0.045, gold)
  } else {
    const walls = id === 0 ? '#ab7653' : id === 1 ? '#8f9994' : '#dfc99e'
    for (let i = 0; i < (complete ? 3 : ratio > 0.4 ? 2 : 1); i++) {
      const x = -0.35 + i * 0.34
      box(g, x, 0.3, 0, 0.32, 0.3, 0.38, walls)
      box(g, x, 0.48, 0, 0.36, 0.065, 0.42, '#556a6b')
      box(g, x, 0.32, 0.198, 0.14, 0.12, 0.022, '#425555')
    }
    if (id === 0) cylinder(g, 0.4, 0.52, -0.17, 0.085, 0.8, '#a16946')
  }
  if (!complete && ratio >= 0.3) {
    box(g, -0.47, 0.56, 0.27, 0.055, 0.86, 0.055, gold)
    box(g, -0.24, 0.98, 0.27, 0.57, 0.047, 0.05, gold)
  }
  return g
}
export const compassDescription = (id: number | null) =>
  id == null ? 'Europakompass drehen' : sectors[id].name
