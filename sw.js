/* =========================================================
   FaunaLog — Service Worker (Suporte Offline Completo PWA)
   ========================================================= */

const CACHE_NAME = 'faunalog-shell-v20';
const RUNTIME_CACHE = 'faunalog-runtime-v20';

const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './js/seed.js',
  './js/db.js',
  './js/species.js',
  './js/map.js',
  './js/app.js',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/splash-art.jpg',
  './assets/onca-pintada.jpg',
  './assets/arara-azul.jpg',
  './assets/baleia-jubarte.jpg',
  './assets/tucano-toco.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME && key !== RUNTIME_CACHE)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Nunca fazer cache de /.well-known/ (verificação Digital Asset Links do Android)
  if (url.pathname.startsWith('/.well-known/')) {
    return;
  }

  // Navegações HTML: tenta rede primeiro para pegar atualizações e cai no cache offline
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put('./index.html', clone));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Arquivos locais do app: Stale-While-Revalidate (carrega instantâneo offline e atualiza em segundo plano no iOS/Web!)
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const netFetch = fetch(req)
          .then((res) => {
            if (res && res.status === 200) {
              const clone = res.clone();
              caches.open(RUNTIME_CACHE).then((c) => c.put(req, clone));
            }
            return res;
          })
          .catch(() => cached);
        return cached || netFetch;
      })
    );
    return;
  }

  // Recursos externos (Leaflet CDN, fontes): Stale-While-Revalidate leve
  if (
    url.hostname.includes('unpkg.com') ||
    url.hostname.includes('fonts.googleapis.com') ||
    url.hostname.includes('fonts.gstatic.com')
  ) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const netFetch = fetch(req)
          .then((res) => {
            if (res && res.status === 200) {
              const clone = res.clone();
              caches.open(RUNTIME_CACHE).then((c) => c.put(req, clone));
            }
            return res;
          })
          .catch(() => cached);
        return cached || netFetch;
      })
    );
  }
});
