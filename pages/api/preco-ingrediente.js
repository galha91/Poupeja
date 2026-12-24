import { pesquisarTudo, LOJAS_HOJE } from "../../lib/supermercados";
import { pesquisaCanonica } from "../../lib/supermercados/relevancia";
import { excedeuLimite } from "../../lib/protecao-api";
import { getSupabaseAdmin } from "../../lib/supabaseAdmin";
import { compactarPesquisa } from "../../lib/receitaPrecosPesquisa";

/*
 * GET /api/preco-ingrediente?q=dióspiro
 *
 * O preço de um ingrediente de uma receita importada que não está no
 * dicionário. Ao contrário de /api/precos-supermercado (a pesquisa inteira,
 * para a lista de compras), devolve só o melhor produto de cada loja.
 *
 * Três camadas, para não voltar às lojas a cada importação (CLAUDE.md,
 * regras 1 e 4): a CDN (6 h), a memória da instância e a tabela
 * precos_ingrediente (24 h, ~1 KB por linha). Só quando nenhuma tem o
 * ingrediente se pesquisa nas lojas, e o resultado fica guardado.
 */

const DIA_MS = 24 * 60 * 60 * 1000;
const memoria = new Map();

const normalizar = (q) => String(q || "").toLowerCase().replace(/\s+/g, " ").trim().slice(0, 60);

async function lerGuardado(admin, termo) {
  if (!admin) return null;
  const { data } = await admin.from("precos_ingrediente").select("dados, em").eq("termo", termo).maybeSingle().then((r) => r, () => ({}));
  return data && Date.now() - new Date(data.em).getTime() < DIA_MS ? data.dados : null;
}

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ erro: "Método não permitido." });
  const termo = pesquisaCanonica(normalizar(req.query.q));
  if (termo.length < 2) return res.status(400).json({ erro: "Escreve pelo menos 2 letras." });

  const emMemoria = memoria.get(termo);
  if (emMemoria && Date.now() - emMemoria.em < DIA_MS) {
    res.setHeader("Cache-Control", "public, s-maxage=21600, stale-while-revalidate=3600");
    return res.status(200).json(emMemoria.dados);
  }

  const admin = getSupabaseAdmin();
  let dados = await lerGuardado(admin, termo);
  if (!dados) {
    if (excedeuLimite(req, "preco-ingrediente", 40)) return res.status(429).json({ erro: "Demasiadas pesquisas seguidas." });
    const r = await pesquisarTudo(termo, LOJAS_HOJE);
    const todasFalharam = r.lojas.every((l) => !l.ok);
    if (todasFalharam) {
      res.setHeader("Cache-Control", "no-store");
      return res.status(502).json({ erro: "Os supermercados não responderam." });
    }
    dados = compactarPesquisa(r);
    // Com alguma loja em baixo não se guarda 24 h: volta a tentar mais cedo.
    if (admin && r.lojas.every((l) => l.ok)) {
      await admin.from("precos_ingrediente").upsert({ termo, dados, em: new Date().toISOString() }).then(() => {}, () => {});
    }
  }
  memoria.set(termo, { em: Date.now(), dados });
  if (memoria.size > 500) memoria.delete(memoria.keys().next().value);
  res.setHeader("Cache-Control", "public, s-maxage=21600, stale-while-revalidate=3600");
  return res.status(200).json(dados);
}
