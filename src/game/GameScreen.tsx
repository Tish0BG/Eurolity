/** Spielansicht: Karte, obere Leiste, eigenes Tableau, Ereignisfenster. */
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type MutableRefObject, type ReactNode } from 'react'
import { Hammer, Handshake, Landmark as LandmarkIcon, Menu as MenuIcon, ScrollText, SkipForward } from 'lucide-react'
import { BALANCE, RES, sectorName, sectorText, type SectorId } from '../core/balance'
import { formatTime } from '../core/clock'
import { capitals, links } from '../core/map'
import { colorHex, type GameAction, type GameState, type LogEntry } from '../core/model'
import { getLegalActions, nextIncome, sabotageTargets, settlementsOf, validateAction, winnerText } from '../core/rules'
import { epochs, isTestContent } from '../content'
import { landmarkById } from '../data/landmarks'
import { Avatar, ColorMark, Logo, ResAmount, ResIcon } from '../ui/brand'
import { Emblem } from '../ui/emblems'
import { presentationsFor, usePresentation } from './presentation'
import { PresentationLayer } from './PresentationLayer'
import { computeTerritory } from '../rendering/territory'
import { FlyLayer, useFlights } from './FlyLayer'
import { play, setMusicEpoch, type Prefs } from '../ui/settings'
import { exportSession, type Session } from '../ui/saves'
import type { WorldView } from '../rendering/hexWorld'
import { COMPASS_FILL, CompassDial, SPIN_MS } from './Compass'
import { CompassDialog, EffectDialog, EpochIntro, OfferDialog, QuestionDialog, QuestionResult, lastSpin, useTicker, Dialog } from './dialogs'
import { GameMap } from './Map'
import { ChroniclePanel, actorOfEntry, type ChronicleItem } from './Chronicle'
import { InvestPanel, StartCard, TargetCard, TradePanel } from './panels'
import { amount, cityName, describe, type Message } from './text'
import { humanOf, useGame, type Game, type NetOptions } from './useGame'
import { ONLINE_AUTO_ACK } from '../net/room'
import type { TutAction, Tutorial } from './tutorial'
import { TutorialGuide } from './tutorial'

interface Props {
  session: Session
  prefs: Prefs
  setPrefs: (p: Prefs) => void
  onExit: () => void
  onNewGame: () => void
  onRules: () => void
  tutorial?: Tutorial
  /** Online-Partie: Steuerung (Gastgeber oder Gast) */
  net?: NetOptions
  online?: OnlineProps
  /** Zugriff auf die Spielsteuerung von außen (Gastgeber: Aktionen der Gäste anwenden) */
  gameRef?: MutableRefObject<Game | null>
}
export interface OnlineProps {
  code: string
  host: boolean
  /** Hinweise der Verbindung (Warten auf Mitspieler, Gastgeber getrennt) */
  banner?: ReactNode
  /** Partie für alle beenden (nur Gastgeber) */
  onCloseRoom?: () => void
}
type Toast = Message & { id: number }

export function GameScreen({ session, prefs, setPrefs, onExit, onNewGame, onRules, tutorial, net, online, gameRef }: Props) {
  const [menu, setMenu] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [chronicle, setChronicle] = useState<ChronicleItem[]>([])
  const [showLog, setShowLog] = useState(false)
  const [panel, setPanel] = useState<'build' | 'invest' | 'trade' | null>(null)
  // Bedien-Dock unten: seine Höhe hält die 3D-Kamera frei; Ressourcenfelder nur ohne sichtbare Tischkarten
  const [tableView, setTableView] = useState(prefs.graphics !== '2d')
  const [dockH, setDockH] = useState(0)
  const dockRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = dockRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setDockH(Math.round(el.getBoundingClientRect().height)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  /** Baumodus nur für eine Figurenart (Klick auf den Vorrat am Tisch) */
  const [buildKind, setBuildKind] = useState<'settle' | 'upgrade' | 'road' | null>(null)
  const [target, setTarget] = useState<{ kind: 'city' | 'link'; id: string } | null>(null)
  /** Stadt der gewählten Sehenswürdigkeit im Investieren-Fenster (Kamera fährt hin) */
  const [investCity, setInvestCity] = useState<string | null>(null)
  const [effects, setEffects] = useState<{ city: string; kind: 'build' | 'shake' | 'glow'; n: number }[]>([])
  const [shownSpin, setShownSpin] = useState(() => lastSpin(session.state)?.i ?? -1)
  /** Index der zuletzt wirklich beendeten Kompassdrehung (Tisch, Fenster oder kleines Bild) */
  const [tableStopped, setTableStopped] = useState(() => lastSpinAny(session.state)?.i ?? -1)
  const firstSpin = useRef(lastSpinAny(session.state)?.i ?? -1)
  const [sabCity, setSabCity] = useState<string | null>(null)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [cinematic, setCinematic] = useState(false)
  const counter = useRef(0)
  const fast = new URLSearchParams(location.search).has('schnell')
  const pres = usePresentation(fast ? 0 : prefs.reduceMotion ? 0.6 : 1)
  const presRef = useRef(pres)
  presRef.current = pres
  const fl = useFlights(!prefs.reduceMotion && !fast)
  const flyRef = useRef(fl.fly)
  flyRef.current = fl.fly

  /** Meldungen ab einer Kompassdrehung (Feld, Bonus, Effekte) erst zeigen, wenn die Scheibe stillsteht */
  const deferred = useRef<{ key: number; entries: LogEntry[]; s: GameState }[]>([])
  const meRef = useRef(net ? net.seat : humanOf(session.state))
  const onLog = useCallback((all: LogEntry[], s: GameState, force = false) => {
    const me = meRef.current
    const msgs: Toast[] = []
    const logged: ChronicleItem[] = []
    let entries = all
    if (!force) {
      const at = all.findIndex((e) => e.kind === 'spin')
      const spinNow = lastSpinAny(s)
      if (at >= 0 && spinNow) {
        deferred.current.push({ key: spinNow.i, entries: all.slice(at), s })
        entries = all.slice(0, at)
      } else if (deferred.current.length) {
        // was nach einer noch drehenden Scheibe kommt, bleibt in der Reihenfolge dahinter
        deferred.current.push({ key: deferred.current[deferred.current.length - 1].key, entries: all, s })
        entries = []
      }
    }
    for (const e of entries) {
      const m = describe(s, e, me)
      const big = presentationsFor(s, [e], me, presRef.current.nextId)
      presRef.current.push(big)
      if (m) {
        const t = { ...m, id: ++counter.current }
        logged.push({ ...t, kind: e.kind, p: actorOfEntry(e), round: s.round, pass: s.pass ?? 1 })
        // Was groß gezeigt wird, erscheint nicht zusätzlich als Kurzmeldung (bleibt aber in der Chronik)
        if (!big.length) msgs.push(t)
      }
      const n = ++counter.current
      if (e.kind === 'settle' || e.kind === 'upgrade') setEffects((x) => [...x.slice(-6), { city: e.city, kind: 'build', n }])
      if (e.kind === 'invest' && m?.city) setEffects((x) => [...x.slice(-6), { city: m.city!, kind: 'glow', n }])
      if (e.kind === 'sabotage') {
        setEffects((x) => [...x.slice(-6), { city: e.city, kind: 'shake', n }])
        if (e.target === me) play('sabotage')
      }
      if (e.kind === 'income' && e.p === me && e.total.K + e.total.I + e.total.W > 0) {
        play('income')
        // kurz warten, bis Karte und Leiste stehen
        setTimeout(() => {
          for (const row of e.rows)
            flyRef.current(`[data-city="${row.city}"]`, (r) => `[data-testid="res-${r}"]`, (['K', 'I', 'W'] as const).map((r) => ({ r, n: row[r] })).filter((x) => x.n > 0), '.pl.me')
        }, 250)
      }
      if (e.kind === 'rob') flyRef.current(`.pl[data-player="${e.target}"]`, () => `.pl[data-player="${e.p}"]`, RES.map((r) => ({ r, n: e.take[r] })).filter((x) => x.n > 0))
      if (e.kind === 'rob' && e.target === me) play('robbed')
      if (e.kind === 'epoch') play('epoch')
      if (e.kind === 'gameEnd') play('end')
    }
    if (logged.length) setChronicle((c) => [...c, ...logged].slice(-120))
    if (msgs.length) {
      setToasts((t) => [...t, ...msgs].slice(-4))
      for (const m of msgs) setTimeout(() => setToasts((t) => t.filter((x) => x.id !== m.id)), m.mine ? 6000 : 4200)
    }
  }, [])

  const g = useGame(session, {
    // Computer spielen in menschlichem Tempo: eine Aktion nach der anderen, gut zu verfolgen
    botDelay: fast ? 30 : prefs.botSpeed === 'fast' ? 600 : 1500,
    paused: menu,
    // Bots warten auch, bis eine Kompassdrehung wirklich stillsteht (Tisch oder Bild)
    // Online warten die anderen nicht auf die eigenen Einblendungen
    hold: net ? false : pres.blocking,
    holdIf: (st) => (lastSpinAny(st)?.i ?? -1) > Math.max(tableStopped, firstSpin.current),
    autoAck: fast ? 100 : net ? ONLINE_AUTO_ACK : null,
    // Online halten Einblendungen nichts an; die Pause lässt Zugbanner und Fragehinweis bei allen durchlaufen
    revealDelay: fast ? 50 : net ? 2600 : prefs.reduceMotion ? 150 : 480,
    onLog,
    net,
  })
  if (gameRef) gameRef.current = g
  const { s, me } = g
  meRef.current = me
  const my = s.players[me]
  const spin = lastSpin(s)
  // letzte Drehung überhaupt (auch wenn der Zug danach endete)
  const anySpin = lastSpinAny(s)
  const spinningNow = !!anySpin && anySpin.i > Math.max(tableStopped, firstSpin.current)
  const unseenSpin = spin && spin.i > shownSpin
  /** Kompass läuft oder sein Ergebnis ist noch nicht gezeigt: dann ist keine andere Aktion möglich. */
  const compassBusy = spinningNow || (s.active === me && (s.phase === 'compass' || !!unseenSpin || (s.phase === 'effect' && s.sector === 'aussetzen')))
  const busyRef = useRef(compassBusy)
  busyRef.current = compassBusy
  /** Eigene Aktionsphase: nur dann darf gehandelt und investiert werden */
  const ownTurn = s.phase === 'actions' && s.active === me && !compassBusy
  const myTurn = ownTurn && !s.offer
  tutorial?.observe(s, compassBusy)
  // Lernpartie: nur der Knopf des aktuellen Schritts ist frei und leuchtet
  const [, tutTick] = useReducer((x: number) => x + 1, 0)
  useEffect(() => tutorial?.subscribe(tutTick), [tutorial])
  const tutAllow = tutorial && s.phase !== 'end' ? tutorial.allowed() : null
  const tutOk = (a: TutAction) => !tutAllow || tutAllow.includes(a)
  const tutCls = (a: TutAction) => (tutAllow?.includes(a) && (a === 'end' || a === 'trade' || a === 'invest' ? !compassBusy : myTurn) ? ' tut-target' : '')

  // Karte folgt fremden Aktionen nicht automatisch; Ziele werden hervorgehoben
  const view = useMemo<WorldView>(() => {
    const cities = new Set<string>()
    const ls = new Set<string>()
    const chk = (a: GameAction) => !validateAction(s, { ...a, ms: 0 } as GameAction)
    if (s.phase === 'setup' && s.setupOrder[s.slot] === me) capitals.forEach((c) => chk({ type: 'pick', city: c.id }) && cities.add(c.id))
    if (s.phase === 'effect' && s.active === me && s.sector === 'sabotage') sabotageTargets(s, me).forEach((c) => cities.add(c))
    if (myTurn && panel === 'build') {
      if (!buildKind || buildKind === 'road') links.forEach((l) => chk({ type: 'road', link: l.id }) && ls.add(l.id))
      const kinds = buildKind === 'road' ? [] : buildKind ? [buildKind] : (['settle', 'upgrade'] as const)
      capitals.forEach((c) => {
        if (kinds.some((t) => chk({ type: t, city: c.id }))) cities.add(c.id)
      })
    }
    return { cities, links: ls, selected: target?.kind === 'city' ? target.id : null, me, territory: prefs.territory }
  }, [s, me, myTurn, panel, buildKind, target, prefs.territory])

  const onPick = useCallback(
    (kind: 'city' | 'link' | 'supply', id: string) => {
      const cur = g.s
      if (kind === 'supply') {
        // Figur aus dem eigenen Vorrat: Baumodus nur für diese Art
        play('click')
        const mineNow = cur.phase === 'actions' && cur.active === g.me && !cur.offer && !busyRef.current
        if (!mineNow) {
          const t = { text: busyRef.current ? 'Warte, bis der Europakompass sein Ergebnis zeigt.' : 'Bauen geht nur in deiner Aktionsphase.', tone: 'info' as const, mine: true, id: ++counter.current }
          setToasts((x) => [...x, t].slice(-4))
          setTimeout(() => setToasts((x) => x.filter((y) => y.id !== t.id)), 3500)
          return
        }
        setPanel('build')
        setBuildKind(id as 'settle' | 'upgrade' | 'road')
        setTarget(null)
        return
      }
      if (cur.phase === 'setup' && cur.setupOrder[cur.slot] === g.me && kind === 'city') {
        // Erst die Infokarte zeigen; gewählt wird mit „Hier starten“
        play('click')
        setTarget({ kind: 'city', id })
        return
      }
      if (cur.phase === 'effect' && cur.active === g.me && cur.sector === 'sabotage' && kind === 'city') return setSabCity(id)
      play('click')
      setTarget({ kind, id })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [g.s, g.me]
  )

  useEffect(() => {
    setMusicEpoch(s.round - 1)
    return () => setMusicEpoch(0)
  }, [s.round])
  useEffect(() => {
    if (!myTurn) setPanel((p) => (p === 'build' || !ownTurn ? null : p))
  }, [myTurn, ownTurn])
  // Während der Kompass dreht, schließen offene Fenster (Handeln, Investieren, Zielkarte)
  useEffect(() => {
    if (!compassBusy) return
    setPanel(null)
    setTarget(null)
    setConfirmEnd(false)
  }, [compassBusy])

  // ---------------------------------------------------------------- Zentrales Fenster (höchstens eines)
  // Auf schmalen Bildschirmen (Handy hochkant) liegt der Tischrand außerhalb des Bildes: Kompass dann im Fenster
  const narrow = useMedia('(max-width: 760px), (orientation: portrait) and (max-width: 1024px)')
  const onTable = prefs.graphics !== '2d' && !narrow
  let modal: React.ReactNode = null
  if (s.phase === 'end') modal = <EndScreen g={g} onExit={onExit} onNewGame={onNewGame} onStage={setCinematic} quick={fast || prefs.reduceMotion} />
  else if (s.phase === 'epoch') modal = <EpochIntro g={g} />
  // Die Frage erscheint erst, wenn das Zugbanner („Du bist am Zug“) ganz zu sehen war.
  else if (s.phase === 'question') modal = (pres.current || spinningNow) && !s.question!.shown ? null : <QuestionDialog key={s.question!.id + s.turn} g={g} />
  else if (s.phase === 'questionResult') modal = <QuestionResult key={'r' + s.turn} g={g} />
  else if (s.active === me && (s.phase === 'compass' || unseenSpin))
    modal = <CompassDialog key={'c' + s.turn} g={g} shownSpin={shownSpin} table={onTable ? tableStopped : undefined} onStopped={(k) => setTableStopped((x) => Math.max(x, k))} onDone={setShownSpin} reduce={prefs.reduceMotion} />
  else if (s.phase === 'effect' && s.active === me) modal = <EffectDialog g={g} pickCity={sabCity} onPickCity={setSabCity} />
  else if (s.offer && (s.offer.counter ? s.offer.from : s.offer.to) === me) modal = <OfferDialog key={JSON.stringify(s.offer)} g={g} />

  // Bots: Kompass als kleines Bild-im-Bild
  // Sicherung: Meldet der Tisch keinen Stillstand (Szene lädt noch, Tab verdeckt), gilt die Drehung nach Ablauf als beendet.
  const spinIndex = anySpin?.i ?? -1
  useEffect(() => {
    if (spinIndex <= Math.max(tableStopped, firstSpin.current)) return
    const t = setTimeout(() => setTableStopped((x) => Math.max(x, spinIndex)), SPIN_MS + 4000)
    return () => clearTimeout(t)
  }, [spinIndex, tableStopped])
  useEffect(() => {
    const ready = deferred.current.filter((d) => d.key <= tableStopped)
    if (!ready.length) return
    deferred.current = deferred.current.filter((d) => d.key > tableStopped)
    for (const d of ready) onLog(d.entries, d.s, true)
  }, [tableStopped, onLog])
  // In 3D dreht der Kompass am Tischrand; das Fenster zeigt dann nur Knopf und Ergebnis.
  const tableSpin = onTable && anySpin && anySpin.e.kind === 'spin' && anySpin.i > firstSpin.current ? { key: anySpin.i, sector: anySpin.e.sector, angle: anySpin.e.angle, player: anySpin.e.p } : null
  // Fremde Drehung: Anzeige bis zum Stillstand, danach solange der Zug dieser Delegation läuft
  const botSpin =
    !!anySpin && anySpin.e.kind === 'spin' && (anySpin.e.p !== me || (spinningNow && s.active !== me)) && s.phase !== 'end' && (spinningNow || (s.active === anySpin.e.p && !!spin && s.phase !== 'question' && s.phase !== 'questionResult' && s.phase !== 'epoch'))
  const income = nextIncome(s, me)
  // Solange der eigene Kompass noch dreht, zeigt die Leiste den Bonus noch nicht (sonst verrät sie das Ergebnis).
  const pendingBonus = unseenSpin && s.active === me ? s.log.slice(spin!.i).find((e) => e.kind === 'bonus' && e.p === me) : undefined
  const shown = (r: (typeof RES)[number]) => my.stock[r] - (pendingBonus && pendingBonus.kind === 'bonus' ? pendingBonus.gain[r] : 0)
  // Auch in der Spielerliste erscheint ein Kompassbonus erst nach dem Stillstand (bzw. für mich nach dem Ergebnisfenster)
  const hiddenGain = (() => {
    if (!anySpin || !(spinningNow || (anySpin.e.kind === 'spin' && anySpin.e.p === me && unseenSpin))) return null
    const b = s.log.slice(anySpin.i).find((e) => e.kind === 'bonus')
    return b && b.kind === 'bonus' ? { p: b.p, gain: b.gain } : null
  })()
  const ended = s.phase === 'end'
  // Kamera: nur beim Bauen (Bauplätze, gewähltes Ziel), bei der Startstadt und beim Investieren näher heran, sonst Grundstellung
  // Beim Bauen ohne gewähltes Ziel: alle gültigen Bauplätze ins Bild
  const buildArea = myTurn && panel === 'build' && !target ? [...[...view.cities].map((c) => 'c:' + c), ...[...view.links].map((l) => 'l:' + l)].sort().join(' ') : ''
  const camFocus: { kind: 'city' | 'link' | 'area'; id: string } | null =
    modal || ended
      ? null
      : target && (s.phase === 'setup' ? target.kind === 'city' : myTurn)
        ? target
        : panel === 'invest' && investCity
          ? { kind: 'city', id: investCity }
          : buildArea
            ? { kind: 'area', id: buildArea }
            : null

  // Ein Hinweis über dem Dock (statt mehrerer Banner über der Karte)
  const hint: ReactNode =
    s.phase === 'setup' && !(target && target.kind === 'city') ? (
      s.setupOrder[s.slot] === me ? (
        <span role="status">
          <b>Wähle deine Starthauptstadt.</b> Frei sind die hervorgehobenen Städte.
        </span>
      ) : (
        <span role="status">{s.players[s.setupOrder[s.slot]].name} wählt eine Starthauptstadt …</span>
      )
    ) : modal || ended ? null : s.phase === 'compass' && s.active !== me ? (
      <span role="status">
        <Avatar i={s.players[s.active].avatar} color={colorHex[s.players[s.active].color]} size={22} /> {s.players[s.active].name} dreht den Europakompass …
      </span>
    ) : spinningNow ? (
      <span role="status">Der Europakompass dreht sich …</span>
    ) : myTurn && !panel && !target ? (
      <span>
        <b>Dein Zug:</b> bauen, handeln, investieren – dann „Zug beenden“.
      </span>
    ) : s.phase !== 'setup' && s.active !== me ? (
      <span role="status">
        <Avatar i={s.players[s.active].avatar} color={colorHex[s.players[s.active].color]} size={22} /> {s.players[s.active].name} ist am Zug …
      </span>
    ) : null
  const resSlots = (
    <div className="my-res">
      {RES.map((r) => (
        <span key={r} className="res-slot" title={`${my.stock[r]} ${{ K: 'Kapital', I: 'Industrie', W: 'Wissen', D: 'Diplomatie' }[r]}${r !== 'D' && income[r] ? ` · nächste Einnahme +${income[r]}` : ''}`}>
          <ResIcon r={r} size={24} />
          <b key={shown(r)} data-testid={'res-' + r}>{shown(r)}</b>
          {r !== 'D' && income[r] > 0 && <small>+{income[r]}</small>}
        </span>
      ))}
      <span className="res-slot ep" title="Europapunkte">
        <ResIcon r="EP" size={24} />
        <b data-testid="res-EP">{my.points}</b>
      </span>
    </div>
  )

  return (
    <div className={'game' + (modal ? ' has-modal' : '') + (tableView && prefs.graphics !== '2d' ? ' table-view' : '')} style={{ ['--dock-h' as string]: dockH + 'px' }}>
      <TopBar g={g} onMenu={() => setMenu(true)} online={!!online} />
      <main className="stage">
        <GameMap s={s} view={view} onPick={onPick} compass={tableSpin} onCompassStop={(k) => setTableStopped((x) => Math.max(x, k))} graphics={prefs.graphics} reduceMotion={prefs.reduceMotion} mood={prefs.mood} grid={prefs.grid} cinematic={cinematic} onTerritory={(t) => setPrefs({ ...prefs, territory: t })} focus={camFocus} effects={effects} onFallback={() => setPrefs({ ...prefs, graphics: '2d' })} inset={dockH ? dockH + 10 : 0} onTableView={setTableView} compassLabel={botSpin && onTable && anySpin && anySpin.e.kind === 'spin' ? <SpinCaption key={anySpin.i} s={s} me={me} player={anySpin.e.p} sector={anySpin.e.sector} done={tableStopped >= anySpin.i} /> : null} />
        <PlayerList g={g} hidden={hiddenGain} />
        {botSpin && !onTable && anySpin && anySpin.e.kind === 'spin' && (
          <BotCompass name={s.players[anySpin.e.p].name} sector={anySpin.e.sector} angle={anySpin.e.angle} spinKey={anySpin.i} reduce={prefs.reduceMotion} table={onTable} tableStopped={tableStopped} onStopped={(k) => setTableStopped((x) => Math.max(x, k))} />
        )}
        {target && !modal && s.phase === 'setup' && target.kind === 'city' && <StartCard g={g} city={target.id} onClose={() => setTarget(null)} />}
        {target && !modal && s.phase !== 'setup' && (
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
        {panel === 'invest' && !modal && <InvestPanel g={g} onClose={() => (setPanel(null), setInvestCity(null))} onFocus={setInvestCity} />}
        {panel === 'trade' && !modal && <TradePanel g={g} onClose={() => setPanel(null)} />}
        <div className={'left-stack' + (tutorial && !ended ? ' with-tutorial' : '')}>
        {tutorial && !ended && <TutorialGuide t={tutorial} s={s} onExit={onExit} />}
        <div className="toasts" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={'toast ' + t.tone + (t.mine ? ' mine' : '')}>
              {t.text}
            </div>
          ))}
        </div>
        </div>
        {showLog && <ChroniclePanel items={chronicle} s={s} me={me} onClose={() => setShowLog(false)} />}
        <FlyLayer flights={fl.flights} />
        <PresentationLayer p={pres.current} ready={pres.ready} onAck={pres.ack} s={s} />
        {confirmEnd && myTurn && (
          <Dialog title="Zug wirklich beenden?">
            <p>Du kannst noch {possibleActions(s) === 1 ? 'eine Aktion' : `${possibleActions(s)} Aktionen`} bezahlen (Bauen oder Investieren).</p>
            <div className="row-end">
              <button className="btn" autoFocus onClick={() => setConfirmEnd(false)}>
                Zurück
              </button>
              <button
                className="btn primary"
                onClick={() => {
                  setConfirmEnd(false)
                  g.act({ type: 'end' })
                }}
              >
                Trotzdem beenden
              </button>
            </div>
          </Dialog>
        )}
        {online?.banner}
        <div className="dock" ref={dockRef}>
          <div className="dock-hint" aria-live="polite">
            {hint}
          </div>
          <div className={'dock-bar' + (myTurn ? ' my-turn' : '')}>
            {resSlots}
            <div className="actions-bar">
              <button className={'btn action' + (panel === 'build' ? ' on' : '') + tutCls('build')} disabled={!myTurn || !tutOk('build')} onClick={() => (setPanel(panel === 'build' ? null : 'build'), setBuildKind(null), setTarget(null))} title="Gültige Bauplätze auf der Karte anzeigen">
                <Hammer size={20} /> Bauen
              </button>
              <button className={'btn action' + (panel === 'trade' ? ' on' : '') + tutCls('trade')} disabled={!ownTurn || !tutOk('trade')} title={ownTurn ? undefined : 'Handeln nur im eigenen Zug'} onClick={() => (setPanel(panel === 'trade' ? null : 'trade'), setTarget(null))}>
                <Handshake size={20} /> Handeln
              </button>
              <button className={'btn action' + (panel === 'invest' ? ' on' : '') + tutCls('invest')} disabled={!ownTurn || !tutOk('invest')} title={ownTurn ? undefined : 'Investieren nur im eigenen Zug'} onClick={() => (setPanel(panel === 'invest' ? null : 'invest'), setTarget(null))}>
                <LandmarkIcon size={20} /> Investieren
              </button>
              <button
                className={'btn action end-turn' + (myTurn ? tutCls('end') : '')}
                disabled={!myTurn || !tutOk('end')}
                onClick={() => {
                  setPanel(null)
                  setTarget(null)
                  if (prefs.confirmEnd && possibleActions(s) > 0) setConfirmEnd(true)
                  else g.act({ type: 'end' })
                }}
              >
                <SkipForward size={20} /> Zug beenden
              </button>
            </div>
            <div className="tools">
              <button className="icon" title="Chronik" aria-label="Chronik" onClick={() => setShowLog(!showLog)}>
                <ScrollText size={20} />
              </button>
            </div>
          </div>
        </div>
      </main>
      {modal}
      {menu && (
        <Dialog title={online ? 'Menü' : 'Pause'} label="Spielmenü" onClose={() => setMenu(false)}>
          <p className="muted">{online ? `Online-Partie ${online.code} · Die Partie läuft für alle weiter.` : 'Die Spielzeit ist angehalten.'}</p>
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
            {!online && (
              <button className="btn" onClick={() => exportSession(g.session)}>
                Spielstand als Datei sichern
              </button>
            )}
            <button className="btn" onClick={onExit}>
              {online ? 'Zum Hauptmenü (du kannst wieder beitreten)' : 'Zum Hauptmenü (Partie bleibt gespeichert)'}
            </button>
            {online?.onCloseRoom && (
              <button className="btn danger" onClick={online.onCloseRoom}>
                Partie für alle beenden
              </button>
            )}
          </div>
        </Dialog>
      )}
    </div>
  )
}

// ------------------------------------------------------------------ Obere Leiste
function TopBar({ g, onMenu, online }: { g: Game; onMenu: () => void; online?: boolean }) {
  useTicker(500)
  const { s } = g
  const e = epochs[Math.max(0, s.round - 1)]
  const running = s.phase !== 'end' && !g.paused
  const played = s.clock.played + (running ? g.elapsed() / 1000 : 0)
  const active = s.phase === 'setup' ? s.players[s.setupOrder[s.slot]] : s.players[s.active]
  return (
    <header className="topbar">
      <Logo size={30} />
      <div className="tb-epoch">
        <small>
          Epoche {s.round} von {BALANCE.rounds}
        </small>
        <b>
          {e.period.label} {isTestContent(e) && <span className="badge test">Testinhalt</span>}
        </b>
      </div>
      <div className="tb-round" title={`Jede Epoche hat ${BALANCE.passes} Runden; in jeder Runde ist jede Delegation einmal am Zug.`}>
        <small>Runde</small>
        <b data-testid="round">
          {s.pass ?? 1} von {BALANCE.passes}
        </b>
        <span className="pass-dots" aria-hidden="true">
          {Array.from({ length: BALANCE.passes }, (_, i) => (
            <i key={i} className={i + 1 < (s.pass ?? 1) ? 'done' : i + 1 === (s.pass ?? 1) ? 'now' : ''} />
          ))}
        </span>
      </div>
      <div className={'tb-time' + (g.paused ? ' paused' : '')} title={g.paused ? (online ? 'Die Partie wartet auf eine Delegation.' : 'Die Stoppuhr ist angehalten.') : 'Gespielte Zeit dieser Partie'}>
        <small>Spielzeit</small>
        <b data-testid="time">{formatTime(played)}</b>
      </div>
      <div className="tb-active">
        <small>Am Zug</small>
        <b data-testid="active" key={active?.id ?? -1} className="tb-active-name">
          {active && (
            <>
              <span className="tb-face" style={{ ['--c' as string]: colorHex[active.color] }}>
                <Avatar i={active.avatar} color={colorHex[active.color]} size={22} />
              </span>
              <ColorMark c={active.color} size={14} /> {active.id === g.me ? 'Du' : active.name}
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

// ------------------------------------------------------------------ Delegationen
function PlayerList({ g, hidden }: { g: Game; hidden: { p: number; gain: Record<string, number> } | null }) {
  const { s, me } = g
  return (
    <aside className="players" aria-label="Delegationen">
      {s.order.map((id) => {
        const p = s.players[id]
        const cities = settlementsOf(s, id)
        const active = (s.phase === 'setup' ? s.setupOrder[s.slot] : s.active) === id
        return (
          <div key={id} data-player={id} className={'pl' + (active ? ' active' : '') + (id === me ? ' me' : '')} style={{ ['--c' as string]: colorHex[p.color] }} title={cities.map(cityName).join(', ') || 'noch keine Stadt'}>
            <span className="face">
              <Avatar i={p.avatar} color={colorHex[p.color]} size={38} />
              <Emblem id={p.emblem ?? p.id} color={colorHex[p.color]} size={16} />
            </span>
            <span className="pl-main">
              <span className="pl-top">
                <b className="pl-name">{id === me ? 'Du' : p.name}</b>
                <span className="pl-ep" title="Europapunkte">
                  <ResIcon r="EP" size={16} />
                  <b key={p.points}>{p.points}</b>
                </span>
              </span>
              <span className="pl-sub">
                {active ? (
                  <span className="pl-turn">
                    <i aria-hidden="true" /> am Zug
                  </span>
                ) : (
                  <>
                    {cities.length} {cities.length === 1 ? 'Stadt' : 'Städte'} · {p.landmarks.length} Sehensw.
                  </>
                )}
              </span>
              <span className="pl-res">
                {RES.map((r) => (
                  <ResAmount key={r} r={r} n={p.stock[r] - (hidden && hidden.p === id ? hidden.gain[r] : 0)} size={14} />
                ))}
              </span>
            </span>
          </div>
        )
      })}
    </aside>
  )
}

// ------------------------------------------------------------------ Spielende
function EndScreen({ g, onExit, onNewGame, onStage, quick }: { g: Game; onExit: () => void; onNewGame: () => void; onStage: (flight: boolean) => void; quick: boolean }) {
  const { s, me } = g
  // Siegerehrung: zuerst eine kurze Kamerafahrt über die Karte, dann die Rangliste
  const [flight, setFlight] = useState(!quick)
  useEffect(() => {
    onStage(flight)
    if (!flight) return
    const t = setTimeout(() => setFlight(false), 5000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flight])
  useEffect(() => () => onStage(false), [onStage])
  const area = useMemo(() => {
    const t = computeTerritory(s)
    const n: number[] = s.players.map(() => 0)
    for (const o of t.values()) if (o >= 0) n[o]++
    return n
  }, [s])
  if (flight)
    return (
      <div className="ceremony-flight" role="status">
        <p className="kicker">Fünf Epochen sind geschrieben</p>
        <h2>Siegerehrung</h2>
        <button className="btn primary" onClick={() => setFlight(false)}>
          Ergebnis zeigen
        </button>
      </div>
    )
  const ranking = [...s.players].sort((a, b) => b.points - a.points || b.landmarks.length - a.landmarks.length)
  const iWon = s.winners.includes(me)
  const maxP = Math.max(1, ...s.series.flat())
  const W = 320,
    H = 120
  return (
    <Dialog wide label="Spielende" tone="ceremony">
      <div className="ceremony">
        <p className="kicker">Fünf Epochen sind geschrieben</p>
        <h2>{iWon ? (s.winners.length > 1 ? 'Gemeinsamer Sieg!' : 'Du hast gewonnen!') : s.winners.length > 1 ? winnerText(s) : `Sieg: ${winnerText(s)}`}</h2>
        <ol className="podium">
          {ranking.map((p, i) => (
            <li key={p.id} className={s.winners.includes(p.id) ? 'winner' : ''} style={{ ['--c' as string]: colorHex[p.color] }}>
              <span className="place">{i + 1}.</span>
              <Avatar i={p.avatar} color={colorHex[p.color]} size={40} />
              <Emblem id={p.emblem ?? p.id} color={colorHex[p.color]} size={28} />
              <span className="pl-name">
                <b>{p.id === me ? 'Du' : p.name}</b>
                <small>
                  {settlementsOf(s, p.id).length} {settlementsOf(s, p.id).length === 1 ? 'Stadt' : 'Städte'} · {p.stats.roads} {p.stats.roads === 1 ? 'Straße' : 'Straßen'} · {p.stats.correct} {p.stats.correct === 1 ? 'richtige Antwort' : 'richtige Antworten'}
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
        <table className="before-after">
          <caption>Vorher – nachher: Zu Beginn hatte jede Delegation eine Stadt, keine Straße und keine Europapunkte.</caption>
          <thead>
            <tr>
              <th>Delegation</th>
              <th>Städte</th>
              <th>Straßen</th>
              <th>Gebiet (Felder)</th>
              <th>Sehensw.</th>
              <th>EP</th>
            </tr>
          </thead>
          <tbody>
            {ranking.map((p) => (
              <tr key={p.id} style={{ ['--c' as string]: colorHex[p.color] }}>
                <th>
                  <ColorMark c={p.color} size={12} /> {p.id === me ? 'Du' : p.name}
                </th>
                <td>1 → {settlementsOf(s, p.id).length}</td>
                <td>0 → {Object.values(s.roads).filter((o) => o === p.id).length}</td>
                <td>{area[p.id]}</td>
                <td>{p.landmarks.length}</td>
                <td>
                  <b>{p.points}</b>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {s.series.length > 1 && (
          <figure className="series">
            <svg viewBox={`0 0 ${W} ${H + 16}`} role="img" aria-label="Europapunkte je Epoche">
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
            <figcaption>Europapunkte am Ende jeder Epoche</figcaption>
          </figure>
        )}
        <p className="muted small">
          Spielzeit {formatTime(s.clock.played)} · Gleichstand: zuerst mehr Sehenswürdigkeiten, sonst gemeinsamer Sieg. Restvorrat: {amount(s.players[me].stock)}.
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

/** Anzahl bezahlbarer Bau- und Investitionsaktionen in der eigenen Aktionsphase (ohne Markt und Handel). */
function possibleActions(s: GameState) {
  return getLegalActions(s).filter((a) => a.type !== 'end' && a.type !== 'market' && a.type !== 'reply').length
}

/** Tischansicht: wer gerade dreht, nach dem Stillstand das Ergebnis – als Beschriftung über dem Kompass (folgt der Kamera). */
function SpinCaption({ s, me, player, sector, done }: { s: GameState; me: number; player: number; sector: SectorId; done: boolean }) {
  const p = s.players[player]
  const who = player === me ? 'Du' : p.name
  return (
    <div className={'spin-caption' + (done ? ' done' : '')} style={{ ['--c' as string]: colorHex[p.color], ['--s' as string]: COMPASS_FILL[sector] }} role="status" aria-live="polite" data-testid="spin-caption">
      <Avatar i={p.avatar} color={colorHex[p.color]} size={40} />
      <div>
        <span className="spin-caption-kicker">Europakompass</span>
        {done ? (
          <b key="r">
            {who}: <span className="spin-caption-sector">{sectorName[sector]}</span>
          </b>
        ) : (
          <b key="d">
            {player === me ? 'Du drehst' : `${who} dreht`}
            <span className="spin-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </b>
        )}
        {done && <small>{sectorText[sector]}</small>}
      </div>
    </div>
  )
}

/** Kleiner Kompass bei fremden Zügen: Der Feldname erscheint erst, wenn die Scheibe stillsteht. */
function BotCompass({ name, sector, angle, spinKey, reduce, table, tableStopped, onStopped }: { name: string; sector: SectorId; angle: number; spinKey: number; reduce: boolean; table: boolean; tableStopped: number; onStopped: (k: number) => void }) {
  const [stoppedAt, setStoppedAt] = useState(-1)
  const done = table ? tableStopped >= spinKey : stoppedAt === spinKey
  return (
    <div className={'compass-pip' + (done ? ' done' : '') + (table ? ' on-table' : '')} aria-live="polite">
      {!table && <CompassDial result={{ sector, angle }} spinKey={spinKey} size={120} reduce={reduce} onStop={(k) => (setStoppedAt(k), onStopped(k))} />}
      <span>
        {name}: {done ? <b>{sectorName[sector]}</b> : <i>dreht …</i>}
      </span>
    </div>
  )
}

function lastSpinAny(s: GameState) {
  for (let i = s.log.length - 1; i >= 0; i--) {
    const e = s.log[i]
    if (e.kind === 'spin') return { e, i }
  }
  return null
}

/** Media-Query als Zustand */
function useMedia(q: string) {
  const [m, setM] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(q).matches)
  useEffect(() => {
    const mq = matchMedia(q)
    const on = () => setM(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [q])
  return m
}
