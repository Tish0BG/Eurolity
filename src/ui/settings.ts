/** Einstellungen und Klänge von EUROLITY (lokal im Browser gespeichert). */
import { useEffect, useState } from 'react'

export interface Prefs {
  /** Lautstärke 0–100 */
  music: number
  effects: number
  /** Darstellung: 3D in drei Stufen oder 2D-Karte */
  graphics: 'low' | 'medium' | 'high' | '2d'
  /** Tempo der Computer-Delegationen */
  botSpeed: 'normal' | 'fast'
  reduceMotion: boolean
  /** Lichtstimmung der 3D-Karte (rein optisch) */
  mood: 'day' | 'golden' | 'evening'
  /** Stärke der gravierten Hexfugen */
  grid: 'subtle' | 'normal' | 'strong'
  /** Besitz anzeigen: Territorien normal, eigene hervorheben oder nur Grenzen */
  territory: 'normal' | 'eigene' | 'grenzen'
  /** Rückfrage beim Zugende, wenn noch Aktionen bezahlbar sind */
  confirmEnd: boolean
}
const KEY = 'eurolity-prefs'
const defaults = (): Prefs => ({
  music: 25,
  effects: 60,
  graphics: typeof innerWidth !== 'undefined' && innerWidth < 760 ? 'low' : 'medium',
  botSpeed: 'normal',
  mood: 'day',
  grid: 'normal',
  territory: 'normal',
  confirmEnd: false,
  reduceMotion: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
})
export function loadPrefs(): Prefs {
  try {
    return { ...defaults(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }
  } catch {
    return defaults()
  }
}
export function usePrefs() {
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs)
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs))
    } catch {
      /* privater Modus */
    }
    document.documentElement.classList.toggle('reduce', prefs.reduceMotion)
    volumes.music = prefs.music
    volumes.effects = prefs.effects
  }, [prefs])
  return [prefs, setPrefs] as const
}

// ------------------------------------------------------------------ Klang (WebAudio, ohne Audiodateien)
const volumes = { music: 25, effects: 60 }
let ctx: AudioContext | undefined
export function unlockSound() {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined)
  } catch {
    /* kein Audio */
  }
}
function tone(freq: number, at: number, len: number, vol: number, type: OscillatorType = 'sine') {
  if (!ctx || ctx.state !== 'running' || vol <= 0) return
  const t = ctx.currentTime + at
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.value = freq
  g.gain.setValueAtTime(0.00001, t)
  g.gain.exponentialRampToValueAtTime(Math.max(0.00002, vol), t + Math.min(0.03, len / 4))
  g.gain.exponentialRampToValueAtTime(0.00001, t + len)
  o.connect(g)
  g.connect(ctx.destination)
  o.start(t)
  o.stop(t + len + 0.02)
}
export type Cue = 'turn' | 'click' | 'build' | 'income' | 'right' | 'wrong' | 'spin' | 'bad' | 'trade' | 'invest' | 'end' | 'tick'
export function play(cue: Cue) {
  const v = volumes.effects / 100
  if (!v) return
  const k = v * 0.09
  switch (cue) {
    case 'click':
      return tone(660, 0, 0.06, k * 0.5, 'triangle')
    case 'tick':
      return tone(1200, 0, 0.03, k * 0.3, 'square')
    case 'spin':
      for (let i = 0; i < 14; i++) tone(900 - i * 20, i * 0.06 + i * i * 0.008, 0.03, k * 0.5, 'triangle')
      return
    case 'turn':
      return [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.35, k, 'triangle'))
    case 'build':
      return [196, 294, 392].forEach((f, i) => tone(f, i * 0.07, 0.3, k, 'triangle'))
    case 'income':
      return [784, 988].forEach((f, i) => tone(f, i * 0.06, 0.2, k * 0.8, 'sine'))
    case 'right':
      return [523, 784].forEach((f, i) => tone(f, i * 0.1, 0.35, k, 'sine'))
    case 'wrong':
      return [311, 233].forEach((f, i) => tone(f, i * 0.12, 0.35, k, 'triangle'))
    case 'bad':
      return [196, 185, 147].forEach((f, i) => tone(f, i * 0.1, 0.4, k, 'sawtooth'))
    case 'trade':
      return [440, 554].forEach((f, i) => tone(f, i * 0.08, 0.25, k, 'triangle'))
    case 'invest':
      return [392, 494, 587, 784].forEach((f, i) => tone(f, i * 0.1, 0.6, k, 'triangle'))
    case 'end':
      return [262, 330, 392, 523, 659].forEach((f, i) => tone(f, i * 0.14, 0.9, k, 'triangle'))
  }
}
/** Leise, ruhige Hintergrundmusik aus Akkorden. */
export function useMusic(active: boolean, volume: number) {
  useEffect(() => {
    if (!active || !volume) return
    let beat = 0
    const chords = [
      [146.83, 220, 293.66],
      [130.81, 196, 261.63],
      [174.61, 220, 261.63],
      [164.81, 196, 246.94],
    ]
    const timer = setInterval(() => {
      const c = chords[beat++ % chords.length]
      c.forEach((f, i) => tone(f, i * 0.4, 4, (volume / 100) * 0.018))
    }, 4500)
    return () => clearInterval(timer)
  }, [active, volume])
}
