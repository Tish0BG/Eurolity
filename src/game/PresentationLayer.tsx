/** Darstellung der Präsentationswarteschlange: große Bestätigungsfenster und Meldungen in der Bildmitte (mit Klang). */
import { useEffect, useRef } from 'react'
import { Castle, Coins, Compass, Home, Landmark, PauseCircle, RotateCw, ScrollText } from 'lucide-react'
import { RES } from '../core/balance'
import { colorHex, type GameState } from '../core/model'
import { Avatar, ResAmount } from '../ui/brand'
import { Emblem } from '../ui/emblems'
import { play, type Cue } from '../ui/settings'
import type { Presentation, PresKind } from './presentation'

/** Klang beim Erscheinen; Bau-, Raub- und Sabotageklänge spielen schon bei der Aktion selbst */
const CUE: Partial<Record<PresKind, Cue>> = { turnMine: 'turn', turnOther: 'turnOther', questionIntro: 'question', pass: 'pass', skipOther: 'skip', bonus: 'income' }

function icon(p: Presentation) {
  switch (p.kind) {
    case 'questionIntro':
      return <ScrollText size={30} strokeWidth={1.6} />
    case 'pass':
      return <RotateCw size={30} strokeWidth={1.6} />
    case 'landmark':
      return <Landmark size={30} strokeWidth={1.6} />
    case 'city':
      return p.kicker === 'Neue Stadt' ? <Castle size={30} strokeWidth={1.6} /> : <Home size={30} strokeWidth={1.6} />
    case 'bonus':
      return <Compass size={30} strokeWidth={1.6} />
    case 'robbed':
      return <Coins size={30} strokeWidth={1.6} />
    case 'skipOther':
      return <PauseCircle size={30} strokeWidth={1.6} />
    default:
      return null
  }
}

export function PresentationLayer({ p, ready, onAck, s }: { p: Presentation | null; ready: boolean; onAck: () => void; s: GameState }) {
  const btn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (p?.needsAck && ready) btn.current?.focus()
  }, [p, ready])
  useEffect(() => {
    const c = p && CUE[p.kind]
    if (c) play(c)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p?.id])
  if (!p) return null
  const actor = p.actor !== undefined ? s.players[p.actor] : null
  const amount = p.amount && RES.some((r) => p.amount![r] > 0) && (
    <div className="pres-amount">
      {RES.filter((r) => p.amount![r] > 0).map((r) => (
        <ResAmount key={r} r={r} n={p.amount![r]} size={26} />
      ))}
    </div>
  )
  if (p.needsAck)
    return (
      <div className="dialog-layer pres-layer">
        <section className={'dialog pres-critical ' + p.kind} role="alertdialog" aria-modal="true" aria-label={p.title} key={p.id}>
          {actor && (
            <div className="pres-actor" style={{ ['--c' as string]: colorHex[actor.color] }}>
              <span className="face">
                <Avatar i={actor.avatar} color={colorHex[actor.color]} size={64} />
                <Emblem id={actor.emblem ?? actor.id} color={colorHex[actor.color]} size={26} />
              </span>
              <b>{actor.name}</b>
            </div>
          )}
          <h2>{p.title}</h2>
          <p>{p.text}</p>
          {amount}
          <button ref={btn} className="btn primary" disabled={!ready} onClick={onAck}>
            Verstanden
          </button>
        </section>
      </div>
    )
  const face = actor && (p.kind === 'turnMine' || p.kind === 'turnOther' || p.kind === 'skipOther')
  const sym = !face && icon(p)
  return (
    <div className={'pres-banner ' + p.kind + ' ' + p.tone} role="status" aria-live="polite" key={p.id} style={{ ['--dur' as string]: p.minMs + 'ms', ...(actor ? { ['--c' as string]: colorHex[actor.color] } : {}) }}>
      <div className="pres-banner-card">
        {face && (
          <span className="pres-face">
            <Avatar i={actor.avatar} color={colorHex[actor.color]} size={p.kind === 'turnMine' ? 88 : 68} />
          </span>
        )}
        {sym && <span className="pres-symbol">{sym}</span>}
        {p.kicker && <span className="pres-kicker">{p.kicker}</span>}
        <b className="pres-title">{p.title}</b>
        {p.text && <small className="pres-text">{p.text}</small>}
        {amount}
        <i className="pres-progress" aria-hidden="true" />
      </div>
    </div>
  )
}
