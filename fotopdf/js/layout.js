'use strict';
/* FND Foto PDF — montagem das páginas (onde cada foto fica em cada página).
   Função pura: recebe as medidas das fotos (já em pé/deitadas como vão aparecer) e as opções; devolve as páginas
   em pontos do PDF (1 pt = 1/72 pol.), com a posição de cada foto e o tamanho ideal em pixels para ela.
   Roda no navegador (window.Layout) e no Node (testes). */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.Layout = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
  const MM = 72 / 25.4;
  const TAMANHOS = { A4: [595.28, 841.89], Carta: [612, 792] };
  const MARGENS = { nenhuma: 0, pequena: 5 * MM, normal: 12 * MM };
  // colunas x linhas com a página em pé (retrato); deitada troca
  const GRADES = { 1: [1, 1], 2: [1, 2], 4: [2, 2], 6: [2, 3], 9: [3, 3] };
  const QUALIDADES = {
    normal: { dpi: 220, maxPx: 2600, jpeg: 0.86 },   // boa para imprimir
    menor: { dpi: 110, maxPx: 1400, jpeg: 0.72 },    // leve para WhatsApp / e-mail
  };
  const LADO_FOTO = 841.89;   // "tamanho da foto": o lado maior da página igual ao A4 em pé
  const ESPACO = 6;           // entre as fotos de uma mesma página (pt)

  function normalizar(o) {
    o = o || {};
    const r = {
      tamanho: Object.prototype.hasOwnProperty.call(TAMANHOS, o.tamanho) || o.tamanho === 'foto' ? o.tamanho : 'A4',
      orientacao: ['auto', 'retrato', 'paisagem'].includes(o.orientacao) ? o.orientacao : 'auto',
      margem: Object.prototype.hasOwnProperty.call(MARGENS, o.margem) ? o.margem : 'pequena',
      porPagina: GRADES[o.porPagina] ? Number(o.porPagina) : 1,
      qualidade: QUALIDADES[o.qualidade] ? o.qualidade : 'normal',
    };
    if (r.tamanho === 'foto') r.porPagina = 1;   // no tamanho da foto, cada foto é uma página
    return r;
  }

  const deitada = (f) => f.w > f.h;

  // encaixa (w,h) dentro da caixa, centralizado, sem cortar
  function encaixar(f, cx, cy, cw, ch) {
    const e = Math.min(cw / f.w, ch / f.h);
    const w = f.w * e, h = f.h * e;
    return { x: cx + (cw - w) / 2, y: cy + (ch - h) / 2, w, h };
  }

  function alvo(w, h, q) {
    const lado = Math.max(w, h) * q.dpi / 72;
    return Math.max(64, Math.min(q.maxPx, Math.round(lado)));
  }

  // fotos: [{ w, h }] (proporção de cada uma); devolve [{ w, h, itens: [{ i, x, y, w, h, px }] }]
  // y conta de CIMA para baixo (a geração do PDF converte).
  function montar(fotos, opcoes) {
    const o = normalizar(opcoes), q = QUALIDADES[o.qualidade], m = MARGENS[o.margem];
    const paginas = [];
    if (!Array.isArray(fotos) || !fotos.length) return paginas;
    const valida = (f) => f && f.w > 0 && f.h > 0 && isFinite(f.w) && isFinite(f.h);
    for (let ini = 0; ini < fotos.length; ini += o.porPagina) {
      const grupo = [];
      for (let k = ini; k < Math.min(fotos.length, ini + o.porPagina); k++) grupo.push(valida(fotos[k]) ? fotos[k] : { w: 1, h: 1 });
      let pw, ph;
      if (o.tamanho === 'foto') {
        const f = grupo[0], e = LADO_FOTO / Math.max(f.w, f.h);
        pw = f.w * e + 2 * m; ph = f.h * e + 2 * m;
      } else {
        let [a, b] = TAMANHOS[o.tamanho];
        let paisagem;
        if (o.orientacao === 'retrato') paisagem = false;
        else if (o.orientacao === 'paisagem') paisagem = true;
        else if (o.porPagina === 1) paisagem = deitada(grupo[0]);
        else if (o.porPagina === 2) paisagem = grupo.filter(deitada).length * 2 < grupo.length;   // fotos em pé: lado a lado
        else paisagem = false;
        pw = paisagem ? b : a; ph = paisagem ? a : b;
      }
      const emPe = ph >= pw;
      let [cols, lins] = GRADES[o.porPagina];
      if (!emPe) [cols, lins] = [lins, cols];
      const esp = o.porPagina > 1 ? ESPACO : 0;
      const uw = pw - 2 * m, uh = ph - 2 * m;
      const cw = (uw - esp * (cols - 1)) / cols, ch = (uh - esp * (lins - 1)) / lins;
      const itens = grupo.map((f, j) => {
        const c = j % cols, l = Math.floor(j / cols);
        const r = encaixar(f, m + c * (cw + esp), m + l * (ch + esp), cw, ch);
        return { i: ini + j, x: r.x, y: r.y, w: r.w, h: r.h, px: alvo(r.w, r.h, q) };
      });
      paginas.push({ w: pw, h: ph, itens });
    }
    return paginas;
  }

  return { montar, normalizar, TAMANHOS, MARGENS, GRADES, QUALIDADES, MM };
});
