import { tradeOpen } from '../engine/tableRules'
import type { GameAction, GameState } from '../engine/model'
import { actionTitle } from '../engine/preview'

export const actionCount = (n: number) =>
  n === 1 ? '1 Aktion' : n + ' Aktionen'

const visibleBotPlans = [
  'build',
  'route',
  'tech',
  'project',
  'market',
  'offer',
  'mission',
  'special',
]

/**
 * Eine einzige Quelle für den Zugstatus: Wer ist dran, was ist jetzt zu tun?
 * Die Texte stammen ausschließlich aus dem Spielzustand und der Kartenauswahl.
 */
export function turnGuide(
  s: GameState,
  ui: { mapMode: 'build' | 'route' | null; botPlan: GameAction | null }
) {
  const owner = s.players[s.active],
    inputOffer = !!s.offer && (s.offer.counter ? s.offer.from : s.offer.to) === 0,
    human = s.active === 0 && s.phase === 'turn' && !s.offer
  const auto =
    (s.phase === 'draft' && !!s.active) ||
    (s.phase === 'decision' && !!s.active) ||
    (s.phase === 'choice' && !!s.active) ||
    (s.phase === 'turn' && (s.offer ? !inputOffer : !!s.active))
  const forced =
    inputOffer ||
    (s.phase !== 'turn' && s.phase !== 'draft' && s.phase !== 'end' && !auto)
  let status: string, prompt: string
  if (inputOffer) {
    const partner = s.players[s.offer!.counter ? s.offer!.to : s.offer!.from]
    status = 'Deine Antwort ist gefragt'
    prompt = s.offer!.counter
      ? partner.name + ' macht dir einen Gegenvorschlag.'
      : partner.name + ' möchte mit dir handeln.'
  } else if (auto) {
    status = owner.name + ' ist am Zug'
    prompt =
      ui.botPlan && visibleBotPlans.includes(ui.botPlan.type)
        ? owner.name + ' plant: ' + actionTitle(ui.botPlan, s) + '.'
        : 'Die Delegation schließt ihren Spielschritt ab.'
  } else if (human) {
    status = 'Du bist am Zug!'
    if (s.table?.sector === null) prompt = 'Drehe zuerst den Europakompass.'
    else if (s.ap === 0)
      prompt =
        s.table && tradeOpen(s)
          ? 'Du kannst noch handeln oder deinen Zug beenden.'
          : s.retry
            ? 'Du kannst kostenlos erneut verhandeln oder deinen Zug beenden.'
            : 'Du hast alle Aktionen genutzt. Beende deinen Zug.'
    else if (ui.mapMode === 'build') prompt = 'Wähle eine markierte Stadt zum Bauen.'
    else if (ui.mapMode === 'route') prompt = 'Wähle eine verfügbare Verbindung.'
    else
      prompt =
        'Noch ' +
        actionCount(s.ap) +
        ' verfügbar.' +
        (s.table && tradeOpen(s) ? ' Ein Handel kostet keine Aktion.' : '')
  } else if (s.phase === 'draft') {
    status = 'Startstadt wählen'
    prompt = 'Wähle eine freie Startstadt auf der Karte.'
  } else if (forced) {
    status = ''
    prompt = 'Triff deine Wahl im Fenster rechts.'
  } else {
    status = ''
    prompt = 'Folge der Auswahl am Spielbrett.'
  }
  return { status, prompt, human, auto, forced, inputOffer }
}
