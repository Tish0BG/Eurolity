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
    async () => (await page.getByRole('button', { name: 'Zug beenden', exact: true }).isEnabled()) &&
      !(await page.locator('.dialog-layer').isVisible()) &&
      !(await page.locator('.compass-dock').isVisible()),
    async () => {
      for (const name of ['Verstanden', 'Verstanden – Zug beenden', 'Epoche beginnen', 'Weiter', 'Kompass drehen', 'Effekt ausführen', 'Verzichten', 'Ablehnen']) {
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
    await page.locator('.menu-item', { hasText: 'Spielen' }).click()
  await page.getByRole('button', { name: /Gegen Computer/ }).click()
    await shot(page, size.name, '02-spielvorbereitung')
    await page.getByRole('button', { name: 'Partie starten' }).click()
    await expect(page.locator('.world-label.target').first()).toBeVisible({ timeout: 20000 })
    await page.waitForTimeout(1500)
    await shot(page, size.name, '03-startstadt')
    await page.locator('.world-label.target').first().dispatchEvent('click')
    await expect(page.getByRole('button', { name: 'Hier starten' })).toBeVisible()
    await shot(page, size.name, '03b-startstadt-infokarte')
    await page.getByRole('button', { name: 'Hier starten' }).click()
    // Im Testmodus ?schnell bestätigt sich die Epochenkarte nach 100 ms selbst; das Foto gelingt nur, wenn sie noch steht.
    const begin = page.getByRole('button', { name: 'Epoche beginnen' })
    if (await begin.isVisible().catch(() => false)) {
      await shot(page, size.name, '04-epoche')
      await begin.click().catch(() => {})
    }
    await expect(page.locator('.question')).toBeVisible({ timeout: 20000 })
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
        for (const name of ['Verstanden', 'Verstanden – Zug beenden', 'Weiter', 'Epoche beginnen']) {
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
    if (size.width >= 800) {
      // Spieltisch aus Sicht der eigenen Delegation: Gegner, Handkarten, Vorrat, Kompass
      // die Kamera kehrt nach dem Schließen von selbst in die Grundstellung zurück
      await page.waitForTimeout(2600)
      await shot(page, size.name, '13-spieltisch')
    }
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
  await expect(page.getByTestId('rules-pdf')).toBeVisible()
  await page.waitForTimeout(1500) // PDF-Ansicht des Browsers lädt
  await shot(page, 'regelheft', 'pdf')
  await page.getByRole('button', { name: 'Zurück' }).first().click()
  await page.getByRole('button', { name: 'Geschichte entdecken' }).click()
  await shot(page, 'archiv', 'epochen')
  await page.getByRole('tab', { name: 'Sehenswürdigkeiten' }).click()
  await page.getByTestId('lmk-country').nth(9).scrollIntoViewIfNeeded()
  await page.getByTestId('lmk-country').nth(9).locator('.lmk-head').first().click()
  await shot(page, 'archiv', 'sehenswuerdigkeiten')
  await page.getByRole('button', { name: 'Zurück' }).first().click()
  await page.getByRole('button', { name: 'Tutorial' }).click()
  await shot(page, 'tutorial', 'schritt-1')
  await page.getByRole('button', { name: 'Menü' }).click()
  await page.getByRole('button', { name: /Zum Hauptmenü/ }).click()
  await page.locator('.menu-item', { hasText: 'Spielen' }).click()
  await page.getByRole('button', { name: /Gegen Computer/ }).click()
  await page.getByRole('button', { name: 'Partie starten' }).click()
  await page.locator('.b2-city.target').first().waitFor()
  await shot(page, '2d', 'karte')
  await page.locator('.b2-city.target').first().click()
  await page.getByRole('button', { name: 'Hier starten' }).click()
  await until(
    page,
    () => page.getByRole('button', { name: 'Neue Partie' }).isVisible(),
    async () => {
      for (const name of ['Verstanden', 'Verstanden – Zug beenden', 'Epoche beginnen', 'Weiter', 'Kompass drehen', 'Effekt ausführen', 'Verzichten', 'Ablehnen', 'Zug beenden']) {
        const b = page.getByRole('button', { name, exact: true })
        // Knöpfe können zwischen den Abfragen verschwinden (die Epochenkarte bestätigt sich in ?schnell selbst)
        const ready = (await b.count()) && (await b.first().isVisible().catch(() => false)) && (await b.first().isEnabled({ timeout: 500 }).catch(() => false))
        if (ready && !(name === 'Zug beenden' && (await page.locator('.dialog-layer').isVisible()))) await b.first().click({ timeout: 2000 }).catch(() => undefined)
      }
      if (await page.getByRole('dialog', { name: 'Freie Wahl' }).isVisible().catch(() => false)) await page.getByRole('dialog').getByRole('button').first().click()
      if (await page.locator('.question button.answer:not([disabled])').first().isVisible().catch(() => false)) await page.keyboard.press('3')
    },
    200000
  )
  await shot(page, 'spielende', 'siegerehrung')
})

/**
 * Diorama-Motive (1920×1080, Grafik hoch): Hauptmenü mit Karte, Alpen, Küste, Territorien in drei Modi,
 * 3D-Kompass, Prüfansicht der Routen. Kameraperspektiven über die nur in der Entwicklung vorhandene
 * Schnittstelle window.__eurolityWorld; ein Spielstand mit Straßen wird mit den Computer-Delegationen erzeugt.
 */
test('Bildschirmfotos Diorama-Motive', async ({ page }) => {
  test.skip(!process.env.BILDER, 'nur auf Anforderung')
  test.setTimeout(240000)
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('prepared')) {
      localStorage.clear()
      localStorage.setItem('eurolity-prefs', JSON.stringify({ music: 0, effects: 0, graphics: 'high', botSpeed: 'fast', reduceMotion: false, mood: 'day', grid: 'normal', territory: 'normal' }))
      sessionStorage.setItem('prepared', '1')
    }
  })
  await page.goto('/')
  await page.waitForTimeout(5000)
  await shot(page, 'diorama', '01-hauptmenue-karte')
  await page.goto('/?schnell')
  await page.locator('.menu-item', { hasText: 'Spielen' }).click()
  await page.getByRole('button', { name: /Gegen Computer/ }).click()
  await page.getByRole('button', { name: 'Partie starten' }).click()
  await expect(page.locator('.world-label.target').first()).toBeAttached({ timeout: 20000 })
  await page.waitForTimeout(2500)
  // Spielstand nach drei Runden mit Computer-Delegationen erzeugen und nur anzeigen
  await page.evaluate(async () => {
    const R = await import('/src/core/rules.ts')
    const B = await import('/src/core/bots.ts')
    const names = ['Anna', 'Alexander', 'Clara', 'Emil', 'Sofia']
    const colors = ['blau', 'rot', 'gruen', 'gelb', 'violett']
    const cfg = { difficulty: 'normal', players: names.map((name, i) => ({ name, color: colors[i], avatar: i * 3, emblem: i, bot: true, personality: ['Alexander', 'Clara', 'Emil', 'Sofia', 'Helena'][i] })) }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let s: any = R.createGame(cfg as any, 11)
    for (let n = 0; n < 3000 && s.phase !== 'end' && s.round < 4; n++) {
      let a = B.systemAction(s)
      if (!a) {
        const p = R.actorOf(s)
        a = p == null ? null : B.botAction(s, p)
      }
      if (!a) a = s.phase === 'questionResult' || s.phase === 'epoch' ? { type: 'ack' } : null
      if (!a) break
      s = R.applyAction(s, { ...a, ms: 1000 })
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(window as any).__eurolityWorld.show(s)
  })
  await page.addStyleTag({ content: '.dialog-layer, .hint-banner, .toasts { display: none !important }' })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const look = (...a: number[]) => page.evaluate((v) => (window as any).__eurolityWorld.look(...v), a)
  await look(0, 66, 52, 0, 0, 3)
  await shot(page, 'diorama', '02-uebersicht-territorien')
  await look(-1.2, 4.5, 12.5, -4.16, 0.6, 7.6)
  await shot(page, 'diorama', '03-alpen')
  await look(4, 14, 14, 4, 0, 1)
  await shot(page, 'diorama', '04-mitteleuropa-territorien')
  await look(-15, 6, 2, -13, 0, -2)
  await shot(page, 'diorama', '05-kueste-westen')
  await look(6, 2.5, 5, 5.2, 0.1, 2.6)
  await shot(page, 'diorama', '06-strasse-nah')
})

/** Online: Übersicht, Warteraum mit Code und QR-Code, Beitreten – Desktop und Smartphone (lokale Datenschicht) */
for (const size of [sizes[1], sizes[4]]) {
  test(`Bildschirmfotos Online ${size.name}`, async ({ browser }) => {
    test.skip(!process.env.BILDER, 'nur auf Anforderung')
    test.setTimeout(120000)
    const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height } })
    const host = await ctx.newPage()
    await prepare(host, 'low')
    await host.goto('/?netz=lokal')
    await host.locator('.menu-item', { hasText: 'Spielen' }).click()
    await host.getByRole('button', { name: /Mit Freunden/ }).click()
    await shot(host, size.name, 'online-01-uebersicht')
    await host.getByRole('button', { name: /Spiel erstellen/ }).click()
    const code = (await host.locator('.room-code').getAttribute('aria-label'))!.replace('Raum-Code ', '').replace(/ /g, '')
    const guest = await ctx.newPage()
    await guest.addInitScript(() => {
      if (!sessionStorage.getItem('prepared')) {
        localStorage.setItem('eurolity-setup', JSON.stringify({ name: 'Ben', color: 'rot', avatar: 6, players: 5, difficulty: 'normal' }))
        sessionStorage.setItem('prepared', '1')
      }
    })
    await guest.goto(`/?join=${code}&netz=lokal`)
    await expect(guest.getByText(/Raum von/)).toBeVisible()
    await shot(guest, size.name, 'online-02-beitreten')
    await guest.getByRole('button', { name: 'Beitreten', exact: true }).click()
    await guest.getByRole('button', { name: 'Ich bin bereit' }).click()
    await expect(host.locator('.seat-list li', { hasText: 'Ben' })).toContainText('Bereit')
    await host.bringToFront()
    await shot(host, size.name, 'online-03-warteraum-gastgeber')
    await guest.bringToFront()
    await shot(guest, size.name, 'online-04-warteraum-gast')
    await ctx.close()
  })
}

/** Spieltisch mit 4, 5 und 6 Delegationen (Sitzordnung der Gegner) */
test('Bildschirmfotos Spieltisch 4–6 Delegationen', async ({ page }) => {
  test.skip(!process.env.BILDER, 'nur auf Anforderung')
  test.setTimeout(180000)
  await page.setViewportSize({ width: 1920, height: 1080 })
  for (const n of [4, 6]) {
    await page.addInitScript((k) => {
      localStorage.clear()
      localStorage.setItem('eurolity-prefs', JSON.stringify({ music: 0, effects: 0, graphics: 'high', botSpeed: 'fast', reduceMotion: true }))
      localStorage.setItem('eurolity-setup', JSON.stringify({ name: 'Anna', color: 'blau', avatar: 1, players: k, difficulty: 'normal' }))
    }, n)
    await page.goto('/?schnell')
    await page.locator('.menu-item', { hasText: 'Spielen' }).click()
    await page.getByRole('button', { name: /Gegen Computer/ }).click()
    await page.getByRole('button', { name: 'Partie starten' }).click()
    await expect(page.locator('.world-label.target').first()).toBeVisible({ timeout: 20000 })
    await page.waitForTimeout(2600)
    await shot(page, 'spieltisch', `${n}-delegationen`)
  }
})
