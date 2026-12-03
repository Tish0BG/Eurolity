import {
  applyAction,
  actionPrice,
  getLegalActions,
  validateAction,
} from './rules'
import { incomeRows, sumIncome } from './economy'
import { score, missions, cityById } from './missions'
import {
  resources,
  buildingNames,
  labels,
  projects,
  rate,
  totalRounds,
  type GameAction,
  type GameState,
  type ResourceInventory,
  type Cost,
} from './model'
import { technologies, technologiesFor } from '../data/strategy'
import { specials } from '../data/specials'
export const inventoryDelta = (a: ResourceInventory, b: ResourceInventory) =>
  Object.fromEntries(
    resources.map((r) => [r, b[r] - a[r]])
  ) as ResourceInventory
export const regularIncome = (s: GameState, id: number) =>
  sumIncome(incomeRows(s, s.players[id], true))
export function actionTitle(a: GameAction, s?: { version: number }) {
  switch (a.type) {
    case 'build':
      return buildingNames[a.kind] + ' in ' + a.city
    case 'route':
      return 'Verbindung ' + a.route
    case 'project':
      return projects[a.index].name
    case 'tech':
      return (s ? technologiesFor(s) : technologies)[a.index].name
    case 'mission':
      return missions[a.index].title
    case 'procure':
      return '1 ' + labels[a.resource] + ' beschaffen'
    case 'spin':
      return 'Europakompass drehen'
    case 'market':
      return 'Markttausch'
    case 'offer':
      return 'Handelsangebot'
    case 'special':
      return specials[a.index].name + ' errichten'
    case 'decide':
      return 'Historische Entscheidung'
    default:
      return 'Aktion'
  }
}
export function benefit(_s: GameState, a: GameAction) {
  switch (a.type) {
    case 'build':
      return a.kind === 'office'
        ? 'Du gründest einen Standort. Er liefert dir jede Runde ' +
            labels[cityById.get(a.city)!.resource] +
            '.'
        : a.kind === 'center'
          ? 'Dein Standort produziert dauerhaft mehr ' +
            labels[cityById.get(a.city)!.resource] +
            '.'
          : a.kind === 'research'
            ? 'Bildung bringt zusätzliches Wissen in dein Lager.'
            : 'Kultur stärkt deine diplomatischen Einnahmen.'
    case 'route':
      return 'Die beiden Städte werden Teil deines Netzes. An einem freien Standort kannst du anschließend bauen.'
    case 'procure':
      return 'Du erhältst sofort eine Einheit für einen Aktionsmarker.'
    case 'project':
      return 'Bei Vollendung bringt jeder deiner Marker 2 Europapunkte. Europa gewinnt 1 Stabilität.'
    case 'tech':
      return technologiesFor(_s)[a.index].description
    case 'market':
      return 'Der Markt tauscht die gewählten Ressourcen sofort.'
    case 'offer':
      return 'Die andere Delegation kann annehmen, ablehnen oder ein Gegenangebot machen.'
    case 'mission':
      return 'Du sicherst dir die Punkte dieser Zielkarte.'
    case 'special':
      return (
        specials[a.index].effect +
        ' Nur eine Delegation kann dieses Bauwerk errichten.'
      )
    default:
      return 'Deine Delegation entwickelt ihr Netz.'
  }
}
export function previewAction(s: GameState, a: GameAction) {
  const p = s.players[s.active],
    price = actionPrice(s, a),
    cost: Cost = { ...price.cost }
  if (a.type === 'market') cost[a.give] = rate(s, a.take)
  if (a.type === 'offer') cost[a.give] = a.giveN
  const missing = resources
    .filter((r) => (cost[r] ?? 0) > p.stock[r])
    .map((r) => (cost[r] ?? 0) - p.stock[r] + ' ' + labels[r])
  const validation = validateAction(s, a)
  const reason =
    validation &&
    missing.length &&
    /Ressourcen fehlen|Tauschmittel/.test(validation)
      ? 'Dir fehlt ' + missing.join(' und ') + '.'
      : validation
  const next = !reason && a.type !== 'offer' ? applyAction(s, a) : null
  const after = next ? { ...next.players[p.id].stock } : { ...p.stock }
  if (a.type === 'offer' && !reason) {
    after[a.give] -= a.giveN
    after[a.take] += a.takeN
  }
  const earned = next ? score(next, next.players[p.id]) - score(s, p) : 0
  const income = inventoryDelta(
    regularIncome(s, p.id),
    next ? regularIncome(next, p.id) : regularIncome(s, p.id)
  )
  return {
    reason,
    cost,
    after,
    earned,
    income,
    ap:
      (s.table &&
        (a.type === 'market' || a.type === 'offer' || a.type === 'spin')) ||
      (a.type === 'offer' && s.retry)
        ? 0
        : 1,
    modifiers: price.modifiers,
    benefit: benefit(s, a),
    missing,
  }
}
export function suggestions(s: GameState) {
  if (s.active !== 0 || s.phase !== 'turn' || s.ap === 0 || s.offer) return []
  const legal = getLegalActions(s)
  const core = legal.some((a) =>
    ['build', 'route', 'project', 'mission', 'tech', 'special'].includes(a.type)
  )
  const suitableDeal = legal.find(
    (a) =>
      a.type === 'offer' &&
      s.players[0].stock[a.give] >= 3 &&
      s.players[0].stock[a.take] < 2 &&
      s.players[a.to].stock[a.take] >= 2
  )
  if (s.table && !core && suitableDeal)
    return [
      {
        a: suitableDeal,
        rank: 1,
        reason:
          'Tausche einen Überschuss gegen eine knappe Ressource. Deine beiden Bauaktionen bleiben verfügbar.',
      },
    ]
  if (s.table && !core && !legal.some((a) => a.type === 'market')) {
    const candidate = legal
      .filter((a) => a.type === 'procure')
      .sort(
        (a, b) =>
          s.players[0].stock[a.resource] - s.players[0].stock[b.resource]
      )[0]
    if (candidate)
      return [
        {
          a: candidate,
          rank: 1,
          reason:
            'Dein Lager reicht gerade für kein Vorhaben. Eine Beschaffung bereitet den nächsten Zug vor.',
        },
      ]
  }
  const ranked = legal
    .filter((a) =>
      ['build', 'route', 'project', 'mission', 'market', 'tech', 'special'].includes(
        a.type
      )
    )
    .map((a) => {
      const pr = previewAction(s, a),
        p = s.players[0]
      let rank =
        pr.earned * 0.95 +
        resources.reduce(
          (v, r) =>
            v +
            pr.income[r] *
              (p.stock[r] < 6 ? 1.7 : 0.6) *
              Math.min(1, (totalRounds(s) - s.round) / 2),
          0
        )
      if (a.type === 'project' && s.stability <= 4) rank += 6
      if (a.type === 'build' && a.kind === 'office') rank += 2
      if (a.type === 'route' && !p.routes.length) rank += 5
      if (a.type === 'market' && p.stock[a.take] === 0 && p.stock[a.give] > 5)
        rank += 2
      return {
        a,
        rank,
        reason:
          a.type === 'route'
            ? 'Erweitert dein Netz und öffnet weitere Bauplätze.'
            : pr.benefit,
      }
    })
    .sort((a, b) => b.rank - a.rank)
  return ranked.slice(0, 1)
}
