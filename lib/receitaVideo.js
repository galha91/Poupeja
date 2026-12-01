import { INGREDIENTES } from "./receitas/ingredientes.js";
import { formatarQtd } from "./receitas/motor.js";

/*
 * Receita a partir de um vídeo (TikTok) ou de um texto colado.
 *
 * A pessoa partilha o vídeo do TikTok para o PoupeJá (share_target do
 * manifest) ou cola o link; do Instagram, YouTube ou de um blog cola o
 * texto da descrição. O servidor lê a legenda do TikTok pelo oEmbed
 * público (um pedido pequeno, sem chave), o Haiku arruma-a numa receita
 * e os ingredientes ficam ligados ao dicionário das receitas
 * (lib/receitas/ingredientes.js): assim entram na lista de compras com o
 * nome do catálogo e a comparação de preços reconhece-os.
 *
 * Aqui só há funções puras (testadas em tests/receitaVideo.test.mjs); a
 * chamada ao modelo está em pages/api/receita-video.js.
 */

export const MAX_TEXTO = 5000;
const MAX_INGREDIENTES = 40;
const MAX_PASSOS = 15;
const UNIDADES = new Set(Object.values(INGREDIENTES).map((i) => i.u));

// Só estes anfitriões: o servidor nunca vai buscar um URL qualquer.
const HOSTS_TIKTOK = new Set(["tiktok.com", "www.tiktok.com", "m.tiktok.com", "vm.tiktok.com", "vt.tiktok.com"]);

/* O primeiro link de um texto partilhado ("Vê este vídeo… https://vm.tiktok.com/x/"). */
export function primeiroLink(texto) {
  const m = String(texto || "").match(/https?:\/\/[^\s<>"']+/i);
  return m ? m[0].replace(/[).,;!?]+$/, "") : null;
}

/* "tiktok" | "instagram" | "youtube" | "outro" | null (não é link). */
export function fonteDoLink(link) {
  let u;
  try { u = new URL(link); } catch { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const h = u.hostname.toLowerCase();
  if (HOSTS_TIKTOK.has(h)) return "tiktok";
  if (h === "instagram.com" || h.endsWith(".instagram.com")) return "instagram";
  if (h === "youtu.be" || h === "youtube.com" || h.endsWith(".youtube.com")) return "youtube";
  return "outro";
}

/* O link do TikTok normalizado (https, sem parâmetros de rastreio), ou null. */
export function linkTikTok(link) {
  if (fonteDoLink(link) !== "tiktok") return null;
  const u = new URL(link);
  return `https://${u.hostname.toLowerCase()}${u.pathname}`;
}

/* O id numérico de um vídeo do TikTok (/@x/video/123…, /@x/photo/123, /v/123.html, /embed/v2/123). */
export function idVideoTikTok(link) {
  const m = String(link || "").match(/\/(?:video|photo|v|embed(?:\/v2)?)\/(\d{8,25})/);
  return m ? m[1] : null;
}

/*
 * A legenda e o autor tirados do HTML da página do vídeo, quando o oEmbed
 * falha: o JSON de hidratação traz "desc" e "uniqueId"; senão, og:description.
 */
export function dadosPaginaTikTok(html, id = null) {
  let h = String(html || "");
  // A página traz várias "desc" (música, vídeos sugeridos): a certa vem a seguir ao id do vídeo.
  if (id) {
    const i = h.indexOf(`"id":"${id}"`);
    if (i >= 0) h = h.slice(i, i + 20000);
  }
  const desJson = (v) => { try { return JSON.parse(`"${v}"`); } catch { return v; } };
  const desc = h.match(/"desc":"((?:[^"\\]|\\.){10,5000})"/);
  const autor = h.match(/"uniqueId":"([A-Za-z0-9._]{2,40})"/);
  let legenda = desc ? desJson(desc[1]) : "";
  if (!legenda) {
    const og = h.match(/<meta[^>]+property="og:description"[^>]+content="([^"]{10,5000})"/i);
    legenda = og ? og[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&") : "";
  }
  if (!legenda) return null;
  const nome = autor ? autor[1] : "";
  return { legenda: legenda.slice(0, MAX_TEXTO), autor: nome, autorUrl: nome ? `https://www.tiktok.com/@${nome}` : null };
}

/* As linhas do dicionário que o modelo pode usar: "chave | Nome | unidade". */
export function dicionarioParaPrompt() {
  return Object.entries(INGREDIENTES).map(([k, i]) => `${k} | ${i.nome} | ${i.u}`).join("\n");
}

const ABERTURA = {
  texto: "Este texto é a descrição de um vídeo, de uma publicação ou de uma página com uma receita.",
  imagem: "Esta fotografia mostra uma receita (de um livro, de uma revista, de um caderno ou de um ecrã). Também pode ser uma captura de ecrã de um vídeo do TikTok, Reels ou YouTube que só mostra o prato e o título (ex.: «MASSA CREMOSA EM 20min»): aí reconhece o prato pelo que se vê (massa, frango, molho, queijo…) e pelo título, e escreve a receita habitual desse prato só com os ingredientes que se veem ou que o título diz, todos com \"est\":true. Só devolve {\"receita\":false} se a imagem não mostrar comida nem receita.",
  video: "Este vídeo (ou estas imagens de uma publicação) mostra uma receita. Usa TUDO: o texto que aparece no ecrã, o que é dito, o que se vê a ser feito e a descrição que vai abaixo.",
  capa: "Esta é a imagem de capa de um vídeo de receita (Reels ou TikTok) e a descrição da publicação vai abaixo; o vídeo em si não está disponível. Reconhece o prato pela imagem e pela descrição (ex.: «sobremesa com 2 ingredientes» e dióspiros na imagem) e escreve a receita habitual desse prato: os ingredientes que se veem, os que a descrição diz e os que esse prato leva normalmente, todos com \"est\":true. Só devolve {\"receita\":false} se não for comida.",
};

/*
 * O pedido ao modelo. modo "texto" (com o texto), "imagem" (fotografia
 * na mesma mensagem) ou "video" (vídeo ou imagens na mesma mensagem, com
 * a descrição da publicação em `texto`, se houver).
 */
export function promptReceita(texto = null, modo = texto == null ? "imagem" : "texto") {
  return `${ABERTURA[modo] || ABERTURA.texto} Transforma-a numa receita para uma app portuguesa de poupança.

Devolve APENAS JSON válido, sem markdown:
{"receita":true,"titulo":"Salmão no forno com batatas","porcoes":4,"tempoMin":45,"ingredientes":[{"key":"salmao","q":600},{"key":"batata","q":600,"est":true},{"key":null,"nome":"Molho de soja","q":2,"u":"c. sopa"}],"passos":["Pré-aquece o forno a 200 °C.","…"],"trocas":[{"de":"salmao","para":"pescada"}]}

Regras:
${modo === "capa"
  ? '- A imagem e a descrição são tudo o que há: NUNCA devolvas {"receita":false} se falam de um prato (ex.: «sobremesa com 2 ingredientes» e dióspiros). Reconstrói a versão mais comum desse prato. Esta regra vale mais do que todas as outras.'
  : '- Se o texto não tiver uma receita (só ingredientes soltos sem prato, publicidade, outro tema), devolve {"receita":false}.'}
- titulo: o nome do prato em português de Portugal, curto (até 60 caracteres), sem emojis nem hashtags.
- porcoes: as indicadas; se não houver, estima pelas quantidades e pelo prato (uma tarte, quiche ou bolo inteiro ≈ 6–8; um tabuleiro ≈ 6; uma panela de sopa ≈ 6), entre 1 e 12. Nunca 1 para um prato inteiro.
- tempoMin: o tempo total em minutos, se der para saber; senão null.
- "q" é sempre um número simples: 0.25 e não 1/4; para "3-4" usa 4; para "1 e 1/2" usa 1.5.
- Receitas noutras línguas: traduz tudo para português de Portugal; "cup" = chávena, "tablespoon" = colher de sopa, "teaspoon" = colher de chá, "can" = lata.
- ingredientes: para cada um, escolhe a chave do DICIONÁRIO abaixo que é o mesmo produto e dá "q" na unidade do dicionário (converte: 1 kg = 1000 g; uma lata, um dente, um molho = 1). Usa "q":0 para "q.b.".
- Se um ingrediente não estiver no dicionário, usa "key":null com "nome" (português de Portugal) e "u" numa destas unidades: ${[...UNIDADES].join(", ")}.
- Quantidades: procura-as com cuidado em todo o lado (texto no ecrã, legenda, fala, embalagens e medidas que se veem: "1 lata", "2 colheres", "um copo", "meio pacote"). Converte medidas caseiras: 1 chávena ≈ 240 ml; 1 copo ≈ 200 ml; 1 colher de sopa ≈ 15 ml ou 10 g de farinha/açúcar; 1 pacote de natas ≈ 200 ml; 1 lata de atum ≈ 1 lata.
- ${modo === "capa" ? "Usa os ingredientes habituais desse prato, sem extras." : "Não inventes ingredientes."} Se a quantidade não aparecer em lado nenhum, estima uma quantidade normal para as porções e põe "est":true nesse ingrediente. Nunca ponhas "est" numa quantidade que viste ou leste.
- passos: curtos, por palavras tuas (não copies o texto), no imperativo e tratando por "tu"; até ${MAX_PASSOS}. Se não houver passos, escreve os passos óbvios a partir dos ingredientes e do título, no máximo 6.
- trocas: até 3 trocas que tornam o prato mais barato sem o estragar, de um ingrediente da receita ("de") para outro do DICIONÁRIO ("para") que se usa na mesma quantidade e unidade (ex.: salmão → pescada, pinhões → nozes, natas → leite). Só chaves do dicionário. Se não houver trocas sensatas, [].

DICIONÁRIO (chave | nome | unidade):
${dicionarioParaPrompt()}
${!texto ? "" : `
${modo === "video" || modo === "capa" ? "DESCRIÇÃO DA PUBLICAÇÃO" : "TEXTO"}:
"""
${String(texto).slice(0, MAX_TEXTO)}
"""`}`;
}

const texto = (v, max) => (typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");
const numero = (v, min, max) => (Number.isFinite(Number(v)) && Number(v) >= min && Number(v) <= max ? Number(v) : null);

/*
 * A resposta do modelo, já verificada, no formato dos ingredientes do
 * motor das receitas (key, q, u, nome, compra, despensa, qtd): assim a
 * página usa os mesmos componentes e o mesmo caminho para a lista.
 * Devolve null se não houver receita aproveitável.
 */
export function limparReceita(dados) {
  if (!dados || typeof dados !== "object" || dados.receita === false) return null;
  const porcoes = Math.round(numero(dados.porcoes, 1, 20) || 4);
  const ingredientes = [];
  const vistos = new Set();
  for (const bruto of Array.isArray(dados.ingredientes) ? dados.ingredientes.slice(0, MAX_INGREDIENTES) : []) {
    if (!bruto || typeof bruto !== "object") continue;
    const ing = typeof bruto.key === "string" ? INGREDIENTES[bruto.key] : null;
    if (ing) {
      if (vistos.has(bruto.key)) continue;
      vistos.add(bruto.key);
      const q = ing.u === "q.b." ? 0 : numero(bruto.q, 0, 20000) ?? 0;
      const u = q > 0 ? ing.u : "q.b.";
      ingredientes.push({ key: bruto.key, q, u, nome: ing.nome, compra: ing.compra, despensa: !!ing.desp, rotulo: !!ing.rot, qtd: formatarQtd(q, u), ...(bruto.est === true && q > 0 ? { estimado: true } : {}) });
      continue;
    }
    const nome = texto(bruto.nome, 60);
    if (!nome) continue;
    const chave = `livre:${nome.toLowerCase()}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    const q = numero(bruto.q, 0, 20000) ?? 0;
    const u = q > 0 && UNIDADES.has(bruto.u) ? bruto.u : "q.b.";
    ingredientes.push({ key: chave, q: u === "q.b." ? 0 : q, u, nome, compra: null, despensa: false, rotulo: false, qtd: formatarQtd(q, u), ...(bruto.est === true && u !== "q.b." && q > 0 ? { estimado: true } : {}) });
  }
  if (!ingredientes.length) return null;
  const passos = (Array.isArray(dados.passos) ? dados.passos : []).map((p) => texto(p, 300)).filter(Boolean).slice(0, MAX_PASSOS);
  const naReceita = new Set(ingredientes.map((i) => i.key));
  const trocas = [];
  for (const t of Array.isArray(dados.trocas) ? dados.trocas.slice(0, 3) : []) {
    const de = INGREDIENTES[t?.de], para = INGREDIENTES[t?.para];
    if (!de || !para || t.de === t.para || !naReceita.has(t.de) || naReceita.has(t.para)) continue;
    if (de.u !== para.u || !para.compra) continue; // mesma quantidade, mesma unidade
    trocas.push({ de: t.de, para: t.para, nomeDe: de.nome, nomePara: para.nome, compraPara: para.compra });
  }
  return {
    titulo: texto(dados.titulo, 80) || "Receita importada",
    porcoes,
    un: "pessoas",
    tempoMin: numero(dados.tempoMin, 1, 600),
    ingredientes,
    passos,
    trocas,
  };
}

/*
 * Custo estimado com os preços de hoje (custoReceita de lib/seoPrecos) e a
 * poupança de cada troca. `custoReceita` vem por argumento para este
 * ficheiro não puxar o catálogo inteiro para o browser.
 * Uma troca só fica se houver preço dos dois lados e poupar 0,30 € ou mais.
 */
export function comCustos(receita, resumos, custoReceita) {
  if (!receita || !resumos) return { ...receita, custo: null, trocas: [] };
  const base = custoReceita(receita.ingredientes, resumos);
  const total = base.total;
  const trocas = [];
  for (const t of receita.trocas || []) {
    if (!(total > 0)) break;
    const novo = receita.ingredientes.map((i) => (i.key === t.de ? { ...i, key: t.para, nome: INGREDIENTES[t.para].nome, compra: INGREDIENTES[t.para].compra } : i));
    const c = custoReceita(novo, resumos);
    if (c.total > 0 && c.comPreco >= base.comPreco && total - c.total >= 0.3) trocas.push({ ...t, poupa: Math.round((total - c.total) * 100) / 100 });
  }
  const custo = total > 0 ? { total, comPreco: base.comPreco, contados: base.contados } : null;
  // O custo de cada ingrediente (só os que têm preço), para o browser completar os outros com a pesquisa.
  const ingredientes = receita.ingredientes.map((i) => {
    const c = custoReceita([i], resumos);
    return c.total > 0 ? { ...i, custo: c.total } : i;
  });
  return { ...receita, ingredientes, custo, trocas };
}

/*
 * O JSON da resposta do modelo, mesmo com texto à volta; null se não houver.
 * Os modelos às vezes escrevem frações e intervalos tal como vêm na receita
 * ("q": 1/4, "q": 3-4) ou deixam vírgulas a mais: corrige-se antes de desistir.
 */
export function jsonDaResposta(resposta) {
  const m = String(resposta || "").match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch {}
  const num = (v) => Number(String(v).replace(",", "."));
  const corrigido = m[0]
    .replace(/("q"\s*:\s*)(\d+(?:[.,]\d+)?)\s+(\d+)\s*\/\s*(\d+)/g, (_, k, a, b, c) => `${k}${num(a) + num(b) / num(c)}`)
    .replace(/("q"\s*:\s*)(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)/g, (_, k, a, b) => `${k}${Math.round((num(a) / num(b)) * 1000) / 1000}`)
    .replace(/("q"\s*:\s*)(\d+(?:[.,]\d+)?)\s*(?:-|–|a)\s*(\d+(?:[.,]\d+)?)/g, (_, k, a, b) => `${k}${Math.max(num(a), num(b))}`)
    .replace(/("q"\s*:\s*)(\d+),(\d+)/g, "$1$2.$3")
    .replace(/,\s*([}\]])/g, "$1");
  try { return JSON.parse(corrigido); } catch { return null; }
}

/* Do oEmbed do TikTok só se guarda o que se mostra: legenda, autor e link do autor. */
export function dadosOembed(json) {
  if (!json || typeof json !== "object") return null;
  const legenda = typeof json.title === "string" ? json.title.slice(0, MAX_TEXTO) : "";
  const autor = texto(json.author_name, 60);
  let autorUrl = null;
  try {
    const u = new URL(json.author_url);
    if (u.protocol === "https:" && HOSTS_TIKTOK.has(u.hostname)) autorUrl = u.href;
  } catch {}
  return legenda ? { legenda, autor, autorUrl } : null;
}

/*
 * A legenda do TikTok lida no browser de quem importa (oEmbed a partir do
 * telemóvel da pessoa, que o TikTok não bloqueia como bloqueia servidores).
 * Vem do cliente: só se aceita o que se mostra, verificado.
 */
export function tiktokDoCliente(d) {
  if (!d || typeof d !== "object") return null;
  const link = linkTikTok(String(d.link || ""));
  const legenda = typeof d.legenda === "string" ? d.legenda.trim().slice(0, MAX_TEXTO) : "";
  if (!link || legenda.length < 10) return null;
  const o = dadosOembed({ title: legenda, author_name: d.autor, author_url: d.autorUrl });
  return o ? { ...o, link } : null;
}

/*
 * Legendas automáticas do TikTok (o que é dito no vídeo, transcrito pelo
 * próprio TikTok). A página do vídeo traz os links em subtitleInfos (Url)
 * ou em claInfo.captionInfos (url): primeiro português, depois a língua
 * original (Source "ASR"), depois a primeira. Só links do TikTok.
 */
const HOST_LEGENDAS = /(^|\.)(tiktok\.com|tiktokcdn\.com|tiktokcdn-eu\.com|tiktokcdn-us\.com|tiktokv\.com|tiktokv\.eu|ibytedtos\.com|byteoversea\.com)$/i;

export function legendasDaPagina(html, id = null) {
  let h = String(html || "");
  if (id) {
    const i = h.indexOf(`"id":"${id}"`);
    if (i >= 0) h = h.slice(i, i + 60000);
  }
  const desc = (v) => { try { return JSON.parse(`"${v}"`); } catch { return v; } };
  const vistos = new Set();
  const lista = [];
  const re = /\{[^{}]*?"(?:Url|url)":"((?:[^"\\]|\\.)+?)"[^{}]*?\}/g;
  for (const m of h.matchAll(re)) {
    const bloco = m[0];
    if (!/LanguageCodeName|"language"|Format|"isAutoGen"|webvtt/i.test(bloco)) continue;
    const url = desc(m[1]);
    let u;
    try { u = new URL(url); } catch { continue; }
    if (u.protocol !== "https:" || !HOST_LEGENDAS.test(u.hostname) || vistos.has(u.href)) continue;
    vistos.add(u.href);
    const lingua = (bloco.match(/"(?:LanguageCodeName|language)":"([^"]+)"/) || [])[1] || "";
    lista.push({ url: u.href, lingua, asr: /"Source":"ASR"/.test(bloco) });
  }
  const peso = (l) => (/^por|^pt/i.test(l.lingua) ? 0 : l.asr ? 1 : 2);
  return lista.sort((a, b) => peso(a) - peso(b));
}

/* Texto corrido de um ficheiro WebVTT (sem cabeçalho, tempos nem repetições). */
export function textoDeVtt(vtt) {
  const linhas = [];
  for (const l of String(vtt || "").split(/\r?\n/)) {
    const t = l.trim();
    if (!t || t === "WEBVTT" || /^\d+$/.test(t) || t.includes("-->") || /^(NOTE|STYLE|Kind:|Language:)/.test(t)) continue;
    const limpo = t.replace(/<[^>]+>/g, "").trim();
    if (limpo && linhas[linhas.length - 1] !== limpo) linhas.push(limpo);
  }
  return linhas.join(" ").replace(/\s+/g, " ").trim().slice(0, 4000);
}

/* A legenda escrita e o que é dito no vídeo, num só texto para o modelo. */
export function textoComFala(legenda, fala) {
  return fala ? `${legenda || ""}\n\nO QUE É DITO NO VÍDEO (transcrição automática, pode ter erros):\n${fala}` : legenda;
}

/*
 * O link do vídeo (mp4) na página do TikTok, para tirar o áudio quando não
 * há legenda nenhuma: playAddr / downloadAddr do item certo (a seguir ao id).
 * Só links do TikTok.
 */
export function videoDaPagina(html, id = null) {
  let h = String(html || "");
  if (id) {
    const i = h.indexOf(`"id":"${id}"`);
    if (i >= 0) h = h.slice(i, i + 60000);
  }
  const desc = (v) => { try { return JSON.parse(`"${v}"`); } catch { return v; } };
  for (const campo of ["downloadAddr", "playAddr"]) {
    const m = h.match(new RegExp(`"${campo}":"((?:[^"\\\\]|\\\\.){20,3000})"`));
    if (!m) continue;
    try {
      const u = new URL(desc(m[1]));
      if (u.protocol === "https:" && HOST_LEGENDAS.test(u.hostname)) return u.href;
    } catch {}
  }
  return null;
}

/* As imagens de uma publicação de fotografias do TikTok (imagePost), só do TikTok. */
export function imagensDaPagina(html, id = null, max = 8) {
  let h = String(html || "");
  if (id) {
    const i = h.indexOf(`"id":"${id}"`);
    if (i >= 0) h = h.slice(i, i + 120000);
  }
  const bloco = h.match(/"imagePost":\{[\s\S]*?"images":\[([\s\S]*?)\]\s*,\s*"(?:cover|shareCover|title)"/);
  if (!bloco) return [];
  const desc = (v) => { try { return JSON.parse(`"${v}"`); } catch { return v; } };
  const urls = [];
  for (const m of bloco[1].matchAll(/"urlList":\["((?:[^"\\]|\\.)+?)"/g)) {
    try {
      const u = new URL(desc(m[1]));
      if (u.protocol === "https:" && HOST_LEGENDAS.test(u.hostname) && !urls.includes(u.href)) urls.push(u.href);
    } catch {}
    if (urls.length >= max) break;
  }
  return urls;
}

/* O id de um vídeo do YouTube (watch, youtu.be, shorts, embed, live), ou null. */
export function idYouTube(link) {
  let u;
  try { u = new URL(link); } catch { return null; }
  const h = u.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  let id = null;
  if (h === "youtu.be") id = u.pathname.slice(1).split("/")[0];
  else if (h === "youtube.com" || h === "youtube-nocookie.com") {
    id = u.searchParams.get("v") || (u.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/?#]+)/) || [])[1] || null;
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

/* O código de uma publicação do Instagram (/p/, /reel/, /reels/, /tv/), ou null. */
export function codigoInstagram(link) {
  let u;
  try { u = new URL(link); } catch { return null; }
  if (!/(^|\.)instagram\.com$/i.test(u.hostname)) return null;
  const m = u.pathname.match(/\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]{5,40})/);
  return m ? m[1] : null;
}

const HOST_INSTAGRAM_MEDIA = /(^|\.)(cdninstagram\.com|fbcdn\.net)$/i;
/* Só https dos servidores de media do Instagram (nada de abrir outros endereços). */
function mediaInstagram(v) {
  if (!v) return null;
  try { const u = new URL(v); return u.protocol === "https:" && HOST_INSTAGRAM_MEDIA.test(u.hostname) ? u.href : null; } catch { return null; }
}
const semHtml = (v) => String(v || "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/[ \t]+/g, " ").replace(/\n\s*/g, "\n").trim();

/*
 * A página "embed/captioned" de uma publicação pública do Instagram: a
 * legenda (div "Caption"), o autor e, nos Reels, o link do vídeo.
 */
export function dadosEmbedInstagram(html) {
  const h = String(html || "");
  // O JSON pode vir uma ou duas vezes escapado (contextJSON dentro de uma string): desfaz até 2 níveis.
  const desc = (v) => { let x = v; for (let i = 0; i < 2 && /\\/.test(x); i++) { try { x = JSON.parse(`"${x}"`); } catch { break; } } return x; };
  const q = '\\\\*"'; // aspas com 0 ou mais barras antes
  const achar = (chave, valor = '((?:[^"\\\\]|\\\\.){1,8000}?)') => {
    const m = h.match(new RegExp(`${q}${chave}${q}\\s*:\\s*${q}${valor}${q}`));
    return m ? desc(m[1]) : "";
  };
  // 1) O JSON da publicação (edge_media_to_caption → text, owner.username, video_url).
  let legenda = "";
  const cap = h.match(new RegExp(`edge_media_to_caption${q}\\s*:\\s*\\{${q}edges${q}\\s*:\\s*\\[\\s*\\{${q}node${q}\\s*:\\s*\\{${q}text${q}\\s*:\\s*${q}((?:[^"\\\\]|\\\\.){1,8000}?)${q}`));
  if (cap) legenda = desc(cap[1]);
  let autor = "";
  const dono = h.match(new RegExp(`${q}owner${q}\\s*:\\s*\\{[^}]{0,400}?${q}username${q}\\s*:\\s*${q}([A-Za-z0-9._]{1,40})${q}`));
  if (dono) autor = dono[1];
  // 2) O HTML do embed (div "Caption").
  if (!legenda) {
    const div = h.match(/<div class="Caption"[^>]*>([\s\S]*?)<div class="CaptionComments"/) || h.match(/<div class="Caption"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/);
    if (div) legenda = semHtml(div[1]);
  }
  if (!autor) autor = (h.match(/class="CaptionUsername"[^>]*>([A-Za-z0-9._]{1,40})</) || h.match(/class="UsernameText"[^>]*>([A-Za-z0-9._]{1,40})</) || [])[1] || achar("username", "([A-Za-z0-9._]{1,40})");
  if (autor && legenda.startsWith(autor)) legenda = legenda.slice(autor.length).trim();
  let video = null;
  const v = achar("video_url");
  if (v) { try { const u = new URL(v); if (u.protocol === "https:" && HOST_INSTAGRAM_MEDIA.test(u.hostname)) video = u.href; } catch {} }
  // A capa do vídeo: quando o vídeo não vem no embed, é o que resta para ver o prato.
  const img = (h.match(/class="EmbeddedMediaImage"[^>]*src="([^"]+)"/) || h.match(/<img[^>]+src="([^"]+)"[^>]*class="EmbeddedMediaImage"/) || [])[1];
  const capa = mediaInstagram(achar("display_url") || (img ? img.replace(/&amp;/g, "&") : ""));
  if (!legenda && !video && !capa) return null;
  return { legenda: legenda.slice(0, MAX_TEXTO), autor, autorUrl: autor ? `https://www.instagram.com/${autor}/` : null, video, capa };
}

/* O que a página do embed do Instagram trouxe, para os logs (sem conteúdo). */
export function marcasEmbedInstagram(html) {
  const h = String(html || "");
  return ["Caption", "edge_media_to_caption", "video_url", "contextJSON", "EmbeddedMediaImage", "shortcode_media", "xdt_shortcode_media", "loginForm", "LoginAndSignupPage"].filter((m) => h.includes(m)).join(",") || "nenhuma";
}

/*
 * Uma receita escrita com schema.org (JSON-LD "Recipe"), como a maior parte
 * dos sites de receitas: devolve o texto para o modelo arrumar, ou null.
 */
export function receitaJsonLd(html) {
  const blocos = [...String(html || "").matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  const achar = (o) => {
    if (!o || typeof o !== "object") return null;
    if (Array.isArray(o)) { for (const x of o) { const r = achar(x); if (r) return r; } return null; }
    const tipo = [].concat(o["@type"] || []);
    if (tipo.includes("Recipe")) return o;
    return achar(o["@graph"]) || null;
  };
  for (const b of blocos) {
    let o;
    try { o = JSON.parse(b.trim()); } catch { continue; }
    const r = achar(o);
    if (!r) continue;
    const passos = [];
    const juntar = (x) => {
      if (!x) return;
      if (typeof x === "string") passos.push(semHtml(x));
      else if (Array.isArray(x)) x.forEach(juntar);
      else if (x.itemListElement) juntar(x.itemListElement);
      else if (x.text) passos.push(semHtml(x.text));
    };
    juntar(r.recipeInstructions);
    const autor = [].concat(r.author || [])[0];
    const texto = [
      `Receita: ${semHtml(r.name || "")}`,
      r.recipeYield ? `Rende: ${[].concat(r.recipeYield).join(", ")}` : "",
      r.totalTime ? `Tempo: ${r.totalTime}` : "",
      "Ingredientes:", ...[].concat(r.recipeIngredient || r.ingredients || []).map((i) => `- ${semHtml(i)}`),
      "Preparação:", ...passos.map((p, i) => `${i + 1}. ${p}`),
    ].filter(Boolean).join("\n");
    if ([].concat(r.recipeIngredient || r.ingredients || []).length) return { texto: texto.slice(0, MAX_TEXTO), autor: semHtml(typeof autor === "string" ? autor : autor?.name || "").slice(0, 60) };
  }
  return null;
}

/* O texto legível de uma página (sem scripts, menus nem rodapé), para quando não há JSON-LD. */
export function textoDaPagina(html) {
  let h = String(html || "").replace(/<(script|style|noscript|svg|nav|footer|header|form|aside)[\s\S]*?<\/\1>/gi, " ");
  const main = h.match(/<(article|main)[\s\S]*?<\/\1>/i);
  if (main) h = main[0];
  return semHtml(h.replace(/<\/(p|li|h[1-6]|div|tr)>/gi, "\n")).replace(/\n{2,}/g, "\n").slice(0, MAX_TEXTO);
}

/* IP privado, de loopback, link-local ou reservado (proteção SSRF ao ir buscar páginas de fora). */
export function ipPrivado(ip) {
  const s = String(ip || "").toLowerCase();
  if (s.includes(":")) {
    if (s === "::1" || s === "::" || s.startsWith("fe80") || s.startsWith("fc") || s.startsWith("fd")) return true;
    const v4 = s.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    return v4 ? ipPrivado(v4[1]) : false;
  }
  const p = s.split(".").map(Number);
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = p;
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}

/*
 * As meta tags da página de uma publicação do Instagram (o que aparece ao
 * partilhar um link): og:description traz "… likes, … comments - autor on
 * data: "legenda"", e nos Reels às vezes og:video.
 */
export function dadosMetaInstagram(html) {
  const h = String(html || "");
  const meta = (p) => { const m = h.match(new RegExp(`<meta[^>]+(?:property|name)="${p}"[^>]+content="([^"]*)"`, "i")) || h.match(new RegExp(`<meta[^>]+content="([^"]*)"[^>]+(?:property|name)="${p}"`, "i")); return m ? semHtml(m[1]) : ""; };
  const d = meta("og:description") || meta("description");
  const m = d.match(/^[\s\S]*?\s-\s([A-Za-z0-9._]{1,40})\s(?:on|em|a)\s[^:]{3,40}:\s*["“]?([\s\S]+?)["”]?\.?$/);
  const legenda = m ? m[2] : (meta("og:title").match(/:\s*["“]([\s\S]+)["”]/) || [])[1] || "";
  const autor = m ? m[1] : "";
  let video = null;
  const v = meta("og:video") || meta("og:video:secure_url");
  if (v) { try { const u = new URL(v); if (u.protocol === "https:" && HOST_INSTAGRAM_MEDIA.test(u.hostname)) video = u.href; } catch {} }
  const capa = mediaInstagram(meta("og:image"));
  if (!legenda && !video && !capa) return null;
  return { legenda: legenda.trim().slice(0, MAX_TEXTO), autor, autorUrl: autor ? `https://www.instagram.com/${autor}/` : null, video, capa };
}
