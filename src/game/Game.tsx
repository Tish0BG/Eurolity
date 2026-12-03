import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Lightbulb,
  Menu as MenuGlyph,
  ScrollText,
  Shield,
  Star,
  Target as GoalIcon,
  X,
  Check,
} from 'lucide-react'
import { animateIncome } from './incomeAnimation'
import {
  sectors,
  sectorText,
  tradeOpen,
  supply,
  projectCities,
} from '../engine/tableRules'
import { balanceFor } from '../engine/balance'
import { EuropePanel, CompassOdds } from './Europe'
import { capacity, buildingNames, type BuildingKind } from '../engine/model'
import type { TableView } from '../rendering/scene'
import { Board, type Target } from './Board'
import {
  Investments,
  Location,
  MissionCards,
  Trading,
  type Execute,
} from './Actions'
import {
  EndCard,
  HistoryCard,
  Income,
  PhaseContent,
  stabilityInfo,
  stabilityName,
} from './Phases'
import { Mark, Tools, type Panel } from '../ui/Menu'
import type { Prefs } from '../ui/preferences'
import { Portrait, ResourceToken, ActionToken } from '../ui/Tokens'
import { eras, events } from '../data/history'
import { dynamics } from '../data/strategy'
import { score, routeById, breakdown, network } from '../engine/missions'
import { getLegalActions, applyAction, validateAction } from '../engine/rules'
import { actionTitle, regularIncome, suggestions } from '../engine/preview'
import { botAction, botTarget } from '../engine/bots'
import { roleOf } from '../engine/v4'
import { turnGuide, actionCount } from './guide'
import {
  colors,
  epoch,
  eventIndex,
  totalRounds,
  resources,
  labels,
  symbols,
  modeName,
  type GameState,
  type GameAction,
  type Resource,
} from '../engine/model'
const Tabletop = lazy(() => import('../rendering/Tabletop'))
type Sheet =
  | 'compass'
  | 'location'
  | 'goals'
  | 'trade'
  | 'invest'
  | 'income'
  | 'timeline'
  | 'stability'
  | 'stats'
  | 'assistant'
  | 'log'
  | 'choices'
  | 'europe'
  | null
type Props = {
  s: GameState
  doIt: Execute
  open: (p: Panel) => void
  panel: Panel
  archive: (title: string) => void
  prefs: Prefs
  setPrefs: (p: Prefs) => void
  muted: boolean
  mute: () => void
  again: () => void
  help: (chapter: string) => void
  home: () => void
}
const phaseNames = {
  draft: 'Startstadt wählen',
  missions: 'Deine persönlichen Ziele',
  event: 'Historisches Ereignis',
  income: 'Deine Einnahmen',
  decision: 'Europäische Entscheidung',
  quiz: 'Freiwillige Wissensfrage',
  choice: 'Historische Entscheidung',
  summary: 'Deine Rundenbilanz',
  end: 'Endauswertung',
  turn: 'Spielzug',
}
const actions = [
  ['build', 'Bauen', 'Eine Stadt entwickeln'],
  ['route', 'Verbinden', 'Dein Netz erweitern'],
  ['trade', 'Handeln', 'Ressourcen tauschen'],
  ['invest', 'Investieren', 'Europa gemeinsam stärken'],
] as const
const guideTexts = [
  'Sammle Europapunkte durch Städte, Verbindungen und gemeinsame Projekte. Dein Punktestand steht auf deinem Spielertableau.',
  'Kapital finanziert Vorhaben, Industrie ermöglicht Bauten. Wissen und Diplomatie helfen bei Forschung und Zusammenarbeit.',
  'Verbinde zwei Städte. Die markierte Route schließt an dein Netz an.',
  'Errichte am Ende deiner neuen Route eine Handelsvertretung. Sie produziert ab der nächsten Runde.',
  'Du hast beide Aktionen genutzt. Beende deinen Zug und beobachte die Gegendelegationen.',
  'Deine neue Vertretung produziert jetzt mit. Vergleiche die Herkunft der Einnahmen mit deinem ersten Zug.',
  'Tausche zuerst mit einer Delegation. Unterstütze danach ein gemeinsames Projekt.',
  'Du kennst die Grundregeln. Setze die Lernpartie mit deinen eigenen Entscheidungen fort.',
]
function readLesson(s: GameState) {
  if (s.config.mode !== 'learn') return -1
  try {
    const x = JSON.parse(localStorage.getItem('europa2-lernweg') || 'null')
    if (x?.seed === s.seed && x.seq === s.history.length) return x.step
  } catch {}
  if (s.round > 2) return -1
  if (s.round === 2)
    return s.phase === 'event' || s.phase === 'income'
      ? 5
      : s.edition?.used[0].includes('project')
        ? 7
        : 6
  if (s.phase === 'event') return 0
  if (s.phase === 'income') return 1
  return s.players[0].buildings.length > 2
    ? 4
    : s.players[0].routes.length
      ? 3
      : 2
}
export default function Game({
  s,
  doIt,
  open,
  panel,
  archive,
  prefs,
  setPrefs,
  muted,
  mute,
  again,
  home,
  help,
}: Props) {
  const [sheet, setSheet] = useState<Sheet>(null),
    [selection, setSelection] = useState<Target | null>(null),
    [figure, setFigure] = useState<BuildingKind | null>(null),
    [mapMode, setMapMode] = useState<'build' | 'route' | null>(null),
    [initial, setInitial] = useState<GameAction | null>(null),
    [filter, setFilter] = useState<Resource | undefined>(),
    [detailPlayer, setDetailPlayer] = useState(0),
    [focus, setFocus] = useState<{ city: string; n: number } | null>(null),
    [botPlan, setBotPlan] = useState<GameAction | null>(null),
    [notice, setNotice] = useState(''),
    [lesson, setLesson] = useState(() => readLesson(s)),
    [timed, setTimed] = useState(false),
    [viewEndBoard, setViewEndBoard] = useState(false),
    [sceneView, setSceneView] = useState<TableView>('table'),
    [gpuFailed, setGpuFailed] = useState(false)
  const view = s.version >= 3 && !gpuFailed && !prefs.flat ? sceneView : 'map'
  const [tradePartner, setTradePartner] = useState<number | undefined>()
  const worker = useRef<Worker | null>(null)
  useEffect(
    () => () => {
      worker.current?.terminate()
      worker.current = null
    },
    []
  )
  const me = s.players[0],
    human = s.active === 0 && s.phase === 'turn' && !s.offer,
    can = human && s.ap > 0 && s.table?.sector !== null,
    guide = lesson >= 0 && s.config.mode === 'learn',
    earnedIncome = regularIncome(s, 0),
    currentEvent = events[eventIndex(s)]
  const guideState = turnGuide(s, { mapMode, botPlan })
  const { inputOffer, auto, forced } = guideState
  const phaseTitle = inputOffer
    ? 'Deine Antwort ist gefragt'
    : phaseNames[s.phase]
  const status = guideState.status || phaseTitle
  const legal = useMemo(() => (human ? getLegalActions(s) : []), [s, human])
  const tip = useMemo(
    () => (prefs.assistant && !guide ? suggestions(s)[0] : undefined),
    [s, prefs.assistant, guide]
  )
  const lessonAction = useMemo(() => {
    if (!guide || !can) return null
    if (lesson === 2) {
      for (const a of legal) {
        if (a.type !== 'route') continue
        const r = routeById.get(a.route)!,
          net = network(me),
          c = net.has(r.a) ? r.b : r.a
        if (net.has(c)) continue
        const after = applyAction(s, a)
        if (!validateAction(after, { type: 'build', city: c, kind: 'office' }))
          return a
      }
    }
    if (lesson === 3)
      return (
        legal.find((a) => a.type === 'build' && a.kind === 'office') ?? null
      )
    if (lesson === 6)
      return s.edition?.used[0].includes('offer')
        ? (legal.find((a) => a.type === 'project') ?? null)
        : (legal.find((a) => a.type === 'offer' && a.give !== 'industrie') ??
            legal.find((a) => a.type === 'offer') ??
            null)
    return null
  }, [s, legal, lesson, guide, can, me])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !panel) {
        setSheet(null)
        setMapMode(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [panel])
  function dismiss() {
    setSheet(null)
    setInitial(null)
  }
  function choose(t: Target) {
    if (
      guide &&
      lessonAction &&
      ['route', 'build'].includes(lessonAction.type)
    ) {
      if (
        (lessonAction.type === 'route'
          ? lessonAction.route
          : lessonAction.type === 'build'
            ? lessonAction.city
            : '') !== t.id
      )
        return
    }
    setSelection(t)
    setSheet('location')
    setInitial(
      mapMode === 'build' && figure && t.kind === 'city'
        ? { type: 'build', city: t.id, kind: figure }
        : null
    )
  }
  function show(a: GameAction) {
    setInitial(a)
    if (a.type === 'procure') {
      setFilter(a.resource)
      setSheet('income')
      return
    }
    if (a.type === 'build' || a.type === 'route') {
      const t: Target =
        a.type === 'build'
          ? { kind: 'city', id: a.city }
          : { kind: 'route', id: a.route }
      setSelection(t)
      setFocus({
        city: a.type === 'build' ? a.city : routeById.get(a.route)!.b,
        n: performance.now(),
      })
      if (a.type === 'build') setFigure(a.kind)
      setMapMode(a.type)
      setSheet('location')
    } else
      setSheet(
        a.type === 'offer' || a.type === 'market'
          ? 'trade'
          : a.type === 'mission'
            ? 'goals'
            : 'invest'
      )
  }
  function execute(a: GameAction) {
    const problem = validateAction(s, a)
    if (problem) {
      setNotice(problem)
      return
    }
    if (guide && can && lessonAction && a.type !== 'reply') {
      if (a.type !== lessonAction.type) return
      if (
        a.type === 'build' &&
        lessonAction.type === 'build' &&
        (a.city !== lessonAction.city || a.kind !== lessonAction.kind)
      )
        return
      if (
        a.type === 'route' &&
        lessonAction.type === 'route' &&
        a.route !== lessonAction.route
      )
        return
    }
    if (s.phase === 'income' && a.type === 'next' && !prefs.reduce)
      animateIncome(s)
    if (
      s.phase === 'turn' &&
      s.active === 0 &&
      a.type !== 'end' &&
      a.type !== 'reply'
    ) {
      const next = applyAction(s, a),
        delta = score(next, next.players[0]) - score(s, me),
        income = regularIncome(next, 0)
      const extra = resources
        .filter((r) => income[r] > earnedIncome[r])
        .map(
          (r) =>
            '+' + (income[r] - earnedIncome[r]) + ' ' + labels[r] + ' pro Runde'
        )
      setNotice(
        [
          next.log.at(-1)?.text ?? actionTitle(a, s),
          delta ? '+' + delta + ' Europapunkte.' : '',
          ...extra,
        ]
          .filter(Boolean)
          .join(' · ')
      )
      if (!prefs.reduce) {
        const owner = document.querySelector('.mat-owner em')
        if (delta && owner)
          owner.animate(
            [
              { transform: 'scale(1)', color: '#72532b' },
              { transform: 'scale(1.16)', color: '#8a4c13' },
              { transform: 'scale(1)' },
            ],
            { duration: 570 }
          )
        for (const r of resources)
          if (next.players[0].stock[r] !== me.stock[r])
            document.querySelector('[data-resource="' + r + '"] b')?.animate(
              [
                { opacity: 0.4, transform: 'translateY(-5px)' },
                { opacity: 1, transform: 'translateY(0)' },
              ],
              { duration: 430 }
            )
      }
    }
    if (guide) {
      if (lesson === 0 && a.type === 'next') setLesson(1)
      if (lesson === 1 && s.phase === 'income') setLesson(2)
      if (lesson === 2 && a.type === 'route') setLesson(3)
      if (lesson === 3 && a.type === 'build') setLesson(4)
      if (lesson === 4 && a.type === 'end') setLesson(5)
      if (lesson === 5 && s.round === 2 && s.phase === 'income') setLesson(6)
      if (lesson === 6 && a.type === 'project') setLesson(7)
    }
    dismiss()
    setMapMode(null)
    doIt(a)
  }
  useEffect(() => {
    if (s.config.mode === 'learn')
      try {
        localStorage.setItem(
          'europa2-lernweg',
          JSON.stringify({ seed: s.seed, seq: s.history.length, step: lesson })
        )
      } catch {}
  }, [s, lesson])
  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => setNotice(''), 4200)
    return () => clearTimeout(id)
  }, [notice])
  useEffect(() => {
    if (!auto) {
      setBotPlan(null)
      return
    }
    let timer: ReturnType<typeof setTimeout> | undefined,
      alive = true
    const plan = (a: GameAction) => {
      if (!alive) return
      setBotPlan(a)
      const place = botTarget(a)
      if (place && prefs.speed === 'normal' && prefs.follow)
        setFocus({ city: place, n: s.history.length })
      timer = setTimeout(
        () => doIt(a),
        prefs.speed === 'instant'
          ? 15
          : prefs.speed === 'fast' || prefs.presentation
            ? 160
            : 850
      )
    }
    if (s.version >= 3 && typeof Worker !== 'undefined') {
      try {
        worker.current ??= new Worker(
          new URL('../engine/delegate.worker.ts', import.meta.url),
          { type: 'module' }
        )
        worker.current.onmessage = (e) => plan(e.data)
        worker.current.onerror = () => {
          worker.current?.terminate()
          worker.current = null
          plan(botAction(s))
        }
        worker.current.postMessage(s)
      } catch {
        plan(botAction(s))
      }
    } else plan(botAction(s))
    return () => {
      alive = false
      clearTimeout(timer)
      if (worker.current) worker.current.onmessage = null
    }
  }, [s, auto, prefs.speed, prefs.presentation, prefs.follow, doIt])
  const answerKey = inputOffer
    ? 'offer-' + s.history.length
    : s.phase === 'decision' && s.active === 0
      ? 'vote-' + s.round
      : ''
  const openRef = useRef(open)
  openRef.current = open
  useEffect(() => {
    if (answerKey) {
      setSheet(null)
      setMapMode(null)
      openRef.current(null)
    }
  }, [answerKey])
  useEffect(() => {
    setTimed(false)
    if (s.phase === 'turn' && s.turn >= 0) {
      setTimed(true)
      const t = setTimeout(() => setTimed(false), 1500)
      return () => clearTimeout(t)
    }
  }, [s.round, s.turn, s.phase])
  useEffect(() => {
    if (forced) {
      setSheet(null)
      setMapMode(null)
    }
  }, [forced, s.phase])
  const drawerTitle =
    sheet === 'location'
      ? selection?.id
      : sheet === 'income'
        ? filter
          ? labels[filter] + ' pro Runde'
          : 'Deine Einnahmen'
        : (
            {
              compass: 'Europakompass',
              goals: 'Deine Ziele',
              trade: 'Handeln',
              invest: 'Investieren',
              timeline: 'Europäische Chronik',
              stability: 'Zustand Europas',
              stats: s.players[detailPlayer].name,
              assistant: 'Spielassistent',
              log: 'Ereignisprotokoll',
              europe: 'Aufträge und Spezialisierung',
              choices:
                mapMode === 'route'
                  ? 'Erreichbare Verbindungen'
                  : 'Baubare Standorte',
            } as Record<string, string>
          )[sheet ?? '']
  const lessonTarget =
    lessonAction?.type === 'route'
      ? { kind: 'route' as const, id: lessonAction.route }
      : lessonAction?.type === 'build'
        ? { kind: 'city' as const, id: lessonAction.city }
        : null
  const actualTarget =
    auto && botPlan?.type === 'build'
      ? { kind: 'city' as const, id: botPlan.city }
      : auto && botPlan?.type === 'route'
        ? { kind: 'route' as const, id: botPlan.route }
        : (lessonTarget ?? selection)
  function mainAction(k: (typeof actions)[number][0]) {
    dismiss()
    setFigure(null)
    setTradePartner(undefined)
    if (k === 'build' || k === 'route') {
      setMapMode(k)
      setSelection(null)
    } else {
      setMapMode(null)
      setSheet(k)
    }
  }
  const prompt = guideState.prompt
  function scenePick(id: string) {
    const value = id.slice(id.indexOf(':') + 1)
    if (id === 'figure:route' && can) mainAction('route')
    else if (id.startsWith('figure:') && can) {
      mainAction('build')
      setFigure(value as BuildingKind)
    } else if (id.startsWith('city:')) choose({ kind: 'city', id: value })
    else if (id.startsWith('route:')) choose({ kind: 'route', id: value })
    else if (id.startsWith('seat:')) {
      setDetailPlayer(+value)
      setSheet('stats')
    } else if (id.startsWith('project:')) {
      show({ type: 'project', index: +value })
      setFocus({ city: projectCities[+value], n: performance.now() })
    } else if (id === 'compass') {
      if (human && s.table?.sector === null) execute({ type: 'spin' })
      else setSheet('compass')
    } else if (id === 'history') setSheet('timeline')
  }
  const titleText = sheet ? drawerTitle : phaseTitle
  return (
    <main className={'game edition-game ' + (s.table ? 'third-edition' : '')}>
      <header className="table-head">
        <button
          className="bare"
          onClick={() => open('leave')}
          aria-label="Hauptmenü öffnen"
        >
          <Mark />
        </button>
        <button className="year-button" onClick={() => setSheet('timeline')}>
          <CalendarDays size={16} />
          <b>{currentEvent.date}</b>
          <span>{eras[epoch(s)].name}</span>
          <ChevronDown size={14} />
        </button>
        <button
          className="round-progress"
          aria-label="Zeitleiste öffnen"
          onClick={() => setSheet('timeline')}
        >
          <span>
            Runde{' '}
            <b>
              {s.round} von {totalRounds(s)}
            </b>
          </span>
          <i>
            {eras.map((e, i) => (
              <em key={e.range} className={i <= epoch(s) ? 'lit' : ''} />
            ))}
          </i>
        </button>
        <Tools {...{ open, muted, mute }} />
        <button
          className="iconbtn"
          aria-label="Spieltisch-Menü"
          onClick={() => open('more')}
        >
          <MenuGlyph />
        </button>
      </header>
      <div className="table-body">
        <section className="table-map">
          {s.table && (
            <div className="view-switch">
              <label>
                <span className="visually-hidden">Brettansicht</span>
                <select
                  aria-label="Brettansicht"
                  value={view}
                  onChange={(e) => {
                    const v = e.target.value as TableView
                    setGpuFailed(false)
                    setSceneView(v)
                    setPrefs({ ...prefs, flat: v === 'map' })
                  }}
                >
                  <option value="table">Tischansicht · 3D</option>
                  <option value="overview">Übersicht · 3D</option>
                  <option value="map">Klassische Karte · 2D</option>
                </select>
              </label>
            </div>
          )}
          {view !== 'map' ? (
            <Suspense
              fallback={
                <div className="scene-loading">
                  Der Spieltisch wird aufgebaut …
                </div>
              }
            >
              <Tabletop
                key={prefs.quality}
                quality={prefs.quality}
                figure={figure}
                s={s}
                mode={sheet === 'invest' ? 'invest' : mapMode}
                target={actualTarget}
                view={view}
                pick={scenePick}
                failure={() => {
                  setGpuFailed(true)
                  setNotice(
                    'Klassische Karte aktiv. Auf diesem Gerät ist die 3D-Ansicht gerade nicht verfügbar.'
                  )
                }}
                focus={focus}
                reduce={prefs.reduce || prefs.speed === 'instant'}
              />
            </Suspense>
          ) : (
            <Board
              s={s}
              choose={choose}
              target={actualTarget}
              focus={focus}
              networkId={sheet === 'stats' ? detailPlayer : null}
              building={mapMode !== null}
              mode={mapMode}
              flat={prefs.flat}
            />
          )}
          <div
            className={'portraits ' + (view !== 'map' ? 'portrait-rail' : '')}
          >
            {s.players.map((pl) => (
              <button
                key={pl.id}
                className={s.active === pl.id ? 'active' : ''}
                onClick={() => {
                  setDetailPlayer(pl.id)
                  setSheet('stats')
                }}
                aria-label={'Punktestand ' + pl.name}
              >
                <Portrait {...pl} isBot={!!pl.bot} size={38} />
                <span>
                  <b>{pl.name}</b>
                  <small style={{ color: colors[pl.color] }}>
                    {symbols[pl.color]} {score(s, pl)} EP
                  </small>
                </span>
              </button>
            ))}
          </div>
          <div className="board-folio">
            <button
              title={stabilityInfo(s.stability)}
              onClick={() => setSheet('stability')}
            >
              <Shield size={16} /> {stabilityName(s.stability)}{' '}
              <strong>{s.stability}/10</strong>
            </button>
            <button onClick={() => setSheet('timeline')}>
              <BookOpen size={16} /> Chronik
            </button>
          </div>
          {s.table && human && s.table.sector === null && (
            <div className="spin-prompt">
              <button
                className="gold"
                onClick={() => execute({ type: 'spin' })}
              >
                Europakompass drehen
              </button>
              <button
                aria-label="Kompassregel lesen"
                onClick={() => help('compass')}
              >
                ?
              </button>
            </div>
          )}
          {guide && !forced && s.table?.sector !== null && (
            <div className="lesson-card">
              <div className="row spread">
                <b>Lernpartie · {lesson + 1}/8</b>
                <button onClick={() => setLesson(-1)}>Überspringen</button>
              </div>
              <p>{guideTexts[lesson]}</p>
              {lessonAction && (
                <button className="gold" onClick={() => show(lessonAction)}>
                  {lessonAction.type === 'route'
                    ? 'Markierte Route wählen'
                    : lessonAction.type === 'build'
                      ? 'Neue Stadt wählen'
                      : lessonAction.type === 'offer'
                        ? 'Handel vorbereiten'
                        : 'Projekt auswählen'}
                </button>
              )}
              {lesson === 7 && (
                <button className="gold" onClick={() => setLesson(-1)}>
                  Selbstständig weiterspielen
                </button>
              )}
            </div>
          )}
          {!guide && !forced && tip && !sheet && !mapMode && (
            <div className="tip-strip">
              <Lightbulb size={17} />
              <span>
                <small>Spieltipp</small>
                {actionTitle(tip.a, s)}
              </span>
              <button
                onClick={() => {
                  setSheet('assistant')
                }}
              >
                Ansehen
              </button>
            </div>
          )}
          {mapMode && !sheet && (
            <div className="map-instruction">
              <span>{prompt}</span>
              {s.table && mapMode === 'build' && (
                <select
                  aria-label="Baufigur"
                  value={figure ?? ''}
                  onChange={(e) =>
                    setFigure((e.target.value || null) as BuildingKind | null)
                  }
                >
                  <option value="">Alle Figuren</option>
                  {Object.entries(buildingNames).map(([k, name]) => (
                    <option key={k} value={k}>
                      {name} · {supply(s, me, k as BuildingKind)}
                    </option>
                  ))}
                </select>
              )}
              <button onClick={() => setSheet('choices')}>Als Liste</button>
              <button
                aria-label="Auswahl beenden"
                onClick={() => setMapMode(null)}
              >
                <X size={15} />
              </button>
            </div>
          )}
          {timed &&
            human &&
            !sheet &&
            !prefs.reduce &&
            s.table?.sector !== null && (
              <div className="turn-flash">
                Du bist am Zug!
                <small>{actionCount(s.ap)} verfügbar</small>
              </div>
            )}
        </section>
        {(sheet || forced) && !panel && (
          <aside
            key={sheet ?? s.phase}
            className="context-sheet"
            aria-label={titleText}
          >
            <header>
              <small>
                {s.config.demo ? 'Demo-Spielstand · ' : ''}
                {modeName(s)} · Runde {s.round}
              </small>
              <div>
                <h2>{titleText}</h2>
                {sheet && (
                  <button aria-label="Panel schließen" onClick={dismiss}>
                    <X size={18} />
                  </button>
                )}
              </div>
            </header>
            <div className="sheet-content">
              {!sheet ? (
                <>
                  {guide && (
                    <div className="lesson-note">
                      <b>Lernschritt {lesson + 1} von 8</b>
                      <p>{guideTexts[lesson]}</p>
                      <button className="textbtn" onClick={() => setLesson(-1)}>
                        Anleitung überspringen
                      </button>
                    </div>
                  )}
                  <PhaseContent s={s} doIt={execute} archive={archive} />
                </>
              ) : sheet === 'compass' ? (
                <>
                  <h3>
                    {s.table?.sector != null
                      ? sectors[s.table.sector].name
                      : 'Der nächste Zug'}
                  </h3>
                  <p>
                    {s.table?.sector != null
                      ? sectorText(s, s.table.sector)
                      : 'Drehe zu Beginn deines Zuges. Der Effekt gilt nur für die aktive Delegation und diesen Zug.'}
                  </p>
                  {s.table && (
                    <CompassOdds s={s} />
                  )}
                  <button onClick={() => help('compass')}>
                    Kompass im Regelheft
                  </button>
                </>
              ) : sheet === 'location' && selection ? (
                <>
                  {view !== 'map' && selection.kind === 'city' && (
                    <button
                      className="textbtn"
                      onClick={() =>
                        setFocus({ city: selection.id, n: performance.now() })
                      }
                    >
                      Miniatur aus der Nähe ansehen
                    </button>
                  )}
                  <Location
                    key={selection.id}
                    figureChanged={setFigure}
                    s={s}
                    doIt={execute}
                    target={selection}
                    initial={initial}
                  />
                </>
              ) : sheet === 'trade' ? (
                <>
                  <Trading
                    key={tradePartner ?? -1}
                    s={s}
                    doIt={execute}
                    initial={initial}
                    partnerId={tradePartner}
                  />
                  {s.table && (
                    <button onClick={() => help('trade')}>
                      Handel im Regelheft
                    </button>
                  )}
                </>
              ) : sheet === 'invest' ? (
                <Investments
                  key={initial?.type === 'project' ? initial.index : 'all'}
                  s={s}
                  doIt={execute}
                  initial={initial}
                />
              ) : sheet === 'goals' ? (
                <MissionCards s={s} doIt={execute} />
              ) : sheet === 'income' ? (
                <>
                  <p>
                    {filter
                      ? 'Voraussichtlicher regulärer Ertrag bei heutigem Lagerbestand.'
                      : 'Zuletzt verbuchte Einnahmen deiner Delegation.'}
                  </p>
                  <Income s={s} filter={filter} paid={!filter} />
                  {s.table && filter && human && (
                    <button
                      disabled={
                        !!validateAction(s, {
                          type: 'procure',
                          resource: filter,
                        })
                      }
                      onClick={() =>
                        execute({ type: 'procure', resource: filter })
                      }
                    >
                      1 {labels[filter]} beschaffen · 1 Aktion
                    </button>
                  )}
                  {s.table && (
                    <button className="textbtn" onClick={() => help('income')}>
                      Ressourcen im Regelheft
                    </button>
                  )}
                  {filter && !!s.edition?.sources[0]?.length && (
                    <button onClick={() => setFilter(undefined)}>
                      Letzte Auszahlung ansehen
                    </button>
                  )}
                </>
              ) : sheet === 'timeline' ? (
                <>
                  <div className="timeline-list">
                    {eras.map((e, i) => (
                      <span
                        className={i === epoch(s) ? 'current' : ''}
                        key={e.range}
                      >
                        {e.range} · {e.name}
                      </span>
                    ))}
                  </div>
                  <HistoryCard s={s} archive={archive} />
                  {s.edition?.dynamic != null && (
                    <p className="notice">
                      Fiktive Spielsituation ·{' '}
                      {dynamics[s.edition.dynamic].description}
                    </p>
                  )}
                </>
              ) : sheet === 'assistant' ? (
                <>
                  <h3>{tip ? actionTitle(tip.a, s) : 'Dein nächster Schritt'}</h3>
                  <p>{tip?.reason ?? prompt}</p>
                  {tip && (
                    <button className="gold" onClick={() => show(tip.a)}>
                      Zeigen
                    </button>
                  )}
                  <button
                    className="textbtn"
                    onClick={() => {
                      setPrefs({ ...prefs, assistant: false })
                      dismiss()
                    }}
                  >
                    Assistent deaktivieren
                  </button>
                </>
              ) : sheet === 'stability' ? (
                <>
                  <Shield size={40} />
                  <h3>
                    {stabilityName(s.stability)} · {s.stability}/10
                  </h3>
                  <p>{stabilityInfo(s.stability)}</p>
                  <p>
                    Bei null verlieren alle gemeinsam. In der Krise könnt ihr
                    euch nach den Spielerzügen am Fonds beteiligen.
                  </p>
                  {s.config.mode === 'strategy' && (
                    <p>
                      Planbare Belastungen in den Runden{' '}
                      {(s.version >= 3
                        ? balanceFor(s).pressureRounds
                        : [5, 9, 11]
                      ).join(', ').replace(/, (\d+)$/, ' und $1')}{' '}
                      kosten je 2 Stabilität.
                    </p>
                  )}
                  {s.v4 && balanceFor(s).stability.tension > 0 && (
                    <p>
                      Ab Runde {balanceFor(s).stability.tensionFrom} wächst die
                      Spannung: Wird in einer Runde kein Gemeinschaftsprojekt
                      vollendet, verliert Europa {balanceFor(s).stability.tension}{' '}
                      Stabilität.
                    </p>
                  )}
                </>
              ) : sheet === 'stats' ? (
                <>
                  <div className="partner">
                    <Portrait
                      {...s.players[detailPlayer]}
                      isBot={!!detailPlayer}
                      size={58}
                    />
                    <h3>{score(s, s.players[detailPlayer])} Europapunkte</h3>
                  </div>
                  {Object.entries(breakdown(s, s.players[detailPlayer])).map(
                    ([k, v]) => (
                      <div className="detail-row" key={k}>
                        <span>{k}</span>
                        <b>{v}</b>
                      </div>
                    )
                  )}
                  {s.table && detailPlayer !== 0 && human && tradeOpen(s) && (
                    <button
                      className="gold"
                      onClick={() => {
                        setInitial(null)
                        setTradePartner(detailPlayer)
                        setSheet('trade')
                      }}
                    >
                      Handel anbieten
                    </button>
                  )}
                  {s.table && (
                    <details className="fold">
                      <summary>Verfügbare Spielfiguren</summary>
                      {(
                        [
                          'office',
                          'center',
                          'research',
                          'culture',
                          'route',
                        ] as const
                      ).map((k, i) => (
                        <p key={k}>
                          {
                            [
                              'Handelsvertretungen',
                              'Handelszentren',
                              'Forschungszentren',
                              'Kulturzentren',
                              'Verbindungen',
                            ][i]
                          }{' '}
                          · {supply(s, s.players[detailPlayer], k)}
                        </p>
                      ))}
                    </details>
                  )}
                  <h4>Öffentlicher Lagerbestand</h4>
                  {resources.map((r) => (
                    <div key={r} className="detail-row">
                      <span>{labels[r]}</span>
                      <b>{s.players[detailPlayer].stock[r]}</b>
                    </div>
                  ))}
                  <p>
                    Wer am Ende mit den Preisen die meisten Europapunkte hat,
                    gewinnt. Gemeinsam müsst ihr die Stabilität über null
                    halten.
                  </p>
                </>
              ) : sheet === 'europe' ? (
                <EuropePanel s={s} help={help} />
              ) : sheet === 'log' ? (
                <div className="log">
                  {[...s.log].reverse().map((l, i) => (
                    <p key={i}>
                      <small>Runde {l.round}</small>
                      {l.text}
                    </p>
                  ))}
                </div>
              ) : sheet === 'choices' ? (
                <div className="stack">
                  {legal
                    .filter(
                      (a) =>
                        a.type === mapMode &&
                        (!figure || a.type !== 'build' || a.kind === figure)
                    )
                    .map((a) => (
                      <button key={actionTitle(a, s)} onClick={() => show(a)}>
                        {actionTitle(a, s)}
                        <ChevronRight size={14} />
                      </button>
                    ))}
                  {!legal.some(
                    (a) =>
                      a.type === mapMode &&
                      (!figure || a.type !== 'build' || a.kind === figure)
                  ) && (
                    <p>
                      Hier ist gerade kein Bau möglich. Prüfe deinen
                      Lagerbestand oder tausche Ressourcen.
                    </p>
                  )}
                </div>
              ) : null}
            </div>
          </aside>
        )}
      </div>
      <div className={'turn-ribbon ' + (human ? 'own' : '')} role="status">
        <span className="turn-dot" />
        <strong>{status}</strong>
        {s.table && s.phase === 'turn' && (
          <button
            className="compass-status"
            onClick={() => setSheet('compass')}
          >
            {s.table.sector === null
              ? 'Kompass bereit'
              : sectors[s.table.sector].name}
          </button>
        )}
        <span>
          {notice && human
            ? [notice, s.ap === 0 ? prompt : ''].filter(Boolean).join(' · ')
            : prompt}
        </span>
        <button aria-label="Protokoll öffnen" onClick={() => setSheet('log')}>
          <ScrollText size={16} />
        </button>
      </div>
      <section className="player-mat">
        <div className="mat-upper">
          <button
            className="mat-owner"
            onClick={() => {
              setDetailPlayer(0)
              setSheet('stats')
            }}
          >
            <Portrait {...me} isBot={false} size={49} />
            <span>
              <small>Deine Delegation</small>
              <b>{me.name}</b>
              <em>
                <Star size={13} />
                {score(s, me)} Europapunkte
              </em>
            </span>
          </button>
          <div className="mat-resources">
            {resources.map((r) => (
              <button
                key={r}
                data-resource={r}
                onClick={() => {
                  setFilter(r)
                  setSheet('income')
                }}
                title={
                  'Voraussichtlicher regulärer Ertrag: +' +
                  earnedIncome[r] +
                  ' ' +
                  labels[r]
                }
              >
                <ResourceToken resource={r} size={42} />
                <span>
                  <small>{labels[r]}</small>
                  <b>
                    {me.stock[r]}
                    {(s.table || me.stock[r] >= 18) && (
                      <small> / {capacity(s)}</small>
                    )}
                  </b>
                  <em>+{earnedIncome[r]} pro Runde</em>
                </span>
              </button>
            ))}
          </div>
          {s.v4 && (s.v4.modules.orders || s.v4.modules.roles) && (
            <button className="mat-goals mat-orders" onClick={() => setSheet('europe')}>
              <ScrollText size={20} />
              <span>
                {s.v4.modules.orders ? 'Aufträge' : 'Rolle'}
                <small>
                  {s.v4.modules.orders
                    ? s.v4.orders.open.length + ' offen'
                    : roleOf(s, 0)?.short}
                </small>
              </span>
            </button>
          )}
          <button className="mat-goals" onClick={() => setSheet('goals')}>
            <GoalIcon size={20} />
            <span>
              Meine Ziele
              <small>
                {me.done.length} von {me.missions.length} erfüllt
              </small>
            </span>
          </button>
        </div>
        <div className="mat-lower">
          <div className="action-fan">
            {actions.map(([k, name, desc]) => (
              <button
                key={k}
                aria-label={name}
                disabled={
                  (!can &&
                    !(
                      k === 'trade' &&
                      human &&
                      (s.table
                        ? s.table.sector !== null && tradeOpen(s)
                        : s.retry)
                    )) ||
                  (k === 'trade' && !!s.table && !tradeOpen(s)) ||
                  !!(guide && lessonAction)
                }
                aria-pressed={mapMode === k || sheet === k}
                title={can ? desc : human ? 'Alle Aktionen genutzt.' : status}
                onClick={() => mainAction(k)}
              >
                <ActionToken action={k} size={39} />
                <span>
                  <b>{name}</b>
                  <small>{desc}</small>
                </span>
              </button>
            ))}
          </div>
          <div className="end-controls">
            <span className="action-pips" aria-hidden="true">
              {Array.from({ length: Math.max(2, human ? s.ap : 0) }, (_, i) => (
                <i key={i} className={human && i < s.ap ? 'available' : ''} />
              ))}
            </span>
            <small>{human
                ? s.ap
                  ? 'Noch ' + actionCount(s.ap)
                  : 'Keine Aktion mehr'
                : status}</small>
            <button
              className={'end-turn ' + (human && !s.ap ? 'gold' : '')}
              disabled={
                !human ||
                s.table?.sector === null ||
                !!(guide && can && lessonAction)
              }
              onClick={() => execute({ type: 'end' })}
            >
              Zug beenden <Check size={14} />
            </button>
          </div>
        </div>
      </section>
      {s.phase === 'end' &&
        !panel &&
        (viewEndBoard ? (
          <button
            className="return-results gold"
            onClick={() => setViewEndBoard(false)}
          >
            Zur Endauswertung
          </button>
        ) : (
          <EndCard
            s={s}
            home={home}
            again={again}
            board={() => setViewEndBoard(true)}
          />
        ))}
    </main>
  )
}
