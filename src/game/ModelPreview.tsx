/** Drehbare 3D-Vorschau einer Miniatur (eigener kleiner Renderer, wird beim Schließen freigegeben). */
import { useEffect, useRef } from 'react'

export function ModelPreview({ kind, id, color = '#2349b5', level = 1, size = 180 }: { kind: 'landmark' | 'settlement' | 'factory' | 'institute'; id?: string; color?: string; level?: number; size?: number }) {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let stop = () => {}
    let cancelled = false
    Promise.all([import('three'), import('../rendering/models')]).then(([T, M]) => {
      if (cancelled || !host.current) return
      let renderer: InstanceType<typeof T.WebGLRenderer>
      try {
        renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
      } catch {
        return
      }
      renderer.setPixelRatio(Math.min(2, devicePixelRatio))
      renderer.setSize(size, size)
      renderer.outputColorSpace = T.SRGBColorSpace
      host.current.appendChild(renderer.domElement)
      const scene = new T.Scene()
      scene.add(new T.HemisphereLight('#ffffff', '#55606a', 2))
      const sun = new T.DirectionalLight('#fff4e0', 2.2)
      sun.position.set(2, 4, 3)
      scene.add(sun)
      const cam = new T.PerspectiveCamera(30, 1, 0.1, 50)
      cam.position.set(0, 1.6, 3.4)
      cam.lookAt(0, 0.6, 0)
      const model =
        kind === 'landmark' ? M.landmarkModel(id!) : kind === 'settlement' ? M.settlementModel(level, color) : kind === 'factory' ? M.factoryModel(color) : M.instituteModel(color)
      model.scale.setScalar(1.2)
      const base = new T.Mesh(new T.CylinderGeometry(0.95, 1, 0.08, 6), new T.MeshStandardMaterial({ color: '#A7BE7C' }))
      base.position.y = -0.04
      scene.add(base, model)
      let raf = 0
      const reduce = document.documentElement.classList.contains('reduce')
      const loop = (t: number) => {
        raf = requestAnimationFrame(loop)
        model.rotation.y = reduce ? 0.6 : t / 2400
        base.rotation.y = model.rotation.y
        renderer.render(scene, cam)
      }
      raf = requestAnimationFrame(loop)
      stop = () => {
        cancelAnimationFrame(raf)
        renderer.dispose()
        renderer.forceContextLoss()
        renderer.domElement.remove()
      }
    })
    return () => {
      cancelled = true
      stop()
    }
  }, [kind, id, color, level, size])
  return <div className="model-preview" ref={host} style={{ width: size, height: size }} aria-hidden="true" />
}
