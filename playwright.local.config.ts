import { defineConfig } from '@playwright/test'
import base from './playwright.config'
/** Lokale Prüfung gegen einen bereits laufenden Entwicklungsserver (PORT, Standard 5199). */
export default defineConfig({
  ...base,
  use: { ...base.use, baseURL: 'http://127.0.0.1:' + (process.env.PORT ?? '5199') },
  webServer: undefined,
})
