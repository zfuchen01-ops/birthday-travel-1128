// The loading gate populates this release's cache before the phone is enabled.
// Media Range requests must be sliced from the complete cached original file.
const BUILD = new URL(self.location).searchParams.get('build');
const CACHE = `birthday-ready-${BUILD}`;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('message', event => {
  if (event.data?.type === 'version') event.ports[0]?.postMessage({build: BUILD});
});
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin ||
      !url.href.startsWith(self.registration.scope) || url.searchParams.has('__download') ||
      url.pathname.endsWith('/sw.js')) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // A fresh visit checks for a new release; an installed release also opens offline.
    if (request.mode === 'navigate') {
      try { return await fetch(request); }
      catch { return (await cache.match(new URL('index.html', self.registration.scope))) || Response.error(); }
    }
    url.search = ''; url.hash = '';
    const response = await cache.match(url.href);
    if (!response) return fetch(request);
    const range = request.headers.get('Range');
    if (!range) return response;
    const bytes = await response.arrayBuffer(), size = bytes.byteLength;
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match) return new Response(null, {status:416,headers:{'Content-Range':`bytes */${size}`}});
    let start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
    let end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
    if (start > end || start >= size) return new Response(null,{status:416,headers:{'Content-Range':`bytes */${size}`}});
    const headers = new Headers(response.headers);
    headers.delete('Content-Encoding');headers.set('Accept-Ranges','bytes');
    headers.set('Content-Range',`bytes ${start}-${end}/${size}`);headers.set('Content-Length',String(end-start+1));
    return new Response(bytes.slice(start,end+1),{status:206,headers});
  })());
});
