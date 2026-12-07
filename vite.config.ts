import { defineConfig } from 'vite'
export default defineConfig({
  esbuild: { jsx: 'automatic' },
  server: { host: '127.0.0.1' },
  // Der Online-Code wird erst bei Bedarf geladen; ohne Vorab-Optimierung lädt der Entwicklungsserver beim ersten Öffnen neu.
  optimizeDeps: { include: ['@supabase/supabase-js'] },
  preview: { host: '127.0.0.1' },
})
