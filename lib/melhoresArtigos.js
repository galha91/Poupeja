import { hojeLisboa, diasAntes } from "./seoFormato.js";
import { nomeCadeia } from "./cobertura.js";
import { SO_REGIONAIS } from "./cabazInicio.js";

/*
 * A comparação animada do Início: o preço do mesmo artigo em cada cadeia,
 * ao quilo, ao litro ou à unidade. Cada artigo compara-se sozinho, por isso
 * entram todas as cadeias com preço, mesmo quando nenhuma tem o cabaz todo.
 *
 * Uma leitura pequena do histórico (9 pesquisas × 2 dias), no
 * getStaticProps do Início, 4 vezes por dia no máximo.
 */
/* [pesquisa, nome no ecrã, nome na lista de compras] */
export const BASICOS = [
  ["leite meio gordo", "Leite", "Leite meio-gordo"], ["ovos", "Ovos", "Ovos"], ["arroz agulha", "Arroz agulha", "Arroz agulha"],
  ["laranjas", "Laranjas", "Laranjas"], ["azeite", "Azeite", "Azeite"], ["cebolas", "Cebolas", "Cebolas"],
  ["café moído", "Café moído", "Café moído"], ["pão de forma", "Pão de forma", "Pão de forma"], ["maçãs", "Maçãs", "Maçãs"],
];
const MAX_ARTIGOS = 6;
/* Acima disto já não é o mesmo produto (ovos "a 3,59 €" cada, azeite extra). */
const MAX_VEZES = 1.6;
export const MIN_CADEIAS = 3;

/* Há cadeias suficientes para o cabaz valer como "a mesma lista"? */
export const cabazCompleto = (cabaz) => (cabaz?.porLoja?.length || 0) >= MIN_CADEIAS;

export function melhoresDe(linhas) {
  const artigos = [];
  const cadeias = new Set();
  for (const [q, nome, lista] of BASICOS) {
    // De cada cadeia só o preço mais recente.
    const porLoja = new Map();
    for (const l of linhas) {
      if (l.q !== q || SO_REGIONAIS.includes(l.loja) || !(Number(l.valor) > 0)) continue;
      const a = porLoja.get(l.loja);
      if (!a || l.dia > a.dia) porLoja.set(l.loja, l);
    }
    const todas = [...porLoja.values()].map((l) => ({ loja: nomeCadeia(l.loja), valor: Number(l.valor), un: l.unidade || "" }))
      .sort((a, b) => a.valor - b.valor);
    const ofertas = todas.filter((o) => o.un === todas[0].un && o.valor <= todas[0].valor * MAX_VEZES).slice(0, 4);
    const menos = ofertas.length ? Math.round((1 - ofertas[0].valor / ofertas[ofertas.length - 1].valor) * 100) : 0;
    if (ofertas.length < MIN_CADEIAS || menos < 3) continue;
    for (const o of ofertas) cadeias.add(o.loja);
    artigos.push({ q, nome, lista, unidade: todas[0].un, menos, ofertas: ofertas.map(({ loja, valor }) => ({ loja, valor })) });
    if (artigos.length === MAX_ARTIGOS) break;
  }
  return artigos.length >= 3 ? { artigos, cadeias: [...cadeias] } : null;
}

export async function lerMelhoresArtigos(hoje = hojeLisboa()) {
  try {
    const { getSupabaseAdmin } = await import("./supabaseAdmin.js");
    const admin = getSupabaseAdmin();
    if (!admin) return null;
    const { data, error } = await admin.from("precos_supermercado_historico").select("q, dia, loja, unidade, valor")
      .in("q", BASICOS.map(([q]) => q)).gte("dia", diasAntes(hoje, 1)).limit(200);
    return error ? null : melhoresDe(data || []);
  } catch { return null; }
}
