import { useEffect, useState } from 'react'
export type Prefs = {
  music: number
  sound: number
  speed: 'normal' | 'fast' | 'instant'
  assistant: boolean
  follow: boolean
  flat: boolean
  fast: boolean
  reduce: boolean
  presentation: boolean
  /** Grafikstufe der 3D-Ansicht */
  quality: 'low' | 'medium' | 'high'
}
const defaults: Prefs = {
  music: 18,
  sound: 40,
  speed: 'normal',
  assistant: true,
  follow: false,
  flat: false,
  fast: false,
  reduce: matchMedia('(prefers-reduced-motion: reduce)').matches,
  presentation: false,
  quality: innerWidth < 760 ? 'low' : 'medium',
}
export function usePrefs() {
  const [prefs, setPrefs] = useState<Prefs>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('europa-prefs') || '{}')
      return {
        ...defaults,
        ...saved,
        speed: saved.speed ?? (saved.fast ? 'fast' : 'normal'),
      }
    } catch {
      return defaults
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem('europa-prefs', JSON.stringify(prefs))
    } catch {}
    document.documentElement.classList.toggle('reduce', prefs.reduce)
    document.documentElement.classList.toggle(
      'presentation',
      prefs.presentation
    )
  }, [prefs])
  return [prefs, setPrefs] as const
}
let ctx: AudioContext | undefined
export function unlockSound() {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
  } catch {}
}
function note(
  freq: number,
  offset: number,
  length: number,
  vol: number,
  type: OscillatorType = 'sine'
) {
  if (!ctx || ctx.state !== 'running' || vol <= 0) return
  const t = ctx.currentTime + offset,
    o = ctx.createOscillator(),
    g = ctx.createGain()
  o.type = type
  o.frequency.value = freq
  g.gain.setValueAtTime(0.00001, t)
  g.gain.exponentialRampToValueAtTime(
    Math.max(0.00002, vol),
    t + Math.min(0.2, length / 4)
  )
  g.gain.exponentialRampToValueAtTime(0.00001, t + length)
  o.connect(g)
  g.connect(ctx.destination)
  o.start(t)
  o.stop(t + length + 0.02)
}
export function cue(kind: string, volume: number) {
  if (kind === 'spin') {
    for (const [i, t] of [0, 0.045, 0.1, 0.17, 0.26, 0.38, 0.54].entries())
      note(850 - i * 38, t, 0.038, volume * 0.0003, 'triangle')
    note(660, 0.67, 0.22, volume * 0.00042)
    return
  }
  const chords: Record<string, number[]> = {
    build: [220, 330, 440],
    route: [164.81, 246.94, 329.63],
    income: [523, 659, 784],
    trade: [392, 494],
    procure: [392, 520],
    tech: [330, 495, 660],
    event: [196, 294, 369.99, 440],
    crisis: [196, 207.65, 164.81],
    end: [261.63, 329.63, 392, 523.25],
    project: [330, 392, 494, 659],
    card: [440, 554.37],
  }
  ;(chords[kind] ?? chords.card).forEach((f, i) =>
    note(f, i * 0.095, 0.55, volume * 0.00065, 'triangle')
  )
}
export function useMusic(volume: number, playing: boolean) {
  useEffect(() => {
    if (!volume) return
    let beat = 0
    const timer = setInterval(() => {
      const roots = playing
        ? [146.83, 174.61, 130.81, 164.81]
        : [130.81, 174.61, 146.83, 196]
      const f = roots[beat++ % 4]
      ;[1, 1.5, 2.3784].forEach((v, i) =>
        note(f * v, i * 0.36, 3.8, volume * 0.00019)
      )
    }, 4200)
    return () => clearInterval(timer)
  }, [volume, playing])
}
export async function fullScreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {}
}
