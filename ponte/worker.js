// FND Sistemas — ponte de envio (Cloudflare Worker).
//
// Para que serve: o GitHub não aceita receber o ZIP de uma release vindo direto
// de outro site pelo navegador. A área administrativa manda o ZIP para esta
// ponte, e a ponte entrega no GitHub Releases do repositório do portal.
//
// Segurança:
// - A ponte NÃO guarda nada: nem token, nem arquivo. Ela só repassa.
// - Quem decide se pode enviar é o próprio GitHub, pelo token da sua conta
//   que vem da área administrativa. Sem token válido, o GitHub recusa.
// - Só entrega no repositório abaixo (fixo). Não dá para usar a ponte para
//   enviar arquivos para outro repositório.
// - Só aceita pedidos da página do portal, só arquivos .zip e até 100 MB.
//
// Como instalar (uma vez só): Cloudflare > Workers e Pages > Criar > Worker >
// dê o nome "fnd-ponte" > Implantar > Editar código > apague tudo, cole este
// arquivo inteiro > Implantar. Copie o endereço que termina em .workers.dev e
// cole na área administrativa, em "Ponte de envio".

const DONO = "fnd-Links";
const REPOSITORIO = "fnd-sistemas";
const ORIGENS_PERMITIDAS = ["https://fnd-links.github.io"];
const LIMITE_BYTES = 100 * 1024 * 1024; // limite de um pedido no plano grátis do Cloudflare
const VERSAO_PONTE = 1;

function cabecalhosCors(origem) {
  return {
    "Access-Control-Allow-Origin": origem,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function responder(status, corpo, cors) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

export default {
  async fetch(pedido) {
    const origem = pedido.headers.get("Origin") || "";
    if (!ORIGENS_PERMITIDAS.includes(origem)) {
      return responder(403, { erro: "Esta ponte só atende a área administrativa do portal FND Sistemas." }, { Vary: "Origin" });
    }
    const cors = cabecalhosCors(origem);
    if (pedido.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    const url = new URL(pedido.url);

    // Teste usado pelo botão "Testar a ponte" da área administrativa.
    if (pedido.method === "GET" && url.pathname === "/") {
      return responder(200, { ok: true, ponte: "FND Sistemas", versao: VERSAO_PONTE, repositorio: `${DONO}/${REPOSITORIO}`, limite: LIMITE_BYTES }, cors);
    }

    if (pedido.method !== "POST" || url.pathname !== "/enviar") return responder(404, { erro: "Endereço não encontrado na ponte." }, cors);

    const autorizacao = pedido.headers.get("Authorization") || "";
    if (!/^Bearer [A-Za-z0-9_]{20,255}$/.test(autorizacao)) return responder(401, { erro: "Falta o token do GitHub. Entre de novo na área administrativa." }, cors);

    const release = url.searchParams.get("release") || "";
    if (!/^\d{1,15}$/.test(release)) return responder(400, { erro: "Número da release inválido." }, cors);

    const nome = url.searchParams.get("nome") || "";
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,119}\.zip$/i.test(nome) || nome.includes("..")) {
      return responder(400, { erro: "O nome do arquivo precisa terminar em .zip e ter só letras, números, ponto, hífen e sublinhado." }, cors);
    }

    const tamanho = Number(pedido.headers.get("Content-Length"));
    if (!Number.isSafeInteger(tamanho) || tamanho <= 0) return responder(411, { erro: "O navegador não informou o tamanho do arquivo." }, cors);
    if (tamanho > LIMITE_BYTES) return responder(413, { erro: "O arquivo passa de 100 MB, o limite da ponte." }, cors);
    if (!pedido.body) return responder(400, { erro: "Nenhum arquivo recebido." }, cors);

    // Repassa o arquivo sem guardar: o corpo vai direto do navegador para o GitHub.
    const { readable, writable } = new FixedLengthStream(tamanho);
    const copia = pedido.body.pipeTo(writable).catch(() => {});
    let resposta;
    try {
      resposta = await fetch(
        `https://uploads.github.com/repos/${DONO}/${REPOSITORIO}/releases/${release}/assets?name=${encodeURIComponent(nome)}`,
        {
          method: "POST",
          headers: {
            Authorization: autorizacao,
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "Content-Type": "application/zip",
            "User-Agent": "FND-Sistemas-Ponte",
          },
          body: readable,
        }
      );
      await copia;
    } catch {
      return responder(502, { erro: "A ponte não conseguiu falar com o GitHub. Tente de novo em instantes." }, cors);
    }

    const texto = await resposta.text();
    let corpo;
    try { corpo = JSON.parse(texto); } catch { corpo = { erro: `O GitHub respondeu com erro ${resposta.status}.` }; }
    // Devolve só o necessário do arquivo enviado.
    if (resposta.ok) {
      corpo = { ok: true, id: corpo.id, nome: corpo.name, tamanho: corpo.size, url: corpo.browser_download_url, digest: corpo.digest || "" };
    } else if (!corpo.erro) {
      corpo = { erro: corpo.message || `O GitHub respondeu com erro ${resposta.status}.`, status: resposta.status };
    }
    return responder(resposta.status, corpo, cors);
  },
};
