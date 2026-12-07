/**
 * Spielbrett, Tisch und Licht.
 * - Massiver Holzrahmen um das Kartensechseck mit Messingeinlage und eingelassenem Kompassstern
 * - Dunkle Tischplatte, weicher Kontaktschatten
 * - Licht: Himmel/Boden-Halbkugel, Sonne (Schatten ab Stufe „mittel“), Umgebungsreflexe für Metall
 * - Lichtstimmungen Tag, Abendsonne und Abend (rein optisch)
 */
import * as T from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { brassTexture, woodTexture } from './textures'
import type { Quality } from './terrain'

export type Mood = 'day' | 'golden' | 'evening'

function hexShape(r: number, rot = 0) {
  const s = new T.Shape()
  for (let k = 0; k < 6; k++) {
    const a = rot + (k * Math.PI) / 3
    const x = Math.cos(a) * r,
      y = Math.sin(a) * r
    if (k) s.lineTo(x, y)
    else s.moveTo(x, y)
  }
  s.closePath()
  return s
}
function hexRing(outer: number, inner: number, depth: number, bevel = 0.08) {
  const s = hexShape(outer)
  s.holes.push(hexShape(inner) as unknown as T.Path)
  const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 1 })
  g.rotateX(-Math.PI / 2)
  return g
}

export function buildBoard(radius: number, quality: Quality) {
  const g = new T.Group()
  g.name = 'board'
  const wood = woodTexture('#6a4a30', 5)
  wood.repeat.set(0.12, 0.12)
  const frameMat = new T.MeshStandardMaterial({ map: wood, roughness: 0.55, metalness: 0.02 })
  // Rahmen
  const frame = new T.Mesh(hexRing(radius + 2.1, radius - 0.02, 1.25), frameMat)
  frame.position.y = -1.05
  frame.receiveShadow = true
  frame.castShadow = quality !== 'low'
  g.add(frame)
  // Messingeinlage
  const brass = brassTexture()
  brass.repeat.set(8, 1)
  const brassMat = new T.MeshStandardMaterial({ map: brass, color: '#d8b46a', roughness: 0.32, metalness: 0.85 })
  const inlay = new T.Mesh(hexRing(radius + 0.95, radius + 0.72, 0.03, 0.01), brassMat)
  inlay.position.y = 0.205
  g.add(inlay)
  const inner = new T.Mesh(hexRing(radius + 0.24, radius + 0.04, 0.05, 0.015), brassMat)
  inner.position.y = 0.19
  g.add(inner)
  // Kompassstern in den Ecken (Messing)
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3
    const star = new T.Shape()
    for (let i = 0; i < 16; i++) {
      const r = i % 2 ? 0.16 : i % 4 ? 0.42 : 0.62
      const b = (i * Math.PI) / 8
      if (i) star.lineTo(Math.cos(b) * r, Math.sin(b) * r)
      else star.moveTo(Math.cos(b) * r, Math.sin(b) * r)
    }
    const sg = new T.ExtrudeGeometry(star, { depth: 0.03, bevelEnabled: false })
    sg.rotateX(-Math.PI / 2)
    const m = new T.Mesh(sg, brassMat)
    m.position.set(Math.cos(a) * (radius + 1.42), 0.205, Math.sin(a) * (radius + 1.42))
    g.add(m)
  }
  // Boden des Bretts (unter dem Meer)
  // Gleiche Ausrichtung wie der Rahmen (Ecken auf der x-Achse) und knapp innerhalb – sonst ragen Ecken über den Rahmen hinaus
  const floorGeo = new T.ExtrudeGeometry(hexShape(radius + 0.02), { depth: 0.2, bevelEnabled: false })
  floorGeo.rotateX(-Math.PI / 2)
  const floor = new T.Mesh(floorGeo, new T.MeshStandardMaterial({ color: '#25343b', roughness: 1 }))
  floor.position.y = -1.05
  g.add(floor)
  // Der Tisch selbst kommt aus table.ts
  return g
}

export function buildLights(scene: T.Scene, renderer: T.WebGLRenderer, quality: Quality) {
  const hemi = new T.HemisphereLight('#eef2f6', '#5a5640', 0.8)
  scene.add(hemi)
  const sun = new T.DirectionalLight('#fff2d8', 2.4)
  sun.position.set(-26, 44, 18)
  sun.castShadow = quality !== 'low'
  const size = quality === 'high' ? 4096 : 2048
  sun.shadow.mapSize.set(size, size)
  const sc = sun.shadow.camera as T.OrthographicCamera
  sc.left = sc.bottom = -48
  sc.right = sc.top = 48
  sc.near = 1
  sc.far = 140
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.02
  sun.shadow.radius = 3
  scene.add(sun, sun.target)
  // Umgebungsreflexe (für Messing, Wasser, Metall)
  const pmrem = new T.PMREMGenerator(renderer)
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environment = env
  scene.environmentIntensity = 0.35
  pmrem.dispose()

  // Dunkler Raum hinter dem Tisch (Kartenzimmer am Abend), passend zur Oberfläche: Verlauf von der Mitte nach außen
  const rooms = new Map<Mood, T.Texture>()
  function room(m: Mood, inner: string, outer: string) {
    let t = rooms.get(m)
    if (!t) {
      const cv = document.createElement('canvas')
      cv.width = 512
      cv.height = 512
      const c = cv.getContext('2d')!
      const g = c.createRadialGradient(256, 300, 30, 256, 300, 420)
      g.addColorStop(0, inner)
      g.addColorStop(1, outer)
      c.fillStyle = g
      c.fillRect(0, 0, 512, 512)
      t = new T.CanvasTexture(cv)
      t.colorSpace = T.SRGBColorSpace
      rooms.set(m, t)
    }
    scene.background = t
    if (scene.fog) (scene.fog as T.Fog).color.set(outer)
  }
  function setMood(m: Mood) {
    if (m === 'day') {
      // warmes Nachmittagslicht, etwas flacher für plastischere Gebirge
      sun.color.set('#ffecc8')
      sun.intensity = 2.45
      sun.position.set(-30, 40, 20)
      hemi.color.set('#eef2f6')
      hemi.intensity = 0.8
      room('day', '#2c4058', '#0e1822')
    } else if (m === 'golden') {
      sun.color.set('#ffc98a')
      sun.intensity = 2.6
      sun.position.set(-40, 22, 10)
      hemi.color.set('#f6dcc0')
      hemi.intensity = 0.85
      room('golden', '#4a3524', '#16100b')
    } else {
      sun.color.set('#b9c7ff')
      sun.intensity = 1.0
      sun.position.set(-20, 36, -20)
      hemi.color.set('#8a96b8')
      hemi.intensity = 0.65
      room('evening', '#1c2535', '#080b11')
    }
  }
  setMood('day')
  return { sun, hemi, setMood }
}
