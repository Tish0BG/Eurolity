/** Darstellung der Präsentationswarteschlange: große Bestätigungsfenster und Zug-/Erfolgsbanner. */
import { useEffect, useRef } from 'react'
import { RES } from '../core/balance'
import { colorHex, type GameState } from '../core/model'
import { Avatar, ResAmount } from '../ui/brand'
import { Emblem } from '../ui/emblems'
import type { Presentation } from './presentation'

export function PresentationLayer({ p, ready, onAck, s }: { p: Presentation | null; ready: boolean; onAck: () => void; s: GameState }) {
  const btn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (p?.needsAck && ready) btn.current?.focus()
  }, [p, ready])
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
  return (
    <div className={'pres-banner ' + p.kind + ' ' + p.tone} role="status" key={p.id} style={{ ['--dur' as string]: p.minMs + 'ms', ...(actor ? { ['--c' as string]: colorHex[actor.color] } : {}) }}>
      <div className="pres-banner-card">
        {actor && (p.kind === 'turnOther' || p.kind === 'skipOther') && <Avatar i={actor.avatar} color={colorHex[actor.color]} size={34} />}
        {actor && p.kind === 'turnMine' && (
          <span className="pres-turn-face">
            <Avatar i={actor.avatar} color={colorHex[actor.color]} size={72} />
          </span>
        )}
        <div>
          <b>{p.title}</b>
          {p.text && <small>{p.text}</small>}
        </div>
        {amount}
      </div>
    </div>
  )
}
