import Anthropic from "@anthropic-ai/sdk";
import { registarCusto, custoUsd } from "../../lib/custos";
import { orcamentoIADisponivel, somarGasto } from "../../lib/limiteIA";
import { origemValida, excedeuLimite } from "../../lib/protecao-api";
import { primeiroLink, fonteDoLink, linkTikTok, idVideoTikTok, dadosPaginaTikTok, tiktokDoCliente, legendasDaPagina, textoDeVtt, textoComFala, videoDaPagina, promptReceita, limparReceita, jsonDaResposta, dadosOembed, comCustos, MAX_TEXTO } from "../../lib/receitaVideo";
import { custoReceita } from "../../lib/seoPrecos";
import { lerPrecosIngredientes } from "../../lib/receitasCusto";

/*
 * POST { link } | { texto } | { imagem } → { receita, origem }.
 * imagem: data URL de uma fotografia já comprimida no browser (lib/imagem).
 *
 * Leve por pedido (regra 1 do CLAUDE.md): um pedido pequeno ao oEmbed do
 * TikTok e uma chamada ao Haiku; não lê nenhuma tabela. O mesmo vídeo
 * pedido de novo sai da memória da instância (regra 4). Custos: o mesmo
 * teto diário do lib/limiteIA, em separado ("receita-video").
 */
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const ONDE = "receita-video";
const CACHE_MS = 12 * 60 * 60 * 1000;
const MAX_CACHE = 300;
const cache = new Map(); // chave → { ate, corpo }

export const config = { api: { bodyParser: { sizeLimit: "4mb" } }, maxDuration: 120 };
const MAX_BASE64 = 4 * 1024 * 1024;

async function comTempo(url, opcoes = {}, ms = 6000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try { return await fetch(url, { ...opcoes, signal: ctrl.signal }); } finally { clearTimeout(t); }
}

/*
 * A legenda e o autor de um vídeo do TikTok. O TikTok responde mal a
 * pedidos sem cara de browser, por isso todos levam um User-Agent normal.
 * 1) segue os links curtos (vm./vt.tiktok.com, até 3 saltos, só dentro do TikTok);
 * 2) oEmbed público com o link final;
 * 3) se falhar, a própria página do vídeo (legenda no JSON de hidratação).
 */
const UA = { "user-agent": "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36", "accept-language": "pt-PT,pt;q=0.9" };

async function seguirLink(link) {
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

/*
 * O que é dito no vídeo, pelas legendas automáticas do próprio TikTok
 * (grátis, só texto: não se descarrega o vídeo). Só quando a legenda
 * escrita não traz a receita.
 */
async function falaTikTok(link) {
  const final = await seguirLink(link).catch(() => link);
  const id = idVideoTikTok(final);
  if (!id) return "";
  const pagina = /\/@[^/]+\/(video|photo)\//.test(final) ? final : `https://www.tiktok.com/@/video/${id}`;
  const r = await comTempo(pagina, { headers: { ...UA, accept: "text/html" } }, 8000).catch(() => null);
  const html = r?.ok ? (await r.text().catch(() => "")).slice(0, 3_000_000) : "";
  const legendas = legendasDaPagina(html, id);
  console.warn("receita-video: legendas na página", r?.status ?? "falhou", html.length, legendas.map((l) => l.lingua).join(",") || "nenhuma");
  const cookies = (r?.headers?.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ");
  const comCookies = { ...UA, referer: "https://www.tiktok.com/", ...(cookies ? { cookie: cookies } : {}) };
  for (const l of legendas.slice(0, 2)) {
    const v = await comTempo(l.url, { headers: comCookies }, 6000).catch(() => null);
    const texto = v?.ok ? textoDeVtt((await v.text().catch(() => "")).slice(0, 500_000)) : "";
    console.warn("receita-video: legenda", l.lingua, v?.status ?? "falhou", texto.length);
    if (texto.length >= 30) return texto;
  }
  // Sem legendas: o áudio do vídeo, transcrito pelo Whisper do Cloudflare Workers AI (plano grátis).
  const video = videoDaPagina(html, id);
  return video ? transcreverVideo(video, comCookies) : "";
}

const MAX_VIDEO = 20 * 1024 * 1024;

/*
 * O que o vídeo diz e mostra. Muitas receitas do TikTok vêm escritas no
 * ecrã, com música por baixo: o Whisper só apanha a fala (logs: 6 e 25
 * caracteres num vídeo assim). Por isso, primeiro o Gemini (plano grátis
 * da Google, lê o texto no ecrã e ouve a fala), depois o Whisper do
 * Cloudflare. Cada um só corre se a sua chave existir.
 */
async function transcreverVideo(url, headers) {
  const temCloudflare = process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN;
  if (!process.env.GEMINI_API_KEY && !temCloudflare) { console.warn("receita-video: sem chaves para ver o vídeo"); return ""; }
  const v = await comTempo(url, { headers }, 15000).catch(() => null);
  const tamanho = Number(v?.headers?.get("content-length")) || 0;
  if (!v?.ok || tamanho > MAX_VIDEO) { console.warn("receita-video: vídeo", v?.status ?? "falhou", tamanho); return ""; }
  const bytes = Buffer.from(await v.arrayBuffer().catch(() => new ArrayBuffer(0)));
  if (bytes.length < 1000 || bytes.length > MAX_VIDEO) { console.warn("receita-video: vídeo com", bytes.length, "bytes"); return ""; }
  // Com o Gemini configurado, o Whisper não acrescenta nada (só ouve, e estes vídeos são música + texto).
  return process.env.GEMINI_API_KEY ? verComGemini(bytes) : ouvirComWhisper(bytes);
}

const PEDIDO_GEMINI = "Este vídeo do TikTok tem uma receita. Escreve, em português de Portugal, tudo o que for da receita: o texto que aparece no ecrã e o que é dito (ingredientes com as quantidades e os passos). Só o que está no vídeo, sem inventar. Se não houver receita nenhuma, responde só NADA.";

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

async function verComGemini(bytes) {
  const chave = process.env.GEMINI_API_KEY;
  if (!chave) { console.warn("receita-video: sem GEMINI_API_KEY"); return ""; }
  const partes = [{ inline_data: { mime_type: "video/mp4", data: bytes.toString("base64") } }, { text: PEDIDO_GEMINI }];
  const descobertos = await listarModelosGemini(chave);
  const modelos = [...new Set([process.env.GEMINI_MODELO, ...descobertos, "gemini-flash-lite-latest", "gemini-flash-latest"].filter(Boolean))].slice(0, 6);
  const limite = Date.now() + 85_000; // a função tem 120 s
  for (const modelo of modelos) {
    // Configuração simples: cada geração de modelos aceita opções diferentes (logs: 400 "invalid argument").
    for (const generationConfig of [{ temperature: 0, maxOutputTokens: 1500, mediaResolution: "MEDIA_RESOLUTION_LOW" }, { temperature: 0, maxOutputTokens: 1500 }]) {
      const falta = limite - Date.now();
      if (falta < 8000) return "";
      const t0 = Date.now();
      const r = await comTempo(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": chave }, body: JSON.stringify({ contents: [{ parts: partes }], generationConfig }) }, Math.min(60000, falta)).catch((e) => { console.warn("receita-video: gemini erro", modelo, e?.name || e?.message); return null; });
      const j = r ? await r.json().catch(() => null) : null;
      const texto = (j?.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join(" ").replace(/\s+/g, " ").trim().slice(0, 4000);
      console.warn("receita-video: gemini", modelo, r?.status ?? "falhou", `${Math.round((Date.now() - t0) / 1000)} s`, texto.length, texto.slice(0, 80), j?.error?.message?.slice(0, 300) || "");
      if (r?.status === 400 && generationConfig.mediaResolution) continue; // tenta sem as opções
      if (r?.ok) return texto.length >= 30 && !/^NADA\b/i.test(texto) ? texto : "";
      break; // 404, 429, 5xx ou tempo esgotado: modelo seguinte
    }
  }
  return "";
}

async function ouvirComWhisper(bytes) {
  const { CLOUDFLARE_ACCOUNT_ID: conta, CLOUDFLARE_API_TOKEN: token } = process.env;
  if (!conta || !token) { console.warn("receita-video: sem chaves do Cloudflare para transcrever"); return ""; }
  const base = `https://api.cloudflare.com/client/v4/accounts/${conta}/ai/run/@cf/openai/`;
  const auth = { authorization: `Bearer ${token}` };
  const tentativas = [
    () => comTempo(`${base}whisper-large-v3-turbo`, { method: "POST", headers: { ...auth, "content-type": "application/json" }, body: JSON.stringify({ audio: bytes.toString("base64"), language: "pt" }) }, 40000),
    () => comTempo(`${base}whisper`, { method: "POST", headers: { ...auth, "content-type": "application/octet-stream" }, body: bytes }, 40000),
  ];
  for (const [i, pedir] of tentativas.entries()) {
    const r = await pedir().catch(() => null);
    const j = r ? await r.json().catch(() => null) : null;
    const texto = String(j?.result?.text || "").replace(/\s+/g, " ").trim().slice(0, 4000);
    console.warn("receita-video: whisper", i, r?.status ?? "falhou", bytes.length, texto.length, texto.slice(0, 80), j?.errors?.[0]?.message || "");
    if (texto.length >= 30) return texto;
  }
  return "";
}

async function legendaTikTok(link) {
  const final = await seguirLink(link);
  const id = idVideoTikTok(final);
  const candidatos = [...new Set([final, link, id ? `https://www.tiktok.com/@/video/${id}` : null, id ? `https://www.tiktok.com/@tiktok/video/${id}` : null].filter(Boolean))];
  for (const c of candidatos) {
    const r = await comTempo(`https://www.tiktok.com/oembed?url=${encodeURIComponent(c)}`, { headers: { ...UA, accept: "application/json" } }).catch(() => null);
    const json = r?.ok ? await r.json().catch(() => null) : null;
    const dados = dadosOembed(json);
    if (dados) return { ...dados, link: id ? final : c };
    console.warn("receita-video: oEmbed sem dados", r?.status ?? "falhou", c.slice(0, 80), JSON.stringify(json || {}).slice(0, 160));
  }
  if (id) {
    const pagina = /\/@[^/]+\/(video|photo)\//.test(final) ? final : `https://www.tiktok.com/@/video/${id}`;
    const r = await comTempo(pagina, { headers: { ...UA, accept: "text/html" } }, 8000).catch(() => null);
    const html = r?.ok ? (await r.text().catch(() => "")).slice(0, 3_000_000) : "";
    const dados = dadosPaginaTikTok(html, id);
    console.warn("receita-video: página", r?.status ?? "falhou", html.length, dados ? `legenda ${dados.legenda.length}: ${dados.legenda.slice(0, 80)}` : "sem legenda");
    if (dados) return { ...dados, link: final };
  }
  console.warn("receita-video: TikTok sem legenda", link.slice(0, 80), "→", final.slice(0, 120));
  return null;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  if (!origemValida(req)) return res.status(403).json({ erro: "Origem não autorizada." });
  if (excedeuLimite(req, ONDE, 5) || excedeuLimite(req, `${ONDE}-hora`, 20, 60 * 60_000)) {
    return res.status(429).json({ erro: "Demasiados pedidos. Aguarda um minuto e tenta de novo." });
  }

  if (typeof req.body?.imagem === "string") return daFotografia(req, res);

  // Só desfazer um link curto (vm./vt.tiktok.com): o browser lê depois a legenda.
  if (typeof req.body?.resolver === "string") {
    const curto = linkTikTok(req.body.resolver.trim().slice(0, 600));
    if (!curto) return res.status(400).json({ erro: "Link inválido." });
    return res.status(200).json({ link: await seguirLink(curto).catch(() => curto) });
  }

  // A legenda já lida no browser (oEmbed do TikTok a partir do telemóvel da pessoa).
  const doCliente = tiktokDoCliente(req.body?.tiktok);
  if (doCliente) return daLegenda(res, doCliente.legenda, { link: doCliente.link, autor: doCliente.autor, autorUrl: doCliente.autorUrl, fonte: "tiktok" }, `l:${doCliente.link}`);

  const entrada = typeof req.body?.link === "string" ? req.body.link.trim().slice(0, 600)
    : typeof req.body?.texto === "string" ? req.body.texto.trim().slice(0, MAX_TEXTO + 200) : "";
  if (entrada.length < 8) return res.status(400).json({ erro: "Cola o link do vídeo ou o texto da receita." });

  // Um link sozinho: só o do TikTok se lê automaticamente.
  const link = primeiroLink(entrada);
  // "Vê este vídeo de … no TikTok! https://vm.tiktok.com/…": o texto à volta de um link do TikTok é o da partilha.
  const resto = link ? entrada.replace(link, "").trim().length : Infinity;
  const soLink = link && (resto < 40 || (linkTikTok(link) && resto < 250));
  let textoReceita = entrada;
  let origem = null;
  if (soLink) {
    const tiktok = linkTikTok(link);
    if (!tiktok) {
      const fonte = fonteDoLink(link);
      const onde = { instagram: "do Instagram", youtube: "do YouTube" }[fonte] || "dessa página";
      return res.status(200).json({ erro: `Ainda não consigo abrir links ${onde}. Copia o texto da descrição da receita e cola-o aqui.`, pedirTexto: true });
    }
    const chave = `l:${tiktok}`;
    const guardado = cache.get(chave);
    if (guardado && guardado.ate > Date.now()) return res.status(200).json(guardado.corpo);
    const dados = await legendaTikTok(tiktok).catch(() => null);
    if (!dados) return res.status(200).json({ erro: "Não consegui ler esse vídeo. Se for público, tira uma captura de ecrã da descrição e usa o separador Fotografia, ou cola aqui o texto.", pedirTexto: true });
    textoReceita = dados.legenda;
    origem = { link: dados.link, autor: dados.autor, autorUrl: dados.autorUrl, fonte: "tiktok" };
  }

  return daLegenda(res, textoReceita, origem, origem ? `l:${linkTikTok(link)}` : `t:${textoReceita}`);
}

async function daLegenda(res, textoReceita, origem, chave) {
  const guardado = cache.get(chave);
  if (guardado && guardado.ate > Date.now()) return res.status(200).json(guardado.corpo);

  if (!(await orcamentoIADisponivel(ONDE))) {
    return res.status(429).json({ erro: "A importação de receitas está em pausa por hoje. Volta amanhã." });
  }

  try {
    let receita = await pedirReceita(promptReceita(textoReceita));
    // A legenda escrita não traz a receita: tenta o que é dito no vídeo.
    if (!receita && origem?.fonte === "tiktok" && origem.link) {
      const fala = await falaTikTok(origem.link).catch(() => "");
      if (fala) receita = await pedirReceita(promptReceita(textoComFala(textoReceita, fala)));
    }
    const corpo = receita
      ? { receita: await comPrecos(receita), origem }
      : { erro: origem ? "A descrição deste vídeo não traz a receita (às vezes só está dita no vídeo). Se a tiveres por escrito, cola-a aqui." : "Não encontrei uma receita neste texto.", pedirTexto: !!origem };
    // Só se guarda o que correu bem: uma leitura falhada não fica presa 12 h.
    if (receita) {
      if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
      cache.set(chave, { ate: Date.now() + CACHE_MS, corpo });
    } else {
      console.warn("receita-video: sem receita no texto", textoReceita.length, textoReceita.slice(0, 120));
    }
    return res.status(200).json(corpo);
  } catch (err) {
    console.error("receita-video:", err?.message);
    return res.status(500).json({ erro: "Não consegui ler a receita agora. Tenta de novo daqui a pouco." });
  }
}

async function pedirReceita(conteudo) {
  const msg = await client.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 2000,
    messages: [{ role: "user", content: conteudo }],
  });
  await registarCusto(ONDE, msg.model, msg.usage);
  somarGasto(ONDE, custoUsd(msg.model, msg.usage));
  return limparReceita(jsonDaResposta(msg.content[0]?.text));
}

/* Custo e trocas com os preços de hoje: uma linha pequena, horas em memória. */
async function comPrecos(receita) {
  const resumos = await lerPrecosIngredientes().catch(() => null);
  return comCustos(receita, resumos, custoReceita);
}

/* Fotografia de uma receita (livro, revista, ecrã): o mesmo modelo, com a imagem. */
async function daFotografia(req, res) {
  const m = req.body.imagem.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return res.status(400).json({ erro: "Formato de imagem inválido. Usa JPEG, PNG ou WebP." });
  if (m[2].length > MAX_BASE64) return res.status(413).json({ erro: "Imagem demasiado grande." });
  if (!(await orcamentoIADisponivel(ONDE))) {
    return res.status(429).json({ erro: "A importação de receitas está em pausa por hoje. Volta amanhã." });
  }
  try {
    const receita = await pedirReceita([
      { type: "image", source: { type: "base64", media_type: m[1] === "image/jpg" ? "image/jpeg" : m[1], data: m[2] } },
      { type: "text", text: promptReceita() },
    ]);
    if (!receita) return res.status(200).json({ erro: "Não encontrei uma receita nesta fotografia. Tenta com a página inteira e bem iluminada." });
    return res.status(200).json({ receita: await comPrecos(receita), origem: { fonte: "foto" } });
  } catch (err) {
    console.error("receita-video (foto):", err?.message);
    return res.status(500).json({ erro: "Não consegui ler a fotografia agora. Tenta de novo daqui a pouco." });
  }
}
