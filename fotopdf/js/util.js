'use strict';
/* FND Foto PDF — utilidades da tela (sem dependências). */
const U = (() => {
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CELULAR = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const IOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const espera = (ms) => new Promise((r) => setTimeout(r, ms || 0));
  const quadro = () => new Promise((r) => requestAnimationFrame(() => r()));

  function tamanho(b) {
    if (b < 1024) return b + ' B';
    if (b < 1048576) return Math.round(b / 1024) + ' KB';
    return (b / 1048576).toFixed(b < 10485760 ? 1 : 0).replace('.', ',') + ' MB';
  }

  // ícones desenhados (aparecem em qualquer aparelho, mesmo sem emoji)
  const P = {
    mais: '<path d="M12 5v14M5 12h14"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.6"/>',
    galeria: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.8"/><path d="M21 16l-5-5-9 9"/>',
    girarE: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>',
    girarD: '<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/>',
    fechar: '<path d="M6 6l12 12M18 6L6 18"/>',
    lixo: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    arrastar: '<circle cx="9" cy="6" r="1.3"/><circle cx="15" cy="6" r="1.3"/><circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/><circle cx="9" cy="18" r="1.3"/><circle cx="15" cy="18" r="1.3"/>',
    pdf: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 13h6M9 17h6"/>',
    juntar: '<path d="M4 4h7v9H4zM13 11h7v9h-7z"/><path d="M11 8h4v3M13 16H9v-3"/>',
    engrenagem: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    compartilhar: '<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 10.8l7.4-4.4M8.3 13.2l7.4 4.4"/>',
    baixar: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    pasta: '<path d="M3 6h6l2 2h10v11H3z"/>',
    abrir: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
    cadeado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    opcoes: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    lanterna: '<path d="M9 2h6l-1 6h-4z"/><path d="M10 8h4v13h-4z"/>',
    virar: '<path d="M4 9a8 8 0 0 1 14-3l2 2"/><path d="M20 4v4h-4"/><path d="M20 15a8 8 0 0 1-14 3l-2-2"/><path d="M4 20v-4h4"/>',
    ordenar: '<path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/>',
    whats: '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c.3 2 2.5 4.2 4.5 4.5l1-1.2 2 .8c-.2 1.3-1.2 2-2.6 1.8C11 15 9 13 8.6 10.4 8.4 9 9.2 8 10.4 7.9l.8 2z"/>',
    ok: '<path d="M5 12l5 5 9-10"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  };
  const ico = (n, cls) => `<svg class="ico-svg${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;

  let tToast = null;
  function toast(msg, tipo) {
    let t = $('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); document.body.appendChild(t); }
    t.className = 'toast mostrar' + (tipo ? ' ' + tipo : '');
    t.textContent = msg;
    clearTimeout(tToast);
    tToast = setTimeout(() => { t.className = 'toast'; }, tipo === 'erro' ? 6000 : 3200);
  }

  // janela (diálogo) simples; devolve { el, fechar }
  function janela(html, { classe = '', aoFechar = null, fixa = false } = {}) {
    const f = document.createElement('div');
    f.className = 'janela-fundo';
    f.innerHTML = `<div class="janela ${classe}" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(f);
    document.body.classList.add('com-janela');
    const fechar = () => {
      if (!f.isConnected) return;
      f.remove();
      if (!$('.janela-fundo')) document.body.classList.remove('com-janela');
      document.removeEventListener('keydown', tecla);
      if (aoFechar) aoFechar();
    };
    const tecla = (e) => { if (e.key === 'Escape' && !fixa) fechar(); };
    document.addEventListener('keydown', tecla);
    if (!fixa) f.addEventListener('mousedown', (e) => { if (e.target === f) fechar(); });
    f.addEventListener('click', (e) => { if (e.target.closest('[data-fechar]')) fechar(); });
    return { el: f.firstElementChild, fechar };
  }

  function confirmar(msg, { sim = 'Sim', nao = 'Cancelar', perigo = false } = {}) {
    return new Promise((r) => {
      const j = janela(`<p class="conf-msg">${esc(msg)}</p><div class="botoes"><button class="btn" data-r="0">${esc(nao)}</button><button class="btn ${perigo ? 'perigo' : 'primario'}" data-r="1">${esc(sim)}</button></div>`,
        { classe: 'pequena', aoFechar: () => r(false) });
      j.el.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (!b) return; const v = b.dataset.r === '1'; r(v); j.fechar(); });
      setTimeout(() => { const b = j.el.querySelector('[data-r="1"]'); if (b) b.focus(); }, 30);
    });
  }

  // carrega um script uma vez só (bibliotecas pesadas só quando precisa)
  const carregados = new Map();
  function script(src) {
    if (!carregados.has(src)) carregados.set(src, new Promise((ok, ko) => {
      const s = document.createElement('script'); s.src = src; s.async = true;
      s.onload = () => ok(); s.onerror = () => { carregados.delete(src); ko(new Error('Não consegui carregar ' + src)); };
      document.head.appendChild(s);
    }));
    return carregados.get(src);
  }

  // ---------- guarda das fotos no próprio aparelho (IndexedDB) ----------
  // Para não perder as fotos se a janela fechar ou o celular recarregar a página. Nada sai do aparelho.
  const Banco = (() => {
    let db = null;
    const abrir = () => db || (db = new Promise((ok, ko) => {
      let rq; try { rq = indexedDB.open('fnd_fotopdf', 1); } catch (e) { return ko(e); }
      rq.onupgradeneeded = () => { const d = rq.result; if (!d.objectStoreNames.contains('fotos')) d.createObjectStore('fotos', { keyPath: 'id' }); if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta'); };
      rq.onsuccess = () => ok(rq.result);
      rq.onerror = () => ko(rq.error);
      rq.onblocked = () => ko(new Error('banco bloqueado'));
    }).catch((e) => { db = null; throw e; }));
    const tx = async (loja, modo, fn) => {
      const d = await abrir();
      return new Promise((ok, ko) => {
        const t = d.transaction(loja, modo); let r;
        try { r = fn(t.objectStore(loja)); } catch (e) { ko(e); return; }
        t.oncomplete = () => ok(r && 'result' in r ? r.result : r);
        t.onerror = () => ko(t.error); t.onabort = () => ko(t.error || new Error('cancelado'));
      });
    };
    return {
      gravar: (foto) => tx('fotos', 'readwrite', (s) => s.put(foto)),
      apagar: (id) => tx('fotos', 'readwrite', (s) => s.delete(id)),
      todas: () => tx('fotos', 'readonly', (s) => s.getAll()),
      limpar: () => Promise.all([tx('fotos', 'readwrite', (s) => s.clear()), tx('meta', 'readwrite', (s) => s.clear())]),
      meta: (k, v) => (v === undefined ? tx('meta', 'readonly', (s) => s.get(k)) : tx('meta', 'readwrite', (s) => s.put(v, k))),
    };
  })();

  function nomeData(d) {
    d = d || new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()} ${p(d.getHours())}h${p(d.getMinutes())}`;
  }
  // nome de arquivo seguro (Windows, Android, iPhone)
  function nomeArquivo(s, padrao) {
    let n = String(s || '').normalize('NFC').replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').replace(/^[. ]+/, '');
    n = n.replace(/\.pdf$/i, '').slice(0, 120).trim().replace(/[. ]+$/, '');
    if (!n || /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(n)) n = padrao || 'Fotos';
    return n;
  }

  return { $, $$, esc, ico, toast, janela, confirmar, script, tamanho, espera, quadro, CELULAR, IOS, Banco, nomeData, nomeArquivo };
})();
