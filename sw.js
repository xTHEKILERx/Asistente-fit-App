​const CACHE_NAME = 'pwa-static-v1';
const API_CACHE_NAME = 'pwa-api-v1';
​// Archivos estáticos críticos para precachear durante la instalación
const STATIC_ASSETS = [
'/',
'/index.html',
'/styles.css',
'/app.js',
'/manifest.json',
'/offline.html',
'/icons/icon-192x192.png',
'/icons/icon-512x512.png'
];
​// 1. Instalación: precacheo de recursos estáticos
self.addEventListener('install', (event) => {
event.waitUntil(
caches.open(CACHE_NAME)
.then((cache) => cache.addAll(STATIC_ASSETS))
.then(() => self.skipWaiting())
);
});
​// 2. Activación: limpieza de cachés antiguos
self.addEventListener('activate', (event) => {
const allowedCaches = [CACHE_NAME, API_CACHE_NAME];
event.waitUntil(
caches.keys()
.then((cacheNames) =>
Promise.all(
cacheNames.map((name) => {
if (!allowedCaches.includes(name)) {
return caches.delete(name);
}
})
)
)
.then(() => self.clients.claim())
);
});
​// 3. Intercepción de peticiones (fetch)
self.addEventListener('fetch', (event) => {
const { request } = event;
const url = new URL(request.url);
​// Ignorar peticiones que no sean GET o de otros protocolos (ej. chrome-extension)
if (request.method !== 'GET' || !url.protocol.startsWith('http')) {
return;
}
​// Estrategia Network-First para llamadas API
if (url.pathname.startsWith('/api/')) {
event.respondWith(networkFirst(request));
return;
}
​// Estrategia Cache-First para recursos estáticos
event.respondWith(cacheFirst(request));
});
​// Cache-First: responde desde caché; si no existe, va a la red y guarda copia
async function cacheFirst(request) {
const cachedResponse = await caches.match(request);
if (cachedResponse) {
return cachedResponse;
}
​try {
const networkResponse = await fetch(request);
if (networkResponse && networkResponse.ok) {
const cache = await caches.open(CACHE_NAME);
cache.put(request, networkResponse.clone());
}
return networkResponse;
} catch (error) {
// Si es una navegación HTML y falla la red, mostrar página offline
if (request.mode === 'navigate') {
return caches.match('/offline.html');
}
return new Response('Recurso no disponible sin conexión.', {
status: 503,
headers: { 'Content-Type': 'text/plain; charset=utf-8' }
});
}
}
​// Network-First: intenta la red primero; si falla, recurre al caché
async function networkFirst(request) {
try {
const networkResponse = await fetch(request);
if (networkResponse && networkResponse.ok) {
const cache = await caches.open(API_CACHE_NAME);
cache.put(request, networkResponse.clone());
}
return networkResponse;
} catch (error) {
const cachedResponse = await caches.match(request);
if (cachedResponse) {
return cachedResponse;
}
return new Response(
JSON.stringify({ error: 'Sin conexión y sin datos en caché.' }),
{
status: 503,
headers: { 'Content-Type': 'application/json; charset=utf-8' }
}
);
}
}
