import type { GameState } from '../engine/model'
import { serializeGame } from '../engine/rules'
type Slot = { date: string; name: string; round: number; json: string }
export const key = (id: string) => 'europa-v1-' + id
export function loadSlot(id: string): Slot | null {
  try {
    const raw = localStorage.getItem(key(id))
    if (!raw) return null
    const slot = JSON.parse(raw)
    return slot && typeof slot.json === 'string' ? slot : null
  } catch {
    return null
  }
}
export function saveSlot(id: string, s: GameState) {
  localStorage.setItem(
    key(id),
    JSON.stringify({
      name: s.players.map((p) => p.name).join(' · '),
      round: s.round,
      date: new Date().toISOString(),
      json: serializeGame(s),
    })
  )
}
