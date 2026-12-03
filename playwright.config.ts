import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests/browser',
  timeout: 150000,
  expect: { timeout: 6000 },
  workers: 1,
  reporter: 'list',
  use: {
    actionTimeout: 7000,
    channel: process.env.EUROPA_BROWSER === 'chromium' ? undefined : 'chrome',
    baseURL: 'http://127.0.0.1:5187',
    viewport: { width: 1366, height: 768 },
    headless: true,
  },
  webServer: [
    {
      command: 'npm run dev -- --port 5187 --strictPort',
      url: 'http://127.0.0.1:5187',
      reuseExistingServer: true,
    },
    {
      command: 'npm run preview -- --port 5188 --strictPort',
      url: 'http://127.0.0.1:5188',
      reuseExistingServer: true,
    },
  ],
})
