/** Seitenfenster der Aktionsphase: Bauen (Karte), Investieren, Handeln. */
import { useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { BALANCE, RES, resName, stock, type Res, type Stock } from '../core/balance'
import { capitalById, linkById, linksOf, otherEnd } from '../core/map'
import { colorHex, type GameAction } from '../core/model'
import {
  canPay,
  landmarkCost,
  landmarkMinLevel,
  landmarkPoints,
  landmarkUnlocked,
  roadCost,
  settlementsOf,
  unlockEpoch,
  upgradeCost,
} from '../core/rules'
import { landmarksIn, type Landmark } from '../data/landmarks'
import { terrainName } from '../core/map'
import { Avatar, ResAmount, ResIcon } from '../ui/brand'
import { play } from '../ui/settings'
import { ModelPreview } from './ModelPreview'
import { StockEditor } from './dialogs'
import { cityName } from './text'
import type { Game } from './useGame'

export function Panel({ title, onClose, children, className = '' }: { title: string; onClose: () => void; children: ReactNode; className?: string }) {
  return (
    <aside className={'panel ' + className} aria-label={title}>
      <header>
        <h3>{title}</h3>
        <button className="icon" aria-label="Schließen" title="Schließen" onClick={onClose}>
          <X size={18} />
        </button>
      </header>
      <div className="panel-body">{children}</div>
    </aside>
  )
}

/** „Das kostet dich / Das bekommst du“ */
export function Preview({ cost, gain, have }: { cost: Stock; gain: ReactNode; have: Stock }) {
  return (
    <div className="build-preview">
      <div>
        <h5>Das kostet dich</h5>
        <div className="cost">
          {RES.filter((r) => cost[r]).map((r) => (
            <span key={r} className={have[r] < cost[r] ? 'short' : ''}>
              <ResAmount r={r} n={cost[r]} />
            </span>
          ))}
        </div>
      </div>
      <div>
        <h5>Das bekommst du</h5>
        <div className="gain">{gain}</div>
      </div>
      {RES.some((r) => cost[r]) && (
        <div>
          <h5>Danach hast du</h5>
          <div className="after">
            {RES.map((r) => (
              <span key={r} className={have[r] < cost[r] ? 'short' : cost[r] ? 'changed' : ''}>
                <ResAmount r={r} n={Math.max(0, have[r] - cost[r])} size={15} />
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function Option({ g, action, title, cost, gain, children }: { g: Game; action: GameAction; title: string; cost: Stock; gain: ReactNode; children?: ReactNode }) {
  const problem = g.check(action)
  const me = g.s.players[g.me]
  return (
    <div className={'option' + (problem ? ' blocked' : '')}>
      <h4>{title}</h4>
      {children}
      <Preview cost={cost} gain={gain} have={me.stock} />
      {problem && <p className="reason">{problem}</p>}
      <button
        className="btn primary"
        disabled={!!problem}
        onClick={() => {
          const err = g.act(action)
          if (!err) play(action.type === 'invest' ? 'invest' : 'build')
        }}
      >
        {title}
      </button>
    </div>
  )
}

/** Karte eines gewählten Ziels: Stadt oder Verbindung. */
export function TargetCard({ g, target, onClose, onInvest }: { g: Game; target: { kind: 'city' | 'link'; id: string }; onClose: () => void; onInvest: () => void }) {
  const { s, me } = g
  const myTurn = s.phase === 'actions' && s.active === me && !s.offer
  if (target.kind === 'link') {
    const l = linkById.get(target.id)!
    const owner = s.roads[l.id]
    return (
      <Panel title={`${cityName(l.a)} – ${cityName(l.b)}`} onClose={onClose}>
        <p className="muted">
          {l.ferry ? 'Fährverbindung' : l.kind === 'hard' ? 'Aufwendige Verbindung (Gebirge oder Meer)' : 'Normale Verbindung'} · {l.path.length - 1} Felder
        </p>
        {owner !== undefined && (
          <p className="road-owner" style={{ ['--c' as string]: colorHex[s.players[owner].color] }}>
            <Avatar i={s.players[owner].avatar} color={colorHex[s.players[owner].color]} size={26} /> {owner === me ? 'Diese Straße gehört dir.' : `Diese Straße gehört ${s.players[owner].name}.`}
          </p>
        )}
        {myTurn && (
          <Option
            g={g}
            action={{ type: 'road', link: l.id }}
            title="Straße bauen"
            cost={roadCost(l)}
            gain={
              <span>
                {l.ferry ? 'Fährlinie' : 'Asphaltstraße'} {cityName(l.a)}–{cityName(l.b)}. Danach kannst du in einer freien Endstadt siedeln.
              </span>
            }
          />
        )}
        {!myTurn && <p className="muted">Bauen kannst du in deiner Aktionsphase.</p>}
      </Panel>
    )
  }
  const c = capitalById.get(target.id)!
  const x = s.settlements[c.id]
  const owner = x ? s.players[x.owner] : null
  const mine = x?.owner === me
  const color = colorHex[s.players[me].color]
  return (
    <Panel title={c.name} onClose={onClose}>
      <p className="muted">
        {c.country} · {terrainName[c.terrain]}
        {c.mountainBonus && ' · Gebirgsbonus: +1 Industrie'}
      </p>
      <p>
        {owner ? (
          <>
            {mine ? 'Deine' : owner.name + 's'} {x!.level === 3 ? 'Metropole' : x!.level === 2 ? 'Stadt' : 'Siedlung'}
            {x!.factory && ' · Industrieanlage'}
            {x!.institute && ' · Institut'}
          </>
        ) : (
          'Freie Hauptstadt'
        )}
      </p>
      <p className="muted small">Verbunden mit: {linksOf(c.id).map((l) => cityName(otherEnd(l, c.id))).join(', ')}</p>
      {myTurn &&
        !(s.roads && linksOf(c.id).some((l) => s.roads[l.id] === me)) &&
        linksOf(c.id)
          .filter((l) => !g.check({ type: 'road', link: l.id }))
          .map((l) => (
            <Option
              key={l.id}
              g={g}
              action={{ type: 'road', link: l.id }}
              title={mine ? `Straße ${c.name}–${cityName(otherEnd(l, c.id))} bauen` : `Straße ${cityName(otherEnd(l, c.id))}–${c.name} bauen`}
              cost={roadCost(l)}
              gain={
                <span>
                  {l.ferry ? 'Fährlinie' : l.kind === 'hard' ? 'Aufwendige Straße' : 'Asphaltstraße'} nach {mine ? cityName(otherEnd(l, c.id)) : c.name}
                </span>
              }
            />
          ))}
      {myTurn && !x && (
        <Option g={g} action={{ type: 'settle', city: c.id }} title="Siedlung gründen" cost={BALANCE.cost.settle} gain={<span>Siedlung in {c.name}: jede Runde +1 Kapital, +{1 + (c.mountainBonus ? 1 : 0)} Industrie</span>}>
          <ModelPreview kind="settlement" color={color} level={1} size={120} />
        </Option>
      )}
      {myTurn && mine && x!.level < 3 && (
        <Option
          g={g}
          action={{ type: 'upgrade', city: c.id }}
          title={x!.level === 1 ? 'Zur Stadt ausbauen' : 'Zur Metropole ausbauen'}
          cost={upgradeCost(x!.level)}
          gain={<span>{x!.level === 1 ? 'Stufe 2: +1 Kapital und ab jetzt +1 Wissen je Runde' : 'Stufe 3: +1 Kapital je Runde, große Wahrzeichen möglich'}</span>}
        />
      )}
      {myTurn && mine && !x!.factory && <Option g={g} action={{ type: 'factory', city: c.id }} title="Industrieanlage bauen" cost={BALANCE.cost.factory} gain={<span>+1 Industrie je Runde</span>} />}
      {myTurn && mine && !x!.institute && (
        <Option g={g} action={{ type: 'institute', city: c.id }} title="Institut gründen" cost={BALANCE.cost.institute} gain={<span>+1 Wissen je Runde (braucht Stufe 2)</span>} />
      )}
      {mine && landmarksIn(c.id).length > 0 && (
        <button className="btn" onClick={onInvest}>
          Sehenswürdigkeiten ansehen
        </button>
      )}
    </Panel>
  )
}

// ------------------------------------------------------------------ Investieren
export function InvestPanel({ g, onClose, onFocus }: { g: Game; onClose: () => void; onFocus: (city: string) => void }) {
  const { s, me } = g
  const cities = settlementsOf(s, me)
  const list = cities.flatMap((c) => landmarksIn(c))
  const [sel, setSel] = useState<Landmark | null>(list.find((l) => s.landmarks[l.id] === undefined) ?? null)
  const myTurn = s.phase === 'actions' && s.active === me && !s.offer
  return (
    <Panel title="Investieren" onClose={onClose} className="wide">
      <p className="muted">Sehenswürdigkeiten in deinen eigenen Hauptstädten sind die einzige Quelle für Europapunkte.</p>
      {list.length === 0 && <p>Du besitzt noch keine Hauptstadt mit Sehenswürdigkeiten.</p>}
      <div className="invest">
        <ul className="landmark-list">
          {list.map((l) => {
            const built = s.landmarks[l.id]
            const state = built !== undefined ? 'gebaut' : !landmarkUnlocked(s, l) ? `ab Epoche ${unlockEpoch(l)}` : s.settlements[l.city].level < landmarkMinLevel(l) ? `Stufe ${landmarkMinLevel(l)} nötig` : canPay(s.players[me].stock, landmarkCost(l)) ? 'bezahlbar' : 'zu teuer'
            return (
              <li key={l.id}>
                <button
                  className={'lm' + (sel?.id === l.id ? ' on' : '') + (built !== undefined ? ' built' : '')}
                  onClick={() => {
                    setSel(l)
                    onFocus(l.city)
                  }}
                >
                  <b>{l.name}</b>
                  <small>
                    {cityName(l.city)} · {sizeName(l)} · {landmarkPoints(l)} EP
                  </small>
                  <span className={'state ' + state.replace(/\s.*/, '')}>{state}</span>
                </button>
              </li>
            )
          })}
        </ul>
        {sel && (
          <div className="lm-detail">
            <ModelPreview kind="landmark" id={sel.id} size={190} />
            <h4>{sel.name}</h4>
            <p className="muted small">
              {cityName(sel.city)} · {sel.yearLabel} · {sizeName(sel)}
            </p>
            <p>{sel.text}</p>
            <p className="muted small">
              Investieren ist eine symbolische Förderung des Bauwerks. <a href={sel.source} target="_blank" rel="noreferrer">Quelle</a>
            </p>
            {s.landmarks[sel.id] === undefined ? (
              myTurn ? (
                <Option g={g} action={{ type: 'invest', landmark: sel.id }} title="Investieren" cost={landmarkCost(sel)} gain={<ResAmount r="EP" n={landmarkPoints(sel)} size={20} />} />
              ) : (
                <p className="muted">Investieren kannst du in deiner Aktionsphase.</p>
              )
            ) : (
              <p className="good">Bereits gefördert{s.landmarks[sel.id] === me ? ' – von dir' : ''}.</p>
            )}
          </div>
        )}
      </div>
    </Panel>
  )
}
const sizeName = (l: Landmark) => (l.size === 'wahrzeichen' ? 'Europäisches Wahrzeichen' : l.size === 'bedeutend' ? 'Bedeutende Sehenswürdigkeit' : 'Kleine Sehenswürdigkeit')

// ------------------------------------------------------------------ Handeln
export function TradePanel({ g, onClose }: { g: Game; onClose: () => void }) {
  const { s, me } = g
  const [tab, setTab] = useState<'players' | 'market'>('players')
  const [to, setTo] = useState<number>(s.players.find((p) => p.id !== me)!.id)
  const [give, setGive] = useState<Stock>(stock())
  const [get, setGet] = useState<Stock>(stock())
  const [mGive, setMGive] = useState<Res>('K')
  const [mGet, setMGet] = useState<Res>('I')
  const myTurn = s.phase === 'actions' && s.active === me && !s.offer
  const offer: GameAction = { type: 'offer', to, give, get }
  const problem = g.check(offer)
  const market: GameAction = { type: 'market', give: mGive, get: mGet }
  return (
    <Panel title="Handeln" onClose={onClose} className="wide">
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'players'} className={tab === 'players' ? 'on' : ''} onClick={() => setTab('players')}>
          Mit Delegationen
        </button>
        <button role="tab" aria-selected={tab === 'market'} className={tab === 'market' ? 'on' : ''} onClick={() => setTab('market')}>
          Markt {BALANCE.market.rate}:1
        </button>
      </div>
      {!myTurn && <p className="muted">Handeln kannst du in deiner Aktionsphase.</p>}
      {tab === 'players' && (
        <>
          <div className="target-row">
            {s.players
              .filter((p) => p.id !== me)
              .map((p) => (
                <button key={p.id} className={'target-card' + (to === p.id ? ' on' : '')} onClick={() => setTo(p.id)}>
                  <Avatar i={p.avatar} color={colorHex[p.color]} size={30} />
                  <b>{p.name}</b>
                  <span className="stock-mini">
                    {RES.map((r) => (
                      <ResAmount key={r} r={r} n={p.stock[r]} size={13} />
                    ))}
                  </span>
                </button>
              ))}
          </div>
          <div className="trade-grid">
            <StockEditor title="Du gibst" value={give} max={s.players[me].stock} onChange={setGive} />
            <StockEditor title="Du bekommst" value={get} max={s.players[to].stock} onChange={setGet} />
          </div>
          {problem && myTurn && <p className="reason">{problem}</p>}
          <button
            className="btn primary"
            disabled={!myTurn || !!problem}
            onClick={() => {
              if (!g.act(offer)) {
                setGive(stock())
                setGet(stock())
              }
            }}
          >
            Angebot senden
          </button>
          <p className="muted small">Computer-Delegationen nehmen an, lehnen ab oder machen einen einfachen Gegenvorschlag.</p>
        </>
      )}
      {tab === 'market' && (
        <div className="market">
          <p>
            Tausche {BALANCE.market.rate} gleiche Ressourcen gegen 1 andere. Diplomatie gibt es nicht auf dem Markt.
          </p>
          <div className="market-row">
            <div>
              <h5>Du gibst {BALANCE.market.rate}</h5>
              {RES.map((r) => (
                <button key={r} className={'res-pick' + (mGive === r ? ' on' : '')} onClick={() => setMGive(r)} aria-label={'Gib ' + resName[r]}>
                  <ResIcon r={r} size={26} />
                  <small>{s.players[me].stock[r]}</small>
                </button>
              ))}
            </div>
            <div>
              <h5>Du bekommst 1</h5>
              {(['K', 'I', 'W'] as Res[]).map((r) => (
                <button key={r} className={'res-pick' + (mGet === r ? ' on' : '')} onClick={() => setMGet(r)} aria-label={'Erhalte ' + resName[r]}>
                  <ResIcon r={r} size={26} />
                </button>
              ))}
            </div>
          </div>
          {myTurn && g.check(market) && <p className="reason">{g.check(market)}</p>}
          <button className="btn primary" disabled={!myTurn || !!g.check(market)} onClick={() => !g.act(market) && play('trade')}>
            Tauschen
          </button>
        </div>
      )}
    </Panel>
  )
}

/** Infokarte bei der Wahl der Starthauptstadt: Land, Gelände, Grundertrag, freie Straßen, Sehenswürdigkeiten. */
export function StartCard({ g, city, onClose }: { g: Game; city: string; onClose: () => void }) {
  const { s, me } = g
  const c = capitalById.get(city)!
  const problem = g.check({ type: 'pick', city })
  const ls = linksOf(city)
  const free = ls.filter((l) => s.roads[l.id] === undefined && !s.settlements[otherEnd(l, city)])
  const sights = landmarksIn(city)
  const color = colorHex[s.players[me].color]
  return (
    <Panel title={c.name} onClose={onClose} className="start-card">
      <p className="muted">
        {c.country} · {terrainName[c.terrain]}
        {c.mountainBonus && ' · Gebirgsbonus'}
      </p>
      <div className="start-grid">
        <ModelPreview kind="settlement" color={color} level={1} size={130} />
        <dl>
          <dt>Grundertrag je Runde</dt>
          <dd>
            <ResAmount r="K" n={1} size={16} /> <ResAmount r="I" n={1 + (c.mountainBonus ? 1 : 0)} size={16} />
          </dd>
          <dt>Freie Ausbauwege</dt>
          <dd>
            {free.length} von {ls.length}: {free.map((l) => cityName(otherEnd(l, city))).join(', ') || 'keine'}
          </dd>
          <dt>Sehenswürdigkeiten</dt>
          <dd>{sights.map((l) => l.name).join(', ') || 'keine'}</dd>
        </dl>
      </div>
      {problem && <p className="reason">{problem}</p>}
      <button
        className="btn primary"
        disabled={!!problem}
        onClick={() => {
          const err = g.act({ type: 'pick', city })
          if (!err) play('build')
          onClose()
        }}
      >
        Hier starten
      </button>
    </Panel>
  )
}
