/**
 * Erzeugt die Kurzregeln als PDF: `npm run regeln-pdf` → public/eurolity-spielregeln.pdf
 * Startet einen Vite-Entwicklungsserver, öffnet `?druck=regeln` in Chrome/Chromium (Playwright) und druckt A4.
 * Die Bilder in public/regeln/ sind Bildschirmfotos aus `BILDER=1 npx playwright test screenshots`.
 */
import { chromium } from '@playwright/test'
import { createServer } from 'vite'

const out = 'public/eurolity-spielregeln.pdf'
const server = await createServer({ server: { port: 5299, strictPort: false }, logLevel: 'warn' })
await server.listen()
const url = server.resolvedUrls?.local[0] ?? 'http://localhost:5299/'
const browser = await chromium.launch({ channel: process.env.EUROLITY_BROWSER === 'chromium' ? undefined : 'chrome' }).catch(() => chromium.launch())
try {
  const page = await browser.newPage()
  await page.goto(url + '?druck=regeln', { waitUntil: 'networkidle' })
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => (i.onload = i.onerror = r)))))
  })
  const pages = await page.locator('.print-page').count()
  await page.pdf({ path: out, format: 'A4', printBackground: true, preferCSSPageSize: true })
  console.log(`${out}: ${pages} Seiten`)
} finally {
  await browser.close()
  await server.close()
}
