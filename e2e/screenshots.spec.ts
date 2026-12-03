/**
 * Bildschirmfotos für die Dokumentation (docs/bilder-eurolity/).
 * Start: BILDER=1 npx playwright test -c playwright.local.config.ts screenshots
 */
import { expect, test, type Page } from '@playwright/test'

const sizes = [
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '1280x800', width: 1280, height: 800 },
  { name: 'tablet', width: 820, height: 1180 },
  { name: 'smartphone', width: 390, height: 844 },
]
const dir = 'docs/bilder-eurolity/'
async function shot(page: Page, size: string, name: string) {
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${dir}${size}-${name}.png` })
}
async function prepare(page: Page, graphics = 'high') {
  await page.addInitScript((g) => {
    if (!sessionStorage.getItem('prepared')) {
      localStorage.clear()
      localStorage.setItem('eurolity-prefs', JSON.stringify({ music: 0, effects: 0, graphics: g, botSpeed: 'fast', reduceMotion: true }))
      localStorage.setItem('eurolity-setup', JSON.stringify({ name: 'Anna', color: 'blau', avatar: 1, players: 5, difficulty: 'normal' }))
      sessionStorage.setItem('prepared', '1')
    }
  }, graphics)
}
async function until(page: Page, check: () => Promise<boolean>, act: () => Promise<void>, ms = 60000) {
  const t0 = Date.now()
  while (Date.now() - t0 < ms) {
    if (await check()) return
    await act()
    await page.waitForTimeout(120)
  }
  throw new Error('Zustand nicht erreicht')
}
/** Klickt sich durch Fragen, Ergebnisse und Kompass, bis die eigene Aktionsphase beginnt. */
async function toMyActions(page: Page) {
  await until(
    page,
    async () => (await page.getByRole('button', { name: 'Zug beenden' }).isEnabled()) && !(await page.locator('.dialog-layer').isVisible()),
    async () => {
      for (const name of ['Verstanden', 'Epoche beginnen', 'Weiter', 'Kompass drehen', 'Effekt ausführen', 'Verzichten', 'Ablehnen']) {
        const b = page.getByRole('button', { name, exact: true })
        if ((await b.count()) && (await b.first().isVisible()) && (await b.first().isEnabled())) await b.first().click().catch(() => undefined)
      }
      if (await page.getByRole('dialog', { name: 'Freie Wahl' }).isVisible().catch(() => false)) await page.getByRole('dialog').getByRole('button').first().click()
      if (await page.locator('.question button.answer:not([disabled])').first().isVisible().catch(() => false)) await page.keyboard.press('3')
    }
  )
}

for (const size of sizes) {
  test(`Bildschirmfotos ${size.name}`, async ({ page }) => {
    test.skip(!process.env.BILDER, 'nur auf Anforderung')
    test.setTimeout(240000)
    await page.setViewportSize({ width: size.width, height: size.height })
    await prepare(page, size.width < 500 ? 'low' : 'high')
    await page.goto('/?schnell')
    await shot(page, size.name, '01-hauptmenue')
    await page.getByRole('button', { name: 'Spielen' }).click()
    await shot(page, size.name, '02-spielvorbereitung')
    await page.getByRole('button', { name: 'Partie starten' }).click()
    await expect(page.locator('.world-label.target').first()).toBeVisible({ timeout: 20000 })
    await page.waitForTimeout(1500)
    await shot(page, size.name, '03-startstadt')
    await page.locator('.world-label.target').first().dispatchEvent('click')
    await expect(page.getByRole('button', { name: 'Hier starten' })).toBeVisible()
    await shot(page, size.name, '03b-startstadt-infokarte')
    await page.getByRole('button', { name: 'Hier starten' }).click()
    await expect(page.getByRole('button', { name: 'Epoche beginnen' })).toBeVisible({ timeout: 20000 })
    await shot(page, size.name, '04-epoche')
    await page.getByRole('button', { name: 'Epoche beginnen' }).click()
    await expect(page.locator('.question')).toBeVisible()
    await page.waitForTimeout(1800)
    await shot(page, size.name, '05-frage')
    await page.keyboard.press('3')
    await expect(page.getByText('Auflösung')).toBeVisible()
    await shot(page, size.name, '06-aufloesung')
    // bis zum eigenen Kompass
    await until(
      page,
      () => page.getByRole('button', { name: 'Kompass drehen' }).isVisible(),
      async () => {
        for (const name of ['Verstanden', 'Weiter', 'Epoche beginnen']) {
          const b = page.getByRole('button', { name, exact: true })
          if (await b.isVisible().catch(() => false)) await b.click().catch(() => undefined)
        }
        if (await page.locator('.question button.answer:not([disabled])').first().isVisible().catch(() => false)) await page.keyboard.press('2')
      }
    )
    await shot(page, size.name, '07-kompass')
    await toMyActions(page)
    await page.getByRole('button', { name: 'Bauen' }).click()
    await shot(page, size.name, '08-bauen-ziele')
    const target = page.locator('.world-label.target').first()
    if (await target.count()) {
      await target.click({ force: true })
      await shot(page, size.name, '09-baukarte')
      await page.getByRole('button', { name: 'Schließen' }).first().click()
    }
    await page.getByRole('button', { name: 'Investieren' }).click()
    await page.waitForTimeout(1200)
    await shot(page, size.name, '10-investieren')
    await page.getByRole('button', { name: 'Handeln' }).click()
    await shot(page, size.name, '11-handeln')
    await page.getByRole('button', { name: 'Schließen' }).first().click()
    if (size.width >= 1200) {
      await page.getByRole('button', { name: 'Draufsicht' }).click()
      await shot(page, size.name, '12-draufsicht')
    }
  })
}

test('Bildschirmfotos Regelheft, Archiv, 2D-Karte und Spielende', async ({ page }) => {
  test.skip(!process.env.BILDER, 'nur auf Anforderung')
  test.setTimeout(240000)
  await page.setViewportSize({ width: 1366, height: 768 })
  await prepare(page, '2d')
  await page.goto('/?schnell')
  await page.getByRole('button', { name: 'Spielregeln' }).click()
  await shot(page, 'regelheft', 'schnellstart')
  await page.locator('.toc button', { hasText: 'Der Europakompass' }).click()
  await shot(page, 'regelheft', 'kompass')
  await page.locator('.toc button', { hasText: 'Sehenswürdigkeiten' }).click()
  await shot(page, 'regelheft', 'sehenswuerdigkeiten')
  await page.getByRole('button', { name: 'Zurück' }).first().click()
  await page.getByRole('button', { name: 'Geschichte entdecken' }).click()
  await shot(page, 'archiv', 'epochen')
  await page.getByRole('tab', { name: 'Sehenswürdigkeiten' }).click()
  await page.locator('.landmark-catalog .lm').first().click()
  await shot(page, 'archiv', 'sehenswuerdigkeiten')
  await page.getByRole('button', { name: 'Zurück' }).first().click()
  await page.getByRole('button', { name: 'Tutorial' }).click()
  await shot(page, 'tutorial', 'schritt-1')
  await page.getByRole('button', { name: 'Menü' }).click()
  await page.getByRole('button', { name: /Zum Hauptmenü/ }).click()
  await page.getByRole('button', { name: 'Spielen' }).click()
  await page.getByRole('button', { name: 'Partie starten' }).click()
  await page.locator('.b2-city.target').first().waitFor()
  await shot(page, '2d', 'karte')
  await page.locator('.b2-city.target').first().click()
  await until(
    page,
    () => page.getByRole('button', { name: 'Neue Partie' }).isVisible(),
    async () => {
      for (const name of ['Verstanden', 'Epoche beginnen', 'Weiter', 'Kompass drehen', 'Effekt ausführen', 'Verzichten', 'Ablehnen', 'Zug beenden']) {
        const b = page.getByRole('button', { name, exact: true })
        if ((await b.count()) && (await b.first().isVisible()) && (await b.first().isEnabled()) && !(name === 'Zug beenden' && (await page.locator('.dialog-layer').isVisible()))) await b.first().click().catch(() => undefined)
      }
      if (await page.getByRole('dialog', { name: 'Freie Wahl' }).isVisible().catch(() => false)) await page.getByRole('dialog').getByRole('button').first().click()
      if (await page.locator('.question button.answer:not([disabled])').first().isVisible().catch(() => false)) await page.keyboard.press('3')
    },
    200000
  )
  await shot(page, 'spielende', 'siegerehrung')
})
