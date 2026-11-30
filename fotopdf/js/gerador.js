'use strict';
/* FND Foto PDF — monta os PDFs no próprio aparelho (pdf-lib). */
const Gerador = (() => {
  let lib = null;
  const pdfLib = async () => { if (!lib) { await U.script('vendor/pdf-lib.min.js'); lib = window.PDFLib; } return lib; };

  function metadados(doc, titulo) {
    try {
      doc.setTitle(titulo || 'Fotos'); doc.setProducer('FND Foto PDF — FND Sistemas'); doc.setCreator('FND Foto PDF');
      doc.setCreationDate(new Date()); doc.setModificationDate(new Date());
    } catch (e) { /* */ }
  }

  // fotos: lista na ordem; opcoes: tamanho/orientacao/margem/porPagina/qualidade
  // progresso(feitas, total, texto); cancelado() → true para parar
  async function fotosParaPdf(fotos, opcoes, { titulo, progresso, cancelado } = {}) {
    const { PDFDocument } = await pdfLib();
    const o = Layout.normalizar(opcoes), q = Layout.QUALIDADES[o.qualidade];
    const medidas = fotos.map((f) => ({ w: f.rot % 180 ? f.h : f.w, h: f.rot % 180 ? f.w : f.h }));
    const paginas = Layout.montar(medidas, o);
    const doc = await PDFDocument.create();
    metadados(doc, titulo);
    // prepara as próximas fotos enquanto encaixa a atual (o navegador abre e comprime fora da tela);
    // poucas de cada vez para não gastar memória: 3 no PC, 2 no celular
    const tarefas = [];
    paginas.forEach((p, np) => p.itens.forEach((it) => tarefas.push({ np, it })));
    const JANELA = U.CELULAR ? 2 : 3;
    const prontas = new Map();
    const preparar = (k) => {
      if (k >= tarefas.length || prontas.has(k)) return;
      const { it } = tarefas[k], f = fotos[it.i];
      const pr = Imagem.paraPagina(f, it.px, q.jpeg, o.qualidade === 'normal');
      pr.catch(() => {});
      prontas.set(k, pr);
    };
    const pgs = [];
    let feitas = 0;
    for (let k = 0; k < tarefas.length; k++) {
      for (let j = k; j < k + JANELA; j++) preparar(j);
      if (cancelado && cancelado()) throw new Error('cancelado');
      const { np, it } = tarefas[k], p = paginas[np], f = fotos[it.i];
      if (!pgs[np]) pgs[np] = doc.addPage([p.w, p.h]);
      if (progresso) progresso(feitas, fotos.length, `Preparando a foto ${feitas + 1} de ${fotos.length}…`);
      const j = await prontas.get(k); prontas.delete(k);
      let img;
      try { img = await doc.embedJpg(j.bytes); }
      catch (e) {   // JPEG que o PDF não aceita como está: refaz pelo desenho
        const r = await Imagem.paraPagina(f, it.px, q.jpeg, false); img = await doc.embedJpg(r.bytes);
      }
      pgs[np].drawImage(img, { x: it.x, y: p.h - it.y - it.h, width: it.w, height: it.h });
      feitas++;
      await U.espera(0);   // deixa a tela respirar
    }
    if (progresso) progresso(feitas, fotos.length, 'Montando o PDF…');
    await U.espera(0);
    const bytes = await doc.save({ useObjectStreams: true });
    return { bytes, paginas: paginas.length };
  }

  // um PDF para cada foto (cada um com 1 página, nas mesmas opções)
  async function umPorFoto(fotos, opcoes, { progresso, cancelado, nomes } = {}) {
    const saida = [];
    for (let k = 0; k < fotos.length; k++) {
      if (cancelado && cancelado()) throw new Error('cancelado');
      if (progresso) progresso(k, fotos.length, `PDF ${k + 1} de ${fotos.length}…`);
      const r = await fotosParaPdf([fotos[k]], { ...opcoes, porPagina: 1 }, { titulo: nomes[k], cancelado });
      saida.push({ nome: nomes[k], bytes: r.bytes });
    }
    return saida;
  }

  // juntar vários PDFs em um só (na ordem)
  async function juntar(pdfs, { titulo, progresso, cancelado } = {}) {
    const { PDFDocument } = await pdfLib();
    const doc = await PDFDocument.create();
    metadados(doc, titulo);
    let total = 0;
    for (let k = 0; k < pdfs.length; k++) {
      if (cancelado && cancelado()) throw new Error('cancelado');
      const p = pdfs[k];
      if (progresso) progresso(k, pdfs.length, `Juntando ${k + 1} de ${pdfs.length}: ${p.nome}`);
      let src;
      try { src = await PDFDocument.load(await p.arquivo.arrayBuffer(), { updateMetadata: false }); }
      catch (e) {
        if (/encrypt/i.test(String(e && (e.name + e.message)))) throw new Error(`"${p.nome}" está protegido por senha. Tire a senha e tente de novo.`);
        throw new Error(`"${p.nome}" não é um PDF válido ou está danificado.`);
      }
      const pags = await doc.copyPages(src, src.getPageIndices());
      pags.forEach((pg) => doc.addPage(pg));
      total += pags.length;
      await U.espera(0);
    }
    if (progresso) progresso(pdfs.length, pdfs.length, 'Montando o PDF…');
    const bytes = await doc.save({ useObjectStreams: true });
    return { bytes, paginas: total };
  }

  // conta as páginas de um PDF (para mostrar na lista)
  async function contarPaginas(arquivo) {
    const { PDFDocument } = await pdfLib();
    try { const d = await PDFDocument.load(await arquivo.arrayBuffer(), { updateMetadata: false }); return { paginas: d.getPageCount() }; }
    catch (e) { return { erro: /encrypt/i.test(String(e && (e.name + e.message))) ? 'protegido por senha' : 'não é um PDF válido' }; }
  }

  return { fotosParaPdf, umPorFoto, juntar, contarPaginas, pdfLib };
})();
