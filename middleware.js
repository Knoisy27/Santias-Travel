import { next } from '@vercel/functions';

// santiastravel.cloud redirige a santiastravel.com (ver "redirects" en vercel.json), salvo los
// archivos del service worker. Quien visitó .cloud antes tiene un service worker viejo que sirve
// la app antigua desde su caché y nunca ve la redirección. Aquí, solo en .cloud:
// - /ngsw.json responde 404: el service worker de Angular borra sus cachés y se desinstala.
// - /ngsw-worker.js entrega un worker de limpieza: se desinstala, borra cachés y lleva a .com.
export const config = { matcher: ['/ngsw-worker.js', '/ngsw.json'] };

const DOMINIO_PRINCIPAL = 'https://santiastravel.com';
const ES_CLOUD = /^(www\.)?santiastravel\.cloud$/;

const WORKER_LIMPIEZA = `
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await self.clients.claim();
    await self.registration.unregister();
    for (const nombre of await caches.keys()) await caches.delete(nombre);
    for (const cliente of await self.clients.matchAll({ type: 'window' })) {
      const url = new URL(cliente.url);
      cliente.navigate('${DOMINIO_PRINCIPAL}' + url.pathname + url.search).catch(() => {});
    }
  })());
});
`;

export default function middleware(request) {
  const url = new URL(request.url);
  if (!ES_CLOUD.test(url.hostname)) {
    return next();
  }
  const sinCache = { 'Cache-Control': 'no-store' };
  if (url.pathname === '/ngsw.json') {
    return new Response('Not found', { status: 404, headers: sinCache });
  }
  return new Response(WORKER_LIMPIEZA, {
    headers: { ...sinCache, 'Content-Type': 'application/javascript; charset=utf-8' },
  });
}
