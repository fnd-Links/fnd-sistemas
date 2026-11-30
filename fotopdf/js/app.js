'use strict';
/* FND Foto PDF — tela principal (a mesma no computador e no celular). */
(() => {
  const { $, $$, esc, ico, toast } = U;
  const PC = Plataforma.PC;
  const MAX_FOTOS = 400, MAX_PDFS = 100;
  const LS_OPC = 'fnd_fotopdf_opcoes', LS_TERMOS = 'fnd_fotopdf_termos';
  const TERMO_VERSAO = 1;

  let fotos = [];        // { id, nome, tipo, fonte, w, h, orient, rot, mini, miniUrl, data, carregando }
  let pdfs = [];         // { id, nome, arquivo, paginas, erro }
  let nomeEditado = false, nomeJuntarEditado = false;
  const novoId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const prontas = () => fotos.filter((f) => !f.carregando && !f.erro);

  // ícones nos lugares marcados com data-ico
  const pintarIcones = (raiz) => $$('[data-ico]', raiz).forEach((s) => { if (!s.firstChild) s.innerHTML = ico(s.dataset.ico); });

  // =============================== OPÇÕES ===============================
  const form = $('#opcoes');
  function lerOpcoes() {
    const fd = new FormData(form);
    return { tamanho: fd.get('tamanho'), orientacao: fd.get('orientacao'), porPagina: Number(fd.get('porPagina')), margem: fd.get('margem'), qualidade: fd.get('qualidade'), separado: fd.get('separado') === 'on' };
  }
  function aplicarOpcoes(o) {
    for (const k of ['tamanho', 'orientacao', 'porPagina', 'margem', 'qualidade']) {
      if (o[k] === undefined) continue;
      const r = form.querySelector(`input[name="${k}"][value="${CSS.escape(String(o[k]))}"]`); if (r) r.checked = true;
    }
    form.separado.checked = !!o.separado;
  }
  function opcoesMudaram() {
    const o = lerOpcoes();
    const foto = o.tamanho === 'foto';
    // no tamanho da foto, cada foto é uma página; com PDF separado também
    $$('#campoPorPagina input').forEach((i) => { i.disabled = foto || o.separado; });
    $$('#campoOrientacao input').forEach((i) => { i.disabled = foto; });
    $('#campoPorPagina').classList.toggle('desligado', foto || o.separado);
    $('#campoOrientacao').classList.toggle('desligado', foto);
    try { localStorage.setItem(LS_OPC, JSON.stringify(o)); } catch { /* */ }
    atualizarBotoes(); previa();
  }

  // =============================== PRÉVIA ===============================
  let tPrevia = null;
  function previa() { clearTimeout(tPrevia); tPrevia = setTimeout(desenharPrevia, 60); }
  function desenharPrevia() {
    const el = $('#previa'), info = $('#previaInfo');
    const fs = prontas();
    if (!fs.length) { el.className = 'previa'; el.innerHTML = '<span class="vazia">As páginas aparecem aqui.</span>'; info.textContent = ''; return; }
    const o = lerOpcoes();
    const op = o.separado ? { ...o, porPagina: 1 } : o;
    const paginas = Layout.montar(fs.map((f) => ({ w: f.rot % 180 ? f.h : f.w, h: f.rot % 180 ? f.w : f.h })), op);
    const MAXP = 12, ALT = 96;
    const html = paginas.slice(0, MAXP).map((p, n) => {
      const e = ALT / Math.max(p.w, p.h) * (p.h >= p.w ? 1 : 1);
      const pw = p.w * e, ph = p.h * e;
      const imgs = p.itens.map((it) => {
        const f = fs[it.i];
        const girada = f.rot % 180 !== 0;
        // a miniatura é desenhada sem o giro do usuário: gira por CSS
        const w = it.w * e, h = it.h * e, bw = girada ? h : w, bh = girada ? w : h;
        return `<img src="${f.miniUrl}" alt="" style="left:${(it.x * e + (w - bw) / 2).toFixed(1)}px;top:${(it.y * e + (h - bh) / 2).toFixed(1)}px;width:${bw.toFixed(1)}px;height:${bh.toFixed(1)}px;transform:rotate(${f.rot}deg)">`;
      }).join('');
      return `<div class="pagina-p" style="width:${pw.toFixed(1)}px;height:${ph.toFixed(1)}px">${imgs}<span class="pn">${n + 1}</span></div>`;
    }).join('') + (paginas.length > MAXP ? `<span class="mais">+ ${paginas.length - MAXP} página${paginas.length - MAXP > 1 ? 's' : ''}</span>` : '');
    el.className = 'previa com-num';
    el.innerHTML = html;
    info.textContent = o.separado ? `${fs.length} PDF${fs.length > 1 ? 's' : ''} separado${fs.length > 1 ? 's' : ''}` : `${paginas.length} página${paginas.length > 1 ? 's' : ''}`;
  }

  // =============================== FOTOS ===============================
  function atualizarBotoes() {
    const n = prontas().length, carregando = fotos.some((f) => f.carregando);
    const o = lerOpcoes();
    $('#contagem').textContent = fotos.length ? `${fotos.length} foto${fotos.length > 1 ? 's' : ''}` : '';
    $('#vazio').hidden = fotos.length > 0;
    $('#grade').hidden = !fotos.length;
    $('#btnLimpar').hidden = !fotos.length;
    $('#menuOrdenar').hidden = fotos.length < 2;
    $('#dicaOrdem').hidden = fotos.length < 2;
    const txt = carregando ? 'Abrindo as fotos…' : !n ? 'Gerar PDF' : o.separado && n > 1 ? `Gerar ${n} PDFs` : 'Gerar PDF';
    $('#btnGerarTxt').textContent = txt;
    $('#btnGerar').disabled = $('#btnGerarCel').disabled = !n || carregando;
    $('#btnGerarCel').lastElementChild.textContent = n ? `${txt} (${n})` : txt;
    if (!nomeEditado) form.nome.value = 'Fotos ' + U.nomeData();
    form.nome.placeholder = 'Fotos ' + U.nomeData();
  }

  function cartao(f, i) {
    const li = document.createElement('li');
    li.className = 'foto' + (f.carregando ? (f.abrindo ? ' carregando' : ' na-fila') : '');
    li.dataset.id = f.id;
    li.innerHTML = `<div class="quadro" title="Arraste para mudar a ordem">${f.miniUrl ? `<img src="${f.miniUrl}" alt="" style="transform:rotate(${f.rot}deg)${f.rot % 180 ? ';max-width:' + Math.round(92 * Math.min(1, f.h / f.w)) + '%;max-height:' + Math.round(92 * Math.min(1, f.w / f.h)) + '%' : ''}">` : ''}</div>
      <span class="num">${i + 1}</span>
      <div class="rodape"><span class="nome" title="${esc(f.nome)}">${esc(f.nome)}</span>
        <button type="button" class="acao alca so-cel" data-a="arrastar" aria-label="Arrastar para mudar a ordem">${ico('arrastar')}</button>
        <button type="button" class="acao" data-a="esq" title="Girar para a esquerda" aria-label="Girar para a esquerda">${ico('girarE')}</button>
        <button type="button" class="acao" data-a="dir" title="Girar para a direita" aria-label="Girar para a direita">${ico('girarD')}</button>
        <button type="button" class="acao tirar" data-a="tirar" title="Tirar esta foto" aria-label="Tirar esta foto">${ico('fechar')}</button></div>`;
    return li;
  }
  function desenharGrade() {
    const g = $('#grade');
    const frag = document.createDocumentFragment();
    fotos.forEach((f, i) => frag.appendChild(cartao(f, i)));
    g.replaceChildren(frag);
    atualizarBotoes(); previa();
  }
  let pedidoQuadro = 0;
  function agendarAtualizacao() { if (pedidoQuadro) return; pedidoQuadro = requestAnimationFrame(() => { pedidoQuadro = 0; renumerar(); atualizarBotoes(); previa(); }); }
  function renumerar() { $$('#grade .foto').forEach((li, i) => { const n = li.querySelector('.num'); if (n) n.textContent = i + 1; }); }
  function trocarCartao(f) {
    const li = $(`#grade .foto[data-id="${CSS.escape(f.id)}"]`); if (!li) return;
    li.replaceWith(cartao(f, fotos.indexOf(f)));
  }

  // guarda no aparelho (para não perder se a janela fechar)
  let tOrdem = null;
  const guardarOrdem = () => { clearTimeout(tOrdem); tOrdem = setTimeout(() => { U.Banco.meta('ordem', fotos.filter((f) => !f.carregando).map((f) => f.id)).catch(() => {}); U.Banco.meta('quando', Date.now()).catch(() => {}); }, 300); };
  const guardarFoto = (f) => U.Banco.gravar({ id: f.id, nome: f.nome, tipo: f.tipo, fonte: f.fonte, w: f.w, h: f.h, orient: f.orient, rot: f.rot, mini: f.mini, data: f.data }).catch(() => {});

  async function adicionar(lista) {
    const arquivos = Array.from(lista || []);
    if (!arquivos.length) return;
    const imgs = [], outros = [];
    for (const a of arquivos) (/\.pdf$/i.test(a.name) || a.type === 'application/pdf' ? outros : imgs).push(a);
    if (outros.length) { trocarAba('juntar'); adicionarPdfs(outros); if (!imgs.length) return; toast('Os PDFs foram para a aba "Juntar PDFs".'); trocarAba('fotos'); }
    const cabe = Math.max(0, MAX_FOTOS - fotos.length);
    if (imgs.length > cabe) toast(`Cabem até ${MAX_FOTOS} fotos por vez. ${imgs.length - cabe} ficaram de fora.`, 'erro');
    const novos = imgs.slice(0, cabe).map((a) => ({ id: novoId(), nome: a.name || 'foto', arquivo: a, data: a.lastModified || Date.now(), rot: 0, carregando: true }));
    if (!novos.length) return;
    fotos.push(...novos);
    desenharGrade();
    const erros = [];
    let k = 0;
    const trabalhador = async () => {
      while (k < novos.length) {
        const f = novos[k++];
        f.abrindo = true; const liF = $(`#grade .foto[data-id="${CSS.escape(f.id)}"]`); if (liF) { liF.classList.remove('na-fila'); liF.classList.add('carregando'); }
        try {
          const r = await Imagem.ler(f.arquivo);
          Object.assign(f, r, { carregando: false, abrindo: false });
          f.miniUrl = URL.createObjectURL(r.miniatura); f.mini = r.miniatura; delete f.miniatura; delete f.arquivo;
          if (fotos.includes(f)) { trocarCartao(f); guardarFoto(f); }
        } catch (e) {
          erros.push(`${f.nome}: ${e.message}`);
          fotos = fotos.filter((x) => x !== f);
          const li = $(`#grade .foto[data-id="${CSS.escape(f.id)}"]`); if (li) li.remove();
        }
        agendarAtualizacao();
      }
    };
    // duas de cada vez no PC; uma de cada vez no celular (memória)
    await Promise.all(Array.from({ length: U.CELULAR ? 1 : 2 }, trabalhador));
    guardarOrdem();
    if (erros.length) {
      const j = U.janela(`<h2>${ico('info')} ${erros.length === 1 ? 'Uma foto não entrou' : erros.length + ' fotos não entraram'}</h2>
        <ul class="lista-erros">${erros.slice(0, 30).map((e) => `<li>${esc(e)}</li>`).join('')}</ul>${erros.length > 30 ? `<p>… e mais ${erros.length - 30}.</p>` : ''}
        <div class="botoes"><button class="btn primario" data-fechar>Entendi</button></div>`, { classe: 'pequena' });
      j.el.querySelector('[data-fechar]').focus();
    }
  }

  function girar(id, dir) {
    const f = fotos.find((x) => x.id === id); if (!f || f.carregando) return;
    f.rot = (f.rot + (dir > 0 ? 90 : 270)) % 360;
    trocarCartao(f); previa(); guardarFoto(f);
  }
  function tirar(id) {
    const f = fotos.find((x) => x.id === id); if (!f) return;
    fotos = fotos.filter((x) => x !== f);
    if (f.miniUrl) URL.revokeObjectURL(f.miniUrl);
    const li = $(`#grade .foto[data-id="${CSS.escape(id)}"]`); if (li) li.remove();
    renumerar(); atualizarBotoes(); previa();
    U.Banco.apagar(id).catch(() => {}); guardarOrdem();
  }
  async function limparFotos(perguntar) {
    if (perguntar && !(await U.confirmar(`Tirar as ${fotos.length} fotos da lista?\n\nAs fotos originais não são apagadas do aparelho.`, { sim: 'Tirar todas', perigo: true }))) return;
    fotos.forEach((f) => f.miniUrl && URL.revokeObjectURL(f.miniUrl));
    fotos = []; nomeEditado = false;
    desenharGrade();
    U.Banco.limpar().catch(() => {});
  }
  function ordenar(como) {
    if (como === 'nome') fotos.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true, sensitivity: 'base' }));
    else if (como === 'data') fotos.sort((a, b) => (a.data || 0) - (b.data || 0));
    else if (como === 'inverter') fotos.reverse();
    desenharGrade(); guardarOrdem();
  }

  // ---------- arrastar para mudar a ordem (mouse, toque e caneta) ----------
  function arrastavel({ lista, item, alca, soAlcaNoToque, aoSoltar }) {
    let ar = null;
    lista.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const pelaAlca = e.target.closest(alca);
      const porItem = !e.target.closest('button') && e.target.closest(item === '.foto' ? '.quadro' : '___');
      if (!pelaAlca && !(porItem && !(soAlcaNoToque && e.pointerType !== 'mouse'))) return;
      const el = e.target.closest(item); if (!el) return;
      ar = { el, x: e.clientX, y: e.clientY, id: e.pointerId, ativo: false };
      if (pelaAlca) e.preventDefault();
    });
    const mover = (e) => {
      if (!ar || e.pointerId !== ar.id) return;
      if (!ar.ativo) {
        if (Math.hypot(e.clientX - ar.x, e.clientY - ar.y) < 6) return;
        ar.ativo = true;
        ar.el.classList.add('arrastando');
        const r = ar.el.getBoundingClientRect();
        ar.fant = ar.el.cloneNode(true); ar.fant.classList.remove('arrastando'); ar.fant.classList.add('fantasma');
        ar.fant.style.width = r.width + 'px'; ar.dx = e.clientX - r.left; ar.dy = e.clientY - r.top;
        document.body.appendChild(ar.fant);
        document.body.style.userSelect = 'none';
      }
      e.preventDefault();
      ar.fant.style.left = (e.clientX - ar.dx) + 'px'; ar.fant.style.top = (e.clientY - ar.dy) + 'px';
      const sob = document.elementFromPoint(e.clientX, e.clientY);
      const alvo = sob && sob.closest(item);
      if (alvo && alvo !== ar.el && alvo.parentNode === lista) {
        const filhos = Array.from(lista.children), de = filhos.indexOf(ar.el), para = filhos.indexOf(alvo);
        lista.insertBefore(ar.el, de < para ? alvo.nextSibling : alvo);
        renumerarLista(lista);
      }
      // rola a tela perto das bordas
      const borda = 60, vh = window.innerHeight;
      if (e.clientY < borda + 50) window.scrollBy(0, -12); else if (e.clientY > vh - borda - (U.CELULAR ? 70 : 0)) window.scrollBy(0, 12);
    };
    const soltar = (e) => {
      if (!ar || (e && e.pointerId !== ar.id)) return;
      if (ar.ativo) {
        ar.el.classList.remove('arrastando'); if (ar.fant) ar.fant.remove();
        document.body.style.userSelect = '';
        aoSoltar(Array.from(lista.children).map((li) => li.dataset.id));
      }
      ar = null;
    };
    window.addEventListener('pointermove', mover, { passive: false });
    window.addEventListener('pointerup', soltar); window.addEventListener('pointercancel', soltar);
  }
  function renumerarLista(lista) { Array.from(lista.children).forEach((li, i) => { const n = li.querySelector('.num'); if (n) n.textContent = i + 1; }); }

  // =============================== GERAR ===============================
  function janelaProgresso(titulo) {
    let cancelou = false;
    const j = U.janela(`<h2>${ico('pdf')} ${esc(titulo)}</h2><div class="progresso"><i></i></div><div class="prog-txt">Começando…</div>
      <div class="botoes"><button class="btn" data-cancelar>Cancelar</button></div>`, { classe: 'pequena', fixa: true });
    j.el.querySelector('[data-cancelar]').onclick = () => { cancelou = true; j.el.querySelector('.prog-txt').textContent = 'Cancelando…'; };
    return {
      progresso: (feitas, total, txt) => { j.el.querySelector('.progresso i').style.width = (total ? Math.round(feitas / total * 100) : 0) + '%'; j.el.querySelector('.prog-txt').textContent = txt; },
      cancelado: () => cancelou,
      fechar: j.fechar,
    };
  }

  function nomesUnicos(lista) {
    const usados = new Map();
    return lista.map((n) => { const k = n.toLowerCase(); const c = usados.get(k) || 0; usados.set(k, c + 1); return c ? `${n} (${c + 1})` : n; });
  }

  async function gerar() {
    const fs = prontas(); if (!fs.length) return;
    fecharPainelCel();
    const o = lerOpcoes();
    const nome = U.nomeArquivo(form.nome.value, 'Fotos ' + U.nomeData());
    const p = janelaProgresso(o.separado && fs.length > 1 ? 'Gerando os PDFs' : 'Gerando o PDF');
    const t0 = performance.now();
    try {
      let arquivos, paginas;
      if (o.separado) {
        const nomes = nomesUnicos(fs.map((f) => U.nomeArquivo(f.nome.replace(/\.[a-z0-9]{2,5}$/i, ''), 'Foto')));
        arquivos = await Gerador.umPorFoto(fs, o, { progresso: p.progresso, cancelado: p.cancelado, nomes });
        paginas = arquivos.length;
      } else {
        const r = await Gerador.fotosParaPdf(fs, o, { titulo: nome, progresso: p.progresso, cancelado: p.cancelado });
        arquivos = [{ nome, bytes: r.bytes }]; paginas = r.paginas;
      }
      p.progresso(1, 1, PC ? 'Salvando…' : 'Pronto!');
      const salvos = await Plataforma.salvar(arquivos, o.separado && arquivos.length > 1 ? nome : '');
      p.fechar();
      mostrarPronto({ salvos, arquivos, paginas, nome, separado: o.separado && arquivos.length > 1, ms: performance.now() - t0, aoNovo: () => limparFotos(false) });
    } catch (e) {
      p.fechar();
      if (e && e.message === 'cancelado') return toast('Cancelado.');
      U.janela(`<h2>${ico('info')} Não deu certo</h2><p>${esc(e && e.message || e)}</p>
        <p class="det">Se o aparelho estiver com pouca memória, tente com menos fotos ou com a qualidade <b>Menor</b>.</p>
        <div class="botoes"><button class="btn primario" data-fechar>Fechar</button></div>`, { classe: 'pequena' });
    }
  }

  function mostrarPronto({ salvos, arquivos, paginas, nome, separado, aoNovo, juntar }) {
    const total = arquivos.reduce((t, a) => t + a.bytes.length, 0);
    const titulo = separado ? `${arquivos.length} PDFs prontos!` : 'PDF pronto!';
    const det = separado ? `${arquivos.length} arquivos · ${U.tamanho(total)}` : `${paginas} página${paginas > 1 ? 's' : ''} · ${U.tamanho(total)}`;
    let acoes = '';
    if (PC) {
      acoes = separado
        ? `<button class="btn primario largo" data-a="pasta">${ico('pasta')} Abrir a pasta</button>`
        : `<button class="btn primario" data-a="abrir">${ico('abrir')} Abrir o PDF</button><button class="btn" data-a="pasta">${ico('pasta')} Mostrar na pasta</button>`;
    } else {
      const pode = !!Plataforma.podeCompartilhar(salvos);
      acoes = (pode ? `<button class="btn primario largo" data-a="compartilhar">${ico('compartilhar')} Compartilhar (WhatsApp, e-mail…)</button>` : '')
        + `<button class="btn ${pode ? '' : 'primario'}" data-a="baixar">${ico('baixar')} ${separado ? 'Baixar todos (.zip)' : 'Salvar no aparelho'}</button>`
        + (separado ? '' : `<button class="btn" data-a="ver">${ico('abrir')} Ver o PDF</button>`);
    }
    const local = PC && salvos[0] && salvos[0].pasta ? `<p class="local">Salvo em: ${esc(separado ? salvos[0].pasta : salvos[0].caminho)}</p>` : '';
    const j = U.janela(`<div class="pronto"><div class="pronto-ico">${ico('ok')}</div><h2>${titulo}</h2>
      <div class="arq">${esc(separado ? nome : (salvos[0].nome || nome + '.pdf'))}</div><div class="det">${det}</div>
      <div class="acoes">${acoes}</div>${local}
      <div class="botoes" style="justify-content:center"><button class="btn leve" data-a="novo">${juntar ? 'Juntar outros' : 'Começar outro PDF'}</button><button class="btn leve" data-fechar>Fechar</button></div></div>`);
    j.el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      try {
        if (b.dataset.a === 'abrir') await Plataforma.api('abrir', { metodo: 'POST', corpo: { id: salvos[0].id } });
        else if (b.dataset.a === 'pasta') await Plataforma.api('mostrar', { metodo: 'POST', corpo: { id: salvos[0].id } });
        else if (b.dataset.a === 'compartilhar') { if (!(await Plataforma.compartilhar(salvos, nome))) toast('Este aparelho não deixou compartilhar. Use "Salvar no aparelho".', 'erro'); }
        else if (b.dataset.a === 'baixar') { await Plataforma.baixarVarios(salvos, nome); toast(U.IOS ? 'Escolha "Salvar em Arquivos" para guardar.' : 'Salvo na pasta Downloads.', 'ok'); }
        else if (b.dataset.a === 'ver') { const u = URL.createObjectURL(salvos[0].blob); window.open(u, '_blank', 'noopener'); setTimeout(() => URL.revokeObjectURL(u), 120000); }
        else if (b.dataset.a === 'novo') { j.fechar(); if (aoNovo) aoNovo(); }
      } catch (err) { toast(err.message, 'erro'); }
    });
    const pri = j.el.querySelector('.btn.primario'); if (pri) pri.focus();
  }

  // =============================== JUNTAR PDFs ===============================
  function desenharPdfs() {
    const ul = $('#listaPdf');
    ul.innerHTML = pdfs.map((p, i) => `<li class="item-pdf" data-id="${esc(p.id)}"><span class="alca-pdf" title="Arraste para mudar a ordem">${ico('arrastar')}</span>
      <span class="num">${i + 1}</span><span class="doc">PDF</span>
      <span class="info"><b title="${esc(p.nome)}">${esc(p.nome)}</b><small class="${p.erro ? 'erro' : ''}">${p.erro ? esc(p.erro) : p.paginas == null ? 'contando as páginas…' : `${p.paginas} página${p.paginas > 1 ? 's' : ''} · ${U.tamanho(p.arquivo.size)}`}</small></span>
      <button type="button" class="acao" data-a="tirar" title="Tirar da lista" aria-label="Tirar da lista">${ico('fechar')}</button></li>`).join('');
    const ok = pdfs.filter((p) => !p.erro && p.paginas != null);
    $('#vazioPdf').hidden = pdfs.length > 0;
    $('#btnLimparPdf').hidden = !pdfs.length;
    $('#juntarRodape').hidden = !pdfs.length;
    const tot = ok.reduce((t, p) => t + p.paginas, 0);
    $('#contagemPdf').textContent = pdfs.length ? `${pdfs.length} PDF${pdfs.length > 1 ? 's' : ''}${tot ? ' · ' + tot + ' páginas' : ''}` : '';
    $('#btnJuntar').disabled = ok.length < 2 || pdfs.some((p) => p.paginas == null && !p.erro) || pdfs.some((p) => p.erro);
    if (!nomeJuntarEditado) $('#nomeJuntar').value = 'PDFs juntados ' + U.nomeData();
  }
  async function adicionarPdfs(lista) {
    const arqs = Array.from(lista || []);
    const recusados = [];
    for (const a of arqs) {
      if (pdfs.length >= MAX_PDFS) { recusados.push(`${a.name}: cabem até ${MAX_PDFS} PDFs`); continue; }
      const cab = new Uint8Array(await a.slice(0, 1024).arrayBuffer());
      const txt = String.fromCharCode.apply(null, cab);
      if (!/%PDF-/.test(txt)) { recusados.push(`${a.name}: não é um PDF`); continue; }
      if (a.size > 300 * 1048576) { recusados.push(`${a.name}: grande demais (máximo 300 MB)`); continue; }
      pdfs.push({ id: novoId(), nome: a.name, arquivo: a, paginas: null });
    }
    if (recusados.length) toast(recusados.slice(0, 3).join(' · '), 'erro');
    desenharPdfs();
    for (const p of pdfs.filter((x) => x.paginas == null && !x.erro)) {
      const r = await Gerador.contarPaginas(p.arquivo).catch(() => ({ erro: 'não consegui ler' }));
      if (r.erro) p.erro = r.erro; else p.paginas = r.paginas;
      desenharPdfs();
    }
  }
  async function juntar() {
    const lista = pdfs.filter((p) => !p.erro); if (lista.length < 2) return;
    const nome = U.nomeArquivo($('#nomeJuntar').value, 'PDFs juntados ' + U.nomeData());
    const p = janelaProgresso('Juntando os PDFs');
    try {
      const r = await Gerador.juntar(lista, { titulo: nome, progresso: p.progresso, cancelado: p.cancelado });
      p.progresso(1, 1, PC ? 'Salvando…' : 'Pronto!');
      const arquivos = [{ nome, bytes: r.bytes }];
      const salvos = await Plataforma.salvar(arquivos, '');
      p.fechar();
      mostrarPronto({ salvos, arquivos, paginas: r.paginas, nome, juntar: true, aoNovo: () => { pdfs = []; nomeJuntarEditado = false; desenharPdfs(); } });
    } catch (e) {
      p.fechar();
      if (e && e.message === 'cancelado') return toast('Cancelado.');
      U.janela(`<h2>${ico('info')} Não deu certo</h2><p>${esc(e.message)}</p><div class="botoes"><button class="btn primario" data-fechar>Fechar</button></div>`, { classe: 'pequena' });
    }
  }

  // =============================== ABAS, CELULAR ===============================
  function trocarAba(a) {
    $$('.abas button').forEach((b) => { const s = b.dataset.aba === a; b.classList.toggle('ativa', s); b.setAttribute('aria-selected', s); });
    $('#abaFotos').hidden = a !== 'fotos'; $('#abaJuntar').hidden = a !== 'juntar';
  }
  const abrirPainelCel = () => { document.body.classList.add('painel-aberto'); };
  const fecharPainelCel = () => { document.body.classList.remove('painel-aberto'); };

  // =============================== TERMOS ===============================
  let termosTexto = null;
  async function lerTermos() {
    if (termosTexto == null) { try { termosTexto = await (await fetch('termos.txt', { cache: 'no-cache' })).text(); } catch { termosTexto = 'Não consegui abrir os termos agora.'; } }
    return termosTexto;
  }
  function termosAceitos() {
    if (PC && Plataforma.info && Plataforma.info.termos) return true;
    try { const t = JSON.parse(localStorage.getItem(LS_TERMOS) || 'null'); return !!(t && t.termo >= TERMO_VERSAO); } catch { return false; }
  }
  async function pedirTermos() {
    const txt = await lerTermos();
    return new Promise((ok) => {
      const j = U.janela(`<h2><img src="img/logo-128.png" alt="" width="40" height="40"> Termos de uso do FND Foto PDF</h2>
        <p>Antes de começar, leia e aceite os Termos de uso. Em resumo: o programa é <b>grátis</b>; as fotos e os PDFs ficam <b>só no seu aparelho</b>; o cadastro de boas-vindas vai para a FND Sistemas, conforme a LGPD.</p>
        <div class="termos-txt">${esc(txt)}</div>
        <label class="chk"><input type="checkbox" id="aceito"><span><b>Li e aceito</b> os Termos de uso</span></label>
        <div class="botoes"><button class="btn primario" id="btnAceitar" disabled>Continuar</button></div>`, { classe: 'larga', fixa: true });
      const c = j.el.querySelector('#aceito'), b = j.el.querySelector('#btnAceitar');
      c.addEventListener('change', () => { b.disabled = !c.checked; });
      b.addEventListener('click', async () => {
        if (!c.checked) return;
        const reg = { termo: TERMO_VERSAO, quando: new Date().toISOString(), versao: (Plataforma.info && Plataforma.info.versao) || '' };
        try { localStorage.setItem(LS_TERMOS, JSON.stringify(reg)); } catch { /* */ }
        if (PC) await Plataforma.api('termos', { metodo: 'POST', corpo: { aceito: true, termo: TERMO_VERSAO } }).catch(() => {});
        j.fechar(); ok();
      });
    });
  }

  // =============================== CONFIGURAÇÕES ===============================
  async function abrirAjustes() {
    const inf = Plataforma.info || {};
    const blocoPc = PC ? `
      <section><h3>${ico('pasta')} Onde salvar os PDFs</h3><p><code id="ajPasta">${esc(inf.pasta || '')}</code></p>
        <div class="linha"><button class="btn" data-a="procurar">${ico('pasta')} Escolher outra pasta…</button><button class="btn leve" data-a="abrirPasta">Abrir a pasta</button><button class="btn leve" data-a="padrao">Voltar para Documentos</button></div></section>
      <section><h3>${ico('baixar')} Atualização</h3><div id="ajAtual"><p>Carregando…</p></div></section>` : `
      <section><h3>${ico('baixar')} App no celular</h3>
        ${Plataforma.instalado() ? '<p class="ok-txt">Instalado na tela inicial. Funciona sem internet.</p>' : U.IOS
        ? '<p>No iPhone: toque em <b>Compartilhar</b> ⬆️ e depois em <b>Adicionar à Tela de Início</b>. Depois disso o app abre sem internet.</p>'
        : '<p>Instale na tela inicial para abrir como app, mesmo sem internet.</p><div class="linha"><button class="btn primario" data-a="instalar">Instalar o app</button></div><p class="det">Se o botão não aparecer: menu ⋮ do Chrome → <b>Adicionar à tela inicial</b>.</p>'}
        <div class="linha"><button class="btn" data-a="nova">Procurar versão nova</button></div></section>`;
    const j = U.janela(`<div class="ajustes"><h2>${ico('engrenagem')} Configurações</h2>
      <p>FND Foto PDF <b>v${esc(inf.versao || '')}</b> · grátis · FND Sistemas</p>
      ${blocoPc}
      <section><h3>${ico('cadeado')} Privacidade</h3><p>As fotos e os PDFs são feitos <b>neste aparelho</b> e não são enviados para a internet. As fotos ficam guardadas aqui até você clicar em <b>Limpar</b> ou começar outro PDF, para não se perderem se a janela fechar.</p>
        <div class="linha"><button class="btn" data-a="termos">Ler os Termos de uso</button><button class="btn leve" data-a="esquecer">Apagar as fotos guardadas</button></div></section>
      <section><h3>${ico('whats')} Suporte</h3><p>Dúvidas, sugestões ou problemas: fale com a FND Sistemas pelo WhatsApp.</p>
        <div class="linha"><a class="btn" href="https://wa.me/5511960124439?text=${encodeURIComponent('Olá! Uso o FND Foto PDF ' + (inf.versao || '') + ' e preciso de ajuda.')}" target="_blank" rel="noopener">${ico('whats')} WhatsApp (11) 96012-4439</a><button class="btn leve fndp-esconder" data-a="fnd">Conheça os outros sistemas</button></div></section>
      <section><h3>${ico('info')} Programas de terceiros</h3><p>pdf-lib (MIT) · libheif / heic-to (LGPL-3.0, leitura de fotos HEIC) · fflate (MIT). As licenças vão na pasta <code>vendor</code>.</p></section>
      <div class="botoes"><button class="btn primario" data-fechar>Fechar</button></div></div>`, { classe: 'larga' });
    if (PC) mostrarAtualizacao(j.el.querySelector('#ajAtual'));
    j.el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      try {
        const a = b.dataset.a;
        if (a === 'procurar') { b.disabled = true; const r = await Plataforma.api('pasta/escolher', { metodo: 'POST', corpo: {} }).finally(() => { b.disabled = false; }); if (r.pasta) { j.el.querySelector('#ajPasta').textContent = r.pasta; Plataforma.info.pasta = r.pasta; toast('Pasta trocada.', 'ok'); } }
        else if (a === 'padrao') { const r = await Plataforma.api('pasta', { metodo: 'POST', corpo: { padrao: true } }); j.el.querySelector('#ajPasta').textContent = r.pasta; Plataforma.info.pasta = r.pasta; toast('Voltou para Documentos.', 'ok'); }
        else if (a === 'abrirPasta') await Plataforma.api('mostrar', { metodo: 'POST', corpo: {} });
        else if (a === 'termos') { const t = await lerTermos(); U.janela(`<h2>Termos de uso</h2><div class="termos-txt">${esc(t)}</div><div class="botoes"><button class="btn primario" data-fechar>Fechar</button></div>`, { classe: 'larga' }); }
        else if (a === 'esquecer') { if (await U.confirmar('Apagar as fotos guardadas neste aparelho e limpar a lista?', { sim: 'Apagar', perigo: true })) { await limparFotos(false); toast('Pronto: nada ficou guardado.', 'ok'); } }
        else if (a === 'fnd') { j.fechar(); window.FNDPainel && FNDPainel.abrir(); }
        else if (a === 'instalar') { if (!(await Plataforma.instalar())) toast('Use o menu ⋮ do Chrome → "Adicionar à tela inicial".'); }
        else if (a === 'nova') { b.disabled = true; const tem = await Plataforma.procurarNova(); b.disabled = false; toast(tem ? 'Tem versão nova: aparece o aviso no topo.' : 'Você já está com a versão mais nova.', 'ok'); }
        else if (a === 'verificar' || a === 'instalarAtual') {
          b.disabled = true; b.textContent = a === 'verificar' ? 'Verificando…' : 'Instalando…';
          await Plataforma.api(a === 'verificar' ? 'atualizacao/verificar' : 'atualizacao/instalar', { metodo: 'POST', corpo: {} });
          if (a === 'instalarAtual') { toast('Instalando… a janela volta sozinha em alguns segundos.', 'ok'); esperarVolta(); }
          mostrarAtualizacao(j.el.querySelector('#ajAtual'));
        }
      } catch (err) { toast(err.message, 'erro'); mostrarAtualizacao(j.el.querySelector('#ajAtual')); }
    });
    j.el.addEventListener('change', async (e) => {
      if (e.target.id === 'ajPref') { try { await Plataforma.api('atualizacao/preferencia', { metodo: 'POST', corpo: { pref: e.target.value } }); toast('Salvo.', 'ok'); } catch (err) { toast(err.message, 'erro'); } }
    });
  }
  async function mostrarAtualizacao(el) {
    if (!el) return;
    let s; try { s = await Plataforma.api('atualizacao'); } catch (e) { el.innerHTML = `<p class="erro-txt">${esc(e.message)}</p>`; return; }
    const quando = s.verificado_em ? new Date(s.verificado_em).toLocaleString('pt-BR') : 'ainda não';
    const disp = s.disponivel;
    el.innerHTML = `<p>Versão instalada: <b>${esc(s.versao)}</b>. Última verificação: ${esc(quando)}.</p>
      ${s.erro ? `<p class="erro-txt">${esc(s.erro)}</p>` : ''}
      ${disp ? `<p class="ok-txt">Versão nova pronta: ${esc(disp.versao)}</p>${(disp.novidades || []).map((n) => `<div class="novidades"><b>v${esc(n.versao)}</b>\n${esc(n.texto)}</div>`).join('')}` : s.verificado_em && !s.erro ? '<p class="ok-txt">Você está com a versão mais nova.</p>' : ''}
      <div class="linha"><button class="btn" data-a="verificar">Verificar agora</button>${disp ? '<button class="btn primario" data-a="instalarAtual">Instalar agora</button>' : ''}
        <label>Ao sair versão nova: <select id="ajPref"><option value="auto">instalar sozinho</option><option value="avisar">só avisar</option><option value="desligado">não procurar</option></select></label></div>
      ${s.novidadesInstalada ? `<details><summary>O que mudou na versão instalada</summary><div class="novidades">${esc(s.novidadesInstalada.texto)}</div></details>` : ''}`;
    const sel = el.querySelector('#ajPref'); if (sel) sel.value = s.pref || 'auto';
  }
  function esperarVolta() {
    let n = 0;
    const t = setInterval(async () => {
      n++;
      try { const r = await fetch('__fnd/ping', { cache: 'no-store' }); if (r.ok && n > 3) { clearInterval(t); location.reload(); } } catch { /* reiniciando */ }
      if (n > 90) clearInterval(t);
    }, 1000);
  }
  async function avisoAtualizacaoPc() {
    if (!PC) return;
    try {
      const s = await Plataforma.api('atualizacao');
      const a = $('#avisoTopo');
      if (s.disponivel) { a.hidden = false; a.innerHTML = `${ico('baixar')} <span>Versão nova do FND Foto PDF pronta: <b>${esc(s.disponivel.versao)}</b>.</span><button class="btn primario" id="avAtual">Ver e instalar</button>`; $('#avAtual').onclick = abrirAjustes; }
      else a.hidden = true;
      // "O que mudou" na primeira abertura depois de atualizar
      const vista = localStorage.getItem('fnd_fotopdf_versao_vista');
      if (s.novidadesInstalada && vista && vista !== s.versao) U.janela(`<h2>${ico('ok')} Atualizado para a v${esc(s.versao)}</h2><div class="novidades">${esc(s.novidadesInstalada.texto)}</div><div class="botoes"><button class="btn primario" data-fechar>Entendi</button></div>`);
      localStorage.setItem('fnd_fotopdf_versao_vista', s.versao);
    } catch { /* */ }
  }

  // =============================== RESTAURAR ===============================
  async function restaurar() {
    try {
      const quando = await U.Banco.meta('quando');
      const reg = await U.Banco.todas();
      if (!reg || !reg.length) return;
      if (quando && Date.now() - quando > 7 * 86400e3) { await U.Banco.limpar(); return; }   // mais de 7 dias: some
      const ordem = (await U.Banco.meta('ordem')) || [];
      const pos = new Map(ordem.map((id, i) => [id, i]));
      reg.sort((a, b) => (pos.has(a.id) ? pos.get(a.id) : 1e9) - (pos.has(b.id) ? pos.get(b.id) : 1e9));
      fotos = reg.filter((r) => r.fonte && r.mini).map((r) => ({ ...r, rot: r.rot || 0, miniUrl: URL.createObjectURL(r.mini) }));
      desenharGrade();
      if (fotos.length) toast(`Suas ${fotos.length} foto${fotos.length > 1 ? 's' : ''} da última vez continuam aqui.`);
    } catch { /* aparelho sem IndexedDB: segue sem guardar */ }
  }

  // =============================== INÍCIO ===============================
  async function iniciar() {
    pintarIcones(document);
    try { const o = JSON.parse(localStorage.getItem(LS_OPC) || 'null'); if (o) aplicarOpcoes(o); } catch { /* */ }
    await Plataforma.carregarInfo().catch((e) => toast(e.message, 'erro'));
    const inf = Plataforma.info || {};
    $('#versaoTopo').textContent = inf.versao ? 'v' + inf.versao + (PC ? '' : ' · grátis') : 'grátis';
    document.body.classList.toggle('modo-pc', PC); document.body.classList.toggle('modo-celular', !PC);
    if (!Camera.suportada() && !U.CELULAR) $('#btnCamera').hidden = true;
    Plataforma.manterVivo();
    Plataforma.registrarSW(() => {
      const a = $('#avisoTopo'); a.hidden = false;
      a.innerHTML = `${ico('baixar')} <span>Versão nova do app pronta.</span><button class="btn primario" id="avNova">Atualizar agora</button>`;
      $('#avNova').onclick = () => Plataforma.aplicarNova();
    });

    // eventos — fotos
    const entrada = $('#entradaFotos');
    const escolher = () => { entrada.value = ''; entrada.click(); };
    $('#btnEscolher').onclick = escolher;
    entrada.onchange = () => adicionar(entrada.files);
    const camEntrada = $('#entradaCamera');
    camEntrada.onchange = () => adicionar(camEntrada.files);
    const camera = () => {
      if (Camera.suportada()) Camera.abrir({ aoFoto: (arq) => adicionar([arq]), alternativa: U.CELULAR ? () => { camEntrada.value = ''; camEntrada.click(); } : null });
      else { camEntrada.value = ''; camEntrada.click(); }
    };
    $('#btnCamera').onclick = camera;
    $('#vazio').addEventListener('click', (e) => {
      const b = e.target.closest('[data-acao]');
      if (b) { if (b.dataset.acao === 'camera') camera(); else escolher(); return; }
      if (!U.CELULAR || window.innerWidth >= 900) escolher();
    });
    $('#btnLimpar').onclick = () => limparFotos(true);
    $('#grade').addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const id = b.closest('.foto').dataset.id;
      if (b.dataset.a === 'esq') girar(id, -1); else if (b.dataset.a === 'dir') girar(id, 1); else if (b.dataset.a === 'tirar') tirar(id);
    });
    arrastavel({ lista: $('#grade'), item: '.foto', alca: '.alca', soAlcaNoToque: true, aoSoltar: (ids) => {
      const m = new Map(fotos.map((f) => [f.id, f])); fotos = ids.map((id) => m.get(id)).filter(Boolean); previa(); guardarOrdem();
    } });
    const menuOrd = $('#menuOrdenar .lista-ordenar');
    $('#btnOrdenar').onclick = (e) => { e.stopPropagation(); menuOrd.hidden = !menuOrd.hidden; };
    menuOrd.addEventListener('click', (e) => { const b = e.target.closest('[data-ord]'); if (b) { menuOrd.hidden = true; ordenar(b.dataset.ord); } });
    document.addEventListener('click', () => { menuOrd.hidden = true; });

    form.addEventListener('change', opcoesMudaram);
    form.nome.addEventListener('input', () => { nomeEditado = true; });
    form.addEventListener('submit', (e) => e.preventDefault());
    $('#btnGerar').onclick = gerar; $('#btnGerarCel').onclick = gerar;
    $('#btnOpcoesCel').onclick = abrirPainelCel;
    $('[data-fechar-painel]').onclick = fecharPainelCel;
    document.addEventListener('click', (e) => { if (document.body.classList.contains('painel-aberto') && !e.target.closest('#painel') && !e.target.closest('#btnOpcoesCel')) fecharPainelCel(); });

    // eventos — juntar
    const entradaPdf = $('#entradaPdf');
    const escolherPdf = () => { entradaPdf.value = ''; entradaPdf.click(); };
    $('#btnEscolherPdf').onclick = escolherPdf;
    $('#vazioPdf').onclick = escolherPdf;
    entradaPdf.onchange = () => adicionarPdfs(entradaPdf.files);
    $('#btnLimparPdf').onclick = () => { pdfs = []; nomeJuntarEditado = false; desenharPdfs(); };
    $('#listaPdf').addEventListener('click', (e) => { const b = e.target.closest('[data-a="tirar"]'); if (!b) return; const id = b.closest('.item-pdf').dataset.id; pdfs = pdfs.filter((p) => p.id !== id); desenharPdfs(); });
    arrastavel({ lista: $('#listaPdf'), item: '.item-pdf', alca: '.alca-pdf', soAlcaNoToque: true, aoSoltar: (ids) => { const m = new Map(pdfs.map((p) => [p.id, p])); pdfs = ids.map((id) => m.get(id)).filter(Boolean); desenharPdfs(); } });
    $('#nomeJuntar').addEventListener('input', () => { nomeJuntarEditado = true; });
    $('#btnJuntar').onclick = juntar;

    // abas
    $$('.abas button').forEach((b) => { b.onclick = () => trocarAba(b.dataset.aba); });

    // arrastar arquivos para a janela (PC)
    let contaArrasto = 0;
    const temArquivos = (e) => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
    window.addEventListener('dragenter', (e) => { if (!temArquivos(e)) return; e.preventDefault(); contaArrasto++; $('#soltar').hidden = false; });
    window.addEventListener('dragleave', (e) => { if (!temArquivos(e)) return; contaArrasto = Math.max(0, contaArrasto - 1); if (!contaArrasto) $('#soltar').hidden = true; });
    window.addEventListener('dragover', (e) => { if (temArquivos(e)) e.preventDefault(); });
    window.addEventListener('drop', (e) => {
      if (!temArquivos(e)) return;
      e.preventDefault(); contaArrasto = 0; $('#soltar').hidden = true;
      const fs = Array.from(e.dataTransfer.files || []);
      if ($('#abaJuntar').hidden) adicionar(fs); else adicionarPdfs(fs.filter((f) => /\.pdf$/i.test(f.name) || f.type === 'application/pdf')), fs.some((f) => !/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') && adicionar(fs.filter((f) => !/\.pdf$/i.test(f.name) && f.type !== 'application/pdf')).then(() => toast('As fotos foram para a aba "Fotos → PDF".'));
    });
    // colar imagem (Ctrl+V)
    document.addEventListener('paste', (e) => {
      if (e.target.closest && e.target.closest('input, textarea')) return;
      const fs = Array.from((e.clipboardData && e.clipboardData.files) || []).filter((f) => /^image\//.test(f.type));
      if (fs.length) { e.preventDefault(); trocarAba('fotos'); adicionar(fs.map((f, i) => new File([f], f.name && f.name !== 'image.png' ? f.name : `Colada ${U.nomeData()} (${i + 1}).png`, { type: f.type, lastModified: Date.now() }))); }
    });

    $('#btnAjustes').onclick = abrirAjustes;
    opcoesMudaram();
    desenharPdfs();
    await restaurar();
    // fotos que chegaram pelo "Compartilhar → FND Foto PDF" do Android
    if (/[?&]compartilhado=1/.test(location.search)) {
      history.replaceState(null, '', location.pathname);
      try {
        const c = await caches.open('fnd-fotopdf-compartilhado');
        const chaves = await c.keys(), arqs = [];
        for (const k of chaves) { const r = await c.match(k); if (r) arqs.push(new File([await r.blob()], decodeURIComponent(r.headers.get('X-Nome') || 'foto'), { type: r.headers.get('Content-Type') || '' })); await c.delete(k); }
        if (arqs.length) adicionar(arqs);
      } catch { /* */ }
    }

    // termos (uma vez) → painel FND Sistemas e cadastro de boas-vindas (kit v2.2)
    if (!termosAceitos()) await pedirTermos();
    if (window.FNDPainel) {
      FNDPainel.iniciar({ endpoint: PC ? 'api/fnd/links' : 'fnd-links.json', botao: false, tema: 'escuro' });
      $('#btnFnd').onclick = () => FNDPainel.abrir();
    }
    if (window.FNDCadastro) FNDCadastro.iniciar({ endpoint: 'api/fnd/cadastro', sistema: 'FND Foto PDF', pronto: () => !$('.janela-fundo') && !document.body.classList.contains('com-camera') });
    avisoAtualizacaoPc();
    // deixa o gerador de PDF pronto enquanto a pessoa escolhe as fotos
    setTimeout(() => { Gerador.pdfLib().catch(() => {}); }, 1500);
    window.__fndPronto = true;
  }

  iniciar();
})();
