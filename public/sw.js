/* Lightweight offline shell for Tamanho do Carro (GitHub Pages subpath-safe). */
/* eslint-disable no-restricted-globals */
const CACHE_NAME = 'tamanho-do-carro-v1'

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './icon-maskable.svg',
  './favicon.svg',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
      .catch(() => {
        /* Shell may partially fail on first deploy — activate anyway. */
        return self.skipWaiting()
      }),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

/**
 * Resolve a same-origin request against the service worker scope so relative
 * paths keep working under /tamanho-do-carro/ on GitHub Pages.
 */
function sameOrigin(url) {
  return url.origin === self.location.origin
}

function isHtmlNavigation(request) {
  if (request.mode === 'navigate') return true
  const accept = request.headers.get('accept') || ''
  return request.destination === 'document' || accept.includes('text/html')
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  let url
  try {
    url = new URL(request.url)
  } catch {
    return
  }

  // Never intercept cross-origin traffic (e.g. Wikipedia API / fonts CDN).
  if (!sameOrigin(url)) return

  if (isHtmlNavigation(request)) {
    event.respondWith(networkFirstHtml(request))
    return
  }

  event.respondWith(staleWhileRevalidate(request))
})

async function networkFirstHtml(request) {
  try {
    const response = await fetch(request)
    if (response && response.ok) {
      const cache = await caches.open(CACHE_NAME)
      // Prefer a stable offline fallback entry.
      cache.put('./index.html', response.clone()).catch(() => {})
    }
    return response
  } catch {
    const cache = await caches.open(CACHE_NAME)
    const offline =
      (await cache.match('./index.html')) ||
      (await cache.match('./')) ||
      (await cache.match(request))
    if (offline) return offline
    return new Response('Offline', {
      status: 503,
      statusText: 'Offline',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE_NAME)
  const cached = await cache.match(request)

  const networkPromise = fetch(request)
    .then((response) => {
      if (response && response.ok) {
        cache.put(request, response.clone()).catch(() => {})
      }
      return response
    })
    .catch(() => cached)

  return cached || networkPromise
}
