/**
 * Europakompass als 3D-Objekt in einem eigenen kleinen Renderer:
 * Holzsockel, Messingrand, drehende Scheibe mit Feldern in der Größe ihrer Gewichte (balance.ts),
 * erhabenen Messingstegen und fester Zeigerzunge oben, die bei jedem Steg klickt und federt.
 * onStop meldet erst, wenn die Scheibe wirklich stillsteht.
 * Fällt auf die gezeichnete Scheibe zurück, wenn WebGL fehlt.
 */
import { useEffect, useRef, useState } from 'react'
import { sectorName, type SectorId } from '../core/balance'
import { play } from '../ui/settings'
import { CompassDial, COMPASS_FILL, COMPASS_LABEL, COMPASS_SYMBOL, nextRotation, spans, SPIN_MS } from './Compass'

export function Compass3D({
  result,
  spinKey,
  size = 280,
  reduce,
  onStop,
}: {
  result: { sector: SectorId; angle: number } | null
  spinKey: number
  size?: number
  reduce?: boolean
  onStop?: (spinKey: number) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  const [stopped, setStopped] = useState(true)
  const api = useRef<{ spinTo: (deg: number, ms: number, done: () => void) => void } | null>(null)
  const angle = useRef(0)
  const stopRef = useRef(onStop)
  stopRef.current = onStop

  useEffect(() => {
    let stop = () => {}
    let cancelled = false
    Promise.all([import('three'), import('../rendering/textures')])
      .then(([T, X]) => {
        if (cancelled || !host.current) return
        let renderer: InstanceType<typeof T.WebGLRenderer>
        try {
          renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
        } catch {
          setFailed(true)
          return
        }
        renderer.setPixelRatio(Math.min(2, devicePixelRatio))
        renderer.setSize(size, size)
        renderer.outputColorSpace = T.SRGBColorSpace
        renderer.toneMapping = T.ACESFilmicToneMapping
        host.current.appendChild(renderer.domElement)
        const scene = new T.Scene()
        scene.add(new T.HemisphereLight('#fff6e6', '#3a3026', 1.6))
        const sun = new T.DirectionalLight('#fff1d6', 2.4)
        sun.position.set(-2, 5, 3)
        scene.add(sun)
        const cam = new T.PerspectiveCamera(28, 1, 0.1, 50)
        cam.position.set(0, 4.3, 2.5)
        cam.lookAt(0, 0, 0.12)

        // Holzsockel
        const wood = X.woodTexture('#6a4a30', 11)
        const base = new T.Mesh(new T.CylinderGeometry(1.12, 1.18, 0.22, 64), new T.MeshStandardMaterial({ map: wood, roughness: 0.55 }))
        base.position.y = -0.11
        scene.add(base)
        // Zifferblatt als Leinwandtextur (Felder, Symbole, Anteile)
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
          const midDeg = (sp.from + sp.to) / 2
          const mid = ((midDeg - 90) * Math.PI) / 180
          // Symbol innen, Name radial nach außen lesbar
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
        // feine Holzmaserung über den Feldern
        c.globalAlpha = 0.08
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
        const dialGeo = new T.CircleGeometry(1, 96)
        dialGeo.rotateX(-Math.PI / 2)
        const disc = new T.Group()
        scene.add(disc)
        const dial = new T.Mesh(dialGeo, new T.MeshStandardMaterial({ map: face, roughness: 0.6 }))
        dial.position.y = 0.002
        disc.add(dial)
        // Messing: Rand, Stege, Nabe
        const brass = new T.MeshStandardMaterial({ map: X.brassTexture(), color: '#e0bf78', metalness: 0.85, roughness: 0.3 })
        const rim = new T.Mesh(new T.TorusGeometry(1.03, 0.06, 16, 96), brass)
        rim.rotation.x = Math.PI / 2
        rim.position.y = 0.03
        scene.add(rim)
        for (const sp of spans()) {
          const a = (sp.from * Math.PI) / 180
          const ridge = new T.Mesh(new T.BoxGeometry(0.035, 0.07, 0.82), brass)
          ridge.position.set(Math.sin(a) * 0.59, 0.035, -Math.cos(a) * 0.59)
          ridge.rotation.y = -a
          disc.add(ridge)
        }
        const hub = new T.Mesh(new T.CylinderGeometry(0.2, 0.22, 0.06, 40), brass)
        hub.position.y = 0.03
        scene.add(hub)
        // Feste Zeigerzunge oben (Norden), zeigt zur Mitte; federt bei jedem Steg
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
        const pin = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.12, 20), brass)
        pin.position.y = -0.02
        pointer.add(pm, pin)
        pointer.position.set(0, 0.13, -1.02)
        scene.add(pointer)
        const post = new T.Mesh(new T.BoxGeometry(0.16, 0.2, 0.12), new T.MeshStandardMaterial({ map: wood, roughness: 0.55 }))
        post.position.set(0, 0.02, -1.12)
        scene.add(post)
        const shadow = new T.Mesh(new T.CircleGeometry(1.5, 48), new T.MeshBasicMaterial({ map: X.blobShadow(), transparent: true, depthWrite: false, opacity: 0.55 }))
        shadow.rotation.x = -Math.PI / 2
        shadow.position.y = -0.22
        scene.add(shadow)

        const bounds = spans().map((x) => x.from)
        let anim: { from: number; to: number; t0: number; ms: number; done: () => void } | null = null
        let flap = 0
        let raf = 0
        let last = performance.now()
        const loop = (t: number) => {
          raf = requestAnimationFrame(loop)
          const dt = Math.min(0.05, (t - last) / 1000)
          last = t
          if (anim) {
            const k = Math.min(1, (t - anim.t0) / anim.ms)
            const e = 1 - Math.pow(1 - k, 3.4)
            const deg = anim.from + (anim.to - anim.from) * e
            // Klick, wenn ein Steg unter dem Zeiger durchläuft
            const prev = angle.current
            for (const b of bounds) {
              if (Math.floor((deg + b) / 360) > Math.floor((prev + b) / 360)) {
                play('tick')
                flap = Math.min(0.5, flap + 0.32)
                break
              }
            }
            angle.current = deg
            if (k >= 1) {
              const done = anim.done
              anim = null
              done()
            }
          }
          flap *= Math.pow(0.0008, dt)
          pointer.rotation.y = flap * Math.sin(t / 22)
          disc.rotation.y = (-angle.current * Math.PI) / 180
          renderer.render(scene, cam)
        }
        raf = requestAnimationFrame(loop)
        api.current = {
          spinTo: (deg, ms, done) => {
            if (ms <= 0) {
              angle.current = deg
              anim = null
              done()
            } else anim = { from: angle.current, to: deg, t0: performance.now(), ms, done }
          },
        }
        stop = () => {
          cancelAnimationFrame(raf)
          api.current = null
          face.dispose()
          renderer.dispose()
          renderer.forceContextLoss()
          renderer.domElement.remove()
        }
      })
      .catch(() => setFailed(true))
    return () => {
      cancelled = true
      stop()
    }
  }, [size])

  useEffect(() => {
    if (!result || failed) return
    setStopped(false)
    const key = spinKey
    const go = () =>
      api.current?.spinTo(nextRotation(angle.current, result, reduce), reduce ? 0 : SPIN_MS, () => {
        setStopped(true)
        stopRef.current?.(key)
      })
    if (api.current) go()
    else {
      // Renderer lädt noch: kurz warten
      const t = setInterval(() => api.current && (clearInterval(t), go()), 50)
      return () => clearInterval(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinKey, failed])

  if (failed) return <CompassDial result={result} spinKey={spinKey} reduce={reduce} size={size} onStop={onStop} />
  return (
    <div
      className={'compass-3d' + (stopped ? '' : ' spinning')}
      ref={host}
      style={{ width: size, height: size }}
      role="img"
      aria-label={result && stopped ? `Europakompass: ${sectorName[result.sector]}` : 'Europakompass'}
    />
  )
}
