import { test, expect } from '@playwright/test'
test('Produktionsbuild öffnet Archiv und Lernpartie nach Offline-Neuladen', async ({
  page,
  context,
}) => {
  await page.goto('http://127.0.0.1:5188/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true)
  await context.setOffline(true)
  await page.reload()
  await page
    .getByRole('button', { name: /Geschichte entdecken/ })
    .first()
    .click()
  await expect(page.locator('.archive-index button').first()).toBeVisible()
  await page.getByRole('button', { name: 'Schließen', exact: true }).click()
  await page.getByRole('button', { name: /Spielen lernen/ }).click()
  await expect(page.getByText('Lernschritt 1 von 8')).toBeVisible()
})
