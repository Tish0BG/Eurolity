/** Hauptmenü, Spielvorbereitung, Einstellungen, Mitwirkende. */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, BookOpen, Bot, ChevronRight, Download, GraduationCap, Library, Play, Save, Settings, Upload, Users } from 'lucide-react'
import { colorHex, colorIds, colorName, personalities, type ColorId, type Difficulty, type GameConfig } from '../core/model'
import { BALANCE } from '../core/balance'
import { AVATARS, Avatar, ColorMark, Logo } from './brand'
import { Emblem, EMBLEMS } from './emblems'
import { avatarInfo, Portrait } from './avatars'
import { exportLegacy, legacySaves, savedInfo } from './saves'
import { loadPrefs, type Prefs } from './settings'

export function Screen({ title, onBack, children, wide, lead, backLabel = 'Zurück' }: { title: string; onBack: () => void; children: ReactNode; wide?: boolean; lead?: ReactNode; backLabel?: string }) {
  // Der Titel steht groß über dem Inhalt; in der Kopfleiste erscheint er erst, wenn die Überschrift aus dem Bild gescrollt ist.
  const h1 = useRef<HTMLHeadingElement>(null)
  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    const el = h1.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting), { rootMargin: '-64px 0px 0px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <div className="screen dark">
      <header className={'screen-head' + (stuck ? ' stuck' : '')}>
        <button className="btn ghost" onClick={onBack}>
          <ArrowLeft size={18} /> {backLabel}
        </button>
        <span className="screen-title" aria-hidden="true">
          {title}
        </span>
        <Logo size={26} />
      </header>
      <section className={'screen-body' + (wide ? ' wide' : '')}>
        <h1 ref={h1}>{title}</h1>
        {lead && <p className="screen-lead">{lead}</p>}
        {children}
      </section>
    </div>
  )
}

export type MenuTarget = 'play' | 'rules' | 'history' | 'settings' | 'tutorial'
const MENU: { t: MenuTarget; label: string; hint: string; icon: ReactNode }[] = [
  { t: 'play', label: 'Spielen', hint: 'Offline gegen Computer oder online mit Freunden', icon: <Play size={22} /> },
  { t: 'tutorial', label: 'Tutorial', hint: 'Eine geführte erste Partie', icon: <GraduationCap size={22} /> },
  { t: 'rules', label: 'Spielregeln', hint: 'Alles Wichtige – auch als PDF', icon: <BookOpen size={22} /> },
  { t: 'history', label: 'Geschichte entdecken', hint: 'Epochen und Sehenswürdigkeiten', icon: <Library size={22} /> },
  { t: 'settings', label: 'Einstellungen', hint: 'Ton, Grafik, Spielstände, Über das Spiel', icon: <Settings size={22} /> },
]
export function MainMenu({ go, error }: { go: (t: MenuTarget) => void; error?: string | null }) {
  return (
    <div className="menu-screen">
      <div className="menu-bg" aria-hidden="true">
        {Array.from({ length: 42 }, (_, i) => (
          <span key={i} className="bg-hex" style={{ ['--i' as string]: i, left: `${(i * 37) % 100}%`, top: `${(i * 53) % 100}%` }} />
        ))}
      </div>
      <MenuDiorama />
      <main className="menu-card">
        <Logo size={64} light claim />
        <nav className="menu-list" aria-label="Hauptmenü">
          {MENU.map((m, i) => (
            <button key={m.t} className={'menu-item' + (i === 0 ? ' primary' : '')} style={{ ['--d' as string]: i }} onClick={() => go(m.t)}>
              <span className="mi-icon" aria-hidden="true">
                {m.icon}
              </span>
              <span>
                <b>{m.label}</b>
                <small>{m.hint}</small>
              </span>
              <ChevronRight className="mi-go" size={20} aria-hidden="true" />
            </button>
          ))}
        </nav>
        {error && <p className="error">{error}</p>}
        <p className="menu-foot">EUROLITY {VERSION_LABEL} · offizielle Version</p>
      </main>
    </div>
  )
}
export const VERSION = '1.0.1'
/** Anzeigename der Version */
export const VERSION_LABEL = '1.0'

/** Bild für die Auswahlkarten: Tisch mit Figuren (offline) bzw. verbundene Plätze (online). */
function ChoiceArt({ kind }: { kind: 'offline' | 'online' }) {
  if (kind === 'offline')
    return (
      <svg width="210" height="130" viewBox="0 0 210 130" aria-hidden="true">
        <polygon points="105,18 175,52 175,98 105,126 35,98 35,52" fill="#2f6b8e" stroke="#e0c07a" strokeWidth="3" />
        <polygon points="105,34 160,60 160,92 105,112 50,92 50,60" fill="#8fae6a" opacity="0.9" />
        {[
          [80, 70, '#c0392b'],
          [125, 64, '#2e5fb3'],
          [104, 92, '#d4a017'],
        ].map(([x, y, c], i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            <rect x="-7" y="-6" width="14" height="10" fill={c as string} />
            <polygon points="-9,-6 0,-14 9,-6" fill={c as string} />
          </g>
        ))}
        <circle cx="105" cy="14" r="10" fill="#e0c07a" />
        <path d="M100 14 h10 M105 9 v10" stroke="#182c42" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    )
  return (
    <svg width="210" height="130" viewBox="0 0 210 130" aria-hidden="true">
      {[
        [40, 40],
        [170, 40],
        [40, 100],
        [170, 100],
        [105, 20],
        [105, 115],
      ].map(([x, y], i) => (
        <line key={'l' + i} x1="105" y1="68" x2={x} y2={y} stroke="#e0c07a" strokeWidth="2" strokeDasharray="4 5" opacity="0.8" />
      ))}
      <circle cx="105" cy="68" r="26" fill="#2f6b8e" stroke="#e0c07a" strokeWidth="3" />
      <path d="M93 68 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0 M105 56 v24 M93 68 h24" stroke="#f4f0e5" strokeWidth="2" fill="none" />
      {[
        [40, 40, '#c0392b'],
        [170, 40, '#2e5fb3'],
        [40, 100, '#2e8b57'],
        [170, 100, '#8e44ad'],
        [105, 20, '#d4a017'],
        [105, 115, '#16a2b8'],
      ].map(([x, y, c], i) => (
        <g key={i}>
          <circle cx={x as number} cy={y as number} r="13" fill={c as string} stroke="#f4f0e5" strokeWidth="2.5" />
          <circle cx={x as number} cy={(y as number) - 3} r="4" fill="#f4f0e5" />
          <path d={`M${(x as number) - 7} ${(y as number) + 8} a7 6 0 0 1 14 0`} fill="#f4f0e5" />
        </g>
      ))}
    </svg>
  )
}

export type PlayTarget = 'offline' | 'online' | 'continue'
export function PlayScreen({ go, onBack, onlineReady, error }: { go: (t: PlayTarget) => void; onBack: () => void; onlineReady: boolean; error?: string | null }) {
  const saved = savedInfo()
  return (
    <Screen title="Spielen" onBack={onBack} wide lead="Wähle, wie du spielen möchtest. Eine Partie hat 5 Epochen mit je 2 Runden.">
      {saved && !saved.ended && (
        <div className="continue-card">
          <Save size={22} aria-hidden="true" />
          <div>
            <b>Laufende Partie fortsetzen</b>
            <span className="muted small">
              Epoche {saved.round} von {BALANCE.rounds}, Runde {saved.pass} von {BALANCE.passes} · {saved.players} Delegationen · gespeichert in diesem Browser
            </span>
          </div>
          <button className="btn gold" onClick={() => go('continue')}>
            Fortsetzen
          </button>
        </div>
      )}
      <div className="play-choice">
        <button className="choice-card" style={{ ['--d' as string]: 0 }} onClick={() => go('offline')}>
          <div className="choice-art">
            <ChoiceArt kind="offline" />
          </div>
          <div className="choice-body">
            <span className="kicker">
              <Bot size={14} /> Offline
            </span>
            <h2>Gegen Computer</h2>
            <p>Du spielst allein gegen 3 bis 5 Computer-Delegationen. Funktioniert auch ohne Internet.</p>
          </div>
        </button>
        <button className="choice-card" style={{ ['--d' as string]: 1 }} onClick={() => go('online')}>
          <div className="choice-art">
            <ChoiceArt kind="online" />
          </div>
          <div className="choice-body">
            <span className="kicker">
              <Users size={14} /> Online
            </span>
            <h2>Mit Freunden</h2>
            <p>Erstelle einen Raum oder tritt mit einem Code bei. Freie Plätze übernehmen Computer.</p>
            {!onlineReady && <p className="note">Auf diesem Server ist der Online-Modus noch nicht eingerichtet – Einzelheiten nach dem Klick.</p>}
          </div>
        </button>
      </div>
      {error && <p className="error">{error}</p>}
    </Screen>
  )
}

export interface Setup {
  name: string
  color: ColorId
  avatar: number
  emblem?: number
  players: number
  difficulty: Difficulty
}
export function setupToConfig(x: Setup, tutorial = false): GameConfig {
  const others = colorIds.filter((c) => c !== x.color)
  return {
    difficulty: x.difficulty,
    tutorial,
    players: [
      { name: x.name.trim() || 'Du', color: x.color, avatar: x.avatar, emblem: x.emblem ?? 0, bot: false },
      ...personalities.slice(0, x.players - 1).map((p, i) => ({ name: p, color: others[i], avatar: (x.avatar + i + 1) % AVATARS, emblem: ((x.emblem ?? 0) + i + 1) % EMBLEMS.length, bot: true, personality: p })),
    ],
  }
}
/** Name, Farbe, Porträt und Wappen – auch in der Online-Lobby verwendet. Belegte Farben sind gesperrt. */
export interface Identity {
  name: string
  color: ColorId
  avatar: number
  emblem?: number
}
export function IdentityEditor<X extends Identity>({ x, setX, taken = [] }: { x: X; setX: (x: X) => void; taken?: ColorId[] }) {
  return (
    <div className="identity">
      <div className="setup-hero" style={{ ['--c' as string]: colorHex[x.color] }}>
        <div className="setup-portrait">
          <Portrait i={x.avatar} size={120} />
          <span className="setup-emblem">
            <Emblem id={x.emblem ?? 0} color={colorHex[x.color]} size={42} />
          </span>
        </div>
        <div className="setup-hero-text">
          <label className="field">
            Dein Name
            <input value={x.name} maxLength={18} placeholder="Delegation" onChange={(e) => setX({ ...x, name: e.target.value })} />
          </label>
          <p className="setup-role">
            <b>{avatarInfo(x.avatar).role}</b> · {colorName[x.color]} · Wappen {EMBLEMS[x.emblem ?? 0].name}
          </p>
          <p className="muted small">{avatarInfo(x.avatar).description}</p>
        </div>
      </div>
      <fieldset>
        <legend>Farbe</legend>
        <div className="swatches">
          {colorIds.map((c) => {
            const busy = taken.includes(c) && c !== x.color
            return (
              <button key={c} className={'swatch-btn' + (x.color === c ? ' on' : '')} disabled={busy} onClick={() => setX({ ...x, color: c })} aria-pressed={x.color === c} aria-label={colorName[c] + (busy ? ' (vergeben)' : '')} title={busy ? 'Schon vergeben' : colorName[c]}>
                <ColorMark c={c} size={28} />
                <small>{colorName[c]}</small>
              </button>
            )
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend>Porträt</legend>
        <div className="swatches portraits">
          {Array.from({ length: AVATARS }, (_, i) => (
            <button key={i} className={'swatch-btn' + (x.avatar === i ? ' on' : '')} onClick={() => setX({ ...x, avatar: i })} aria-pressed={x.avatar === i} aria-label={'Porträt ' + (i + 1) + ': ' + avatarInfo(i).role} title={avatarInfo(i).role}>
              <Avatar i={i} color={colorHex[x.color]} size={42} />
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Wappen</legend>
        <div className="swatches emblems">
          {EMBLEMS.map((e, i) => (
            <button key={e.id} className={'swatch-btn' + ((x.emblem ?? 0) === i ? ' on' : '')} onClick={() => setX({ ...x, emblem: i })} aria-pressed={(x.emblem ?? 0) === i} aria-label={'Wappen ' + e.name}>
              <Emblem id={i} color={colorHex[x.color]} size={32} title={e.name} />
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  )
}

export function loadSetup(): Setup {
  const base: Setup = { name: '', color: 'blau', avatar: 0, players: 4, difficulty: 'normal' }
  try {
    return { ...base, ...JSON.parse(localStorage.getItem('eurolity-setup') || '{}') }
  } catch {
    return base
  }
}
export function saveSetup(x: Setup) {
  localStorage.setItem('eurolity-setup', JSON.stringify(x))
}

export function DifficultyPicker({ value, onChange }: { value: Difficulty; onChange: (d: Difficulty) => void }) {
  return (
    <div className="seg">
      {(['einfach', 'normal', 'schwer'] as Difficulty[]).map((d) => (
        <button key={d} className={value === d ? 'on' : ''} aria-pressed={value === d} onClick={() => onChange(d)}>
          {d[0].toUpperCase() + d.slice(1)}
          <small>{Math.round(BALANCE.knowledge[d] * 100)} % Bot-Wissen</small>
        </button>
      ))}
    </div>
  )
}

export function SetupScreen({ onBack, onStart }: { onBack: () => void; onStart: (x: Setup) => void }) {
  const [x, setX] = useState<Setup>(loadSetup)
  const start = () => {
    saveSetup(x)
    onStart(x)
  }
  const others = personalities.slice(0, x.players - 1)
  const otherColors = colorIds.filter((c) => c !== x.color)
  return (
    <Screen title="Offline-Partie" onBack={onBack} wide lead="Gestalte deine Delegation und lege fest, gegen wie viele Computer-Delegationen du spielst.">
      <div className="setup-layout">
        <section className="card">
          <IdentityEditor x={x} setX={setX} />
        </section>
        <aside className="card setup-match">
          <fieldset>
            <legend>Delegationen (du + Computer)</legend>
            <div className="seg">
              {[4, 5, 6].map((n) => (
                <button key={n} className={x.players === n ? 'on' : ''} aria-pressed={x.players === n} onClick={() => setX({ ...x, players: n })}>
                  {n} {n === 4 && <small>empfohlen</small>}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Schwierigkeit</legend>
            <DifficultyPicker value={x.difficulty} onChange={(d) => setX({ ...x, difficulty: d })} />
          </fieldset>
          <fieldset>
            <legend>Am Tisch</legend>
            <ul className="seat-list">
              <li className="me">
                <Avatar i={x.avatar} color={colorHex[x.color]} size={34} />
                <span>
                  <b>{x.name.trim() || 'Du'}</b>
                  <small>{colorName[x.color]}</small>
                </span>
                <span className="badge gold">Du</span>
              </li>
              {others.map((p, i) => (
                <li key={p}>
                  <Avatar i={(x.avatar + i + 1) % AVATARS} color={colorHex[otherColors[i]]} size={34} />
                  <span>
                    <b>{p}</b>
                    <small>{colorName[otherColors[i]]}</small>
                  </span>
                  <span className="badge">Computer</span>
                </li>
              ))}
            </ul>
          </fieldset>
          <p className="muted small">{BALANCE.rounds} Epochen mit je {BALANCE.passes} Runden, ohne Zeitlimit für Züge, 30 Sekunden je Frage.</p>
          <button className="btn gold big" onClick={start}>
            Partie starten
          </button>
        </aside>
      </div>
    </Screen>
  )
}

function Seg<V extends string>({ value, options, onChange }: { value: V; options: [V, string][]; onChange: (v: V) => void }) {
  return (
    <div className="seg">
      {options.map(([v, l]) => (
        <button key={v} className={value === v ? 'on' : ''} aria-pressed={value === v} onClick={() => onChange(v)}>
          {l}
        </button>
      ))}
    </div>
  )
}

type SettingsTab = 'darstellung' | 'spiel' | 'spielstaende' | 'ueber'
export function SettingsScreen({ prefs, setPrefs, onBack, onImport, error }: { prefs: Prefs; setPrefs: (p: Prefs) => void; onBack: () => void; onImport?: () => void; error?: string | null }) {
  const [tab, setTab] = useState<SettingsTab>('darstellung')
  const legacy = legacySaves()
  const saved = savedInfo()
  const tabs: [SettingsTab, string][] = [
    ['darstellung', 'Ton & Grafik'],
    ['spiel', 'Spiel'],
    ['spielstaende', 'Spielstände'],
    ['ueber', 'Über EUROLITY'],
  ]
  return (
    <Screen title="Einstellungen" onBack={onBack}>
      <div className="tabs" role="tablist">
        {tabs.map(([t, l]) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
            {l}
          </button>
        ))}
      </div>
      <div className="settings-grid" key={tab}>
        {tab === 'darstellung' && (
          <>
            <section className="card">
              <h3>Ton</h3>
              <label className="setting-row">
                <span>Musik</span>
                <span className="range-row">
                  <input type="range" min={0} max={100} value={prefs.music} onChange={(e) => setPrefs({ ...prefs, music: +e.target.value })} />
                  <output>{prefs.music} %</output>
                </span>
              </label>
              <label className="setting-row">
                <span>Effekte</span>
                <span className="range-row">
                  <input type="range" min={0} max={100} value={prefs.effects} onChange={(e) => setPrefs({ ...prefs, effects: +e.target.value })} />
                  <output>{prefs.effects} %</output>
                </span>
              </label>
            </section>
            <section className="card">
              <h3>Grafik</h3>
              <div className="setting-row">
                <span>
                  Darstellung<small>„Niedrig“ oder „2D“ für schwächere Geräte</small>
                </span>
                <Seg value={prefs.graphics} onChange={(v) => setPrefs({ ...prefs, graphics: v })} options={[['high', '3D hoch'], ['medium', '3D mittel'], ['low', '3D niedrig'], ['2d', '2D-Karte']]} />
              </div>
              <div className="setting-row">
                <span>Lichtstimmung</span>
                <Seg value={prefs.mood} onChange={(v) => setPrefs({ ...prefs, mood: v })} options={[['day', 'Tag'], ['golden', 'Abendsonne'], ['evening', 'Abend']]} />
              </div>
              <div className="setting-row">
                <span>Hexfugen</span>
                <Seg value={prefs.grid} onChange={(v) => setPrefs({ ...prefs, grid: v })} options={[['subtle', 'Dezent'], ['normal', 'Normal'], ['strong', 'Deutlich']]} />
              </div>
              <div className="setting-row">
                <span>Besitz anzeigen</span>
                <Seg value={prefs.territory} onChange={(v) => setPrefs({ ...prefs, territory: v })} options={[['normal', 'Gebiete'], ['eigene', 'Eigene'], ['grenzen', 'Grenzen']]} />
              </div>
              <label className="check">
                <input type="checkbox" checked={prefs.reduceMotion} onChange={(e) => setPrefs({ ...prefs, reduceMotion: e.target.checked })} /> Bewegungen reduzieren
              </label>
            </section>
          </>
        )}
        {tab === 'spiel' && (
          <section className="card">
            <h3>Spiel</h3>
            <div className="setting-row">
              <span>
                Tempo der Computer<small>gilt für Offline-Partien</small>
              </span>
              <Seg value={prefs.botSpeed} onChange={(v) => setPrefs({ ...prefs, botSpeed: v })} options={[['normal', 'Normal'], ['fast', 'Schnell']]} />
            </div>
            <label className="check">
              <input type="checkbox" checked={prefs.confirmEnd} onChange={(e) => setPrefs({ ...prefs, confirmEnd: e.target.checked })} /> Rückfrage beim Zugende, wenn noch Aktionen möglich sind
            </label>
            <p className="muted small">Einstellungen werden nur in diesem Browser gespeichert.</p>
          </section>
        )}
        {tab === 'spielstaende' && (
          <section className="card">
            <h3>Spielstände</h3>
            <p className="muted">
              {saved && !saved.ended ? `Automatisch gespeichert: Epoche ${saved.round} von ${BALANCE.rounds}, Runde ${saved.pass} von ${BALANCE.passes}, ${saved.players} Delegationen. Fortsetzen unter „Spielen“.` : 'Zurzeit ist keine laufende Offline-Partie gespeichert.'}
            </p>
            <p className="muted small">Im Pausenmenü einer Partie kannst du sie als Datei exportieren. Hier lädst du eine solche Datei wieder.</p>
            {onImport && (
              <button className="btn" onClick={onImport}>
                <Upload size={16} /> Spielstand aus Datei laden
              </button>
            )}
            {error && <p className="error">{error}</p>}
            {legacy.length > 0 && (
              <div className="legacy-box">
                <p>
                  Im Browser {legacy.length === 1 ? 'liegt 1 alter Spielstand' : `liegen ${legacy.length} alte Spielstände`} (früheres Spiel EUROPA oder eine Vorabversion von EUROLITY). EUROLITY 1.0 kann sie nicht fortsetzen.
                </p>
                <button className="btn small" onClick={exportLegacy}>
                  <Download size={14} /> Alte Spielstände exportieren
                </button>
              </div>
            )}
          </section>
        )}
        {tab === 'ueber' && (
          <section className="card">
            <Credits />
            <p className="muted small">EUROLITY {VERSION_LABEL} – offizielle Version ({VERSION})</p>
          </section>
        )}
      </div>
    </Screen>
  )
}

function Credits() {
  return (
    <div className="prose">
      <h3>EUROLITY</h3>
      <p>Ein Strategiespiel über Europa für den Browser. Entwickelt als Weiterentwicklung des früheren Lernspiels EUROPA.</p>
      <h3>Karte</h3>
      <p>
        Küsten, Länder, Seen, Flüsse und Relief nach <a href="https://www.naturalearthdata.com/">Natural Earth</a> (gemeinfrei), umgerechnet in ein Sechseckraster
        (Lambert-Projektion EPSG:3035). Hauptstädte, die zu nah beieinander liegen, wurden um ein Feld verschoben. Waldgebiete sind eine Näherung. Details: docs/MAP_SOURCES.md.
      </p>
      <h3>Historische Inhalte</h3>
      <p>
        Die fünf Epochen, ihre historischen Schwerpunkte und die 40 Geschichtsfragen folgen der Inhaltsvorgabe des Projekts (Dezember 2026). Die falschen Antwortmöglichkeiten sind für das Spiel formuliert. Sehenswürdigkeiten mit Jahreszahl und Quelle:
        docs/HISTORICAL_SOURCES.md.
      </p>
      <h3>Technik und Schriften</h3>
      <p>React, Three.js, Vite, lucide-Symbole (ISC), qrcode-generator (MIT), Schriften Inter und Fraunces (SIL Open Font License). Alle Modelle, Symbole, Klänge und das Logo sind eigene, prozedural erzeugte Arbeiten.</p>
    </div>
  )
}

/**
 * Lebende Diorama-Karte hinter dem Hauptmenü mit langsamer Kamerafahrt.
 * Entfällt bei 2D-Grafik (dann bleibt der gezeichnete Hintergrund) und ohne WebGL.
 */
function MenuDiorama() {
  const host = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const prefs = loadPrefs()
    if (prefs.graphics === '2d' || new URLSearchParams(location.search).has('schnell')) return
    let w: { dispose(): void } | null = null
    let cancelled = false
    import('../rendering/hexWorld')
      .then(({ createWorld }) => {
        if (cancelled || !host.current) return
        try {
          const world = createWorld(host.current, { onPick: () => undefined, quality: prefs.graphics === 'low' ? 'low' : 'medium', reducedMotion: prefs.reduceMotion, mood: 'golden' })
          world.cinematic(true)
          w = world
          setReady(true)
          host.current.parentElement?.classList.add('has-diorama')
        } catch {
          /* ohne WebGL bleibt der gezeichnete Hintergrund */
        }
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
      w?.dispose()
    }
  }, [])
  return <div className={'menu-diorama' + (ready ? ' ready' : '')} ref={host} aria-hidden="true" />
}
