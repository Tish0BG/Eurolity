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
  grid: 'subtle',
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
export type Cue = 'turn' | 'click' | 'build' | 'income' | 'right' | 'wrong' | 'spin' | 'bad' | 'trade' | 'invest' | 'end' | 'tick' | 'robbed' | 'sabotage' | 'epoch'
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
    case 'robbed':
      // schnelle absteigende Münzklänge
      return [1318, 1175, 988, 784].forEach((f, i) => tone(f, i * 0.07, 0.12, k * 0.7, 'square'))
    case 'sabotage':
      // dumpfer Schlag mit Nachhall
      tone(70, 0, 0.6, k * 1.4, 'sawtooth')
      return [110, 98].forEach((f, i) => tone(f, 0.08 + i * 0.12, 0.5, k * 0.8, 'triangle'))
    case 'epoch':
      return [392, 523, 659, 784].forEach((f, i) => tone(f, i * 0.18, 1.2, k * 0.7, 'sine'))
    case 'end':
      return [262, 330, 392, 523, 659].forEach((f, i) => tone(f, i * 0.14, 0.9, k, 'triangle'))
  }
}
/**
 * Generative Hintergrundmusik (WebAudio, ohne Audiodateien): Streicherfläche (gefilterte Sägezähne mit
 * langsamem Einsatz) und ein klavierähnliches Arpeggio (Dreieck mit schnellem Abklingen).
 * Jede Epoche hat eine eigene Akkordfolge; im Menü klingt die Folge der ersten Epoche.
 */
let musicEpoch = 0
export function setMusicEpoch(n: number) {
  musicEpoch = Math.max(0, Math.min(4, n))
}
const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12)
/** Akkorde als MIDI-Noten (Grundton, Terz, Quinte, Farbton) je Epoche. */
const PROGRESSIONS: number[][][] = [
  // 1945–1956: ruhig, Moll, Wiederaufbau
  [[50, 57, 62, 65], [46, 53, 58, 62], [48, 55, 60, 64], [45, 52, 57, 61]],
  // 1957–1972: Aufbruch, Dur
  [[48, 55, 60, 64], [45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59]],
  // 1973–1988: nachdenklich, mit Septimen
  [[45, 52, 55, 60], [41, 48, 52, 57], [43, 50, 53, 59], [40, 47, 52, 55]],
  // 1989–2004: offen, hell
  [[43, 50, 55, 59], [47, 54, 59, 62], [48, 55, 60, 64], [50, 57, 62, 66]],
  // ab 2005: weit, schwebend
  [[48, 55, 62, 64], [44, 51, 58, 60], [46, 53, 60, 62], [43, 50, 57, 62]],
]
function pad(freq: number, at: number, len: number, vol: number) {
  if (!ctx || ctx.state !== 'running' || vol <= 0) return
  const t = ctx.currentTime + at
  const f = ctx.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.value = 900
  f.Q.value = 0.4
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.00001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + len * 0.35)
  g.gain.exponentialRampToValueAtTime(0.00001, t + len)
  f.connect(g)
  g.connect(ctx.destination)
  for (const d of [-6, 6]) {
    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.value = freq
    o.detune.value = d
    o.connect(f)
    o.start(t)
    o.stop(t + len + 0.05)
  }
}
function piano(freq: number, at: number, vol: number) {
  if (!ctx || ctx.state !== 'running' || vol <= 0) return
  const t = ctx.currentTime + at
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.00001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012)
  g.gain.exponentialRampToValueAtTime(vol * 0.3, t + 0.4)
  g.gain.exponentialRampToValueAtTime(0.00001, t + 2.4)
  g.connect(ctx.destination)
  for (const [mul, v] of [
    [1, 1],
    [2, 0.25],
    [3, 0.08],
  ]) {
    const o = ctx.createOscillator()
    o.type = mul === 1 ? 'triangle' : 'sine'
    o.frequency.value = freq * mul
    const og = ctx.createGain()
    og.gain.value = v
    o.connect(og)
    og.connect(g)
    o.start(t)
    o.stop(t + 2.5)
  }
}
export function useMusic(active: boolean, volume: number) {
  useEffect(() => {
    if (!active || !volume) return
    let bar = 0
    // fester Startwert für das Arpeggio-Muster, damit die Musik ruhig und wiedererkennbar bleibt
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    const BAR = 4.8
    const playBar = () => {
      const v = volume / 100
      const chord = PROGRESSIONS[musicEpoch][bar++ % 4]
      chord.slice(0, 3).forEach((n) => pad(midi(n), 0, BAR + 0.8, v * 0.012))
      const steps = 6
      for (let i = 0; i < steps; i++) {
        if (rnd() < 0.3) continue
        const n = chord[Math.floor(rnd() * chord.length)] + 12 + (rnd() < 0.25 ? 12 : 0)
        piano(midi(n), (i * BAR) / steps + rnd() * 0.05, v * 0.03)
      }
    }
    playBar()
    const timer = setInterval(playBar, BAR * 1000)
    return () => clearInterval(timer)
  }, [active, volume])
}
