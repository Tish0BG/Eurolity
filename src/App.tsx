import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { GraduationCap, MonitorPlay, Play } from 'lucide-react'
import { Menu, Setup, defaultConfig, type Panel } from './ui/Menu'
import { Modal } from './ui/Modal'
import {
  cue,
  fullScreen,
  unlockSound,
  useMusic,
  usePrefs,
} from './ui/preferences'
import { loadSlot, saveSlot } from './ui/storage'
import Handbook from './ui/Handbook'
import { createGame, applyAction, deserializeGame } from './engine/rules'
import { runTo } from './engine/bots'
import { archive as entries } from './data/history'
import type { GameAction, GameConfig, GameState } from './engine/model'
const Game = lazy(() => import('./game/Game')),
  Archive = lazy(() => import('./ui/Archive')),
  Rulebook = lazy(() => import('./ui/Rulebook')),
  Saves = lazy(() => import('./ui/Saves'))
const panelNames = {
  more: 'Spieltisch-Menü',
  setup: 'Deine Partie',
  archive: 'Historisches Archiv',
  rules: 'Spielregeln',
  settings: 'Einstellungen',
  presentation: 'Präsentationsmodus',
  credits: 'Mitwirkende und Quellen',
  saves: 'Lokale Spielstände',
  leave: 'Zum Hauptmenü zurückkehren?',
}
export default function App() {
  const [s, setS] = useState<GameState | null>(null),
    [panel, setPanel] = useState<Panel>(null),
    [quick, setQuick] = useState(false),
    [chapter, setChapter] = useState<string | undefined>(),
    [archiveId, setArchiveId] = useState(''),
    [msg, setMsg] = useState(''),
    [prefs, setPrefs] = usePrefs(),
    [muted, setMuted] = useState(false),
    [gameId, setGameId] = useState(0)
  const current = useRef(s)
  current.current = s
  // Die Demonstration ändert Präsentation und Tempo nur vorübergehend.
  const beforeDemo = useRef<typeof prefs | null>(null)
  function demoPrefs() {
    beforeDemo.current ??= prefs
    setPrefs({ ...prefs, presentation: true, fast: true, speed: 'fast' })
  }
  function restorePrefs() {
    if (beforeDemo.current) setPrefs(beforeDemo.current)
    beforeDemo.current = null
  }
  useMusic(muted ? 0 : prefs.music, !!s)
  useEffect(() => {
    window.addEventListener('pointerdown', unlockSound, { once: true })
    window.addEventListener('keydown', unlockSound, { once: true })
    return () => {
      window.removeEventListener('pointerdown', unlockSound)
      window.removeEventListener('keydown', unlockSound)
    }
  }, [])
  useEffect(() => {
    if (s) {
      try {
        saveSlot('auto', s)
      } catch {
        setMsg(
          'Automatisches Speichern ist in diesem Browser nicht verfügbar. Exportiere die Partie als JSON.'
        )
      }
    }
  }, [s])
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (
        (e.target as HTMLElement).matches('input,select,textarea') ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey
      )
        return
      if (e.key.toLowerCase() === 'f') {
        e.preventDefault()
        void fullScreen()
      }
      if (e.key.toLowerCase() === 'r') {
        e.preventDefault()
        setPanel((p) => (p === 'rules' ? null : 'rules'))
      }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(() => setMsg(''), 6000)
    return () => clearTimeout(t)
  }, [msg])
  const execute = useCallback(
    (a: GameAction) => {
      const prev = current.current
      if (!prev) return
      try {
        const next = applyAction(prev, a)
        current.current = next
        setS(next)
        if (!muted) {
          const kind =
            next.phase === 'end'
              ? 'end'
              : next.phase === 'decision'
                ? 'crisis'
                : a.type === 'next'
                  ? prev.phase === 'income'
                    ? 'income'
                    : 'event'
                  : a.type === 'market' ||
                      a.type === 'reply' ||
                      a.type === 'offer'
                    ? 'trade'
                    : a.type
          cue(kind, prefs.sound)
        }
      } catch (err) {
        setMsg((err as Error).message)
      }
    },
    [muted, prefs.sound]
  )
  function resume(next: GameState) {
    setS(next)
    setGameId((i) => i + 1)
    setPanel(null)
  }
  function start(c: GameConfig) {
    const seed =
      c.mode === 'learn' ? 1990 : crypto.getRandomValues(new Uint32Array(1))[0]
    let next = createGame(c, seed)
    if (c.mode === 'tutorial')
      next = applyAction(next, {
        type: 'keep',
        discard: next.players[0].missions[2],
      })
    resume(next)
    if (!muted) cue('event', prefs.sound)
  }
  function tutorial() {
    try {
      localStorage.removeItem('europa2-lernweg')
    } catch {}
    start({
      ...defaultConfig,
      mode: 'learn',
      name: 'Lerndelegation',
      autoStart: true,
    })
  }
  function demo() {
    const next = runTo(
      createGame(
        {
          ...defaultConfig,
          name: 'Präsentationsdelegation',
          mode: 'strategy',
          autoStart: true,
          demo: true,
        },
        1989
      ),
      (t) => t.round === 7 && t.phase === 'event'
    )
    demoPrefs()
    resume(next)
  }
  function open(p: Panel) {
    if (p === 'rules') setChapter(undefined)
    if (p === 'archive') setArchiveId('')
    setPanel(p)
  }
  function setup(q: boolean) {
    setQuick(q)
    setPanel('setup')
  }
  function archive(title: string) {
    setArchiveId(title)
    setPanel('archive')
  }
  function home() {
    restorePrefs()
    setS(null)
    setPanel(null)
  }
  const common = {
    open,
    muted,
    mute: () => {
      unlockSound()
      setMuted((x) => !x)
    },
  }
  return (
    <Suspense
      fallback={<div className="loading">Der Spieltisch wird geöffnet …</div>}
    >
      {s ? (
        <Game
          key={gameId}
          s={s}
          doIt={execute}
          {...common}
          panel={panel}
          help={(c) => {
            setChapter(c)
            setPanel('rules')
          }}
          archive={archive}
          prefs={prefs}
          setPrefs={setPrefs}
          again={() => setup(s.config.mode === 'strategy')}
          home={home}
        />
      ) : (
        <Menu
          {...common}
          setup={setup}
          saved={!!loadSlot('auto')}
          mode={tutorial}
          resume={() => {
            try {
              resume(deserializeGame(loadSlot('auto')!.json))
            } catch {
              setMsg(
                'Dieser Spielstand ist beschädigt. Öffne die lokalen Spielstände für eine andere Partie.'
              )
            }
          }}
        />
      )}
      {panel && (
        <Modal
          title={panelNames[panel]}
          kicker={
            panel === 'setup'
              ? 'Einzelspieler'
              : panel === 'archive'
                ? 'Sammlung · 1945–2020'
                : 'EUROPA'
          }
          wide={['archive', 'setup', 'rules'].includes(panel)}
          close={() => setPanel(null)}
        >
          {panel === 'setup' && (
            <Setup
              quick={quick}
              start={start}
              prefs={prefs}
              change={setPrefs}
            />
          )}
          {panel === 'more' && (
            <div className="stack">
              {(
                [
                  'rules',
                  'saves',
                  'archive',
                  'presentation',
                  'settings',
                  'credits',
                ] as const
              ).map((k) => (
                <button key={k} onClick={() => open(k)}>
                  {panelNames[k]}
                </button>
              ))}
              <button disabled>Online-Multiplayer · In Entwicklung</button>
            </div>
          )}
          {panel === 'archive' && <Archive initial={archiveId} />}
          {panel === 'rules' &&
            (s && s.version < 3 ? (
              <Rulebook legacy={s.version === 1} />
            ) : (
              <Handbook chapter={chapter} mode={s?.config.mode} version={s?.version} />
            ))}
          {panel === 'saves' && <Saves s={s} resume={resume} />}
          {panel === 'settings' && (
            <div className="stack">
              {(['music', 'sound'] as const).map((k) => (
                <label key={k}>
                  {k === 'music' ? 'Musik' : 'Soundeffekte'} · {prefs[k]} %
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={prefs[k]}
                    onChange={(e) => {
                      setPrefs({ ...prefs, [k]: +e.target.value })
                      if (k === 'sound') cue('card', +e.target.value)
                    }}
                  />
                </label>
              ))}
              <label>
                Tempo der Gegendelegationen
                <select
                  value={prefs.speed}
                  onChange={(e) =>
                    setPrefs({
                      ...prefs,
                      speed: e.target.value as typeof prefs.speed,
                      fast: e.target.value !== 'normal',
                    })
                  }
                >
                  <option value="normal">Normal</option>
                  <option value="fast">Schnell</option>
                  <option value="instant">Sofort</option>
                </select>
              </label>
              <label>
                Grafikstufe der 3D-Ansicht
                <select
                  value={prefs.quality}
                  onChange={(e) =>
                    setPrefs({
                      ...prefs,
                      quality: e.target.value as typeof prefs.quality,
                    })
                  }
                >
                  <option value="low">Niedrig · ohne Schatten</option>
                  <option value="medium">Mittel</option>
                  <option value="high">Hoch · scharfe Darstellung</option>
                </select>
              </label>
              {(
                [
                  'assistant',
                  'flat',
                  'reduce',
                  'presentation',
                  'follow',
                ] as const
              ).map((k, i) => (
                <label className="check" key={k}>
                  <input
                    type="checkbox"
                    checked={prefs[k]}
                    onChange={(e) =>
                      setPrefs({ ...prefs, [k]: e.target.checked })
                    }
                  />
                  {
                    [
                      'Spielassistent mit Handlungstipps',
                      'Flache Kartenansicht',
                      'Animationen reduzieren',
                      'Größere Darstellung für den Unterricht',
                      'Kamera folgt Bot-Aktionen',
                    ][i]
                  }
                </label>
              ))}
              <div className="row wrap">
                <button onClick={fullScreen}>Vollbild umschalten</button>
                <button onClick={() => open('saves')}>
                  Spielstände öffnen
                </button>
              </div>
              <small>
                Tastatur · F für Vollbild, R für das Regelbuch, Esc zum
                Schließen.
              </small>
            </div>
          )}
          {panel === 'presentation' && (
            <div className="stack">
              <p>
                Zeige den Mauerfall auf dem Spielbrett. Der vorbereitete
                Demo-Spielstand beginnt 1989 mit bereits ausgebauten Städten und
                Routen.
              </p>
              <button
                className="gold"
                onClick={() => {
                  void fullScreen()
                  demo()
                }}
              >
                <MonitorPlay />
                Demo 1989 im Vollbild starten
              </button>
              <button
                onClick={() => {
                  demoPrefs()
                  tutorial()
                }}
              >
                <GraduationCap />
                Geführte Lernpartie
              </button>
              <button
                onClick={() => {
                  demoPrefs()
                  start({
                    ...defaultConfig,
                    mode: 'classic',
                    autoStart: true,
                    demo: true,
                  })
                }}
              >
                <Play />
                Kurze Demonstrationspartie
              </button>
            </div>
          )}
          {panel === 'leave' && (
            <>
              <p>
                Die aktuelle Partie ist lokal gespeichert. Du kannst sie im
                Hauptmenü fortsetzen.
              </p>
              <div className="row">
                <button onClick={() => setPanel(null)}>Weiterspielen</button>
                <button className="gold" onClick={home}>
                  Zum Hauptmenü
                </button>
              </div>
            </>
          )}
          {panel === 'credits' && (
            <div className="credits">
              <h3>EUROPA 4.0 – Gemeinsam Geschichte schreiben</h3>
              <p>
                Eigenständiges digitales Brettspiel für den Geschichts- und
                Deutschunterricht. Spielregeln, Illustrationen, dreidimensionale
                Miniaturen und synthetisierte Klänge wurden für diese Ausgabe
                erstellt.
              </p>
              <h4>Kartografie und Gestaltung</h4>
              <p>
                Die lokale Europakarte verwendet gemeinfreie Daten von Natural
                Earth. Die malerischen Szenen sind mit ImageGen gestaltete
                Illustrationen. Das Menüpanorama verbindet europäische Bauwerke
                zu einem fiktiven Stadtbild.
              </p>
              <a
                href="https://www.naturalearthdata.com/about/terms-of-use/"
                target="_blank"
                rel="noreferrer"
              >
                Natural Earth · Nutzungsbedingungen
              </a>
              <h4>Historische Quellen</h4>
              <p>
                Die Chronik unterscheidet historische Informationen und
                erfundene Spielwirkungen. Alle {entries.length} Archiveinträge
                verweisen direkt auf ihre Quelle.
              </p>
              <button onClick={() => open('archive')}>
                Quellen im Archiv ansehen
              </button>
              <h4>Schriften und Symbole</h4>
              <p>
                Cinzel, Cormorant Garamond und Inter · SIL Open Font License.
                Lucide · ISC-Lizenz.
              </p>
            </div>
          )}
        </Modal>
      )}
      {msg && (
        <div role="alert" className="toast">
          {msg}
        </div>
      )}
    </Suspense>
  )
}
