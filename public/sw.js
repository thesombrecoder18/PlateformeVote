const cacheName = 'plateformevote-offline-v1'
const offlinePages = { fr: '/offline-fr.html', en: '/offline-en.html' }

self.addEventListener('install', (event) => {
  const pages = Object.values(offlinePages).map(
    (path) => new Request(path, { credentials: 'omit', cache: 'reload', redirect: 'error' }),
  )
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(pages)))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(
        names
          .filter((name) => name.startsWith('plateformevote-offline-') && name !== cacheName)
          .map((name) => caches.delete(name)),
      )
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (
    request.method !== 'GET' ||
    request.mode !== 'navigate' ||
    url.origin !== self.location.origin
  )
    return

  event.respondWith(
    fetch(request, { cache: 'no-store' }).catch(async () => {
      const language = url.pathname.split('/')[1] === 'en' ? 'en' : 'fr'
      const cache = await caches.open(cacheName)
      return (await cache.match(offlinePages[language])) || Response.error()
    }),
  )
})
