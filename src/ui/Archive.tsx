/** „Geschichte entdecken“: Epochen, Archivtexte und Sehenswürdigkeiten (nach Ländern und Hauptstädten). */
import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, ChevronDown, ExternalLink, MapPin, Search, X } from 'lucide-react'
import { epochs, isTestContent } from '../content'
import { BALANCE, RES, resName } from '../core/balance'
import { capitals } from '../core/map'
import { unlockEpoch } from '../core/rules'
import { profileOf } from '../data/cityProfiles'
import { landmarksIn, type Landmark, type LandmarkSize } from '../data/landmarks'
import { ModelPreview } from '../game/ModelPreview'
import { ResAmount, ResIcon } from './brand'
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
const ALL = GROUPS.flatMap((g) => g.items)
const COUNT: Record<LandmarkSize, number> = { klein: 0, bedeutend: 0, wahrzeichen: 0 }
for (const l of ALL) COUNT[l.size]++

function LandmarkCatalog() {
  const [query, setQuery] = useState('')
  const [size, setSize] = useState<LandmarkSize | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [current, setCurrent] = useState<string | null>(null)
  const groups = useMemo(() => {
    const q = norm(query.trim())
    return GROUPS.map((g) => {
      const hitCountry = !q || norm(g.c.country).includes(q) || norm(g.c.name).includes(q)
      return { ...g, items: g.items.filter((l) => (!size || l.size === size) && (hitCountry || norm(l.name).includes(q))) }
    }).filter((g) => g.items.length > 0)
  }, [query, size])
  const total = groups.reduce((a, g) => a + g.items.length, 0)
  // Land, das gerade oben im Bild steht, im Länderverzeichnis hervorheben
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      const els = list.current?.querySelectorAll<HTMLElement>('[data-id]')
      if (!els || els.length === 0) return setCurrent(null)
      let id = els[0].dataset.id!
      for (const el of els) {
        if (el.getBoundingClientRect().top < 220) id = el.dataset.id!
        else break
      }
      // ganz unten: letztes Land (es erreicht den oberen Rand nie)
      const sc = document.scrollingElement
      if (sc && sc.scrollTop > 0 && sc.scrollTop + window.innerHeight >= sc.scrollHeight - 4) id = els[els.length - 1].dataset.id!
      setCurrent(id)
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => {
      document.removeEventListener('scroll', onScroll, { capture: true })
      cancelAnimationFrame(raf)
    }
  }, [groups])
  // aktives Land im Verzeichnis sichtbar halten (seitlich auf dem Telefon, senkrecht am Rechner)
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    const n = nav.current
    const b = n?.querySelector<HTMLElement>('button.on')
    if (!n || !b) return
    if (n.scrollWidth > n.clientWidth) n.scrollTo({ left: b.offsetLeft - n.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' })
    else if (b.offsetTop < n.scrollTop || b.offsetTop + b.offsetHeight > n.scrollTop + n.clientHeight) n.scrollTo({ top: b.offsetTop - n.clientHeight / 2, behavior: 'smooth' })
  }, [current])
  const jump = (id: string) => {
    setCurrent(id)
    document.getElementById('land-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  return (
    <div className="lmk" data-testid="landmark-catalog">
      <div className="lmk-sizes" role="group" aria-label="Nach Größe filtern">
        {SIZES.map((x) => {
          const b = BALANCE.landmark[x.id]
          return (
            <button key={x.id} className={'lmk-size-tile ' + x.id + (size === x.id ? ' on' : '')} aria-pressed={size === x.id} onClick={() => setSize(size === x.id ? null : x.id)}>
              <span className="lmk-size-ep">
                <ResIcon r="EP" size={18} />
                {b.points}
              </span>
              <b>{x.label}</b>
              <small>
                {COUNT[x.id]} Bauwerke · {b.minLevel >= 2 ? 'in einer Stadt' : 'in einer Siedlung'}
              </small>
            </button>
          )
        })}
      </div>
      <div className="lmk-tools">
        <label className="lmk-search">
          <Search size={18} aria-hidden="true" />
          <input type="search" placeholder="Land, Stadt oder Bauwerk suchen" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Suchen" />
          {query && (
            <button className="lmk-clear" onClick={() => setQuery('')} aria-label="Suche leeren">
              <X size={16} />
            </button>
          )}
        </label>
        <span className="lmk-total" aria-live="polite">
          {size && (
            <button className="lmk-chip" onClick={() => setSize(null)}>
              {sizeLabel(size)} <X size={14} aria-hidden="true" />
            </button>
          )}
          <b>{total}</b> {total === 1 ? 'Bauwerk' : 'Bauwerke'} · <b>{groups.length}</b> {groups.length === 1 ? 'Land' : 'Länder'}
        </span>
      </div>
      <div className="lmk-layout">
        <nav className="lmk-index" aria-label="Länder" ref={nav}>
          <span className="lmk-index-title">Länder</span>
          {groups.map((g) => (
            <button key={g.c.id} className={current === g.c.id ? 'on' : ''} aria-current={current === g.c.id ? 'true' : undefined} onClick={() => jump(g.c.id)}>
              <span>{g.c.country}</span>
              <i>{g.items.length}</i>
            </button>
          ))}
        </nav>
        <div className="lmk-list" ref={list}>
          {groups.length === 0 && (
            <div className="lmk-empty">
              <Search size={28} aria-hidden="true" />
              <p>Keine Sehenswürdigkeit passt zur Suche.</p>
              <button
                className="btn"
                onClick={() => {
                  setQuery('')
                  setSize(null)
                }}
              >
                Suche zurücksetzen
              </button>
            </div>
          )}
          {groups.map((g) => {
            const prof = profileOf(g.c.id)
            return (
              <section key={g.c.id} id={'land-' + g.c.id} data-id={g.c.id} className="lmk-country" data-testid="lmk-country">
                <header>
                  <h2>{g.c.country}</h2>
                  <p>
                    <MapPin size={15} aria-hidden="true" /> Hauptstadt <b>{g.c.name}</b>
                    <span className="lmk-spec" title={`Spezialisierung im Spiel: +${prof.bonus} ${resName[prof.spec]}`}>
                      <ResIcon r={prof.spec} size={16} /> +{prof.bonus} {resName[prof.spec]}
                    </span>
                  </p>
                  <span className="lmk-count">{g.items.length === 1 ? '1 Bauwerk' : `${g.items.length} Bauwerke`}</span>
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
      </div>
    </div>
  )
}

function LandmarkCard({ l, open, onToggle }: { l: Landmark; open: boolean; onToggle: () => void }) {
  const b = BALANCE.landmark[l.size]
  const ep = unlockEpoch(l)
  return (
    <article className={'lmk-card ' + l.size + (open ? ' open' : '')}>
      <button className="lmk-head" aria-expanded={open} onClick={onToggle}>
        <span className="lmk-top">
          <span className="lmk-size">{sizeLabel(l.size)}</span>
          <span className="lmk-points" title="Europapunkte">
            <ResIcon r="EP" size={15} />
            {b.points}
          </span>
        </span>
        <h3>{l.name}</h3>
        <span className="lmk-meta">
          <CalendarDays size={14} aria-hidden="true" /> {l.yearLabel}
          <span className="lmk-ep">ab Epoche {ep}</span>
        </span>
        <ChevronDown className="lmk-chev" size={18} aria-hidden="true" />
      </button>
      {open && (
        <div className="lmk-body">
          <div className="lmk-model">
            <ModelPreview kind="landmark" id={l.id} size={200} />
          </div>
          <div className="lmk-info">
            <p>{l.text}</p>
            <dl>
              <div>
                <dt>Förderung</dt>
                <dd className="lmk-cost">
                  {RES.filter((r) => b.cost[r] > 0).map((r) => (
                    <ResAmount key={r} r={r} n={b.cost[r]} size={16} />
                  ))}
                </dd>
              </div>
              <div>
                <dt>Voraussetzung</dt>
                <dd>{b.minLevel >= 2 ? 'eigene Stadt (Stufe 2)' : 'eigene Siedlung'}</dd>
              </div>
              <div>
                <dt>Verfügbar</dt>
                <dd>
                  ab Epoche {ep} · {epochs[ep - 1]?.period.label}
                </dd>
              </div>
            </dl>
            {/^https?:\/\//.test(l.source) && (
              <a className="lmk-source" href={l.source} target="_blank" rel="noreferrer">
                Quelle öffnen <ExternalLink size={14} aria-hidden="true" />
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
