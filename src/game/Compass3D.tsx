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
import { CompassDial, nextRotation, SPIN_MS } from './Compass'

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
    Promise.all([import('three'), import('../rendering/compassModel')])
      .then(([T, M]) => {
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
        const model = M.buildCompassModel()
        model.onTick = () => play('tick')
        scene.add(model.group)
        let raf = 0
        const loop = (t: number) => {
          raf = requestAnimationFrame(loop)
          model.tick(t)
          angle.current = model.angle
          renderer.render(scene, cam)
        }
        raf = requestAnimationFrame(loop)
        api.current = {
          spinTo: (deg, ms, done) => model.spinTo(deg, ms, done),
        }
        stop = () => {
          cancelAnimationFrame(raf)
          api.current = null
          model.dispose()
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
    const go = () => {
      if (!reduce) play('spin')
      api.current?.spinTo(nextRotation(angle.current, result, reduce), reduce ? 0 : SPIN_MS, () => {
        setStopped(true)
        stopRef.current?.(key)
      })
    }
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
