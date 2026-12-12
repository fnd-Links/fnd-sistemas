// Testa a ponte de envio (ponte/worker.js) com um GitHub falso. Uso: node tests/ponte.test.mjs
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
// No Cloudflare existe FixedLengthStream; aqui uma versão que confere o tamanho.
globalThis.FixedLengthStream = class {
  constructor(n) { let lidos = 0; const t = new TransformStream({ transform(c, ctl) { lidos += c.byteLength; if (lidos > n) throw new Error("passou do tamanho"); ctl.enqueue(c); }, flush() { if (lidos !== n) throw new Error("tamanho diferente"); } }); this.readable = t.readable; this.writable = t.writable; }
};
const chamadas = [];
globalThis.fetch = async (url, op) => {
  const corpo = op.body ? new Uint8Array(await new Response(op.body).arrayBuffer()) : null;
  chamadas.push({ url: String(url), op, corpo });
  if (op.headers.Authorization !== "Bearer github_pat_TOKENVALIDO_1234567890") return new Response(JSON.stringify({ message: "Bad credentials" }), { status: 401 });
  return new Response(JSON.stringify({ id: 9, name: "x.zip", size: corpo.length, browser_download_url: "https://github.com/fnd-Links/fnd-sistemas/releases/download/t/x.zip", uploader: { login: "segredo" } }), { status: 201 });
};
const { default: ponte } = await import(join(raiz, "ponte/worker.js"));

const ORIGEM = "https://fnd-links.github.io";
const TOKEN = "Bearer github_pat_TOKENVALIDO_1234567890";
const zip = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3, 4, 5]);
const pedir = (caminho, { metodo = "POST", origem = ORIGEM, auth = TOKEN, corpo = zip, tamanho } = {}) => {
  const h = new Headers();
  if (origem) h.set("Origin", origem);
  if (auth) h.set("Authorization", auth);
  if (corpo) h.set("Content-Length", String(tamanho ?? corpo.length));
  return ponte.fetch(new Request("https://fnd-ponte.x.workers.dev" + caminho, { method: metodo, headers: h, body: metodo === "POST" ? corpo : undefined, duplex: "half" }));
};
let ok = 0; const t = async (nome, f) => { await f(); ok++; console.log("ok -", nome); };

await t("teste (GET /) responde só para o portal", async () => {
  const r = await pedir("/", { metodo: "GET", corpo: null });
  assert.equal(r.status, 200); const c = await r.json(); assert.equal(c.ponte, "FND Sistemas"); assert.equal(c.repositorio, "fnd-Links/fnd-sistemas");
  assert.equal(r.headers.get("Access-Control-Allow-Origin"), ORIGEM);
});
await t("outro site é recusado (sem CORS)", async () => {
  const r = await pedir("/enviar?release=1&nome=a.zip", { origem: "https://evil.example" });
  assert.equal(r.status, 403); assert.equal(r.headers.get("Access-Control-Allow-Origin"), null);
  const r2 = await pedir("/", { metodo: "GET", corpo: null, origem: "" }); assert.equal(r2.status, 403);
});
await t("preflight OPTIONS", async () => {
  const r = await pedir("/enviar", { metodo: "OPTIONS", corpo: null }); assert.equal(r.status, 204);
  assert.match(r.headers.get("Access-Control-Allow-Headers"), /Authorization/);
});
await t("sem token / token estranho", async () => {
  assert.equal((await pedir("/enviar?release=1&nome=a.zip", { auth: null })).status, 401);
  assert.equal((await pedir("/enviar?release=1&nome=a.zip", { auth: "Bearer abc\" x" })).status, 401);
});
await t("release e nome do arquivo conferidos", async () => {
  for (const q of ["release=abc&nome=a.zip", "release=1/../../x&nome=a.zip", "release=1&nome=a.exe", "release=1&nome=../a.zip", "release=1&nome=a%2Fb.zip", "release=1&nome=a..zip", "release=1"])
    assert.equal((await pedir("/enviar?" + q)).status, 400, q);
});
await t("limite de 100 MB e tamanho obrigatório", async () => {
  assert.equal((await pedir("/enviar?release=1&nome=a.zip", { tamanho: 100 * 1024 * 1024 + 1 })).status, 413);
});
await t("outros caminhos e métodos", async () => {
  assert.equal((await pedir("/repos/outro/repo")).status, 404);
  assert.equal((await pedir("/enviar?release=1&nome=a.zip", { metodo: "GET", corpo: null })).status, 404);
});
assert.equal(chamadas.length, 0, "nenhum pedido recusado chegou ao GitHub");
const antes = chamadas.length;
await t("token inválido: o GitHub recusa e a ponte repassa o 401", async () => {
  const r = await pedir("/enviar?release=5&nome=a.zip", { auth: "Bearer ghp_OUTROTOKEN1234567890abcd" });
  assert.equal(r.status, 401); assert.match((await r.json()).erro, /Bad credentials/);
});
await t("envio certo: vai só para o repositório fixo, com o arquivo inteiro", async () => {
  const r = await pedir("/enviar?release=123&nome=FND_Vigia_1.0.12.zip");
  assert.equal(r.status, 201); const c = await r.json();
  assert.equal(c.ok, true); assert.equal(c.tamanho, zip.length); assert.equal(c.uploader, undefined, "não devolve dados a mais");
  const ch = chamadas.at(-1);
  assert.equal(ch.url, "https://uploads.github.com/repos/fnd-Links/fnd-sistemas/releases/123/assets?name=FND_Vigia_1.0.12.zip");
  assert.equal(ch.op.headers["Content-Type"], "application/zip");
  assert.deepEqual(Array.from(ch.corpo), Array.from(zip));
});
assert.equal(chamadas.length - antes, 2, "só os 2 envios válidos chegaram ao GitHub");
console.log(`\n${ok} testes da ponte passaram.`);
