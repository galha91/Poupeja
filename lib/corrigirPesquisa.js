/*
 * Pesquisas que não encontravam nada (11% em novembro): marcas mal escritas
 * ("azeite galo"), tamanhos e adjetivos a mais ("sagres 33", "chocapic xxl",
 * "mel tamanho familiar") e nomes que as lojas não usam ("carne bovina").
 *
 * corrigir(q): troca erros conhecidos antes de pesquisar.
 * alternativas(q): versões mais simples, por ordem, para tentar quando a
 * pesquisa volta vazia (no máximo 2, para não multiplicar pedidos).
 */

// Erros e sinónimos frequentes → como está na prateleira.
const TROCAS = [
  [/\bgalo\b/g, "gallo"],
  [/\bpsylium\b|\bpsilium\b|\bpsyllium\b/g, "psyllium"],
  [/\bperfurmad[ao]\b/g, "perfumada"],
  [/\blixivia\b/g, "lixívia"],
  [/\bbovin[oa]\b/g, "novilho"],
  [/\bcarne de vaca\b/g, "novilho"],
  [/\bchocapick\b/g, "chocapic"],
  [/\bnutela\b/g, "nutella"],
  [/\bcoca[ -]?cola\b/g, "coca-cola"],
  [/\bactivia\b|\bativia\b/g, "activia"],
  [/\bdanone\b/g, "danone"],
  [/\bmimosa\b/g, "mimosa"],
  [/\bfula\b/g, "fula"],
];

// Tamanhos, quantidades e palavras de embalagem que as lojas escrevem de
// mil maneiras (33cl, 0,33 l, 0 33…) — fora da pesquisa, o produto fica.
const RUIDO = [
  /\b\d+(?:[.,\s]\d+)?\s*(?:l|lt|lts|litros?|ml|cl|kg|kgs|g|gr|grs|gramas?|un|uni|unid|unidades?|x|cx)\b/g,
  /\b\d+(?:[.,]\d+)?\b/g,
  /\b(?:xxl|xl|maxi|mini|tamanho familiar|familiar|pack|embalagem|garrafa|lata|grande|pequen[oa]|especial)\b/g,
  /\bpara\s+\w+(?:\s+\w+)?$/g,          // "carne para estufar" → "carne"
  /^(?:peixe|carne)\s+(?=\w{3,})/g,     // "peixe bacalhau" → "bacalhau"
  /\b[a-z]\b/g,                          // letras soltas ("delta q 100")
];

const limpar = (q) => q.replace(/\s+/g, " ").trim();

export function corrigir(q) {
  let s = ` ${String(q || "").toLowerCase()} `;
  for (const [de, para] of TROCAS) s = s.replace(de, para);
  return limpar(s);
}

export function alternativas(q) {
  const base = corrigir(q);
  const out = [];
  let simples = base;
  for (const r of RUIDO) simples = limpar(simples.replace(r, " "));
  if (simples.length >= 3 && simples !== base) out.push(simples);
  // Sem a última palavra ("bacalhau especial seco" → "bacalhau especial").
  const palavras = (simples || base).split(" ");
  if (palavras.length >= 2) {
    const curto = palavras.slice(0, -1).join(" ");
    if (curto.length >= 3 && !out.includes(curto) && curto !== base) out.push(curto);
  }
  return out.slice(0, 2);
}
