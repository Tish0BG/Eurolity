import { orders } from '../data/orders'
import { specials } from '../data/specials'
import { roles } from '../data/roles'
import { orderProgress, roleOf } from '../engine/v4'
import { sectors, sectorWeights } from '../engine/tableRules'
import { colors, symbols, type GameState } from '../engine/model'

/** Öffentliche Aufträge, Spezialisierungen und Bauwerke der Regelversion 4. */
export function EuropePanel({
  s,
  help,
}: {
  s: GameState
  help: (chapter: string) => void
}) {
  const x = s.v4
  if (!x) return null
  const role = roleOf(s, 0)
  return (
    <div className="europe-panel">
      {x.modules.orders && (
        <section>
          <h3>Öffentliche Aufträge</h3>
          <p className="hint">
            Wer einen Auftrag zuerst erfüllt, erhält die Punkte sofort. Danach
            wird eine neue Karte aufgedeckt.
          </p>
          {x.orders.open.map((card, slot) => {
            const o = orders[card.id]
            const progress = s.players.map((p) => orderProgress(s, p, slot))
            return (
              <article className="order-card" key={card.id}>
                <header>
                  <i aria-hidden="true">{o.icon}</i>
                  <b>{o.title}</b>
                  <span className="goal-reward">+{o.points} EP</span>
                </header>
                <p>{o.text(card.target)}</p>
                {o.counts === 'since' && (
                  <small>Es zählt nur, was nach dem Aufdecken geschieht.</small>
                )}
                <ul className="order-progress">
                  {s.players.map((p, i) => (
                    <li key={p.id} className={i === 0 ? 'me' : ''}>
                      <span style={{ color: colors[p.color] }}>
                        {symbols[p.color]}
                      </span>{' '}
                      {i === 0 ? 'Du' : p.name}
                      <progress value={progress[i]} max={card.target} />
                      <b>
                        {progress[i]}/{card.target}
                      </b>
                    </li>
                  ))}
                </ul>
              </article>
            )
          })}
          {!x.orders.open.length && <p>Alle Aufträge sind vergeben.</p>}
          {x.orders.claimed.length > 0 && (
            <details className="fold">
              <summary>Erfüllte Aufträge · {x.orders.claimed.length}</summary>
              {x.orders.claimed.map((c) => (
                <p key={c.id}>
                  Runde {c.r} · {orders[c.id].title} ·{' '}
                  {s.players[c.p].name} · +{orders[c.id].points}
                </p>
              ))}
            </details>
          )}
        </section>
      )}
      {x.modules.roles && (
        <section>
          <h3>Spezialisierungen</h3>
          {role && (
            <article className="role-card selected">
              <i aria-hidden="true">{role.icon}</i>
              <b>Du · {role.short}</b>
              <small>{role.text}</small>
            </article>
          )}
          <ul className="role-table">
            {s.players.slice(1).map((p) => {
              const r = roles[x.roles[p.id]]
              return (
                <li key={p.id}>
                  <span style={{ color: colors[p.color] }}>
                    {symbols[p.color]}
                  </span>{' '}
                  {p.name} · <b>{r?.short ?? '–'}</b>
                  <small> {r?.text}</small>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      {x.modules.specials && (
        <section>
          <h3>Besondere Bauwerke</h3>
          <ul className="role-table">
            {specials.map((b, i) => (
              <li key={b.name}>
                <b>{b.name}</b> · {b.site}
                <small>
                  {' '}
                  {x.specials[i] !== null
                    ? 'errichtet von ' + s.players[x.specials[i]!].name
                    : 'noch frei'}
                </small>
              </li>
            ))}
          </ul>
        </section>
      )}
      <button className="textbtn" onClick={() => help('orders')}>
        Aufträge und Rollen im Regelheft
      </button>
    </div>
  )
}

/** Wahrscheinlichkeiten der nächsten Kompassdrehung, direkt aus den Gewichten der Engine. */
export function CompassOdds({ s }: { s: GameState }) {
  if (!s.table || s.phase !== 'turn') return null
  const w = sectorWeights(s),
    sum = w.reduce((a, b) => a + b, 0)
  return (
    <div className="compass-odds">
      <small>Chancen der nächsten Drehung dieser Delegation</small>
      {sectors.map((x, i) => (
        <div key={x.name} className={i >= 6 ? 'challenge' : ''}>
          <span>{x.name}</span>
          <i style={{ width: (w[i] / sum) * 100 + '%' }} />
          <b>{Math.round((w[i] / sum) * 100)} %</b>
        </div>
      ))}
    </div>
  )
}
