import Anthropic from "@anthropic-ai/sdk";
import { registarCusto, custoUsd } from "../../lib/custos";
import { orcamentoIADisponivel, somarGasto } from "../../lib/limiteIA";
import { origemValida, excedeuLimite, ipDoPedido } from "../../lib/protecao-api";
import { getSupabaseAdmin } from "../../lib/supabaseAdmin";
import { createHmac } from "node:crypto";
import { linhasTalao } from "../../lib/precosTalao";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// O browser comprime a foto antes de enviar (lib/imagem.js): bem abaixo disto.
export const config = { api: { bodyParser: { sizeLimit: "6mb" } } };

// Base64 de uma imagem com mais do que isto já não é uma foto de talão comprimida.
const MAX_BASE64 = 6 * 1024 * 1024;

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();

  if (!origemValida(req)) {
    return res.status(403).json({ erro: "Origem não autorizada." });
  }
  // Por IP: rajadas (por minuto) e uso continuado (por hora).
  if (excedeuLimite(req, "ler-talao", 5) || excedeuLimite(req, "ler-talao-hora", 30, 60 * 60_000)) {
    return res.status(429).json({ erro: "Demasiados pedidos. Aguarda um minuto e tenta de novo." });
  }

  const { imagem } = req.body;
  if (!imagem) return res.status(400).json({ erro: "Imagem em falta" });
  if (typeof imagem !== "string") return res.status(400).json({ erro: "Formato de imagem inválido" });

  /*
   * O regex era /^data:(.+);base64,(.+)$/ — o `.+` aceita QUALQUER coisa
   * como tipo, e esse valor seguia em cru para a API da Anthropic, que é
   * paga. Lista fechada: só os formatos que ela aceita e que uma câmara
   * produz. Nada mais entra.
   */
  const match = imagem.match(/^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return res.status(400).json({ erro: "Formato de imagem inválido. Usa JPEG, PNG, WebP ou GIF." });
  }

  const [, tipoBruto, base64] = match;
  if (base64.length > MAX_BASE64) return res.status(413).json({ erro: "Imagem demasiado grande." });

  // Teto global de gastos por dia (lib/limiteIA.js): ninguém esgota os créditos.
  if (!(await orcamentoIADisponivel("ler-talao"))) {
    return res.status(429).json({ erro: "A leitura automática de talões está em pausa por hoje. Podes escrever o valor à mão." });
  }
  // A Anthropic espera image/jpeg — "image/jpg" é comum mas não é válido.
  const mediaType = tipoBruto === "image/jpg" ? "image/jpeg" : tipoBruto;

  try {
    const msg = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 4096, // talões longos: cada artigo vem com o nome impresso e por extenso
      messages: [{
        role: "user",
        content: [
          {
            type: "image",
            source: { type: "base64", media_type: mediaType, data: base64 },
          },
          {
            type: "text",
            text: `Lê este talão de supermercado português. Devolve APENAS o seguinte JSON (sem texto antes nem depois, sem markdown):
{"loja":"Continente","data":"2026-06-06","total":23.17,"poupanca":7.51,"produtos":[{"nome":"SPAG PICANTE MILANEZA 500G","nomeLegivel":"Spaghetti Picante Milaneza 500 g","qtd":1,"preco":2.63,"total":2.63},{"nome":"BANANA","nomeLegivel":"Banana","kg":0.835,"precoKg":1.29,"qtd":1,"preco":1.08,"total":1.08}]}

Regras:
- loja: nome do supermercado
- data: formato YYYY-MM-DD
- total: valor "TOTAL A PAGAR" ou "TOTAL"
- poupanca: valor de "Total de descontos e poupanças", "POUPOU", "TOTAL POUPADO", "TOTAL DESCONTO" ou similar (null se não existir)
- produtos: lista de artigos comprados (ignora linhas de IVA, tabelas de descontos, totais)
- nome: tal como está impresso; nomeLegivel: o mesmo artigo por extenso, sem abreviaturas (ex.: "LEITE M/G 1L" → "Leite meio-gordo 1 L"), mantendo marca e embalagem; não inventes o que não está lá
- preco: preço de UMA unidade; total: valor da linha
- artigos vendidos ao peso (ex.: "0,835 kg x 1,29 €/kg"): kg = peso e precoKg = preço por kg; nos outros não incluas kg nem precoKg
- se qtd não constar usa 1; se um valor for ilegível usa null
Responde APENAS com JSON válido.`,
          },
        ],
      }],
    });
    await registarCusto("ler-talao", msg.model, msg.usage);
    somarGasto("ler-talao", custoUsd(msg.model, msg.usage));

    const texto = msg.content[0]?.text?.trim() ?? "";

    // Extrai o bloco JSON mesmo que o modelo adicione texto à volta
    const jsonMatch = texto.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error("ler-talao: sem JSON na resposta:", texto.slice(0, 300));
      return res.status(200).json({ erro: "Não foi possível ler o talão. Tenta com uma foto mais nítida e bem iluminada." });
    }

    let dados;
    try { dados = JSON.parse(jsonMatch[0]); } catch (e) {
      console.error("ler-talao: JSON inválido:", jsonMatch[0].slice(0, 300));
      return res.status(200).json({ erro: "Não foi possível ler o talão. Tenta com uma foto mais nítida e bem iluminada." });
    }

    if (!Array.isArray(dados.produtos) || dados.produtos.length === 0) {
      return res.status(200).json({ erro: "Não detetei produtos no talão. Certifica-te que a foto mostra a lista de artigos." });
    }

    await guardarPrecos(dados, fonteDoPedido(req));
    return res.status(200).json(dados);
  } catch (err) {
    console.error("ler-talao:", err);
    return res.status(500).json({ erro: "Erro ao processar imagem. Tenta de novo." });
  }
}

/*
 * Guarda as linhas de artigos (loja, artigo, preço, data) para a pesquisa
 * de preços — é assim que se conhecem os preços do sortido fixo do Lidl e
 * do Mercadona, que não estão online. Sem a foto, sem quem a tirou e sem o
 * cabeçalho do talão. Nunca atrasa nem estraga a leitura: falhas ficam no log.
 */
// Quem enviou, sem guardar o IP: HMAC com segredo do servidor (não reversível).
function fonteDoPedido(req) {
  const sal = process.env.TALAO_SAL || process.env.CRON_SECRET || "";
  return createHmac("sha256", sal).update(ipDoPedido(req)).digest("hex").slice(0, 24);
}

// Tetos contra quem tente encher a tabela com talões falsos. Ficam na base
// de dados (não em memória), por isso valem entre instâncias da Vercel.
const MAX_LINHAS_TALAO = 80;
const MAX_LINHAS_DIA_FONTE = 120;

async function guardarPrecos(dados, fonte) {
  try {
    const linhas = linhasTalao(dados).slice(0, MAX_LINHAS_TALAO);
    const admin = linhas.length ? getSupabaseAdmin() : null;
    if (!admin) return;
    const { count } = await admin.from("precos_talao")
      .select("id", { count: "exact", head: true })
      .eq("fonte", fonte)
      .gte("criado_em", new Date(Date.now() - 86400000).toISOString());
    if ((count || 0) + linhas.length > MAX_LINHAS_DIA_FONTE) {
      console.warn("ler-talao: teto diário da fonte atingido; preços não guardados");
      return;
    }
    const { error } = await admin.from("precos_talao")
      .upsert(linhas.map((l) => ({ ...l, fonte })), { onConflict: "loja,nome_busca,data,preco", ignoreDuplicates: true });
    if (error) console.error("ler-talao: erro a guardar preços:", error.message);
  } catch (e) {
    console.error("ler-talao: erro a guardar preços:", e?.message);
  }
}
