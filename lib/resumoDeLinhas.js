import { otimizarCabaz, custoForaDaComparacao } from "./cabaz.js";
import { COMPARADAS, nomeCadeia } from "./cobertura.js";

/*
 * O resumo da lista comparada (a loja única mais barata e quanto se
 * poupa), sem abrir o resultado. É a mesma conta que o ResultadoLista
 * entrega em onResumo: a lista compara-se sozinha e o botão de baixo
 * mostra já "Mais barata no X".
 */
export function resumoDeLinhas(linhas) {
  const r = otimizarCabaz(
    (linhas || []).map((l) => ({
      id: String(l.item.id),
      nome: l.item.nome,
      custos: Object.fromEntries(Object.entries(l.custos || {}).map(([loja, v]) => [loja, v.custo])),
    })),
    COMPARADAS.map((c) => c.id),
  );
  if (!r.unica) return null;
  return {
    loja: r.unica.loja, nome: nomeCadeia(r.unica.loja), 
    total: Math.round((r.unica.total + custoForaDaComparacao(linhas, r.comparaveis, r.unica.loja)) * 100) / 100,
    poupanca: r.poupancaSegunda, artigos: r.comparaveis.length,
    com: linhas.filter((l) => l.custos?.[r.unica.loja]).length, de: linhas.length,
  };
}
