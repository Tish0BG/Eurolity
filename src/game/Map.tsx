/** Spielfeld: 3D-Hexkarte oder 2D-Ersatzkarte aus denselben Daten. */
import { createElement, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { SectorId } from '../core/balance'
import { play } from '../ui/settings'
import { Compass as CompassIcon, Flag, Map as MapIcon, Minus, Plus, Undo2 } from 'lucide-react'
import { capitals, capitalById, HEX_DIRS, hexCenter, links, rivers, tiles, type Terrain } from '../core/map'
import { colorHex, colorSymbol, type GameState } from '../core/model'
import { landmarksIn } from '../data/landmarks'
import type { World, WorldView, CameraMode } from '../rendering/hexWorld'
import { routeById } from '../rendering/geo'
import { territoryCells, type TerritoryMode } from '../rendering/territory'

export interface MapProps {
  s: GameState
  view: WorldView
  onPick: (kind: 'city' | 'link' | 'supply', id: string) => void
  /** Kompassdrehung am Tisch (nur 3D): neuer key startet die Drehung */
  compass?: { key: number; sector: SectorId; angle: number; player?: number } | null
  /** Meldet den Stillstand des Tischkompasses */
  onCompassStop?: (key: number) => void
  graphics: 'low' | 'medium' | 'high' | '2d'
  reduceMotion: boolean
  mood?: 'day' | 'golden' | 'evening'
  grid?: 'subtle' | 'normal' | 'strong'
  /** Bauziel, über dem die Kamera ruht (sonst Grundstellung) */
  focus: { kind: 'city' | 'link' | 'area'; id: string } | null
  effects: { city: string; kind: 'build' | 'shake' | 'glow'; n: number }[]
  onFallback: () => void
  /** Langsame Kamerafahrt (Siegerehrung) */
  cinematic?: boolean
  /** Schnellumschalter „Besitz anzeigen“ */
  onTerritory?: (mode: TerritoryMode) => void
  /** Freier Streifen unten (Pixel) für das Bedien-Dock */
  inset?: number
  /** Meldet, ob die Tischansicht (mit Karten vor dir) zu sehen ist */
  onTableView?: (visible: boolean) => void
  /** Beschriftung über dem Kompass am Tisch (wer dreht, Ergebnis) */
  compassLabel?: ReactNode
}

const TERRITORY_NEXT: Record<TerritoryMode, TerritoryMode> = { normal: 'eigene', eigene: 'grenzen', grenzen: 'normal' }
const TERRITORY_NAME: Record<TerritoryMode, string> = { normal: 'Gebiete', eigene: 'Eigene hervorheben', grenzen: 'Nur Grenzen' }
function TerritoryButton({ mode, onChange }: { mode: TerritoryMode; onChange?: (m: TerritoryMode) => void }) {
  if (!onChange) return null
  const label = `Besitz anzeigen: ${TERRITORY_NAME[mode]} – Klick zeigt: ${TERRITORY_NAME[TERRITORY_NEXT[mode]]}`
  return (
    <button title={label} aria-label={label} className={mode !== 'normal' ? 'on' : ''} onClick={() => onChange(TERRITORY_NEXT[mode])}>
      <Flag size={18} />
    </button>
  )
}

export function GameMap(props: MapProps) {
  return props.graphics === '2d' ? <Board2D {...props} /> : <World3D {...props} />
}

const GRID = { subtle: 0.25, normal: 0.5, strong: 0.9 }
/** Porträt als SVG-Datenadresse für die Aufsteller am Tisch */
async function portraitSrc(avatar: number) {
  const [{ renderToStaticMarkup }, { Portrait }] = await Promise.all([import('react-dom/server'), import('../ui/avatars')])
  let svg = renderToStaticMarkup(createElement(Portrait, { i: avatar, size: 300, framed: false }))
  if (!svg.includes('xmlns=')) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
}

function World3D({ s, view, onPick, graphics, reduceMotion, focus, effects, onFallback, onTerritory, cinematic = false, mood = 'day', grid = 'normal', compass, onCompassStop, inset = 0, onTableView, compassLabel }: MapProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const host = useRef<HTMLDivElement>(null)
  const world = useRef<World | null>(null)
  const pickRef = useRef(onPick)
  pickRef.current = onPick
  const stopRef = useRef(onCompassStop)
  stopRef.current = onCompassStop
  // Drehung, die ankam, bevor die Szene geladen war
  const pendingSpin = useRef<MapProps['compass']>(null)
  const spun = useRef(-1)
  const runSpin = (w: World, c: NonNullable<MapProps['compass']>) => {
    if (c.key <= spun.current) return
    spun.current = c.key
    // Anschwung kurz nach der Kamerafahrt zum Kompass
    setTimeout(() => play('spin'), 380)
    w.spinCompass({ sector: c.sector, angle: c.angle, player: c.player }, () => stopRef.current?.(c.key))
  }
  const [mode, setMode] = useState<CameraMode>('perspective')
  const focusRef = useRef(focus)
  focusRef.current = focus
  const insetRef = useRef(inset)
  insetRef.current = inset
  const [failed, setFailed] = useState(false)
  /** Kamera steht nicht in der Ruheansicht: Knopf „Zurück zum Tisch“ zeigen */
  const [away, setAway] = useState(false)
  useEffect(() => {
    let w: World | null = null
    let cancelled = false
    import('../rendering/hexWorld')
      .then(({ createWorld }) => {
        if (cancelled || !host.current) return
        try {
          w = createWorld(host.current, {
            onPick: (k, id) => pickRef.current(k, id),
            portrait: portraitSrc,
            onCompassTick: () => play('tick'),
            quality: graphics === '2d' ? 'low' : graphics,
            reducedMotion: reduceMotion,
            onLost: () => setFailed(true),
            mood,
            grid: GRID[grid],
            onAway: setAway,
          })
          world.current = w
          setAnchor(w.compassAnchor)
          w.setInset(insetRef.current)
          w.update(s, view)
          if (focusRef.current) w.focus(focusRef.current)
          if (pendingSpin.current) runSpin(w, pendingSpin.current)
        } catch {
          setFailed(true)
        }
      })
      .catch(() => setFailed(true))
    return () => {
      cancelled = true
      w?.dispose()
      world.current = null
      setAnchor(null)
    }
    // Szene nur bei Grafikwechsel neu aufbauen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graphics, reduceMotion])
  useEffect(() => {
    world.current?.update(s, view)
  }, [s, view])
  useEffect(() => {
    if (!compass) return
    if (world.current) runSpin(world.current, compass)
    else pendingSpin.current = compass
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compass?.key])
  useEffect(() => {
    world.current?.setMood(mood)
    world.current?.setGrid(GRID[grid])
  }, [mood, grid])
  useEffect(() => {
    world.current?.setInset(inset)
  }, [inset])
  useEffect(() => {
    onTableView?.(mode === 'perspective' && !failed)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, failed])
  const focusKey = focus ? focus.kind + ':' + focus.id : ''
  useEffect(() => {
    if (focus) world.current?.focus(focus)
    else world.current?.release()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey])
  useEffect(() => {
    world.current?.cinematic(cinematic)
  }, [cinematic])
  const seen = useRef(0)
  useEffect(() => {
    for (const e of effects) if (e.n > seen.current) world.current?.effect(e.city, e.kind)
    seen.current = Math.max(seen.current, ...effects.map((e) => e.n), 0)
  }, [effects])
  if (failed)
    return (
      <div className="map-failed">
        <p>Die 3D-Darstellung ist auf diesem Gerät nicht verfügbar.</p>
        <button className="btn primary" onClick={onFallback}>
          2D-Karte verwenden
        </button>
      </div>
    )
  return (
    <div className="world" ref={host} data-testid="world">
      <div className="camera-bar" role="toolbar" aria-label="Kamera">
        <button
          title={mode === 'top' ? '3D-Ansicht' : 'Draufsicht (Karte)'}
          aria-label={mode === 'top' ? '3D-Ansicht' : 'Draufsicht'}
          className={mode === 'top' ? 'on' : ''}
          onClick={() => {
            const m = mode === 'top' ? 'perspective' : 'top'
            setMode(m)
            world.current?.setMode(m)
          }}
        >
          {mode === 'top' ? <CompassIcon size={18} /> : <MapIcon size={18} />}
        </button>
        <TerritoryButton mode={view.territory ?? 'normal'} onChange={onTerritory} />
      </div>
      {anchor && compassLabel && createPortal(compassLabel, anchor)}
      {away && mode === 'perspective' && (
        <button className="btn cam-home" onClick={() => world.current?.home()} title="Kamera zurück in die Grundstellung">
          <Undo2 size={18} /> Zurück zum Tisch
        </button>
      )}
    </div>
  )
}

// ------------------------------------------------------------------ 2D-Karte
const FILL: Record<Terrain, string> = {
  sea: '#a9c7d6',
  coast: '#d8d1ad',
  plain: '#c3d39c',
  forest: '#8fa784',
  hill: '#b4bf8e',
  mountain: '#b2b4ae',
}
const hexPath = (() => {
  const pts = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2
    return `${(0.99 * Math.cos(a)).toFixed(3)},${(0.99 * Math.sin(a)).toFixed(3)}`
  })
  return 'M' + pts.join('L') + 'Z'
})()

function Board2D({ s, view, onPick, onTerritory }: MapProps) {
  const [zoom, setZoom] = useState(1)
  const tmode = view.territory ?? 'normal'
  const territory = useMemo(() => {
    const cells = territoryCells(s, view.me, tmode)
    const key = new Map(cells.map((c) => [c.id, c]))
    return cells.map((c) => {
      const [x, y] = hexCenter(c.q, c.r)
      const fill = c.level === 2 && tmode !== 'grenzen' ? (tmode === 'eigene' ? 0.32 : 0.22) : 0
      const edges: string[] = []
      for (const [dq, dr] of HEX_DIRS) {
        const n = key.get(c.q + dq + ',' + (c.r + dr))
        if (n && n.color === c.color && n.level === c.level) continue
        const [nx, ny] = hexCenter(c.q + dq, c.r + dr)
        const ux = (nx - x) / Math.sqrt(3),
          uy = (ny - y) / Math.sqrt(3)
        const mx = (ux * Math.sqrt(3)) / 2 - ux * 0.06,
          my = (uy * Math.sqrt(3)) / 2 - uy * 0.06
        edges.push(`M${(mx - uy * 0.5).toFixed(3)},${(my + ux * 0.5).toFixed(3)}L${(mx + uy * 0.5).toFixed(3)},${(my - ux * 0.5).toFixed(3)}`)
      }
      return (
        <g key={c.id} transform={`translate(${x.toFixed(2)},${y.toFixed(2)})`} className={'b2-terr' + (c.level < 0 ? ' contested' : '')}>
          {fill > 0 && <path d={hexPath} fill={c.color} opacity={fill} />}
          {edges.length > 0 && <path d={edges.join('')} stroke={c.color} strokeWidth={c.level === 2 ? 0.16 : 0.1} opacity={c.level === 1 ? 0.5 : 0.95} fill="none" strokeLinecap="round" />}
        </g>
      )
    })
  }, [s, view.me, tmode])
  const land = useMemo(
    () =>
      tiles.map((t) => {
        const [x, y] = hexCenter(t.q, t.r)
        return <path key={t.id} d={hexPath} transform={`translate(${x.toFixed(2)},${y.toFixed(2)})`} fill={FILL[t.terrain]} />
      }),
    []
  )
  const river = useMemo(() => rivers.map((r, i) => <polyline key={r.name + i} points={r.points.map((p) => p.join(',')).join(' ')} className="b2-river" />), [])
  // Geplante Route (wie in 3D), an beiden Enden bis zur Stadtmitte verlängert
  const linkPath = (id: string) => {
    const l = links.find((x) => x.id === id)!
    const r = routeById.get(id)
    const a = capitalById.get(l.a)!,
      b = capitalById.get(l.b)!
    const pa = hexCenter(a.q, a.r),
      pb = hexCenter(b.q, b.r)
    let pts: [number, number][] = r ? r.points.map((p) => [p[0], p[1]]) : l.path.map(([q, rr]) => hexCenter(q, rr))
    const d = (p: [number, number], q: [number, number]) => Math.hypot(p[0] - q[0], p[1] - q[1])
    if (d(pts[0], pb) < d(pts[0], pa)) pts = [...pts].reverse()
    return [pa, ...pts, pb].map((p) => p.map((v) => v.toFixed(2)).join(',')).join(' ')
  }
  // Ausschnitt: Umriss aller Landfelder plus Rand; Zoom um die Mitte, Verschieben per Ziehen.
  const box = useMemo(() => {
    const pts = tiles.filter((t) => t.terrain !== 'sea').map((t) => hexCenter(t.q, t.r))
    const xs = pts.map((p) => p[0]),
      ys = pts.map((p) => p[1])
    const m = 2.5
    return { x0: Math.min(...xs) - m, y0: Math.min(...ys) - m, x1: Math.max(...xs) + m, y1: Math.max(...ys) + m }
  }, [])
  const [pan, setPan] = useState<[number, number]>([0, 0])
  const drag = useRef<{ x: number; y: number; px: number; py: number; moved: boolean } | null>(null)
  const bw = (box.x1 - box.x0) / zoom,
    bh = (box.y1 - box.y0) / zoom
  const cx = (box.x0 + box.x1) / 2 + pan[0],
    cy = (box.y0 + box.y1) / 2 + pan[1]
  const svgRef = useRef<SVGSVGElement>(null)
  return (
    <div className="board2d" data-testid="board2d">
      <svg
        ref={svgRef}
        viewBox={`${cx - bw / 2} ${cy - bh / 2} ${bw} ${bh}`}
        role="img"
        aria-label="Karte Europas"
        onPointerDown={(e) => {
          if (zoom > 1) drag.current = { x: e.clientX, y: e.clientY, px: pan[0], py: pan[1], moved: false }
        }}
        onPointerMove={(e) => {
          const d = drag.current
          const el = svgRef.current
          if (!d || !el) return
          const k = Math.max(bw / el.clientWidth, bh / el.clientHeight)
          const dx = e.clientX - d.x,
            dy = e.clientY - d.y
          if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true
          const lim = (v: number, half: number) => Math.max(-half, Math.min(half, v))
          if (d.moved) setPan([lim(d.px - dx * k, (box.x1 - box.x0 - bw) / 2), lim(d.py - dy * k, (box.y1 - box.y0 - bh) / 2)])
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerLeave={() => (drag.current = null)}
      >
        <g>{land}</g>
        <g data-testid="territory">{territory}</g>
        <g>{river}</g>
        {links.map((l) => {
          const owner = s.roads[l.id]
          return (
            <g key={l.id} className={'b2-link' + (view.links.has(l.id) ? ' target' : '')} onClick={() => onPick('link', l.id)} data-link={l.id}>
              <polyline points={linkPath(l.id)} className="b2-hit" />
              <polyline points={linkPath(l.id)} className={'b2-way' + (l.ferry ? ' ferry' : '') + (l.kind === 'hard' ? ' hard' : '')} />
              {owner !== undefined && <polyline points={linkPath(l.id)} className="b2-road" style={{ stroke: colorHex[s.players[owner].color] }} />}
            </g>
          )
        })}
        {capitals.map((c) => {
          const [x, y] = hexCenter(c.q, c.r)
          const st = s.settlements[c.id]
          const built = landmarksIn(c.id).filter((l) => s.landmarks[l.id] !== undefined).length
          return (
            <g
              key={c.id}
              transform={`translate(${x},${y})`}
              className={'b2-city' + (view.cities.has(c.id) ? ' target' : '') + (view.selected === c.id ? ' selected' : '')}
              onClick={() => onPick('city', c.id)}
              data-city={c.id}
            >
              <circle r={1.4} className="b2-ring" />
              <circle r={st ? 0.55 + st.level * 0.2 : 0.45} fill={st ? colorHex[s.players[st.owner].color] : '#f4f0e5'} stroke="#182c42" strokeWidth={0.12} />
              {st && (
                <text y={0.35} textAnchor="middle" fontSize={0.9} fill="#fff">
                  {colorSymbol[s.players[st.owner].color]}
                </text>
              )}
              {built > 0 && (
                <text x={1} y={-0.6} fontSize={0.9} fill="#C6A15B">
                  {'★'.repeat(built)}
                </text>
              )}
              <text y={-1.3} textAnchor="middle" className="b2-label">
                {capitalById.get(c.id)!.name}
              </text>
            </g>
          )
        })}
      </svg>
      <div className="camera-bar">
        <button aria-label="Hineinzoomen" title="Hineinzoomen" onClick={() => setZoom((z) => Math.min(3, z * 1.3))}>
          <Plus size={18} />
        </button>
        <button aria-label="Herauszoomen" title="Herauszoomen" onClick={() => {
            setZoom((z) => Math.max(1, z / 1.3))
            if (zoom / 1.3 <= 1) setPan([0, 0])
          }}
        >
          <Minus size={18} />
        </button>
        <TerritoryButton mode={tmode} onChange={onTerritory} />
      </div>
    </div>
  )
}
