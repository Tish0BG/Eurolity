import { expect, test, type Page } from '@playwright/test'

/** Schnelle Einstellungen: reduzierte Bewegung, wahlweise 2D-Karte. */
async function prepare(page: Page, graphics: '2d' | 'low' = 'low', extra: Record<string, string> = {}) {
  await page.addInitScript(
    ([g, e]) => {
      if (!sessionStorage.getItem('prepared')) {
        localStorage.clear()
        localStorage.setItem('eurolity-prefs', JSON.stringify({ music: 0, effects: 0, graphics: g, botSpeed: 'fast', reduceMotion: true }))
        for (const [k, v] of Object.entries(e)) localStorage.setItem(k, v)
        sessionStorage.setItem('prepared', '1')
      }
    },
    [graphics, extra] as const
  )
}
async function startGame(page: Page, players = 4) {
  await page.goto('/?schnell')
  await page.locator('.menu-item', { hasText: 'Spielen' }).click()
  await page.getByRole('button', { name: /Gegen Computer/ }).click()
  await page.getByLabel('Tiefrot').click()
  await page.locator('fieldset', { hasText: 'Delegationen' }).getByRole('button').nth(players - 4).click()
  await page.getByRole('button', { name: 'Partie starten' }).click()
}
async function pickStart(page: Page) {
  const target = page.locator('.world-label.target, .b2-city.target').first()
  await expect(target).toBeVisible({ timeout: 15000 })
  await target.dispatchEvent('click')
  // Infokarte zur Startstadt, dann bestätigen
  await page.getByRole('button', { name: 'Hier starten' }).click()
}
/** Spielt automatisch bis zum Ende: beantwortet Fragen, dreht den Kompass, baut, beendet Züge. */
async function playToEnd(page: Page, limitMs = 480000) {
  const t0 = Date.now()
  let built = 0
  while (Date.now() - t0 < limitMs) {
    if (await page.getByRole('button', { name: 'Neue Partie' }).isVisible()) return Date.now() - t0
    const click = async (name: string) => {
      const b = page.getByRole('button', { name, exact: true })
      // Knöpfe können zwischen zwei Abfragen neu gezeichnet werden: kurze Zeitgrenzen, Fehler zählen als „nicht da“
      if ((await b.count()) && (await b.first().isVisible().catch(() => false)) && (await b.first().isEnabled({ timeout: 500 }).catch(() => false))) {
        await b.first().click({ timeout: 2000 }).catch(() => undefined)
        return true
      }
      return false
    }
    if (await page.locator('.question button.answer:not([disabled])').first().isVisible().catch(() => false)) {
      await page.keyboard.press(String(1 + (built % 4)))
      continue
    }
    if (await click('Verstanden')) continue
    if (await click('Verstanden – Zug beenden')) continue
    if (await click('Epoche beginnen')) continue
    if (await click('Weiter')) continue
    if (await click('Kompass drehen')) continue
    if (await click('Effekt ausführen')) continue
    if (await page.getByRole('dialog', { name: 'Freie Wahl' }).isVisible().catch(() => false)) {
      await page.getByRole('dialog').getByRole('button').first().click()
      continue
    }
    if (await click('Verzichten')) continue
    if (await click('Ablehnen')) continue
    const dialogOpen = await page.locator('.dialog-layer').isVisible().catch(() => false)
    if (!dialogOpen && (await page.getByRole('button', { name: 'Zug beenden' }).isEnabled().catch(() => false))) {
      // Eine Straße bauen, wenn möglich (über die Stadtkarte einer hervorgehobenen Stadt)
      if (built < 3) {
        await page.getByRole('button', { name: 'Bauen' }).click()
        const t = page.locator('.world-label.target, .b2-city.target').first()
        if (await t.count()) {
          // 3D-Beschriftungen außerhalb des Bildausschnitts sind verborgen; der Klick wird direkt ausgelöst
          await t.dispatchEvent('click')
          const opt = page.locator('.panel .option:not(.blocked) button.primary').first()
          if (await opt.count()) {
            await opt.click()
            built++
          }
        }
      }
      await click('Zug beenden')
      continue
    }
    await page.waitForTimeout(150)
  }
  throw new Error('Partie wurde nicht rechtzeitig beendet')
}

test('Hauptmenü zeigt alle Einträge und kein Spielstand', async ({ page }) => {
  await prepare(page)
  await page.goto('/')
  const items = page.locator('.menu-item b')
  await expect(items).toHaveText(['Spielen', 'Tutorial', 'Spielregeln', 'Geschichte entdecken', 'Einstellungen'])
  await page.locator('.menu-item', { hasText: 'Spielen' }).click()
  await expect(page.getByRole('button', { name: /Gegen Computer/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Mit Freunden/ })).toBeVisible()
  // ohne gespeicherte Partie keine Fortsetzen-Karte
  await expect(page.locator('.continue-card')).toHaveCount(0)
})

test('Spielregeln: nur das PDF, auf dem Telefon als Seiten', async ({ page }) => {
  await prepare(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Spielregeln' }).click()
  const frame = page.getByTestId('rules-pdf')
  await expect(frame).toBeVisible()
  await expect(frame).toHaveAttribute('src', /eurolity-spielregeln\.pdf/)
  await expect(page.getByRole('link', { name: 'Herunterladen' })).toHaveAttribute('download', 'EUROLITY-Spielregeln.pdf')
  const pdf = await page.request.get('/eurolity-spielregeln.pdf')
  expect(pdf.ok()).toBe(true)
  expect(pdf.headers()['content-type']).toContain('pdf')
  // schmaler Bildschirm: dieselben Seiten als Blätter statt eingebettetem PDF
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByTestId('rules-sheets')).toBeVisible()
  await expect(page.locator('.rules-sheets .print-page')).toHaveCount(7)
  await expect(page.locator('.rules-sheets')).toContainText('jede Epoche hat 2 Runden')
})

test('Alte Spielstände (EUROPA, EUROLITY-Regelversion 1) werden erkannt und nur exportiert', async ({ page }) => {
  await prepare(page, 'low', { 'europa-v1-slot-1': '{"format":"EUROPA"}', 'eurolity-autosave': '{"format":"EUROLITY","rules":1}' })
  await page.goto('/')
  await page.locator('.menu-item', { hasText: 'Einstellungen' }).click()
  await page.getByRole('tab', { name: 'Spielstände' }).click()
  await expect(page.getByText(/liegen 2 alte Spielstände/)).toBeVisible()
  await page.getByRole('button', { name: 'Zurück' }).click()
  await page.locator('.menu-item', { hasText: 'Spielen' }).click()
  await expect(page.locator('.continue-card')).toHaveCount(0)
  await page.getByRole('button', { name: 'Zurück' }).click()
  await page.locator('.menu-item', { hasText: 'Einstellungen' }).click()
  await page.getByRole('tab', { name: 'Spielstände' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Alte Spielstände exportieren' }).click()
  expect((await download).suggestedFilename()).toBe('eurolity-alte-spielstaende.json')
})

test('Vollständige Partie mit 4 Delegationen (3D)', async ({ page }) => {
  await prepare(page, 'low')
  await startGame(page, 4)
  await pickStart(page)
  const ms = await playToEnd(page)
  await expect(page.getByText(/Sieg|gewonnen/).first()).toBeVisible()
  console.log('Partie 4 Delegationen (Browser, schnelle Bots):', Math.round(ms / 1000), 's')
})

test('Vollständige Partie mit 6 Delegationen (2D-Karte)', async ({ page }) => {
  await prepare(page, '2d')
  await startGame(page, 6)
  await pickStart(page)
  await playToEnd(page)
  await expect(page.locator('.podium li')).toHaveCount(6)
})

test('Speichern und Fortsetzen ohne doppelte Effekte', async ({ page }) => {
  await prepare(page, '2d')
  await startGame(page, 5)
  await pickStart(page)
  // Im Testmodus ?schnell bestätigt sich die Epochenkarte selbst
  await expect(page.locator('.question')).toBeVisible({ timeout: 15000 })
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('eurolity-autosave-4')!).state)
  await page.reload()
  await page.locator('.menu-item', { hasText: 'Spielen' }).click()
  await page.locator('.continue-card').getByRole('button', { name: 'Fortsetzen' }).click()
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('eurolity-autosave-4')!).state)
  expect(after.players.map((p: { stock: unknown }) => p.stock)).toEqual(before.players.map((p: { stock: unknown }) => p.stock))
  expect(after.clock.played).toBeGreaterThanOrEqual(before.clock.played)
  await expect(page.locator('.question')).toBeVisible()
})

test('Nichts läuft von selbst weiter: Epoche, Fragezeit ab Aufdecken, Kompass, Zug', async ({ page }) => {
  test.setTimeout(300000)
  await prepare(page, '2d', { 'eurolity-prefs': JSON.stringify({ music: 0, effects: 0, graphics: '2d', botSpeed: 'fast', reduceMotion: false }) })
  // Kompass fest auf einen Bonus (Entwicklungsparameter), damit der Zug sicher in die Aktionsphase kommt
  await page.goto('/?kompass=kapital')
  await page.locator('.menu-item', { hasText: 'Spielen' }).click()
  await page.getByRole('button', { name: /Gegen Computer/ }).click()
  await page.getByRole('button', { name: 'Partie starten' }).click()
  await pickStart(page)
  // Die Epochenkarte wartet auf „Epoche beginnen“, auch über mehrere Uhrsicherungen (alle 5 s) hinweg.
  const begin = page.getByRole('button', { name: 'Epoche beginnen' })
  await expect(begin).toBeVisible({ timeout: 15000 })
  const t1 = await page.getByTestId('time').textContent()
  await page.waitForTimeout(7000)
  await expect(begin).toBeVisible()
  expect(await page.getByTestId('time').textContent()).not.toBe(t1) // Stoppuhr zählt hoch
  await begin.click()
  // Zugbanner läuft vor der Frage (wenn die eigene Delegation beginnt)
  const firstBanner = await page.locator('.pres-banner.turnMine').isVisible()
  // Fragekarte: zuerst gezogen und gedreht, die Antwortzeit beginnt danach bei 30
  await expect(page.locator('.question')).toBeVisible()
  await expect(page.locator('.question.revealed')).toBeVisible({ timeout: 5000 })
  expect(Number(await page.locator('.countdown b').textContent())).toBeGreaterThanOrEqual(29)
  // Bis zum eigenen Kompass spielen
  const spin = page.getByRole('button', { name: 'Kompass drehen', exact: true })
  let banner = firstBanner
  const until1 = Date.now() + 150000
  while (Date.now() < until1 && !(await spin.isVisible())) {
    if (!banner && (await page.locator('.pres-banner.turnMine').isVisible())) banner = true
    if (await page.locator('.question button.answer:not([disabled])').first().isVisible().catch(() => false)) await page.keyboard.press('1')
    else if (await page.getByRole('button', { name: 'Weiter', exact: true }).isVisible()) await page.getByRole('button', { name: 'Weiter', exact: true }).click()
    else if (await page.getByRole('button', { name: 'Ablehnen', exact: true }).isVisible()) await page.getByRole('button', { name: 'Ablehnen', exact: true }).click() // Angebote warten auf den Menschen
    else if (await page.getByRole('button', { name: 'Verstanden', exact: true }).isVisible()) await page.getByRole('button', { name: 'Verstanden', exact: true }).click() // Raub/Sabotage warten auf Bestätigung
    else await page.waitForTimeout(300)
  }
  await expect(spin).toBeVisible()
  // Zugbeginn wurde groß angekündigt (Präsentationswarteschlange)
  expect(banner || (await page.locator('.pres-banner.turnMine').isVisible())).toBe(true)
  // keine automatische Drehung (früher nach 20 s)
  await page.waitForTimeout(22000)
  await expect(spin).toBeVisible()
  await spin.click()
  for (let i = 0; i < 40; i++) {
    // Das Ergebnis muss gesehen werden („Weiter“), erst dann ist „Zug beenden“ frei
    for (const name of ['Effekt ausführen', 'Verzichten', 'Verstanden', 'Weiter']) {
      const b = page.getByRole('button', { name, exact: true })
      if (await b.isVisible().catch(() => false)) await b.click().catch(() => undefined)
    }
    if (await page.getByRole('dialog', { name: 'Freie Wahl' }).isVisible().catch(() => false)) await page.getByRole('dialog').getByRole('button').first().click()
    if (await page.getByRole('button', { name: 'Zug beenden' }).isEnabled().catch(() => false)) break
    await page.waitForTimeout(250)
  }
  // kein automatisches Zugende (früher nach etwa 35–60 s)
  await expect(page.getByRole('button', { name: 'Zug beenden' })).toBeEnabled()
  await page.waitForTimeout(65000)
  await expect(page.getByRole('button', { name: 'Zug beenden' })).toBeEnabled()
})

test('Zugbeginn: erst das Banner, dann die Frage; Kompassfeld erst nach dem Stillstand', async ({ page }) => {
  test.setTimeout(240000)
  await prepare(page, '2d', { 'eurolity-prefs': JSON.stringify({ music: 0, effects: 0, graphics: '2d', botSpeed: 'fast', reduceMotion: false }) })
  await page.goto('/')
  await page.locator('.menu-item', { hasText: 'Spielen' }).click()
  await page.getByRole('button', { name: /Gegen Computer/ }).click()
  await page.getByRole('button', { name: 'Partie starten' }).click()
  await pickStart(page)
  await page.getByRole('button', { name: 'Epoche beginnen' }).click({ timeout: 15000 })
  const spin = page.getByRole('button', { name: 'Kompass drehen', exact: true })
  const first = await page.evaluate(() => [!!document.querySelector('.pres-banner.turnMine'), !!document.querySelector('.question')])
  if (first[0]) expect(first[1]).toBe(false)
  let bannerSeen = first[0]
  let pipChecked = false
  // Computerzüge laufen bewusst langsam (Banner, Fragenankündigung, Schritt für Schritt): nach Zeit begrenzen
  const until1 = Date.now() + 150000
  while (Date.now() < until1 && !(await spin.isVisible())) {
    // Während „Du bist am Zug“ läuft, ist noch keine Frage zu sehen
    // in einem Schritt prüfen, damit kein Wechsel zwischen zwei Abfragen fällt
    const both = await page.evaluate(() => [!!document.querySelector('.pres-banner.turnMine'), !!document.querySelector('.question')])
    if (both[0]) {
      bannerSeen = true
      expect(both[1]).toBe(false)
    }
    // Fremder Kompass: Feldname erst nach dem Stillstand
    if (!pipChecked && (await page.locator('.compass-pip:not(.done)').isVisible().catch(() => false))) {
      await expect(page.locator('.compass-pip')).toContainText('dreht')
      pipChecked = true
    }
    // Bestätigungsfenster liegen über allem: zuerst „Verstanden“
    if (await page.getByRole('button', { name: 'Verstanden', exact: true }).isVisible()) await page.getByRole('button', { name: 'Verstanden', exact: true }).click({ timeout: 3000 }).catch(() => undefined)
    else if (await page.locator('.question button.answer:not([disabled])').first().isVisible().catch(() => false)) await page.keyboard.press('1')
    else if (await page.getByRole('button', { name: 'Weiter', exact: true }).isVisible()) await page.getByRole('button', { name: 'Weiter', exact: true }).click({ timeout: 3000 }).catch(() => undefined)
    else if (await page.getByRole('button', { name: 'Ablehnen', exact: true }).isVisible()) await page.getByRole('button', { name: 'Ablehnen', exact: true }).click({ timeout: 3000 }).catch(() => undefined)
    else await page.waitForTimeout(50)
  }
  expect(bannerSeen).toBe(true)
  // pipChecked: nur wenn vor dem eigenen Zug eine fremde Delegation gedreht hat (hängt von der Zugreihenfolge ab)
  await spin.click()
  // Während der Drehung: keine Aktion möglich
  await expect(page.getByRole('button', { name: 'Zug beenden' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Bauen' })).toBeDisabled()
  // Während der Drehung: kein Ergebnis, kein Feldname im Bild
  await page.waitForTimeout(600)
  await expect(page.locator('.sector-result')).toHaveCount(0)
  await expect(page.getByText('Der Kompass dreht sich')).toBeVisible()
  await expect(page.getByRole('img', { name: 'Europakompass', exact: true })).toBeVisible()
  // Nach dem Stillstand erscheint das Ergebnis
  await expect(page.locator('.sector-result')).toBeVisible({ timeout: 15000 })
  await expect(page.getByRole('img', { name: /^Europakompass: / })).toBeVisible()
})

test('Tutorial startet mit Anleitung', async ({ page }) => {
  await prepare(page, '2d')
  await page.goto('/?schnell')
  await page.getByRole('button', { name: 'Tutorial' }).click()
  const guide = page.getByTestId('tutorial')
  await expect(guide).toContainText('Schritt 1 von 10')
  await guide.getByRole('button', { name: 'Weiter' }).click()
  await expect(guide).toContainText('Starthauptstadt')
  // Aufgaben lassen sich nicht überspringen: kein „Weiter“, nur der Hinweis
  await expect(guide.getByRole('button', { name: 'Weiter' })).toHaveCount(0)
  await expect(guide).toContainText('Geht weiter, sobald du es erledigt hast.')
  await pickStart(page)
  await expect(guide).toContainText('Geschichtsfrage')
  await expect(guide.getByRole('button', { name: 'Weiter' })).toHaveCount(0)
})

test('Aussetzen: Ergebnis bleibt stehen, erst „Verstanden – Zug beenden“ gibt den Zug weiter', async ({ page }) => {
  test.setTimeout(240000)
  await prepare(page, '2d', { 'eurolity-prefs': JSON.stringify({ music: 0, effects: 0, graphics: '2d', botSpeed: 'fast', reduceMotion: false }) })
  // Entwicklungsparameter: der Kompass des Menschen zeigt immer „Aussetzen“
  await page.goto('/?kompass=aussetzen')
  await page.locator('.menu-item', { hasText: 'Spielen' }).click()
  await page.getByRole('button', { name: /Gegen Computer/ }).click()
  await page.getByRole('button', { name: 'Partie starten' }).click()
  await pickStart(page)
  await page.getByRole('button', { name: 'Epoche beginnen' }).click({ timeout: 15000 })
  const spin = page.getByRole('button', { name: 'Kompass drehen', exact: true })
  const until1 = Date.now() + 150000
  while (Date.now() < until1 && !(await spin.isVisible())) {
    if (await page.locator('.question button.answer:not([disabled])').first().isVisible().catch(() => false)) await page.keyboard.press('1')
    else if (await page.getByRole('button', { name: 'Weiter', exact: true }).isVisible()) await page.getByRole('button', { name: 'Weiter', exact: true }).click({ timeout: 3000 }).catch(() => undefined)
    else if (await page.getByRole('button', { name: 'Verstanden', exact: true }).isVisible()) await page.getByRole('button', { name: 'Verstanden', exact: true }).click({ timeout: 3000 }).catch(() => undefined)
    else if (await page.getByRole('button', { name: 'Ablehnen', exact: true }).isVisible()) await page.getByRole('button', { name: 'Ablehnen', exact: true }).click({ timeout: 3000 }).catch(() => undefined)
    else await page.waitForTimeout(100)
  }
  await spin.click()
  // Während der Drehung ist nichts möglich, und am Zug bleibt „Du“
  await expect(page.getByRole('button', { name: 'Zug beenden' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Bauen' })).toBeDisabled()
  const done = page.getByRole('button', { name: 'Verstanden – Zug beenden' })
  await expect(done).toBeVisible({ timeout: 15000 })
  // Das Ergebnis wartet, auch nach einigen Sekunden
  await page.waitForTimeout(4000)
  await expect(done).toBeVisible()
  await expect(page.getByTestId('active')).toContainText('Du')
  await done.click()
  await expect(page.getByTestId('active')).not.toContainText('Du', { timeout: 10000 })
})

/**
 * Gemessene Spieldauer in Echtzeit (normale Bot-Geschwindigkeit).
 * Der „Mensch“ antwortet nach 10 s und nutzt seine Aktionsphase 20 s lang.
 * Start: DAUER=4 npx playwright test -c playwright.local.config.ts -g "Gemessene"
 */
test('Gemessene Spieldauer', async ({ page }) => {
  test.skip(!process.env.DAUER, 'nur auf Anforderung (dauert etwa 15–25 Minuten)')
  test.setTimeout(40 * 60 * 1000)
  const players = Number(process.env.DAUER)
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('prepared')) {
      localStorage.clear()
      localStorage.setItem('eurolity-prefs', JSON.stringify({ music: 0, effects: 0, graphics: '2d', botSpeed: 'normal', reduceMotion: false }))
      sessionStorage.setItem('prepared', '1')
    }
  })
  await page.goto('/')
  await page.locator('.menu-item', { hasText: 'Spielen' }).click()
  await page.getByRole('button', { name: /Gegen Computer/ }).click()
  await page.locator('fieldset', { hasText: 'Delegationen' }).getByRole('button').nth(players - 4).click()
  await page.getByRole('button', { name: 'Partie starten' }).click()
  const t0 = Date.now()
  await pickStart(page)
  let n = 0
  while (!(await page.getByRole('button', { name: 'Neue Partie' }).isVisible())) {
    if (await page.locator('.question button.answer:not([disabled])').first().isVisible().catch(() => false)) {
      await page.waitForTimeout(10000)
      await page.keyboard.press(String(1 + (n++ % 4)))
      continue
    }
    const b = async (name: string) => {
      const x = page.getByRole('button', { name, exact: true })
      if ((await x.count()) && (await x.first().isVisible()) && (await x.first().isEnabled())) {
        await x.first().click({ timeout: 2000 }).catch(() => undefined)
        return true
      }
      return false
    }
    if ((await b('Epoche beginnen')) || (await b('Kompass drehen')) || (await b('Effekt ausführen')) || (await b('Verzichten')) || (await b('Ablehnen'))) continue
    if (await page.getByRole('dialog', { name: 'Freie Wahl' }).isVisible().catch(() => false)) {
      await page.getByRole('dialog').getByRole('button').first().click()
      continue
    }
    if (await b('Weiter')) continue
    const dialogOpen = await page.locator('.dialog-layer').isVisible().catch(() => false)
    if (!dialogOpen && (await page.getByRole('button', { name: 'Zug beenden' }).isEnabled().catch(() => false))) {
      await page.waitForTimeout(20000)
      await b('Zug beenden')
      continue
    }
    await page.waitForTimeout(250)
  }
  const wall = (Date.now() - t0) / 1000
  const played = await page.evaluate(() => JSON.parse(localStorage.getItem('eurolity-autosave-4')!).state.clock.played)
  console.log(`DAUER ${players} Delegationen: Echtzeit ${(wall / 60).toFixed(1)} min, Stoppuhr ${(played / 60).toFixed(1)} min`)
  // Kein Limit mehr: Stoppuhr und Echtzeit sollen übereinstimmen
  expect(Math.abs(played - wall)).toBeLessThan(30)
})

test('Territorien: Startstadt erzeugt ein Gebiet, „Besitz anzeigen“ schaltet die Darstellung', async ({ page }) => {
  await prepare(page, '2d')
  await startGame(page)
  await pickStart(page)
  const terr = page.getByTestId('territory').locator('g')
  await expect(terr.first()).toBeAttached({ timeout: 15000 })
  expect(await terr.count()).toBeGreaterThan(1)
  const toggle = page.getByRole('button', { name: /^Besitz anzeigen: Gebiete/ })
  // Dialoge (Epoche, Frage) können über der Karte liegen; der Umschalter selbst wird direkt ausgelöst.
  await toggle.dispatchEvent('click')
  await expect(page.getByRole('button', { name: /^Besitz anzeigen: Eigene hervorheben/ })).toBeVisible()
  await page.getByRole('button', { name: /^Besitz anzeigen: Eigene hervorheben/ }).dispatchEvent('click')
  await expect(page.getByRole('button', { name: /^Besitz anzeigen: Nur Grenzen/ })).toBeVisible()
  // Nur Grenzen: keine Füllflächen mehr
  await expect(page.getByTestId('territory').locator('path[opacity="0.22"], path[opacity="0.32"]')).toHaveCount(0)
})

test('1.0: Meldungen in der Bildmitte, Handeln nur im eigenen Zug, Dock und Frage ohne Kleintext', async ({ page }) => {
  test.setTimeout(240000)
  await prepare(page, '2d', { 'eurolity-prefs': JSON.stringify({ music: 0, effects: 0, graphics: '2d', botSpeed: 'fast', reduceMotion: false }) })
  // Entwicklungsparameter: der eigene Kompass zeigt immer den Kapitalbonus (kein Ziel zu wählen)
  await page.goto('/?kompass=kapital')
  await page.locator('.menu-item', { hasText: 'Spielen' }).click()
  await page.getByRole('button', { name: /Gegen Computer/ }).click()
  await page.getByRole('button', { name: 'Partie starten' }).click()
  await pickStart(page)
  await page.getByRole('button', { name: 'Epoche beginnen' }).click({ timeout: 15000 })
  // Im Dock gibt es nur noch die Chronik als Werkzeug (Spielregeln und Pause stehen im Menü oben rechts)
  await expect(page.locator('.dock .tools button')).toHaveCount(1)
  await expect(page.locator('.dock .tools button')).toHaveAttribute('aria-label', 'Chronik')
  const vp = page.viewportSize()!
  let bannerChecked = false
  let foreignChecked = false
  let questionChecked = false
  const until = Date.now() + 150000
  const spin = page.getByRole('button', { name: 'Kompass drehen', exact: true })
  const endTurn = page.getByRole('button', { name: 'Zug beenden' })
  while (Date.now() < until && !(bannerChecked && foreignChecked && questionChecked)) {
    // Meldungskarte: in der Mitte des Bildschirms
    const box = await page.locator('.pres-banner-card').boundingBox().catch(() => null)
    if (box) {
      expect(Math.abs(box.x + box.width / 2 - vp.width / 2)).toBeLessThan(vp.width * 0.08)
      expect(Math.abs(box.y + box.height / 2 - vp.height / 2)).toBeLessThan(vp.height * 0.15)
      bannerChecked = true
    }
    // Fremder Zug: Handeln und Investieren gesperrt
    const active = (await page.getByTestId('active').textContent().catch(() => '')) ?? ''
    if (!foreignChecked && active && !active.includes('Du') && !(await page.locator('.dialog-layer').isVisible().catch(() => false))) {
      await expect(page.getByRole('button', { name: 'Handeln' })).toBeDisabled()
      await expect(page.getByRole('button', { name: 'Investieren' })).toBeDisabled()
      foreignChecked = true
    }
    // Geschichtsfrage: keine Zusatzzeilen zur Belohnung und zu den richtigen Antworten (nur noch die Farbmarken)
    if (await page.locator('.question').isVisible().catch(() => false)) {
      await expect(page.locator('.question')).not.toContainText('Richtige Antwort:')
      await expect(page.locator('.question')).not.toContainText(/Richtig: \S/)
      questionChecked = true
    }
    if (await page.getByRole('button', { name: 'Verstanden', exact: true }).isVisible()) await page.getByRole('button', { name: 'Verstanden', exact: true }).click({ timeout: 3000 }).catch(() => undefined)
    else if (await page.locator('.question button.answer:not([disabled])').first().isVisible().catch(() => false)) await page.keyboard.press('1')
    else if (await page.getByRole('button', { name: 'Weiter', exact: true }).isVisible()) await page.getByRole('button', { name: 'Weiter', exact: true }).click({ timeout: 3000 }).catch(() => undefined)
    else if (await page.getByRole('button', { name: 'Ablehnen', exact: true }).isVisible()) await page.getByRole('button', { name: 'Ablehnen', exact: true }).click({ timeout: 3000 }).catch(() => undefined)
    // Eigener Zug (falls die eigene Delegation beginnt): drehen, Zug beenden, damit fremde Züge folgen
    else if (await spin.isVisible().catch(() => false)) await spin.click({ timeout: 3000 }).catch(() => undefined)
    else if (!(await page.locator('.dialog-layer').isVisible().catch(() => false)) && (await endTurn.isEnabled().catch(() => false))) await endTurn.click({ timeout: 3000 }).catch(() => undefined)
    else await page.waitForTimeout(50)
  }
  expect(bannerChecked).toBe(true)
  expect(questionChecked).toBe(true)
  expect(foreignChecked).toBe(true)
})

test('1.0: Sehenswürdigkeiten nach Ländern, mit Suche', async ({ page }) => {
  await prepare(page, '2d')
  await page.goto('/?schnell')
  await page.locator('.menu-item', { hasText: 'Geschichte entdecken' }).click()
  await page.getByRole('tab', { name: 'Sehenswürdigkeiten' }).click()
  const countries = page.getByTestId('lmk-country')
  await expect(countries).toHaveCount(31)
  await expect(countries.first().locator('h2')).toHaveText('Belarus')
  await page.getByRole('searchbox', { name: 'Suchen' }).fill('Eiffel')
  await expect(page.locator('.lmk-total')).toContainText('1 Bauwerk · 1 Land')
  await expect(countries).toHaveCount(1)
  await expect(countries.first().locator('h2')).toHaveText('Frankreich')
  await countries.first().locator('.lmk-head').first().click()
  await expect(countries.first().locator('.lmk-body')).toBeVisible()
})

test('1.0.1: Am Tisch steht über dem Kompass, wer dreht, und danach das Ergebnis', async ({ page }) => {
  test.setTimeout(240000)
  await prepare(page, 'low', { 'eurolity-prefs': JSON.stringify({ music: 0, effects: 0, graphics: 'low', botSpeed: 'fast', reduceMotion: false }) })
  await page.goto('/?kompass=kapital')
  await page.locator('.menu-item', { hasText: 'Spielen' }).click()
  await page.getByRole('button', { name: /Gegen Computer/ }).click()
  await page.getByRole('button', { name: 'Partie starten' }).click()
  await pickStart(page)
  await page.getByRole('button', { name: 'Epoche beginnen' }).click({ timeout: 15000 })
  const caption = page.locator('.compass-anchor .spin-caption')
  const spin = page.getByRole('button', { name: 'Kompass drehen', exact: true })
  const endTurn = page.getByRole('button', { name: 'Zug beenden', exact: true })
  const vp = page.viewportSize()!
  let spinning = false
  let result = false
  const until = Date.now() + 180000
  while (Date.now() < until && !(spinning && result)) {
    if (await caption.isVisible().catch(() => false)) {
      const text = (await caption.textContent().catch(() => '')) ?? ''
      const box = await caption.boundingBox().catch(() => null)
      if (box) {
        // ganz im Bild
        expect(box.x).toBeGreaterThanOrEqual(0)
        expect(box.y).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width).toBeLessThanOrEqual(vp.width)
      }
      if (/dreht/.test(text)) spinning = true
      if (/:/.test(text) && spinning) result = true
      await page.waitForTimeout(30)
      continue
    }
    if (await page.getByRole('button', { name: 'Verstanden', exact: true }).isVisible()) await page.getByRole('button', { name: 'Verstanden', exact: true }).click({ timeout: 3000 }).catch(() => undefined)
    else if (await page.locator('.question button.answer:not([disabled])').first().isVisible().catch(() => false)) await page.keyboard.press('1')
    else if (await page.getByRole('button', { name: 'Weiter', exact: true }).isVisible()) await page.getByRole('button', { name: 'Weiter', exact: true }).click({ timeout: 3000 }).catch(() => undefined)
    else if (await page.getByRole('button', { name: 'Ablehnen', exact: true }).isVisible()) await page.getByRole('button', { name: 'Ablehnen', exact: true }).click({ timeout: 3000 }).catch(() => undefined)
    else if (await spin.isVisible().catch(() => false)) await spin.click({ timeout: 3000 }).catch(() => undefined)
    else if (!(await page.locator('.dialog-layer').isVisible().catch(() => false)) && (await endTurn.isEnabled().catch(() => false))) await endTurn.click({ timeout: 3000 }).catch(() => undefined)
    else await page.waitForTimeout(50)
  }
  expect(spinning).toBe(true)
  expect(result).toBe(true)
  // Die alte Tafel im Raum gibt es nicht mehr; die Beschriftung ist HTML über dem Bild
  await expect(page.locator('.compass-anchor')).toHaveCount(1)
})
