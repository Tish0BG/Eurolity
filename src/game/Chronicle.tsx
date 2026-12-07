/**
 * Chronik der Partie: nach Zügen gruppiert (neuester Zug oben, innerhalb des Zuges in zeitlicher Folge),
 * mit Symbol je Ereignis, Farbe der Delegation und Filter.
 */
import { useMemo, useState } from 'react'
import {
  ArrowLeftRight,
  Ban,
  Bomb,
  Building2,
  Coins,
  Compass as CompassIcon,
  Flag,
  Gift,
  Home,
  Landmark,
  MapPin,
  PauseCircle,
  Repeat,
  Route,
  Swords,
  X,
  type LucideIcon,
} from 'lucide-react'
import { colorHex, type GameState, type LogEntry } from '../core/model'
import { Avatar } from '../ui/brand'
import type { Message } from './text'

export type ChronicleItem = Message & { id: number; kind: LogEntry['kind']; p: number | null; round: number; pass: number }

const ICON: Partial<Record<LogEntry['kind'], LucideIcon>> = {
  pick: MapPin,
  income: Coins,
  spin: CompassIcon,
  bonus: Gift,
  rob: Swords,
  sabotage: Bomb,
  noTarget: Ban,
  skipTurn: PauseCircle,
  road: Route,
  settle: Home,
  upgrade: Building2,
  invest: Landmark,
  offer: ArrowLeftRight,
  trade: ArrowLeftRight,
  decline: ArrowLeftRight,
  market: ArrowLeftRight,
  pass: Repeat,
  gameEnd: Flag,
}
type Filter = 'alle' | 'ich' | 'bauen' | 'handel' | 'kompass'
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'alle', label: 'Alles' },
  { id: 'ich', label: 'Ich' },
  { id: 'bauen', label: 'Bauen' },
  { id: 'handel', label: 'Handel' },
  { id: 'kompass', label: 'Kompass' },
]
const GROUP: Record<Exclude<Filter, 'alle' | 'ich'>, LogEntry['kind'][]> = {
  bauen: ['road', 'settle', 'upgrade', 'invest', 'pick'],
  handel: ['offer', 'trade', 'decline', 'market'],
  kompass: ['spin', 'bonus', 'rob', 'sabotage', 'noTarget', 'skipTurn'],
}

/** Wer ein Ereignis ausgelöst hat (für Farbe und Filter „Ich“). */
export function actorOfEntry(e: LogEntry): number | null {
  if ('p' in e) return e.p
  if ('from' in e) return e.from
  if ('by' in e) return e.by
  return null
}

interface Segment {
  key: string
  p: number | null
  round: number
  pass: number
  items: ChronicleItem[]
}

export function ChroniclePanel({ items, s, me, onClose }: { items: ChronicleItem[]; s: GameState; me: number; onClose: () => void }) {
  const [filter, setFilter] = useState<Filter>('alle')
  const segments = useMemo(() => {
    const segs: Segment[] = []
    let cur: Segment = { key: 'start', p: null, round: 1, pass: 1, items: [] }
    for (const it of items) {
      if (it.kind === 'turn') {
        if (cur.items.length || cur.p !== null) segs.push(cur)
        cur = { key: 't' + it.id, p: it.p, round: it.round, pass: it.pass, items: [] }
        continue
      }
      cur.items.push(it)
    }
    if (cur.items.length || cur.p !== null) segs.push(cur)
    const keep = (it: ChronicleItem) =>
      filter === 'alle' ? true : filter === 'ich' ? it.mine || it.p === me : GROUP[filter].includes(it.kind)
    return segs
      .map((sg) => ({ ...sg, items: sg.items.filter(keep) }))
      .filter((sg) => sg.items.length || filter === 'alle')
      .reverse()
  }, [items, filter, me])

  let lastHead = ''
  return (
    <aside className="panel chronicle" aria-label="Chronik">
      <header>
        <h3>Chronik</h3>
        <button className="icon" aria-label="Schließen" onClick={onClose}>
          <X size={18} />
        </button>
      </header>
      <div className="chron-filter" role="tablist" aria-label="Filter">
        {FILTERS.map((f) => (
          <button key={f.id} role="tab" aria-selected={filter === f.id} className={filter === f.id ? 'on' : ''} onClick={() => setFilter(f.id)}>
            {f.label}
          </button>
        ))}
      </div>
      <div className="panel-body chron-body">
        {!segments.length && <p className="muted chron-empty">Noch keine Ereignisse.</p>}
        {segments.map((sg) => {
          const head = sg.p === null ? 'Vorbereitung' : `Epoche ${sg.round} · Runde ${sg.pass}`
          const showHead = head !== lastHead
          lastHead = head
          const pl = sg.p === null ? null : s.players[sg.p]
          return (
            <section key={sg.key} className="chron-seg">
              {showHead && <h4 className="chron-head">{head}</h4>}
              {pl && (
                <div className="chron-turn" style={{ ['--c' as string]: colorHex[pl.color] }}>
                  <Avatar i={pl.avatar} color={colorHex[pl.color]} size={26} />
                  <b>{sg.p === me ? 'Dein Zug' : `${pl.name} ist am Zug`}</b>
                </div>
              )}
              <ol>
                {sg.items.map((m) => {
                  const Icon = ICON[m.kind] ?? CompassIcon
                  const who = m.p === null ? null : s.players[m.p]
                  return (
                    <li key={m.id} className={'chron-item ' + m.tone + (m.mine ? ' mine' : '')} style={who ? { ['--c' as string]: colorHex[who.color] } : undefined}>
                      <span className="chron-icon" aria-hidden="true">
                        <Icon size={15} />
                      </span>
                      <span className="chron-text">{m.text}</span>
                    </li>
                  )
                })}
              </ol>
            </section>
          )
        })}
      </div>
    </aside>
  )
}
