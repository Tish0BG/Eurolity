/** Hauptmenü, Spielvorbereitung, Einstellungen, Mitwirkende. */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { colorHex, colorIds, colorName, personalities, type ColorId, type Difficulty, type GameConfig } from '../core/model'
import { BALANCE } from '../core/balance'
import { AVATARS, Avatar, ColorMark, Logo } from './brand'
import { Emblem, EMBLEMS } from './emblems'
import { avatarInfo, Portrait } from './avatars'
import { exportLegacy, legacySaves, savedInfo } from './saves'
import { loadPrefs, type Prefs } from './settings'

export function Screen({ title, onBack, children, wide }: { title: string; onBack: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="screen">
      <header className="screen-head">
        <button className="btn ghost" onClick={onBack}>
          <ArrowLeft size={18} /> Zurück
        </button>
        <Logo size={28} />
      </header>
      <section className={'screen-body' + (wide ? ' wide' : '')}>
        <h1>{title}</h1>
        {children}
      </section>
    </div>
  )
}

export type MenuTarget = 'play' | 'continue' | 'rules' | 'history' | 'settings' | 'tutorial' | 'credits' | 'import'
export function MainMenu({ go, error }: { go: (t: MenuTarget) => void; error?: string | null }) {
  const saved = savedInfo()
  const legacy = legacySaves()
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
          <button className="btn primary big" onClick={() => go('play')}>
            Spielen
          </button>
          <button className="btn big" disabled={!saved || saved.ended} onClick={() => go('continue')} title={saved ? `Runde ${saved.round}, ${saved.players} Delegationen` : 'Kein Spielstand vorhanden'}>
            Spiel fortsetzen
            {saved && !saved.ended && <small>Runde {saved.round} von {BALANCE.rounds}</small>}
          </button>
          <button className="btn big" onClick={() => go('tutorial')}>
            Tutorial
          </button>
          <button className="btn big" onClick={() => go('rules')}>
            Spielregeln
          </button>
          <button className="btn big" onClick={() => go('history')}>
            Geschichte entdecken
          </button>
          <button className="btn big" onClick={() => go('settings')}>
            Einstellungen
          </button>
          <button className="btn" onClick={() => go('import')}>
            Spielstand aus Datei laden
          </button>
          <button className="btn" onClick={() => go('credits')}>
            Mitwirkende &amp; Quellen
          </button>
          <div className="soon" aria-disabled="true">
            Online-Mehrspieler <span className="badge">In Entwicklung</span>
          </div>
        </nav>
        {error && <p className="error">{error}</p>}
        {legacy.length > 0 && (
          <div className="legacy">
            <p>
              Im Browser {legacy.length === 1 ? 'liegt 1 alter Spielstand' : `liegen ${legacy.length} alte Spielstände`} (früheres Spiel EUROPA oder EUROLITY mit alten Regeln). Diese Version kann sie nicht fortsetzen.
            </p>
            <button className="btn small" onClick={exportLegacy}>
              Alte Spielstände exportieren
            </button>
          </div>
        )}
        <p className="menu-foot">Version 3.0.0-beta.1 · Regelversion 3</p>
      </main>
    </div>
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
export function SetupScreen({ onBack, onStart }: { onBack: () => void; onStart: (x: Setup) => void }) {
  const [x, setX] = useState<Setup>(() => {
    try {
      return { name: '', color: 'blau', avatar: 0, players: 4, difficulty: 'normal', ...JSON.parse(localStorage.getItem('eurolity-setup') || '{}') }
    } catch {
      return { name: '', color: 'blau', avatar: 0, players: 4, difficulty: 'normal' }
    }
  })
  const start = () => {
    localStorage.setItem('eurolity-setup', JSON.stringify(x))
    onStart(x)
  }
  return (
    <Screen title="Neue Partie" onBack={onBack}>
      <div className="setup">
        <div className="setup-hero" style={{ ['--c' as string]: colorHex[x.color] }}>
          <div className="setup-portrait">
            <Portrait i={x.avatar} size={132} />
            <span className="setup-emblem">
              <Emblem id={x.emblem ?? 0} color={colorHex[x.color]} size={44} />
            </span>
          </div>
          <div>
            <label className="field">
              Dein Name
              <input value={x.name} maxLength={18} placeholder="Delegation" onChange={(e) => setX({ ...x, name: e.target.value })} />
            </label>
            <p className="setup-role">
              <b>{avatarInfo(x.avatar).role}</b> · {colorName[x.color]} · Wappen {EMBLEMS[x.emblem ?? 0].name}
            </p>
            <p className="muted small">{avatarInfo(x.avatar).description} Porträt, Farbe und Wappen sind rein kosmetisch.</p>
          </div>
        </div>
        <fieldset>
          <legend>Farbe</legend>
          <div className="swatches">
            {colorIds.map((c) => (
              <button key={c} className={'swatch-btn' + (x.color === c ? ' on' : '')} onClick={() => setX({ ...x, color: c })} aria-pressed={x.color === c} aria-label={colorName[c]}>
                <ColorMark c={c} size={30} />
                <small>{colorName[c]}</small>
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Porträt</legend>
          <div className="swatches portraits">
            {Array.from({ length: AVATARS }, (_, i) => (
              <button key={i} className={'swatch-btn' + (x.avatar === i ? ' on' : '')} onClick={() => setX({ ...x, avatar: i })} aria-pressed={x.avatar === i} aria-label={'Porträt ' + (i + 1) + ': ' + avatarInfo(i).role} title={avatarInfo(i).role}>
                <Avatar i={i} color={colorHex[x.color]} size={44} />
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Wappen</legend>
          <div className="swatches emblems">
            {EMBLEMS.map((e, i) => (
              <button key={e.id} className={'swatch-btn' + ((x.emblem ?? 0) === i ? ' on' : '')} onClick={() => setX({ ...x, emblem: i })} aria-pressed={(x.emblem ?? 0) === i} aria-label={'Wappen ' + e.name}>
                <Emblem id={i} color={colorHex[x.color]} size={34} title={e.name} />
              </button>
            ))}
          </div>
        </fieldset>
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
          <div className="seg">
            {(['einfach', 'normal', 'schwer'] as Difficulty[]).map((d) => (
              <button key={d} className={x.difficulty === d ? 'on' : ''} aria-pressed={x.difficulty === d} onClick={() => setX({ ...x, difficulty: d })}>
                {d[0].toUpperCase() + d.slice(1)}
                <small>{Math.round(BALANCE.knowledge[d] * 100)} % Bot-Wissen</small>
              </button>
            ))}
          </div>
        </fieldset>
        <p className="muted">
          {BALANCE.rounds} Runden ohne Zeitlimit, 30 Sekunden je Frage. Mitspieler: {personalities.slice(0, x.players - 1).join(', ')}.
        </p>
        <button className="btn primary big" onClick={start}>
          Partie starten
        </button>
      </div>
    </Screen>
  )
}

export function SettingsScreen({ prefs, setPrefs, onBack }: { prefs: Prefs; setPrefs: (p: Prefs) => void; onBack: () => void }) {
  return (
    <Screen title="Einstellungen" onBack={onBack}>
      <div className="setup">
        <label className="field">
          Musik: {prefs.music} %
          <input type="range" min={0} max={100} value={prefs.music} onChange={(e) => setPrefs({ ...prefs, music: +e.target.value })} />
        </label>
        <label className="field">
          Effekte: {prefs.effects} %
          <input type="range" min={0} max={100} value={prefs.effects} onChange={(e) => setPrefs({ ...prefs, effects: +e.target.value })} />
        </label>
        <fieldset>
          <legend>Darstellung</legend>
          <div className="seg">
            {(
              [
                ['high', '3D hoch'],
                ['medium', '3D mittel'],
                ['low', '3D niedrig'],
                ['2d', '2D-Karte'],
              ] as [Prefs['graphics'], string][]
            ).map(([v, l]) => (
              <button key={v} className={prefs.graphics === v ? 'on' : ''} aria-pressed={prefs.graphics === v} onClick={() => setPrefs({ ...prefs, graphics: v })}>
                {l}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Tempo der Computer-Delegationen</legend>
          <div className="seg">
            {(
              [
                ['normal', 'Normal'],
                ['fast', 'Schnell'],
              ] as [Prefs['botSpeed'], string][]
            ).map(([v, l]) => (
              <button key={v} className={prefs.botSpeed === v ? 'on' : ''} aria-pressed={prefs.botSpeed === v} onClick={() => setPrefs({ ...prefs, botSpeed: v })}>
                {l}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Lichtstimmung der Karte</legend>
          <div className="seg">
            {(
              [
                ['day', 'Tag'],
                ['golden', 'Abendsonne'],
                ['evening', 'Abend'],
              ] as [Prefs['mood'], string][]
            ).map(([v, l]) => (
              <button key={v} className={prefs.mood === v ? 'on' : ''} aria-pressed={prefs.mood === v} onClick={() => setPrefs({ ...prefs, mood: v })}>
                {l}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Hexfugen auf der Karte</legend>
          <div className="seg">
            {(
              [
                ['subtle', 'Dezent'],
                ['normal', 'Normal'],
                ['strong', 'Deutlich'],
              ] as [Prefs['grid'], string][]
            ).map(([v, l]) => (
              <button key={v} className={prefs.grid === v ? 'on' : ''} aria-pressed={prefs.grid === v} onClick={() => setPrefs({ ...prefs, grid: v })}>
                {l}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Besitz anzeigen</legend>
          <div className="seg">
            {(
              [
                ['normal', 'Gebiete'],
                ['eigene', 'Eigene hervorheben'],
                ['grenzen', 'Nur Grenzen'],
              ] as [Prefs['territory'], string][]
            ).map(([v, l]) => (
              <button key={v} className={prefs.territory === v ? 'on' : ''} aria-pressed={prefs.territory === v} onClick={() => setPrefs({ ...prefs, territory: v })}>
                {l}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="check">
          <input type="checkbox" checked={prefs.confirmEnd} onChange={(e) => setPrefs({ ...prefs, confirmEnd: e.target.checked })} /> Rückfrage beim Zugende, wenn noch Aktionen möglich sind
        </label>
        <label className="check">
          <input type="checkbox" checked={prefs.reduceMotion} onChange={(e) => setPrefs({ ...prefs, reduceMotion: e.target.checked })} /> Bewegungen reduzieren
        </label>
        <p className="muted small">Einstellungen werden nur in diesem Browser gespeichert. Es gibt kein Konto und keinen Server.</p>
      </div>
    </Screen>
  )
}

export function CreditsScreen({ onBack }: { onBack: () => void }) {
  return (
    <Screen title="Mitwirkende & Quellen" onBack={onBack}>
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
        <p>React, Three.js, Vite, lucide-Symbole (ISC), Schriften Inter und Cormorant Garamond (SIL Open Font License). Alle Modelle, Symbole, Klänge und das Logo sind eigene, prozedural erzeugte Arbeiten.</p>
      </div>
    </Screen>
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
