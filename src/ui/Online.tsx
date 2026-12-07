/**
 * Online-Modus: Übersicht (erstellen / beitreten / fortsetzen), Warteraum mit Code und QR-Code,
 * Beitritt per Code und die laufende Online-Partie (Gastgeber oder Gast).
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import qrcode from 'qrcode-generator'
import { Check, Copy, Crown, LogIn, Plus, RotateCcw, Share2, UserX, Users, WifiOff, X } from 'lucide-react'
import { colorHex, colorName, type ColorId, type Difficulty, type GameAction, type GameState } from '../core/model'
import { BALANCE } from '../core/balance'
import { GameScreen } from '../game/GameScreen'
import type { Game } from '../game/useGame'
import { getBackend, netMode, type Backend } from '../net/backend'
import { forgetOnline, GuestRoom, HostRoom, peekRoom, savedOnline, type LobbyView, type Presence } from '../net/online'
import { canStart, CODE_LENGTH, HOST_GONE_MINUTES, normalizeCode, type LobbySeat, type Meta } from '../net/room'
import type { Session } from './saves'
import { Avatar } from './brand'
import { DifficultyPicker, IdentityEditor, loadSetup, saveSetup, Screen, type Setup } from './screens'
import type { Prefs } from './settings'

type Started = { session: Session; seat: number; seatOf: Record<string, number> }
type Stage =
  | { k: 'hub' }
  | { k: 'join' }
  | { k: 'lobby'; room: HostRoom | GuestRoom }
  | { k: 'host-game'; room: HostRoom; start: Started }
  | { k: 'guest-game'; room: GuestRoom; seat: number }

interface Props {
  prefs: Prefs
  setPrefs: (p: Prefs) => void
  onExit: () => void
  onRules: () => void
  initialCode?: string
}

export function OnlineFlow({ prefs, setPrefs, onExit, onRules, initialCode }: Props) {
  const mode = netMode()
  const [backend, setBackend] = useState<Backend | null>(null)
  const [connecting, setConnecting] = useState(!!mode)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [stage, setStage] = useState<Stage>(initialCode ? { k: 'join' } : { k: 'hub' })
  const [me, setMe] = useState<Setup>(loadSetup)
  const [gameKey, setGameKey] = useState(0)
  const resume = savedOnline()

  useEffect(() => {
    if (!mode) return
    let live = true
    getBackend()
      .then((b) => live && setBackend(b))
      .catch((e) => live && setError(e instanceof Error ? e.message : String(e)))
      .finally(() => live && setConnecting(false))
    return () => {
      live = false
    }
  }, [mode])

  async function run(f: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await f()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  const create = () =>
    run(async () => {
      saveSetup(me)
      const room = await HostRoom.create(backend!, me, me.players, me.difficulty)
      setStage({ k: 'lobby', room })
    })
  /** Raum beitreten; läuft die Partie schon (Wiederbeitritt), direkt ins Spiel */
  const enter = (code: string) =>
    run(async () => {
      saveSetup(me)
      const room = await GuestRoom.join(backend!, code, me)
      const meta = (await backend!.get(`rooms/${room.code}/meta`)) as Meta
      if (meta.status !== 'lobby' && meta.seatOf && meta.seatOf[backend!.uid] !== undefined) {
        setGameKey((k) => k + 1)
        setStage({ k: 'guest-game', room, seat: meta.seatOf[backend!.uid] })
      } else setStage({ k: 'lobby', room })
    })
  const resumeSaved = () => {
    if (!resume) return
    if (resume.role === 'guest') return enter(resume.code)
    return run(async () => {
      const room = await HostRoom.resume(backend!, resume.code)
      const loaded = await room.loadGame()
      if (loaded) {
        setGameKey((k) => k + 1)
        setStage({ k: 'host-game', room, start: loaded })
      } else setStage({ k: 'lobby', room })
    })
  }
  const toHub = (msg?: string) => {
    setStage({ k: 'hub' })
    setError(msg ?? null)
  }

  // ------------------------------------------------------------------ Partie
  if (stage.k === 'host-game')
    return (
      <HostGame
        key={gameKey}
        room={stage.room}
        start={stage.start}
        prefs={prefs}
        setPrefs={setPrefs}
        onRules={onRules}
        onExit={() => {
          stage.room.dispose()
          onExit()
        }}
        onNewGame={() => {
          stage.room.dispose()
          forgetOnline()
          toHub()
        }}
      />
    )
  if (stage.k === 'guest-game')
    return (
      <GuestGame
        key={gameKey}
        room={stage.room}
        seat={stage.seat}
        prefs={prefs}
        setPrefs={setPrefs}
        onRules={onRules}
        onExit={(msg) => {
          stage.room.dispose()
          if (msg) {
            forgetOnline()
            toHub(msg)
          } else onExit()
        }}
        onNewGame={() => {
          stage.room.dispose()
          forgetOnline()
          toHub()
        }}
      />
    )
  if (stage.k === 'lobby')
    return (
      <Lobby
        room={stage.room}
        me={me}
        setMe={(x) => {
          setMe(x)
          saveSetup(x)
        }}
        onLeave={(msg) => {
          toHub(msg)
        }}
        onStarted={(x) => {
          setGameKey((k) => k + 1)
          if (stage.room instanceof HostRoom) setStage({ k: 'host-game', room: stage.room, start: x as Started })
          else setStage({ k: 'guest-game', room: stage.room, seat: (x as { seat: number }).seat })
        }}
      />
    )

  // ------------------------------------------------------------------ Beitreten
  if (stage.k === 'join')
    return <JoinScreen backend={backend} connecting={connecting} me={me} setMe={setMe} initial={initialCode ?? ''} busy={busy} error={error} onBack={() => toHub()} onJoin={enter} />

  // ------------------------------------------------------------------ Übersicht
  return (
    <Screen title="Online spielen" onBack={onExit} wide lead="Spielt zu zweit bis zu sechst auf verschiedenen Geräten. Freie Plätze übernehmen Computer-Delegationen.">
      {!mode ? (
        <div className="card notice">
          <h2>Online-Modus nicht eingerichtet</h2>
          <p>Für Online-Partien braucht diese Seite eine Verbindung zu einem Supabase-Projekt (kostenloser Tarif). Die Betreiberin oder der Betreiber der Seite trägt dafür die Zugangsdaten beim Bauen ein – Anleitung in der README-Datei des Projekts.</p>
          <p className="muted small">Offline-Partien gegen Computer funktionieren ohne Einschränkung.</p>
        </div>
      ) : (
        <>
          {connecting && (
            <p className="net-status" role="status">
              <span className="spinner" aria-hidden="true" /> Verbinde mit dem Online-Dienst …
            </p>
          )}
          {resume && backend && (
            <div className="continue-card">
              <RotateCcw size={22} aria-hidden="true" />
              <div>
                <b>Online-Partie fortsetzen</b>
                <span className="muted small">
                  Raum {resume.code} · {resume.role === 'host' ? 'du bist Gastgeber' : 'du bist Gast'}
                </span>
              </div>
              <button className="btn ghost small" onClick={() => (forgetOnline(), setError(null), setGameKey((k) => k + 1))} aria-label="Gespeicherten Raum vergessen" title="Vergessen">
                <X size={18} />
              </button>
              <button className="btn gold" disabled={busy} onClick={resumeSaved}>
                Fortsetzen
              </button>
            </div>
          )}
          <div className="play-choice">
            <button className="choice-card" style={{ ['--d' as string]: 0 }} disabled={!backend || busy} onClick={create}>
              <div className="choice-art icon-art">
                <Plus size={56} />
              </div>
              <div className="choice-body">
                <span className="kicker">
                  <Crown size={14} /> Gastgeber
                </span>
                <h2>Spiel erstellen</h2>
                <p>Du eröffnest einen Raum, wählst Plätze und Schwierigkeit und teilst Code oder QR-Code.</p>
              </div>
            </button>
            <button className="choice-card" style={{ ['--d' as string]: 1 }} disabled={!backend || busy} onClick={() => (setError(null), setStage({ k: 'join' }))}>
              <div className="choice-art icon-art">
                <LogIn size={56} />
              </div>
              <div className="choice-body">
                <span className="kicker">
                  <Users size={14} /> Gast
                </span>
                <h2>Spiel beitreten</h2>
                <p>Gib den sechsstelligen Code ein, den dir der Gastgeber zeigt, oder scanne seinen QR-Code.</p>
              </div>
            </button>
          </div>
          {mode === 'lokal' && <p className="muted small">Testmodus „lokal“: Räume gelten nur für Tabs dieses Browsers.</p>}
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </Screen>
  )
}

// ------------------------------------------------------------------ Code-Eingabe
function CodeInput({ value, onChange, onEnter }: { value: string; onChange: (v: string) => void; onEnter: () => void }) {
  const ref = useRef<HTMLInputElement>(null)
  const [focus, setFocus] = useState(false)
  return (
    <div className={'code-input' + (focus ? ' focus' : '')} onClick={() => ref.current?.focus()}>
      {Array.from({ length: CODE_LENGTH }, (_, i) => (
        <span key={i} className={'cell' + (value[i] ? ' filled' : '') + (focus && i === Math.min(value.length, CODE_LENGTH - 1) ? ' cur' : '')} aria-hidden="true">
          {value[i] ?? ''}
        </span>
      ))}
      <input
        ref={ref}
        autoFocus
        aria-label="Raum-Code (6 Zeichen)"
        inputMode="text"
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        value={value}
        maxLength={12}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        onChange={(e) => onChange(normalizeCode(e.target.value))}
        onKeyDown={(e) => e.key === 'Enter' && onEnter()}
      />
    </div>
  )
}

function JoinScreen({ backend, connecting, me, setMe, initial, busy, error, onBack, onJoin }: { backend: Backend | null; connecting: boolean; me: Setup; setMe: (x: Setup) => void; initial: string; busy: boolean; error: string | null; onBack: () => void; onJoin: (code: string) => void }) {
  const [code, setCode] = useState(normalizeCode(initial))
  const [info, setInfo] = useState<Awaited<ReturnType<typeof peekRoom>> | 'none' | null>(null)
  useEffect(() => {
    setInfo(null)
    if (!backend || code.length !== CODE_LENGTH) return
    let live = true
    peekRoom(backend, code)
      .then((x) => live && setInfo(x ?? 'none'))
      .catch(() => live && setInfo(null))
    return () => {
      live = false
    }
  }, [backend, code])
  const ok = code.length === CODE_LENGTH && !!backend && !busy
  const room = info && info !== 'none' ? info : null
  return (
    <Screen title="Spiel beitreten" onBack={onBack} wide lead={`Gib den Code ein, den der Gastgeber zeigt. Er besteht aus ${CODE_LENGTH} Zeichen (Buchstaben und Ziffern ohne 0, O, 1 und I).`}>
      <div className="join-layout">
        <section className="card join-code">
          <h2>Raum-Code</h2>
          <CodeInput value={code} onChange={setCode} onEnter={() => ok && onJoin(code)} />
          <div className="join-info" role="status">
            {connecting && (
              <>
                <span className="spinner" aria-hidden="true" /> Verbinde …
              </>
            )}
            {info === 'none' && <span className="error-text">Kein Raum mit diesem Code gefunden.</span>}
            {room && (
              <span>
                Raum von <b>{room.host}</b> · {room.humans} von {room.seats} Plätzen belegt
                {room.status !== 'lobby' && ' · Partie läuft bereits'}
              </span>
            )}
            {!connecting && !info && code.length < CODE_LENGTH && <span className="muted">Noch {CODE_LENGTH - code.length} Zeichen</span>}
          </div>
          <button className="btn gold big" disabled={!ok} onClick={() => onJoin(code)}>
            {busy ? 'Trete bei …' : 'Beitreten'}
          </button>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <p className="muted small">Tipp: Mit dem QR-Code des Gastgebers öffnet sich diese Seite mit eingetragenem Code.</p>
        </section>
        <section className="card">
          <h2>Deine Delegation</h2>
          <IdentityEditor x={me} setX={setMe} taken={room?.taken ?? []} />
        </section>
      </div>
    </Screen>
  )
}

// ------------------------------------------------------------------ QR-Code
function QR({ text, size = 176 }: { text: string; size?: number }) {
  const { d, n } = useMemo(() => {
    const q = qrcode(0, 'M')
    q.addData(text)
    q.make()
    const n = q.getModuleCount()
    let d = ''
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`
    return { d, n }
  }, [text])
  return (
    <svg className="qr" viewBox={`-2 -2 ${n + 4} ${n + 4}`} width={size} height={size} role="img" aria-label="QR-Code zum Beitreten" shapeRendering="crispEdges">
      <rect x={-2} y={-2} width={n + 4} height={n + 4} fill="#fffdf6" />
      <path d={d} fill="#14273b" />
    </svg>
  )
}

function joinLink(code: string) {
  const u = new URL(location.href)
  u.search = ''
  u.hash = ''
  u.searchParams.set('join', code)
  if (netMode() === 'lokal') u.searchParams.set('netz', 'lokal')
  return u.toString()
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false)
  if (!navigator.clipboard) return null
  return (
    <button
      className="btn small"
      onClick={() =>
        navigator.clipboard.writeText(text).then(() => {
          setDone(true)
          setTimeout(() => setDone(false), 1600)
        })
      }
    >
      {done ? <Check size={16} /> : <Copy size={16} />} {done ? 'Kopiert' : label}
    </button>
  )
}

// ------------------------------------------------------------------ Warteraum
function Lobby({ room, me, setMe, onLeave, onStarted }: { room: HostRoom | GuestRoom; me: Setup; setMe: (x: Setup) => void; onLeave: (msg?: string) => void; onStarted: (x: Started | { seat: number }) => void }) {
  const host = room instanceof HostRoom
  const [view, setView] = useState<{ meta: Meta; seats: LobbySeat[] } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const uid = room.b.uid
  const started = useRef(false)

  useEffect(() => {
    if (room instanceof HostRoom) return room.watchLobby((v: LobbyView) => setView({ meta: v.meta, seats: v.seats }))
    return room.watchLobby((v) => {
        if (v.kicked) return onLeave('Der Gastgeber hat dich aus dem Raum entfernt.')
        if (v.meta.status === 'closed') return onLeave('Der Gastgeber hat den Raum geschlossen.')
        if (v.meta.status !== 'lobby' && !started.current) {
          const seat = v.meta.seatOf?.[uid]
          if (seat === undefined) return onLeave('Die Partie hat ohne dich begonnen.')
          started.current = true
          return onStarted({ seat })
        }
        setView({ meta: v.meta, seats: v.seats })
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room])

  // Eigene Angaben verzögert an den Raum senden
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const t = setTimeout(() => void room.setIdentity(me), 350)
    return () => clearTimeout(t)
  }, [me, room])

  const seats = view?.seats ?? []
  const mine = seats.find((x) => x.uid === uid)
  const humans = seats.filter((x) => x.kind !== 'bot').length
  const taken = seats.filter((x) => x.kind !== 'bot' && x.uid !== uid).map((x) => x.color) as ColorId[]
  const waitingFor = seats.filter((x) => x.kind === 'guest' && (!x.ready || !x.online)).map((x) => x.name)
  const link = joinLink(room.code)
  const leave = async () => {
    if (room instanceof HostRoom) await room.closeRoom()
    else await room.leave()
    onLeave()
  }
  const start = async () => {
    if (!(room instanceof HostRoom)) return
    setBusy(true)
    setError(null)
    try {
      onStarted(await room.start())
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setBusy(false)
    }
  }

  return (
    <Screen title={host ? 'Dein Raum' : 'Warteraum'} onBack={leave} backLabel={host ? 'Raum schließen' : 'Verlassen'} wide lead={host ? 'Teile Code oder QR-Code. Sobald alle Mitspieler bereit sind, startest du die Partie.' : 'Wähle deine Delegation und melde dich bereit. Der Gastgeber startet die Partie.'}>
      {!view ? (
        <p className="net-status" role="status">
          <span className="spinner" aria-hidden="true" /> Raum wird geladen …
        </p>
      ) : (
        <div className={'lobby-layout' + (host ? '' : ' guest')}>
          <aside className="card lobby-code">
            <span className="kicker">Raum-Code</span>
            <p className="room-code" aria-label={'Raum-Code ' + room.code.split('').join(' ')}>
              {room.code.split('').map((ch, i) => (
                <span key={i}>{ch}</span>
              ))}
            </p>
            <QR text={link} />
            <div className="row-wrap">
              <CopyButton text={room.code} label="Code" />
              <CopyButton text={link} label="Link" />
              {typeof navigator.share === 'function' && (
                <button className="btn small" onClick={() => navigator.share({ title: 'EUROLITY', text: `Spiel mit mir EUROLITY! Raum-Code: ${room.code}`, url: link }).catch(() => undefined)}>
                  <Share2 size={16} /> Teilen
                </button>
              )}
            </div>
            <p className="muted small">Mitspieler öffnen EUROLITY → Spielen → Online → Spiel beitreten, oder scannen den QR-Code.</p>
          </aside>

          <section className="card lobby-seats">
            <header className="row-between">
              <h2>
                Am Tisch <small className="muted">({humans} {humans === 1 ? 'Mensch' : 'Menschen'})</small>
              </h2>
            </header>
            <ul className="seat-list">
              {seats.map((x, i) => (
                <li key={x.uid ?? 'bot' + i} className={(x.uid === uid ? 'me ' : '') + (x.kind === 'bot' ? 'bot' : '')} style={{ ['--c' as string]: colorHex[x.color] }}>
                  <Avatar i={x.avatar} color={colorHex[x.color]} size={38} />
                  <span>
                    <b>
                      {x.name}
                      {x.uid === uid && ' (du)'}
                    </b>
                    <small>{colorName[x.color]}</small>
                  </span>
                  {x.kind === 'host' && (
                    <span className="badge gold">
                      <Crown size={12} /> Gastgeber
                    </span>
                  )}
                  {x.kind === 'bot' && <span className="badge">Computer</span>}
                  {x.kind === 'guest' && !x.online && (
                    <span className="badge danger">
                      <WifiOff size={12} /> getrennt
                    </span>
                  )}
                  {x.kind === 'guest' && x.online && <span className={'badge ' + (x.ready ? 'success' : 'wait')}>{x.ready ? 'Bereit' : 'Wählt noch …'}</span>}
                  {host && x.kind === 'guest' && x.uid && (
                    <button className="icon" title={'Entfernen: ' + x.name} aria-label={'Entfernen: ' + x.name} onClick={() => (room as HostRoom).kick(x.uid!)}>
                      <UserX size={18} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {host && (
              <div className="lobby-settings">
                <fieldset>
                  <legend>Plätze am Tisch</legend>
                  <div className="seg">
                    {[4, 5, 6].map((n) => (
                      <button key={n} className={view.meta.seats === n ? 'on' : ''} aria-pressed={view.meta.seats === n} disabled={n < humans} onClick={() => (room as HostRoom).setSettings({ seats: n })}>
                        {n}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend>Computer-Schwierigkeit</legend>
                  <DifficultyPicker value={view.meta.difficulty} onChange={(d: Difficulty) => (room as HostRoom).setSettings({ difficulty: d })} />
                </fieldset>
              </div>
            )}
            {!host && (
              <p className="muted small">
                {view.meta.seats} Plätze · Computer „{view.meta.difficulty}“ · {BALANCE.rounds} Epochen à {BALANCE.passes} Runden, 30 Sekunden je Frage
              </p>
            )}
          </section>

          <section className="card lobby-me">
            <header className="row-between">
              <h2>Deine Delegation</h2>
              <button className="btn small" onClick={() => setEditing(!editing)} aria-expanded={editing}>
                {editing ? 'Fertig' : 'Ändern'}
              </button>
            </header>
            {editing ? (
              <IdentityEditor x={me} setX={(x) => setMe(x)} taken={taken} />
            ) : (
              <div className="identity-mini" style={{ ['--c' as string]: colorHex[mine?.color ?? me.color] }}>
                <Avatar i={me.avatar} color={colorHex[mine?.color ?? me.color]} size={56} />
                <span>
                  <b>{me.name.trim() || (host ? 'Gastgeber' : 'Gast')}</b>
                  <small>{colorName[mine?.color ?? me.color]}</small>
                </span>
              </div>
            )}
            {mine && mine.color !== me.color && <p className="note small">Deine Wunschfarbe ist vergeben – du spielst mit {colorName[mine.color]}.</p>}
          </section>

          <div className="lobby-action">
            {host ? (
              <>
                <button className="btn gold big" disabled={busy || !canStart(seats)} onClick={start}>
                  {busy ? 'Starte …' : 'Partie starten'}
                </button>
                <p className="muted small" role="status">
                  {waitingFor.length ? `Warte auf: ${waitingFor.join(', ')}` : humans === 1 ? 'Noch niemand beigetreten – du kannst auch allein mit Computern starten.' : 'Alle sind bereit.'}
                </p>
              </>
            ) : (
              <>
                <button className={'btn big ' + (mine?.ready ? 'success' : 'gold')} onClick={() => (room as GuestRoom).setReady(!mine?.ready)} aria-pressed={!!mine?.ready}>
                  {mine?.ready ? (
                    <>
                      <Check size={20} /> Bereit – warte auf den Start
                    </>
                  ) : (
                    'Ich bin bereit'
                  )}
                </button>
                <p className="muted small" role="status">
                  {mine?.ready ? 'Tippe noch einmal, um die Bereitschaft zurückzunehmen.' : 'Der Gastgeber kann erst starten, wenn alle bereit sind.'}
                </p>
              </>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
          </div>
        </div>
      )}
    </Screen>
  )
}

// ------------------------------------------------------------------ Partie: Hinweise der Verbindung
function NetBanner({ s, wait, takeover, children }: { s: GameState; wait?: { seat: number; left: number } | null; takeover: number[]; children?: ReactNode }) {
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' && navigator.onLine === false)
  useEffect(() => {
    const on = () => setOffline(navigator.onLine === false)
    window.addEventListener('online', on)
    window.addEventListener('offline', on)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', on)
    }
  }, [])
  const rows: ReactNode[] = []
  if (offline)
    rows.push(
      <div key="off" className="net-banner bad">
        <WifiOff size={18} /> Keine Internetverbindung – die Partie geht weiter, sobald du wieder online bist.
      </div>
    )
  if (wait && s.players[wait.seat])
    rows.push(
      <div key="wait" className="net-banner wait">
        <span className="spinner" aria-hidden="true" />
        <span>
          <b>{s.players[wait.seat].name}</b> hat die Verbindung verloren. Die Partie wartet noch {wait.left} s – danach übernimmt der Computer.
        </span>
      </div>
    )
  if (takeover.length)
    rows.push(
      <div key="tk" className="net-banner info">
        {takeover.map((p) => s.players[p]?.name).join(', ')} {takeover.length === 1 ? 'wird' : 'werden'} vom Computer vertreten, bis die Verbindung zurück ist.
      </div>
    )
  if (!rows.length && !children) return null
  return (
    <div className="net-banners" role="status" aria-live="polite">
      {rows}
      {children}
    </div>
  )
}

function HostGame({ room, start, prefs, setPrefs, onExit, onNewGame, onRules }: { room: HostRoom; start: Started; prefs: Prefs; setPrefs: (p: Prefs) => void; onExit: () => void; onNewGame: () => void; onRules: () => void }) {
  const gameRef = useRef<Game | null>(null)
  const [presence, setPresence] = useState<Presence>({ waiting: null, takeover: [], offline: [] })
  const [confirmClose, setConfirmClose] = useState(false)
  useEffect(() => {
    room.publish(start.session, true)
    const offIntents = room.listenIntents(start.seatOf, (seat, a) => {
      const g = gameRef.current
      if (!g) return
      if (a.type === 'ack') g.ackFrom(seat)
      else g.applyFrom(seat, a)
    })
    const offPresence = room.watchPresence(start.seatOf, setPresence)
    return () => {
      offIntents()
      offPresence()
    }
  }, [room, start])
  const s = gameRef.current?.s ?? start.session.state
  return (
    <>
      <GameScreen
        session={start.session}
        prefs={prefs}
        setPrefs={setPrefs}
        onExit={onExit}
        onNewGame={onNewGame}
        onRules={onRules}
        gameRef={gameRef}
        net={{ role: 'host', seat: start.seat, takeover: presence.takeover, waiting: !!presence.waiting, onApplied: (sess) => room.publish(sess) }}
        online={{ code: room.code, host: true, banner: <NetBanner s={s} wait={presence.waiting} takeover={presence.takeover} />, onCloseRoom: () => setConfirmClose(true) }}
      />
      {confirmClose && (
        <div className="dialog-layer">
          <section className="dialog" role="dialog" aria-modal="true" aria-label="Partie beenden">
            <h2>Partie für alle beenden?</h2>
            <p>Der Raum wird geschlossen. Alle Mitspieler kehren ins Menü zurück.</p>
            <div className="row-end">
              <button className="btn" autoFocus onClick={() => setConfirmClose(false)}>
                Abbrechen
              </button>
              <button
                className="btn danger"
                onClick={async () => {
                  await room.closeRoom()
                  onNewGame()
                }}
              >
                Beenden
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  )
}

function GuestGame({ room, seat, prefs, setPrefs, onExit, onNewGame, onRules }: { room: GuestRoom; seat: number; prefs: Prefs; setPrefs: (p: Prefs) => void; onExit: (msg?: string) => void; onNewGame: () => void; onRules: () => void }) {
  const [remote, setRemote] = useState<GameState | null>(null)
  const [host, setHost] = useState<{ meta: Meta; hostLost: boolean; lostFor: number } | null>(null)
  const initial = useRef<Session | null>(null)
  const stateRef = useRef<GameState | null>(null)
  useEffect(
    () =>
      room.watchGame(
        seat,
        (s) => {
          stateRef.current = s
          if (!initial.current) initial.current = { state: s, actions: [] }
          setRemote(s)
        },
        setHost
      ),
    [room, seat]
  )
  const send = (a: GameAction) => {
    const q = stateRef.current?.question
    if (a.type === 'answer' && q) room.rememberAnswer(q.id, a.option)
    void room.send(a)
  }
  const closed = host?.meta.status === 'closed'
  const gone = host?.hostLost && host.lostFor > HOST_GONE_MINUTES * 60000
  if (!initial.current || !remote)
    return (
      <div className="screen dark center">
        <p className="net-status" role="status">
          <span className="spinner" aria-hidden="true" /> Partie wird geladen …
        </p>
        <button className="btn" onClick={() => onExit()}>
          Zum Hauptmenü
        </button>
      </div>
    )
  return (
    <>
      <GameScreen
        session={initial.current}
        prefs={prefs}
        setPrefs={setPrefs}
        onExit={() => onExit()}
        onNewGame={onNewGame}
        onRules={onRules}
        net={{ role: 'guest', seat, remote, send, waiting: !!host?.meta.wait || !!host?.hostLost }}
        online={{ code: room.code, host: false, banner: <NetBanner s={remote} wait={host?.meta.wait} takeover={host?.meta.takeover ?? []} /> }}
      />
      {(closed || host?.hostLost) && remote.phase !== 'end' && (
        <div className="dialog-layer">
          <section className="dialog" role="alertdialog" aria-modal="true" aria-label="Verbindung zum Gastgeber">
            {closed || gone ? (
              <>
                <h2>Partie beendet</h2>
                <p>{closed ? 'Der Gastgeber hat die Partie beendet.' : `Der Gastgeber ist seit über ${HOST_GONE_MINUTES} Minuten nicht zurückgekehrt. Der Raum ist geschlossen.`}</p>
              </>
            ) : (
              <>
                <h2>
                  <span className="spinner" aria-hidden="true" /> Gastgeber getrennt
                </h2>
                <p>Die Verbindung zum Gastgeber ist unterbrochen. Die Partie geht weiter, sobald er zurück ist – sein Spielstand bleibt erhalten.</p>
                <p className="muted small">Wartet seit {Math.round((host?.lostFor ?? 0) / 1000)} s</p>
              </>
            )}
            <div className="row-end">
              <button className="btn" onClick={() => onExit(closed || gone ? 'Die Online-Partie ist beendet.' : undefined)}>
                Zum Hauptmenü
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  )
}

