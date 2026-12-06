/**
 * Europakompass als 3D-Modell (für das eigene Kompassfenster und für den Kompass am Spieltisch).
 * Holzsockel, Messingrand, drehende Scheibe mit Feldern in der Größe ihrer Gewichte (balance.ts),
 * erhabene Messingstege und eine feste rote Zeigerzunge im Norden, die bei jedem Steg federt.
 * Maßstab: Scheibenradius 1, Mitte im Ursprung, Oberseite bei y ≈ 0.
 */
import * as T from 'three'
import { COMPASS_FILL, COMPASS_LABEL, COMPASS_SYMBOL, spans } from '../game/Compass'
import { blobShadow, brassTexture, woodTexture } from './textures'

export interface CompassModel {
  group: T.Group
  /** Aktuelle Drehung der Scheibe in Grad (im Uhrzeigersinn) */
  readonly angle: number
  /** Dreht auf `to` Grad; ms 0 = sofort. done wird genau beim Stillstand gerufen. */
  spinTo(to: number, ms: number, done: () => void): void
  /** pro Bild aufrufen */
  tick(t: number): void
  /** Ratschenklick (Ton) – wird beim Überqueren eines Stegs gerufen */
  onTick?: () => void
  dispose(): void
}

export function buildCompassModel(): CompassModel {
  const group = new T.Group()
  group.name = 'compass'
  const wood = woodTexture('#6a4a30', 11)
  const base = new T.Mesh(new T.CylinderGeometry(1.12, 1.2, 0.24, 64), new T.MeshStandardMaterial({ map: wood, roughness: 0.55 }))
  base.position.y = -0.12
  base.castShadow = true
  group.add(base)

  // Zifferblatt als Leinwandtextur: kräftige Felder, Symbol innen, Name radial
  const cv = document.createElement('canvas')
  cv.width = cv.height = 1024
  const c = cv.getContext('2d')!
  const R = 500
  c.translate(512, 512)
  for (const sp of spans()) {
    c.beginPath()
    c.moveTo(0, 0)
    c.arc(0, 0, R, ((sp.from - 90) * Math.PI) / 180, ((sp.to - 90) * Math.PI) / 180)
    c.closePath()
    c.fillStyle = COMPASS_FILL[sp.id]
    c.fill()
    const mid = (((sp.from + sp.to) / 2 - 90) * Math.PI) / 180
    c.fillStyle = '#ffffff'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = "70px 'Apple Symbols','Segoe UI Symbol',sans-serif"
    c.fillText(COMPASS_SYMBOL[sp.id], Math.cos(mid) * 170, Math.sin(mid) * 170)
    c.save()
    c.rotate(mid)
    c.font = `800 ${sp.to - sp.from > 30 ? 46 : 36}px Inter, system-ui, sans-serif`
    c.lineWidth = 6
    c.strokeStyle = 'rgba(0,0,0,0.35)'
    c.strokeText(COMPASS_LABEL[sp.id], 345, 0)
    c.fillText(COMPASS_LABEL[sp.id], 345, 0)
    c.restore()
  }
  // feine Maserung über den Feldern
  c.globalAlpha = 0.07
  for (let i = 0; i < 160; i++) {
    c.strokeStyle = i % 2 ? '#000' : '#fff'
    c.beginPath()
    c.arc(0, 0, 20 + i * 3.1, 0, Math.PI * 2)
    c.stroke()
  }
  c.globalAlpha = 1
  const face = new T.CanvasTexture(cv)
  face.colorSpace = T.SRGBColorSpace
  face.anisotropy = 4

  const disc = new T.Group()
  group.add(disc)
  const dialGeo = new T.CircleGeometry(1, 96)
  dialGeo.rotateX(-Math.PI / 2)
  const dial = new T.Mesh(dialGeo, new T.MeshStandardMaterial({ map: face, roughness: 0.6 }))
  dial.position.y = 0.002
  dial.receiveShadow = true
  disc.add(dial)
  const brass = new T.MeshStandardMaterial({ map: brassTexture(), color: '#e0bf78', metalness: 0.85, roughness: 0.3 })
  for (const sp of spans()) {
    const a = (sp.from * Math.PI) / 180
    const ridge = new T.Mesh(new T.BoxGeometry(0.035, 0.07, 0.82), brass)
    ridge.position.set(Math.sin(a) * 0.59, 0.035, -Math.cos(a) * 0.59)
    ridge.rotation.y = -a
    disc.add(ridge)
  }
  const hub = new T.Mesh(new T.CylinderGeometry(0.2, 0.22, 0.07, 40), brass)
  hub.position.y = 0.035
  disc.add(hub)
  const rim = new T.Mesh(new T.TorusGeometry(1.03, 0.06, 16, 96), brass)
  rim.rotation.x = Math.PI / 2
  rim.position.y = 0.03
  group.add(rim)

  // feste Zeigerzunge im Norden, zeigt zur Mitte
  const pointer = new T.Group()
  const shape = new T.Shape()
  shape.moveTo(0, 0.3)
  shape.lineTo(0.11, -0.04)
  shape.lineTo(0, -0.1)
  shape.lineTo(-0.11, -0.04)
  shape.closePath()
  const pg = new T.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 })
  pg.rotateX(Math.PI / 2)
  const pm = new T.Mesh(pg, new T.MeshStandardMaterial({ color: '#b3202f', metalness: 0.3, roughness: 0.35 }))
  pm.castShadow = true
  const pin = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.12, 20), brass)
  pin.position.y = -0.02
  pointer.add(pm, pin)
  pointer.position.set(0, 0.13, -1.02)
  group.add(pointer)
  const post = new T.Mesh(new T.BoxGeometry(0.16, 0.2, 0.12), new T.MeshStandardMaterial({ map: wood, roughness: 0.55 }))
  post.position.set(0, 0.02, -1.12)
  group.add(post)
  const shadow = new T.Mesh(new T.CircleGeometry(1.5, 48), new T.MeshBasicMaterial({ map: blobShadow(), transparent: true, depthWrite: false, opacity: 0.5 }))
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = -0.235
  group.add(shadow)

  const bounds = spans().map((x) => x.from)
  let angle = 0
  let anim: { from: number; to: number; t0: number; ms: number; done: () => void } | null = null
  let flap = 0
  let last = performance.now()
  const model: CompassModel = {
    group,
    get angle() {
      return angle
    },
    spinTo(to, ms, done) {
      if (ms <= 0) {
        angle = to
        anim = null
        disc.rotation.y = (-angle * Math.PI) / 180
        done()
      } else anim = { from: angle, to, t0: performance.now(), ms, done }
    },
    tick(t) {
      const dt = Math.min(0.05, Math.max(0, (t - last) / 1000))
      last = t
      if (anim) {
        const k = Math.min(1, (t - anim.t0) / anim.ms)
        const e = 1 - Math.pow(1 - k, 3.4)
        const deg = anim.from + (anim.to - anim.from) * e
        for (const b of bounds)
          if (Math.floor((deg + b) / 360) > Math.floor((angle + b) / 360)) {
            model.onTick?.()
            flap = Math.min(0.5, flap + 0.32)
            break
          }
        angle = deg
        if (k >= 1) {
          const done = anim.done
          anim = null
          done()
        }
      }
      flap *= Math.pow(0.0008, dt)
      pointer.rotation.y = flap * Math.sin(t / 22)
      disc.rotation.y = (-angle * Math.PI) / 180
    },
    dispose() {
      face.dispose()
      group.traverse((o) => {
        if (o instanceof T.Mesh) o.geometry.dispose()
      })
    },
  }
  return model
}
