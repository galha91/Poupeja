/*
 * Gera o site pronto a servir: corre o `next start` aqui (GitHub Actions),
 * pede cada página e guarda o HTML em cloudflare/gerado/site. Assim a
 * Cloudflare só entrega ficheiros (grátis, sem limite e sem CPU).
 *
 *   node cloudflare/gerar.mjs            depois de `next build`
 *   LIMITE=200 node cloudflare/gerar.mjs só as primeiras 200 (ensaio)
 *
 * Se uma página importante falhar, ou mais de 1 % das outras, sai com erro e
 * não se publica nada: fica no ar a versão anterior.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { atualizarPaginasLocais } from "./paginasLocais.mjs";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const gerado = path.join(raiz, "cloudflare/gerado");
const site = path.join(gerado, "site");
const PORTA = Number(process.env.PORTA || 3210);
const BASE = `http://127.0.0.1:${PORTA}`;
const LIMITE = Number(process.env.LIMITE) || Infinity;
const SITE = "https://xn--poupej-uta.com";
const ler = (f) => JSON.parse(fs.readFileSync(path.join(raiz, ".next", f), "utf8"));

fs.rmSync(gerado, { recursive: true, force: true });
fs.mkdirSync(site, { recursive: true });
fs.cpSync(path.join(raiz, "public"), site, { recursive: true });
fs.cpSync(path.join(raiz, ".next/static"), path.join(site, "_next/static"), { recursive: true });

// ── cabeçalhos: os do next.config.js, tal como o build os leu ──
const regras = ler("routes-manifest.json").headers;
const de = (s) => regras.find((r) => r.source === s)?.headers || [];
const seguranca = de("/(.*)");
const csp = regras.flatMap((r) => r.headers).find((h) => h.key === "Content-Security-Policy");
if (!seguranca.length || !csp) throw new Error("next.config.js mudou os cabeçalhos: rever cloudflare/gerar.mjs");
const linhas = (hs) => hs.map((h) => `  ${h.key}: ${h.value}`).join("\n");
fs.writeFileSync(path.join(site, "_headers"), [
  "/*", linhas([...seguranca, csp]),
  // A CSP fica fora do service worker (ver next.config.js).
  ...["/sw.js", "/workbox-*", "/worker-*"].flatMap((p) => [p, "  ! Content-Security-Policy"]),
  "/_next/static/*", "  Cache-Control: public, max-age=31536000, immutable",
  "/receitas/fotos/*", "  Cache-Control: public, max-age=2592000, stale-while-revalidate=604800",
  "/.well-known/assetlinks.json", "  Content-Type: application/json",
  "/_modelos/*", "  X-Robots-Tag: noindex", "",
].join("\n"));
fs.writeFileSync(path.join(gerado, "cabecalhos.json"), JSON.stringify(Object.fromEntries([...seguranca, csp].map((h) => [h.key, h.value]))));

// Links curtos das redes (os redirects do next.config.js).
const redes = ["ig", "tt", "fb", "wa"];
fs.writeFileSync(path.join(site, "_redirects"), [
  ...redes.map((r) => `/${r} /?o=${r}-bio 302`),
  ...redes.map((r) => `/${r}/:tema /?atalho=mercados&q=:tema&o=${r}-:tema 302`), "",
].join("\n"));

// ── produtos e marcas: só se pede ao Supabase o que mudou desde a última vez ──
let locais = null;
const ficheiroLocal = path.join(raiz, ".cache/paginas-marca.json");
if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
  locais = await atualizarPaginasLocais(ficheiroLocal, { url: process.env.NEXT_PUBLIC_SUPABASE_URL, chave: process.env.SUPABASE_SERVICE_ROLE_KEY });
  console.log(`paginas_marca: ${locais.linhas.length} linhas, ${locais.pedidas} pedidas ao Supabase`);
}

// ── servidor ──
const srv = spawn(process.execPath, [path.join(raiz, "node_modules/next/dist/bin/next"), "start", "-p", String(PORTA)], { cwd: raiz, stdio: ["ignore", "ignore", "pipe"], env: { ...process.env, NODE_ENV: "production", ...(locais ? { PAGINAS_MARCA_LOCAL: ficheiroLocal } : {}) } });
srv.stderr.on("data", (d) => { const t = String(d); if (process.env.VERBOSO) process.stderr.write(t); });
const fechar = () => { try { srv.kill("SIGKILL"); } catch {} };
process.on("exit", fechar);
for (let i = 0; ; i++) {
  try { if ((await fetch(BASE + "/robots.txt")).ok) break; } catch {}
  if (i > 60) throw new Error("O servidor não arrancou.");
  await new Promise((r) => setTimeout(r, 1000));
}

// ── que páginas ──
const fixas = Object.keys(ler("server/pages-manifest.json")).filter((p) => !p.includes("[") && !p.startsWith("/api") && !["/_app", "/_document", "/_error", "/404", "/p", "/sitemap.xml"].includes(p));
const feitas = Object.keys(ler("prerender-manifest.json").routes);
const xml = await (await fetch(BASE + "/sitemap.xml")).text();
let mapa = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, "&"));
if (xml.includes("<sitemapindex")) {
  const partes = mapa; mapa = [];
  fs.mkdirSync(path.join(site, "sitemaps"), { recursive: true });
  for (const p of partes) { const c = new URL(p).pathname; const t = await (await fetch(BASE + c)).text(); fs.writeFileSync(path.join(site, c), t); mapa.push(...[...t.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])); }
}
fs.writeFileSync(path.join(site, "sitemap.xml"), xml);
mapa = mapa.map((u) => decodeURI(u.replace(SITE, "")) || "/");
const essenciais = [...new Set([...fixas, ...feitas])];

const chave = (l) => `/${l.tipo}/${l.slug}`;
// Os produtos e marcas fora do sitemap (poucos dados para o Google) também
// têm página: há links para eles. Se um dia não couberem todos no limite de
// ficheiros, ficam de fora os últimos destes, nunca os do sitemap.
const extra = (locais?.linhas || []).filter((l) => l.tipo === "produto" || l.tipo === "marca")
  .sort((a, b) => Number(b.indexavel) - Number(a.indexavel) || (chave(a) < chave(b) ? -1 : 1)).map(chave);
const MAX_PAGINAS = 17500;
const pedidas = [...new Set([...essenciais, ...mapa, ...extra])];
if (pedidas.length > MAX_PAGINAS) console.log(`::warning::${pedidas.length} páginas: ficaram de fora ${pedidas.length - MAX_PAGINAS} produtos com poucos dados (limite do plano grátis).`);
const todas = pedidas.slice(0, Math.min(LIMITE, MAX_PAGINAS));
console.log(`${essenciais.length} essenciais, ${mapa.length} no sitemap, ${todas.length} a gerar`);

// ── gerar ──
const seguro = (c) => { const f = path.join(site, c === "/" ? "index.html" : `${c}.html`); if (!f.startsWith(site + path.sep)) throw new Error(`Caminho estranho: ${c}`); return f; };
const falhas = [], naoHa = [];
async function pagina(c, destino, aceita404 = false) {
  let ultimo;
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(BASE + encodeURI(c), { redirect: "manual", signal: AbortSignal.timeout(60000) });
      if (r.status === 404 && !aceita404) { naoHa.push(c); return; }
      if (r.status === 200 || (aceita404 && r.status === 404)) {
        const html = await r.text();
        if (!html.includes("__NEXT_DATA__")) throw new Error("sem conteúdo");
        const f = destino || seguro(c);
        fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html);
        return;
      }
      ultimo = `HTTP ${r.status}`;
    } catch (e) { ultimo = String(e.message || e); }
    await new Promise((r) => setTimeout(r, 500 * (t + 1)));
  }
  falhas.push(`${c}: ${ultimo}`);
}
const inicio = Date.now();
let i = 0;
await Promise.all(Array.from({ length: Number(process.env.PARALELO) || 8 }, async () => {
  while (i < todas.length) { const n = i++; await pagina(todas[n]); if (n && n % 1000 === 0) console.log(`${n}/${todas.length} em ${Math.round((Date.now() - inicio) / 1000)} s`); }
}));
await pagina("/uma-pagina-que-nao-existe", path.join(site, "404.html"), true);

// Páginas com dados no endereço: modelos que o worker preenche (cloudflare/worker.mjs).
const m = path.join(site, "_modelos");
await pagina("/lista/idmodelo0", path.join(m, "lista.html"));
await pagina("/p?ref=refmodelo", path.join(m, "p-zero.html"));
await pagina("/p?valor=12345.67&ref=refmodelo", path.join(m, "p-valor.html"));
await pagina("/p?v=retrato&total=12345.67&mes=mesmodelo&taloes=777&streak=88&ref=refmodelo", path.join(m, "p-retrato.html"));
fechar();

// ── confirmar ──
const erros = [];
const essencialFalhou = falhas.filter((f) => essenciais.includes(f.split(":")[0]) || /^\/(p|lista|uma-pagina)/.test(f));
if (essencialFalhou.length) erros.push(`Páginas essenciais falharam: ${essencialFalhou.slice(0, 10).join("; ")}`);
if (falhas.length > Math.max(5, todas.length * 0.01)) erros.push(`${falhas.length} páginas falharam: ${falhas.slice(0, 10).join("; ")}`);
const noMapa = new Set(mapa), faltam = naoHa.filter((c) => noMapa.has(c));
if (LIMITE === Infinity && faltam.length > Math.max(5, mapa.length * 0.02)) erros.push(`${faltam.length} páginas do sitemap não existem: ${faltam.slice(0, 10).join(", ")}`);
let ficheiros = 0, maior = 0;
for (const e of fs.readdirSync(site, { recursive: true, withFileTypes: true })) if (e.isFile()) { ficheiros++; const t = fs.statSync(path.join(e.parentPath, e.name)).size; if (t > maior) maior = t; }
if (ficheiros > 19500) erros.push(`${ficheiros} ficheiros: o plano grátis aceita 20 000 por versão.`);
if (maior > 25 * 1024 * 1024) erros.push("Há um ficheiro com mais de 25 MB.");
// Um só ficheiro em falta na lista do service worker faz falhar a instalação:
// a app deixa de abrir sem internet e não há notificações.
const precache = [...fs.readFileSync(path.join(site, "sw.js"), "utf8").matchAll(/\{url:"([^"]+)",revision/g)].map((x) => x[1].split("?")[0]);
const semFicheiro = precache.filter((u) => !fs.existsSync(path.join(site, u)) && !fs.existsSync(path.join(site, decodeURIComponent(u))));
if (!precache.length || semFicheiro.length) erros.push(`Service worker: ${precache.length} ficheiros na lista, em falta: ${semFicheiro.slice(0, 5).join(", ") || "todos"}`);
if (!process.env.SEM_DADOS) {
  const s = fs.readFileSync(path.join(site, "index.html"), "utf8");
  const props = JSON.parse(s.match(/__NEXT_DATA__"[^>]*>(.*?)<\/script>/s)[1]).props.pageProps;
  // O cabaz pode faltar de propósito (menos de 3 cadeias); estes dois não.
  if (!props.custosReceitas || !props.melhores) erros.push("O Início saiu sem preços: a base de dados não respondeu.");
  if (mapa.length < 1500) erros.push(`Só ${mapa.length} páginas no sitemap: faltam dados.`);
  if (!fs.existsSync(path.join(site, "combustiveis/lisboa.html"))) erros.push("Falta /combustiveis/lisboa.");
}
console.log(`${ficheiros} ficheiros, ${todas.length} páginas pedidas, ${falhas.length} falhas, ${naoHa.length} inexistentes, ${Math.round((Date.now() - inicio) / 1000)} s`);
if (falhas.length) console.log(falhas.slice(0, 20).join("\n"));
if (erros.length) { console.error("NÃO PUBLICAR:\n" + erros.join("\n")); process.exit(1); }
process.exit(0);
