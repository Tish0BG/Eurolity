import { useEffect, useRef, useState } from 'react'
import { createScene, type TableView, type SceneMode } from './scene'
import type { Target } from '../game/Board'
import type { GameState, BuildingKind } from '../engine/model'
import { Minus, Plus, Scan, LocateFixed, Search } from 'lucide-react'
import { tableCities } from '../data/tableAtlas'
const sortedCities = [...tableCities].sort((a, b) =>
  a.name.localeCompare(b.name, 'de')
)
export default function Tabletop({
  s,
  mode,
  target,
  view,
  pick,
  failure,
  focus,
  reduce,
  quality = 'medium',
  figure,
}: {
  figure: BuildingKind | null
  s: GameState
  mode: SceneMode
  target: Target | null
  view: TableView
  pick: (id: string) => void
  failure: () => void
  focus: { city: string; n: number } | null
  reduce: boolean
  quality?: 'low' | 'medium' | 'high'
}) {
  const host = useRef<HTMLDivElement>(null),
    api = useRef<ReturnType<typeof createScene> | null>(null),
    latest = useRef({ s, pick, failure })
  latest.current = { s, pick, failure }
  const [names, setNames] = useState(true),
    [search, setSearch] = useState(false)
  useEffect(() => {
    try {
      api.current = createScene(
        host.current!,
        latest.current.s,
        (id) => latest.current.pick(id),
        () => latest.current.failure(),
        quality
      )
    } catch {
      latest.current.failure()
      return
    }
    return () => {
      api.current?.dispose()
      api.current = null
    }
  }, [])
  useEffect(() => {
    api.current?.update(s, mode, target, reduce, figure)
  }, [s, mode, target?.kind, target?.id, reduce, figure])
  useEffect(() => {
    api.current?.reset(view)
  }, [view])
  useEffect(() => {
    if (focus) api.current?.focus(focus.city)
  }, [focus])
  return (
    <>
      <div
        className={'table-canvas ' + (!names ? 'no-labels' : '')}
        ref={host}
      />
      <div className="camera-controls">
        <button
          aria-label="Ort suchen"
          aria-expanded={search}
          onClick={() => setSearch((v) => !v)}
        >
          <Search />
        </button>
        {search && (
          <select
            className="camera-location"
            autoFocus
            aria-label="Ort auf dem Spielbrett"
            defaultValue=""
            onChange={(e) => {
              api.current?.focus(e.target.value)
              setSearch(false)
            }}
          >
            <option value="" disabled>
              Ort wählen
            </option>
            <option value="reserve">Eigene Spielfiguren</option>
            <option value="compass">Europakompass</option>
            {sortedCities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
        <button aria-label="Vergrößern" onClick={() => api.current?.zoom(1.3)}>
          <Plus />
        </button>
        <button
          aria-label="Verkleinern"
          onClick={() => api.current?.zoom(1 / 1.3)}
        >
          <Minus />
        </button>
        <button
          title="Eigene Startstadt"
          aria-label="Eigene Startstadt"
          onClick={() =>
            api.current?.focus(s.players[0].buildings[0]?.city ?? 'compass')
          }
        >
          <LocateFixed />
        </button>
        <button
          aria-label="Kartenansicht zurücksetzen"
          onClick={() => api.current?.reset()}
        >
          <Scan />
        </button>
        <button
          aria-label="Städtenamen anzeigen"
          aria-pressed={names}
          onClick={() => setNames((x) => !x)}
        >
          Aa
        </button>
      </div>
    </>
  )
}
