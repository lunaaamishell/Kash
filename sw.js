/* Guarda la app completa para abrirla sin internet. Al cambiar cualquier archivo hay que cambiar VERSION. */
const VERSION = 'kash-26';
const ARCHIVOS = ['./', 'manifest.json', 'datos.js', 'local.js', 'conexion.js', 'nube.js', 'marca.js', 'archivos.js', 'pantallas.js', 'recargas.js', 'ganancias.js', 'productos.js', 'llegadas.js', 'fotos.js', 'extra.js', 'codigos.js', 'jszip.min.js', 'zxing.min.js', 'jsbarcode.min.js', 'qrcode.js', 'supabase.js', 'archivo.woff2', 'icono-180.png', 'icono-192.png', 'icono-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(u => new Request(u, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('kash-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'actualizar') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;
  if (r.mode === 'navigate') return e.respondWith(caches.match('./', { cacheName: VERSION }).then(x => x || fetch(r)));
  e.respondWith(caches.match(r, { cacheName: VERSION, ignoreSearch: true }).then(x => x || fetch(r)));
});
