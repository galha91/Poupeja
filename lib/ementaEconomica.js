/*
 * "Ementa semanal económica": sete refeições para 4 pessoas, com o custo
 * por dose de cada prato e os preços de hoje (o mapa de lib/receitasCusto,
 * calculado uma vez por dia no GitHub). Sem React nem rede.
 *
 * A semana: o jantar mais barato faz-se a dobrar à segunda e repete-se na
 * terça (sobras), e os outros cinco dias vão para os pratos mais baratos
 * que não repetem a proteína do dia anterior nem o prato. Uma regra simples
 * e explicada na página: nada escolhido à mão.
 */

export const PESSOAS = 4;
export const DIAS_SEMANA = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];

const cent = (v) => Math.round(v * 100);

/**
 * @param candidatos [{ id, nome, proteina, porPessoa }] — jantares com custo
 * @returns null com menos de 6 candidatos, ou {
 *   dias: [{ dia, id, nome, proteina, porPessoa, sobras }],
 *   porPessoa (a semana de uma pessoa), total (4 pessoas), mediaDose,
 *   maisCara: { dia, id, nome, porPessoa }, semMaisCara: total trocando-a pela mais barata
 * }
 */
export function semanaEconomica(candidatos, { pessoas = PESSOAS } = {}) {
  const lista = (Array.isArray(candidatos) ? candidatos : [])
    .filter((c) => c && c.id && Number.isFinite(c.porPessoa) && c.porPessoa > 0)
    .sort((a, b) => a.porPessoa - b.porPessoa || a.nome.localeCompare(b.nome, "pt"));
  if (lista.length < 6) return null;

  const primeiro = lista[0];
  const escolhidos = [primeiro];
  let anterior = primeiro.proteina;
  for (let n = 0; n < 5; n++) {
    const usados = new Set(escolhidos.map((c) => c.id));
    const proximo = lista.find((c) => !usados.has(c.id) && c.proteina !== anterior)
      || lista.find((c) => !usados.has(c.id));
    if (!proximo) return null;
    escolhidos.push(proximo);
    anterior = proximo.proteina;
  }
  const linha = (c, i, sobras = false) => ({ dia: DIAS_SEMANA[i], id: c.id, nome: c.nome, proteina: c.proteina, porPessoa: c.porPessoa, sobras });
  const dias = [linha(primeiro, 0), linha(primeiro, 1, true), ...escolhidos.slice(1).map((c, k) => linha(c, k + 2))];

  const somaCent = dias.reduce((t, d) => t + cent(d.porPessoa), 0);
  const maisCara = dias.reduce((m, d) => (d.porPessoa > m.porPessoa ? d : m), dias[0]);
  const semMaisCaraCent = somaCent - cent(maisCara.porPessoa) + cent(primeiro.porPessoa);
  return {
    dias,
    pessoas,
    porPessoa: somaCent / 100,
    total: (somaCent * pessoas) / 100,
    mediaDose: Math.round(somaCent / dias.length) / 100,
    maisCara: { dia: maisCara.dia, id: maisCara.id, nome: maisCara.nome, porPessoa: maisCara.porPessoa },
    semMaisCara: (semMaisCaraCent * pessoas) / 100,
  };
}
