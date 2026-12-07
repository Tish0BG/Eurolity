/** EUROLITY – Bildschirmwechsel zwischen Menü, Vorbereitung und Partie. */
import { useRef, useState } from 'react'
import { createGame, LegacySaveError } from './core/rules'
import { BALANCE, type SectorId } from './core/balance'
import { GameScreen } from './game/GameScreen'
import { Tutorial } from './game/tutorial'
import { Archive } from './ui/Archive'
import { Rulebook } from './ui/Rulebook'
import { clearAutosave, importFile, loadAutosave, type Session } from './ui/saves'
import { MainMenu, PlayScreen, SettingsScreen, SetupScreen, setupToConfig, type MenuTarget, type PlayTarget, type Setup } from './ui/screens'
import { netMode } from './net/backend'
import { OnlineFlow } from './ui/Online'
import { unlockSound, useMusic, usePrefs } from './ui/settings'

type View = 'menu' | 'play' | 'setup' | 'online' | 'game' | 'rules' | 'history' | 'settings'

/** Beitrittslink `?join=CODE` (QR-Code des Gastgebers) */
const joinCode = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('join') ?? undefined : undefined

export default function App() {
  const [prefs, update] = usePrefs()
  const [view, setView] = useState<View>(joinCode ? 'online' : 'menu')
  /** Online-Ansicht bleibt eingehängt, solange sie läuft (z. B. während die Spielregeln offen sind) */
  const [onlineOn, setOnlineOn] = useState(!!joinCode)
  const [onlineKey, setOnlineKey] = useState(0)
  const [back, setBack] = useState<View>('menu')
  const [session, setSession] = useState<Session | null>(null)
  const [tutorial, setTutorial] = useState<Tutorial | undefined>()
  const [error, setError] = useState<string | null>(null)
  const [gameKey, setGameKey] = useState(0)
  const file = useRef<HTMLInputElement>(null)
  useMusic(true, prefs.music)

  function start(x: Setup, tut = false) {
    // Nur im Entwicklungsserver: ?seed=N macht eine Partie wiederholbar (Tests, z. B. „Aussetzen“)
    const fixed = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('seed')) || 0 : 0
    const seed = tut ? 20260101 : fixed || (Date.now() ^ (Math.random() * 1e9)) >>> 0
    const config = setupToConfig(tut ? { ...x, players: 4, difficulty: 'einfach' } : x, tut)
    const testSector = import.meta.env.DEV ? (new URLSearchParams(location.search).get('kompass') as SectorId | null) : null
    if (testSector && BALANCE.compass.sectors.some((x) => x.id === testSector)) config.testSector = testSector
    clearAutosave()
    setSession({ state: createGame(config, seed), actions: [] })
    setTutorial(tut ? new Tutorial() : undefined)
    setGameKey((k) => k + 1)
    setView('game')
  }
  function go(t: MenuTarget) {
    unlockSound()
    setError(null)
    if (t === 'play') return setView('play')
    if (t === 'tutorial') {
      let base: Setup = { name: '', color: 'blau', avatar: 0, players: 4, difficulty: 'einfach' }
      try {
        base = { ...base, ...JSON.parse(localStorage.getItem('eurolity-setup') || '{}') }
      } catch {
        /* Standard */
      }
      return start(base, true)
    }
    setBack('menu')
    setView(t)
  }
  function play(t: PlayTarget) {
    unlockSound()
    setError(null)
    if (t === 'offline') return setView('setup')
    if (t === 'online') {
      setOnlineOn(true)
      setOnlineKey((k) => k + 1)
      return setView('online')
    }
    if (t === 'continue') {
      try {
        setSession(loadAutosave())
        setTutorial(undefined)
        setGameKey((k) => k + 1)
        setView('game')
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Der Spielstand konnte nicht geladen werden.')
      }
      return
    }
  }
  const content = view
  return (
    <>
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          try {
            const sess = await importFile(f)
            setSession(sess)
            setTutorial(undefined)
            setGameKey((k) => k + 1)
            setView('game')
          } catch (err) {
            setError(err instanceof LegacySaveError ? err.message : err instanceof Error ? err.message : 'Die Datei konnte nicht geladen werden.')
          }
        }}
      />
      {content === 'menu' && <MainMenu go={go} error={error} />}
      {content === 'play' && <PlayScreen go={play} onBack={() => setView('menu')} onlineReady={netMode() !== null} error={error} />}
      {content === 'setup' && <SetupScreen onBack={() => setView('play')} onStart={(x) => start(x)} />}
      {content === 'rules' && <Rulebook onBack={() => setView(back)} />}
      {content === 'history' && <Archive onBack={() => setView(back)} />}
      {content === 'settings' && <SettingsScreen prefs={prefs} setPrefs={update} onBack={() => setView(back)} onImport={() => file.current?.click()} error={error} />}
      {onlineOn && (
        <div hidden={content !== 'online'}>
          <OnlineFlow
            key={onlineKey}
            prefs={prefs}
            setPrefs={update}
            initialCode={onlineKey === 0 ? joinCode : undefined}
            onExit={() => {
              setOnlineOn(false)
              setBack('menu')
              if (joinCode) history.replaceState(null, '', location.pathname + location.search.replace(/[?&]join=[^&]*/, '').replace(/^&/, '?'))
              setView('play')
            }}
            onRules={() => {
              setBack('online')
              setView('rules')
            }}
          />
        </div>
      )}
      {session && (
        <div hidden={content !== 'game'}>
          {content === 'game' || back === 'game' ? (
            <GameScreen
              key={gameKey}
              session={session}
              prefs={prefs}
              setPrefs={update}
              tutorial={tutorial}
              onExit={() => {
                setBack('menu')
                setSession(null)
                setView('menu')
              }}
              onNewGame={() => setView('setup')}
              onRules={() => {
                setBack('game')
                setView('rules')
              }}
            />
          ) : null}
        </div>
      )}
    </>
  )
}
