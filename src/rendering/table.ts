/**
 * Spieltisch um das Brett aus Sicht der eigenen Delegation (Süden), im Stil eines Kartenzimmers:
 * Eichentisch aus Dielen, darauf eine Leinenunterlage mit Messingkante um das Brett.
 * - Aufsteller der anderen Delegationen an den drei oberen Brettkanten (seats.ts): Porträt, Name, Farbe,
 *   Europapunkte, Anzahl Handkarten; dahinter ein Stapel verdeckter Karten. Wer am Zug ist, leuchtet.
 * - Vor dir, von links nach rechts: Statuskarte (Punkte, Bauten, Platz, Spezialisierung), deine Ressourcen
 *   als Karten, dein Vorrat an Figuren (Klick öffnet den Baumodus) und der Europakompass mit Schild darüber.
 * Die Figuren sind stilisierte Spielsteine aus einfachen Formen, keine detaillierten Modelle.
 */
import * as T from 'three'
import { colorHex, type GameState } from '../core/model'
import { resName, sectorName, type Res, type SectorId } from '../core/balance'
import { capitalById } from '../core/map'
import { profileOf } from '../data/cityProfiles'
import { COMPASS_FILL, COMPASS_SYMBOL } from '../game/Compass'
import { buildCompassModel, type CompassModel } from './compassModel'
import { seatLayout } from './seats'
import { blobShadow, brassTexture, linenTexture, plankTexture, woodTexture } from './textures'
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
  /** Weltposition einer Figur im Vorrat (Start für den Flug aufs Brett) */
  supplyAt(kind: SupplyKind): T.Vector3
  /** Weltposition des Aufstellers einer anderen Delegation */
  seatAt(p: number): T.Vector3 | null
  /** Kleines Modell einer Figur in Spielerfarbe (für den Flug) */
  pieceModel(kind: SupplyKind, color: string): T.Object3D
  /** Schild über dem Kompass: wer dreht, danach das Ergebnis */
  compassSign(info: { player: number; sector?: SectorId } | null): void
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

  // ------------------------------------------------------------ Eichentisch und Leinenunterlage
  const tableTex = plankTexture('#7d5434', 21)
  tableTex.repeat.set(0.028, 0.05)
  tableTex.rotation = Math.PI / 2
  const top = new T.Mesh(new T.CircleGeometry(R * 2.3, 96), new T.MeshStandardMaterial({ map: tableTex, roughness: 0.58, metalness: 0.02 }))
  top.rotation.x = -Math.PI / 2
  top.position.y = tableY
  top.receiveShadow = quality !== 'low'
  group.add(top)
  const edgeTex = woodTexture('#5e3d24', 13)
  edgeTex.repeat.set(6, 0.4)
  const edge = new T.Mesh(new T.CylinderGeometry(R * 2.3, R * 2.27, 2.2, 96, 1, true), new T.MeshStandardMaterial({ map: edgeTex, roughness: 0.55, side: T.DoubleSide }))
  edge.position.y = tableY - 1.1
  group.add(edge)
  // Leinenunterlage als Sechseck um das Brett (gleiche Ausrichtung wie der Rahmen), mit Messingkante
  const matR = R * 1.62
  const hexS = (r: number) => {
    const sh = new T.Shape()
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3
      if (k) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r)
      else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    sh.closePath()
    return sh
  }
  const linen = linenTexture('#d3c39f')
  linen.repeat.set(0.09, 0.09)
  const matGeo = new T.ShapeGeometry(hexS(matR))
  matGeo.rotateX(-Math.PI / 2)
  const mat = new T.Mesh(matGeo, new T.MeshStandardMaterial({ map: linen, color: '#c9b791', roughness: 0.95 }))
  mat.position.y = tableY + 0.02
  mat.receiveShadow = quality !== 'low'
  group.add(mat)
  // dünne Linien wie auf einer alten Seekarte: Breitengrade als Ringe um das Brett
  const lineMat = new T.MeshBasicMaterial({ color: '#b59a6a', transparent: true, opacity: 0.45, depthWrite: false })
  for (const f of [1.17, 1.38]) {
    const rg = new T.ShapeGeometry((() => {
      const o = hexS(matR * (f / 1.62) + 0.12)
      o.holes.push(hexS(matR * (f / 1.62)) as unknown as T.Path)
      return o
    })())
    rg.rotateX(-Math.PI / 2)
    const ln = new T.Mesh(rg, lineMat)
    ln.position.y = tableY + 0.03
    group.add(ln)
  }
  const brassMat = new T.MeshStandardMaterial({ map: brassTexture(), color: '#d8b46a', roughness: 0.3, metalness: 0.85 })
  {
    const o = hexS(matR + 0.5)
    o.holes.push(hexS(matR) as unknown as T.Path)
    const bg = new T.ExtrudeGeometry(o, { depth: 0.08, bevelEnabled: false })
    bg.rotateX(-Math.PI / 2)
    const band = new T.Mesh(bg, brassMat)
    band.position.y = tableY + 0.01
    group.add(band)
  }

  const glowTex = canvasTex(128, 64, (c) => {
    const g = c.createRadialGradient(64, 32, 4, 64, 32, 62)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 64)
  })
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
    c.fillStyle = '#1d3354'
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
    // Leuchtrahmen am Fuß (nur zur Brettseite hin flach) – bleibt innerhalb von SEAT_INWARD
    const glow = new T.Mesh(new T.PlaneGeometry(8.8, 4.4), new T.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0, depthWrite: false, map: glowTex }))
    glow.rotation.x = -Math.PI / 2
    glow.position.set(0, 0.03, 0.4)
    root.add(glow)
    const sh = new T.Mesh(new T.PlaneGeometry(10, 6), shadowMat)
    sh.rotation.x = -Math.PI / 2
    sh.position.set(0, 0.02, -1.2)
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

  // ------------------------------------------------------------ Vor dir: Statuskarte, Ressourcen, Vorrat, Kompass
  // Südkante des Rahmens liegt bei z = (R+2.1)·√3/2; alles steht knapp davor auf der Leinenunterlage.
  const frontZ = ((R + 2.1) * Math.sqrt(3)) / 2 + 5.2
  const handZ = frontZ
  const tilt = -0.95

  // Statuskarte links
  const statusTex = canvasTex(640, 480, () => {})
  const status = new T.Mesh(new T.PlaneGeometry(10.4, 7.8), new T.MeshStandardMaterial({ map: statusTex, roughness: 0.6, transparent: true }))
  status.position.set(-R * 0.62, tableY + 3.6, frontZ - 0.4)
  status.rotation.set(tilt, 0.12, 0.05)
  status.castShadow = quality !== 'low'
  group.add(status)
  let statusSig = ''
  let myImg: HTMLImageElement | null = null
  let myAvatar = -1

  function drawStatus(c: CanvasRenderingContext2D, s: GameState, me: number) {
    const pl = s.players[me]
    const col = colorHex[pl.color]
    const g = c.createLinearGradient(0, 0, 0, 480)
    g.addColorStop(0, '#fbf8f0')
    g.addColorStop(1, '#ece3cf')
    c.fillStyle = g
    roundRect(c, 4, 4, 632, 472, 30)
    c.fill()
    c.lineWidth = 10
    c.strokeStyle = col
    roundRect(c, 10, 10, 620, 460, 26)
    c.stroke()
    // Kopf: Porträt, Name, Platz
    c.save()
    c.beginPath()
    c.arc(92, 92, 58, 0, Math.PI * 2)
    c.fillStyle = col
    c.fill()
    c.clip()
    if (myImg) c.drawImage(myImg, 34, 34, 116, 116)
    c.restore()
    c.lineWidth = 6
    c.strokeStyle = '#c9a24a'
    c.beginPath()
    c.arc(92, 92, 58, 0, Math.PI * 2)
    c.stroke()
    const rank = 1 + s.players.filter((o, i) => i !== me && o.points > pl.points).length
    c.textAlign = 'left'
    c.textBaseline = 'middle'
    c.fillStyle = '#182c42'
    c.font = `800 46px ${FONT}`
    c.fillText(pl.name, 172, 72, 300)
    c.font = `600 28px ${FONT}`
    c.fillStyle = '#5f6a70'
    c.fillText(`Platz ${rank} von ${s.players.length}`, 172, 118)
    // Europapunkte groß rechts oben
    c.fillStyle = '#182c42'
    roundRect(c, 478, 34, 128, 116, 22)
    c.fill()
    c.fillStyle = '#f1d98f'
    c.textAlign = 'center'
    c.font = `800 64px ${FONT}`
    c.fillText(String(pl.points), 542, 84)
    c.font = `700 19px ${FONT}`
    c.fillStyle = '#e8dcbc'
    c.fillText('Europapunkte', 542, 130, 112)
    // Bauten als drei Kacheln mit großen Zahlen
    const mine = Object.values(s.settlements).filter((x) => x.owner === me)
    const cities = mine.filter((x) => x.level === 2).length
    const roads = Object.values(s.roads).filter((o) => o === me).length
    const tiles: [string, string, string][] = [
      [String(mine.length), 'Siedlungen', cities ? `davon ${cities} Stadt${cities > 1 ? 'e' : ''}` : ''],
      [String(roads), 'Straßen', ''],
      [String(pl.landmarks.length), 'Sehensw.', ''],
    ]
    tiles.forEach(([n, k, sub], i) => {
      const x = 34 + i * 194
      c.fillStyle = 'rgba(24,44,66,0.07)'
      roundRect(c, x, 178, 180, 186, 20)
      c.fill()
      c.textAlign = 'center'
      c.fillStyle = '#182c42'
      c.font = `800 84px ${FONT}`
      c.fillText(n, x + 90, 248)
      c.fillStyle = '#4b565c'
      c.font = `700 28px ${FONT}`
      c.fillText(k, x + 90, 318, 168)
      if (sub) {
        c.font = `600 21px ${FONT}`
        c.fillStyle = '#7a8388'
        c.fillText(sub, x + 90, 348, 168)
      }
    })
    if (pl.start) {
      const pr = profileOf(pl.start)
      c.fillStyle = col
      roundRect(c, 34, 384, 572, 66, 18)
      c.fill()
      c.fillStyle = '#ffffff'
      c.textAlign = 'center'
      c.font = `700 28px ${FONT}`
      c.fillText(`${capitalById.get(pl.start)?.name ?? pl.start} · Spezialisierung ${resName[pr.spec]} +${pr.bonus}`, 320, 418, 548)
    }
  }

  // Ressourcenkarten
  const hand = new T.Group()
  hand.position.set(-R * 0.25, tableY, handZ)
  group.add(hand)
  const cardMeshes = new Map<Res, { mesh: T.Mesh; tex: T.CanvasTexture; n: number; pop: number }>()
  ;(['K', 'I', 'W', 'D'] as Res[]).forEach((r, i) => {
    const tex = canvasTex(256, 360, () => {})
    const mesh = new T.Mesh(new T.PlaneGeometry(4.2, 5.9), new T.MeshStandardMaterial({ map: tex, roughness: 0.55, transparent: true }))
    const a = (i - 1.5) * 0.12
    mesh.position.set((i - 1.5) * 3.9, 3.2 + Math.cos(a) * 0.2, -Math.abs(i - 1.5) * 0.3)
    mesh.rotation.set(tilt, -a * 0.6, -a)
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
    c.strokeStyle = 'rgba(255,255,255,0.35)'
    c.lineWidth = 3
    roundRect(c, 24, 24, 208, 312, 12)
    c.stroke()
    c.fillStyle = 'rgba(255,255,255,0.92)'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = "104px 'Apple Symbols','Segoe UI Symbol',sans-serif"
    c.fillText(RES_SYMBOL[r], 128, 126)
    c.font = `800 96px ${FONT}`
    c.fillStyle = '#ffffff'
    c.fillText(String(n), 128, 250)
    c.font = `700 24px ${FONT}`
    c.fillStyle = 'rgba(255,255,255,0.92)'
    c.fillText(resName[r].toUpperCase(), 128, 318)
  }

  // Vorrat an Figuren in der eigenen Farbe
  const supply = new T.Group()
  supply.position.set(R * 0.21, tableY, handZ + 0.4)
  group.add(supply)
  const pieceMat = new T.MeshStandardMaterial({ color: '#888', roughness: 0.42 })
  const roofMat = new T.MeshStandardMaterial({ color: '#7a2f24', roughness: 0.6 })
  const tray = new T.Mesh(new T.BoxGeometry(15.5, 0.4, 6), standMat)
  tray.position.y = 0.2
  supply.add(tray)
  function house(w: number, h: number, d: number, mat = pieceMat, roof = roofMat) {
    const g = new T.Group()
    const body = new T.Mesh(new T.BoxGeometry(w, h, d), mat)
    body.position.y = h / 2
    body.castShadow = true
    const roofShape = new T.Shape()
    roofShape.moveTo(-w / 2 - 0.1, 0)
    roofShape.lineTo(w / 2 + 0.1, 0)
    roofShape.lineTo(0, h * 0.6)
    roofShape.closePath()
    const rg = new T.ExtrudeGeometry(roofShape, { depth: d + 0.2, bevelEnabled: false })
    rg.translate(0, 0, -(d + 0.2) / 2)
    const r = new T.Mesh(rg, roof)
    r.position.y = h
    r.castShadow = true
    g.add(body, r)
    return g
  }
  function cityPiece(mat = pieceMat, roof = roofMat) {
    const city = new T.Group()
    const c1 = house(2.0, 1.9, 1.6, mat, roof)
    const tower = new T.Mesh(new T.BoxGeometry(0.8, 3.2, 0.8), mat)
    tower.position.set(0.9, 1.6, -0.3)
    tower.castShadow = true
    const spire = new T.Mesh(new T.ConeGeometry(0.62, 1.2, 4), roof)
    spire.position.set(0.9, 3.8, -0.3)
    spire.rotation.y = Math.PI / 4
    city.add(c1, tower, spire)
    return city
  }
  function roadPiece(mat = pieceMat) {
    const bar = new T.Mesh(new T.BoxGeometry(3.4, 0.35, 0.55), mat)
    bar.position.y = 0.18
    bar.castShadow = true
    const g = new T.Group()
    g.add(bar)
    return g
  }
  const pieces: { kind: SupplyKind; obj: T.Object3D; base: number }[] = []
  const supplySpots: Record<SupplyKind, T.Vector3> = { settle: new T.Vector3(-5.2, 1.4, 0), upgrade: new T.Vector3(-0.2, 2.2, 0), road: new T.Vector3(4.8, 1.4, 0) }
  {
    const settle = new T.Group()
    for (let i = 0; i < 3; i++) {
      const h = house(1.3, 1.2, 1.1)
      h.position.set(-5.6 + i * 0.25, 0.4, -1.2 + i * 1.2)
      settle.add(h)
    }
    const city = cityPiece()
    city.position.set(-0.5, 0.4, 0)
    const road = new T.Group()
    for (let i = 0; i < 4; i++) {
      const bar = roadPiece()
      bar.position.set(4.8, 0.42 + i * 0.36, -1.3 + i * 0.85)
      bar.rotation.y = 0.15 * (i - 1.5)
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
    add('settle', settle, [-5.2, 1.6, 0], [4.6, 3.6, 5.5])
    add('upgrade', city, [-0.2, 2.6, 0], [4.4, 5.6, 5.5])
    add('road', road, [4.8, 1.6, 0], [4.6, 3.6, 5.5])
  }
  // Schilder unter den Figuren
  const labelTex = canvasTex(1024, 96, (c) => {
    c.fillStyle = 'rgba(24,44,66,0.9)'
    roundRect(c, 0, 0, 1024, 96, 22)
    c.fill()
    c.fillStyle = '#f1e2b8'
    c.font = `700 42px ${FONT}`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText('Siedlung', 175, 50)
    c.fillText('Stadt', 510, 50)
    c.fillText('Straße', 840, 50)
  })
  const label = new T.Mesh(new T.PlaneGeometry(14.5, 1.36), new T.MeshBasicMaterial({ map: labelTex, transparent: true }))
  label.rotation.x = -Math.PI / 2 + 0.5
  label.position.set(-0.2, 0.45, 3.4)
  supply.add(label)

  // ------------------------------------------------------------ Kompass rechts vor dir, mit Schild
  const compass = buildCompassModel()
  compass.onTick = opts.onTick
  const compassAt = new T.Vector3(R * 0.66, tableY + 1.5, frontZ - 0.6)
  compass.group.position.copy(compassAt)
  compass.group.scale.setScalar(6.4)
  compass.group.rotation.y = -0.3
  group.add(compass.group)
  const signTex = canvasTex(768, 192, () => {})
  const sign = new T.Mesh(new T.PlaneGeometry(13, 3.25), new T.MeshBasicMaterial({ map: signTex, transparent: true, depthWrite: false }))
  sign.position.copy(compassAt).add(new T.Vector3(0, 5.2, -5.8))
  sign.rotation.x = -0.55
  sign.visible = false
  group.add(sign)
  let signFade = 0
  function compassSign(info: { player: number; sector?: SectorId } | null) {
    if (!info || !lastState) {
      sign.visible = false
      return
    }
    const pl = lastState.players[info.player]
    const col = pl ? colorHex[pl.color] : '#182c42'
    canvasTex(768, 192, (c) => {
      c.fillStyle = 'rgba(251,248,240,0.97)'
      roundRect(c, 4, 4, 760, 184, 34)
      c.fill()
      c.lineWidth = 8
      c.strokeStyle = info.sector ? COMPASS_FILL[info.sector] : col
      roundRect(c, 8, 8, 752, 176, 30)
      c.stroke()
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      const who = info.player === lastMe ? 'Du' : (pl?.name ?? '')
      if (!info.sector) {
        c.fillStyle = col
        c.beginPath()
        c.arc(92, 96, 26, 0, Math.PI * 2)
        c.fill()
        c.fillStyle = '#182c42'
        c.font = `800 60px ${FONT}`
        c.fillText(info.player === lastMe ? 'Du drehst …' : `${who} dreht …`, 410, 98, 560)
      } else {
        c.fillStyle = COMPASS_FILL[info.sector]
        c.beginPath()
        c.arc(100, 96, 58, 0, Math.PI * 2)
        c.fill()
        c.fillStyle = '#fff'
        c.font = "64px 'Apple Symbols','Segoe UI Symbol',sans-serif"
        c.fillText(COMPASS_SYMBOL[info.sector], 100, 100)
        c.fillStyle = '#5f6a70'
        c.font = `700 30px ${FONT}`
        c.fillText(`Ergebnis für ${who}`, 440, 58, 560)
        c.fillStyle = '#182c42'
        c.font = `800 62px ${FONT}`
        c.fillText(sectorName[info.sector], 440, 124, 560)
      }
    }, signTex)
    sign.visible = true
    signFade = 1
  }

  // ------------------------------------------------------------ Aktualisieren
  let myColor = ''
  let lastState: GameState | null = null
  let lastMe = 0
  function update(s: GameState, me: number) {
    const others = s.players.map((_, i) => i).filter((i) => i !== me)
    const n = others.length
    const poses = seatLayout(n, R + 2.1)
    lastState = s
    lastMe = me
    others.forEach((p, k) => {
      const pl = s.players[p]
      const seat = seatFor(p, pl.avatar)
      const pose = poses[k]
      seat.root.position.set(pose.x, tableY, pose.z)
      seat.root.rotation.y = pose.yaw
      seat.root.scale.setScalar(pose.scale)
      const total = pl.stock.K + pl.stock.I + pl.stock.W + pl.stock.D
      const sig = JSON.stringify([pl.name, pl.points, total, s.active === p, s.phase, pl.color, !!seat.img])
      if (sig !== seat.sig) {
        seat.sig = sig
        canvasTex(512, 640, (c) => drawSeat(c, s, p, seat.img), seat.tex)
        const shown = Math.min(14, total)
        const m = new T.Matrix4()
        for (let i = 0; i < shown; i++) {
          m.makeRotationY((i - shown / 2) * 0.09)
          // Kartenstapel hinter dem Aufsteller (vom Brett weg), leicht gefächert
          m.setPosition(-1.8 + i * 0.28, 0.08 + i * 0.065, -3.4 - (i % 2) * 0.08)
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
    if (opts.portrait && myAvatar !== my.avatar) {
      myAvatar = my.avatar
      opts
        .portrait(my.avatar)
        .then((src) => {
          const img = new Image()
          img.onload = () => {
            myImg = img
            statusSig = ''
            if (lastState) update(lastState, lastMe)
          }
          img.src = src
        })
        .catch(() => undefined)
    }
    const mine = Object.entries(s.settlements).filter(([, x]) => x.owner === me)
    const sig = JSON.stringify([my.name, my.color, my.points, mine, Object.values(s.roads).filter((o) => o === me).length, my.landmarks.length, s.players.map((p) => p.points), !!myImg])
    if (sig !== statusSig) {
      statusSig = sig
      canvasTex(640, 480, (c) => drawStatus(c, s, me), statusTex)
    }
  }

  const pieceColorMats = new Map<string, T.MeshStandardMaterial>()
  function pieceModel(kind: SupplyKind, color: string) {
    let m = pieceColorMats.get(color)
    if (!m) pieceColorMats.set(color, (m = new T.MeshStandardMaterial({ color, roughness: 0.42 })))
    const g = kind === 'road' ? roadPiece(m) : kind === 'upgrade' ? cityPiece(m) : house(1.3, 1.2, 1.1, m)
    g.traverse((o) => (o.castShadow = true))
    return g
  }
  function supplyAt(kind: SupplyKind) {
    return supply.localToWorld(supplySpots[kind].clone())
  }
  function seatAt(p: number) {
    const seat = seats.get(p)
    if (!seat || !seat.root.visible) return null
    return seat.root.localToWorld(new T.Vector3(0, 2, 1))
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
    if (sign.visible && !reduce) {
      signFade = Math.min(1, signFade + 0.08)
      sign.position.y = compassAt.y + 5.2 + Math.sin(t / 500) * 0.12
    }
  }

  return {
    group,
    pickables,
    compass,
    compassAt,
    supplyAt,
    seatAt,
    pieceModel,
    compassSign,
    update,
    tick,
    dispose() {
      compass.dispose()
      statusTex.dispose()
      signTex.dispose()
      glowTex.dispose()
      for (const s of seats.values()) s.tex.dispose()
      for (const c of cardMeshes.values()) c.tex.dispose()
      cardBackTex.dispose()
      labelTex.dispose()
    },
  }
}
