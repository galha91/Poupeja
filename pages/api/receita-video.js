import Anthropic from "@anthropic-ai/sdk";
import { lookup } from "node:dns/promises";
import { registarCusto, custoUsd } from "../../lib/custos";
import { orcamentoIADisponivel, somarGasto } from "../../lib/limiteIA";
import { origemValida, excedeuLimite } from "../../lib/protecao-api";
import {
  primeiroLink, fonteDoLink, linkTikTok, idVideoTikTok, dadosPaginaTikTok, legendasDaPagina, textoDeVtt, textoComFala,
  videoDaPagina, imagensDaPagina, idYouTube, codigoInstagram, dadosEmbedInstagram, marcasEmbedInstagram, dadosMetaInstagram, receitaJsonLd, textoDaPagina, ipPrivado,
  promptReceita, limparReceita, jsonDaResposta, dadosOembed, comCustos, MAX_TEXTO,
} from "../../lib/receitaVideo";
import { custoReceita } from "../../lib/seoPrecos";
import { lerPrecosIngredientes } from "../../lib/receitasCusto";
import { registarImportacao, resultadoDe } from "../../lib/receitasImportacoes";

/*
 * POST { link } | { texto } | { imagem } → { receita, origem } ou { erro, pedirFoto | pedirTexto }.
 *
 * De onde vêm as receitas:
 *  - TikTok: a página do vídeo dá a legenda, o autor e o vídeo (ou as fotografias);
 *    o Gemini (plano grátis) vê tudo e devolve logo a receita, com as quantidades
 *    do ecrã e da fala, numa só chamada; sem Gemini, o Haiku lê a legenda;
 *  - Instagram: a página "embed" pública dá a legenda e, nos Reels, o vídeo;
 *  - YouTube (vídeos e Shorts): o Gemini vê o vídeo pelo próprio link;
 *  - sites de receitas: o JSON-LD "Recipe" da página (quantidades exatas), ou o texto;
 *  - texto colado e fotografias: Haiku.
 *
 * Leve por pedido (regra 1 do CLAUDE.md): não lê tabelas; o resultado de
 * cada link fica 12 h na memória da instância (regra 4). Páginas de sites
 * quaisquer só com proteção SSRF (buscarSeguro). Custos da Anthropic: teto
 * diário próprio (lib/limiteIA, "receita-video").
 */
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const ONDE = "receita-video";
const CACHE_MS = 12 * 60 * 60 * 1000;
const MAX_CACHE = 300;
const cache = new Map(); // chave → { ate, corpo }
const MAX_BASE64 = 4 * 1024 * 1024;
const MAX_VIDEO = 20 * 1024 * 1024;
const MAX_PAGINA = 2 * 1024 * 1024;

export const config = { api: { bodyParser: { sizeLimit: "4mb" } }, maxDuration: 120 };

const UA = { "user-agent": "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36", "accept-language": "pt-PT,pt;q=0.9" };
const ERRO_FOTO = "Não consegui ler a receita deste link. Tira uma captura de ecrã da receita e escolhe-a aqui.";

async function comTempo(url, opcoes = {}, ms = 6000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try { return await fetch(url, { ...opcoes, signal: ctrl.signal }); } finally { clearTimeout(t); }
}

/* Lê o corpo até `max` bytes (um vídeo ou uma página sem fim não enche a memória). */
async function lerAte(r, max) {
  if (!r?.body) return Buffer.alloc(0);
  const partes = [];
  let total = 0;
  for await (const p of r.body) {
    total += p.length;
    if (total > max) throw new Error("demasiado grande");
    partes.push(p);
  }
  return Buffer.concat(partes);
}

async function descarregar(url, headers, max = MAX_VIDEO, ms = 15000) {
  const r = await comTempo(url, { headers }, ms).catch(() => null);
  if (!r?.ok || Number(r.headers.get("content-length")) > max) return null;
  return lerAte(r, max).catch(() => null);
}

/*
 * Ir buscar uma página de um site qualquer sem abrir a porta a SSRF: só
 * http(s) nas portas normais, o nome tem de resolver só para IPs públicos,
 * redirecionamentos seguidos à mão (até 3) e verificados um a um, 2 MB no máximo.
 */
async function buscarSeguro(link) {
  let atual = link;
  for (let i = 0; i < 4; i++) {
    let u;
    try { u = new URL(atual); } catch { return null; }
    if (!/^https?:$/.test(u.protocol) || (u.port && !["80", "443"].includes(u.port)) || u.username || u.password) return null;
    const ips = await lookup(u.hostname, { all: true }).catch(() => []);
    if (!ips.length || ips.some((a) => ipPrivado(a.address))) return null;
    const r = await comTempo(u.href, { redirect: "manual", headers: { ...UA, accept: "text/html" } }, 8000).catch(() => null);
    if (!r) return null;
    const loc = r.headers.get("location");
    if (r.status >= 300 && r.status < 400 && loc) { atual = new URL(loc, u.href).href; continue; }
    if (!r.ok) return null;
    const corpo = await lerAte(r, MAX_PAGINA).catch(() => null);
    return corpo ? { html: corpo.toString("utf8"), url: u.href } : null;
  }
  return null;
}

/* ── Gemini ─────────────────────────────────────────────────────────── */

/*
 * Os modelos mudam depressa (logs: "gemini-2.5-flash is no longer available
 * to new users"). Pergunta-se à própria API que modelos "flash" há, uma vez
 * por instância: primeiro os "lite" (mais rápidos, menos procura), do mais
 * recente para o mais antigo.
 */
let modelosGemini = null; // { ate, lista }
async function listarModelosGemini(chave) {
  if (modelosGemini && modelosGemini.ate > Date.now()) return modelosGemini.lista;
  const r = await comTempo("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": chave } }, 8000).catch(() => null);
  const j = r?.ok ? await r.json().catch(() => null) : null;
  const versao = (n) => parseFloat((n.match(/gemini-(\d+(?:\.\d+)?)/) || [])[1]) || 0;
  const lista = (j?.models || [])
    .filter((m) => (m.supportedGenerationMethods || []).includes("generateContent"))
    .map((m) => String(m.name || "").replace(/^models\//, ""))
    .filter((n) => /^gemini-[\d.]+-flash/.test(n) && !/image|tts|audio|live|embed|thinking|exp/i.test(n))
    .sort((a, b) => (/lite/.test(b) - /lite/.test(a)) || versao(b) - versao(a) || a.length - b.length);
  console.warn("receita-video: modelos gemini", r?.status ?? "falhou", lista.slice(0, 6).join(","));
  modelosGemini = { ate: Date.now() + (lista.length ? 6 * 3600_000 : 600_000), lista };
  return lista;
}

/* Pede ao Gemini; devolve o texto da resposta ou "". Modelo sobrecarregado ou indisponível: o seguinte. */
async function chamarGemini(partes, { limiteMs = 85_000 } = {}) {
  const chave = process.env.GEMINI_API_KEY;
  if (!chave) return "";
  const descobertos = await listarModelosGemini(chave);
  const modelos = [...new Set([process.env.GEMINI_MODELO, ...descobertos, "gemini-flash-lite-latest", "gemini-flash-latest"].filter(Boolean))].slice(0, 6);
  const limite = Date.now() + limiteMs;
  const base = { temperature: 0, maxOutputTokens: 3000 };
  // Cada geração de modelos aceita opções diferentes (logs: 400 "invalid argument"): primeiro com, depois sem.
  const configs = [{ ...base, mediaResolution: "MEDIA_RESOLUTION_LOW", responseMimeType: "application/json" }, base];
  for (const modelo of modelos) {
    for (const generationConfig of configs) {
      const falta = limite - Date.now();
      if (falta < 6000) return "";
      const t0 = Date.now();
      const r = await comTempo(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": chave },
        body: JSON.stringify({ contents: [{ parts: partes }], generationConfig }),
      }, Math.min(60000, falta)).catch((e) => { console.warn("receita-video: gemini erro", modelo, e?.name || e?.message); return null; });
      const j = r ? await r.json().catch(() => null) : null;
      const texto = (j?.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join(" ").trim();
      console.warn("receita-video: gemini", modelo, r?.status ?? "falhou", `${Math.round((Date.now() - t0) / 1000)} s`, texto.length, j?.error?.message?.slice(0, 300) || "");
      if (r?.status === 400 && generationConfig !== base) continue;
      if (r?.ok) return texto;
      break; // 404, 429, 5xx ou tempo esgotado: modelo seguinte
    }
  }
  return "";
}

/* A receita a partir de um vídeo, de imagens ou de um link do YouTube, numa só chamada ao Gemini. */
async function receitaDoGemini(media, descricao) {
  const texto = await chamarGemini([...media, { text: promptReceita(descricao || "", "video") }]);
  const receita = texto ? limparReceita(jsonDaResposta(texto)) : null;
  registarReceita("gemini", receita);
  return receita;
}
/* O tipo da imagem pelos primeiros bytes (o TikTok serve webp, heic ou jpeg). */
function tipoImagem(b) {
  if (b[0] === 0x89 && b[1] === 0x50) return "image/png";
  if (b.slice(0, 4).toString() === "RIFF" && b.slice(8, 12).toString() === "WEBP") return "image/webp";
  if (/ftyp(heic|heix|mif1|msf1)/.test(b.slice(4, 12).toString())) return "image/heic";
  return "image/jpeg";
}
const videoInline = (bytes) => ({ inline_data: { mime_type: "video/mp4", data: bytes.toString("base64") } });

/* ── Anthropic (Haiku) ──────────────────────────────────────────────── */

async function pedirReceita(conteudo) {
  if (!(await orcamentoIADisponivel(ONDE))) throw Object.assign(new Error("orçamento"), { pausa: true });
  const msg = await client.messages.create({ model: "claude-haiku-4-5-20251001", max_tokens: 4000, messages: [{ role: "user", content: conteudo }] });
  await registarCusto(ONDE, msg.model, msg.usage);
  somarGasto(ONDE, custoUsd(msg.model, msg.usage));
  const resposta = msg.content[0]?.text || "";
  let receita = limparReceita(jsonDaResposta(resposta));
  registarReceita("haiku", receita);
  if (!receita) {
    console.warn("receita-video: haiku respondeu", msg.stop_reason, resposta.length, resposta.slice(0, 300).replace(/\s+/g, " "));
    // Segunda opinião grátis: o Gemini com o mesmo texto (só quando o pedido é texto).
    const texto = typeof conteudo === "string" ? conteudo : null;
    if (texto && process.env.GEMINI_API_KEY) {
      const g = await chamarGemini([{ text: texto }], { limiteMs: 40_000 });
      receita = g ? limparReceita(jsonDaResposta(g)) : null;
      registarReceita("gemini (texto)", receita);
    }
  }
  return receita;
}

/* Resumo da receita nos logs: porções e quantidades (para apanhar contas estranhas). */
function registarReceita(quem, r) {
  if (!r) return console.warn("receita-video:", quem, "sem receita");
  console.warn("receita-video:", quem, `"${r.titulo}"`, `${r.porcoes} porções`, r.ingredientes.map((i) => `${i.key.replace(/^livre:/, "~")} ${i.q}${i.u}${i.estimado ? "≈" : ""}`).join(", ").slice(0, 400));
}

async function comPrecos(receita) {
  const resumos = await lerPrecosIngredientes().catch(() => null);
  return comCustos(receita, resumos, custoReceita);
}

/* Whisper do Cloudflare (só quando não há Gemini): ouve a fala do vídeo. */
async function ouvirComWhisper(bytes) {
  const { CLOUDFLARE_ACCOUNT_ID: conta, CLOUDFLARE_API_TOKEN: token } = process.env;
  if (!conta || !token) return "";
  const r = await comTempo(`https://api.cloudflare.com/client/v4/accounts/${conta}/ai/run/@cf/openai/whisper-large-v3-turbo`, {
    method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ audio: bytes.toString("base64"), language: "pt" }),
  }, 40000).catch(() => null);
  const j = r ? await r.json().catch(() => null) : null;
  const texto = String(j?.result?.text || "").replace(/\s+/g, " ").trim().slice(0, 4000);
  console.warn("receita-video: whisper", r?.status ?? "falhou", texto.length, texto.slice(0, 80));
  return texto.length >= 30 ? texto : "";
}

/* ── TikTok ─────────────────────────────────────────────────────────── */

async function seguirLinkTikTok(link) {
  let atual = link;
  for (let i = 0; i < 3; i++) {
    if (idVideoTikTok(atual) && !/^https:\/\/(vm|vt)\./.test(atual)) return atual;
    const r = await comTempo(atual, { redirect: "manual", headers: UA }).catch(() => null);
    const loc = r?.headers?.get("location");
    if (!loc) return atual;
    const prox = linkTikTok(new URL(loc, atual).href);
    if (!prox) return atual;
    atual = prox;
  }
  return atual;
}

async function deTikTok(link) {
  const final = await seguirLinkTikTok(link);
  const id = idVideoTikTok(final);
  const pagina = id && !/\/@[^/]+\/(video|photo)\//.test(final) ? `https://www.tiktok.com/@/video/${id}` : final;
  const r = await comTempo(pagina, { headers: { ...UA, accept: "text/html" } }, 8000).catch(() => null);
  const html = r?.ok ? (await lerAte(r, 4 * 1024 * 1024).catch(() => Buffer.alloc(0))).toString("utf8") : "";
  const cookies = (r?.headers?.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ");
  const cab = { ...UA, referer: "https://www.tiktok.com/", ...(cookies ? { cookie: cookies } : {}) };
  let dados = dadosPaginaTikTok(html, id);
  if (!dados) {
    // Sem página: o oEmbed às vezes ainda dá a legenda.
    const o = await comTempo(`https://www.tiktok.com/oembed?url=${encodeURIComponent(final)}`, { headers: { ...UA, accept: "application/json" } }).catch(() => null);
    dados = o?.ok ? dadosOembed(await o.json().catch(() => null)) : null;
  }
  const origem = { link: final, autor: dados?.autor || "", autorUrl: dados?.autorUrl || null, fonte: "tiktok" };
  const legenda = dados?.legenda || "";
  const video = videoDaPagina(html, id);
  const imagens = video ? [] : imagensDaPagina(html, id);
  console.warn("receita-video: tiktok", r?.status ?? "falhou", html.length, `legenda ${legenda.length}`, video ? "vídeo" : `${imagens.length} imagens`);

  // 1) Gemini com o vídeo (ou as fotografias) e a legenda: uma chamada, com as quantidades do ecrã.
  if (process.env.GEMINI_API_KEY && (video || imagens.length)) {
    let media = [];
    if (video) {
      const bytes = await descarregar(video, cab);
      if (bytes?.length > 1000) media = [videoInline(bytes)];
    } else {
      const fotos = await Promise.all(imagens.slice(0, 8).map((u) => descarregar(u, cab, 4 * 1024 * 1024, 8000)));
      media = fotos.filter((b) => b?.length > 500).map((b) => ({ inline_data: { mime_type: tipoImagem(b), data: b.toString("base64") } }));
    }
    console.warn("receita-video: tiktok media", media.length, media[0]?.inline_data?.data?.length || 0);
    if (media.length) {
      const receita = await receitaDoGemini(media, legenda);
      if (receita) return { receita, origem };
    }
  }
  // 2) Sem Gemini (ou falhou): a legenda, mais as legendas automáticas ou o Whisper, pelo Haiku.
  let fala = "";
  for (const l of legendasDaPagina(html, id).slice(0, 2)) {
    const v = await descarregar(l.url, cab, 500_000, 6000);
    fala = v ? textoDeVtt(v.toString("utf8")) : "";
    if (fala.length >= 30) break;
  }
  if (!fala && !process.env.GEMINI_API_KEY && video) {
    const bytes = await descarregar(video, cab);
    if (bytes) fala = await ouvirComWhisper(bytes);
  }
  const texto = textoComFala(legenda, fala);
  const receita = texto ? await pedirReceita(promptReceita(texto)) : null;
  return receita ? { receita, origem } : { erro: legenda ? "Este vídeo não traz a receita escrita e não a consegui ler. Tira uma captura de ecrã da receita e escolhe-a aqui." : ERRO_FOTO, pedirFoto: true };
}

/* ── YouTube, Instagram e sites ─────────────────────────────────────── */

async function deYouTube(id) {
  const link = `https://www.youtube.com/watch?v=${id}`;
  const o = await comTempo(`https://www.youtube.com/oembed?url=${encodeURIComponent(link)}&format=json`, { headers: UA }).catch(() => null);
  const j = o?.ok ? await o.json().catch(() => null) : null;
  let autorUrl = null;
  try { const u = new URL(j?.author_url); if (/(^|\.)youtube\.com$/.test(u.hostname)) autorUrl = u.href; } catch {}
  const origem = { link, autor: String(j?.author_name || "").slice(0, 60), autorUrl, fonte: "youtube" };
  if (!process.env.GEMINI_API_KEY) return { erro: "Ainda não consigo ver vídeos do YouTube. Copia a descrição da receita e cola-a no separador Texto.", pedirTexto: true };
  const receita = await receitaDoGemini([{ file_data: { file_uri: link } }], j?.title ? `Título: ${j.title}` : "");
  console.warn("receita-video: youtube", id, o?.status ?? "falhou", receita ? "receita" : "sem receita");
  return receita ? { receita, origem } : { erro: ERRO_FOTO, pedirFoto: true };
}

async function deInstagram(codigo) {
  const link = `https://www.instagram.com/p/${codigo}/`;
  const r = await comTempo(`https://www.instagram.com/p/${codigo}/embed/captioned/`, { headers: { ...UA, accept: "text/html" } }, 8000).catch(() => null);
  const html = r?.ok ? (await lerAte(r, MAX_PAGINA).catch(() => Buffer.alloc(0))).toString("utf8") : "";
  let dados = dadosEmbedInstagram(html);
  console.warn("receita-video: instagram embed", r?.status ?? "falhou", html.length, marcasEmbedInstagram(html), `legenda ${dados?.legenda?.length || 0}`, dados?.video ? "vídeo" : "sem vídeo");
  if (!dados?.legenda || !dados?.video) {
    // A página da publicação com o agente das pré-visualizações de links: as meta tags trazem a legenda (e às vezes o vídeo).
    const p = await comTempo(link, { headers: { "user-agent": "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)", "accept-language": "pt-PT,pt;q=0.9" } }, 8000).catch(() => null);
    const ph = p?.ok ? (await lerAte(p, MAX_PAGINA).catch(() => Buffer.alloc(0))).toString("utf8") : "";
    const meta = dadosMetaInstagram(ph);
    console.warn("receita-video: instagram meta", p?.status ?? "falhou", ph.length, `legenda ${meta?.legenda?.length || 0}`, meta?.video ? "vídeo" : "sem vídeo");
    if (meta) dados = { legenda: dados?.legenda || meta.legenda, autor: dados?.autor || meta.autor, autorUrl: dados?.autorUrl || meta.autorUrl, video: dados?.video || meta.video, capa: dados?.capa || meta.capa };
  }
  const origem = { link, autor: dados?.autor || "", autorUrl: dados?.autorUrl || null, fonte: "instagram" };
  if (dados?.video && process.env.GEMINI_API_KEY) {
    const bytes = await descarregar(dados.video, { ...UA, referer: "https://www.instagram.com/" });
    if (bytes?.length > 1000) {
      const receita = await receitaDoGemini([videoInline(bytes)], dados.legenda);
      if (receita) return { receita, origem };
    }
  }
  const receita = dados?.legenda ? await pedirReceita(promptReceita(dados.legenda)) : null;
  if (receita) return { receita, origem };
  // Sem vídeo e a legenda não traz a receita («2 ingredientes, vê o vídeo»): a capa mostra o prato.
  if (dados?.capa && process.env.GEMINI_API_KEY) {
    const bytes = await descarregar(dados.capa, { ...UA, referer: "https://www.instagram.com/" }, 4 * 1024 * 1024, 8000);
    console.warn("receita-video: instagram capa", bytes?.length || 0);
    if (bytes?.length > 1000) {
      const texto = await chamarGemini([{ inline_data: { mime_type: tipoImagem(bytes), data: bytes.toString("base64") } }, { text: promptReceita(dados.legenda || "", "capa") }]);
      let daCapa = texto ? limparReceita(jsonDaResposta(texto)) : null;
      registarReceita("gemini capa", daCapa);
      if (!daCapa) {
        // Segunda opinião: o Haiku com a mesma capa e a mesma descrição.
        console.warn("receita-video: gemini capa respondeu", String(texto || "").slice(0, 120));
        daCapa = await pedirReceita([
          { type: "image", source: { type: "base64", media_type: tipoImagem(bytes) === "image/heic" ? "image/jpeg" : tipoImagem(bytes), data: bytes.toString("base64") } },
          { type: "text", text: promptReceita(dados.legenda || "", "capa") },
        ]);
      }
      if (daCapa) return { receita: daCapa, origem, aviso: "O Instagram não deixou ver o vídeo: a receita foi reconstruída a partir da capa e da descrição. Confirma as quantidades no vídeo." };
    }
  }
  return { erro: "Não consegui ler esta publicação do Instagram. Tira uma captura de ecrã da receita e escolhe-a aqui.", pedirFoto: true };
}

async function deSite(link) {
  const p = await buscarSeguro(link);
  if (!p) return { erro: "Não consegui abrir essa página. Copia o texto da receita e cola-o no separador Texto.", pedirTexto: true };
  const host = new URL(p.url).hostname.replace(/^www\./, "");
  const jsonld = receitaJsonLd(p.html);
  const texto = jsonld?.texto || textoDaPagina(p.html);
  console.warn("receita-video: site", host, jsonld ? "json-ld" : "texto", texto.length);
  const receita = texto.length >= 40 ? await pedirReceita(promptReceita(texto)) : null;
  const origem = { link: p.url, autor: jsonld?.autor || host, autorUrl: null, fonte: "site" };
  return receita ? { receita, origem } : { erro: "Não encontrei uma receita nessa página. Copia o texto da receita e cola-o no separador Texto.", pedirTexto: true };
}

/* ── Pedido ─────────────────────────────────────────────────────────── */

/*
 * Cada importação conta para a taxa de sucesso por origem (/admin →
 * Qualidade): mede-se à volta do pedido, sem mexer nos caminhos.
 */
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  const inicio = Date.now();
  const fonte = typeof req.body?.imagem === "string" ? "foto"
    : typeof req.body?.link === "string" && primeiroLink(req.body.link) ? fonteDoLink(primeiroLink(req.body.link)).replace("outro", "site")
    : "texto";
  const json = res.json.bind(res);
  res.json = async (corpo) => {
    if (res.statusCode !== 429 && res.statusCode !== 403) await registarImportacao(fonte, resultadoDe(res.statusCode, corpo), Date.now() - inicio);
    return json(corpo);
  };
  return tratar(req, res);
}

async function tratar(req, res) {
  if (!origemValida(req)) return res.status(403).json({ erro: "Origem não autorizada." });
  if (excedeuLimite(req, ONDE, 5) || excedeuLimite(req, `${ONDE}-hora`, 20, 60 * 60_000)) {
    return res.status(429).json({ erro: "Demasiados pedidos. Aguarda um minuto e tenta de novo." });
  }
  if (typeof req.body?.imagem === "string") return daFotografia(req, res);

  const entrada = typeof req.body?.link === "string" ? req.body.link.trim().slice(0, 600)
    : typeof req.body?.texto === "string" ? req.body.texto.trim().slice(0, MAX_TEXTO + 200) : "";
  if (entrada.length < 8) return res.status(400).json({ erro: "Cola o link do vídeo ou o texto da receita." });

  // Um link sozinho, ou com o texto curto de uma partilha ("Vê este vídeo… https://…").
  const link = primeiroLink(entrada);
  const resto = link ? entrada.replace(link, "").trim().length : Infinity;
  const soLink = link && (resto < 40 || (fonteDoLink(link) !== "outro" && resto < 250));

  try {
    let resultado;
    let chave;
    if (soLink) {
      const fonte = fonteDoLink(link);
      const tt = fonte === "tiktok" ? linkTikTok(link) : null;
      const yt = fonte === "youtube" ? idYouTube(link) : null;
      const ig = fonte === "instagram" ? codigoInstagram(link) : null;
      if (fonte !== "outro" && !tt && !yt && !ig) {
        return res.status(200).json({ erro: "Esse link não é de uma publicação. Abre o vídeo, carrega em Partilhar → Copiar link e cola-o aqui." });
      }
      chave = `l:${tt || (yt && `yt:${yt}`) || (ig && `ig:${ig}`) || link}`;
      const guardado = cache.get(chave);
      if (guardado && guardado.ate > Date.now()) return res.status(200).json(guardado.corpo);
      resultado = tt ? await deTikTok(tt) : yt ? await deYouTube(yt) : ig ? await deInstagram(ig) : await deSite(link);
    } else {
      chave = `t:${entrada}`;
      const guardado = cache.get(chave);
      if (guardado && guardado.ate > Date.now()) return res.status(200).json(guardado.corpo);
      const receita = await pedirReceita(promptReceita(entrada));
      resultado = receita ? { receita, origem: null } : { erro: "Não encontrei uma receita neste texto." };
    }
    if (!resultado.receita) return res.status(200).json(resultado);
    const corpo = { receita: await comPrecos(resultado.receita), origem: resultado.origem, ...(resultado.aviso ? { aviso: resultado.aviso } : {}) };
    if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
    cache.set(chave, { ate: Date.now() + CACHE_MS, corpo });
    return res.status(200).json(corpo);
  } catch (err) {
    if (err?.pausa) return res.status(429).json({ erro: "A importação de receitas está em pausa por hoje. Volta amanhã." });
    console.error("receita-video:", err?.message);
    return res.status(500).json({ erro: "Não consegui ler a receita agora. Tenta de novo daqui a pouco." });
  }
}

/* Fotografia de uma receita (livro, revista, ecrã): o Haiku vê a imagem. */
async function daFotografia(req, res) {
  const m = req.body.imagem.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return res.status(400).json({ erro: "Formato de imagem inválido. Usa JPEG, PNG ou WebP." });
  if (m[2].length > MAX_BASE64) return res.status(413).json({ erro: "Imagem demasiado grande." });
  try {
    const receita = await pedirReceita([
      { type: "image", source: { type: "base64", media_type: m[1] === "image/jpg" ? "image/jpeg" : m[1], data: m[2] } },
      { type: "text", text: promptReceita() },
    ]);
    if (!receita) return res.status(200).json({ erro: "Não encontrei uma receita nesta fotografia. Tenta com a receita inteira e bem iluminada." });
    return res.status(200).json({ receita: await comPrecos(receita), origem: { fonte: "foto" } });
  } catch (err) {
    if (err?.pausa) return res.status(429).json({ erro: "A importação de receitas está em pausa por hoje. Volta amanhã." });
    console.error("receita-video (foto):", err?.message);
    return res.status(500).json({ erro: "Não consegui ler a fotografia agora. Tenta de novo daqui a pouco." });
  }
}
