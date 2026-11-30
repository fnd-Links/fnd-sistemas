// ════════════════════════════════════════════════════════════════════════════════════
// FND SISTEMAS — CADASTRO DE USUÁRIOS (tela). Kit do painel FND Sistemas v2.2.
// Mostra UMA vez (por instalação) a janela "Bem-vindo": Nome obrigatório; contato, e-mail, empresa e
// cidade opcionais. O servidor (fnd-cadastro-servidor.js) guarda e envia para a planilha da FND.
// Uso:  FNDCadastro.iniciar({ endpoint: '/api/fnd/cadastro', sistema: 'FND Organiza',
//                             pronto: function () { return true; } /* quando a tela principal já está visível */ });
// Use junto com o fnd-painel.js (a logo vem do CSS dele, classe "fndp-logo").
// ════════════════════════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  var opc = { endpoint: '/api/fnd/cadastro', sistema: 'sistema', pronto: null };
  var CSS =
    '.fndc-fundo{position:fixed;inset:0;z-index:2147483000;background:rgba(5,10,20,.72);display:flex;align-items:center;justify-content:center;padding:16px;font-family:Segoe UI,system-ui,Arial,sans-serif}' +
    '.fndc-caixa{width:100%;max-width:440px;max-height:calc(100vh - 32px);overflow:auto;background:#0f172a;color:#e5e7eb;border:1px solid #1e3a5f;border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.5);padding:24px}' +
    '.fndc-claro .fndc-caixa{background:#fff;color:#0f172a;border-color:#cbd5e1}' +
    '.fndc-topo{display:flex;align-items:center;gap:12px;margin-bottom:6px}.fndc-topo .fndp-logo{width:46px;height:46px;flex:none}' +
    '.fndc-caixa h2{margin:0;font-size:19px;line-height:1.25}.fndc-sub{margin:4px 0 16px;font-size:13.5px;opacity:.8;line-height:1.45}' +
    '.fndc-caixa label{display:block;font-size:12.5px;margin:10px 0 4px;opacity:.9}.fndc-caixa label b{color:#f87171;font-weight:600}' +
    '.fndc-caixa input{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:9px;border:1px solid #334155;background:#0b1220;color:inherit;font-size:14px;outline:none}' +
    '.fndc-claro .fndc-caixa input{background:#f8fafc;border-color:#cbd5e1}.fndc-caixa input:focus{border-color:#3b82f6;box-shadow:0 0 0 3px rgba(59,130,246,.25)}' +
    '.fndc-duas{display:grid;grid-template-columns:1fr 1fr;gap:0 10px}@media(max-width:480px){.fndc-duas{grid-template-columns:1fr}}' +
    '.fndc-erro{color:#f87171;font-size:13px;min-height:18px;margin-top:10px}' +
    '.fndc-btn{width:100%;margin-top:6px;padding:12px;border:0;border-radius:10px;background:#16a34a;color:#fff;font-size:15px;font-weight:600;cursor:pointer}.fndc-btn:disabled{opacity:.6;cursor:default}' +
    '.fndc-lgpd{font-size:11.5px;opacity:.65;margin:10px 0 0;line-height:1.4;text-align:center}';

  function tema() {
    try {
      var m = getComputedStyle(document.body).backgroundColor.match(/\d+(\.\d+)?/g);
      if (m && m.length >= 3 && !(m.length > 3 && +m[3] === 0)) return (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) > 150 ? 'claro' : 'escuro';
    } catch (e) { }
    return 'escuro';
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function mostrar() {
    if (document.querySelector('.fndc-fundo')) return;
    if (!document.getElementById('fndc-css')) { var st = document.createElement('style'); st.id = 'fndc-css'; st.textContent = CSS; document.head.appendChild(st); }
    var f = document.createElement('div');
    f.className = 'fndc-fundo' + (tema() === 'claro' ? ' fndc-claro' : '');
    f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true');
    f.innerHTML =
      '<form class="fndc-caixa" autocomplete="on" novalidate>' +
      '<div class="fndc-topo"><span class="fndp-logo"></span><h2>Bem-vindo ao ' + esc(opc.sistema) + '!</h2></div>' +
      '<p class="fndc-sub">Antes de começar, conte pra gente quem está usando. Só o nome é obrigatório.</p>' +
      '<label>Nome <b>*</b></label><input name="nome" maxlength="80" autocomplete="name" required>' +
      '<div class="fndc-duas"><div><label>Número de contato</label><input name="contato" maxlength="30" inputmode="tel" autocomplete="tel" placeholder="(11) 99999-9999"></div>' +
      '<div><label>E-mail</label><input name="email" maxlength="100" type="email" autocomplete="email"></div></div>' +
      '<div class="fndc-duas"><div><label>Empresa</label><input name="empresa" maxlength="80" autocomplete="organization"></div>' +
      '<div><label>Cidade</label><input name="cidade" maxlength="60" autocomplete="address-level2"></div></div>' +
      '<div class="fndc-erro" aria-live="polite"></div>' +
      '<button class="fndc-btn" type="submit">Continuar</button>' +
      '<p class="fndc-lgpd">Ao continuar, você concorda em enviar esses dados para a FND Sistemas, para suporte e novidades.</p>' +
      '</form>';
    document.body.appendChild(f);
    var form = f.querySelector('form'), erro = f.querySelector('.fndc-erro'), btn = f.querySelector('.fndc-btn');
    setTimeout(function () { try { form.nome.focus(); } catch (e) { } }, 50);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var corpo = { nome: form.nome.value, contato: form.contato.value, email: form.email.value, empresa: form.empresa.value, cidade: form.cidade.value };
      if (corpo.nome.trim().length < 2) { erro.textContent = 'Informe o seu nome.'; form.nome.focus(); return; }
      btn.disabled = true; erro.textContent = '';
      fetch(opc.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok || r.status === 409, j: j }; }); })
        .then(function (r) { if (r.ok) { f.remove(); } else { erro.textContent = (r.j && r.j.erro) || 'Não consegui salvar. Tente de novo.'; btn.disabled = false; } })
        .catch(function () { erro.textContent = 'Não consegui salvar. Tente de novo.'; btn.disabled = false; });
    });
  }

  function iniciar(o) {
    for (var k in (o || {})) opc[k] = o[k];
    fetch(opc.endpoint, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.precisa) return;
      var n = 0;
      (function esperar() {   // só mostra quando a tela principal do sistema já está aberta (depois do login)
        var ok = true; try { ok = !opc.pronto || !!opc.pronto(); } catch (e) { ok = false; }
        if (ok) return mostrar();
        if (++n < 3600) setTimeout(esperar, 1000);
      })();
    }).catch(function () { });
  }

  window.FNDCadastro = { iniciar: iniciar, mostrar: mostrar };
})();
