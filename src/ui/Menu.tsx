import { useState } from 'react'
import {
  Play,
  GraduationCap,
  LibraryBig,
  Users,
  CalendarRange,
  Layers3,
  ChevronRight,
  ChevronLeft,
  Volume2,
  VolumeX,
  Settings2,
  Maximize,
  RotateCcw,
  BookOpen,
  Menu as MenuGlyph,
} from 'lucide-react'
import { Compass, Avatar } from './Art'
import { eras } from '../data/history'
import { countries, routes, cities } from '../data/board'
import {
  botNames,
  colors,
  roles,
  symbols,
  type GameConfig,
} from '../engine/model'
import { fullScreen, type Prefs } from './preferences'
import { roles as roleCards } from '../data/roles'
import { moduleNames, resolveModules, strategyOnly } from '../engine/v4'
import type { ModuleId } from '../engine/model'
export type Panel =
  | 'more'
  | 'rules'
  | 'archive'
  | 'settings'
  | 'credits'
  | 'saves'
  | 'setup'
  | 'presentation'
  | 'leave'
  | null
type MenuProps = {
  open: (p: Panel) => void
  setup: (quick: boolean) => void
  mode: (m: 'tutorial') => void
  resume: () => void
  saved: boolean
  muted: boolean
  mute: () => void
}
export function Tools({
  open,
  muted,
  mute,
}: {
  open: (p: Panel) => void
  muted: boolean
  mute: () => void
}) {
  return (
    <div className="tools">
      <button
        className="iconbtn"
        aria-label={muted ? 'Ton einschalten' : 'Ton stummschalten'}
        title="Ton umschalten"
        onClick={mute}
      >
        {muted ? <VolumeX /> : <Volume2 />}
      </button>
      <button
        className="iconbtn"
        aria-label="Einstellungen"
        title="Einstellungen"
        onClick={() => open('settings')}
      >
        <Settings2 />
      </button>
      <i />
      <button
        className="iconbtn"
        aria-label="Vollbild"
        title="Vollbild"
        onClick={fullScreen}
      >
        <Maximize />
      </button>
    </div>
  )
}
export function Mark() {
  return (
    <span className="brand">
      <Compass /> EUROPA
    </span>
  )
}
function Atlas() {
  return (
    <svg className="atlas" viewBox="0 0 900 680" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.5">
        {countries.map((c) => (
          <path key={c.id} d={c.path} />
        ))}
        {routes
          .filter((_, i) => i % 3 === 0)
          .map((r) => {
            const a = cities.find((c) => c.id === r.a)!,
              b = cities.find((c) => c.id === r.b)!
            return (
              <g key={r.id}>
                <path
                  className="mapflow"
                  d={
                    'M' +
                    a.x +
                    ' ' +
                    a.y +
                    ' Q ' +
                    a.x +
                    ' ' +
                    b.y +
                    ' ' +
                    b.x +
                    ' ' +
                    b.y
                  }
                  strokeDasharray="4 6"
                />
                <circle cx={a.x} cy={a.y} r="3" fill="currentColor" />
              </g>
            )
          })}
      </g>
    </svg>
  )
}
const roman = ['I', 'II', 'III', 'IV', 'V', 'VI']
export function Menu({
  open,
  setup,
  mode,
  resume,
  saved,
  muted,
  mute,
}: MenuProps) {
  const [scene, setScene] = useState(-1)
  const era = Math.max(0, scene)
  return (
    <main className="menu">
      <header className="mast">
        <Mark />
        <span className="edition-sign">Europa auf dem Spieltisch</span>
        <div className="menu-tools">
          <button className="bare" onClick={() => open('more')}>
            <MenuGlyph size={18} />
            Mehr
          </button>{' '}
          <Tools {...{ open, muted, mute }} />
        </div>
      </header>
      <section className="hero">
        <div
          key={scene}
          className="hero-art"
          style={{
            backgroundImage:
              'url(/art/' + (scene < 0 ? 'hero' : 'era-' + scene) + '.webp)',
          }}
        />
        <div className="hero-shade" />
        <Atlas />
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="fine-line" /> Historisches Brettspiel · Ausgabe 4.0
          </div>
          <h1>EUROPA</h1>
          <h2>Europa auf dem Spieltisch</h2>
          <p>
            Verbinde Städte, entwickle dein Handelsnetz und schreibe gemeinsam
            europäische Geschichte.
          </p>
          <div className="hero-actions">
            <button className="gold large" onClick={() => setup(false)}>
              <Play fill="currentColor" size={17} /> Spielen
            </button>
            <button className="glass large" onClick={resume} disabled={!saved}>
              <RotateCcw size={17} /> Spiel fortsetzen
            </button>
          </div>
          <div className="hero-meta">
            <span>
              <Users />
              4–6 Delegationen
            </span>
            <i />
            <span>
              <Layers3 />6 Epochen
            </span>
            <i />
            <span>
              <CalendarRange />
              1945–2020
            </span>
          </div>
        </div>
        <div className="scene-nav">
          <span className="eyebrow">
            Epoche {roman[era]} <span className="fine-line" />
          </span>
          <strong>{eras[era].name}</strong>
          <div>
            <span>{eras[era].range}</span>
            <button
              aria-label="Vorherige Epoche"
              onClick={() => setScene((era + 5) % 6)}
            >
              <ChevronLeft />
            </button>
            <button
              aria-label="Nächste Epoche"
              onClick={() => setScene((era + 1) % 6)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
      </section>
      <section className="menu-lower">
        <div className="mode-grid paths">
          {' '}
          <button className="mode-card" onClick={() => mode('tutorial')}>
            <div className="mode-img img-tut" />
            <div className="mode-info">
              <span className="mini">
                <GraduationCap />
                Geführt
              </span>
              <h3>Spielen lernen</h3>
              <span>Eine geführte Lernpartie in zwei Runden</span>
            </div>
            <ChevronRight className="mode-go" />
          </button>
          <button className="mode-card" onClick={() => open('archive')}>
            <div className="mode-img img-arc" />
            <div className="mode-info">
              <span className="mini">
                <LibraryBig />
                Sammlung
              </span>
              <h3>Geschichte entdecken</h3>
              <span>35 Geschichten, von 1945 bis 2020</span>
            </div>
            <ChevronRight className="mode-go" />
          </button>
        </div>
      </section>
      <footer className="menu-foot">
        <button onClick={() => open('more')}>
          <BookOpen />
          Spieltisch-Menü
        </button>
        <button onClick={() => open('presentation')}>Präsentationsmodus</button>
        <button className="credit-link" onClick={() => open('credits')}>
          Mitwirkende und Quellen
        </button>
      </footer>
    </main>
  )
}
export const defaultConfig: GameConfig = {
  name: 'Meine Delegation',
  mode: 'classic',
  color: 0,
  avatar: 0,
  rules: 4,
  bots: ['Clara', 'Emil', 'Sofia'],
  difficulty: 'Normal',
  autoStart: true,
}
const colorNames = [
  'Blau',
  'Burgunderrot',
  'Waldgrün',
  'Goldgelb',
  'Violett',
  'Petrol',
]
export function Setup({
  quick,
  start,
  prefs,
  change,
}: {
  quick: boolean
  start: (c: GameConfig) => void
  prefs: Prefs
  change: (p: Prefs) => void
}) {
  const [c, set] = useState<GameConfig>({
    ...defaultConfig,
    mode: quick ? 'strategy' : 'classic',
    autoStart: true,
    role: 0,
  })
  function patch(part: Partial<GameConfig>) {
    set({ ...c, ...part })
  }
  function count(n: number) {
    const bs = [...c.bots]
    while (bs.length < n) bs.push(botNames.find((b) => !bs.includes(b))!)
    return bs.slice(0, n)
  }
  const modules = resolveModules(c)
  const offered = (Object.keys(moduleNames) as ModuleId[]).filter(
    (k) => c.mode === 'strategy' || !strategyOnly.includes(k)
  )
  return (
    <form
      className="stack setup-form"
      onSubmit={(e) => {
        e.preventDefault()
        start({
          ...c,
          name: c.name.trim() || 'Meine Delegation',
          role: modules.roles
            ? c.role === 6 && !modules.specials
              ? 0
              : c.role
            : undefined,
        })
      }}
    >
      <fieldset className="setup-step">
        <legend>1 · Spielmodus</legend>
        <div className="edition-choices">
          {(['classic', 'strategy'] as const).map((m, i) => (
            <button
              type="button"
              className={'edition-choice ' + (m === c.mode ? 'selected' : '')}
              key={m}
              aria-pressed={m === c.mode}
              onClick={() => patch({ mode: m, autoStart: true })}
            >
              <img
                src={'/art/' + (i ? 'event-7' : 'era-0') + '.webp'}
                alt=""
              />
              <span>
                <small>
                  {i ? 'Für erfahrene Spieler' : 'Für den Einstieg empfohlen'}
                </small>
                <strong>
                  {i ? 'EUROPA – Strategiemodus' : 'Klassisches EUROPA'}
                </strong>
                <em>{i ? '12 Runden · 45–75 Min.' : '8 Runden · 30–45 Min.'}</em>
                <p>
                  {i
                    ? 'Forsche, stimme ab und meistere wechselnde Krisen.'
                    : 'Verbinde Städte, erfülle Aufträge und persönliche Ziele.'}
                </p>
              </span>
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="setup-step setup-quick">
        <legend>2 · Spieltisch</legend>
        <div className="setup-segment" role="radiogroup" aria-label="Spielerzahl">
          <span className="label">Delegationen am Tisch</span>
          <div>
            {[4, 5, 6].map((n) => (
              <button
                type="button"
                role="radio"
                key={n}
                aria-checked={c.bots.length + 1 === n}
                className={c.bots.length + 1 === n ? 'selected' : ''}
                onClick={() => patch({ bots: count(n - 1) })}
              >
                <b>{n}</b>
                <small>{n === 4 ? 'Quadrat' : n === 5 ? 'Fünfeck' : 'Sechseck'}</small>
              </button>
            ))}
          </div>
        </div>
        <div className="setup-segment" role="radiogroup" aria-label="Schwierigkeit">
          <span className="label">Schwierigkeit der Bots</span>
          <div>
            {(['Einfach', 'Normal', 'Schwer'] as const).map((x) => (
              <button
                type="button"
                role="radio"
                key={x}
                aria-checked={c.difficulty === x}
                className={c.difficulty === x ? 'selected' : ''}
                onClick={() => patch({ difficulty: x })}
              >
                <b>{x}</b>
              </button>
            ))}
          </div>
        </div>
      </fieldset>
      {modules.roles && (
        <fieldset className="setup-step">
          <legend>3 · Deine Spezialisierung</legend>
          <div className="role-choices">
            {roleCards.map((r, i) =>
              i === 6 && !modules.specials ? null : (
              <button
                type="button"
                key={r.name}
                aria-pressed={c.role === i}
                className={'role-card ' + (c.role === i ? 'selected' : '')}
                onClick={() => patch({ role: i })}
              >
                <i aria-hidden="true">{r.icon}</i>
                <b>{r.short}</b>
                <small>{r.text}</small>
              </button>
              )
            )}
          </div>
          <p className="hint">
            Jede Spezialisierung hat genau einen kleinen Vorteil. Die Bots
            erhalten eine zufällige andere Rolle.
          </p>
        </fieldset>
      )}
      <button className="gold large">
        <Play size={16} />
        Partie starten
      </button>
      <details className="setup-details">
        <summary>Erweiterte Einstellungen</summary>
        <div className="stack">
          <div className="form-grid">
            <label>
              Name deiner Delegation
              <input
                value={c.name}
                maxLength={30}
                onChange={(e) => patch({ name: e.target.value })}
                required
              />
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={c.autoStart}
                onChange={(e) => patch({ autoStart: e.target.checked })}
              />
              Startstädte automatisch verteilen
            </label>
          </div>
          <div className="form-grid">
            <div>
              <span className="label">Spielerfarbe</span>
              <div className="swatches">
                {colors.map((color, i) => (
                  <button
                    type="button"
                    aria-label={colorNames[i]}
                    aria-pressed={i === c.color}
                    key={i}
                    style={{ background: color }}
                    onClick={() => patch({ color: i })}
                  >
                    {symbols[i]}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className="label">Wappen</span>
              <div className="swatches">
                {['Tempel', 'Feder', 'Schiff', 'Sonne'].map((x, i) => (
                  <button
                    type="button"
                    aria-label={x}
                    aria-pressed={i === c.avatar}
                    key={x}
                    onClick={() => patch({ avatar: i })}
                  >
                    <Avatar i={i} />
                  </button>
                ))}
              </div>
            </div>
          </div>
          <h3>Gegendelegationen</h3>
          <div className="bot-list">
            {c.bots.map((b, i) => (
              <label key={i}>
                <span
                  className="crest"
                  style={{
                    color:
                      colors[
                        [0, 1, 2, 3, 4, 5].filter((n) => n !== c.color)[i]
                      ],
                  }}
                >
                  <Avatar i={i + 1} />
                </span>
                <select
                  aria-label={'Persönlichkeit ' + (i + 1)}
                  value={b}
                  onChange={(e) =>
                    patch({
                      bots: c.bots.map((x, j) =>
                        j === i ? (e.target.value as typeof b) : x
                      ),
                    })
                  }
                >
                  {botNames.map((x) => (
                    <option key={x} disabled={x !== b && c.bots.includes(x)}>
                      {x}
                    </option>
                  ))}
                </select>
                <small>{roles[b]}</small>
              </label>
            ))}
          </div>
          <h3>Spielmodule</h3>
          <div className="module-list">
            {offered.map((k) => (
              <label className="check" key={k}>
                <input
                  type="checkbox"
                  checked={modules[k]}
                  onChange={(e) =>
                    patch({ modules: { ...c.modules, [k]: e.target.checked } })
                  }
                />
                {moduleNames[k]}
                {strategyOnly.includes(k) && <small> · optional, Strategie</small>}
              </label>
            ))}
          </div>
          <div className="form-grid">
            <label>
              Musik · {prefs.music} %
              <input
                type="range"
                min="0"
                max="100"
                value={prefs.music}
                onChange={(e) => change({ ...prefs, music: +e.target.value })}
              />
            </label>
            <label>
              Tempo der Bots
              <select
                value={prefs.speed}
                onChange={(e) =>
                  change({
                    ...prefs,
                    speed: e.target.value as Prefs['speed'],
                    fast: e.target.value !== 'normal',
                  })
                }
              >
                <option value="normal">Gut verfolgbar</option>
                <option value="fast">Schnell</option>
                <option value="instant">Sofort</option>
              </select>
            </label>
          </div>
        </div>
      </details>
    </form>
  )
}
