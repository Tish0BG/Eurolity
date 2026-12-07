/** Seitenfenster der Aktionsphase: Bauen (Karte), Investieren, Handeln. */
import { useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { BALANCE, RES, resName, stock, type Res, type Stock } from '../core/balance'
import { capitalById, linkById, linksOf, otherEnd } from '../core/map'
import { colorHex, type GameAction, type GameState } from '../core/model'
import {
  canPay,
  landmarkCost,
  landmarkMinLevel,
  landmarkPoints,
  landmarkUnlocked,
  marketRate,
  roadCost,
  settlementPoints,
  tradeFee,
  settlementsOf,
  unlockEpoch,
  upgradeCost,
} from '../core/rules'
import { landmarksIn, type Landmark } from '../data/landmarks'
import { profileOf } from '../data/cityProfiles'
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
          if (!err) play(action.type === 'invest' ? 'invest' : action.type === 'upgrade' ? 'city' : 'build')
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
      </p>
      <p className="spec-line">
        <ResIcon r={profileOf(c.id).spec} size={18} /> <b>{specName[profileOf(c.id).spec]}</b> · {profileOf(c.id).reason}
        <br />
        <span className="muted small">Ertrag je Zug: {incomeText(c.id, x?.level ?? 1)}</span>
      </p>
      <p>
        {owner ? (
          <>
            {mine ? 'Deine' : owner.name + 's'} {x!.level === 2 ? 'Stadt' : 'Siedlung'} · {settlementPointsText(s, c.id)}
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
        <Option g={g} action={{ type: 'settle', city: c.id }} title="Siedlung gründen" cost={BALANCE.cost.settle} gain={<span>Siedlung in {c.name}: +1 Europapunkt, jeden Zug {incomeText(c.id, 1)}</span>}>
          <ModelPreview kind="settlement" color={color} level={1} size={120} />
        </Option>
      )}
      {myTurn && mine && x!.level < 2 && (
        <Option
          g={g}
          action={{ type: 'upgrade', city: c.id }}
          title="Zur Stadt ausbauen"
          cost={upgradeCost()}
          gain={<span>+{BALANCE.settlementPoints.perLevel} Europapunkt, +{BALANCE.production.levelBonus} {resName[profileOf(c.id).spec]} je Zug, große Sehenswürdigkeiten möglich</span>}
        />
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
      <p className="muted">Sehenswürdigkeiten in deinen eigenen Hauptstädten bringen die meisten Europapunkte (2, 4 oder 6).</p>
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
  const [mGive, setMGive] = useState<Res>('D')
  const [mGet, setMGet] = useState<Res>('I')
  const myTurn = s.phase === 'actions' && s.active === me && !s.offer
  const offer: GameAction = { type: 'offer', to, give, get }
  const problem = g.check(offer)
  const market: GameAction = { type: 'market', give: mGive, get: mGet }
  const mySettlements = settlementsOf(s, me).length
  const bankOpen = marketRate(s, me, 'K') !== null
  return (
    <Panel title="Handeln" onClose={onClose} className="wide">
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'players'} className={tab === 'players' ? 'on' : ''} onClick={() => setTab('players')}>
          Mit Delegationen
        </button>
        <button role="tab" aria-selected={tab === 'market'} className={tab === 'market' ? 'on' : ''} onClick={() => setTab('market')}>
          Bank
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
            <StockEditor title="Du gibst" value={give} max={s.players[me].stock} onChange={setGive} only={GOODS} />
            <StockEditor title="Du bekommst" value={get} max={s.players[to].stock} onChange={setGet} only={GOODS} />
          </div>
          <p className={'trade-fee' + (s.players[me].stock.D < tradeFee(get) ? ' short' : '')}>
            <ResIcon r="D" size={18} /> Handelsgebühr: <b>{tradeFee(get)} Diplomatie</b> (1 je Ressource, die du bekommst) · du hast {s.players[me].stock.D}
          </p>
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
          <p className="muted small">Diplomatie selbst ist keine Handelsware. Computer-Delegationen nehmen an, lehnen ab oder machen einen einfachen Gegenvorschlag.</p>
        </>
      )}
      {tab === 'market' && (
        <div className="market">
          <p>
            Die Bank tauscht <b>{BALANCE.market.diplomacyRate} Diplomatie</b> gegen 1 Kapital, Industrie oder Wissen.{' '}
            {bankOpen ? (
              <>
                Mit deinen {mySettlements} Siedlungen tauscht sie auch <b>{BALANCE.market.rate} gleiche Ressourcen</b> gegen 1 andere.
              </>
            ) : (
              <>
                Ab {BALANCE.market.minSettlements} eigenen Siedlungen tauscht sie auch Kapital, Industrie und Wissen {BALANCE.market.rate}:1 (du hast {mySettlements}).
              </>
            )}
          </p>
          <div className="market-row">
            <div>
              <h5>Du gibst {marketRate(s, me, mGive) ?? BALANCE.market.rate}</h5>
              {RES.map((r) => (
                <button
                  key={r}
                  className={'res-pick' + (mGive === r ? ' on' : '') + (marketRate(s, me, r) === null ? ' locked' : '')}
                  onClick={() => setMGive(r)}
                  aria-label={'Gib ' + resName[r] + (marketRate(s, me, r) === null ? ` (erst ab ${BALANCE.market.minSettlements} Siedlungen)` : '')}
                >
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
        {c.country} · {terrainName[c.terrain]} · {profileOf(city).reason}
      </p>
      <div className="start-grid">
        <ModelPreview kind="settlement" color={color} level={1} size={130} />
        <dl>
          <dt>Grundertrag je Zug</dt>
          <dd>
            {(['K', 'I', 'W'] as Res[]).map((r) => (
              <ResAmount key={r} r={r} n={1 + (profileOf(city).spec === r ? profileOf(city).bonus : 0)} size={16} />
            ))}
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

const specName = { K: 'Kapital-Stadt', I: 'Industrie-Stadt', W: 'Wissens-Stadt' } as const
/** „2 Kapital, 1 Industrie, 1 Wissen“ – Ertrag einer Siedlung auf Stufe level */
export function incomeText(city: string, level: number) {
  const p = profileOf(city)
  const P = BALANCE.production
  const n = { K: P.base, I: P.base, W: P.base }
  const spec = p.bonus + (level >= 2 ? P.levelBonus : 0)
  n[p.spec] += spec
  const full = `${n.K} Kapital, ${n.I} Industrie, ${n.W} Wissen`
  return P.secondPassBase ? full : `${full} (2. Runde: ${spec} ${resName[p.spec]})`
}
function settlementPointsText(s: GameState, city: string) {
  const n = settlementPoints(s, city)
  return n === 1 ? '1 Europapunkt' : `${n} Europapunkte`
}

/** Handelsware: Diplomatie bezahlt nur die Gebühr */
const GOODS: Res[] = ['K', 'I', 'W']
