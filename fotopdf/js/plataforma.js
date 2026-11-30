'use strict';
/* FND Foto PDF — o que muda entre o computador (programa instalado) e o celular (app da tela inicial).
   Computador: a tela fala com o programa local (http://localhost), que salva o PDF na pasta escolhida e abre.
   Celular: tudo fica no navegador; o PDF é compartilhado (WhatsApp, e-mail…) ou baixado. */
const Plataforma = (() => {
  const meta = document.querySelector('meta[name="fnd-token"]');
  const TOKEN = meta ? meta.content : '';
  const PC = !!TOKEN && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const versaoLocal = (typeof VERSAO_APP !== 'undefined' ? VERSAO_APP : '');

  // ---------- computador ----------
  async function api(caminho, { metodo = 'GET', corpo, tipo } = {}) {
    const h = { 'X-FND-Token': TOKEN };
    let body;
    if (corpo instanceof Uint8Array || corpo instanceof Blob) { body = corpo; h['Content-Type'] = tipo || 'application/octet-stream'; }
    else if (corpo !== undefined) { body = JSON.stringify(corpo); h['Content-Type'] = 'application/json'; }
    let r;
    try { r = await fetch('api/' + caminho, { method: metodo, headers: h, body, cache: 'no-store' }); }
    catch (e) { throw new Error('O FND Foto PDF não está respondendo. Feche esta janela e abra de novo pelo atalho.'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.erro || ('Erro ' + r.status));
    return j;
  }
  let info = null;
  async function carregarInfo() {
    if (!PC) return (info = { versao: versaoLocal, celular: true });
    info = await api('info');
    return info;
  }
  // a tela avisa que continua aberta (o programa se fecha sozinho uns minutos depois da janela fechar)
  function manterVivo() {
    if (!PC) return;
    const bater = () => api('presenca', { metodo: 'POST', corpo: {} }).then((r) => {
      document.body.classList.remove('sem-programa');
      // o programa foi atualizado com a janela aberta: recarrega (as fotos ficam guardadas no aparelho)
      if (info && r.versao && r.versao !== info.versao && !document.querySelector('.janela-fundo')) location.reload();
    }).catch(async () => {
      document.body.classList.add('sem-programa');
      // o programa reiniciou (atualização): o código secreto mudou — recarrega a tela para pegar o novo
      try { const r = await fetch('__fnd/ping', { cache: 'no-store' }); if (r.ok && (await r.text()) === 'fnd-fotopdf' && !document.querySelector('.janela-fundo')) location.reload(); } catch { /* ainda reiniciando */ }
    });
    bater(); setInterval(bater, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) bater(); });
  }

  // salva os PDFs; devolve [{ nome, id }] (PC) ou [{ nome, blob }] (celular)
  async function salvar(arquivos, pasta) {
    if (!PC) return arquivos.map((a) => ({ nome: a.nome + '.pdf', blob: new Blob([a.bytes], { type: 'application/pdf' }) }));
    const out = [];
    for (const a of arquivos) {
      const q = new URLSearchParams({ nome: a.nome }); if (pasta) q.set('pasta', pasta);
      out.push(await api('salvar?' + q, { metodo: 'POST', corpo: a.bytes, tipo: 'application/pdf' }));
    }
    return out;
  }

  // ---------- celular ----------
  function podeCompartilhar(blobs) {
    try {
      const files = blobs.map((b) => new File([b.blob], b.nome, { type: 'application/pdf' }));
      return !!(navigator.canShare && navigator.canShare({ files })) ? files : null;
    } catch { return null; }
  }
  async function compartilhar(blobs, titulo) {
    const files = podeCompartilhar(blobs);
    if (!files) return false;
    try { await navigator.share({ files, title: titulo }); return true; }
    catch (e) { if (e && e.name === 'AbortError') return true; return false; }
  }
  function baixar(blob, nome) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  async function baixarVarios(blobs, nomeZip) {
    if (blobs.length === 1) return baixar(blobs[0].blob, blobs[0].nome);
    await U.script('vendor/fflate.min.js');
    const entradas = {};
    const usados = new Set();
    for (const b of blobs) {
      let n = b.nome, k = 2; while (usados.has(n.toLowerCase())) n = b.nome.replace(/\.pdf$/i, '') + ` (${k++}).pdf`;
      usados.add(n.toLowerCase());
      entradas[n] = [new Uint8Array(await b.blob.arrayBuffer()), { level: 0 }];
    }
    const zip = window.fflate.zipSync(entradas);
    baixar(new Blob([zip], { type: 'application/zip' }), nomeZip + '.zip');
  }

  // app na tela inicial + atualização (service worker) — só no celular/navegador, nunca no programa do PC
  let pedidoInstalar = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pedidoInstalar = e; document.body.classList.add('pode-instalar'); });
  const instalado = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  async function instalar() {
    if (!pedidoInstalar) return false;
    pedidoInstalar.prompt();
    const r = await pedidoInstalar.userChoice.catch(() => ({}));
    pedidoInstalar = null; document.body.classList.remove('pode-instalar');
    return r && r.outcome === 'accepted';
  }
  let swReg = null;
  function registrarSW(aoNova) {
    if (PC || !('serviceWorker' in navigator) || location.protocol === 'file:') return;
    navigator.serviceWorker.register('sw.js').then((reg) => {
      swReg = reg;
      const vigiar = (w) => w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) aoNova(); });
      if (reg.waiting && navigator.serviceWorker.controller) aoNova();
      reg.addEventListener('updatefound', () => vigiar(reg.installing));
    }).catch(() => {});
    // recarrega só quando a pessoa pediu a versão nova (na primeira instalação não precisa)
    let recarregou = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (pediuNova && !recarregou) { recarregou = true; location.reload(); } });
    // a cada abertura, o app confere se está inteiro guardado no aparelho (para funcionar sem internet)
    navigator.serviceWorker.ready.then((r) => { if (r.active && navigator.onLine) r.active.postMessage('completar'); }).catch(() => {});
    // pede ao celular para não apagar o app e as fotos guardadas quando faltar espaço
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch { /* */ }
  }
  let pediuNova = false;
  function aplicarNova() { pediuNova = true; if (swReg && swReg.waiting) swReg.waiting.postMessage('ativar'); else location.reload(); }
  async function procurarNova() { if (swReg) { await swReg.update().catch(() => {}); return !!(swReg.waiting || swReg.installing); } return false; }

  // ---------- cadastro de boas-vindas no celular ----------
  // O kit (fnd-cadastro.js) fala com "api/fnd/cadastro". No PC quem responde é o programa; no celular não há
  // programa: este trecho responde no lugar dele, guarda no aparelho e manda para a planilha da FND.
  function cadastroCelular() {
    const CH = 'fnd_fotopdf_cadastro', CHID = 'fnd_fotopdf_id';
    const ler = () => { try { return JSON.parse(localStorage.getItem(CH) || 'null'); } catch { return null; } };
    const gravar = (d) => { try { localStorage.setItem(CH, JSON.stringify(d)); } catch { /* */ } };
    let codigo; try { codigo = localStorage.getItem(CHID); if (!codigo) { codigo = 'CEL-' + Array.from(crypto.getRandomValues(new Uint8Array(5)), (x) => x.toString(16).padStart(2, '0')).join('').toUpperCase(); localStorage.setItem(CHID, codigo); } } catch { codigo = 'CEL'; }
    const limpo = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
    let urlCad = null;
    const pegarUrl = async () => {
      if (urlCad !== null) return urlCad;
      try { const j = await (await fetchOriginal('fnd-links.json', { cache: 'no-cache' })).json(); urlCad = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]{10,200}\/exec$/.test(j.cadastro_url || '') ? j.cadastro_url : ''; }
      catch { urlCad = ''; }
      return urlCad;
    };
    const situacao = () => 'grátis — celular (' + (U.IOS ? 'iPhone' : /Android/i.test(navigator.userAgent) ? 'Android' : 'navegador') + (instalado() ? ', instalado' : '') + ')';
    async function enviar() {
      const d = ler(); if (!d || !d.nome || !navigator.onLine) return;
      const v = info ? info.versao : versaoLocal;
      if (d.enviado && d.enviado.versao === v) return;
      const url = await pegarUrl(); if (!url) return;
      const corpo = JSON.stringify({ tipo: 'cadastro_fnd', id: d.id, sistema: 'FND Foto PDF', versao: v, codigo, situacao: situacao(), nome: d.nome, contato: d.contato || '', email: d.email || '', empresa: d.empresa || '', cidade: d.cidade || '', cadastrado_em: d.criado_em, enviado_em: new Date().toISOString() });
      try { await fetchOriginal(url, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: corpo }); d.enviado = { versao: v, quando: new Date().toISOString() }; gravar(d); }
      catch { /* sem internet: tenta na próxima vez */ }
    }
    const resp = (st, obj) => new Response(JSON.stringify(obj), { status: st, headers: { 'Content-Type': 'application/json' } });
    const fetchOriginal = window.fetch.bind(window);
    window.fetch = function (rec, op) {
      const url = typeof rec === 'string' ? rec : (rec && rec.url) || '';
      if (!/(^|\/)api\/fnd\/cadastro$/.test(url.split('?')[0])) return fetchOriginal(rec, op);
      const met = String((op && op.method) || 'GET').toUpperCase();
      const d = ler();
      if (met === 'GET') return Promise.resolve(resp(200, { precisa: !(d && d.nome), nome: (d && d.nome) || '' }));
      if (d && d.nome) return Promise.resolve(resp(409, { erro: 'Este aparelho já está cadastrado.' }));
      let b = {}; try { b = JSON.parse((op && op.body) || '{}'); } catch { /* */ }
      const nome = limpo(b.nome, 80), contato = limpo(b.contato, 30), email = limpo(b.email, 100).toLowerCase();
      if (nome.length < 2) return Promise.resolve(resp(400, { erro: 'Informe o seu nome.' }));
      if (contato && !/^[0-9+()\-\s.]{8,30}$/.test(contato)) return Promise.resolve(resp(400, { erro: 'O número de contato parece errado (use só números, espaço, ( ) + -).' }));
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return Promise.resolve(resp(400, { erro: 'O e-mail parece errado.' }));
      const agora = new Date().toISOString();
      gravar({ id: crypto.randomUUID ? crypto.randomUUID() : codigo + '-' + Date.now(), nome, contato, email, empresa: limpo(b.empresa, 80), cidade: limpo(b.cidade, 60), criado_em: agora });
      setTimeout(enviar, 500);
      return Promise.resolve(resp(200, { ok: true, nome }));
    };
    window.addEventListener('online', () => setTimeout(enviar, 3000));
    setTimeout(enviar, 8000);
  }
  if (!PC) cadastroCelular();

  return { PC, CELULAR_APP: !PC, api, carregarInfo, get info() { return info; }, manterVivo, salvar, compartilhar, podeCompartilhar, baixar, baixarVarios, instalar, instalado, registrarSW, aplicarNova, procurarNova };
})();
