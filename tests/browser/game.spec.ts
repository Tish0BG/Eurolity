import { test, expect, type Page } from '@playwright/test'
import { type GameState } from '../../src/engine/model'
import {
  getLegalActions,
  applyAction,
  validateAction,
} from '../../src/engine/rules'
import { routeById } from '../../src/engine/missions'
const state = (p: Page) =>
  p.evaluate(
    () =>
      JSON.parse(JSON.parse(localStorage.getItem('europa-v1-auto')!).json)
        .state as GameState
  )
const btn = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true })
const shot = (p: Page, id: string) =>
  p.screenshot({
    path: 'docs/bilder-4.0/' + id + '.png',
    animations: 'disabled',
  })
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'europa-prefs',
      JSON.stringify({ speed: 'instant', reduce: true, music: 0, sound: 0 })
    )
  )
  await page.addInitScript(() => {
    crypto.getRandomValues = function (a: Uint32Array) {
      a.fill(1990)
      return a
    } as typeof crypto.getRandomValues
  })
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
})
async function start(p: Page, strategy = false) {
  await btn(p, 'Spielen').click()
  if (strategy)
    await p.getByRole('button', { name: /Für erfahrene Spieler/ }).click()
  await btn(p, 'Partie starten').click()
}
async function turn(p: Page) {
  await btn(p, 'Runde beginnen').click()
  if (await p.locator('.decision-options').isVisible())
    await p.locator('.decision-options button:enabled').last().click()
  await btn(p, 'Einnahmen verbuchen').click()
  if (await btn(p, 'Europakompass drehen').isVisible())
    await btn(p, 'Europakompass drehen').click()
}
async function step(p: Page, s: GameState) {
  if (s.offer && (s.offer.counter ? s.offer.from : s.offer.to) === 0)
    await btn(p, 'Annehmen').click()
  else if (
    s.phase === 'turn' &&
    !s.active &&
    !s.offer &&
    s.table?.sector === null
  )
    await btn(p, 'Europakompass drehen').click()
  else if (s.phase === 'event') await btn(p, 'Runde beginnen').click()
  else if (s.phase === 'income') await btn(p, 'Einnahmen verbuchen').click()
  else if (s.phase === 'decision' && s.active === 0)
    await p.getByRole('button', { name: /^(Enthalten|Ablehnen)$/ }).click()
  else if (s.phase === 'choice' && s.active === 0)
    await p.locator('.decision-options button:enabled').last().click()
  else if (s.phase === 'quiz') await btn(p, 'Frage überspringen').click()
  else if (s.phase === 'summary')
    await p
      .getByRole('button', { name: /^(Nächste Runde|Zur Endauswertung)$/ })
      .click()
  else if (s.phase === 'turn' && !s.active && !s.offer)
    await btn(p, 'Zug beenden').click()
  else
    await expect
      .poll(async () => (await state(p)).history.length)
      .toBeGreaterThan(s.history.length)
}
test('Klassischer Spieltisch von der ersten Einnahme bis zur Wertung', async ({
  page: p,
}) => {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  await shot(p, '01-hauptmenue-1366')
  await btn(p, 'Spielen').click()
  await shot(p, '02-spielauswahl')
  await btn(p, 'Partie starten').click()
  await expect(p.getByText('Was ist passiert?')).toBeVisible()
  await shot(p, '03-ereignis')
  await btn(p, 'Runde beginnen').click()
  await expect(p.getByText('Grundproduktion', { exact: true })).toBeVisible()
  await shot(p, '04-einnahmen')
  await btn(p, 'Einnahmen verbuchen').click()
  await expect(p.locator('.turn-ribbon')).toContainText('Du bist am Zug!')
  await expect(p.locator('.end-controls')).toContainText('Noch 2 Aktionen')
  await btn(p, 'Europakompass drehen').click()
  await shot(p, '05-eigener-zug')
  const s = await state(p)
  const road = getLegalActions(s).find(
    (a) =>
      a.type === 'route' &&
      [routeById.get(a.route)!.a, routeById.get(a.route)!.b].some(
        (city) =>
          !validateAction(applyAction(s, a), {
            type: 'build',
            kind: 'office',
            city,
          })
      )
  )
  if (road?.type !== 'route') throw Error('Keine erste Route')
  await btn(p, 'Verbinden').click()
  await shot(p, '06-routenauswahl')
  await btn(p, 'Als Liste').click()
  await btn(p, 'Verbindung ' + road.route).click()
  await expect(p.getByText('Dein Lager danach')).toBeVisible()
  await btn(p, 'Verbindung bauen').click()
  const r = routeById.get(road.route)!,
    after = await state(p)
  const city = [r.a, r.b].find(
    (city) => !validateAction(after, { type: 'build', city, kind: 'office' })
  )!
  await btn(p, 'Bauen').click()
  await p.getByLabel('Brettansicht').selectOption('map')
  await btn(p, 'Stadt ' + city).focus()
  await btn(p, 'Stadt ' + city).press('Enter')
  await expect(p.getByText('Das bekommst du')).toBeVisible()
  await shot(p, '07-stadt-bauvorschau')
  await btn(p, 'Gebäude bauen').click()
  await expect(p.locator('.end-controls')).toContainText('Keine Aktion mehr')
  await p.locator('[data-resource=kapital]').click()
  await btn(p, 'Letzte Auszahlung ansehen').click()
  await expect(p.getByText('Grundproduktion', { exact: true })).toBeVisible()
  await btn(p, 'Panel schließen').click()
  await p.getByRole('button', { name: /Meine Ziele/ }).click()
  await expect(p.locator('.goal-card').first()).toContainText('Europapunkte')
  await btn(p, 'Panel schließen').click()
  await p.locator('.mat-owner').click()
  await expect(p.getByText(/Wer am Ende/)).toBeVisible()
  await btn(p, 'Panel schließen').click()
  await btn(p, 'Spieltisch-Menü').click()
  await btn(p, 'Lokale Spielstände').click()
  await btn(p, 'Speicherplatz 1 speichern').click()
  const downloading = p.waitForEvent('download')
  await btn(p, 'JSON exportieren').click()
  const stream = await (await downloading).createReadStream(),
    parts: Buffer[] = []
  for await (const part of stream!) parts.push(part)
  const file = p.locator('input[type=file]')
  await file.setInputFiles({
    name: 'defekt.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  })
  await expect(p.locator('dialog')).toContainText('konnte nicht')
  await file.setInputFiles({
    name: 'partie.json',
    mimeType: 'application/json',
    buffer: Buffer.concat(parts),
  })
  await expect(btn(p, 'Zug beenden')).toBeVisible()
  const saved = await state(p)
  await p.reload()
  await btn(p, 'Spiel fortsetzen').click()
  expect(await state(p)).toEqual(saved)
  let traded = false
  for (let i = 0; i < 350; i++) {
    const t = await state(p)
    if (t.phase === 'end') break
    if (t.phase === 'turn' && !t.active && !t.offer && t.ap && !traded) {
      const o = getLegalActions(t).find((a) => a.type === 'offer')
      if (o?.type === 'offer') {
        await btn(p, 'Handeln').click()
        await p
          .getByRole('radiogroup', { name: 'Handelspartner' })
          .getByRole('radio', { name: new RegExp(t.players[o.to].name) })
          .click()
        await btn(
          p,
          'Geben: ' +
            {
              kapital: 'Kapital',
              wissen: 'Wissen',
              industrie: 'Industrie',
              diplomatie: 'Diplomatie',
            }[o.give]
        ).click()
        await btn(
          p,
          'Erhalten: ' +
            {
              kapital: 'Kapital',
              wissen: 'Wissen',
              industrie: 'Industrie',
              diplomatie: 'Diplomatie',
            }[o.take]
        ).click()
        await shot(p, '08-handelsfenster')
        await btn(p, 'Angebot senden').click()
        traded = true
        continue
      }
    }
    await step(p, t)
  }
  expect(traded).toBe(true)
  expect((await state(p)).phase).toBe('end')
  expect((await state(p)).round).toBe(8)
  await expect(p.getByText('Europapunkte im Spielverlauf')).toBeVisible()
  await shot(p, '09-endwertung')
  await btn(p, 'Spielbrett ansehen').click()
  await btn(p, 'Zur Endauswertung').click()
  await expect(p.getByRole('dialog')).toBeVisible()
  expect(errors).toEqual([])
})
test('Strategie mit Forschung, Versammlung und zwölf Runden', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 1920, height: 1080 })
  await start(p, true)
  await turn(p)
  await btn(p, 'Investieren').click()
  await btn(p, 'Technologien').click()
  await p.locator('.list-choice', { hasText: 'Gemeinsame Frachtplanung' }).click()
  await shot(p, '10-technologie-1920')
  await btn(p, 'Technologie erforschen').click()
  expect((await state(p)).edition!.tech[0]).toHaveLength(1)
  await p.setViewportSize({ width: 1280, height: 800 })
  await shot(p, '11-spielbrett-1280')
  await p.getByLabel('Brettansicht').selectOption('map')
  let vote = false
  for (let i = 0; i < 500; i++) {
    const t = await state(p)
    if (t.phase === 'end') break
    if (t.phase === 'decision' && !t.active && t.round === 4) {
      await shot(p, '12-abstimmung')
      vote = true
    }
    await step(p, t)
  }
  expect(vote).toBe(true)
  expect((await state(p)).round).toBe(12)
  expect((await state(p)).phase).toBe('end')
})
test('Geführte Lernpartie mit Route, neuem Standort, Handel und Projekt', async ({
  page: p,
}) => {
  await p.getByRole('button', { name: /Spielen lernen/ }).click()
  await turn(p)
  await btn(p, 'Markierte Route wählen').click()
  await btn(p, 'Verbindung bauen').click()
  await btn(p, 'Neue Stadt wählen').click()
  await btn(p, 'Gebäude bauen').click()
  await btn(p, 'Zug beenden').click()
  for (let i = 0; i < 70; i++) {
    const s = await state(p)
    if (s.round === 2 && !s.active && s.phase === 'turn' && !s.offer) break
    await step(p, s)
  }
  await btn(p, 'Europakompass drehen').click()
  await btn(p, 'Handel vorbereiten').click()
  await btn(p, 'Angebot senden').click()
  if ((await state(p)).offer) await btn(p, 'Annehmen').click()
  await btn(p, 'Projekt auswählen').click()
  await btn(p, 'Beitrag leisten').click()
  await btn(p, 'Selbstständig weiterspielen').click()
  expect((await state(p)).ap).toBe(1)
})
test('Atlas, Präsentation sowie Tablet- und Smartphone-Bedienung', async ({
  page: p,
}) => {
  await p.getByRole('button', { name: /Geschichte entdecken/ }).click()
  await p.getByLabel('Archiv durchsuchen').fill('Bulgarien')
  await expect(p.locator('.archive-index button').first()).toBeVisible()
  await btn(p, 'Schließen').click()
  await p.setViewportSize({ width: 820, height: 1180 })
  await btn(p, 'Präsentationsmodus').click()
  await btn(p, 'Demo 1989 im Vollbild starten').click()
  await expect(p.getByRole('heading', { name: /Mauer/ })).toBeVisible()
  await shot(p, '13-praesentation-tablet')
  await turn(p)
  await p.getByLabel('Brettansicht').selectOption('map')
  await btn(p, 'Kartenlegende').click()
  await p.getByLabel('Mitgliedschaft EGKS / EG / EU').check()
  await btn(p, 'Kartenlegende').click()
  await btn(p, 'Vergrößern').click()
  await btn(p, 'Kartenansicht zurücksetzen').click()
  await p.setViewportSize({ width: 390, height: 844 })
  await shot(p, '14-smartphone')
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth)
  ).toBeLessThanOrEqual(390)
  await btn(p, 'Stadt Wien').focus()
  await btn(p, 'Stadt Wien').press('Enter')
  await expect(
    p.getByRole('heading', { name: 'Wien', exact: true })
  ).toBeVisible()
  await shot(p, '15-stadtfenster-mobil')
})
test('Ein offenes Regelbuch hält den nächsten Bot-Zug nicht an', async ({
  page: p,
}) => {
  await start(p)
  await turn(p)
  await btn(p, 'Einstellungen').click()
  await p.getByLabel('Tempo der Gegendelegationen').selectOption('normal')
  await btn(p, 'Schließen').click()
  await btn(p, 'Zug beenden').click()
  const before = await state(p)
  expect(before.active).not.toBe(0)
  await expect(p.locator('.turn-ribbon')).toContainText(
    before.players[before.active].name
  )
  await p.keyboard.press('r')
  await expect(p.getByRole('heading', { name: 'Spielregeln' })).toBeVisible()
  await expect
    .poll(async () => (await state(p)).history.length)
    .toBeGreaterThan(before.history.length)
})
