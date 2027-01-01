// A release gets its own cache. The previous worker keeps serving its tabs
// until they close, so an upgrade cannot mix old HTML with new chunks.
const prefix = 'trackr-shell-';
const version = new URL(self.location.href).searchParams.get('v') || 'local';
const cacheName = prefix + version;
const pages = ['/', '/track', '/plan', '/schedules', '/dashboard', '/notes', '/manage'];
const icons = ['/manifest.webmanifest', '/trackr-192.png', '/trackr-512.png', '/trackr-180.png', '/trackr.svg', '/alpine-dusk.webp', '/morning.webp', '/afternoon.webp'];

async function installShell() {
  const cache = await caches.open(cacheName);
  const files = new Set(icons);
  await Promise.all(pages.map(async path => {
    const response = await fetch(path, { cache: 'reload' });
    if (!response.ok || response.redirected || !response.headers.get('content-type')?.includes('text/html')) {
      throw new Error('Failed to cache ' + path);
    }
    const html = await response.clone().text();
    // Discover the hashed Next.js scripts, stylesheets and fonts for this build.
    for (const [, file] of html.matchAll(/(?:href|src)="(\/_next\/static\/[^"]+)"/g)) {
      files.add(file.replaceAll('&amp;', '&'));
    }
    await cache.put(path, response);
  }));
  await cache.addAll([...files]);
}

self.addEventListener('install', event => event.waitUntil(installShell()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)));
  await self.clients.claim();
})()));

async function navigate(request, path) {
  try {
    const response = await fetch(request);
    if (response.status < 500) return response;
  } catch { /* Use the last complete app shell. */ }
  const cache = await caches.open(cacheName);
  if (/^\/notes\/\d{4}-\d{2}-\d{2}$/.test(path)) {
    return Response.redirect(new URL('/notes?date=' + path.slice(7), self.location.origin).href, 302);
  }
  return await cache.match(path, { ignoreVary: true }) || Response.error();
}

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const path = url.pathname;
  // Never serve HTML to a React Server Component request.
  if (request.mode === 'navigate' && (pages.includes(path) || /^\/notes\/\d{4}-\d{2}-\d{2}$/.test(path))) {
    event.respondWith(navigate(request, path));
  } else if (path.startsWith('/_next/static/') || icons.includes(path)) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      const hit = await cache.match(request, { ignoreVary: true });
      if (hit) return hit;
      const response = await fetch(request);
      if (response.ok && !response.redirected && response.status === 200) {
        await cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })());
  }
});
