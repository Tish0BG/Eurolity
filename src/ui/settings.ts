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
/** Gemeinsame Kette: Effekte und Musik → Kompressor → Lautsprecher; dazu ein leiser Hall (ConvolverNode mit erzeugtem Nachhall). */
let fxBus: GainNode | undefined
let musicBus: GainNode | undefined
let verbSend: GainNode | undefined
let noiseBuf: AudioBuffer | undefined
function setupBus(c: AudioContext) {
  const comp = c.createDynamicsCompressor()
  comp.threshold.value = -16
  comp.knee.value = 12
  comp.ratio.value = 3.5
  comp.attack.value = 0.004
  comp.release.value = 0.2
  comp.connect(c.destination)
  // Nachhall: 1,8 s abklingendes Rauschen, Stereo leicht verschieden
  const len = Math.floor(c.sampleRate * 1.8)
  const ir = c.createBuffer(2, len, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2)
  }
  const verb = c.createConvolver()
  verb.buffer = ir
  const wet = c.createGain()
  wet.gain.value = 0.22
  verb.connect(wet)
  wet.connect(comp)
  verbSend = c.createGain()
  verbSend.connect(verb)
  fxBus = c.createGain()
  fxBus.connect(comp)
  fxBus.connect(verbSend)
  musicBus = c.createGain()
  musicBus.connect(comp)
  musicBus.connect(verbSend)
  noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate)
  const n = noiseBuf.getChannelData(0)
  for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1
}
export function unlockSound() {
  try {
    if (!ctx) {
      ctx = new AudioContext()
      setupBus(ctx)
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined)
  } catch {
    /* kein Audio */
  }
}
const live = () => !!ctx && ctx.state === 'running' && !!fxBus
/** Hüllkurve: schneller Anstieg, exponentielles Abklingen */
function env(g: GainNode, t: number, vol: number, attack: number, len: number) {
  g.gain.setValueAtTime(0.00001, t)
  g.gain.exponentialRampToValueAtTime(Math.max(0.00002, vol), t + attack)
  g.gain.exponentialRampToValueAtTime(0.00001, t + len)
}
interface Voice {
  freq: number
  at?: number
  len?: number
  vol: number
  type?: OscillatorType
  attack?: number
  /** Gleiten zur Zielfrequenz */
  to?: number
  /** Tiefpass, der sich mit der Hüllkurve öffnet (Blech) */
  cutoff?: number
  detune?: number
  out?: AudioNode
}
function voice({ freq, at = 0, len = 0.3, vol, type = 'sine', attack = 0.008, to, cutoff, detune = 0, out }: Voice) {
  if (!live() || vol <= 0) return
  const c = ctx!
  const t = c.currentTime + at
  const o = c.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + len * 0.8)
  o.detune.value = detune
  const g = c.createGain()
  env(g, t, vol, attack, len)
  let node: AudioNode = o
  if (cutoff) {
    const f = c.createBiquadFilter()
    f.type = 'lowpass'
    f.Q.value = 0.8
    f.frequency.setValueAtTime(cutoff * 0.35, t)
    f.frequency.exponentialRampToValueAtTime(cutoff, t + Math.min(0.12, len / 3))
    f.frequency.exponentialRampToValueAtTime(cutoff * 0.5, t + len)
    o.connect(f)
    node = f
  }
  node.connect(g)
  g.connect(out ?? fxBus!)
  o.start(t)
  o.stop(t + len + 0.05)
}
/** gefiltertes Rauschen: Klicks, Holz, Schläge, Wind */
function noise({ at = 0, len = 0.05, vol, type = 'bandpass', freq = 2000, q = 1, to }: { at?: number; len?: number; vol: number; type?: BiquadFilterType; freq?: number; q?: number; to?: number }) {
  if (!live() || vol <= 0 || !noiseBuf) return
  const c = ctx!
  const t = c.currentTime + at
  const src = c.createBufferSource()
  src.buffer = noiseBuf
  const f = c.createBiquadFilter()
  f.type = type
  f.frequency.setValueAtTime(freq, t)
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + len)
  f.Q.value = q
  const g = c.createGain()
  env(g, t, vol, 0.002, len)
  src.connect(f)
  f.connect(g)
  g.connect(fxBus!)
  src.start(t, Math.random() * 0.5)
  src.stop(t + len + 0.05)
}
/** Glocke: unharmonische Teiltöne mit langem Abklingen */
function bell(freq: number, at: number, vol: number, len = 1.6) {
  ;[
    [1, 1],
    [2.01, 0.45],
    [2.76, 0.3],
    [4.07, 0.16],
    [5.4, 0.08],
  ].forEach(([m, v], i) => voice({ freq: freq * m, at, len: len / (1 + i * 0.6), vol: vol * v, attack: 0.003 }))
}
/** Blech: zwei leicht verstimmte Sägezähne, Filter öffnet sich */
function brass(freq: number, at: number, len: number, vol: number) {
  for (const d of [-7, 7]) voice({ freq, at, len, vol: vol * 0.5, type: 'sawtooth', attack: 0.04, cutoff: Math.min(5200, freq * 6), detune: d })
  voice({ freq: freq / 2, at, len, vol: vol * 0.25, type: 'triangle', attack: 0.05 })
}
/** Holzblock (Uhr) */
function wood(freq: number, at: number, vol: number) {
  voice({ freq, at, len: 0.07, vol, attack: 0.001 })
  voice({ freq: freq * 2.3, at, len: 0.03, vol: vol * 0.35, attack: 0.001 })
  noise({ at, len: 0.025, vol: vol * 0.6, freq: freq * 2.2, q: 6 })
}
export type Cue =
  | 'turn'
  | 'turnOther'
  | 'question'
  | 'clockTick'
  | 'clockTock'
  | 'clockUrgent'
  | 'timeUp'
  | 'pass'
  | 'skip'
  | 'click'
  | 'build'
  | 'city'
  | 'income'
  | 'right'
  | 'wrong'
  | 'spin'
  | 'bad'
  | 'trade'
  | 'invest'
  | 'end'
  | 'tick'
  | 'robbed'
  | 'sabotage'
  | 'epoch'
const N = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5, G6: 1568 }
export function play(cue: Cue) {
  const v = volumes.effects / 100
  if (!v || !live()) return
  const k = v * 0.16
  switch (cue) {
    case 'click':
      noise({ len: 0.018, vol: k * 0.5, freq: 3400, q: 3 })
      return voice({ freq: 1180, len: 0.05, vol: k * 0.18, attack: 0.002 })
    case 'tick':
      // Ratsche des Kompasses
      noise({ len: 0.016, vol: k * 0.55, freq: 2600, q: 7 })
      return voice({ freq: 1900, len: 0.012, vol: k * 0.12, type: 'triangle', attack: 0.001 })
    case 'spin':
      // Anschwung: Luftzug
      return noise({ len: 0.5, vol: k * 0.35, freq: 500, to: 2400, q: 0.9 })
    case 'clockTick':
      return wood(1250, 0, k * 0.55)
    case 'clockTock':
      return wood(940, 0, k * 0.5)
    case 'clockUrgent':
      wood(1500, 0, k * 0.8)
      return voice({ freq: 1500, len: 0.12, vol: k * 0.12, type: 'triangle', attack: 0.002 })
    case 'timeUp':
      ;[N.A4, N.F4].forEach((f, i) => voice({ freq: f, at: i * 0.16, len: 0.35, vol: k * 0.5, type: 'square', cutoff: 2200 }))
      return
    case 'turn':
      // kleine Fanfare
      brass(N.G4, 0, 0.18, k * 0.7)
      brass(N.C5, 0.13, 0.18, k * 0.7)
      brass(N.E5, 0.26, 0.18, k * 0.75)
      brass(N.G5, 0.39, 0.75, k * 0.85)
      return bell(N.G6, 0.4, k * 0.12, 1.2)
    case 'turnOther':
      bell(N.E5, 0, k * 0.32, 1.4)
      return bell(N.A5, 0.12, k * 0.22, 1.6)
    case 'question':
      // Gong: tiefer Glockenschlag mit Schimmer
      bell(N.C4 / 2, 0, k * 0.7, 2.6)
      voice({ freq: N.C4 / 4, len: 1.6, vol: k * 0.5, attack: 0.01 })
      return bell(N.G5, 0.02, k * 0.08, 1.8)
    case 'pass':
      bell(N.G5, 0, k * 0.28, 1.2)
      return bell(N.C6, 0.16, k * 0.28, 1.6)
    case 'skip':
      ;[N.E4, N.C4].forEach((f, i) => voice({ freq: f, at: i * 0.14, len: 0.4, vol: k * 0.45, type: 'triangle', cutoff: 1200 }))
      return
    case 'build':
      // zwei Hammerschläge auf Holz, dann ein heller Ton
      ;[0, 0.12].forEach((t) => {
        voice({ freq: 190, to: 120, at: t, len: 0.14, vol: k * 0.8, attack: 0.002 })
        noise({ at: t, len: 0.05, vol: k * 0.6, type: 'lowpass', freq: 900 })
      })
      return bell(N.C6, 0.26, k * 0.12, 0.9)
    case 'city':
      play('build')
      ;[N.C5, N.E5, N.G5].forEach((f, i) => bell(f, 0.3 + i * 0.08, k * 0.18, 1.3))
      return
    case 'income':
      ;[N.E6, N.G6].forEach((f, i) => bell(f, i * 0.07, k * 0.12, 0.6))
      return
    case 'right':
      ;[N.C5, N.E5, N.G5, N.C6].forEach((f, i) => bell(f, i * 0.07, k * 0.3, 1.2))
      return voice({ freq: N.C4, len: 0.6, vol: k * 0.25, type: 'triangle' })
    case 'wrong':
      voice({ freq: 220, to: 150, len: 0.45, vol: k * 0.55, type: 'sawtooth', cutoff: 900 })
      return voice({ freq: 165, to: 110, at: 0.12, len: 0.5, vol: k * 0.45, type: 'sawtooth', cutoff: 700 })
    case 'bad':
      ;[N.C4 / 2, (N.C4 / 2) * 1.19, (N.C4 / 2) * 1.5].forEach((f) => voice({ freq: f, len: 0.8, vol: k * 0.3, type: 'sawtooth', attack: 0.03, cutoff: 800 }))
      return
    case 'trade':
      ;[N.A4, N.D5].forEach((f, i) => voice({ freq: f, at: i * 0.08, len: 0.3, vol: k * 0.4, type: 'triangle', attack: 0.003 }))
      return bell(N.A5, 0.16, k * 0.1, 0.7)
    case 'invest':
      ;[N.C5, N.E5, N.G5, N.C6, N.E6].forEach((f, i) => bell(f, i * 0.09, k * 0.24, 2))
      return brass(N.C4, 0, 1.1, k * 0.3)
    case 'robbed':
      ;[N.G6, N.E6, N.C6, N.G5].forEach((f, i) => bell(f, i * 0.07, k * 0.14, 0.4))
      return
    case 'sabotage':
      voice({ freq: 90, to: 38, len: 0.7, vol: k * 1.2, attack: 0.002 })
      noise({ len: 0.35, vol: k * 0.8, type: 'lowpass', freq: 600, to: 120 })
      return voice({ freq: 140, to: 70, at: 0.06, len: 0.5, vol: k * 0.4, type: 'triangle' })
    case 'epoch':
      // Akkord schwillt an, Glocken darüber
      ;[N.C4, N.G4, N.E5].forEach((f) => brass(f, 0, 1.8, k * 0.35))
      ;[N.G5, N.C6, N.E6].forEach((f, i) => bell(f, 0.35 + i * 0.16, k * 0.16, 2))
      return
    case 'end':
      // feierliche Kadenz IV – V – I
      ;[
        [N.F4, N.A4, N.C5],
        [N.G4, N.B4, N.D5],
        [N.C4 * 2, N.E5, N.G5],
      ].forEach((ch, i) => ch.forEach((f) => brass(f, i * 0.42, i === 2 ? 1.8 : 0.45, k * 0.33)))
      ;[N.C6, N.E6, N.G6].forEach((f, i) => bell(f, 0.9 + i * 0.12, k * 0.14, 2.2))
      return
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
const globalCtx = () => ctx!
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
  if (!live() || vol <= 0) return
  const ctx = globalCtx()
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
  g.connect(musicBus!)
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
  if (!live() || vol <= 0) return
  const ctx = globalCtx()
  const t = ctx.currentTime + at
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.00001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012)
  g.gain.exponentialRampToValueAtTime(vol * 0.3, t + 0.4)
  g.gain.exponentialRampToValueAtTime(0.00001, t + 2.4)
  g.connect(musicBus!)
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
