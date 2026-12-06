/** „Geschichte entdecken“: Epochen, Archivtexte und Sehenswürdigkeiten. */
import { useState } from 'react'
import { epochs, isTestContent } from '../content'
import { capitals } from '../core/map'
import { landmarksIn } from '../data/landmarks'
import { ModelPreview } from '../game/ModelPreview'
import { Screen } from './screens'
import { EpochArt, artIndex } from './epochArt'

export function Archive({ onBack }: { onBack: () => void }) {
  const [tab, setTab] = useState<'epochs' | 'landmarks'>('epochs')
  const [e, setE] = useState(0)
  const [lm, setLm] = useState<string | null>(null)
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
      {tab === 'landmarks' && (
        <div className="landmark-catalog">
          {capitals.map((c) => (
            <section key={c.id}>
              <h4>{c.name}</h4>
              {landmarksIn(c.id).map((l) => (
                <button key={l.id} className={'lm' + (lm === l.id ? ' on' : '')} onClick={() => setLm(lm === l.id ? null : l.id)}>
                  <b>{l.name}</b>
                  <small>{l.yearLabel}</small>
                  {lm === l.id && (
                    <span className="lm-open">
                      <ModelPreview kind="landmark" id={l.id} size={150} />
                      <span>{l.text}</span>
                    </span>
                  )}
                </button>
              ))}
            </section>
          ))}
        </div>
      )}
    </Screen>
  )
}
