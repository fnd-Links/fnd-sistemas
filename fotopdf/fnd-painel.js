// ============================================================================
//  FND Sistemas - painel de links (parte da TELA)  -  sem dependencias
//
//  Uso: <script src="fnd-painel.js"></script>
//       <script>FNDPainel.iniciar({ endpoint: '/api/fnd/links', botao: 'flutuante' });</script>
//
//  Opcoes:
//    botao: 'flutuante' (canto inferior direito)  ou  um seletor CSS onde colocar o botao (ex.: '#topo')
//    tema:  'escuro' (padrao), 'claro' ou 'auto' (segue o fundo da tela do sistema)
//  Extras:  FNDPainel.abrir()  -  abre o painel (ex.: num item de menu "Sobre")
//           classe "fndp-esconder" nos seus botoes/itens de menu: somem no plano vitalicio (servidor com oculto)
//           botao: false  -  nao cria botao; use <span class="fndp-logo"></span> num botao seu (a logo vem do CSS)
// ============================================================================
(function () {
  'use strict';
  var LOGO = 'data:image/png;base64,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';
  var opc = { endpoint: '/api/fnd/links', botao: 'flutuante', tema: 'escuro' };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var ok = function (u) { return /^https:\/\//i.test(String(u || '')); };

  var CSS = '' +
    '.fndp-btn{display:inline-flex;align-items:center;gap:7px;font:600 13px "Segoe UI",system-ui,sans-serif;padding:5px 13px 5px 5px;border-radius:22px;border:1px solid #1e3a8a;background:#0f1a33;color:#e7ebf3;cursor:pointer}' +
    '.fndp-btn:hover{background:#14244a;border-color:#2563eb}.fndp-btn img{width:24px;height:24px;border-radius:50%}' +
    '.fndp-flut{position:fixed;right:18px;bottom:18px;z-index:9998;box-shadow:0 6px 20px rgba(0,0,0,.35)}' +
    '.fndp-fundo{position:fixed;inset:0;background:rgba(3,6,14,.72);display:flex;align-items:center;justify-content:center;z-index:9999;font:14px/1.45 "Segoe UI",system-ui,sans-serif}' +
    '.fndp-caixa{background:#151c2e;color:#e7ebf3;border:1px solid #26314b;border-radius:14px;padding:20px 22px;width:min(760px,94vw);max-height:90vh;overflow:auto;box-shadow:0 20px 50px rgba(0,0,0,.5)}' +
    '.fndp-claro .fndp-caixa{background:#fff;color:#1d2433;border-color:#d9dee8}.fndp-claro .fndp-card{background:#f4f7fb;border-color:#d9dee8}.fndp-claro .fndp-sub{color:#5b6478}' +
    '.fndp-topo{display:flex;gap:14px;align-items:center;margin-bottom:14px}.fndp-topo img{width:58px;height:58px;border-radius:50%;box-shadow:0 0 18px rgba(37,99,235,.45)}' +
    '.fndp-topo h3{margin:0;font-size:17px}.fndp-sub{color:#8d97ae;font-size:12.5px}' +
    '.fndp-x{margin-left:auto;background:transparent;border:1px solid #26314b;color:inherit;border-radius:8px;padding:6px 12px;cursor:pointer;font:inherit}' +
    '.fndp-grade{display:grid;grid-template-columns:1fr 1fr;gap:10px}' +
    '.fndp-card{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;padding:12px 14px;border-radius:12px;background:#1b2439;border:1px solid #26314b;color:inherit;cursor:pointer;font:inherit}' +
    '.fndp-card:hover{border-color:#2563eb}.fndp-card .ic{font-size:20px}.fndp-card span{color:#8d97ae;font-size:12px}' +
    '.fndp-dest{grid-column:1/-1;flex-direction:row;align-items:center;gap:12px;background:linear-gradient(135deg,#0f2a44,#11251a);border-color:#1f4a31;color:#e7ebf3}' +
    '.fndp-dest .seta{margin-left:auto;color:#22c55e;font-weight:700}.fndp-dest .tx{display:flex;flex-direction:column}' +
    '.fndp-h{margin:18px 0 8px;font-size:13px}.fndp-sis{cursor:default}.fndp-sis p{margin:4px 0 8px;color:#8d97ae;font-size:12.5px}' +
    '.fndp-sis button{background:#16a34a;border:0;color:#fff;border-radius:8px;padding:6px 12px;cursor:pointer;font:600 12.5px "Segoe UI",sans-serif}' +
    '.fndp-logo{display:inline-block;width:20px;height:20px;border-radius:50%;vertical-align:middle;background:center/cover no-repeat}' +
    '@media(max-width:700px){.fndp-grade{grid-template-columns:1fr}}';

  // tema 'auto': segue a cor de fundo da tela do sistema (tema claro ou escuro escolhido pelo usuario)
  function temaAtual() {
    if (opc.tema !== 'auto') return opc.tema;
    try {
      var m = getComputedStyle(document.body).backgroundColor.match(/\d+(\.\d+)?/g);
      if (m && m.length >= 3 && !(m.length > 3 && +m[3] === 0)) return (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) > 150 ? 'claro' : 'escuro';
    } catch (e) { }
    return 'escuro';
  }

  function abrirLink(u) { if (ok(u)) window.open(u, '_blank', 'noopener'); }

  var abrindo = false;
  function abrir() {
    if (abrindo || document.querySelector('.fndp-fundo')) return;
    abrindo = true;
    fetch(opc.endpoint, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.oculto) { esconder(); return; }   // plano vitalicio: sem painel
      var f = document.createElement('div');
      f.className = 'fndp-fundo' + (temaAtual() === 'claro' ? ' fndp-claro' : '');
      var dst = d.destaque;
      f.innerHTML = '<div class="fndp-caixa"><div class="fndp-topo"><img src="' + LOGO + '" alt=""><div><h3>Conheça a FND Sistemas</h3><span class="fndp-sub">Sistemas, tutoriais e novidades</span></div><button class="fndp-x">Fechar</button></div>' +
        '<div class="fndp-grade">' +
        (dst ? '<button class="fndp-card fndp-dest" data-u="' + esc(dst.link) + '"><span class="ic">🔗</span><span class="tx"><b>' + esc(dst.titulo) + '</b><span>' + esc(dst.descricao) + (dst.texto ? ' · ' + esc(dst.texto) : '') + '</span></span><span class="seta">Abrir →</span></button>' : '') +
        (d.links || []).map(function (l) { return '<button class="fndp-card" data-u="' + esc(l.link) + '"><span class="ic">' + esc(l.icone) + '</span><b>' + esc(l.titulo) + '</b>' + (l.texto ? '<span>' + esc(l.texto) + '</span>' : '') + '<span>' + esc(l.descricao) + '</span></button>'; }).join('') +
        '</div>' +
        ((d.sistemas || []).length ? '<h4 class="fndp-h">Outros sistemas da FND</h4><div class="fndp-grade">' + d.sistemas.map(function (s) { return '<div class="fndp-card fndp-sis"><b>' + esc(s.nome) + '</b><p>' + esc(s.descricao) + '</p>' + (s.link ? '<button data-u="' + esc(s.link) + '">' + esc(s.botao) + '</button>' : '') + '</div>'; }).join('') + '</div>' : '') +
        (d.mensagem ? '<p class="fndp-sub" style="text-align:center;margin:14px 0 0">' + esc(d.mensagem) + '</p>' : '') + '</div>';
      f.addEventListener('click', function (e) {
        if (e.target === f || e.target.classList.contains('fndp-x')) { f.remove(); return; }
        var b = e.target.closest('[data-u]'); if (b) abrirLink(b.getAttribute('data-u'));
      });
      document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { f.remove(); document.removeEventListener('keydown', esc); } });
      document.body.appendChild(f);
    }).catch(function () { abrirLink('https://linktr.ee/fndsistemas'); }).then(function () { abrindo = false; });
  }

  // Plano vitalicio (v2.1): o servidor responde { oculto: true } e tudo que tem a classe "fndp-esconder"
  // (o botao do kit e os seus itens de menu) some. Enquanto confere (alguns ms), esses itens ficam escondidos.
  function esconder() { var h = document.documentElement; h.classList.remove('fndp-ok'); h.classList.add('fndp-oculto'); }
  function conferir() {
    fetch(opc.endpoint, { cache: 'no-store' }).then(function (r) { return r.json(); })
      .then(function (d) { if (d && d.oculto) esconder(); else document.documentElement.classList.add('fndp-ok'); })
      .catch(function () { document.documentElement.classList.add('fndp-ok'); });
  }

  function iniciar(o) {
    for (var k in (o || {})) opc[k] = o[k];
    if (!document.getElementById('fndp-css')) { var st = document.createElement('style'); st.id = 'fndp-css'; st.textContent = CSS + '.fndp-logo{background-image:url(' + LOGO + ')}html:not(.fndp-ok) .fndp-esconder{display:none!important}'; document.head.appendChild(st); }
    conferir();
    if (opc.botao === false) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'fndp-btn fndp-esconder'; b.title = 'Conheça a FND Sistemas';
    b.innerHTML = '<img src="' + LOGO + '" alt=""> FND Sistemas';
    b.onclick = abrir;
    var alvo = opc.botao !== 'flutuante' && document.querySelector(opc.botao);
    if (alvo) alvo.appendChild(b); else { b.classList.add('fndp-flut'); document.body.appendChild(b); }
  }

  window.FNDPainel = { iniciar: iniciar, abrir: abrir };
})();
