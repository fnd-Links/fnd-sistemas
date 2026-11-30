'use strict';
/* FND Foto PDF — leitura das fotos NO PRÓPRIO APARELHO (nada é enviado para a internet).
   - descobre o tipo pelo conteúdo (não pelo nome): JPG, PNG, WEBP, HEIC/HEIF (iPhone), AVIF, GIF, BMP;
   - lê só o cabeçalho para saber o tamanho e o giro gravado pela câmera (EXIF), sem abrir a foto inteira;
   - HEIC: usa o leitor do próprio aparelho (iPhone/Mac) e, onde não tem (Windows, Android), o libheif
     embutido no programa, carregado só quando aparece uma foto HEIC;
   - prepara cada foto no tamanho certo para a página (abre já reduzida, uma de cada vez). */
const Imagem = (() => {
  const MAX_MP = 120;                 // acima disso recusa (proteção contra "bomba" de pixels)
  const MAX_BYTES = 80 * 1048576;     // 80 MB por foto
  const TIPOS_OK = ['jpeg', 'png', 'webp', 'heic', 'avif', 'gif', 'bmp'];

  // ---------- cabeçalho ----------
  const u16 = (b, i, le) => (le ? b[i] | (b[i + 1] << 8) : (b[i] << 8) | b[i + 1]);
  const u32 = (b, i, le) => (le ? (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16)) + b[i + 3] * 16777216 : b[i] * 16777216 + ((b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]));
  const txt = (b, i, n) => String.fromCharCode.apply(null, b.subarray(i, i + n));

  function tipoDe(b) {
    if (b.length < 12) return null;
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
    if (b[0] === 0x89 && txt(b, 1, 3) === 'PNG') return 'png';
    if (txt(b, 0, 4) === 'RIFF' && txt(b, 8, 4) === 'WEBP') return 'webp';
    if (txt(b, 4, 4) === 'ftyp') {
      const marcas = [txt(b, 8, 4)];
      const fim = Math.min(b.length, 8 + u32(b, 0));
      for (let i = 16; i + 4 <= fim; i += 4) marcas.push(txt(b, i, 4));
      if (marcas.some((m) => /^(avif|avis)$/.test(m))) return 'avif';
      if (marcas.some((m) => /^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)$/.test(m))) return 'heic';
      return null;
    }
    if (txt(b, 0, 4) === 'GIF8') return 'gif';
    if (b[0] === 0x42 && b[1] === 0x4d) return 'bmp';
    return null;
  }

  function orientacaoExif(b, i, fim) {   // i = início do bloco TIFF
    if (i + 8 > fim) return 1;
    const le = txt(b, i, 2) === 'II';
    if (!le && txt(b, i, 2) !== 'MM') return 1;
    const ifd = i + u32(b, i + 4, le);
    if (ifd + 2 > fim) return 1;
    const n = u16(b, ifd, le);
    for (let k = 0; k < n && k < 200; k++) {
      const e = ifd + 2 + k * 12;
      if (e + 12 > fim) break;
      if (u16(b, e, le) === 0x0112) { const v = u16(b, e + 8, le); return v >= 1 && v <= 8 ? v : 1; }
    }
    return 1;
  }

  // { tipo, w, h, orient }  (w,h = como está gravado; orient = giro EXIF 1..8)
  function analisar(b) {
    const tipo = tipoDe(b);
    const r = { tipo, w: 0, h: 0, orient: 1 };
    try {
      if (tipo === 'jpeg') {
        let i = 2;
        while (i + 9 < b.length) {
          if (b[i] !== 0xff) { i++; continue; }
          const m = b[i + 1];
          if (m === 0xff) { i++; continue; }
          if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
          if (m === 0xd9 || m === 0xda) break;
          const len = u16(b, i + 2);
          if (m === 0xe1 && txt(b, i + 4, 6) === 'Exif\0\0') r.orient = orientacaoExif(b, i + 10, Math.min(b.length, i + 2 + len));
          if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) { r.h = u16(b, i + 5); r.w = u16(b, i + 7); break; }
          i += 2 + len;
        }
      } else if (tipo === 'png') { r.w = u32(b, 16); r.h = u32(b, 20); }
      else if (tipo === 'webp') {
        const c = txt(b, 12, 4);
        if (c === 'VP8X') { r.w = 1 + (b[24] | (b[25] << 8) | (b[26] << 16)); r.h = 1 + (b[27] | (b[28] << 8) | (b[29] << 16)); }
        else if (c === 'VP8 ') { r.w = u16(b, 26, true) & 0x3fff; r.h = u16(b, 28, true) & 0x3fff; }
        else if (c === 'VP8L') { const v = u32(b, 21, true); r.w = 1 + (v & 0x3fff); r.h = 1 + ((v >>> 14) & 0x3fff); }
      } else if (tipo === 'gif') { r.w = u16(b, 6, true); r.h = u16(b, 8, true); }
      else if (tipo === 'bmp') { r.w = Math.abs(u32(b, 18, true) | 0); r.h = Math.abs(u32(b, 22, true) | 0); }
      else if (tipo === 'heic' || tipo === 'avif') {
        // "ispe" guarda o tamanho de cada imagem do arquivo (a principal é a maior)
        for (let i = 0; i + 16 < b.length; i++) {
          if (b[i] === 0x69 && b[i + 1] === 0x73 && b[i + 2] === 0x70 && b[i + 3] === 0x65) {
            const w = u32(b, i + 8), h = u32(b, i + 12);
            if (w * h > r.w * r.h && w < 100000 && h < 100000) { r.w = w; r.h = h; }
          }
        }
      }
    } catch (e) { /* cabeçalho estranho: tamanho fica 0 e a foto é aberta inteira */ }
    return r;
  }

  async function cabecalho(arquivo) {
    let b = new Uint8Array(await arquivo.slice(0, 262144).arrayBuffer());
    let r = analisar(b);
    // JPEG com EXIF grande: o tamanho pode estar mais para frente
    if (r.tipo === 'jpeg' && !r.w && arquivo.size > b.length) { b = new Uint8Array(await arquivo.slice(0, 4194304).arrayBuffer()); r = analisar(b); }
    if ((r.tipo === 'heic' || r.tipo === 'avif') && !r.w && arquivo.size > b.length) { b = new Uint8Array(await arquivo.slice(0, 2097152).arrayBuffer()); r = analisar(b); }
    return r;
  }

  // medidas "em pé", já com o giro da câmera aplicado
  const emPe = (c) => (c.orient >= 5 ? { w: c.h, h: c.w } : { w: c.w, h: c.h });

  // ---------- abrir (decodificar) ----------
  function porImg(blob) {
    return new Promise((ok, ko) => {
      const url = URL.createObjectURL(blob), img = new Image();
      img.decoding = 'async';
      img.onload = () => { (img.decode ? img.decode() : Promise.resolve()).catch(() => {}).then(() => ok({ fonte: img, w: img.naturalWidth, h: img.naturalHeight, liberar: () => URL.revokeObjectURL(url) })); };
      img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('não abriu')); };
      img.src = url;
    });
  }
  // abre a foto já no tamanho (w,h) pedido, com o giro da câmera aplicado. Devolve algo desenhável.
  async function abrir(blob, w, h) {
    if (window.createImageBitmap) {
      try {
        const op = { imageOrientation: 'from-image', premultiplyAlpha: 'none', colorSpaceConversion: 'default' };
        if (w && h) Object.assign(op, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
        const bmp = await createImageBitmap(blob, op);
        if (!w || (Math.abs(bmp.width - w) <= 1 && Math.abs(bmp.height - h) <= 1)) return { fonte: bmp, w: bmp.width, h: bmp.height, liberar: () => bmp.close() };
        bmp.close();   // navegador ignorou o tamanho pedido: vai pelo outro caminho
      } catch (e) { /* tenta pelo <img> */ }
    }
    return porImg(blob);
  }

  // ---------- HEIC ----------
  let heic = null;
  const carregarHeic = () => heic || (heic = import('../vendor/heic/heic-to.js').catch((e) => { heic = null; throw e; }));
  let suportaHeicNativo = null;
  async function heicNativo(arquivo) {
    if (suportaHeicNativo === false) return null;
    try { const r = await abrir(arquivo); suportaHeicNativo = true; return r; } catch { suportaHeicNativo = false; return null; }
  }

  // ---------- ler uma foto escolhida ----------
  // devolve { tipo, fonte (Blob que o navegador abre), w, h (em pé), orient, miniatura (Blob JPEG) }
  async function ler(arquivo) {
    if (!arquivo || !arquivo.size) throw new Error('arquivo vazio');
    if (arquivo.size > MAX_BYTES) throw new Error(`grande demais (${U.tamanho(arquivo.size)}; o máximo é ${U.tamanho(MAX_BYTES)})`);
    const c = await cabecalho(arquivo);
    if (!c.tipo || !TIPOS_OK.includes(c.tipo)) throw new Error('não é uma foto (JPG, PNG, HEIC ou WEBP)');
    if (c.w && c.h && (c.w * c.h) / 1e6 > MAX_MP) throw new Error(`a imagem tem ${Math.round((c.w * c.h) / 1e6)} megapixels (o máximo é ${MAX_MP})`);
    let fonte = arquivo, tipo = c.tipo, orient = c.orient, d = emPe(c);
    if (c.tipo === 'heic') {
      const nat = await heicNativo(arquivo);
      if (nat) { d = { w: nat.w, h: nat.h }; nat.liberar(); orient = 1; }
      else {
        const lib = await carregarHeic().catch(() => { throw new Error('não consegui carregar o leitor de HEIC'); });
        let jpg;
        try { jpg = await lib.heicTo({ blob: arquivo, type: 'image/jpeg', quality: 0.92 }); }
        catch (e) { throw new Error('a foto HEIC está danificada ou não é suportada'); }
        fonte = new Blob([jpg], { type: 'image/jpeg' }); tipo = 'jpeg'; orient = 1;
        const c2 = await cabecalho(fonte); d = { w: c2.w, h: c2.h };
      }
    }
    // miniatura (lado maior 360 px) — também confere que a foto abre de verdade
    let mini, aberto;
    try {
      if (d.w && d.h) { const e = Math.min(1, 360 / Math.max(d.w, d.h)); aberto = await abrir(fonte, Math.max(1, Math.round(d.w * e)), Math.max(1, Math.round(d.h * e))); }
      else aberto = await abrir(fonte);
    } catch (e) { throw new Error('a foto está danificada ou o formato não é suportado neste aparelho'); }
    try {
      if (!d.w || !d.h) {   // tamanho não veio no cabeçalho: usa o da foto aberta
        d = { w: aberto.w, h: aberto.h };
        if (d.w * d.h / 1e6 > MAX_MP) throw new Error(`a imagem tem ${Math.round(d.w * d.h / 1e6)} megapixels (o máximo é ${MAX_MP})`);
      }
      const e = Math.min(1, 360 / Math.max(aberto.w, aberto.h));
      const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(aberto.w * e)); cv.height = Math.max(1, Math.round(aberto.h * e));
      const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(aberto.fonte, 0, 0, cv.width, cv.height);
      mini = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.8));
      cv.width = cv.height = 0;
    } finally { aberto.liberar(); }
    if (!mini) throw new Error('não consegui preparar a miniatura');
    return { tipo, fonte, w: d.w, h: d.h, orient, miniatura: mini };
  }

  // ---------- preparar para a página ----------
  // foto: { fonte, tipo, w, h, orient, rot (0/90/180/270), tamanhoArquivo }
  // px: lado maior desejado. Devolve { bytes (Uint8Array JPEG), w, h } — sempre JPEG (PDF leve e compatível).
  const giradaW = (f) => (f.rot % 180 ? f.h : f.w), giradaH = (f) => (f.rot % 180 ? f.w : f.h);
  async function paraPagina(f, px, qualidade, deixarOriginal) {
    const W = giradaW(f), H = giradaH(f);
    const e = Math.min(1, px / Math.max(W, H));
    // JPEG que já está bom: vai como está (mais rápido e sem perder nada)
    if (deixarOriginal && f.tipo === 'jpeg' && f.orient === 1 && !f.rot && e > 0.8 && f.fonte.size <= 6 * 1048576) {
      return { bytes: new Uint8Array(await f.fonte.arrayBuffer()), w: f.w, h: f.h, original: true };
    }
    const tw = Math.max(1, Math.round(W * e)), th = Math.max(1, Math.round(H * e));
    const sw = f.rot % 180 ? th : tw, sh = f.rot % 180 ? tw : th;   // abre sem o giro do usuário
    const a = await abrir(f.fonte, sw, sh);
    let cv;
    try {
      cv = document.createElement('canvas'); cv.width = tw; cv.height = th;
      const x = cv.getContext('2d', { alpha: false });
      x.fillStyle = '#fff'; x.fillRect(0, 0, tw, th);
      x.imageSmoothingQuality = 'high';
      x.translate(tw / 2, th / 2); x.rotate((f.rot * Math.PI) / 180);
      x.drawImage(a.fonte, -sw / 2, -sh / 2, sw, sh);
    } finally { a.liberar(); }
    const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', qualidade));
    cv.width = cv.height = 0;
    if (!blob) throw new Error('falta de memória ao preparar a foto');
    return { bytes: new Uint8Array(await blob.arrayBuffer()), w: tw, h: th };
  }

  return { ler, analisar, cabecalho, paraPagina, abrir, emPe, tipoDe, MAX_MP, MAX_BYTES };
})();
