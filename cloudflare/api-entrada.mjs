/*
 * As rotas de pages/api a correr numa Edge Function do Supabase, sem mudar
 * o código delas: este ficheiro traduz o pedido (Request) para o (req, res)
 * do Next e a resposta de volta. Porquê: a Cloudflare grátis dá 10 ms de CPU
 * por pedido e o Supabase dá 2 s (ver CLAUDE.md, "Alojamento").
 *
 * Só atende quem traz o segredo interno (o Worker da Cloudflare e o pg_cron
 * do próprio Supabase). Sem isso, qualquer pessoa falsificava o IP e a
 * localização, e passava por cima dos limites por pessoa.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { gzipSync } from "node:zlib";
import { getSupabaseAdmin } from "../lib/supabaseAdmin.js";
import { terminarConsumo } from "../lib/consumoSupabase.js";
import { ROTAS, LISTA } from "virtual:rotas";

// No Supabase não se podem mudar variáveis de ambiente em execução. O pacote lê
// o CRON_SECRET daqui (ver o define em cloudflare/pacote-api.mjs). Sem ele
// configurado, usa-se um derivado do segredo interno: estável entre arranques,
// porque também assina links de cancelar.
const NOME_CRON = ["CRON", "SECRET"].join("_");
globalThis.__PJ_CRON_SECRET = process.env[NOME_CRON] || "";
const garantirCronSecret = (interno) => { globalThis.__PJ_CRON_SECRET ||= createHmac("sha256", interno).update("cron").digest("hex"); };

let segredo = null;
async function segredoInterno() {
  if (segredo) return segredo;
  const { data, error } = await getSupabaseAdmin().rpc("segredo_interno");
  if (error || !data) throw new Error(`segredo_interno: ${error?.message || "vazio"}`);
  return (segredo = data);
}
function igual(a, b) {
  const x = Buffer.from(String(a || "")), y = Buffer.from(String(b || ""));
  return x.length === y.length && timingSafeEqual(x, y);
}

const MAX_CORPO = 7 * 1024 * 1024;

export function criarRes() {
  const cab = new Headers();
  let resolver;
  const feito = new Promise((r) => { resolver = r; });
  const partes = [];
  const res = {
    statusCode: 200, headersSent: false,
    status(c) { this.statusCode = c; return this; },
    setHeader(n, v) { cab.delete(n); for (const x of [].concat(v)) cab.append(n, String(x)); return this; },
    getHeader(n) { return cab.get(n) ?? undefined; },
    removeHeader(n) { cab.delete(n); return this; },
    writeHead(c, h) { this.statusCode = c; for (const [k, v] of Object.entries(h || {})) this.setHeader(k, v); return this; },
    write(p) { partes.push(typeof p === "string" ? Buffer.from(p) : p); return true; },
    end(p) {
      if (this.headersSent) return this;
      if (p != null) this.write(p);
      this.headersSent = true;
      const semCorpo = [204, 304].includes(this.statusCode);
      resolver(new Response(semCorpo ? null : Buffer.concat(partes), { status: this.statusCode, headers: cab }));
      return this;
    },
    json(o) { if (!cab.has("content-type")) cab.set("content-type", "application/json; charset=utf-8"); return this.end(JSON.stringify(o)); },
    send(o) {
      if (o == null) return this.end();
      if (typeof o === "object" && !(o instanceof Uint8Array)) return this.json(o);
      if (!cab.has("content-type")) cab.set("content-type", typeof o === "string" ? "text/html; charset=utf-8" : "application/octet-stream");
      return this.end(o);
    },
    redirect(c, u) { if (u === undefined) { u = c; c = 307; } this.setHeader("Location", u); this.statusCode = c; return this.end(); },
    // As páginas são geradas no GitHub todos os dias: não há nada a refazer aqui.
    async revalidate() {},
  };
  return { res, feito };
}

export async function criarReq(request, url, cabecalhos, extraQuery = {}, cru = false) {
  const query = {};
  for (const [k, v] of url.searchParams) query[k] = k in query ? [].concat(query[k], v) : v;
  Object.assign(query, extraQuery);
  const req = { method: request.method, url: url.pathname + url.search, headers: cabecalhos, query, cookies: {}, socket: {} };
  if (!["GET", "HEAD"].includes(request.method)) {
    const bytes = Buffer.from(await request.arrayBuffer());
    if (bytes.length > MAX_CORPO) return { demasiado: true };
    if (cru) req[Symbol.asyncIterator] = async function* () { yield bytes; };
    else {
      const t = cabecalhos["content-type"] || "";
      const texto = bytes.toString("utf8");
      if (/json/i.test(t)) { try { req.body = texto ? JSON.parse(texto) : {}; } catch { return { invalido: true }; } }
      else if (/x-www-form-urlencoded/i.test(t)) req.body = Object.fromEntries(new URLSearchParams(texto));
      else req.body = texto;
    }
  }
  return { req };
}

/*
 * Os 2 s de CPU são da instância, não do pedido: várias pesquisas pesadas ao
 * mesmo tempo matavam-na e perdiam-se todas. Duas de cada vez; as outras
 * esperam e, se a instância acabar entretanto, o Worker repete-as noutra.
 */
const PESADAS = new Set(["precos-supermercado", "preco-ingrediente", "combustiveis"]);
const fila = [];
let aCorrer = 0;
async function comVez(nome, f) {
  if (!PESADAS.has(nome)) return f();
  if (aCorrer >= 2) await new Promise((r) => fila.push(r)); else aCorrer++;
  try { return await f(); } finally { const prox = fila.shift(); if (prox) prox(); else aCorrer--; }
}

const json = (status, erro) => new Response(JSON.stringify({ erro }), { status, headers: { "content-type": "application/json; charset=utf-8" } });

/* Uma pesquisa de preços tem 300 KB: comprimida gasta 8 vezes menos tráfego do Supabase. */
async function comprimir(r, aceita) {
  if (!r.body || !/\bgzip\b/.test(aceita || "") || r.headers.has("content-encoding") || !/json|text|xml/.test(r.headers.get("content-type") || "")) return r;
  const corpo = Buffer.from(await r.arrayBuffer());
  const h = new Headers(r.headers);
  if (corpo.length < 2048) return new Response(corpo, { status: r.status, headers: h });
  h.set("content-encoding", "gzip"); h.append("vary", "Accept-Encoding");
  return new Response(gzipSync(corpo, { level: 5 }), { status: r.status, headers: h });
}

export async function atender(request, confirmar = segredoInterno) {
  const cabecalhos = Object.fromEntries(request.headers);
  try {
    const interno = await confirmar();
    if (!igual(cabecalhos["x-pj-interno"], interno)) return json(403, "Acesso negado.");
    garantirCronSecret(interno);
  } catch (e) { console.error(String(e?.message || e)); return json(503, "Serviço indisponível."); }

  const url = new URL(request.url);
  const caminho = "/" + url.pathname.replace(/^.*?\/api\//, "").replace(/\/+$/, "");
  const lista = caminho.match(/^\/lista-partilhada\/([^/]+)$/);
  const nome = caminho.slice(1);
  const carregar = lista ? LISTA : Object.hasOwn(ROTAS, nome) ? ROTAS[nome] : null;
  if (!carregar) return json(404, "Não encontrado.");
  let rota;
  try { rota = await carregar(); } catch (e) { console.error(nome, String(e?.message || e)); return json(503, "Serviço indisponível."); }

  // Vindo do agendador (pg_cron): o segredo interno já o provou.
  if (cabecalhos["x-pj-cron"] === "1" && (nome.startsWith("cron-") || nome === "push-enviar")) {
    cabecalhos.authorization = `Bearer ${globalThis.__PJ_CRON_SECRET}`;
  }
  delete cabecalhos["x-pj-interno"]; delete cabecalhos["x-pj-cron"];

  const limpo = new URL(`https://interno/api${caminho}${url.search}`);
  const { req, demasiado, invalido } = await criarReq(request, limpo, cabecalhos, lista ? { id: decodeURIComponent(lista[1]) } : {}, rota.config?.api?.bodyParser === false);
  if (demasiado) return json(413, "Demasiado grande.");
  if (invalido) return json(400, "Pedido inválido.");

  const { res, feito } = criarRes();
  try {
    const p = comVez(nome, async () => rota.default(req, res));
    // Rota que termina sem responder: não deixar o pedido pendurado.
    p.then(() => { if (!res.headersSent) res.status(500).end(); }, (e) => { console.error(nome, e); if (!res.headersSent) res.status(500).json({ erro: "Erro interno." }); });
    const resposta = await comprimir(await feito, cabecalhos["accept-encoding"]);
    // O Supabase troca text/html por text/plain; o Worker repõe o tipo certo.
    const tipo = resposta.headers.get("content-type");
    if (tipo) resposta.headers.set("x-pj-tipo", tipo);
    globalThis.EdgeRuntime?.waitUntil?.(p.catch(() => {}).then(() => terminarConsumo()).catch(() => {}));
    return resposta;
  } catch (e) { console.error(nome, e); return json(500, "Erro interno."); }
}
