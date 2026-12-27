/*
 * Worker do PoupeJá na Cloudflare (plano grátis: 10 ms de CPU por pedido).
 * As páginas são ficheiros prontos e nem passam por aqui (ver run_worker_first
 * no wrangler.jsonc). Aqui só chegam /api, /p e /lista: encaminhar, guardar em
 * cache e trocar textos. Nada de cálculos: esses correm na Edge Function "api".
 */
import CAB from "./gerado/cabecalhos.json";

const erro = (status, texto) => new Response(JSON.stringify({ erro: texto }), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

/* Cabeçalhos para a API: os do cliente, sem os que só nós podemos pôr. */
export function cabecalhosApi(request, segredo) {
  const h = new Headers();
  for (const [k, v] of request.headers) if (!/^(x-pj-|x-vercel-|x-forwarded-|x-real-ip|cf-|x-region$|host$|cookie$|connection$)/i.test(k)) h.set(k, v);
  const cf = request.cf || {};
  h.set("x-pj-interno", segredo);
  h.set("x-forwarded-for", request.headers.get("cf-connecting-ip") || "");
  // Os nomes da Vercel, para as rotas (e o Next) não precisarem de mudar.
  for (const [nome, valor] of [["country", cf.country], ["country-region", cf.regionCode], ["city", cf.city], ["latitude", cf.latitude], ["longitude", cf.longitude]])
    if (valor) h.set(`x-vercel-ip-${nome}`, encodeURIComponent(valor));
  // Pedido feito pelo próprio site (também no endereço de teste workers.dev):
  // a API só conhece o domínio oficial. Outras origens passam tal como vêm.
  if (h.get("origin") === new URL(request.url).origin) h.set("origin", "https://xn--poupej-uta.com");
  h.set("accept-encoding", "gzip");
  return h;
}

/*
 * Cada zona do Supabase tem as suas instâncias, com 2 s de CPU cada uma. As
 * rotas pesadas ficam fora da zona das leves e repartem-se pelas outras, a
 * mesma pesquisa sempre na mesma. A base de dados está em eu-west-1.
 */
const LEVES = "eu-west-1";
const ZONAS = ["eu-west-2", "eu-west-3", "eu-central-1"];
const PESADAS = /^\/api\/(precos-supermercado|preco-ingrediente)$/;
export function zonasDe(url) {
  if (!PESADAS.test(url.pathname)) return [LEVES, LEVES, ZONAS[0]];
  let n = 0;
  for (const c of url.search) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return [0, 1, 2, 3].map((i) => ZONAS[(n + i) % ZONAS.length]);
}
/* Instância que acabou a meio (546) ou que não chegou a arrancar. */
const REPETIR = new Set([503, 504, 546]);

/* Quem lê sem conta não fica pendurado: ao fim disto, a reserva ou uma mensagem. */
const PRAZO_MS = 25000;

async function pedir(env, url, request) {
  const cabecalhos = cabecalhosApi(request, env.API_SEGREDO);
  const ler = ["GET", "HEAD"].includes(request.method);
  const zonas = zonasDe(url);
  for (let i = 0; ; i++) {
    cabecalhos.set("x-region", zonas[i]);
    const ultima = !ler || i === zonas.length - 1;
    try {
      const r = await fetch(env.API_URL + url.pathname.slice(4) + url.search, { method: request.method, headers: cabecalhos, redirect: "manual", body: ler ? undefined : request.body, signal: ler && !request.headers.has("authorization") ? AbortSignal.timeout(PRAZO_MS) : undefined });
      if (!REPETIR.has(r.status)) return r;
      if (ultima) return r.status === 546 ? null : r;
      await r.body?.cancel();
    } catch (e) { if (ultima || e?.name === "TimeoutError") return null; }
  }
}

/* s-maxage é para a nossa cache; o browser volta sempre a perguntar. */
export function cacheDoBrowser(cc) {
  if (!cc || !/s-maxage/i.test(cc)) return cc;
  const resto = cc.split(",").map((x) => x.trim()).filter((x) => x && !/^(s-maxage|stale-while-revalidate|public)/i.test(x));
  return resto.some((x) => /^max-age/i.test(x)) ? ["public", ...resto].join(", ") : "public, max-age=0, must-revalidate";
}

/*
 * Se o Supabase parar (avaria, limite do plano grátis), estas leituras
 * públicas mostram a última resposta boa, até um dia. Fica fora o que muda ao
 * minuto (/api/ev) e tudo o que é de uma pessoa.
 */
const COM_RESERVA = /^\/api\/(precos-supermercado|preco-ingrediente|combustiveis|folhetos|folheto-viewer|euribor)$/;
const RESERVA_S = 86400;

function daCache(r, estado) {
  const h = new Headers(r.headers);
  h.set("cache-control", (estado === "HIT" && cacheDoBrowser(h.get("x-pj-cache"))) || "no-store");
  h.delete("x-pj-cache"); h.delete("x-pj-ate"); h.set("x-cache", estado);
  return new Response(r.body, { status: r.status, headers: h });
}

async function api(request, env, ctx, url) {
  const guardavel = request.method === "GET" && !request.headers.has("authorization");
  const chave = new Request(url.toString(), { method: "GET" });
  const cache = globalThis.caches?.default;
  let reserva = null;
  if (guardavel && cache) {
    const r = await cache.match(chave);
    if (r && Date.now() < (Number(r.headers.get("x-pj-ate")) || Infinity)) return daCache(r, "HIT");
    reserva = r || null;
  }
  const r = await pedir(env, url, request);
  if (reserva && (!r || r.status >= 500 || r.status === 402)) { ctx.waitUntil(r?.body?.cancel().catch(() => {}) || Promise.resolve()); return daCache(reserva, "STALE"); }
  if (!r) return erro(502, "Serviço indisponível. Tenta daqui a pouco.");

  const h = new Headers(r.headers);
  for (const n of [...h.keys()]) if (/^(sb-|x-sb|x-served|x-deno|cf-|server$|alt-svc|report-to|nel|set-cookie|access-control-|strict-transport)/i.test(n)) h.delete(n);
  if (h.has("x-pj-tipo")) { h.set("content-type", h.get("x-pj-tipo")); h.delete("x-pj-tipo"); }
  for (const [k, v] of Object.entries(CAB)) h.set(k, v);
  const cc = h.get("cache-control");
  const segundos = Number(cc?.match(/s-maxage=(\d+)/i)?.[1]) || 0;

  if (guardavel && cache && r.status === 200 && segundos > 0) {
    const [a, b] = r.body ? r.body.tee() : [null, null];
    const g = new Headers(h);
    const dura = COM_RESERVA.test(url.pathname) ? Math.max(segundos, RESERVA_S) : segundos;
    g.set("cache-control", `public, max-age=${dura}`); g.set("x-pj-ate", String(Date.now() + segundos * 1000)); g.set("x-pj-cache", cc); g.delete("vary");
    ctx.waitUntil(cache.put(chave, new Response(b, { status: 200, headers: g })).catch(() => {}));
    h.set("cache-control", cacheDoBrowser(cc)); h.set("x-cache", "MISS");
    return new Response(a, { status: 200, headers: h });
  }
  if (cc) h.set("cache-control", cacheDoBrowser(cc));
  return new Response(r.body, { status: r.status, headers: h });
}

const ficheiro = (env, url, caminho) => env.ASSETS.fetch(new Request(new URL(caminho, url)));
const esc = (s) => String(s).replace(/[^\p{L}\p{N}._-]/gu, "");

async function modelo(env, url, nome, trocas, cache) {
  const r = await ficheiro(env, url, `/_modelos/${nome}`);
  if (!r.ok) return ficheiro(env, url, "/404");
  let html = await r.text();
  for (const [de, para] of trocas) html = html.replaceAll(de, para);
  return new Response(html, { headers: { ...CAB, "content-type": "text/html; charset=utf-8", "cache-control": cache } });
}

/* /p: a página das partilhas, com o valor de cada um no texto e no cartão. */
export function trocasPartilha(q) {
  const valor = Math.min(Math.max(parseFloat(q.get("valor") ?? q.get("total")) || 0, 0), 99999);
  const ref = esc((q.get("ref") || "").slice(0, 16));
  const mes = (q.get("mes") || "").slice(0, 12).replace(/[^a-zçã]/gi, "");
  const retrato = q.get("v") === "retrato" && !!mes;
  const inteiro = (n, max) => String(Math.min(Math.max(parseInt(q.get(n)) || 0, 0), max));
  const trocas = [
    ["12345,67", valor.toFixed(2).replace(".", ",")], ["12345.67", valor.toFixed(2)],
    [encodeURIComponent("mesmodelo"), encodeURIComponent(mes)], ["mesmodelo", mes],
    ["taloes=777", `taloes=${inteiro("taloes", 999)}`], ['"taloes":777', `"taloes":${inteiro("taloes", 999)}`],
    ["streak=88", `streak=${inteiro("streak", 99)}`], ['"streak":88', `"streak":${inteiro("streak", 99)}`],
  ];
  trocas.push(ref ? ["refmodelo", ref] : ["/?ref=refmodelo", "/"]);
  if (!ref) trocas.push(['"ref_":"refmodelo"', '"ref_":null'], ["refmodelo", ""]);
  return { nome: valor <= 0 ? "p-zero" : retrato ? "p-retrato" : "p-valor", trocas };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const c = url.pathname;
    if (c === "/api/og") {
      // Imagem de partilha: a fotografia da receita, ou a imagem do site.
      const foto = esc(url.searchParams.get("foto") || "");
      const r = foto ? await ficheiro(env, url, `/receitas/fotos/${foto}-og.jpg`) : null;
      const boa = r?.ok && /^image/.test(r.headers.get("content-type") || "") ? r : await ficheiro(env, url, "/og.png");
      return new Response(boa.body, { status: boa.status, headers: { "content-type": boa.headers.get("content-type") || "image/png", "cache-control": `public, max-age=86400` } });
    }
    if (c.startsWith("/api/")) return api(request, env, ctx, url);
    if (c === "/p") { const { nome, trocas } = trocasPartilha(url.searchParams); return modelo(env, url, nome, trocas, "public, max-age=0, must-revalidate"); }
    const l = c.match(/^\/lista\/([a-z0-9]{6,32})\/?$/);
    if (l) return modelo(env, url, "lista", [["idmodelo0", l[1]]], "private, no-store");
    return env.ASSETS.fetch(request);
  },
};
