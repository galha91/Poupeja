// Precisa de cloudflare/gerado (correr depois do gerar.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
registerHooks({ load(u, c, n) { return u.endsWith(".json") ? { format: "json", shortCircuit: true, source: fs.readFileSync(new URL(u), "utf8") } : n(u, c); }, resolve(s, c, n) { return n(s, s.endsWith(".json") ? { ...c, importAttributes: { type: "json" } } : c); } });
const { default: worker, cabecalhosApi, cacheDoBrowser, trocasPartilha, zonasDe } = await import("./worker.mjs");
const site = new URL("./gerado/site/", import.meta.url);
const env = { API_URL: "https://api.exemplo/functions/v1/api", API_SEGREDO: "s3gredo", ASSETS: { async fetch(r) {
  const c = new URL(r.url).pathname; const f = [c.slice(1), `${c.slice(1)}.html`].map((x) => new URL(x, site)).find((x) => fs.existsSync(x) && fs.statSync(x).isFile());
  return f ? new Response(fs.readFileSync(f), { headers: { "content-type": /\.html$/.test(f.pathname) ? "text/html" : "image/png" } }) : new Response("", { status: 404 });
} } };
const ctx = { waitUntil() {} };
const pede = (c, i) => worker.fetch(new Request("https://xn--poupej-uta.com" + c, i), env, ctx);

test("o cliente não consegue forjar o IP, a localização nem o segredo", () => {
  const r = new Request("https://x.pt/", { headers: { "x-forwarded-for": "9.9.9.9", "x-vercel-ip-country": "US", "x-pj-interno": "falso", "x-pj-cron": "1", cookie: "a=b", authorization: "Bearer t", "cf-connecting-ip": "1.1.1.1" } });
  Object.defineProperty(r, "cf", { value: { country: "PT", city: "Évora", regionCode: "07" } });
  const h = cabecalhosApi(r, "certo");
  assert.equal(h.get("x-forwarded-for"), "1.1.1.1"); assert.equal(h.get("x-vercel-ip-country"), "PT");
  assert.equal(decodeURIComponent(h.get("x-vercel-ip-city")), "Évora"); assert.equal(h.get("x-pj-interno"), "certo");
  assert.equal(cabecalhosApi(new Request("https://x.pt/", { headers: { origin: "https://mau.pt" } }), "s").get("origin"), "https://mau.pt");
  assert.equal(h.get("x-pj-cron"), null); assert.equal(h.get("cookie"), null); assert.equal(h.get("authorization"), "Bearer t");
});
test("a cache partilhada não passa para o browser", () => {
  assert.equal(cacheDoBrowser("s-maxage=1800, stale-while-revalidate=3600"), "public, max-age=0, must-revalidate");
  assert.equal(cacheDoBrowser("private, no-store"), "private, no-store");
});
test("a API é encaminhada com o caminho, a pesquisa e o tipo certos", async () => {
  const antes = globalThis.fetch; let visto;
  globalThis.fetch = async (u, i) => { visto = [u, i]; return new Response("<p>ok</p>", { headers: { "content-type": "text/plain", "x-pj-tipo": "text/html; charset=utf-8", "sb-request-id": "1", "set-cookie": "x=1" } }); };
  try {
    const r = await pede("/api/unsubscribe?u=1");
    assert.equal(visto[0], "https://api.exemplo/functions/v1/api/unsubscribe?u=1");
    assert.equal(r.headers.get("content-type"), "text/html; charset=utf-8"); assert.equal(r.headers.get("x-pj-tipo"), null);
    assert.equal(r.headers.get("set-cookie"), null); assert.ok(r.headers.get("content-security-policy"));
  } finally { globalThis.fetch = antes; }
});
test("API em baixo dá 502 com mensagem, não rebenta", async () => {
  const antes = globalThis.fetch; globalThis.fetch = async () => { throw new Error("x"); };
  try { assert.equal((await pede("/api/folhetos")).status, 502); } finally { globalThis.fetch = antes; }
});
test("/p leva o valor de quem partilhou e não deixa restos do modelo nem injeção", async () => {
  const t = await (await pede('/p?valor=23.45&ref=abc123')).text();
  assert.match(t, /23,45/); assert.match(t, /valor=23\.45/); assert.match(t, /ref=abc123/);
  for (const c of ["/p?valor=5", "/p", "/p?v=retrato&total=9.5&mes=maio&taloes=3&streak=2&ref=a", '/p?valor=1&ref="><script>x', "/p?v=retrato&total=3"]) {
    const h = await (await pede(c)).text();
    assert.doesNotMatch(h, /12345|refmodelo|mesmodelo|<script>x/, c);
    JSON.parse(h.match(/__NEXT_DATA__"[^>]*>(.*?)<\/script>/s)[1]);
  }
  assert.equal(trocasPartilha(new URLSearchParams("v=retrato&total=3&mes=maio")).nome, "p-retrato");
});
test("/lista: id válido abre, inválido não existe", async () => {
  const t = await (await pede("/lista/abc123def4")).text();
  assert.match(t, /abc123def4/); assert.doesNotMatch(t, /idmodelo0/);
  assert.equal((await pede("/lista/<x>")).status, 404);
});
test("imagem de partilha: fotografia da receita quando existe, senão a do site", async () => {
  const foto = fs.readdirSync(new URL("receitas/fotos/", site)).find((f) => f.endsWith("-og.jpg")).replace("-og.jpg", "");
  const a = await (await pede(`/api/og?foto=${foto}`)).arrayBuffer(), b = await (await pede("/api/og?foto=../../x")).arrayBuffer();
  assert.notEqual(a.byteLength, b.byteLength); assert.equal(b.byteLength, fs.statSync(new URL("og.png", site)).size);
});
test("assetlinks da app Android e cabeçalhos de segurança estão no site", () => {
  assert.ok(fs.existsSync(new URL(".well-known/assetlinks.json", site)));
  const h = fs.readFileSync(new URL("_headers", site), "utf8"); assert.match(h, /Content-Security-Policy: default-src/); assert.ok(h.split("\n").every((l) => l.length < 2000));
});
test("pedido que rebenta o limite do Supabase repete noutra zona; o que grava nunca se repete", async () => {
  const antes = globalThis.fetch; let zonas = [];
  globalThis.fetch = async (u, i) => { zonas.push(i.headers.get("x-region")); return zonas.length < 3 ? new Response("{}", { status: 546 }) : new Response("{}", { status: 200 }); };
  try {
    assert.equal((await pede("/api/precos-supermercado?q=arroz")).status, 200);
    assert.equal(new Set(zonas).size, 3); assert.ok(!zonas.includes("eu-west-1"));
    zonas = [];
    assert.equal((await pede("/api/convidado", { method: "POST", body: "{}" })).status, 502);
    assert.deepEqual(zonas, ["eu-west-1"]);
  } finally { globalThis.fetch = antes; }
  const qs = ["arroz", "leite", "azeite", "ovos", "massa", "atum", "pao", "queijo", "banana"].map((q) => zonasDe(new URL(`https://x.pt/api/precos-supermercado?q=${q}`))[0]);
  assert.equal(new Set(qs).size, 3);
});
test("Supabase em baixo: mostra a última resposta boa; sem ela, ou em dados ao minuto, dá erro", async () => {
  const antes = globalThis.fetch, agora = Date.now, guardado = new Map(), espera = [];
  globalThis.caches = { default: { async match(k) { return guardado.get(k.url)?.clone(); }, async put(k, r) { guardado.set(k.url, new Response(await r.text(), r)); } } };
  const c = { waitUntil: (p) => espera.push(p) };
  const pedeCom = async (u, i) => { const r = await worker.fetch(new Request("https://xn--poupej-uta.com" + u, i), env, c); const t = await r.text(); await Promise.all(espera); return [r.status, r.headers.get("x-cache"), t, r]; };
  let estado = 200, pedidos = 0;
  globalThis.fetch = async () => { pedidos++; if (!estado) throw new DOMException("x", "TimeoutError"); return new Response(estado === 200 ? "bom" : "mau", { status: estado, headers: { "cache-control": "s-maxage=600" } }); };
  try {
    assert.deepEqual((await pedeCom("/api/combustiveis")).slice(0, 3), [200, "MISS", "bom"]);
    await pedeCom("/api/ev");
    assert.equal((await pedeCom("/api/combustiveis"))[1], "HIT"); assert.equal(pedidos, 2);
    Date.now = () => agora() + 700e3;
    for (estado of [500, 402, 503, 0]) {
      const r = await pedeCom("/api/combustiveis");
      assert.deepEqual(r.slice(0, 3), [200, "STALE", "bom"], String(estado));
      assert.equal(r[3].headers.get("cache-control"), "no-store"); assert.equal(r[3].headers.get("x-pj-ate"), null);
    }
    pedidos = 0;
    assert.equal((await pedeCom("/api/folhetos"))[0], 502); assert.equal(pedidos, 1); // prazo esgotado: não repete
    assert.equal((await pedeCom("/api/combustiveis", { headers: { authorization: "Bearer t" } }))[0], 502);
    assert.equal(guardado.get("https://xn--poupej-uta.com/api/ev").headers.get("cache-control"), "public, max-age=600");
    assert.match(guardado.get("https://xn--poupej-uta.com/api/combustiveis").headers.get("cache-control"), /86400/);
    estado = 200;
    assert.equal((await pedeCom("/api/combustiveis"))[1], "MISS");
  } finally { globalThis.fetch = antes; Date.now = agora; delete globalThis.caches; }
});
