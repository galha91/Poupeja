/*
 * Que supermercados comparamos — fonte única.
 *
 * Tudo o que a app diz sobre cobertura sai daqui: a linha "Comparamos 5
 * supermercados", o painel "Que supermercados comparamos?", a soma da
 * lista de compras e a nota do cartão de poupança. Quando entrar uma
 * cadeia nova, muda-se aqui e o resto acompanha.
 *
 * Estados:
 *   incluida   — temos os preços de todo o sortido
 *   parcial    — temos alguns preços (o Lidl só publica as promoções)
 *   talao      — sem preços online: entra só com os preços dos talões que
 *                as pessoas leem, cada um com a data do talão (Mercadona).
 *                Não conta para "Comparamos N supermercados".
 *   sem-precos — não comparamos; nunca se inventa nem estima um preço
 *
 * `id` é o mesmo de lib/supermercados (é ele que vem nas respostas da API).
 * `nome` é o que o LogoLoja reconhece.
 */

export const CADEIAS = [
  { id: "continente", nome: "Continente", estado: "incluida", nota: "Últimos preços conhecidos, com a data, e talões: o site recusa pedidos automáticos" },
  { id: "pingo-doce", nome: "Pingo Doce", estado: "incluida", nota: "Preços da loja online" },
  { id: "auchan", nome: "Auchan", estado: "incluida", nota: "Preços da loja online" },
  { id: "aldi", nome: "Aldi", estado: "incluida", nota: "Preços de loja, publicados no site" },
  { id: "lidl", nome: "Lidl", estado: "parcial", nota: "Promoções do folheto e preços dos talões que os utilizadores leem" },
  { id: "apolonia", nome: "Apolónia", estado: "incluida", nota: "Preços da loja online" },
  { id: "elcorteingles", nome: "El Corte Inglés", estado: "sem-precos", motivo: "A loja online recusa pedidos automáticos" },
  { id: "intermarche", nome: "Intermarché", estado: "parcial", nota: "Promoções do folheto semanal e preços dos talões que os utilizadores leem" },
  { id: "mercadona", nome: "Mercadona", estado: "talao", nota: "Preços dos talões que as pessoas leem (não vende online)" },
  // Minipreço saiu: as lojas passaram para a Auchan (compra da Dia Portugal),
  // e o site e a app deixaram de existir.
  { id: "eleclerc", nome: "E.Leclerc", estado: "sem-precos", motivo: "Ainda não tem preços online que possamos comparar" },
  { id: "froiz", nome: "Froiz", estado: "sem-precos", motivo: "A loja online recusa pedidos automáticos" },
  ];

export const COMPARADAS = CADEIAS.filter((c) => c.estado === "incluida" || c.estado === "parcial");
/* Só com talões: entram na conta da lista quando há preços de talão recentes. */
export const SO_TALOES = CADEIAS.filter((c) => c.estado === "talao");
/* Todas as que podem ter preço na conta da lista (comparadas + só com talões). */
export const NA_CONTA = [...COMPARADAS, ...SO_TALOES];
export const NAO_INCLUIDAS = CADEIAS.filter((c) => c.estado === "sem-precos");
export const N_COMPARADAS = COMPARADAS.length;

const POR_ID = Object.fromEntries(CADEIAS.map((c) => [c.id, c]));
export const cadeia = (id) => POR_ID[id] || null;
export const nomeCadeia = (id) => POR_ID[id]?.nome || id;

/* "Continente" · "Continente e Auchan" · "Continente, Aldi e Auchan" */
export function juntarNomes(ids) {
  const nomes = ids.map(nomeCadeia);
  if (nomes.length <= 1) return nomes.join("");
  return `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}

/* Textos curtos, para não haver duas versões da mesma frase pela app. */
export const TEXTO_COBERTURA = {
  linha: `Comparamos ${N_COMPARADAS} supermercados`,
  maisBarato: "o mais barato entre os supermercados comparados",
  estimativa: "Estimativa que considera só os supermercados comparados.",
};
