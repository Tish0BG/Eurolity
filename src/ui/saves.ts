/**
 * Spielstände: automatische Sicherung im Browser und Export als Datei.
 * Gespeichert werden Konfiguration, Seed und alle Aktionen; beim Laden wird die Partie
 * wiederholt und mit dem gespeicherten Zustand verglichen. Effekte werden dadurch nie doppelt ausgeführt.
 * Alte Spielstände (früheres Spiel EUROPA, Vorabversionen von EUROLITY mit den Regelversionen 1 bis 3) werden erkannt und nur noch zum Export angeboten.
 */
import { deserializeGame, serializeGame } from '../core/rules'
import type { GameAction, GameState } from '../core/model'

const AUTO = 'eurolity-autosave-4'
/** Autosaves der Vorabversionen (Regelversionen 1 bis 3): nur noch Export */
const AUTO_OLD = ['eurolity-autosave', 'eurolity-autosave-2', 'eurolity-autosave-3']

export interface Session {
  state: GameState
  actions: GameAction[]
}
export function autosave(s: Session) {
  try {
    localStorage.setItem(AUTO, serializeGame(s.state, s.actions))
  } catch {
    /* Speicher voll oder privat */
  }
}
export function clearAutosave() {
  localStorage.removeItem(AUTO)
}
export function savedInfo(): { round: number; pass: number; players: number; ended: boolean; name: string } | null {
  try {
    const raw = localStorage.getItem(AUTO)
    if (!raw) return null
    const d = JSON.parse(raw)
    if (d.format !== 'EUROLITY') return null
    return { round: d.state.round, pass: d.state.pass ?? 1, players: d.state.players.length, ended: d.state.phase === 'end', name: d.state.players.find((p: { bot: boolean }) => !p.bot)?.name ?? '' }
  } catch {
    return null
  }
}
export function loadAutosave(): Session {
  const raw = localStorage.getItem(AUTO)
  if (!raw) throw new Error('Es gibt keinen gespeicherten Spielstand.')
  return deserializeGame(raw)
}
export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function exportSession(s: Session) {
  download(`eurolity-runde-${s.state.round}.json`, serializeGame(s.state, s.actions))
}
export async function importFile(file: File): Promise<Session> {
  return deserializeGame(await file.text())
}

/** Alte Spielstände: früheres Spiel (Schlüssel „europa-…“) und Vorabversionen von EUROLITY. */
export function legacySaves(): { key: string; size: number }[] {
  const out: { key: string; size: number }[] = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)!
      if ((key.startsWith('europa-') && key !== 'europa-prefs') || AUTO_OLD.includes(key)) out.push({ key, size: (localStorage.getItem(key) ?? '').length })
    }
  } catch {
    /* kein Zugriff */
  }
  return out.sort((a, b) => a.key.localeCompare(b.key))
}
export function exportLegacy() {
  const all: Record<string, unknown> = {}
  for (const { key } of legacySaves()) {
    const raw = localStorage.getItem(key)
    try {
      all[key] = JSON.parse(raw ?? 'null')
    } catch {
      all[key] = raw
    }
  }
  download('eurolity-alte-spielstaende.json', JSON.stringify({ hinweis: 'Alte Spielstände (EUROPA und Vorabversionen von EUROLITY). EUROLITY 1.0 kann sie nicht fortsetzen.', spielstaende: all }, null, 1))
}
