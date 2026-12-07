/**
 * Online-Modus im Browser über die lokale Datenschicht (?netz=lokal): zwei Seiten im selben Browserkontext
 * teilen localStorage und BroadcastChannel, haben aber je Tab eine eigene Kennung (sessionStorage).
 * Supabase selbst wird hier nicht angesprochen (siehe tests/supabase.test.ts).
 *
 * Mit `NETZ=echt` läuft derselbe Test gegen das in `.env.local` eingetragene Supabase-Projekt
 * (jeder Tab meldet sich anonym an; zwei neue anonyme Nutzer je Lauf).
 */
import { expect, test, type Page } from '@playwright/test'

const ECHT = process.env.NETZ === 'echt'

async function prepare(page: Page, name: string) {
  await page.addInitScript((n) => {
    if (!sessionStorage.getItem('prepared')) {
      localStorage.setItem('eurolity-prefs', JSON.stringify({ music: 0, effects: 0, graphics: '2d', botSpeed: 'fast', reduceMotion: true }))
      localStorage.setItem('eurolity-setup', JSON.stringify({ name: n, color: 'blau', avatar: 3, players: 4, difficulty: 'normal' }))
      sessionStorage.setItem('prepared', '1')
    }
  }, name)
}

test('Online: Raum erstellen, beitreten, bereit, starten, Frage für beide, Trennung wird angezeigt', async ({ browser }) => {
  test.setTimeout(120000)
  const ctx = await browser.newContext()
  const host = await ctx.newPage()
  await prepare(host, 'Hana')
  await host.goto(ECHT ? '/' : '/?netz=lokal')
  await host.locator('.menu-item', { hasText: 'Spielen' }).click()
  await host.getByRole('button', { name: /Mit Freunden/ }).click()
  await host.getByRole('button', { name: /Spiel erstellen/ }).click()
  const codeLabel = await host.locator('.room-code').getAttribute('aria-label')
  const code = codeLabel!.replace('Raum-Code ', '').replace(/ /g, '')
  expect(code).toMatch(/^[A-Z2-9]{6}$/)
  await expect(host.locator('svg.qr')).toBeVisible()
  // Start ohne Gäste wäre möglich; mit Gast erst, wenn er bereit ist
  await expect(host.locator('.seat-list li')).toHaveCount(4)

  // Gast tritt über den Beitrittslink bei (wie nach dem Scannen des QR-Codes)
  const guest = await ctx.newPage()
  await prepare(guest, 'Ben')
  await guest.goto(`/?join=${code}${ECHT ? '' : '&netz=lokal'}`)
  await expect(guest.getByText(/Raum von Hana/)).toBeVisible({ timeout: ECHT ? 20000 : 6000 })
  await guest.getByRole('button', { name: 'Beitreten', exact: true }).click()
  await expect(guest.getByRole('button', { name: 'Ich bin bereit' })).toBeVisible()

  await expect(host.locator('.seat-list li', { hasText: 'Ben' })).toContainText('Wählt noch')
  await expect(host.getByRole('button', { name: 'Partie starten' })).toBeDisabled()
  // Farbe: Ben wollte Blau wie Hana, bekommt automatisch eine andere
  await expect(guest.getByText(/Wunschfarbe ist vergeben/)).toBeVisible()
  await guest.getByRole('button', { name: 'Ich bin bereit' }).click()
  await expect(host.locator('.seat-list li', { hasText: 'Ben' })).toContainText('Bereit')
  await host.getByRole('button', { name: 'Partie starten' }).click()

  // Beide sind in der Partie; der Gast (Platz 2) sieht „Du“ für sich
  await expect(host.locator('.topbar')).toBeVisible()
  await expect(guest.locator('.topbar')).toBeVisible()
  await expect(guest.locator('.pl.me')).toContainText('Du')
  await expect(host.locator('.pl.me')).toContainText('Du')

  // Startstädte: Wer am Zug ist, wählt (Reihenfolge ausgelost; Computer wählen selbst)
  const picked = new Set<Page>()
  const t0 = Date.now()
  while (picked.size < 2 && Date.now() - t0 < 30000) {
    for (const page of [host, guest]) {
      if (picked.has(page)) continue
      if (await page.getByText('Wähle deine Starthauptstadt.').isVisible().catch(() => false)) {
        await page.locator('.b2-city.target').first().dispatchEvent('click')
        await page.getByRole('button', { name: 'Hier starten' }).click()
        picked.add(page)
      }
    }
    await host.waitForTimeout(200)
  }
  expect(picked.size).toBe(2)

  // Epoche: Erst wenn beide bestätigt haben (oder nach Ablauf), geht es weiter
  await host.getByRole('button', { name: 'Epoche beginnen' }).click()
  await expect(host.getByRole('button', { name: /Warte auf die anderen/ })).toBeDisabled()
  await guest.getByRole('button', { name: 'Epoche beginnen' }).click()

  // Die Frage erscheint bei beiden; die Antwort des Gastes bleibt beim Gastgeber verdeckt
  await expect(host.locator('.question')).toBeVisible({ timeout: 20000 })
  await expect(guest.locator('.question')).toBeVisible({ timeout: 20000 })
  await expect(guest.locator('.question button.answer:not([disabled])').first()).toBeVisible()
  await guest.locator('.question button.answer').nth(2).click()
  await expect(guest.locator('.question button.answer.chosen')).toHaveCount(1)
  await expect(host.locator('.who', { hasText: 'Ben' })).toHaveClass(/done/)
  await host.locator('.question button.answer').first().click()
  await expect(host.getByText('Auflösung')).toBeVisible({ timeout: 10000 })
  await expect(guest.getByText('Auflösung')).toBeVisible({ timeout: 10000 })

  // Gast schließt den Tab: Der Gastgeber zeigt die Wartezeit an
  await guest.close({ runBeforeUnload: true })
  await expect(host.locator('.net-banner.wait')).toContainText(/Ben hat die Verbindung verloren/, { timeout: 20000 })
  await ctx.close()
})
