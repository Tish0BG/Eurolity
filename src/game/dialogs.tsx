/** Zentrale Ereignisfenster: Epoche, Frage, Auswertung, Kompass, Effekte, Handelsangebote. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { BALANCE, RES, resName, sectorName, sectorText, stock, type Res, type SectorId, type Stock } from '../core/balance'
import { epochs, isTestContent, type QuizQuestion } from '../content'
import { colorHex, type GameState } from '../core/model'
import { robTargets, sabotageTargets, repairPayment, total, tradeFee, unlockEpoch } from '../core/rules'
import { landmarks } from '../data/landmarks'
import { Avatar, ColorMark, ResAmount, ResIcon } from '../ui/brand'
import { Emblem } from '../ui/emblems'
import { COMPASS_FILL, CompassLegend, SectorIcon } from './Compass'
import { Compass3D } from './Compass3D'
import { amount, cityName } from './text'
import type { Game } from './useGame'
import { play } from '../ui/settings'
import { EpochArt, artIndex } from '../ui/epochArt'

/** Fenster mit Fokusfalle: Tab bleibt im Fenster, Escape schließt (wenn `onClose` gesetzt). */
export function Dialog({ title, children, wide, tone, label, onClose }: { title?: ReactNode; children: ReactNode; wide?: boolean; tone?: string; label?: string; onClose?: () => void }) {
  const box = useRef<HTMLElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const el = box.current
    if (el && !el.contains(document.activeElement)) (el.querySelector<HTMLElement>('[autofocus],button,input,select') ?? el).focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && close.current) {
        e.stopPropagation()
        close.current()
      }
      if (e.key !== 'Tab' || !el) return
      const items = [...el.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea,a[href],[tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent !== null)
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      if (before && document.contains(before)) before.focus({ preventScroll: true })
    }
  }, [])
  return (
    <div className="dialog-layer" onMouseDown={(e) => onClose && e.target === e.currentTarget && onClose()}>
      <section ref={box} tabIndex={-1} className={'dialog' + (wide ? ' wide' : '') + (tone ? ' ' + tone : '')} role="dialog" aria-modal="true" aria-label={label ?? (typeof title === 'string' ? title : undefined)}>
        {title && <h2>{title}</h2>}
        {children}
      </section>
    </div>
  )
}

export const questionById = (id: string): QuizQuestion | undefined => {
  for (const e of epochs) {
    const q = e.questions.find((x) => x.id === id)
    if (q) return q
  }
  return undefined
}
export const archiveEntry = (id: string | null) => {
  if (!id) return undefined
  for (const e of epochs) {
    const a = e.archive.find((x) => x.id === id)
    if (a) return a
  }
  return undefined
}

/** Laufende Zeit, die alle 250 ms neu gezeichnet wird. */
export function useTicker(ms = 250) {
  const [, set] = useState(0)
  useEffect(() => {
    const t = setInterval(() => set((x) => x + 1), ms)
    return () => clearInterval(t)
  }, [ms])
}

// ------------------------------------------------------------------ Epoche
export function EpochIntro({ g }: { g: Game }) {
  const e = epochs[g.s.round - 1]
  const fresh = landmarks.filter((l) => unlockEpoch(l) === g.s.round)
  return (
    <Dialog wide label={'Epoche ' + g.s.round}>
      <div className="epoch-intro">
        <EpochArt index={artIndex(e.illustration)} />
        <div>
          <p className="kicker">
            Epoche {g.s.round} von {BALANCE.rounds}
            {isTestContent(e) && <span className="badge test">Testinhalt</span>}
          </p>
          <p className="epoch-years" aria-label={`${e.period.from} bis ${e.period.to}`}>
            {e.period.from}
            <span>–</span>
            {e.period.to}
          </p>
          <h2>{e.title}</h2>
          <ol className="epoch-timeline" aria-label="Zeitleiste der Epochen">
            {epochs.map((x, i) => (
              <li key={x.id} className={i + 1 === g.s.round ? 'now' : i + 1 < g.s.round ? 'past' : ''} title={x.title}>
                <span className="dot" />
                <small>{x.period.from}</small>
              </li>
            ))}
          </ol>
          <p>{e.intro}</p>
          <p className="epoch-rounds">
            <span className="pass-dots" aria-hidden="true">
              {Array.from({ length: BALANCE.passes }, (_, i) => (
                <i key={i} className={i === 0 ? 'now' : ''} />
              ))}
            </span>
            {BALANCE.passes} Runden: Jede Delegation ist in dieser Epoche {BALANCE.passes === 2 ? 'zweimal' : BALANCE.passes + '-mal'} am Zug.
          </p>
          {g.s.round === 1 ? (
            <p className="epoch-new muted small">Zu Beginn sind {fresh.length} Sehenswürdigkeiten förderbar. Später kommen Bauwerke hinzu, sobald ihr Fertigstellungsjahr erreicht ist.</p>
          ) : (
            fresh.length > 0 && (
              <div className="epoch-new">
                <h5>Neu förderbar ({fresh.length})</h5>
                <p className="muted small">{fresh.map((l) => `${l.name} (${cityName(l.city)})`).join(' · ')}</p>
              </div>
            )
          )}
          <button className="btn primary" autoFocus disabled={g.ackWaiting} onClick={() => g.act({ type: 'ack' })}>
            {g.ackWaiting ? 'Warte auf die anderen …' : 'Epoche beginnen'}
          </button>
        </div>
      </div>
    </Dialog>
  )
}

// ------------------------------------------------------------------ Frage
export function QuestionDialog({ g }: { g: Game }) {
  useTicker(100)
  const { s, me } = g
  const qs = s.question!
  const q = questionById(qs.id)!
  const mine = qs.answers[me]
  const [chosen, setChosen] = useState<number | null>(null)
  const timed = s.config.timed !== false && !s.config.tutorial
  // Die Antwortzeit läuft erst, wenn die Karte aufgedeckt ist (Aktion showQuestion).
  const revealed = qs.shown
  const used = revealed ? s.clock.question + g.elapsed() / 1000 : 0
  const left = Math.max(0, qs.limit - used)
  // Uhr: jede Sekunde „tik“ oder „tak“, in den letzten 5 Sekunden doppelt so schnell und heller; danach ein kurzer Ton
  const half = timed && revealed ? Math.ceil(left * 2) : -1
  useEffect(() => {
    if (half < 0) return
    if (half === 0) {
      if (mine === null) play('timeUp')
    } else if (left <= 5) play('clockUrgent')
    else if (half % 2 === 0) play(half % 4 === 0 ? 'clockTick' : 'clockTock')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [half])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key)
      if (revealed && mine === null && n >= 1 && n <= 4) answer(n - 1)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })
  function answer(i: number) {
    if (mine !== null || !revealed) return
    setChosen(i)
    play('click')
    g.act({ type: 'answer', player: me, option: i })
  }
  const shownBot = (p: number) => s.players[p].bot && revealed && used * 1000 >= qs.botDelay[p]
  const pct = timed ? left / qs.limit : 1
  return (
    <Dialog wide label="Geschichtsfrage">
      <div className={'question' + (revealed ? ' revealed' : ' drawing')}>
        <header className="question-head">
          <span className="kicker">
            Geschichtsfrage · {epochs[qs.epoch].title}
            {q.status !== 'final' && <span className="badge test">Testfrage</span>}
          </span>
          {timed && (
            <span className={'countdown' + (left < 8 ? ' low' : '')} style={{ ['--p' as string]: pct }} aria-label={`Noch ${Math.ceil(left)} Sekunden`}>
              <b>{Math.ceil(left)}</b>
            </span>
          )}
        </header>
        <h2 className="question-text">{q.question}</h2>
        <div className="answers">
          {qs.order.map((o) => q.answers[o]).map((a, i) => (
            <button key={i} className={'answer' + ((mine ?? chosen) === i ? ' chosen' : '')} disabled={mine !== null || !revealed} onClick={() => answer(i)}>
              <span className="key">{i + 1}</span>
              {a}
            </button>
          ))}
        </div>
        <footer className="answered">
          {s.players.map((p, i) => {
            const done = i === me ? mine !== null : p.bot ? shownBot(i) : qs.answers[i] !== null
            return (
              <span key={i} className={'who' + (done ? ' done' : '')}>
                <Avatar i={p.avatar} color={colorHex[p.color]} size={26} />
                {i === me ? 'Du' : p.name}
                <small>{done ? 'hat geantwortet' : 'überlegt …'}</small>
              </span>
            )
          })}
        </footer>
      </div>
    </Dialog>
  )
}

export function QuestionResult({ g }: { g: Game }) {
  const { s, me } = g
  const qs = s.question!
  const q = questionById(qs.id)!
  const entry = archiveEntry(q.archiveEntryId)
  const mine = qs.answers[me]
  useEffect(() => {
    play(mine === qs.correct ? 'right' : 'wrong')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <Dialog wide label="Auflösung">
      <div className="question result">
        <span className="kicker">Auflösung</span>
        <h2 className="question-text">{q.question}</h2>
        <div className="answers">
          {qs.order.map((o) => q.answers[o]).map((a, i) => (
            <div key={i} className={'answer' + (i === qs.correct ? ' right' : mine === i ? ' wrong' : '')}>
              <span className="key">{i + 1}</span>
              {a}
              <span className="pickers">
                {s.players.map((p, k) =>
                  qs.answers[k] === i ? <ColorMark key={k} c={p.color} size={18} /> : null
                )}
              </span>
            </div>
          ))}
        </div>
        <p className={'verdict ' + (mine === qs.correct ? 'good' : 'bad')}>
          {mine === qs.correct ? `Richtig! Du erhältst +${BALANCE.question.reward} Diplomatie.` : mine === -1 ? 'Keine Antwort in der Zeit.' : 'Leider falsch.'}
        </p>
        <p>{q.explanation}</p>
        {entry && <p className="muted small">Archiv: {entry.title}</p>}
        <button className="btn primary" autoFocus disabled={g.ackWaiting} onClick={() => g.act({ type: 'ack' })}>
          {g.ackWaiting ? 'Warte auf die anderen …' : 'Weiter'}
        </button>
      </div>
    </Dialog>
  )
}

// ------------------------------------------------------------------ Kompass
export function lastSpin(s: GameState) {
  for (let i = s.log.length - 1; i >= 0; i--) {
    const e = s.log[i]
    if (e.kind === 'spin') return { e, i }
    if (e.kind === 'turn') return null
  }
  return null
}
/**
 * Kompassfenster. Ohne `table` mit eigenem 3D-Kompass im Fenster.
 * Mit `table` (Index der zuletzt am Tisch beendeten Drehung) dreht der Kompass am Tischrand:
 * Das Fenster liegt dann unten, damit der Kompass sichtbar bleibt.
 */
export function CompassDialog({ g, shownSpin, onDone, onStopped, reduce, table }: { g: Game; shownSpin: number; onDone: (i: number) => void; onStopped?: (i: number) => void; reduce: boolean; table?: number }) {
  const { s, me } = g
  const spin = lastSpin(s)
  const spinning = spin && spin.i > shownSpin
  // Das Ergebnis erscheint erst, wenn die Scheibe für genau diese Drehung stillsteht.
  const [stoppedAt, setStoppedAt] = useState(-1)
  const revealed = !!spin && (table !== undefined ? table >= spin.i : stoppedAt === spin.i)
  const sector = spin?.e.kind === 'spin' ? spin.e.sector : null
  if (table !== undefined)
    return (
      <div className="compass-dock" role="dialog" aria-label="Europakompass">
        <span className="kicker">Europakompass</span>
        {!spinning && s.phase === 'compass' && s.active === me && (
          <>
            <p>Der Kompass steht rechts am Tisch. Alle sieben Felder sind gleich wahrscheinlich.</p>
            <button className="btn primary big" autoFocus onClick={() => g.act({ type: 'spin' })}>
              Kompass drehen
            </button>
          </>
        )}
        {spinning && !revealed && <p className="muted">Der Kompass dreht sich …</p>}
        {spinning && revealed && sector && (
          <>
            <h3 className="sector-result" style={{ ['--c' as string]: COMPASS_FILL[sector] }}>
              <SectorIcon id={sector} size={20} /> {sectorName[sector]}
            </h3>
            <p>{effectText(s, sector)}</p>
            <ResultButton g={g} sector={sector} onDone={() => onDone(spin!.i)} />
          </>
        )}
      </div>
    )
  return (
    <Dialog label="Europakompass">
      <div className="compass-dialog">
        <span className="kicker">Europakompass</span>
        <Compass3D
          result={spinning && spin.e.kind === 'spin' ? { sector: spin.e.sector, angle: spin.e.angle } : null}
          spinKey={spin?.i ?? 0}
          reduce={reduce}
          size={300}
          onStop={(k) => (setStoppedAt(k), onStopped?.(k))}
        />
        {!spinning && s.phase === 'compass' && s.active === me && (
          <>
            <p>Drehe den Kompass. Alle sieben Felder sind gleich wahrscheinlich.</p>
            <button className="btn primary big" autoFocus onClick={() => g.act({ type: 'spin' })}>
              Kompass drehen
            </button>
          </>
        )}
        {spinning && !revealed && <p className="muted">Der Kompass dreht sich …</p>}
        {spinning && revealed && sector && (
          <>
            <h3 className="sector-result" style={{ ['--c' as string]: COMPASS_FILL[sector] }}>
              <SectorIcon id={sector} size={20} /> {sectorName[sector]}
            </h3>
            <p>{effectText(s, sector)}</p>
            <ResultButton g={g} sector={sector} onDone={() => onDone(spin!.i)} />
          </>
        )}
        <details className="legend">
          <summary>Alle Felder</summary>
          <CompassLegend />
        </details>
      </div>
    </Dialog>
  )
}
/** Knopf unter dem Kompassergebnis. Bei „Aussetzen“ beendet „Verstanden“ den Zug. */
function ResultButton({ g, sector, onDone }: { g: Game; sector: SectorId; onDone: () => void }) {
  const { s } = g
  if (sector === 'aussetzen' && s.phase === 'effect')
    return (
      <button
        className="btn primary"
        autoFocus
        onClick={() => {
          onDone()
          g.act({ type: 'skip' })
        }}
      >
        Verstanden – Zug beenden
      </button>
    )
  return (
    <button className="btn primary" autoFocus onClick={onDone}>
      {s.phase === 'effect' ? 'Effekt ausführen' : 'Weiter'}
    </button>
  )
}
function effectText(s: GameState, sector: SectorId) {
  const last = s.log[s.log.length - 1]
  if (last?.kind === 'noTarget') return 'Es gibt kein gültiges Ziel. Der Effekt entfällt.'
  if (sector === 'aussetzen') return 'Du setzt in diesem Zug aus: kein Bauen, Handeln oder Investieren. Danach ist die nächste Delegation am Zug.'
  return sectorText[sector] + '.'
}

// ------------------------------------------------------------------ Effekte
export function EffectDialog({ g, pickCity, onPickCity }: { g: Game; pickCity: string | null; onPickCity: (c: string | null) => void }) {
  const { s, me } = g
  const [target, setTarget] = useState<number | null>(null)
  const [take, setTake] = useState<Stock>(stock())
  if (s.sector === 'wahl')
    return (
      <Dialog title="Freie Wahl">
        <p>Wähle eine Ressource. Du erhältst {BALANCE.compass.bonus.wahl} davon.</p>
        <div className="choice-row">
          {(['K', 'I', 'W'] as Res[]).map((r) => (
            <button key={r} className="btn choice" onClick={() => g.act({ type: 'choose', res: r })}>
              <ResIcon r={r} size={34} />
              {BALANCE.compass.bonus.wahl} {resName[r]}
            </button>
          ))}
        </div>
      </Dialog>
    )
  if (s.sector === 'raub') {
    const targets = robTargets(s, me)
    const t = target === null ? null : s.players[target]
    const sum = total(take)
    const max = t ? Math.min(BALANCE.compass.robMax, total(t.stock)) : 0
    return (
      <Dialog title="Ressourcenraub" wide>
        <p>
          Wähle eine Delegation und nimm bis zu {BALANCE.compass.robMax} ihrer vorhandenen Ressourcen.
          {BALANCE.compass.onlyAhead && ' Nur Delegationen mit mindestens so vielen Europapunkten wie du.'}
        </p>
        <div className="target-row">
          {targets.map((p) => {
            const pl = s.players[p]
            return (
              <button
                key={p}
                className={'target-card' + (target === p ? ' on' : '')}
                onClick={() => {
                  setTarget(p)
                  setTake(stock())
                }}
              >
                <Avatar i={pl.avatar} color={colorHex[pl.color]} size={34} />
                <b>{pl.name}</b>
                <span className="stock-mini">
                  {RES.map((r) => (
                    <ResAmount key={r} r={r} n={pl.stock[r]} size={14} />
                  ))}
                </span>
              </button>
            )
          })}
        </div>
        {t && (
          <div className="picker">
            {(['K', 'I', 'W'] as Res[]).map((r) => (
              <div key={r} className="stepper">
                <ResIcon r={r} size={22} />
                <span>{resName[r]}</span>
                <button aria-label={resName[r] + ' weniger'} disabled={!take[r]} onClick={() => setTake({ ...take, [r]: take[r] - 1 })}>
                  −
                </button>
                <b>{take[r]}</b>
                <button aria-label={resName[r] + ' mehr'} disabled={take[r] >= t.stock[r] || sum >= max} onClick={() => setTake({ ...take, [r]: take[r] + 1 })}>
                  +
                </button>
              </div>
            ))}
          </div>
        )}
        {t && (
          <p className="preview">
            Du nimmst von {t.name}: <b>{amount(take)}</b>
          </p>
        )}
        <div className="row end">
          <button className="btn" onClick={() => g.act({ type: 'skip' })}>
            Verzichten
          </button>
          <button className="btn primary" disabled={!t || sum < 1} onClick={() => target !== null && (play('trade'), g.act({ type: 'rob', target, take }))}>
            Ressourcen nehmen
          </button>
        </div>
      </Dialog>
    )
  }
  if (s.sector === 'sabotage') {
    const targets = sabotageTargets(s, me)
    const city = pickCity && targets.includes(pickCity) ? pickCity : null
    const owner = city ? s.players[s.settlements[city].owner] : null
    const pay = owner ? repairPayment(owner.stock) : null
    return (
      <Dialog title="Sabotage" wide>
        <p>
          Wähle eine gegnerische Siedlung – auf der Karte oder in der Liste. Die letzte Siedlung einer Delegation ist geschützt
          {BALANCE.compass.onlyAhead ? ', ebenso Delegationen mit weniger Europapunkten als du.' : '.'}
        </p>
        <div className="target-row">
          {targets.map((c) => {
            const x = s.settlements[c]
            const pl = s.players[x.owner]
            return (
              <button key={c} className={'target-card' + (city === c ? ' on' : '')} onClick={() => onPickCity(c)}>
                <ColorMark c={pl.color} />
                <b>{cityName(c)}</b>
                <small>
                  {pl.name}, Stufe {x.level}
                </small>
              </button>
            )
          })}
        </div>
        {owner && city && (
          <p className="preview">
            {pay ? `${owner.name} muss ${amount(pay)} zur Reparatur zahlen.` : `${owner.name} kann die Reparatur nicht bezahlen und verliert die Siedlung in ${cityName(city)}.`}
          </p>
        )}
        <div className="row end">
          <button className="btn" onClick={() => g.act({ type: 'skip' })}>
            Verzichten
          </button>
          <button className="btn danger" disabled={!city} onClick={() => city && (play('bad'), g.act({ type: 'sabotage', city }), onPickCity(null))}>
            Sabotieren
          </button>
        </div>
      </Dialog>
    )
  }
  if (s.sector === 'aussetzen')
    return (
      <Dialog title="Aussetzen">
        <p>Der Europakompass zeigt „Aussetzen“. Du setzt in diesem Zug aus; danach ist die nächste Delegation am Zug.</p>
        <div className="row end">
          <button className="btn primary" autoFocus onClick={() => g.act({ type: 'skip' })}>
            Verstanden – Zug beenden
          </button>
        </div>
      </Dialog>
    )
  return null
}

// ------------------------------------------------------------------ Handelsangebot an mich
export function OfferDialog({ g }: { g: Game }) {
  const { s, me } = g
  const o = s.offer!
  const fromMe = o.from === me
  const partner = s.players[fromMe ? o.to : o.from]
  // Aus meiner Sicht
  const iGive = fromMe ? o.give : o.get
  const iGet = fromMe ? o.get : o.give
  const [counter, setCounter] = useState(false)
  const [cg, setCg] = useState<Stock>({ ...o.give })
  const [cget, setCget] = useState<Stock>({ ...o.get })
  const canCounter = !fromMe && !o.counter
  const problem = g.check({ type: 'reply', accept: true })
  return (
    <Dialog title={fromMe ? `${partner.name} macht einen Gegenvorschlag` : `${partner.name} bietet dir einen Handel an`} wide>
      {!counter ? (
        <>
          <TradeTable me={s.players[me]} partner={partner} give={iGive} get={iGet} before={fromMe && o.counter ? originalOffer(s, me, partner.id) : null} />
          <p className="trade-fee">
            <ResIcon r="D" size={18} /> Handelsgebühr: {fromMe ? 'du zahlst' : `${partner.name} zahlt`} <b>{tradeFee(o.get)} Diplomatie</b> an die Bank.
          </p>
          {problem && <p className="error">{problem}</p>}
          <div className="row end">
            <button className="btn" onClick={() => g.act({ type: 'reply', accept: false })}>
              Ablehnen
            </button>
            {canCounter && (
              <button className="btn" onClick={() => setCounter(true)}>
                Gegenvorschlag
              </button>
            )}
            <button className="btn primary" disabled={!!problem} onClick={() => (play('trade'), g.act({ type: 'reply', accept: true }))}>
              Annehmen
            </button>
          </div>
        </>
      ) : (
        <>
          <p>Dein Gegenvorschlag an {partner.name}:</p>
          <div className="trade-grid">
            <StockEditor title="Du gibst" value={cget} max={s.players[me].stock} onChange={setCget} only={['K', 'I', 'W']} />
            <StockEditor title="Du bekommst" value={cg} max={partner.stock} onChange={setCg} only={['K', 'I', 'W']} />
          </div>
          <p className="trade-fee">
            <ResIcon r="D" size={18} /> {partner.name} zahlt dafür {tradeFee(cget)} Diplomatie Handelsgebühr (hat {partner.stock.D}).
          </p>
          {g.check({ type: 'counter', give: cg, get: cget }) && <p className="reason">{g.check({ type: 'counter', give: cg, get: cget })}</p>}
          <div className="row end">
            <button className="btn" onClick={() => setCounter(false)}>
              Zurück
            </button>
            <button
              className="btn primary"
              disabled={!!g.check({ type: 'counter', give: cg, get: cget })}
              onClick={() => g.act({ type: 'counter', give: cg, get: cget })}
            >
              Vorschlagen
            </button>
          </div>
        </>
      )}
    </Dialog>
  )
}
/** Ursprüngliches eigenes Angebot (vor einem Gegenvorschlag) aus der Chronik, aus meiner Sicht. */
function originalOffer(s: GameState, me: number, partner: number): { give: Stock; get: Stock } | null {
  for (let i = s.log.length - 1; i >= 0; i--) {
    const e = s.log[i]
    if (e.kind === 'offer' && !e.counter && e.from === me && e.to === partner) return { give: e.give, get: e.get }
  }
  return null
}

/** Handelstisch: links du, rechts die andere Delegation; geänderte Mengen eines Gegenvorschlags sind markiert. */
export function TradeTable({
  me,
  partner,
  give,
  get,
  before,
}: {
  me: GameState['players'][number]
  partner: GameState['players'][number]
  give: Stock
  get: Stock
  before: { give: Stock; get: Stock } | null
}) {
  const side = (p: GameState['players'][number], label: string, x: Stock, old: Stock | undefined) => (
    <div className="trade-side" style={{ ['--c' as string]: colorHex[p.color] }}>
      <div className="trade-who">
        <span className="face">
          <Avatar i={p.avatar} color={colorHex[p.color]} size={44} />
          <Emblem id={p.emblem ?? p.id} color={colorHex[p.color]} size={18} />
        </span>
        <b>{label}</b>
      </div>
      <div className="trade-pile">
        {RES.filter((r) => x[r] || (old && old[r])).map((r) => {
          const changed = old !== undefined && old[r] !== x[r]
          return (
            <span key={r} className={'trade-stone' + (changed ? ' changed' : '')} title={changed ? `geändert: vorher ${old![r]}` : undefined}>
              <ResAmount r={r} n={x[r]} size={22} />
              {changed && <small>vorher {old![r]}</small>}
            </span>
          )
        })}
        {!RES.some((r) => x[r]) && <span className="muted small">nichts</span>}
      </div>
    </div>
  )
  return (
    <div className="trade-table">
      {side(me, 'Du gibst', give, before?.give)}
      <div className="trade-arrows" aria-hidden="true">
        ⇄
      </div>
      {side(partner, `${partner.name} gibt`, get, before?.get)}
      {before && <p className="trade-note muted small">Markiert: Änderungen gegenüber deinem ursprünglichen Angebot.</p>}
    </div>
  )
}
export function StockEditor({ title, value, max, onChange, only }: { title: string; value: Stock; max: Stock; onChange: (x: Stock) => void; only?: Res[] }) {
  const list = useMemo(() => only ?? RES, [only])
  return (
    <div className="trade-col">
      <h4>{title}</h4>
      {list.map((r) => (
        <div key={r} className="stepper">
          <ResIcon r={r} size={22} />
          <span>{resName[r]}</span>
          <button aria-label={`${title}: ${resName[r]} weniger`} disabled={!value[r]} onClick={() => onChange({ ...value, [r]: value[r] - 1 })}>
            −
          </button>
          <b>{value[r]}</b>
          <button aria-label={`${title}: ${resName[r]} mehr`} disabled={value[r] >= max[r]} onClick={() => onChange({ ...value, [r]: value[r] + 1 })}>
            +
          </button>
          <small className="muted">von {max[r]}</small>
        </div>
      ))}
    </div>
  )
}
