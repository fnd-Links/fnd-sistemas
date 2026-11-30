'use strict';
/* FND Foto PDF — funciona sem internet no celular (app da tela inicial).
   Guarda o app no aparelho; versão nova só entra quando a pessoa toca em "Atualizar agora".
   Recebe fotos pelo "Compartilhar" do Android (share target) e entrega para a tela. Nada vai para a internet. */
const VERSAO = '1.0.0';
const ARQUIVOS = ['./', "app.css", "fnd-cadastro.js", "fnd-links.json", "fnd-painel.js", "img/app-192-mascara.png", "img/app-192.png", "img/app-512-mascara.png", "img/app-512.png", "img/apple-180.png", "img/favicon.png", "img/logo-128.png", "img/logo-256.png", "index.html", "js/app.js", "js/camera.js", "js/gerador.js", "js/imagem.js", "js/layout.js", "js/plataforma.js", "js/util.js", "js/versao.js", "manifest.webmanifest", "termos.txt", "vendor/fflate.min.js", "vendor/heic/heic-to.js", "vendor/pdf-lib.min.js"];
const CACHE = 'fnd-fotopdf-' + VERSAO;
const COMP = 'fnd-fotopdf-compartilhado';

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE), lista = ARQUIVOS.filter((a) => a !== "app.css", "fnd-cadastro.js", "fnd-links.json", "fnd-painel.js", "img/app-192-mascara.png", "img/app-192.png", "img/app-512-mascara.png", "img/app-512.png", "img/apple-180.png", "img/favicon.png", "img/logo-128.png", "img/logo-256.png", "index.html", "js/app.js", "js/camera.js", "js/gerador.js", "js/imagem.js", "js/layout.js", "js/plataforma.js", "js/util.js", "js/versao.js", "manifest.webmanifest", "termos.txt", "vendor/fflate.min.js", "vendor/heic/heic-to.js", "vendor/pdf-lib.min.js");
    await c.addAll(lista.map((a) => new Request(a, { cache: 'reload' })));
    // confere um por um (o Chrome às vezes deixa de guardar um arquivo que a página pediu ao mesmo tempo)
    for (const a of lista) if (!(await c.match(a))) await c.add(new Request(a, { cache: 'reload' }));
  })());
});
// confere se todos os arquivos estão guardados e busca o que faltar (chamado ao ativar e a cada abertura do app)
async function completar() {
  const c = await caches.open(CACHE);
  for (const a of ARQUIVOS) if (a !== "app.css", "fnd-cadastro.js", "fnd-links.json", "fnd-painel.js", "img/app-192-mascara.png", "img/app-192.png", "img/app-512-mascara.png", "img/app-512.png", "img/apple-180.png", "img/favicon.png", "img/logo-128.png", "img/logo-256.png", "index.html", "js/app.js", "js/camera.js", "js/gerador.js", "js/imagem.js", "js/layout.js", "js/plataforma.js", "js/util.js", "js/versao.js", "manifest.webmanifest", "termos.txt", "vendor/fflate.min.js", "vendor/heic/heic-to.js", "vendor/pdf-lib.min.js" && !(await c.match(a))) { try { await c.add(new Request(a, { cache: 'reload' })); } catch (err) { /* sem internet: tenta depois */ } }
}
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('fnd-fotopdf-') && k !== CACHE && k !== COMP).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()).then(() => completar()));
});
self.addEventListener('message', (e) => { if (e.data === 'ativar') self.skipWaiting(); else if (e.data === 'completar') e.waitUntil(completar()); });

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (url.origin !== location.origin) return;   // nada de fora passa por aqui
  // "Compartilhar → FND Foto PDF" (Android): guarda os arquivos e abre a tela
  if (req.method === 'POST' && url.searchParams.has('compartilhado')) {
    e.respondWith((async () => {
      try {
        const fd = await req.formData();
        const c = await caches.open(COMP);
        let i = 0;
        for (const f of fd.getAll('arquivos')) {
          if (!(f instanceof File) || !f.size || f.size > 80 * 1048576 || i >= 400) continue;
          await c.put(new Request(`./__compartilhado/${Date.now()}-${i++}`), new Response(f, { headers: { 'Content-Type': f.type || 'application/octet-stream', 'X-Nome': encodeURIComponent(f.name || 'foto') } }));
        }
      } catch (err) { /* segue para a tela mesmo assim */ }
      return Response.redirect('./?compartilhado=1', 303);
    })());
    return;
  }
  if (req.method !== 'GET') return;
  // página e arquivos: os guardados no aparelho (abre na hora, sem internet). A versão nova vem pelo sw.js novo.
  if (req.mode === 'navigate') {
    e.respondWith(caches.match('./', { cacheName: CACHE }).then((c) => c || fetch(req)).catch(() => fetch(req)));
    return;
  }
  e.respondWith(caches.match(req, { cacheName: CACHE, ignoreSearch: true }).then((c) => c || fetch(req).then((r) => {
    if (r.ok && r.type === 'basic') { const cp = r.clone(); caches.open(CACHE).then((k) => k.put(req, cp)).catch(() => {}); }
    return r;
  })));
});
