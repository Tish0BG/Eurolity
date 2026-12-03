import { useState } from 'react'
import { ChevronRight, Check, Flag, Lightbulb, LockKeyhole } from 'lucide-react'
import { actionTitle, previewAction } from '../engine/preview'
import {
  cityById,
  routeById,
  missions,
  missionProgress,
} from '../engine/missions'
import { validateAction } from '../engine/rules'
import { wants, specialsOffered, specialError, roleOf } from '../engine/v4'
import { balanceFor } from '../engine/balance'
import { specials } from '../data/specials'
import { projectCities, projectModels } from '../engine/tableRules'
import { cityPowers } from '../engine/economy'
import {
  projects,
  buildingNames,
  capacity,
  labels,
  resources,
  symbols,
  rate,
  eventIndex,
  costText,
  epoch,
  classic,
  type GameState,
  type GameAction,
  type Resource,
} from '../engine/model'
import { technologiesFor } from '../data/strategy'
import { ResourceToken, ActionToken, Portrait } from '../ui/Tokens'
import { CityArt, landmarkName } from '../ui/Landmarks'
import type { Target } from './Board'
export type Execute = (a: GameAction) => void
export function Act({
  s,
  a,
  doIt,
  label,
}: {
  s: GameState
  a: GameAction
  doIt: Execute
  label?: string
}) {
  const x = previewAction(s, a),
    p = s.players[s.active],
    reason = s.active !== 0 ? 'Warte auf deinen nächsten Zug.' : x.reason,
    art =
      a.type === 'build'
        ? 'build'
        : a.type === 'route'
          ? 'route'
          : a.type === 'market' || a.type === 'offer'
            ? 'trade'
            : 'invest'
  return (
    <article className="plan-card">
      <div className="plan-title">
        <ActionToken action={art} size={38} />
        <div>
          <small>Aktionsvorschau</small>
          <h3>{label ?? actionTitle(a, s)}</h3>
        </div>
      </div>
      <p>{x.benefit}</p>
      <div className="plan-line">
        <b>Das kostet dich</b>
        <span>
          {costText(x.cost) || 'Keine Ressourcen'} · {x.ap}{' '}
          {x.ap === 1 ? 'Aktion' : 'Aktionen'}
        </span>
      </div>
      {x.modifiers.map((m, i) => (
        <small key={i} className="modifier">
          {m.name} · {m.n > 0 ? '+' : ''}
          {m.n} {labels[m.r]} auf den Grundpreis
        </small>
      ))}
      {!reason && (
        <>
          <div className="plan-line">
            <b>{a.type === 'offer' ? 'Bei Annahme' : 'Das bekommst du'}</b>
            <span>
              {a.type === 'offer'
                ? a.takeN + ' ' + labels[a.take]
                : a.type === 'market'
                  ? '1 ' + labels[a.take]
                  : x.earned
                    ? '+' +
                      x.earned +
                      ' Europapunkt' +
                      (x.earned === 1 ? '' : 'e')
                    : a.type === 'project'
                      ? '1 Beitragsmarker'
                      : 'Dein Vorhaben wird umgesetzt'}
            </span>
            {resources
              .filter((r) => x.income[r] !== 0)
              .map((r) => (
                <span key={r}>
                  Ab nächster Runde {x.income[r] > 0 ? '+' : ''}
                  {x.income[r]} {labels[r]}
                </span>
              ))}
          </div>
          <div className="inventory-result">
            <small>
              {a.type === 'offer'
                ? 'Dein Lager bei Annahme'
                : 'Dein Lager danach'}
            </small>
            {resources
              .filter((r) => x.after[r] !== p.stock[r])
              .map((r) => (
                <span key={r}>
                  <ResourceToken resource={r} size={22} />
                  {labels[r]}{' '}
                  <b>
                    {p.stock[r]} → {x.after[r]}
                  </b>
                </span>
              ))}
          </div>
        </>
      )}
      {reason && (
        <div className="why">
          <LockKeyhole size={15} />
          <div>
            {reason}
            {x.missing.length > 0 && (
              <small>
                Ein Tausch oder die nächste Einnahmenphase kann helfen.
              </small>
            )}
          </div>
        </div>
      )}
      <button
        className="gold commit"
        disabled={!!reason}
        onClick={() => doIt(a)}
      >
        {a.type === 'build'
          ? 'Gebäude bauen'
          : a.type === 'route'
            ? 'Verbindung bauen'
            : a.type === 'tech'
              ? 'Technologie erforschen'
              : a.type === 'project'
                ? 'Beitrag leisten'
                : a.type === 'special'
                  ? 'Bauwerk errichten'
                : a.type === 'offer'
                  ? 'Angebot senden'
                  : a.type === 'market'
                    ? 'Jetzt tauschen'
                    : 'Ziel einlösen'}{' '}
        <Check size={15} />
      </button>
    </article>
  )
}
export function Location({
  s,
  target,
  doIt,
  initial,
  figureChanged,
}: {
  s: GameState
  target: Target
  doIt: Execute
  figureChanged?: (kind: Extract<GameAction, { type: 'build' }>['kind']) => void
  initial?: GameAction | null
}) {
  const [chosen, setChosen] = useState<string | null>(
    initial?.type === 'build' ? initial.kind : null
  )
  if (target.kind === 'route') {
    const r = routeById.get(target.id)!
    return (
      <>
        <div className="location-slab">
          <ActionToken action="route" size={58} />
          <div>
            <strong>{r.sea ? 'Seeweg' : 'Landverbindung'}</strong>
            <small>
              {2 - s.players.filter((p) => p.routes.includes(r.id)).length}{' '}
              freie Streckenplätze
            </small>
          </div>
        </div>
        <Act s={s} a={{ type: 'route', route: r.id }} doIt={doIt} />
      </>
    )
  }
  const c = cityById.get(target.id)!,
    own = s.players[0].buildings.find((b) => b.city === c.id),
    owners = s.players.filter((p) => p.buildings.some((b) => b.city === c.id))
  const kinds = own
    ? [
        ...(!own.extension ? (['research', 'culture'] as const) : []),
        ...(own.level === 1 && eventIndex(s) >= 2 ? (['center'] as const) : []),
      ]
    : (['office'] as const)
  const actions = kinds.map(
    (kind) => ({ type: 'build', city: c.id, kind }) as const
  )
  const selected =
    actions.find((a) => a.kind === chosen) ??
    actions.find((a) => !validateAction(s, a)) ??
    actions[0]
  return (
    <>
      <div className="location-slab">
        <CityArt city={c.id} />
        <div>
          <small>
            {c.country} · {c.region}
          </small>
          <strong>{landmarkName(c.id)}</strong>
          <span>
            <ResourceToken resource={c.resource} size={22} />
            {labels[c.resource]}
          </span>
        </div>
      </div>
      <p className="ownership">
        {owners.length
          ? owners.map((p) => p.name).join(' und ') + ' vor Ort'
          : 'Freier Standort'}{' '}
        · {2 - owners.length} freie Plätze
      </p>
      <details className="fold">
        <summary>Stadtgeschichte</summary>
        <p>{c.info}</p>
      </details>
      {s.config.mode === 'strategy' && cityPowers[c.id] && (
        <p className="notice">Stadtfähigkeit im Spiel · {cityPowers[c.id]}</p>
      )}
      {s.phase === 'draft' ? (
        <button
          className="gold"
          disabled={
            !!validateAction(s, { type: 'draft', city: c.id }) || s.active !== 0
          }
          onClick={() => doIt({ type: 'draft', city: c.id })}
        >
          Startstadt wählen
        </button>
      ) : (
        <>
          {actions.length > 1 && (
            <label>
              Was möchtest du bauen?
              <select
                value={selected.kind}
                onChange={(e) => {
                  const kind = actions.find(
                    (a) => a.kind === e.target.value
                  )?.kind
                  if (kind) {
                    setChosen(kind)
                    figureChanged?.(kind)
                  }
                }}
              >
                {actions.map((a) => (
                  <option key={a.kind} value={a.kind}>
                    {buildingNames[a.kind]}
                  </option>
                ))}
              </select>
            </label>
          )}
          {selected ? (
            <Act s={s} a={selected} doIt={doIt} />
          ) : (
            <p>Dieser Standort ist vollständig ausgebaut.</p>
          )}
          {own && own.level === 1 && eventIndex(s) < 2 && (
            <small>Handelszentren werden 1957 freigeschaltet.</small>
          )}
        </>
      )}
    </>
  )
}
type InvestTab = 'projects' | 'tech' | 'specials'
export function Investments({
  s,
  doIt,
  initial,
}: {
  s: GameState
  doIt: Execute
  initial?: GameAction | null
}) {
  const [tab, setTab] = useState<InvestTab>(
      initial?.type === 'tech'
        ? 'tech'
        : initial?.type === 'special'
          ? 'specials'
          : 'projects'
    ),
    [pick, setPick] = useState<number | null>(
      initial?.type === 'project' ||
        initial?.type === 'tech' ||
        initial?.type === 'special'
        ? initial.index
        : null
    )
  const tabs: [InvestTab, string][] = [
    ['projects', 'Projekte'],
    ...(s.config.mode === 'strategy'
      ? ([['tech', 'Technologien']] as [InvestTab, string][])
      : []),
    ...(s.v4?.modules.specials
      ? ([['specials', 'Bauwerke']] as [InvestTab, string][])
      : []),
  ]
  const offered = specialsOffered(s)
  const cards =
    tab === 'tech'
      ? technologiesFor(s).map((t, i) => ({
          i,
          title: t.name,
          text: t.group,
          open: t.epoch <= epoch(s),
          done: s.edition!.tech[0].includes(i),
        }))
      : tab === 'specials'
        ? specials.map((x, i) => {
            const owner = s.v4!.specials[i]
            return {
              i,
              title: x.name,
              text:
                owner !== null
                  ? 'Errichtet von ' + s.players[owner].name
                  : x.cities.join(' oder ') +
                    ' · ' +
                    costText(x.cost) +
                    ' · ' +
                    x.points +
                    ' Europapunkte',
              open: owner !== null || offered.includes(i),
              done: owner !== null,
            }
          })
        : projects.map((p, i) => ({
            i,
            title: p.name,
            text:
              s.contributions[i].length +
              ' von ' +
              s.players.length +
              ' Beiträgen',
            open: p.unlock <= eventIndex(s),
            done: s.contributions[i].length === s.players.length,
          }))
  const role = roleOf(s, 0)
  return (
    <>
      {tabs.length > 1 && (
        <div className="seg">
          {tabs.map(([k, name]) => (
            <button
              key={k}
              aria-pressed={tab === k}
              onClick={() => {
                setTab(k)
                setPick(null)
              }}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      <p>
        {tab === 'tech'
          ? 'Forschung gibt dir einen dauerhaften Vorteil.'
          : tab === 'specials'
            ? 'Besondere Bauwerke stehen in realen Städten. Du brauchst dort einen eigenen Standort. Jedes Bauwerk kann nur einmal errichtet werden.' +
              (role?.discount?.action === 'special'
                ? ' Als ' + role.short + ' zahlst du 2 Kapital weniger.'
                : '')
            : 'Finanziert gemeinsam Projekte. Jeder Marker zählt bei Abschluss 2 Europapunkte.'}
      </p>
      {cards
        .filter((c) => c.open)
        .map((c) => (
          <div key={c.i}>
            <button
              className={'list-choice ' + (pick === c.i ? 'picked' : '')}
              onClick={() => setPick(pick === c.i ? null : c.i)}
            >
              {tab === 'tech' ? <Lightbulb /> : <Flag />}
              <span>
                <b>{c.title}</b>
                <small>{c.done && tab !== 'specials' ? 'Abgeschlossen' : c.text}</small>
              </span>
              <ChevronRight />
            </button>
            {pick === c.i && tab === 'projects' && s.table && (
              <p className="notice">
                Fiktives Spielprojekt · {projectModels[c.i]} in{' '}
                {projectCities[c.i]}. Beiträge{' '}
                {s.contributions[c.i]
                  .map((id) => s.players[id].name)
                  .join(', ') || 'noch keine'}
                . Für den Abschluss braucht ihr {s.players.length} Marker von
                mindestens {s.players.length === 4 ? 2 : 3} Delegationen.
              </p>
            )}
            {pick === c.i && tab === 'specials' && (
              <div className="notice special-note">
                <b>
                  Eröffnet {specials[c.i].opened} · {specials[c.i].site}
                </b>
                <p>{specials[c.i].history}</p>
                <p>
                  <b>Im Spiel:</b> {specials[c.i].effect}
                </p>
                {!c.done && specialError(s, s.players[0], c.i) && (
                  <small>{specialError(s, s.players[0], c.i)}</small>
                )}
              </div>
            )}
            {pick === c.i && !(tab === 'specials' && c.done) && (
              <Act
                s={s}
                a={
                  tab === 'specials'
                    ? { type: 'special', index: c.i }
                    : { type: tab === 'tech' ? 'tech' : 'project', index: c.i }
                }
                doIt={doIt}
              />
            )}
          </div>
        ))}
      {!cards.some((c) => c.open) && (
        <p>
          {tab === 'specials'
            ? 'Das erste Bauwerk wird mit den Römischen Verträgen freigeschaltet.'
            : 'Das erste Projekt öffnet mit dem Schuman-Plan.'}
        </p>
      )}
    </>
  )
}
export function MissionCards({
  s,
  doIt,
  select = false,
}: {
  s: GameState
  doIt: Execute
  select?: boolean
}) {
  const p = s.players[0]
  return (
    <div className="goal-stack">
      {p.missions.map((i) => {
        const m = missions[i],
          [n, max] = missionProgress(s, p, i)
        return (
          <article className="goal-card" key={i}>
            <span className="goal-reward">
              <Flag size={14} /> {m.points} Europapunkte
            </span>
            <h3>{m.title}</h3>
            <p>{m.text}</p>
            <progress value={n} max={max} />
            <small>
              {p.done.includes(i)
                ? 'Erfüllt und gutgeschrieben'
                : n +
                  ' von ' +
                  max +
                  (classic(s) ? ' · Automatische Belohnung' : '')}
            </small>
            {select ? (
              <button onClick={() => doIt({ type: 'keep', discard: i })}>
                Diese zurücklegen
              </button>
            ) : (
              !classic(s) &&
              !p.done.includes(i) && (
                <Act s={s} a={{ type: 'mission', index: i }} doIt={doIt} />
              )
            )}
          </article>
        )
      })}
    </div>
  )
}
export function Trading({
  s,
  doIt,
  initial,
  partnerId,
}: {
  s: GameState
  doIt: Execute
  partnerId?: number
  initial?: GameAction | null
}) {
  const learner = s.config.mode === 'learn',
    suggest =
      initial?.type === 'market' || initial?.type === 'offer' ? initial : null
  const [partner, setPartner] = useState(
      partnerId ??
        (suggest?.type === 'offer'
          ? suggest.to
          : learner || s.retry || s.table
            ? 1
            : -1)
    ),
    [give, setGive] = useState<Resource>(suggest?.give ?? 'kapital'),
    [take, setTake] = useState<Resource>(suggest?.take ?? 'wissen'),
    [gn, setGn] = useState(suggest?.type === 'offer' ? suggest.giveN : 1),
    [tn, setTn] = useState(suggest?.type === 'offer' ? suggest.takeN : 1)
  const me = s.players[0],
    p = s.players[partner],
    a: GameAction =
      partner < 0
        ? { type: 'market', give, take }
        : { type: 'offer', to: partner, give, take, giveN: gn, takeN: tn }
  const marketRate = rate(s, take)
  const interest = p && s.v4 ? wants(s, p) : null
  const limit = s.version >= 3 ? balanceFor(s).trade.incomingPerRound : 2
  const step = (out: boolean, d: number) =>
    (out ? setGn : setTn)((n) => Math.max(1, Math.min(capacity(s), n + d)))
  return (
    <div className="trade-v2 trade-v4">
      <div className="trade-partners" role="radiogroup" aria-label="Handelspartner">
        {s.players.slice(1).map((pl) => (
          <button
            key={pl.id}
            role="radio"
            aria-checked={partner === pl.id}
            className={partner === pl.id ? 'selected' : ''}
            onClick={() => setPartner(pl.id)}
          >
            <Portrait {...pl} size={32} isBot />
            <span>
              {symbols[pl.color]} {pl.name}
            </span>
          </button>
        ))}
        <button
          role="radio"
          aria-checked={partner < 0}
          className={partner < 0 ? 'selected' : ''}
          onClick={() => setPartner(-1)}
        >
          <ResourceToken resource="kapital" size={26} />
          <span>Markt · {marketRate} zu 1</span>
        </button>
      </div>
      {p && s.table && (
        <p className="notice">
          {p.name} hat am meisten{' '}
          {labels[[...resources].sort((a, b) => p.stock[b] - p.stock[a])[0]]}
          {interest &&
            resources.some((r) => interest[r] > p.stock[r]) &&
            ' und braucht vermutlich ' +
              resources
                .filter((r) => interest[r] > p.stock[r])
                .map((r) => labels[r])
                .join(' und ')}
          . Eingehende Geschäfte in dieser Runde · {s.table.incoming[p.id]} von{' '}
          {limit}.
        </p>
      )}
      <div className="trade-sides">
        {[true, false].map((out) => (
          <fieldset key={String(out)} className={out ? 'give' : 'get'}>
            <legend>{out ? 'Du gibst' : 'Du bekommst'}</legend>
            <div className="resource-options">
              {resources.map((r) => (
                <button
                  key={r}
                  aria-label={(out ? 'Geben: ' : 'Erhalten: ') + labels[r]}
                  aria-pressed={(out ? give : take) === r}
                  onClick={() => {
                    if (out) {
                      if (r === take) setTake(give)
                      setGive(r)
                    } else {
                      if (r === give) setGive(take)
                      setTake(r)
                    }
                  }}
                >
                  <ResourceToken resource={r} size={28} />
                  <small>
                    {labels[r]} · {(out ? me : (p ?? me)).stock[r]}
                  </small>
                </button>
              ))}
            </div>
            {partner >= 0 ? (
              <div className="stepper" aria-label={out ? 'Menge, die du gibst' : 'Menge, die du bekommst'}>
                <button
                  type="button"
                  aria-label="Weniger"
                  disabled={(out ? gn : tn) <= 1}
                  onClick={() => step(out, -1)}
                >
                  −
                </button>
                <b>
                  {out ? gn : tn} {labels[out ? give : take]}
                </b>
                <button
                  type="button"
                  aria-label="Mehr"
                  disabled={(out ? gn : tn) >= capacity(s)}
                  onClick={() => step(out, 1)}
                >
                  +
                </button>
              </div>
            ) : (
              <b className="stepper-fixed">
                {out ? marketRate : 1} {labels[out ? give : take]}
              </b>
            )}
          </fieldset>
        ))}
      </div>
      <Act s={s} a={a} doIt={doIt} />
    </div>
  )
}
