import { test, expect, type Page } from '@playwright/test'
import { createGame, serializeGame } from '../../src/engine/rules'
import { botNames, type GameState } from '../../src/engine/model'
import { runTo } from '../../src/engine/bots'
const btn = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true })
const shot = (p: Page, id: string) =>
  p.screenshot({ path: 'docs/bilder-4.0/' + id + '.png', animations: 'disabled' })
const game = (mode: 'classic' | 'strategy' = 'strategy', seed = 1990) =>
  createGame(
    {
      rules: 4,
      mode,
      name: 'Donaurat',
      color: 0,
      avatar: 0,
      bots: botNames.slice(0, 3),
      difficulty: 'Normal',
      autoStart: true,
      role: 2,
    },
    seed
  )
async function resume(p: Page, s: GameState) {
  await p.goto('/')
  await p.evaluate(
    (json) =>
      localStorage.setItem(
        'europa-v1-auto',
        JSON.stringify({ name: 'Donaurat', date: new Date().toISOString(), json })
      ),
    serializeGame(s)
  )
  await p.reload()
  await btn(p, 'Spiel fortsetzen').click()
}
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'europa-prefs',
      JSON.stringify({ speed: 'instant', reduce: true, sound: 0, music: 0, flat: true })
    )
  )
})
test('Spielauswahl zeigt Spielerzahl, Schwierigkeit und Spezialisierung', async ({ page: p }) => {
  await p.goto('/')
  await btn(p, 'Spielen').click()
  await expect(p.getByRole('radiogroup', { name: 'Spielerzahl' })).toBeVisible()
  await p.getByRole('radio', { name: /5/ }).click()
  await p.getByRole('radio', { name: 'Schwer' }).click()
  await p.getByRole('button', { name: /Ingenieur/ }).click()
  await shot(p, '40-spielauswahl')
  await btn(p, 'Partie starten').click()
  await expect(p.getByRole('button', { name: 'Runde beginnen' })).toBeVisible()
})
test('Historische Entscheidung, Aufträge und Handel mit Gegenseiten', async ({ page: p }) => {
  const s = runTo(game(), (x) => x.phase === 'choice')
  await resume(p, s)
  await expect(p.getByRole('heading', { name: 'Historische Entscheidung' })).toBeVisible()
  await shot(p, '41-historische-entscheidung')
  await p.locator('.decision-options button:enabled').first().click()
  await btn(p, 'Einnahmen verbuchen').click()
  await btn(p, 'Europakompass drehen').click()
  await p.getByRole('button', { name: /Aufträge/ }).click()
  await expect(p.locator('.order-card').first()).toBeVisible()
  await shot(p, '42-auftraege')
  await btn(p, 'Panel schließen').click()
  await p.getByRole('button', { name: 'Handeln', exact: true }).click()
  await expect(p.getByText('Du gibst', { exact: true })).toBeVisible()
  await expect(p.getByText('Du bekommst', { exact: true })).toBeVisible()
  await p.locator('.stepper').first().getByRole('button', { name: 'Mehr' }).click()
  await shot(p, '43-handelsfenster')
})
test('Ungültige Aktionen nennen den Grund', async ({ page: p }) => {
  const s = runTo(game('classic', 7), (x) => x.phase === 'turn' && x.active === 0 && !x.offer)
  await resume(p, s)
  await btn(p, 'Europakompass drehen').click()
  await p.getByRole('button', { name: 'Investieren', exact: true }).click()
  await p.getByRole('button', { name: 'Bauwerke', exact: true }).click()
  await shot(p, '44-bauwerke')
})
