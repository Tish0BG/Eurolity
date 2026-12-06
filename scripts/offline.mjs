// Build the local, revisioned precache from the exact files of this release.
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
async function list(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const groups = await Promise.all(
    entries.map((e) =>
      e.isDirectory() ? list(dir + '/' + e.name) : dir + '/' + e.name
    )
  )
  return groups.flat()
}
// Bilder der Druckansicht (nur für das Regel-PDF) nicht vorab laden
const names = (await list('dist')).filter((p) => !p.endsWith('/sw.js') && !p.startsWith('dist/regeln/')).sort()
const hash = createHash('sha256')
for (const path of names) {
  hash.update(path)
  hash.update(await readFile(path))
}
const cache = 'eurolity-' + hash.digest('hex').slice(0, 14)
const assets = names.map((p) => p.slice(4))
await writeFile(
  'dist/sw.js',
  `const CACHE = ${JSON.stringify(cache)}
const FILES = ${JSON.stringify(assets)}
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)))
})
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('eurolity-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return
  event.respondWith(caches.open(CACHE).then(async cache => {
    const saved = await cache.match(request.mode === 'navigate' ? '/index.html' : request)
    return saved || fetch(request)
  }))
})
`
)
console.log(
  assets.length + ' lokale Anwendungsdateien für Offline-Partien vorbereitet.'
)
