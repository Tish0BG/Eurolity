/**
 * Europakompass als 3D-Objekt in einem eigenen kleinen Renderer:
 * Holzscheibe, Messingrand, Felder in der Größe ihrer Gewichte (balance.ts) mit erhabenen Messingstegen,
 * Zeiger mit Trägheit und Ratschenklicks beim Überqueren eines Stegs.
 * Fällt auf die gezeichnete Scheibe zurück, wenn WebGL fehlt.
 */
import { useEffect, useRef, useState } from 'react'
import { sectorName, type SectorId } from '../core/balance'
import { play } from '../ui/settings'
import { CompassDial, COMPASS_FILL, COMPASS_SYMBOL, spans } from './Compass'

export function Compass3D({ result, spinKey, size = 280, reduce }: { result: { sector: SectorId; angle: number } | null; spinKey: number; size?: number; reduce?: boolean }) {
  const host = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  const api = useRef<{ spinTo: (deg: number, ms: number) => void } | null>(null)
  const angle = useRef(0)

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
          const mid = (((sp.from + sp.to) / 2 - 90) * Math.PI) / 180
          c.fillStyle = '#f4f0e5'
          c.textAlign = 'center'
          c.textBaseline = 'middle'
          c.font = "88px 'Apple Symbols','Segoe UI Symbol',sans-serif"
          c.fillText(COMPASS_SYMBOL[sp.id], Math.cos(mid) * 345, Math.sin(mid) * 345)
          c.font = '600 40px Inter, system-ui, sans-serif'
          c.fillText(Math.round(sp.share * 100) + ' %', Math.cos(mid) * 225, Math.sin(mid) * 225)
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
        const dial = new T.Mesh(dialGeo, new T.MeshStandardMaterial({ map: face, roughness: 0.6 }))
        dial.position.y = 0.002
        scene.add(dial)
        // Messing: Rand, Stege, Nabe
        const brass = new T.MeshStandardMaterial({ map: X.brassTexture(), color: '#e0bf78', metalness: 0.85, roughness: 0.3 })
        const rim = new T.Mesh(new T.TorusGeometry(1.03, 0.06, 16, 96), brass)
        rim.rotation.x = Math.PI / 2
        rim.position.y = 0.03
        scene.add(rim)
        for (const sp of spans()) {
          const a = (sp.from * Math.PI) / 180
          const ridge = new T.Mesh(new T.BoxGeometry(0.022, 0.05, 0.8), brass)
          ridge.position.set(Math.sin(a) * 0.6, 0.025, -Math.cos(a) * 0.6)
          ridge.rotation.y = -a
          scene.add(ridge)
        }
        const hub = new T.Mesh(new T.CylinderGeometry(0.2, 0.22, 0.06, 40), brass)
        hub.position.y = 0.03
        scene.add(hub)
        // Zeiger (zeigt bei Drehung 0 nach oben = Norden)
        const needle = new T.Group()
        const shape = new T.Shape()
        shape.moveTo(0, -0.9)
        shape.lineTo(0.075, 0)
        shape.lineTo(0, 0.16)
        shape.lineTo(-0.075, 0)
        shape.closePath()
        const ng = new T.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 })
        ng.rotateX(Math.PI / 2)
        const nm = new T.Mesh(ng, new T.MeshStandardMaterial({ color: '#182c42', metalness: 0.4, roughness: 0.35 }))
        nm.position.y = 0.1
        const tip = new T.Mesh(new T.ConeGeometry(0.03, 0.08, 12), brass)
        tip.rotation.x = -Math.PI / 2
        tip.position.set(0, 0.11, -0.86)
        const cap = new T.Mesh(new T.SphereGeometry(0.07, 20, 12), brass)
        cap.position.y = 0.12
        needle.add(nm, tip, cap)
        scene.add(needle)
        const shadow = new T.Mesh(new T.CircleGeometry(1.5, 48), new T.MeshBasicMaterial({ map: X.blobShadow(), transparent: true, depthWrite: false, opacity: 0.55 }))
        shadow.rotation.x = -Math.PI / 2
        shadow.position.y = -0.22
        scene.add(shadow)

        const bounds = spans().map((x) => x.from)
        let anim: { from: number; to: number; t0: number; ms: number } | null = null
        let raf = 0
        const loop = (t: number) => {
          raf = requestAnimationFrame(loop)
          if (anim) {
            const k = Math.min(1, (t - anim.t0) / anim.ms)
            const e = 1 - Math.pow(1 - k, 3.2)
            const deg = anim.from + (anim.to - anim.from) * e
            // Ratschenklick bei jedem überquerten Steg
            const prev = angle.current
            for (const b of bounds) {
              const n0 = Math.floor((prev - b) / 360),
                n1 = Math.floor((deg - b) / 360)
              if (n1 > n0) {
                play('tick')
                break
              }
            }
            angle.current = deg
            if (k >= 1) anim = null
          }
          needle.rotation.y = (-angle.current * Math.PI) / 180
          renderer.render(scene, cam)
        }
        raf = requestAnimationFrame(loop)
        api.current = {
          spinTo: (deg, ms) => {
            if (ms <= 0) {
              angle.current = deg
              anim = null
            } else anim = { from: angle.current, to: deg, t0: performance.now(), ms }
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
    if (!result) return
    const s = spans().find((x) => x.id === result.sector)!
    const target = s.from + (s.to - s.from) * (0.12 + 0.76 * result.angle)
    const go = () => {
      const base = Math.ceil(angle.current / 360) * 360
      api.current?.spinTo(base + (reduce ? 0 : 4 * 360) + target, reduce ? 0 : 3000)
    }
    if (api.current) go()
    else {
      // Renderer lädt noch: kurz warten
      const t = setInterval(() => api.current && (clearInterval(t), go()), 50)
      return () => clearInterval(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinKey])

  if (failed) return <CompassDial result={result} spinKey={spinKey} reduce={reduce} />
  return <div className="compass-3d" ref={host} style={{ width: size, height: size }} role="img" aria-label={result ? `Europakompass: ${sectorName[result.sector]}` : 'Europakompass'} />
}
