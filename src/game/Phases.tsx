import { useState } from 'react'
import { Award, BookOpen, Handshake, Shield, Trophy } from 'lucide-react'
import { events, questions, eras } from '../data/history'
import { importance, dynamics } from '../data/strategy'
import { eventArt } from '../ui/eventArt'
import {
  results,
  score,
  components,
  markers,
  missionProgress,
  missions,
} from '../engine/missions'
import { incomeRows, sumIncome, assembly } from '../engine/economy'
import {
  balance,
  capacity,
  colors,
  symbols,
  labels,
  resources,
  roundEvents,
  epoch,
  totalRounds,
  eventIndex,
  editionBalance,
  type GameState,
  type Resource,
} from '../engine/model'
import { Portrait, ResourceToken } from '../ui/Tokens'
import { MissionCards, type Execute } from './Actions'
import { Modal } from '../ui/Modal'
import { decisionFor } from '../data/decisions'
import { specials } from '../data/specials'
import { balanceFor } from '../engine/balance'
export const stabilityName = (n: number) =>
  n >= 8
    ? 'Starkes Europa'
    : n >= 5
      ? 'Stabiles Europa'
      : n >= 3
        ? 'Angespanntes Europa'
        : 'Europa in der Krise'
export const stabilityInfo = (n: number) =>
  n >= 8
    ? 'Alle erhalten pro Runde 1 Kapital mehr.'
    : n >= 5
      ? 'Deine Grundproduktion bleibt unverändert.'
      : 'Alle erhalten pro Runde 1 Kapital weniger. Projekte und der gemeinsame Fonds stärken Europa.'
export function Income({
  s,
  filter,
  paid = false,
}: {
  s: GameState
  filter?: Resource
  paid?: boolean
}) {
  const p = s.players[0],
    stored = !!(paid && s.edition?.sources[0]?.length),
    rows = stored ? s.edition!.sources[0] : incomeRows(s, p, !!filter),
    sums = sumIncome(rows),
    before = stored ? s.edition!.before[0] : p.stock
  return (
    <>
      <div className="income-totals">
        {resources
          .filter((r) => !filter || filter === r)
          .map((r) => {
            const amount = stored
              ? s.edition!.received[0][r]
              : Math.min(capacity(s) - before[r], sums[r])
            return (
              <div key={r}>
                <ResourceToken resource={r} size={34} />
                <span>
                  <b>{labels[r]}</b>
                  <small>
                    {before[r]} → {before[r] + amount}
                  </small>
                </span>
                <strong>+{amount}</strong>
              </div>
            )
          })}
      </div>
      <h4>Woher kommt der Ertrag?</h4>
      <div className="source-list">
        {rows
          .filter((row) => !filter || row.values[filter])
          .map((row, i) => (
            <div key={i}>
              <span>{row.label}</span>
              <b>
                {resources
                  .filter((r) => (!filter || filter === r) && row.values[r])
                  .map(
                    (r) =>
                      ((row.values[r] ?? 0) > 0 ? '+' : '') +
                      row.values[r] +
                      ' ' +
                      labels[r]
                  )
                  .join(', ')}
              </b>
            </div>
          ))}
      </div>
      {resources.some((r) => before[r] + sums[r] > capacity(s)) && (
        <small>
          Dein Lager fasst je Ressource {capacity(s)} Einheiten. Überschüsse
          verfallen.
        </small>
      )}
    </>
  )
}
export function HistoryCard({
  s,
  archive,
}: {
  s: GameState
  archive: (t: string) => void
}) {
  const effect = (id: number) =>
    s.table && id === 7
      ? 'Bei der ersten neuen Verbindung in dieser Runde entfällt der Kapital-Grundpreis. Deine Handelsmöglichkeit bleibt unabhängig von den Bauaktionen.'
      : s.config.mode === 'classic' && id === 10
        ? 'Die Stabilität sinkt um zwei. Bei akuter Krise könnt ihr euch am Rettungsfonds beteiligen.'
        : events[id].effect
  const list = roundEvents(s)
  const [pick, setPick] = useState(0)
  const i = list[Math.min(pick, list.length - 1)],
    e = events[i]
  return (
    <section className="historic-card">
      <img src={eventArt(i)} alt={'Illustration · ' + e.title} />
      {list.length > 1 && (
        <div className="seg date-picks">
          {list.map((id, k) => (
            <button
              key={id}
              onClick={() => setPick(k)}
              aria-pressed={pick === k}
            >
              {events[id].date}
            </button>
          ))}
        </div>
      )}
      <div className="eyebrow">{e.date} · Zeitgeschichte</div>
      <h3>{e.title}</h3>
      <h4>Was ist passiert?</h4>
      <p>{e.text}</p>
      <div className="effect-v2">
        <b>Was bedeutet das für dein Spiel?</b>
        <p>{effect(i)}</p>
        {i === 6 && (
          <small>Ost-West-Route · 3 → 2 Industrie als Grundpreis</small>
        )}
      </div>
      {list.length > 1 && (
        <p className="other-effect">
          <strong>Auch in dieser Runde</strong> · {events[list[1 - pick]].date}{' '}
          · {effect(list[1 - pick])}
        </p>
      )}
      <details className="fold">
        <summary>Was bedeutet das für Europa?</summary>
        <p>{importance[i]}</p>
        <button className="textbtn" onClick={() => archive(e.title)}>
          <BookOpen size={16} />
          Eintrag mit Quelle
        </button>
      </details>
      {s.v4?.modules.specials &&
        specials.some((x) => x.unlock === i) && (
          <p className="notice">
            Neues besonderes Bauwerk im Spiel ·{' '}
            {specials
              .filter((x) => x.unlock === i)
              .map((x) => x.name + ' in ' + x.cities.join(' oder '))
              .join(', ')}
          </p>
        )}
      {s.v4?.modules.decisions && decisionFor(i) && s.phase === 'event' && (
        <p className="notice">
          Nach dieser Karte trifft jede Delegation eine historische
          Entscheidung.
        </p>
      )}
      {s.config.mode === 'strategy' &&
        (s.version >= 3
          ? balanceFor(s).pressureRounds
          : editionBalance.pressureRounds
        ).includes(s.round) && (
          <p className="notice">
            Gemeinsame Belastung im Spiel · −{editionBalance.pressure}{' '}
            Stabilität in dieser Runde. Ein Fonds kann eine akute Krise
            abwenden.
          </p>
        )}
    </section>
  )
}
export function RoundStats({ s }: { s: GameState }) {
  const own = s.players[0],
    base = s.edition?.baseline[0]
  return (
    <div className="stack">
      {base && (
        <>
          <div className="round-grid">
            {[
              [
                'Gebäude und Ausbauten',
                own.buildings.reduce(
                  (n, b) => n + b.level + (b.extension ? 1 : 0),
                  0
                ) - base.builds,
              ],
              ['Neue Verbindungen', own.routes.length - base.routes],
              ['Europapunkte', score(s, own) - base.points],
              ['Ziele erreicht', own.done.length - base.goals],
            ].map(([label, n]) => (
              <div key={label}>
                <strong>+{n}</strong>
                <small>{label}</small>
              </div>
            ))}
          </div>
          <p>
            Produktion ·{' '}
            {resources
              .map((r) => '+' + s.edition!.received[0][r] + ' ' + labels[r])
              .join(' · ')}
          </p>
          <details className="fold">
            <summary>Deine Ziele</summary>
            {own.missions.map((i) => (
              <p key={i}>
                {missions[i].title} · {missionProgress(s, own, i).join(' von ')}
              </p>
            ))}
          </details>
        </>
      )}
      <p>
        <Shield size={15} /> {stabilityName(s.stability)} · {s.stability}/10.{' '}
        {stabilityInfo(s.stability)}
      </p>
    </div>
  )
}
export function EndCard({
  s,
  home,
  again,
  board,
}: {
  s: GameState
  home: () => void
  again: () => void
  board: () => void
}) {
  const { rows, winners } = results(s),
    winner = rows[0],
    max = Math.max(1, ...s.series.flat())
  const prizes = [
    {
      title: 'Europas Brückenbauer',
      values: s.players.map((p) =>
        Math.max(0, ...components(p).map((g) => g.edges))
      ),
    },
    {
      title: 'Meister der Wirtschaft',
      values: s.players.map(
        (p) => p.buildings.filter((b) => b.level === 2).length
      ),
    },
    {
      title: 'Wissenschaftspionier',
      values: s.players.map(
        (p) => p.buildings.filter((b) => b.extension === 'research').length
      ),
    },
    {
      title: 'Europäischer Vermittler',
      values: s.players.map((p) => markers(s, p)),
    },
  ]
  return (
    <Modal
      title={
        winners.length
          ? winners.map((i) => s.players[i].name).join(' und ') +
            (winners.length === 1 ? ' gewinnt' : ' teilen den Sieg')
          : 'Gemeinsam gescheitert'
      }
      kicker={
        (s.config.demo ? 'Demo · ' : '') +
        'Endauswertung · ' +
        events[eventIndex(s)].date
      }
      wide
      art={eventArt(eventIndex(s))}
    >
      <div className="winner">
        <Trophy />
        <Portrait {...winner.p} isBot={!!winner.p.bot} size={66} />
        <div>
          <h3>
            {winners.length
              ? 'Die siegreiche Delegation'
              : 'Europäische Stabilität bei null'}
          </h3>
          <p>
            {winners.length
              ? winner.points +
                ' Europapunkte nach den Endspielpreisen. Bei Punktegleichstand zählen Ziele, Projektmarker und Lagerbestand.'
              : 'Die Unterstützung im Fonds reichte in der letzten Krise nicht aus.'}
          </p>
        </div>
      </div>
      {winners.length > 0 && (
        <div className="end-insight">
          <section>
            <h4>Warum gewonnen?</h4>
            <p>
              Die stärksten Punktquellen von {winner.p.name}:{' '}
              {Object.entries(winner.parts)
                .filter(([, v]) => v > 0)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 3)
                .map(([k, v]) => k + ' (' + v + ')')
                .join(', ')}
              .
            </p>
          </section>
          <section>
            <h4>Deine Delegation</h4>
            {(() => {
              const mine = rows.findIndex((r) => r.p.id === 0),
                me = rows[mine]
              const rank = winners.includes(0) ? 1 : mine + 1
              return (
                <p>
                  Platz {rank} von {rows.length} · {me.points} Europapunkte
                  {rank > 1
                    ? ' · ' +
                      (winner.points - me.points) +
                      ' Punkte hinter dem Sieg. Deine stärkste Quelle: ' +
                      Object.entries(me.parts).sort((a, b) => b[1] - a[1])[0][0] +
                      '.'
                    : '.'}
                </p>
              )
            })()}
          </section>
        </div>
      )}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {[
                'Rang',
                'Delegation',
                ...Object.keys(winner.parts),
                'Preise',
                'Gesamt',
              ].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.p.id}>
                <td>{winners.includes(r.p.id) ? 1 : i + 1}</td>
                <th>{r.p.name}</th>
                {Object.values(r.parts).map((n, j) => (
                  <td key={j}>{n}</td>
                ))}
                <td>{r.awards.reduce((a, b) => a + b, 0)}</td>
                <th>{r.points}</th>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h4>Europapunkte im Spielverlauf</h4>
      <svg
        className="score-chart"
        viewBox="0 0 400 95"
        aria-label="Punkte je Runde"
      >
        <line x1="8" y1="77" x2="392" y2="77" stroke="#8b7d63" strokeWidth="1" />
        <line x1="8" y1="6" x2="8" y2="77" stroke="#8b7d63" strokeWidth="1" />
        <text x="12" y="10" fontSize="8" fill="#b9ab8c">{max} EP</text>
        <text x="392" y="90" fontSize="8" fill="#b9ab8c" textAnchor="end">
          Runde {s.series.length}
        </text>
        <text x="8" y="90" fontSize="8" fill="#b9ab8c">Start</text>
        {s.players.map((p) => (
          <polyline
            key={p.id}
            stroke={colors[p.color]}
            strokeWidth="3"
            fill="none"
            points={[[0, 0], ...s.series.map((y, i) => [i + 1, y[p.id]])]
              .map(
                ([x, y]) =>
                  8 + (x * 380) / s.series.length + ',' + (77 - (y * 68) / max)
              )
              .join(' ')}
          />
        ))}
      </svg>
      <ul className="chart-legend">
        {s.players.map((p) => (
          <li key={p.id}>
            <i style={{ background: colors[p.color] }} />
            {symbols[p.color]} {p.name}
          </li>
        ))}
      </ul>
      <details className="fold">
        <summary>Auszeichnungen und entwickeltes Europa</summary>
        <p>Diese Ehrungen bringen keine weiteren Punkte.</p>
        {prizes
          .filter((a) => Math.max(...a.values) > 0)
          .map((a) => (
            <p key={a.title}>
              <Award size={14} /> {a.title} ·{' '}
              {s.players
                .filter((p) => a.values[p.id] === Math.max(...a.values))
                .map((p) => p.name)
                .join(' und ')}
            </p>
          ))}
        {s.players.map((p) => (
          <p key={p.id}>
            {p.name} · {p.buildings.map((b) => b.city).join(', ')} ·{' '}
            {p.routes.length} Routen
          </p>
        ))}
      </details>
      <details className="fold">
        <summary>Historische Höhepunkte</summary>
        {events.slice(0, eventIndex(s) + 1).map((e) => (
          <p key={e.year}>
            {e.date} · {e.title}
          </p>
        ))}
      </details>
      <div className="row">
        <button onClick={board}>Spielbrett ansehen</button>
        <button onClick={home}>Zum Hauptmenü</button>
        <button className="gold" onClick={again}>
          Erneut spielen
        </button>
      </div>
    </Modal>
  )
}
/** Beschreibt, was ein Gegenvorschlag gegenüber dem eigenen Angebot ändert. */
function counterText(s: GameState) {
  const o = s.offer!,
    name = s.players[o.to].name
  const orig = [...s.history]
    .reverse()
    .find((a) => a.type === 'offer')
  if (!orig || orig.type !== 'offer')
    return name + ' macht einen Gegenvorschlag.'
  const parts: string[] = []
  if (orig.giveN !== o.giveN)
    parts.push(
      name + ' verlangt ' + o.giveN + ' statt ' + orig.giveN + ' ' + labels[o.give] + '.'
    )
  if (orig.takeN !== o.takeN)
    parts.push(
      name + ' gibt dir nur ' + o.takeN + ' statt ' + orig.takeN + ' ' + labels[o.take] + '.'
    )
  return 'Gegenvorschlag · ' + (parts.join(' ') || name + ' ändert die Bedingungen.')
}
export function PhaseContent({
  s,
  doIt,
  archive,
}: {
  s: GameState
  doIt: Execute
  archive: (title: string) => void
}) {
  const p = s.players[0],
    program = assembly(s)
  if (s.offer) {
    const o = s.offer
    return (
      <>
        <div className="partner">
          <Portrait
            {...s.players[o.from === 0 ? o.to : o.from]}
            size={48}
            isBot
          />
          <strong>Deine Antwort ist gefragt.</strong>
        </div>
        {o.counter && <p className="counter-note">{counterText(s)}</p>}
        <div className="effect-v2">
          <p>
            Du gibst {o.from === 0 ? o.giveN : o.takeN}{' '}
            {labels[o.from === 0 ? o.give : o.take]}.
          </p>
          <p>
            Du bekommst {o.from === 0 ? o.takeN : o.giveN}{' '}
            {labels[o.from === 0 ? o.take : o.give]}.
          </p>
        </div>
        <div className="row">
          <button onClick={() => doIt({ type: 'reply', accept: false })}>
            Ablehnen
          </button>
          <button
            className="gold"
            onClick={() => doIt({ type: 'reply', accept: true })}
          >
            Annehmen
          </button>
        </div>
      </>
    )
  }
  if (s.phase === 'choice' && s.v4?.choice) {
    const d = decisionFor(s.v4.choice.event)!
    return (
      <>
        <small className="kicker">Historische Entscheidung · {events[d.event].date}</small>
        <h3>{d.title}</h3>
        <p>{d.question}</p>
        <div className="stack decision-options">
          {d.options.map((x, i) => {
            const missing = resources.some((r) => (x.cost[r] ?? 0) > p.stock[r])
            return (
              <button
                key={x.label}
                disabled={missing}
                onClick={() => doIt({ type: 'decide', option: i })}
              >
                <span>
                  <b>{x.label}</b>
                  <small>
                    {x.text}
                    {x.stability
                      ? ' Wählen mindestens ' +
                        Math.ceil(s.players.length * x.stability) +
                        ' Delegationen diese Möglichkeit, gewinnt Europa 1 Stabilität.'
                      : ''}
                    {missing ? ' · Dafür fehlen dir Ressourcen.' : ''}
                  </small>
                </span>
              </button>
            )
          })}
        </div>
        <p className="hint">
          Die Entscheidung ist eine Spielreaktion auf ein reales Ereignis. Sie
          verändert keine historischen Tatsachen.
        </p>
      </>
    )
  }
  if (s.phase === 'missions')
    return (
      <>
        <p>Lege eine Karte zurück. Zwei Ziele bleiben bei dir.</p>
        <MissionCards s={s} doIt={doIt} select />
      </>
    )
  if (s.phase === 'event')
    return (
      <>
        <HistoryCard s={s} archive={archive} />
        <button className="gold commit" onClick={() => doIt({ type: 'next' })}>
          Runde beginnen
        </button>
      </>
    )
  if (s.phase === 'income')
    return (
      <>
        {s.edition?.dynamic != null && (
          <div className="notice">
            <b>Fiktive Spielsituation · {dynamics[s.edition.dynamic].name}</b>
            <p>{dynamics[s.edition.dynamic].description}</p>
          </div>
        )}
        <Income s={s} />
        <button className="gold commit" onClick={() => doIt({ type: 'next' })}>
          Einnahmen verbuchen
        </button>
      </>
    )
  if (s.phase === 'decision')
    return (
      <>
        <div className="assembly">
          <Handshake size={33} />
          {s.players.map((pl) => (
            <div key={pl.id} title={pl.name}>
              <Portrait {...pl} isBot={!!pl.bot} size={35} />
              <small>
                {s.votes[pl.id] === null
                  ? 'offen'
                  : s.votes[pl.id]
                    ? 'Ja'
                    : 'Nein'}
              </small>
            </div>
          ))}
        </div>
        <h3>{program?.name ?? 'Gemeinsamer Stabilitätsfonds'}</h3>
        <small>Versammlung der Delegationen · vereinfachte Spielregel</small>
        <p>
          {program
            ? program.text +
              ' Die Zustimmung braucht mehr als die Hälfte der Stimmen. Bei Erfolg zahlen nur die Zustimmenden je 1 Kapital. Sonst zahlt niemand.'
            : 'Mindestens ' +
              Math.ceil(s.players.length / 2) +
              ' Beiträge retten 2 Stabilität. Ein Beitrag kostet 2 Kapital oder 2 Diplomatie.'}
        </p>
        <div className="stack">
          {program ? (
            <button
              className="gold"
              disabled={p.stock.kapital < 1}
              onClick={() => doIt({ type: 'vote', pay: 'kapital' })}
            >
              Zustimmen · 1 Kapital bei Erfolg
            </button>
          ) : (
            (['kapital', 'diplomatie'] as const).map((r) => (
              <button
                key={r}
                disabled={p.stock[r] < balance.crisisCost}
                onClick={() => doIt({ type: 'vote', pay: r })}
              >
                <ResourceToken resource={r} size={25} />2 {labels[r]} beitragen
              </button>
            ))
          )}
          <button onClick={() => doIt({ type: 'vote', pay: null })}>
            {program ? 'Ablehnen' : 'Enthalten'}
          </button>
        </div>
      </>
    )
  if (s.phase === 'quiz') {
    const q = questions[s.quizIndex]
    return (
      <>
        <p>{q.prompt}</p>
        <div className="quiz">
          {q.options.map((o, i) => (
            <button key={o} onClick={() => doIt({ type: 'answer', choice: i })}>
              {o}
            </button>
          ))}
        </div>
        <button
          className="textbtn"
          onClick={() => doIt({ type: 'answer', choice: -1 })}
        >
          Frage überspringen
        </button>
      </>
    )
  }
  if (s.phase === 'summary')
    return (
      <>
        <h3>{eras[epoch(s)].name}</h3>
        <RoundStats s={s} />
        {s.lastAnswer && (
          <p>
            {s.lastAnswer} {questions[s.quizIndex]?.explanation}
          </p>
        )}
        <button className="gold commit" onClick={() => doIt({ type: 'next' })}>
          {s.round === totalRounds(s) || !s.stability
            ? 'Zur Endauswertung'
            : 'Nächste Runde'}
        </button>
      </>
    )
  return null
}
