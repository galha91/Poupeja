import { melhoresPorLoja, valorComparacao } from "./comparacao.js";
import { seloPreco } from "./historicoPrecos.js";

/*
 * O selo de preço de uma linha da lista comparada, numa loja: { tipo: "bom" | "alto",
 * min, max, unidade } ou null. Fica de fora o que não se pode julgar: preços
 * guardados (sem rede), preços com data e o produto escolhido à mão (o
 * histórico é do mais barato, não daquela marca).
 */
export function seloDaLinha(l, loja) {
  const c = l?.custos?.[loja];
  const h = l?.dados?.historico;
  if (!c?.produto || !h || l.guardado || c.escolhido || c.produto.vistoEm) return null;
  const { modo, unidade, ranking } = melhoresPorLoja(l.dados, undefined, { estrito: true });
  if (!ranking[0]) return null;
  const tipo = seloPreco(valorComparacao(c.produto, modo), valorComparacao(ranking[0], modo), h);
  if (!tipo) return null;
  return { tipo, min: h.minimo.valor, max: h.maximo.valor, unidade: modo === "embalagem" ? "" : ranking[0].nomeUnidade || unidade || "" };
}

export const TEXTO_SELO = { bom: "bom preço", alto: "acima do habitual" };
