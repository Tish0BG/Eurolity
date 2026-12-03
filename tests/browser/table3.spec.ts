import { test, expect, type Page } from '@playwright/test'
import { createGame, serializeGame } from '../../src/engine/rules'
import { botNames, type GameState } from '../../src/engine/model'
import { runTo } from '../../src/engine/bots'
import { projectCities } from '../../src/engine/tableRules'
const btn = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true })
const shot = (p: Page, id: string) =>
  p.screenshot({
    path: 'docs/bilder-4.0/' + id + '.png',
    animations: 'disabled',
  })
const game = () =>
  createGame(
    {
      rules: 3,
      mode: 'strategy',
      name: 'Donaurat',
      color: 0,
      avatar: 0,
      bots: botNames.slice(0, 4),
      difficulty: 'Normal',
      autoStart: true,
    },
    1990
  )
const human = (s: GameState) => s.phase === 'turn' && !s.active && !s.offer
async function resume(p: Page, s: GameState) {
  await p.goto('/')
  await p.evaluate(
    (json) =>
      localStorage.setItem(
        'europa-v1-auto',
        JSON.stringify({
          name: 'Donaurat',
          date: new Date().toISOString(),
          json,
        })
      ),
    serializeGame(s)
  )
  await p.reload()
  await btn(p, 'Spiel fortsetzen').click()
  await expect(p.locator('.table-canvas canvas')).toHaveAttribute(
    'data-sides',
    String(s.players.length)
  )
  await expect(p.locator('.scene-labels button:visible').first()).toBeVisible()
}
async function locate(p: Page, city: string) {
  await btn(p, 'Ort suchen').click()
  await p.getByLabel('Ort auf dem Spielbrett').selectOption(city)
  await p.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
  )
}
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'europa-prefs',
      JSON.stringify({ speed: 'instant', reduce: true, sound: 0, music: 0 })
    )
  )
})
for (const seats of [4, 5, 6]) {
  test(
    seats + ' Tischseiten und Delegationen im neuen Spiel',
    async ({ page: p }) => {
      await p.goto('/')
      await btn(p, 'Spielen').click()
      await p
        .getByRole('radiogroup', { name: 'Spielerzahl' })
        .getByRole('radio', { name: new RegExp('^' + seats) })
        .click()
      await btn(p, 'Partie starten').click()
      await btn(p, 'Runde beginnen').click()
      await btn(p, 'Einnahmen verbuchen').click()
      await btn(p, 'Europakompass drehen').click()
      await expect(p.locator('.table-canvas canvas')).toHaveAttribute(
        'data-sides',
        String(seats)
      )
      await expect(
        p.locator('.scene-labels button:visible').first()
      ).toBeVisible()
      await shot(p, '16-brett-' + seats)
      if (seats === 4) {
        const read = () =>
          p.evaluate(
            () => JSON.parse(localStorage.getItem('europa-v1-auto')!).json
          )
        const before = await read()
        await p.getByLabel('Brettansicht').selectOption('overview')
        await p
          .locator('.table-canvas canvas')
          .dispatchEvent('webglcontextlost')
        await expect(p.getByLabel('Brettansicht')).toHaveValue('map')
        expect(await read()).toBe(before)
      }
    }
  )
}
test('Regelheft aus dem Kompass öffnen, blättern und mobil lesen', async ({
  page: p,
}) => {
  await resume(p, runTo(game(), human))
  await btn(p, 'Kompassregel lesen').click()
  const chapter = p.getByLabel('Kapitel im Regelheft')
  await expect(p.locator('.hb-page h3')).toHaveText('Der Europakompass')
  const compassPage = await chapter.inputValue()
  const pages = await chapter.locator('option').count()
  // Eine Partie der Regelversion 3 zeigt keine Kapitel zu Modulen von EUROPA 4.0.
  expect(pages).toBe(17)
  await shot(p, '17-regelheft-kompass')
  await btn(p, 'Zur Handelsseite').click()
  await expect(p.locator('.hb-page h3')).toHaveText('Mit anderen handeln')
  await btn(p, 'Weiterblättern').click()
  await btn(p, 'Zurückblättern').click()
  await p.setViewportSize({ width: 390, height: 844 })
  for (let i = 0; i < pages; i++) {
    await chapter.selectOption(String(i))
    await expect(p.locator('.hb-tools')).toContainText(
      'Seite ' + (i + 1) + ' von ' + pages
    )
    expect(
      await p.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(391)
  }
  await chapter.selectOption(compassPage)
  await shot(p, '18-regelheft-mobil')
})
test('Nahaufnahmen, Baustelle, fertiges Projekt und Wandel der Epochen', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 1600, height: 1000 })
  const start = runTo(game(), human)
  await resume(p, start)
  await btn(p, 'Europakompass drehen').click()
  await shot(p, '19-spieltisch-1945')
  for (const [city, id] of [
    ['Paris', '20-paris'],
    ['Riga', '21-baltikum'],
    ['Wien', '22-alpen-donau'],
    ['reserve', '23-eigene-figuren'],
    ['compass', '24-europakompass'],
  ]) {
    await locate(p, city)
    await shot(p, id)
  }
  for (const [round, id] of [
    [7, '25-spieltisch-1989'],
    [12, '26-spieltisch-2020'],
  ] as const) {
    const s = runTo(game(), (s) => s.round === round && human(s))
    expect(s.phase).toBe('turn')
    await resume(p, s)
    await btn(p, 'Europakompass drehen').click()
    await shot(p, id)
  }
  for (const completed of [false, true]) {
    const index = (s: GameState) =>
      s.contributions.findIndex((x) =>
        completed
          ? x.length === s.players.length
          : x.length > 0 && x.length < s.players.length
      )
    const s = runTo(game(), (s) => human(s) && index(s) >= 0)
    expect(s.phase).toBe('turn')
    await resume(p, s)
    await locate(p, projectCities[index(s)])
    await shot(p, completed ? '28-projekt-fertig' : '27-baustelle')
  }
  const b = runTo(
    game(),
    (s) =>
      human(s) &&
      s.players[0].buildings.some(
        (b) => !b.starting || !!b.extension || b.level === 2
      )
  )
  const built = b.players[0].buildings.find(
    (b) => !b.starting || !!b.extension || b.level === 2
  )
  expect(built).toBeDefined()
  await resume(p, b)
  await locate(p, built!.city)
  await shot(p, '29-gebaeude')
})
