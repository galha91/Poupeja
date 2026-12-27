import { getSupabaseAdmin } from "../supabaseAdmin";
import { termosBusca } from "../precosTalao";

/*
 * Intermarché: só as promoções do folheto semanal, lidas uma vez por dia
 * para a tabela promos_folheto (lib/promosFolhetoGerar). A loja online não
 * aceita leitores automáticos, por isso aqui não se vai lá: lê-se a tabela.
 * São preços de LOJA com datas, como os do Lidl ("onde: loja" e período).
 */
const ddmm = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const hoje = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Lisbon" });

export const intermarche = {
  id: "intermarche",
  nome: "Intermarché",
  semVerificacao: true, // lê a nossa tabela, não um site: "sem leite no folheto" não é avaria
  async pesquisar(q) {
    const admin = getSupabaseAdmin();
    const termos = termosBusca(q);
    if (!admin || !termos.length) return [];
    let pedido = admin.from("promos_folheto")
      .select("id, nome, preco, preco_unidade, unidade, quantidade, valido_de, valido_ate, fonte")
      .eq("loja", "intermarche").gte("valido_ate", hoje());
    for (const t of termos) pedido = pedido.ilike("nome_busca", `%${t}%`);
    const { data, error } = await pedido.limit(60);
    if (error) throw new Error(`folheto Intermarché: ${error.message}`);
    return (data || []).map((l) => ({
      id: `folheto:${l.id}`,
      nome: l.nome,
      marca: null,
      quantidade: l.quantidade || null,
      aoPeso: false,
      preco: Number(l.preco),
      precoAntigo: null,
      precoUnidade: l.preco_unidade != null ? Number(l.preco_unidade) : null,
      unidade: l.unidade || null,
      promo: "Folheto",
      onde: "loja",
      periodo: `${ddmm(String(l.valido_de))} a ${ddmm(String(l.valido_ate))}`,
      validoDe: String(l.valido_de),
      validoAte: String(l.valido_ate),
      url: l.fonte || null,
      imagem: null,
    }));
  },
};
