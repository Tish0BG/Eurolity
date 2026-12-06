/**
 * Spieltisch um das Brett aus Sicht der eigenen Delegation (Süden):
 * - Aufsteller der anderen Delegationen im Norden: Porträt, Name, Farbe, Europapunkte, Anzahl Handkarten;
 *   davor ein Stapel verdeckter Karten. Wer am Zug ist, leuchtet.
 * - Vor dir: deine Ressourcen als Kartenfächer (Kapital, Industrie, Wissen, Diplomatie mit Anzahl)
 *   und dein Vorrat an Figuren (Siedlung, Stadt, Straße). Ein Klick auf eine Figur öffnet den Baumodus.
 * - Rechts am Tischrand: der Europakompass (src/rendering/compassModel.ts).
 * Die Figuren sind stilisierte Spielsteine aus einfachen Formen, keine detaillierten Modelle.
 */
import * as T from 'three'
import { colorHex, type GameState } from '../core/model'
import { resName, type Res } from '../core/balance'
import { buildCompassModel, type CompassModel } from './compassModel'
import { blobShadow, woodTexture } from './textures'
import type { Quality } from './terrain'

export type SupplyKind = 'settle' | 'upgrade' | 'road'
const RES_COLOR: Record<Res, [string, string]> = {
  K: ['#d8b56a', '#9c7a32'],
  I: ['#a9aeb0', '#5f676b'],
  W: ['#8db5cf', '#3f6f8f'],
  D: ['#7fa277', '#3f6339'],
}
const RES_SYMBOL: Record<Res, string> = { K: '€', I: '⚙︎', W: '✎', D: '✦' }

export interface TableApi {
  group: T.Group
  pickables: T.Object3D[]
  compass: CompassModel
  /** Weltposition der Kompassmitte */
  compassAt: T.Vector3
  update(s: GameState, me: number): void
  tick(t: number, reduce: boolean): void
  dispose(): void
}

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, tex?: T.CanvasTexture) {
  const cv = (tex?.image as HTMLCanvasElement) ?? document.createElement('canvas')
  cv.width = w
  cv.height = h
  const c = cv.getContext('2d')!
  c.clearRect(0, 0, w, h)
  draw(c)
  if (tex) {
    tex.needsUpdate = true
    return tex
  }
  const t = new T.CanvasTexture(cv)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath()
  c.moveTo(x + r, y)
  c.arcTo(x + w, y, x + w, y + h, r)
  c.arcTo(x + w, y + h, x, y + h, r)
  c.arcTo(x, y + h, x, y, r)
  c.arcTo(x, y, x + w, y, r)
  c.closePath()
}
const FONT = 'Inter, system-ui, sans-serif'

export function buildTable(
  R: number,
  quality: Quality,
  opts: { portrait?: (avatar: number) => Promise<string>; onTick?: () => void }
): TableApi {
  const group = new T.Group()
  group.name = 'table'
  const tableY = -1.14
  const pickables: T.Object3D[] = []

  // ------------------------------------------------------------ Tischplatte mit Filzbahn
  const tableTex = woodTexture('#8a5d3b', 9)
  tableTex.repeat.set(0.035, 0.035)
  const top = new T.Mesh(new T.CircleGeometry(R * 2.1, 72), new T.MeshStandardMaterial({ map: tableTex, roughness: 0.62 }))
  top.rotation.x = -Math.PI / 2
  top.position.y = tableY
  top.receiveShadow = quality !== 'low'
  group.add(top)
  const edge = new T.Mesh(new T.CylinderGeometry(R * 2.1, R * 2.08, 1.6, 72, 1, true), new T.MeshStandardMaterial({ map: tableTex, roughness: 0.6, side: T.DoubleSide }))
  edge.position.y = tableY - 0.8
  group.add(edge)
  // Filzbahn rund um das Brett, auf der Karten und Aufsteller stehen
  const felt = new T.Mesh(new T.RingGeometry(R * 1.08, R * 1.62, 72), new T.MeshStandardMaterial({ color: '#2f5547', roughness: 0.95 }))
  felt.rotation.x = -Math.PI / 2
  felt.position.y = tableY + 0.01
  felt.receiveShadow = quality !== 'low'
  group.add(felt)
  const feltEdge = new T.Mesh(new T.RingGeometry(R * 1.615, R * 1.63, 72), new T.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.6, roughness: 0.35 }))
  feltEdge.rotation.x = -Math.PI / 2
  feltEdge.position.y = tableY + 0.015
  group.add(feltEdge)

  const shadowMat = new T.MeshBasicMaterial({ map: blobShadow(), transparent: true, depthWrite: false, opacity: 0.45 })

  // ------------------------------------------------------------ Aufsteller der anderen Delegationen
  interface Seat {
    root: T.Group
    tex: T.CanvasTexture
    glow: T.Mesh
    cards: T.InstancedMesh
    sig: string
    img: HTMLImageElement | null
    avatar: number
  }
  const seats = new Map<number, Seat>()
  const cardBackTex = canvasTex(128, 180, (c) => {
    c.fillStyle = '#1f3f9c'
    roundRect(c, 2, 2, 124, 176, 12)
    c.fill()
    c.strokeStyle = '#c9a24a'
    c.lineWidth = 5
    roundRect(c, 10, 10, 108, 160, 8)
    c.stroke()
    c.fillStyle = '#ffcc00'
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      c.beginPath()
      c.arc(64 + Math.cos(a) * 30, 90 + Math.sin(a) * 30, 4, 0, Math.PI * 2)
      c.fill()
    }
  })
  const cardGeo = new T.BoxGeometry(2.2, 0.06, 3.1)
  const cardBackMat = new T.MeshStandardMaterial({ map: cardBackTex, roughness: 0.6 })
  const standMat = new T.MeshStandardMaterial({ map: woodTexture('#5a3b25', 4), roughness: 0.5 })

  function drawSeat(c: CanvasRenderingContext2D, s: GameState, p: number, img: HTMLImageElement | null) {
    const pl = s.players[p]
    const col = colorHex[pl.color]
    const active = s.active === p && s.phase !== 'setup' && s.phase !== 'end'
    // Karte
    const g = c.createLinearGradient(0, 0, 0, 640)
    g.addColorStop(0, '#fbf8f0')
    g.addColorStop(1, '#e9e0cc')
    c.fillStyle = g
    roundRect(c, 6, 6, 500, 628, 28)
    c.fill()
    c.lineWidth = 12
    c.strokeStyle = col
    roundRect(c, 12, 12, 488, 616, 24)
    c.stroke()
    // Porträt im Kreis
    c.save()
    c.beginPath()
    c.arc(256, 210, 150, 0, Math.PI * 2)
    c.fillStyle = col
    c.fill()
    c.clip()
    if (img) c.drawImage(img, 106, 60, 300, 300)
    c.restore()
    c.lineWidth = 10
    c.strokeStyle = '#c9a24a'
    c.beginPath()
    c.arc(256, 210, 150, 0, Math.PI * 2)
    c.stroke()
    // Name
    c.fillStyle = '#182c42'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `800 54px ${FONT}`
    c.fillText(pl.name, 256, 418, 460)
    // Werte: Europapunkte und Handkarten
    const total = pl.stock.K + pl.stock.I + pl.stock.W + pl.stock.D
    c.font = `700 44px ${FONT}`
    c.fillStyle = '#182c42'
    roundRect(c, 40, 470, 200, 86, 18)
    c.fill()
    roundRect(c, 272, 470, 200, 86, 18)
    c.fill()
    c.fillStyle = '#f1e2b8'
    c.fillText(`★ ${pl.points}`, 140, 514)
    c.fillText(`▮ ${total}`, 372, 514)
    c.font = `600 22px ${FONT}`
    c.fillStyle = '#5f6a70'
    c.fillText('Europapunkte', 140, 580)
    c.fillText('Handkarten', 372, 580)
    if (active) {
      c.fillStyle = col
      roundRect(c, 136, 16, 240, 52, 16)
      c.fill()
      c.fillStyle = '#ffffff'
      c.font = `800 30px ${FONT}`
      c.fillText('AM ZUG', 256, 43)
    }
  }

  function seatFor(p: number, avatar: number) {
    let seat = seats.get(p)
    if (seat) return seat
    const root = new T.Group()
    root.scale.setScalar(1.35)
    const tex = canvasTex(512, 640, () => {})
    const board = new T.Mesh(new T.PlaneGeometry(8, 10), new T.MeshStandardMaterial({ map: tex, roughness: 0.7, transparent: true }))
    board.position.y = 5.6
    board.rotation.x = -0.12
    board.castShadow = quality !== 'low'
    root.add(board)
    const back = new T.Mesh(new T.BoxGeometry(8.1, 10.1, 0.18), standMat)
    back.position.set(0, 5.6, -0.12)
    back.rotation.x = -0.12
    root.add(back)
    const foot = new T.Mesh(new T.BoxGeometry(5, 0.5, 2.2), standMat)
    foot.position.set(0, 0.25, -0.6)
    root.add(foot)
    const glow = new T.Mesh(new T.RingGeometry(5.4, 6.2, 48), new T.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0, depthWrite: false }))
    glow.rotation.x = -Math.PI / 2
    glow.position.y = 0.03
    root.add(glow)
    const sh = new T.Mesh(new T.PlaneGeometry(12, 9), shadowMat)
    sh.rotation.x = -Math.PI / 2
    sh.position.y = 0.02
    root.add(sh)
    const cards = new T.InstancedMesh(cardGeo, cardBackMat, 14)
    cards.count = 0
    root.add(cards)
    group.add(root)
    seat = { root, tex, glow, cards, sig: '', img: null, avatar: -1 }
    seats.set(p, seat)
    if (opts.portrait) {
      const st = seat
      st.avatar = avatar
      opts
        .portrait(avatar)
        .then((src) => {
          const img = new Image()
          img.onload = () => {
            st.img = img
            st.sig = ''
          }
          img.src = src
        })
        .catch(() => undefined)
    }
    return seat
  }

  // ------------------------------------------------------------ Eigene Karten und Figuren
  const handZ = R * 1.0
  const hand = new T.Group()
  hand.position.set(-R * 0.24, tableY, handZ)
  group.add(hand)
  const cardMeshes = new Map<Res, { mesh: T.Mesh; tex: T.CanvasTexture; n: number; pop: number }>()
  ;(['K', 'I', 'W', 'D'] as Res[]).forEach((r, i) => {
    const tex = canvasTex(256, 360, () => {})
    const mesh = new T.Mesh(new T.PlaneGeometry(4.2, 5.9), new T.MeshStandardMaterial({ map: tex, roughness: 0.55, transparent: true }))
    const a = (i - 1.5) * 0.16
    mesh.position.set((i - 1.5) * 3.6, 3.2 + Math.cos(a) * 0.2, -Math.abs(i - 1.5) * 0.35)
    mesh.rotation.set(-0.95, -a * 0.6, -a)
    mesh.castShadow = quality !== 'low'
    hand.add(mesh)
    cardMeshes.set(r, { mesh, tex, n: -1, pop: 0 })
  })
  function drawCard(c: CanvasRenderingContext2D, r: Res, n: number) {
    const [a, b] = RES_COLOR[r]
    const g = c.createLinearGradient(0, 0, 0, 360)
    g.addColorStop(0, a)
    g.addColorStop(1, b)
    c.fillStyle = '#fbf8f0'
    roundRect(c, 2, 2, 252, 356, 22)
    c.fill()
    c.fillStyle = g
    roundRect(c, 14, 14, 228, 332, 16)
    c.fill()
    c.fillStyle = 'rgba(255,255,255,0.92)'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = "110px 'Apple Symbols','Segoe UI Symbol',sans-serif"
    c.fillText(RES_SYMBOL[r], 128, 130)
    c.font = `800 92px ${FONT}`
    c.fillStyle = '#ffffff'
    c.fillText(String(n), 128, 252)
    c.font = `700 24px ${FONT}`
    c.fillStyle = 'rgba(255,255,255,0.9)'
    c.fillText(resName[r].toUpperCase(), 128, 318)
  }

  // Vorrat an Figuren in der eigenen Farbe
  const supply = new T.Group()
  supply.position.set(R * 0.2, tableY, handZ + 0.4)
  group.add(supply)
  const pieceMat = new T.MeshStandardMaterial({ color: '#888', roughness: 0.45 })
  const roofMat = new T.MeshStandardMaterial({ color: '#7a2f24', roughness: 0.6 })
  const tray = new T.Mesh(new T.BoxGeometry(17, 0.4, 6), standMat)
  tray.position.y = 0.2
  supply.add(tray)
  function house(w: number, h: number, d: number) {
    const g = new T.Group()
    const body = new T.Mesh(new T.BoxGeometry(w, h, d), pieceMat)
    body.position.y = h / 2
    body.castShadow = true
    const roofShape = new T.Shape()
    roofShape.moveTo(-w / 2 - 0.1, 0)
    roofShape.lineTo(w / 2 + 0.1, 0)
    roofShape.lineTo(0, h * 0.6)
    roofShape.closePath()
    const rg = new T.ExtrudeGeometry(roofShape, { depth: d + 0.2, bevelEnabled: false })
    rg.translate(0, 0, -(d + 0.2) / 2)
    const roof = new T.Mesh(rg, roofMat)
    roof.position.y = h
    roof.castShadow = true
    g.add(body, roof)
    return g
  }
  const pieces: { kind: SupplyKind; obj: T.Object3D; base: number }[] = []
  {
    const settle = new T.Group()
    for (let i = 0; i < 3; i++) {
      const h = house(1.3, 1.2, 1.1)
      h.position.set(-6.2 + i * 0.25, 0.4 + i * 0.0, -1.2 + i * 1.2)
      settle.add(h)
    }
    const city = new T.Group()
    const c1 = house(2.0, 1.9, 1.6)
    const tower = new T.Mesh(new T.BoxGeometry(0.8, 3.2, 0.8), pieceMat)
    tower.position.set(0.9, 1.6, -0.3)
    tower.castShadow = true
    const spire = new T.Mesh(new T.ConeGeometry(0.62, 1.2, 4), roofMat)
    spire.position.set(0.9, 3.8, -0.3)
    spire.rotation.y = Math.PI / 4
    city.add(c1, tower, spire)
    city.position.set(-0.5, 0.4, 0)
    const road = new T.Group()
    for (let i = 0; i < 4; i++) {
      const bar = new T.Mesh(new T.BoxGeometry(3.4, 0.35, 0.55), pieceMat)
      bar.position.set(5.2, 0.6 + i * 0.36, -1.3 + i * 0.85)
      bar.rotation.y = 0.15 * (i - 1.5)
      bar.castShadow = true
      road.add(bar)
    }
    const add = (kind: SupplyKind, obj: T.Group, at: [number, number, number], size: [number, number, number]) => {
      supply.add(obj)
      const hit = new T.Mesh(new T.BoxGeometry(...size), new T.MeshBasicMaterial({ visible: false }))
      hit.position.set(...at)
      hit.userData.pick = { kind: 'supply', id: kind }
      supply.add(hit)
      pickables.push(hit)
      pieces.push({ kind, obj, base: obj.position.y })
    }
    add('settle', settle, [-5.8, 1.6, 0], [4.6, 3.6, 5.5])
    add('upgrade', city, [-0.2, 2.6, 0], [4.4, 5.6, 5.5])
    add('road', road, [5.2, 1.6, 0], [4.6, 3.6, 5.5])
  }
  // kleine Schilder unter den Figuren
  const labelTex = canvasTex(1024, 96, (c) => {
    c.fillStyle = 'rgba(24,44,66,0.88)'
    roundRect(c, 0, 0, 1024, 96, 20)
    c.fill()
    c.fillStyle = '#f1e2b8'
    c.font = `700 40px ${FONT}`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText('Siedlung', 180, 50)
    c.fillText('Stadt', 520, 50)
    c.fillText('Straße', 850, 50)
  })
  const label = new T.Mesh(new T.PlaneGeometry(16, 1.5), new T.MeshBasicMaterial({ map: labelTex, transparent: true }))
  label.rotation.x = -Math.PI / 2 + 0.5
  label.position.set(0, 0.45, 3.4)
  supply.add(label)

  // ------------------------------------------------------------ Kompass am rechten Tischrand
  const compass = buildCompassModel()
  compass.onTick = opts.onTick
  const compassAt = new T.Vector3(R * 0.66, tableY + 1.1, R * 1.0)
  compass.group.position.copy(compassAt)
  compass.group.scale.setScalar(4.2)
  compass.group.rotation.y = -0.35
  group.add(compass.group)

  // ------------------------------------------------------------ Aktualisieren
  let myColor = ''
  function update(s: GameState, me: number) {
    const others = s.players.map((_, i) => i).filter((i) => i !== me)
    const n = others.length
    others.forEach((p, k) => {
      const pl = s.players[p]
      const seat = seatFor(p, pl.avatar)
      // Bogen im Norden: von Westen über Norden nach Osten, Blick zur Tischmitte
      const a = n === 1 ? 0 : (-0.62 + (1.24 * k) / (n - 1)) * Math.PI * 0.5
      const rr = R * 1.16
      seat.root.position.set(Math.sin(a) * rr, tableY, -Math.cos(a) * rr * 0.98)
      seat.root.rotation.y = -a
      const total = pl.stock.K + pl.stock.I + pl.stock.W + pl.stock.D
      const sig = JSON.stringify([pl.name, pl.points, total, s.active === p, s.phase, pl.color, !!seat.img])
      if (sig !== seat.sig) {
        seat.sig = sig
        canvasTex(512, 640, (c) => drawSeat(c, s, p, seat.img), seat.tex)
        const shown = Math.min(14, total)
        const m = new T.Matrix4()
        for (let i = 0; i < shown; i++) {
          m.makeRotationY((i - shown / 2) * 0.09)
          m.setPosition(-1.8 + i * 0.28, 0.08 + i * 0.065, 3.4 + (i % 2) * 0.08)
          seat.cards.setMatrixAt(i, m)
        }
        seat.cards.count = shown
        seat.cards.instanceMatrix.needsUpdate = true
      }
      ;(seat.glow.material as T.MeshBasicMaterial).opacity = s.active === p && s.phase !== 'setup' && s.phase !== 'end' ? 0.85 : 0
    })
    for (const [p, seat] of seats) seat.root.visible = p !== me && p < s.players.length
    // eigene Karten
    const my = s.players[me]
    if (!my) return
    for (const [r, cm] of cardMeshes) {
      if (cm.n !== my.stock[r]) {
        if (cm.n >= 0) cm.pop = 1
        cm.n = my.stock[r]
        canvasTex(256, 360, (c) => drawCard(c, r, cm.n), cm.tex)
      }
    }
    if (myColor !== my.color) {
      myColor = my.color
      pieceMat.color.set(colorHex[my.color])
    }
  }

  function tick(t: number, reduce: boolean) {
    compass.tick(t)
    for (const cm of cardMeshes.values()) {
      if (cm.pop > 0) {
        cm.pop = reduce ? 0 : Math.max(0, cm.pop - 0.04)
        cm.mesh.scale.setScalar(1 + Math.sin(cm.pop * Math.PI) * 0.12)
      }
    }
    if (!reduce) for (const [i, pc] of pieces.entries()) pc.obj.position.y = pc.base + Math.max(0, Math.sin(t / 700 + i * 1.3)) * 0.12
    for (const seat of seats.values()) {
      const m = seat.glow.material as T.MeshBasicMaterial
      if (m.opacity > 0 && !reduce) m.opacity = 0.55 + Math.sin(t / 300) * 0.3
    }
  }

  return {
    group,
    pickables,
    compass,
    compassAt,
    update,
    tick,
    dispose() {
      compass.dispose()
      for (const s of seats.values()) s.tex.dispose()
      for (const c of cardMeshes.values()) c.tex.dispose()
      cardBackTex.dispose()
      labelTex.dispose()
    },
  }
}
