/**
 * Ressourcenflug: kleine Ressourcensymbole fliegen von einer Stelle der Oberfläche zur anderen
 * (Einnahmen: Stadt → eigene Ressourcen im Dock, sonst die eigene Spielerkarte; Raub: Profil der beraubten → Profil der raubenden Delegation).
 * Reine Darstellung; bei reduzierter Bewegung entfällt der Flug.
 */
import { useCallback, useState } from 'react'
import type { Res } from '../core/balance'
import { ResIcon } from '../ui/brand'

interface Flight {
  id: number
  r: Res
  x0: number
  y0: number
  x1: number
  y1: number
  delay: number
}
let next = 0

/** Mittelpunkt eines Elements; null, wenn es nicht sichtbar ist. */
function center(sel: string): [number, number] | null {
  const el = document.querySelector(sel) as HTMLElement | null
  if (!el) return null
  const b = el.getBoundingClientRect()
  if (!b.width || !b.height || getComputedStyle(el).visibility === 'hidden') return null
  return [b.left + b.width / 2, b.top + b.height / 2]
}

export function useFlights(enabled: boolean) {
  const [flights, setFlights] = useState<Flight[]>([])
  const fly = useCallback(
    (from: string, to: (r: Res) => string, items: { r: Res; n: number }[], fallback?: string) => {
      if (!enabled) return
      const a = center(from)
      if (!a) return
      const add: Flight[] = []
      let k = 0
      for (const { r, n } of items) {
        const b = center(to(r)) ?? (fallback ? center(fallback) : null)
        if (!b) continue
        for (let i = 0; i < Math.min(n, 4); i++) add.push({ id: ++next, r, x0: a[0], y0: a[1], x1: b[0], y1: b[1], delay: k++ * 90 })
      }
      if (!add.length) return
      setFlights((f) => [...f, ...add])
      const ids = new Set(add.map((x) => x.id))
      setTimeout(() => setFlights((f) => f.filter((x) => !ids.has(x.id))), 1300 + k * 90)
    },
    [enabled]
  )
  return { flights, fly }
}

export function FlyLayer({ flights }: { flights: Flight[] }) {
  return (
    <div className="fly-layer" aria-hidden="true">
      {flights.map((f) => (
        <span
          key={f.id}
          className="fly"
          style={{
            left: f.x0,
            top: f.y0,
            animationDelay: f.delay + 'ms',
            ['--dx' as string]: f.x1 - f.x0 + 'px',
            ['--dy' as string]: f.y1 - f.y0 + 'px',
          }}
        >
          <ResIcon r={f.r} size={22} />
        </span>
      ))}
    </div>
  )
}
