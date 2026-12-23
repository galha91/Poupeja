import { hojeLisboa, diasAntes } from "./seoFormato.js";
import { nomeCadeia } from "./cobertura.js";
import { SO_REGIONAIS } from "./cabazInicio.js";

/*
 * Os 6 básicos do Início, um a um: em que cadeia cada um está mais barato
 * hoje. É o que o topo mostra quando não há pelo menos 3 cadeias com o cabaz
 * completo (a 23/12/2026 o Continente deixou de responder e o Início ficou
 * com duas lojas, o que parecia uma comparação a meio). Aqui entram todas as
 * cadeias, porque cada artigo compara-se sozinho, ao quilo ou ao litro.
 *
 * Uma leitura pequena do histórico (6 pesquisas × 2 dias), no
 * getStaticProps do Início, 4 vezes por dia no máximo.
 */
export const BASICOS = [
  ["leite meio gordo", "Leite"], ["ovos", "Ovos"], ["pão de forma", "Pão de forma"],
  ["arroz carolino", "Arroz"], ["massa esparguete", "Esparguete"], ["café moído", "Café"],
];
export const MIN_CADEIAS = 3;

/* Há cadeias suficientes para o cabaz valer como "a mesma lista"? */
export const cabazCompleto = (cabaz) => (cabaz?.porLoja?.length || 0) >= MIN_CADEIAS;

export function melhoresDe(linhas) {
  const artigos = [];
  const cadeias = new Set();
  for (const [q, nome] of BASICOS) {
    // De cada cadeia só o preço mais recente.
    const porLoja = new Map();
    for (const l of linhas) {
      if (l.q !== q || SO_REGIONAIS.includes(l.loja) || !(Number(l.valor) > 0)) continue;
      const a = porLoja.get(l.loja);
      if (!a || l.dia > a.dia) porLoja.set(l.loja, l);
    }
    if (porLoja.size < 2) continue;
    const [m] = [...porLoja.values()].sort((a, b) => Number(a.valor) - Number(b.valor));
    for (const loja of porLoja.keys()) cadeias.add(loja);
    artigos.push({ nome, loja: nomeCadeia(m.loja), valor: Number(m.valor), unidade: m.unidade === "un" ? "" : m.unidade || "" });
  }
  return artigos.length >= 4 && cadeias.size >= MIN_CADEIAS ? { artigos, cadeias: cadeias.size } : null;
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
