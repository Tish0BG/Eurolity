/** Deutsche Meldungen zu Ereignissen der Partie (nur Darstellung, keine Regeln). */
import { resName, RES, sectorName, type Res, type Stock } from '../core/balance'
import { capitalById, linkById } from '../core/map'
import type { GameState, LogEntry } from '../core/model'
import { landmarkById } from '../data/landmarks'

export type Tone = 'info' | 'good' | 'bad' | 'turn' | 'trade'
export interface Message {
  text: string
  tone: Tone
  city?: string
  /** betrifft die eigene Delegation */
  mine?: boolean
}

export function amount(x: Partial<Stock>, joiner = ', ') {
  const parts = RES.filter((r) => (x[r] ?? 0) > 0).map((r) => `${x[r]} ${resName[r]}`)
  return parts.length ? parts.join(joiner) : 'nichts'
}
export const cityName = (id: string) => capitalById.get(id)?.name ?? id
export const linkName = (id: string) => {
  const l = linkById.get(id)
  return l ? `${cityName(l.a)}–${cityName(l.b)}` : id
}
const levelName = (n: number) => (n === 3 ? 'Metropole' : n === 2 ? 'Stadt' : 'Siedlung')

/** Satzbausteine: „Du baust“ / „Clara baut“. */
function who(s: GameState, p: number, me: number, du: string, er: string) {
  return p === me ? `Du ${du}` : `${s.players[p].name} ${er}`
}

export function describe(s: GameState, e: LogEntry, me: number): Message | null {
  switch (e.kind) {
    case 'pick':
      return { text: `${who(s, e.p, me, 'beginnst', 'beginnt')} in ${cityName(e.city)}.`, tone: 'info', city: e.city, mine: e.p === me }
    case 'epoch':
      return null
    case 'turn':
      return e.p === me ? { text: 'Du bist am Zug!', tone: 'turn', mine: true } : { text: `${s.players[e.p].name} ist am Zug.`, tone: 'turn' }
    case 'income': {
      const sum = e.total.K + e.total.I + e.total.W
      if (!sum) return null
      return { text: `${who(s, e.p, me, 'erhältst', 'erhält')} Einnahmen: ${amount(e.total)}.`, tone: 'good', mine: e.p === me }
    }
    case 'question':
      return null
    case 'spin':
      return { text: `Europakompass: ${sectorName[e.sector]} für ${e.p === me ? 'dich' : s.players[e.p].name}.`, tone: e.sector === 'sabotage' || e.sector === 'raub' || e.sector === 'aussetzen' ? 'bad' : 'info', mine: e.p === me }
    case 'bonus':
      return { text: `${who(s, e.p, me, 'erhältst', 'erhält')} ${amount(e.gain)}.`, tone: 'good', mine: e.p === me }
    case 'rob':
      if (e.target === me) return { text: `${s.players[e.p].name} nimmt dir ${amount(e.take)}.`, tone: 'bad', mine: true }
      return { text: `${who(s, e.p, me, 'nimmst', 'nimmt')} ${e.target === me ? 'dir' : s.players[e.target].name} ${amount(e.take)}.`, tone: e.p === me ? 'good' : 'info', mine: e.p === me }
    case 'sabotage': {
      const victim = e.target === me ? 'Deine Siedlung' : `Die Siedlung von ${s.players[e.target].name}`
      const by = e.p === me ? 'deine Sabotage' : `Sabotage durch ${s.players[e.p].name}`
      return e.repaired
        ? { text: `${victim} in ${cityName(e.city)} wurde durch ${by} beschädigt und für ${amount(e.cost)} repariert.`, tone: 'bad', city: e.city, mine: e.target === me }
        : { text: `${victim} in ${cityName(e.city)} ging durch ${by} verloren.`, tone: 'bad', city: e.city, mine: e.target === me }
    }
    case 'noTarget':
      return { text: `${sectorName[e.sector]}: Es gibt kein gültiges Ziel. Der Effekt entfällt.`, tone: 'info', mine: e.p === me }
    case 'skipTurn':
      return { text: `${e.p === me ? 'Du setzt' : s.players[e.p].name + ' setzt'} in diesem Zug aus.`, tone: 'bad', mine: e.p === me }
    case 'road':
      return { text: `${who(s, e.p, me, 'baust', 'baut')} eine Straße ${linkName(e.link)}.`, tone: 'info', mine: e.p === me, city: linkById.get(e.link)?.b }
    case 'settle':
      return { text: `${who(s, e.p, me, 'gründest', 'gründet')} eine Siedlung in ${cityName(e.city)}.`, tone: 'info', city: e.city, mine: e.p === me }
    case 'upgrade':
      return { text: `${who(s, e.p, me, 'baust', 'baut')} ${cityName(e.city)} zur ${levelName(e.level)} aus.`, tone: 'info', city: e.city, mine: e.p === me }
    case 'factory':
      return { text: `${who(s, e.p, me, 'errichtest', 'errichtet')} eine Industrieanlage in ${cityName(e.city)}.`, tone: 'info', city: e.city, mine: e.p === me }
    case 'institute':
      return { text: `${who(s, e.p, me, 'gründest', 'gründet')} ein Institut in ${cityName(e.city)}.`, tone: 'info', city: e.city, mine: e.p === me }
    case 'invest': {
      const l = landmarkById(e.landmark)
      return { text: `${who(s, e.p, me, 'förderst', 'fördert')} ${l?.name ?? e.landmark} (+${e.points} Europapunkte).`, tone: 'good', city: l?.city, mine: e.p === me }
    }
    case 'offer':
      if (e.to === me && !e.counter) return { text: `${s.players[e.from].name} bietet dir einen Handel an.`, tone: 'trade', mine: true }
      if (e.from === me && e.counter) return { text: `${s.players[e.to].name} macht dir einen Gegenvorschlag.`, tone: 'trade', mine: true }
      return null
    case 'trade':
      return {
        text: `Handel: ${e.from === me ? 'Du' : s.players[e.from].name} gibt ${amount(e.give)} und erhält ${amount(e.get)} von ${e.to === me ? 'dir' : s.players[e.to].name}.`.replace('Du gibt', 'Du gibst').replace('und erhält', e.from === me ? 'und erhältst' : 'und erhält'),
        tone: 'trade',
        mine: e.from === me || e.to === me,
      }
    case 'decline':
      return { text: `${e.by === me ? 'Du lehnst' : s.players[e.by].name + ' lehnt'} das Angebot ab.`, tone: 'trade', mine: true }
    case 'market':
      return { text: `${who(s, e.p, me, 'tauschst', 'tauscht')} am Markt ${e.amount} ${resName[e.give]} gegen 1 ${resName[e.get]}.`, tone: 'trade', mine: e.p === me }
    case 'end':
      return e.timeout && e.p === me ? { text: 'Deine Zugzeit ist abgelaufen.', tone: 'bad', mine: true } : null
    case 'timeUp':
      return { text: 'Die 20 Minuten sind vorbei. Die Partie wird gewertet.', tone: 'bad' }
    case 'gameEnd':
      return { text: 'Die Partie ist beendet.', tone: 'info' }
  }
}

export const resList = (x: Partial<Record<Res, number>>) => RES.filter((r) => (x[r] ?? 0) > 0).map((r) => ({ r, n: x[r]! }))
