/** „Geschichte entdecken“: Epochen, Archivtexte und Sehenswürdigkeiten (nach Ländern und Hauptstädten). */
import { useMemo, useState } from 'react'
import { ChevronDown, ExternalLink, Search } from 'lucide-react'
import { epochs, isTestContent } from '../content'
import { BALANCE, RES, resName } from '../core/balance'
import { capitals } from '../core/map'
import { unlockEpoch } from '../core/rules'
import { profileOf } from '../data/cityProfiles'
import { landmarksIn, type Landmark, type LandmarkSize } from '../data/landmarks'
import { ModelPreview } from '../game/ModelPreview'
import { ResAmount } from './brand'
import { Screen } from './screens'
import { EpochArt, artIndex } from './epochArt'

const SIZES: { id: LandmarkSize; label: string }[] = [
  { id: 'klein', label: 'Klein' },
  { id: 'bedeutend', label: 'Bedeutend' },
  { id: 'wahrzeichen', label: 'Wahrzeichen' },
]
const sizeLabel = (x: LandmarkSize) => SIZES.find((s) => s.id === x)!.label
/** Suche ohne Rücksicht auf Groß-/Kleinschreibung und Akzente (Chișinău, Kyjiw …) */
const norm = (x: string) => x.toLocaleLowerCase('de').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
/** Alle Länder alphabetisch, je Land die Hauptstadt und ihre Sehenswürdigkeiten nach Jahr */
const GROUPS = [...capitals]
  .sort((a, b) => a.country.localeCompare(b.country, 'de'))
  .map((c) => ({ c, items: [...landmarksIn(c.id)].sort((a, b) => a.year - b.year) }))
  .filter((g) => g.items.length > 0)

function LandmarkCatalog() {
  const [query, setQuery] = useState('')
  const [size, setSize] = useState<LandmarkSize | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const groups = useMemo(() => {
    const q = norm(query.trim())
    return GROUPS.map((g) => {
      const hitCountry = !q || norm(g.c.country).includes(q) || norm(g.c.name).includes(q)
      return { ...g, items: g.items.filter((l) => (!size || l.size === size) && (hitCountry || norm(l.name).includes(q))) }
    }).filter((g) => g.items.length > 0)
  }, [query, size])
  const total = groups.reduce((a, g) => a + g.items.length, 0)
  const jump = (id: string) => document.getElementById('land-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  return (
    <div className="lmk" data-testid="landmark-catalog">
      <div className="lmk-tools">
        <label className="lmk-search">
          <Search size={18} aria-hidden="true" />
          <input type="search" placeholder="Land, Hauptstadt oder Bauwerk suchen" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Suchen" />
        </label>
        <div className="seg" role="group" aria-label="Größe">
          <button className={size === null ? 'on' : ''} onClick={() => setSize(null)}>
            Alle
          </button>
          {SIZES.map((x) => (
            <button key={x.id} className={size === x.id ? 'on' : ''} onClick={() => setSize(size === x.id ? null : x.id)}>
              {x.label}
            </button>
          ))}
        </div>
        <span className="lmk-total" aria-live="polite">
          {total} Bauwerke · {groups.length} Länder
        </span>
      </div>
      <nav className="lmk-index" aria-label="Länder">
        {groups.map((g) => (
          <button key={g.c.id} onClick={() => jump(g.c.id)}>
            {g.c.country}
          </button>
        ))}
      </nav>
      {groups.length === 0 && <p className="lmk-empty">Keine Sehenswürdigkeit passt zur Suche.</p>}
      {groups.map((g) => {
        const prof = profileOf(g.c.id)
        return (
          <section key={g.c.id} id={'land-' + g.c.id} className="lmk-country" data-testid="lmk-country">
            <header>
              <h2>{g.c.country}</h2>
              <p>
                Hauptstadt <b>{g.c.name}</b>
                <span aria-hidden="true"> · </span>
                im Spiel +{prof.bonus} {resName[prof.spec]}
              </p>
            </header>
            <div className="lmk-grid">
              {g.items.map((l) => (
                <LandmarkCard key={l.id} l={l} open={open === l.id} onToggle={() => setOpen(open === l.id ? null : l.id)} />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

function LandmarkCard({ l, open, onToggle }: { l: Landmark; open: boolean; onToggle: () => void }) {
  const b = BALANCE.landmark[l.size]
  const ep = unlockEpoch(l)
  return (
    <article className={'lmk-card ' + l.size + (open ? ' open' : '')}>
      <button className="lmk-head" aria-expanded={open} onClick={onToggle}>
        <span className="lmk-size">
          {sizeLabel(l.size)} · {b.points} EP
        </span>
        <h3>{l.name}</h3>
        <span className="lmk-meta">
          {l.yearLabel} · ab Epoche {ep}
        </span>
        <ChevronDown className="lmk-chev" size={18} aria-hidden="true" />
      </button>
      {open && (
        <div className="lmk-body">
          <ModelPreview kind="landmark" id={l.id} size={168} />
          <div>
            <p>{l.text}</p>
            <dl>
              <dt>Förderung</dt>
              <dd className="lmk-cost">
                {RES.filter((r) => b.cost[r] > 0).map((r) => (
                  <ResAmount key={r} r={r} n={b.cost[r]} size={16} />
                ))}
              </dd>
              <dt>Voraussetzung</dt>
              <dd>{b.minLevel >= 2 ? 'eigene Stadt (Stufe 2)' : 'eigene Siedlung'}</dd>
              <dt>Verfügbar</dt>
              <dd>
                ab Epoche {ep} ({epochs[ep - 1]?.period.label})
              </dd>
            </dl>
            {/^https?:\/\//.test(l.source) && (
              <a className="lmk-source" href={l.source} target="_blank" rel="noreferrer">
                Quelle <ExternalLink size={14} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      )}
    </article>
  )
}

export function Archive({ onBack }: { onBack: () => void }) {
  const [tab, setTab] = useState<'epochs' | 'landmarks'>('epochs')
  const [e, setE] = useState(0)
  const ep = epochs[e]
  return (
    <Screen title="Geschichte entdecken" onBack={onBack} wide>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'epochs'} className={tab === 'epochs' ? 'on' : ''} onClick={() => setTab('epochs')}>
          Epochen
        </button>
        <button role="tab" aria-selected={tab === 'landmarks'} className={tab === 'landmarks' ? 'on' : ''} onClick={() => setTab('landmarks')}>
          Sehenswürdigkeiten
        </button>
      </div>
      {tab === 'epochs' && (
        <div className="archive">
          <nav className="toc">
            {epochs.map((x, i) => (
              <button key={x.id} className={i === e ? 'on' : ''} onClick={() => setE(i)}>
                <span>{i + 1}</span> {x.period.label}
              </button>
            ))}
          </nav>
          <article className="page">
            <EpochArt index={artIndex(ep.illustration)} />
            <h2>
              {ep.title} {isTestContent(ep) && <span className="badge test">Testinhalt</span>}
            </h2>
            <p>{ep.intro}</p>
            {ep.focus && ep.focus.length > 0 && (
              <ul className="epoch-focus">
                {ep.focus.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            )}
            {ep.archive.map((a) => (
              <section key={a.id} className="archive-entry">
                <h4>
                  {a.date} · {a.title}
                </h4>
                <p>{a.text}</p>
                {/^https?:\/\//.test(a.source) ? (
                  <a className="muted small" href={a.source} target="_blank" rel="noreferrer">
                    Quelle
                  </a>
                ) : (
                  <p className="muted small">Quelle: {a.source}</p>
                )}
              </section>
            ))}
          </article>
        </div>
      )}
      {tab === 'landmarks' && <LandmarkCatalog />}
    </Screen>
  )
}
