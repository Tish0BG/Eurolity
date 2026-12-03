/** Spielansicht: Karte, obere Leiste, eigenes Tableau, Ereignisfenster. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, Hammer, Handshake, Landmark as LandmarkIcon, Menu as MenuIcon, ScrollText, SkipForward } from 'lucide-react'
import { BALANCE, RES, sectorName } from '../core/balance'
import { formatTime, timeLeft } from '../core/clock'
import { capitals, links } from '../core/map'
import { colorHex, type GameAction, type GameState, type LogEntry } from '../core/model'
import { incomeOf, sabotageTargets, settlementsOf, validateAction, winnerText } from '../core/rules'
import { epochs, isTestContent } from '../content'
import { landmarkById } from '../data/landmarks'
import { Avatar, ColorMark, Logo, ResAmount, ResIcon } from '../ui/brand'
import { play, type Prefs } from '../ui/settings'
import { exportSession, type Session } from '../ui/saves'
import type { WorldView } from '../rendering/hexWorld'
import { CompassDial } from './Compass'
import { CompassDialog, EffectDialog, EpochIntro, OfferDialog, QuestionDialog, QuestionResult, lastSpin, useTicker, Dialog } from './dialogs'
import { GameMap } from './Map'
import { InvestPanel, TargetCard, TradePanel } from './panels'
import { amount, cityName, describe, type Message } from './text'
import { useGame, type Game } from './useGame'
import type { Tutorial } from './tutorial'
import { TutorialGuide } from './tutorial'

interface Props {
  session: Session
  prefs: Prefs
  setPrefs: (p: Prefs) => void
  onExit: () => void
  onNewGame: () => void
  onRules: () => void
  tutorial?: Tutorial
}
type Toast = Message & { id: number }

export function GameScreen({ session, prefs, setPrefs, onExit, onNewGame, onRules, tutorial }: Props) {
  const [menu, setMenu] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [chronicle, setChronicle] = useState<Toast[]>([])
  const [showLog, setShowLog] = useState(false)
  const [panel, setPanel] = useState<'build' | 'invest' | 'trade' | null>(null)
  const [target, setTarget] = useState<{ kind: 'city' | 'link'; id: string } | null>(null)
  const [focus, setFocus] = useState<{ city: string; n: number } | null>(null)
  const [effects, setEffects] = useState<{ city: string; kind: 'build' | 'shake' | 'glow'; n: number }[]>([])
  const [banner, setBanner] = useState<string | null>(null)
  const [shownSpin, setShownSpin] = useState(() => lastSpin(session.state)?.i ?? -1)
  const [sabCity, setSabCity] = useState<string | null>(null)
  const counter = useRef(0)
  const fast = new URLSearchParams(location.search).has('schnell')

  const onLog = useCallback((entries: LogEntry[], s: GameState) => {
    const me = s.players.findIndex((p) => !p.bot)
    const msgs: Toast[] = []
    for (const e of entries) {
      const m = describe(s, e, me)
      if (m) msgs.push({ ...m, id: ++counter.current })
      const n = ++counter.current
      if (e.kind === 'settle' || e.kind === 'upgrade' || e.kind === 'factory' || e.kind === 'institute') setEffects((x) => [...x.slice(-6), { city: e.city, kind: 'build', n }])
      if (e.kind === 'invest' && m?.city) setEffects((x) => [...x.slice(-6), { city: m.city!, kind: 'glow', n }])
      if (e.kind === 'sabotage') {
        setEffects((x) => [...x.slice(-6), { city: e.city, kind: 'shake', n }])
        if (e.target === me) play('bad')
      }
      if (e.kind === 'turn' && e.p === me) {
        setBanner('DU BIST AM ZUG!')
        play('turn')
        setTimeout(() => setBanner(null), 1800)
      }
      if (e.kind === 'income' && e.p === me && e.total.K + e.total.I + e.total.W > 0) play('income')
      if (e.kind === 'rob' && e.target === me) play('bad')
      if (e.kind === 'gameEnd') play('end')
    }
    if (msgs.length) {
      setToasts((t) => [...t, ...msgs].slice(-4))
      setChronicle((c) => [...c, ...msgs].slice(-120))
      for (const m of msgs) setTimeout(() => setToasts((t) => t.filter((x) => x.id !== m.id)), m.mine ? 6000 : 4200)
    }
  }, [])

  const g = useGame(session, {
    botDelay: fast ? 30 : prefs.botSpeed === 'fast' ? 260 : 650,
    paused: menu,
    resultDelay: fast ? 100 : 4500,
    onLog,
  })
  const { s, me } = g
  const my = s.players[me]
  const myTurn = s.phase === 'actions' && s.active === me && !s.offer
  tutorial?.observe(s)

  // Karte folgt fremden Aktionen nicht automatisch; Ziele werden hervorgehoben
  const view = useMemo<WorldView>(() => {
    const cities = new Set<string>()
    const ls = new Set<string>()
    const chk = (a: GameAction) => !validateAction(s, { ...a, ms: 0 } as GameAction)
    if (s.phase === 'setup' && s.setupOrder[s.slot] === me) capitals.forEach((c) => chk({ type: 'pick', city: c.id }) && cities.add(c.id))
    if (s.phase === 'effect' && s.active === me && s.sector === 'sabotage') sabotageTargets(s, me).forEach((c) => cities.add(c))
    if (myTurn && panel === 'build') {
      links.forEach((l) => chk({ type: 'road', link: l.id }) && ls.add(l.id))
      capitals.forEach((c) => {
        if ((['settle', 'upgrade', 'factory', 'institute'] as const).some((t) => chk({ type: t, city: c.id }))) cities.add(c.id)
      })
    }
    return { cities, links: ls, selected: target?.kind === 'city' ? target.id : null, me }
  }, [s, me, myTurn, panel, target])

  const onPick = useCallback(
    (kind: 'city' | 'link', id: string) => {
      const cur = g.s
      if (cur.phase === 'setup' && cur.setupOrder[cur.slot] === g.me && kind === 'city') {
        const err = g.act({ type: 'pick', city: id })
        if (err) pushError(err)
        else play('build')
        return
      }
      if (cur.phase === 'effect' && cur.active === g.me && cur.sector === 'sabotage' && kind === 'city') return setSabCity(id)
      play('click')
      setTarget({ kind, id })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [g.s, g.me]
  )
  function pushError(text: string) {
    const id = ++counter.current
    setToasts((t) => [...t, { id, text, tone: 'bad' as const, mine: true }].slice(-4))
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500)
  }

  useEffect(() => {
    if (!myTurn) {
      setPanel((p) => (p === 'build' ? null : p))
    }
  }, [myTurn])
  useEffect(() => {
    // Eigene Startstadt zu Beginn zeigen
    if (s.phase === 'epoch' && s.round === 1 && my.start) setFocus({ city: my.start, n: ++counter.current })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.phase === 'epoch'])

  // ---------------------------------------------------------------- Zentrales Fenster (höchstens eines)
  const spin = lastSpin(s)
  const unseenSpin = spin && spin.i > shownSpin
  let modal: React.ReactNode = null
  if (s.phase === 'end') modal = <EndScreen g={g} onExit={onExit} onNewGame={onNewGame} />
  else if (s.phase === 'epoch') modal = <EpochIntro g={g} />
  else if (s.phase === 'question') modal = <QuestionDialog key={s.question!.id + s.turn} g={g} />
  else if (s.phase === 'questionResult') modal = <QuestionResult key={'r' + s.turn} g={g} />
  else if (s.active === me && (s.phase === 'compass' || unseenSpin))
    modal = <CompassDialog key={'c' + s.turn} g={g} shownSpin={shownSpin} onDone={setShownSpin} reduce={prefs.reduceMotion} />
  else if (s.phase === 'effect' && s.active === me) modal = <EffectDialog g={g} pickCity={sabCity} onPickCity={setSabCity} />
  else if (s.offer && (s.offer.counter ? s.offer.from : s.offer.to) === me) modal = <OfferDialog key={JSON.stringify(s.offer)} g={g} />

  // Bots: Kompass als kleines Bild-im-Bild
  const botSpin = s.active !== me && spin && s.phase !== 'end' && s.phase !== 'question' && s.phase !== 'questionResult' && s.phase !== 'epoch'
  const income = incomeOf(s, me)
  const ended = s.phase === 'end'

  return (
    <div className={'game' + (modal ? ' has-modal' : '')}>
      <TopBar g={g} onMenu={() => setMenu(true)} />
      <main className="stage">
        <GameMap s={s} view={view} onPick={onPick} graphics={prefs.graphics} reduceMotion={prefs.reduceMotion} focus={focus} effects={effects} onFallback={() => setPrefs({ ...prefs, graphics: '2d' })} />
        <PlayerList g={g} onFocus={(c) => setFocus({ city: c, n: ++counter.current })} />
        {s.phase === 'setup' && (
          <div className="hint-banner" role="status">
            {s.setupOrder[s.slot] === me ? (
              <>
                <b>Wähle deine Starthauptstadt.</b> Hervorgehobene Städte sind frei. Startstädte dürfen nicht direkt verbunden sein.
              </>
            ) : (
              <>{s.players[s.setupOrder[s.slot]].name} wählt eine Starthauptstadt …</>
            )}
          </div>
        )}
        {myTurn && !panel && !target && <div className="hint-banner subtle">Deine Aktionsphase: Baue, handle oder investiere – so oft deine Ressourcen und die Zeit reichen.</div>}
        {s.phase !== 'setup' && !ended && s.active !== me && !modal && (
          <div className="hint-banner subtle" role="status">
            <Avatar i={s.players[s.active].avatar} color={colorHex[s.players[s.active].color]} size={22} /> {s.players[s.active].name} ist am Zug …
          </div>
        )}
        {botSpin && spin && spin.e.kind === 'spin' && (
          <div className="compass-pip" aria-live="polite">
            <CompassDial result={{ sector: spin.e.sector, angle: spin.e.angle }} spinKey={spin.i} size={110} reduce={prefs.reduceMotion} />
            <span>
              {s.players[spin.e.p].name}: <b>{sectorName[spin.e.sector]}</b>
            </span>
          </div>
        )}
        {target && !modal && (
          <TargetCard
            g={g}
            target={target}
            onClose={() => setTarget(null)}
            onInvest={() => {
              setTarget(null)
              setPanel('invest')
            }}
          />
        )}
        {panel === 'invest' && !modal && <InvestPanel g={g} onClose={() => setPanel(null)} onFocus={(c) => setFocus({ city: c, n: ++counter.current })} />}
        {panel === 'trade' && !modal && <TradePanel g={g} onClose={() => setPanel(null)} />}
        <div className="toasts" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={'toast ' + t.tone + (t.mine ? ' mine' : '')}>
              {t.text}
            </div>
          ))}
        </div>
        {showLog && (
          <aside className="panel chronicle" aria-label="Chronik">
            <header>
              <h3>Chronik</h3>
              <button className="icon" aria-label="Schließen" onClick={() => setShowLog(false)}>
                ×
              </button>
            </header>
            <ol className="panel-body">
              {[...chronicle].reverse().map((m) => (
                <li key={m.id} className={m.tone}>
                  {m.text}
                </li>
              ))}
            </ol>
          </aside>
        )}
        {banner && <div className="turn-banner">{banner}</div>}
        {tutorial && !ended && <TutorialGuide t={tutorial} s={s} onExit={onExit} />}
      </main>
      <footer className="bottombar">
        <div className="my">
          <Avatar i={my.avatar} color={colorHex[my.color]} size={42} />
          <div className="my-res">
            {RES.map((r) => (
              <span key={r} className="res-slot" title={`${my.stock[r]} ${{ K: 'Kapital', I: 'Industrie', W: 'Wissen', D: 'Diplomatie' }[r]}${r !== 'D' && income[r] ? ` · nächste Einnahme +${income[r]}` : ''}`}>
                <ResIcon r={r} size={26} />
                <b data-testid={'res-' + r}>{my.stock[r]}</b>
                {r !== 'D' && income[r] > 0 && <small>+{income[r]}</small>}
              </span>
            ))}
            <span className="res-slot ep" title="Europapunkte">
              <ResIcon r="EP" size={26} />
              <b data-testid="res-EP">{my.points}</b>
            </span>
          </div>
        </div>
        <div className="actions-bar">
          <button className={'btn action' + (panel === 'build' ? ' on' : '')} disabled={!myTurn} onClick={() => (setPanel(panel === 'build' ? null : 'build'), setTarget(null))} title="Gültige Bauplätze auf der Karte anzeigen">
            <Hammer size={20} /> Bauen
          </button>
          <button className={'btn action' + (panel === 'trade' ? ' on' : '')} disabled={ended} onClick={() => (setPanel(panel === 'trade' ? null : 'trade'), setTarget(null))}>
            <Handshake size={20} /> Handeln
          </button>
          <button className={'btn action' + (panel === 'invest' ? ' on' : '')} disabled={ended} onClick={() => (setPanel(panel === 'invest' ? null : 'invest'), setTarget(null))}>
            <LandmarkIcon size={20} /> Investieren
          </button>
          <button
            className="btn action end-turn"
            disabled={!myTurn}
            onClick={() => {
              setPanel(null)
              setTarget(null)
              g.act({ type: 'end' })
            }}
          >
            <SkipForward size={20} /> Zug beenden
          </button>
        </div>
        <div className="tools">
          <button className="icon" title="Chronik" aria-label="Chronik" onClick={() => setShowLog(!showLog)}>
            <ScrollText size={20} />
          </button>
          <button className="icon" title="Spielregeln" aria-label="Spielregeln" onClick={() => setMenu(true)}>
            <BookOpen size={20} />
          </button>
        </div>
        {myTurn && <ActionTimer g={g} />}
      </footer>
      {modal}
      {menu && (
        <Dialog title="Pause" label="Spielmenü">
          <p className="muted">Die Spielzeit ist angehalten.</p>
          <div className="menu-list">
            <button className="btn primary" autoFocus onClick={() => setMenu(false)}>
              Weiterspielen
            </button>
            <button className="btn" onClick={onRules}>
              Spielregeln
            </button>
            <label className="field">
              Darstellung
              <select value={prefs.graphics} onChange={(e) => setPrefs({ ...prefs, graphics: e.target.value as Prefs['graphics'] })}>
                <option value="high">3D – hoch</option>
                <option value="medium">3D – mittel</option>
                <option value="low">3D – niedrig</option>
                <option value="2d">2D-Karte</option>
              </select>
            </label>
            <label className="field">
              Effekte {prefs.effects} %
              <input type="range" min={0} max={100} value={prefs.effects} onChange={(e) => setPrefs({ ...prefs, effects: +e.target.value })} />
            </label>
            <label className="field">
              Musik {prefs.music} %
              <input type="range" min={0} max={100} value={prefs.music} onChange={(e) => setPrefs({ ...prefs, music: +e.target.value })} />
            </label>
            <button className="btn" onClick={() => exportSession(g.session)}>
              Spielstand als Datei sichern
            </button>
            <button className="btn" onClick={onExit}>
              Zum Hauptmenü (Partie bleibt gespeichert)
            </button>
          </div>
        </Dialog>
      )}
    </div>
  )
}

// ------------------------------------------------------------------ Obere Leiste
function TopBar({ g, onMenu }: { g: Game; onMenu: () => void }) {
  useTicker(500)
  const { s } = g
  const e = epochs[Math.max(0, s.round - 1)]
  const running = s.phase !== 'end' && !s.config.tutorial
  const left = running ? Math.max(0, timeLeft(s) - g.elapsed() / 1000) : timeLeft(s)
  const active = s.phase === 'setup' ? s.players[s.setupOrder[s.slot]] : s.players[s.active]
  return (
    <header className="topbar">
      <Logo size={30} />
      <div className="tb-epoch">
        <small>Epoche {s.round}</small>
        <b>
          {e.period.label} {isTestContent(e) && <span className="badge test">Testinhalt</span>}
        </b>
      </div>
      <div className="tb-round">
        <small>Runde</small>
        <b data-testid="round">
          {s.round} von {BALANCE.rounds}
        </b>
      </div>
      <div className={'tb-time' + (left < 120 ? ' low' : '')}>
        <small>Spielzeit</small>
        <b data-testid="time">{s.config.tutorial ? 'Lernpartie' : formatTime(left)}</b>
      </div>
      <div className="tb-active">
        <small>Am Zug</small>
        <b>
          {active && (
            <>
              <ColorMark c={active.color} size={16} /> {active.bot ? active.name : 'Du'}
            </>
          )}
        </b>
      </div>
      <button className="icon menu-btn" aria-label="Menü" title="Menü" onClick={onMenu}>
        <MenuIcon size={22} />
      </button>
    </header>
  )
}

function ActionTimer({ g }: { g: Game }) {
  useTicker(250)
  const { s } = g
  if (s.config.tutorial || s.config.timed === false) return null
  const left = Math.max(0, s.clock.actionLimit - s.clock.actions - g.elapsed() / 1000)
  const p = left / Math.max(1, s.clock.actionLimit)
  return (
    <div className={'action-timer' + (left < 10 ? ' low' : '')} title="Verbleibende Zugzeit" style={{ ['--p' as string]: p }}>
      <b>{Math.ceil(left)}</b>
      <small>s Zugzeit</small>
    </div>
  )
}

// ------------------------------------------------------------------ Delegationen
function PlayerList({ g, onFocus }: { g: Game; onFocus: (c: string) => void }) {
  const { s, me } = g
  return (
    <aside className="players" aria-label="Delegationen">
      {s.order.map((id) => {
        const p = s.players[id]
        const cities = settlementsOf(s, id)
        const active = (s.phase === 'setup' ? s.setupOrder[s.slot] : s.active) === id
        return (
          <button key={id} className={'pl' + (active ? ' active' : '') + (id === me ? ' me' : '')} style={{ ['--c' as string]: colorHex[p.color] }} onClick={() => cities[0] && onFocus(cities[0])} title={cities.map(cityName).join(', ') || 'noch keine Stadt'}>
            <Avatar i={p.avatar} color={colorHex[p.color]} size={34} />
            <span className="pl-name">
              <ColorMark c={p.color} size={14} /> {id === me ? 'Du' : p.name}
              <small>
                {cities.length} {cities.length === 1 ? 'Stadt' : 'Städte'} · {p.landmarks.length} Sehensw.
              </small>
            </span>
            <span className="pl-ep">
              <ResIcon r="EP" size={16} />
              <b>{p.points}</b>
            </span>
            <span className="pl-res">
              {RES.map((r) => (
                <ResAmount key={r} r={r} n={p.stock[r]} size={12} />
              ))}
            </span>
          </button>
        )
      })}
    </aside>
  )
}

// ------------------------------------------------------------------ Spielende
function EndScreen({ g, onExit, onNewGame }: { g: Game; onExit: () => void; onNewGame: () => void }) {
  const { s, me } = g
  const ranking = [...s.players].sort((a, b) => b.points - a.points || b.landmarks.length - a.landmarks.length)
  const iWon = s.winners.includes(me)
  const maxP = Math.max(1, ...s.series.flat())
  const W = 320,
    H = 120
  const timeUp = s.log.some((e) => e.kind === 'timeUp')
  return (
    <Dialog wide label="Spielende" tone="ceremony">
      <div className="ceremony">
        <p className="kicker">{timeUp ? 'Die Zeit ist abgelaufen' : 'Fünf Epochen sind geschrieben'}</p>
        <h2>{iWon ? (s.winners.length > 1 ? 'Gemeinsamer Sieg!' : 'Du hast gewonnen!') : `Sieg: ${winnerText(s)}`}</h2>
        <ol className="podium">
          {ranking.map((p, i) => (
            <li key={p.id} className={s.winners.includes(p.id) ? 'winner' : ''} style={{ ['--c' as string]: colorHex[p.color] }}>
              <span className="place">{i + 1}.</span>
              <Avatar i={p.avatar} color={colorHex[p.color]} size={40} />
              <span className="pl-name">
                <b>{p.id === me ? 'Du' : p.name}</b>
                <small>
                  {settlementsOf(s, p.id).length} {settlementsOf(s, p.id).length === 1 ? 'Stadt' : 'Städte'} · {p.stats.roads} {p.stats.roads === 1 ? 'Straße' : 'Straßen'} · {p.stats.correct} richtige Antworten
                </small>
                <small>{p.landmarks.length ? 'Sehenswürdigkeiten: ' + p.landmarks.map((l) => landmarkById(l)?.name ?? l).join(', ') : 'keine Sehenswürdigkeit'}</small>
              </span>
              <span className="pl-ep big">
                <ResIcon r="EP" size={22} />
                <b>{p.points}</b>
              </span>
            </li>
          ))}
        </ol>
        {s.series.length > 1 && (
          <figure className="series">
            <svg viewBox={`0 0 ${W} ${H + 16}`} role="img" aria-label="Europapunkte je Runde">
              {s.players.map((p) => (
                <polyline
                  key={p.id}
                  fill="none"
                  stroke={colorHex[p.color]}
                  strokeWidth={p.id === me ? 3 : 1.8}
                  points={[0, ...s.series.map((r) => r[p.id])].map((v, i) => `${(i / BALANCE.rounds) * (W - 10) + 5},${H - (v / maxP) * (H - 10)}`).join(' ')}
                />
              ))}
              {Array.from({ length: BALANCE.rounds + 1 }, (_, i) => (
                <text key={i} x={(i / BALANCE.rounds) * (W - 10) + 5} y={H + 13} fontSize="9" textAnchor={i === 0 ? 'start' : i === BALANCE.rounds ? 'end' : 'middle'} fill="#26333C">
                  {i === 0 ? 'Start' : 'R' + i}
                </text>
              ))}
            </svg>
            <figcaption>Europapunkte am Ende jeder Runde</figcaption>
          </figure>
        )}
        <p className="muted small">
          Spielzeit {formatTime(s.clock.used)} · Gleichstand: zuerst mehr Sehenswürdigkeiten, sonst gemeinsamer Sieg. Restvorrat: {amount(s.players[me].stock)}.
        </p>
        <div className="row center">
          <button className="btn primary" onClick={onNewGame}>
            Neue Partie
          </button>
          <button className="btn" onClick={onExit}>
            Hauptmenü
          </button>
        </div>
      </div>
    </Dialog>
  )
}
