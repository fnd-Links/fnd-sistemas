const C = 'fnd-contas-v10';
const F = ['./', 'index.html', 'manifest.webmanifest?v=2', 'fnd-contas-icone-192.png', 'fnd-contas-icone-512.png', 'fnd-contas-maskable-192.png', 'fnd-contas-maskable-512.png', 'fnd-contas-apple-180.png', 'fnd-contas-logo-96.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(F.map(f => new Request(f, {cache: 'reload'}))))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x))))); self.clients.claim(); });
// Sempre pergunta ao site se há versão nova (rápido: só baixa o que mudou); sem internet, usa a cópia guardada
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r, {cache: 'no-cache'}).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(C).then(c => c.put(r, copy)); }
    return res;
  }).catch(() => caches.match(r).then(m => m || caches.match('index.html'))));
});
