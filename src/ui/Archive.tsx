import { eventArt } from './eventArt'
import { useState } from 'react'
import { Search, ExternalLink } from 'lucide-react'
import { archive, eras, events } from '../data/history'
export default function Archive({ initial }: { initial?: string }) {
  const [query, setQuery] = useState(''),
    [filter, setFilter] = useState(-1),
    [index, setIndex] = useState(
      Math.max(
        0,
        archive.findIndex((e) => e.title === initial)
      )
    )
  const entry = archive[index]
  const eventId = events.findIndex((e) => e.title === entry.title)
  const eraOf = (n: number) => {
    const year = archive[n].year
    return year < 1957
      ? 0
      : year < 1973
        ? 1
        : year < 1989
          ? 2
          : year < 2000
            ? 3
            : year < 2010
              ? 4
              : 5
  }
  const items = archive
    .map((x, i) => ({ x, i }))
    .filter(
      ({ x, i }) =>
        (filter < 0 || eraOf(i) === filter) &&
        (x.title + ' ' + x.date + ' ' + x.text)
          .toLocaleLowerCase('de')
          .includes(query.toLocaleLowerCase('de'))
    )
  return (
    <div className="archive">
      <div className="archive-controls">
        <label className="searchbox">
          <Search size={16} />
          <input
            aria-label="Archiv durchsuchen"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Archiv durchsuchen"
          />
        </label>
        <select
          aria-label="Epoche filtern"
          value={filter}
          onChange={(e) => setFilter(+e.target.value)}
        >
          <option value="-1">Alle Epochen</option>
          {eras.map((e, i) => (
            <option value={i} key={e.range}>
              {e.range}
            </option>
          ))}
        </select>
      </div>
      <div className="archive-body">
        <div className="archive-index">
          {items.map(({ x, i }) => (
            <button
              key={i}
              className={index === i ? 'selected' : ''}
              onClick={() => setIndex(i)}
            >
              <small>{x.date}</small>
              {x.title}
            </button>
          ))}
          {items.length === 0 && <p>Keine passenden Einträge.</p>}
        </div>
        <article>
          <img
            src={
              eventId >= 0
                ? eventArt(eventId)
                : '/art/era-' + eraOf(index) + '.webp'
            }
            alt={'Illustration der Epoche ' + eras[eraOf(index)].name}
          />
          <div className="eyebrow">{entry.date}</div>
          <h3>{entry.title}</h3>
          <h4>Historischer Hintergrund</h4>
          <p>{entry.text}</p>
          <h4>Auswirkung im Spiel</h4>
          <p>{entry.effect}</p>
          <a target="_blank" rel="noreferrer" href={entry.source}>
            Quelle öffnen <ExternalLink size={14} />
          </a>
        </article>
      </div>
    </div>
  )
}
