'use strict';
/* Câmera DENTRO do app (celular e webcam do PC) — base do FND Inspeção.
   Abrir o app de câmera do celular por fora faz alguns Android fecharem o navegador por falta de memória e a foto
   se perde. Aqui a câmera roda na própria página: várias fotos seguidas, cada uma entregue na hora (e guardada
   no aparelho). Para documentos, a foto sai com até 2400 px no lado maior. */
const Camera = (() => {
  const MAX = 2400;
  let aberta = null;
  const suportada = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && window.isSecureContext;

  async function ligar(frente) {
    const pedir = (v) => navigator.mediaDevices.getUserMedia({ audio: false, video: v });
    const base = { facingMode: { ideal: frente ? 'user' : 'environment' } };
    try { return await pedir({ ...base, width: { ideal: 3264 }, height: { ideal: 2448 } }); }
    catch (e) { if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) throw e; return pedir(base); }
  }
  function erroTexto(e) {
    const n = e && e.name;
    if (n === 'NotAllowedError' || n === 'SecurityError') return 'A câmera foi bloqueada. Libere a câmera para este app nas permissões do navegador e tente de novo.';
    if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'Não encontrei a câmera deste aparelho.';
    if (n === 'NotReadableError') return 'A câmera está sendo usada por outro app. Feche o outro app e tente de novo.';
    return 'Não consegui abrir a câmera: ' + ((e && e.message) || e);
  }

  // aoFoto(blob JPEG) a cada disparo; alternativa() = usar a câmera do celular (outro app). Resolve com quantas fotos.
  function abrir({ aoFoto, alternativa }) {
    if (aberta) return aberta.promessa;
    let fim;
    const promessa = new Promise((r) => { fim = r; });
    const el = document.createElement('div');
    el.className = 'camera-viva';
    el.innerHTML = `<video playsinline muted autoplay></video><div class="cam-clarao"></div>
      <div class="cam-topo"><button type="button" class="cam-btn" data-c="fechar">${U.ico('ok')}<span>Concluir</span></button>
        <span class="cam-cont">0 fotos</span>
        <button type="button" class="cam-btn redondo" data-c="luz" hidden title="Lanterna">${U.ico('lanterna')}</button>
        <button type="button" class="cam-btn redondo" data-c="virar" title="Trocar câmera">${U.ico('virar')}</button></div>
      <div class="cam-msg" hidden></div>
      <div class="cam-base"><div class="cam-mini"></div><button type="button" class="cam-disparo" data-c="foto" aria-label="Tirar foto"><i></i></button><div class="cam-espaco"></div></div>`;
    document.body.appendChild(el);
    document.body.classList.add('com-camera');
    const video = el.querySelector('video'), cont = el.querySelector('.cam-cont'), msg = el.querySelector('.cam-msg');
    let stream = null, frente = false, luz = false, n = 0;

    async function iniciar() {
      parar(); msg.hidden = true;
      try {
        stream = await ligar(frente);
        video.srcObject = stream;
        await video.play().catch(() => {});
        const tr = stream.getVideoTracks()[0];
        const cap = tr && tr.getCapabilities ? tr.getCapabilities() : {};
        el.querySelector('[data-c=luz]').hidden = !cap.torch;
        luz = false;
      } catch (e) {
        msg.hidden = false;
        msg.innerHTML = `<p>${U.esc(erroTexto(e))}</p>${alternativa ? '<button type="button" class="btn" data-c="alt">Usar a câmera do celular</button>' : ''}`;
      }
    }
    function parar() { if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; } video.srcObject = null; }

    let preparo = Promise.resolve(), processando = 0, ultimoToque = 0;
    function quadroDoVideo() {
      const vw = video.videoWidth, vh = video.videoHeight, e = Math.min(1, MAX / Math.max(vw, vh));
      const c = document.createElement('canvas'); c.width = Math.round(vw * e); c.height = Math.round(vh * e);
      c.getContext('2d', { alpha: false }).drawImage(video, 0, 0, c.width, c.height);
      return c;
    }
    function disparar() {
      if (!stream || !video.videoWidth) return;
      const agora = Date.now(); if (agora - ultimoToque < 250) return; ultimoToque = agora;
      if (processando >= 3) { U.toast('Um instante: guardando as fotos…'); return; }
      el.classList.remove('disparou'); void el.offsetWidth; el.classList.add('disparou');
      if (navigator.vibrate) navigator.vibrate(25);
      const c = quadroDoVideo();
      processando++; n++; cont.textContent = n === 1 ? '1 foto' : `${n} fotos`;
      el.querySelector('.cam-disparo').classList.toggle('ocupado', processando >= 3);
      preparo = preparo.then(async () => {
        try {
          const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
          c.width = c.height = 0;
          if (!blob) throw new Error('falta de memória');
          const q = el.querySelector('.cam-mini');
          if (q) { if (q._url) URL.revokeObjectURL(q._url); q._url = URL.createObjectURL(blob); q.style.backgroundImage = `url(${q._url})`; }
          await aoFoto(new File([blob], `Foto ${U.nomeData()} (${n}).jpg`, { type: 'image/jpeg', lastModified: Date.now() }));
        } catch (err) { n--; cont.textContent = n === 1 ? '1 foto' : `${n} fotos`; U.toast('Não consegui guardar a foto: ' + err.message, 'erro'); }
        finally { processando--; const bt = el.querySelector('.cam-disparo'); if (bt) bt.classList.toggle('ocupado', processando >= 3); }
      });
    }
    async function fechar() {
      if (!aberta) return;
      parar();
      if (processando) { cont.textContent = 'Guardando…'; await preparo.catch(() => {}); }
      const q = el.querySelector('.cam-mini'); if (q && q._url) URL.revokeObjectURL(q._url);
      el.remove(); document.body.classList.remove('com-camera');
      window.removeEventListener('popstate', aoVoltar);
      document.removeEventListener('visibilitychange', aoVisib);
      aberta = null;
      fim(n);
    }
    const aoVoltar = () => fechar();   // botão "voltar" do Android fecha a câmera (e não o app)
    history.pushState({ camera: 1 }, '');
    window.addEventListener('popstate', aoVoltar);
    const aoVisib = () => { if (document.hidden) parar(); else if (aberta && !stream) iniciar(); };
    document.addEventListener('visibilitychange', aoVisib);
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-c]'); if (!b) return;
      const c = b.dataset.c;
      if (c === 'foto') disparar();
      else if (c === 'fechar') history.back();
      else if (c === 'virar') { frente = !frente; iniciar(); }
      else if (c === 'luz') {
        const tr = stream && stream.getVideoTracks()[0]; if (!tr) return;
        try { luz = !luz; await tr.applyConstraints({ advanced: [{ torch: luz }] }); b.classList.toggle('ligado', luz); } catch { /* */ }
      } else if (c === 'alt') { history.back(); setTimeout(alternativa, 300); }
    });
    aberta = { promessa };
    iniciar();
    return promessa;
  }
  return { abrir, suportada };
})();
