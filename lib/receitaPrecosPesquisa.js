import { melhoresPorLoja } from "./comparacao.js";

/*
 * Preço dos ingredientes de uma receita importada que não estão no
 * dicionário das receitas (dióspiro, arroz glutinoso, leite de coco…):
 * a mesma pesquisa nos supermercados que a lista de compras faz
 * (/api/precos-supermercado, em cache na CDN), e conta-se só a parte que
 * a receita usa: 2 c. sopa de amido ao preço do kg, não o pacote inteiro.
 * Só corre no browser.
 */

// Quanto vale cada unidade da receita em kg / L / unidades.
const PARA_KG = { g: 0.001, kg: 1, ml: 0.001, l: 1, L: 1, "c. sopa": 0.015, "c. chá": 0.005, chávena: 0.24, copo: 0.2 };
const NAO_COMIDA = /limpeza|higiene|beleza|sa[úu]de|roupa|casa e jardim|bricolage|lar\b|animais|beb[eé]/i;
const CONTAVEIS = new Set(["un", "dente", "molho", "fatia", "folha", "saqueta"]);

/* Só o que se come (sem as secções de limpeza, higiene, casa…). */
export const soComida = (produtos) => (produtos || []).filter((p) => !NAO_COMIDA.test(p.categoria || ""));

/*
 * A pesquisa inteira (dezenas de produtos, ~30-90 KB) reduzida ao que o
 * custo precisa: o melhor produto de cada loja, já filtrado (~1 KB). É o
 * que fica guardado 24 h em precos_ingrediente.
 */
export function compactarPesquisa(dados, hoje) {
  const comida = { ...dados, produtos: soComida(dados?.produtos) };
  if (!comida.produtos.length) return { modo: dados?.modo || "unidade", produtos: [] };
  const { modo, ranking } = melhoresPorLoja(comida, hoje, { estrito: true });
  const campos = ["loja", "lojaNome", "nome", "unidade", "precoUnidade", "preco", "qtdBase", "variante", "validoDe", "validoAte", "url"];
  return {
    modo,
    produtos: ranking.slice(0, 6).map((p) => {
      const c = { relevancia: 2 };
      for (const k of campos) if (p[k] != null) c[k] = p[k];
      return c;
    }),
  };
}

/* O custo da quantidade da receita com o mais barato da pesquisa, ou null se não der para comparar. */
export function custoPesquisa(ing, dados, hoje) {
  if (!ing || !(ing.q > 0) || !dados?.produtos?.length) return null;
  // Só o que se come: o bicarbonato da limpeza e o ambientador de baunilha ficam de fora.
  const comida = { ...dados, produtos: soComida(dados.produtos) };
  if (!comida.produtos.length) return null;
  const { modo, unidade, ranking } = melhoresPorLoja(comida, hoje, { estrito: true });
  const melhor = ranking[0];
  if (!melhor) return null;
  let valor = null;
  if (modo === "embalagem") {
    // Vende-se ao pacote: lata, embalagem ou unidade contam pacotes; o resto, 1 pacote.
    // Ao peso conhecido do pacote (qtdBase, em kg/L), conta-se só a parte usada.
    valor = PARA_KG[ing.u] && melhor.qtdBase > 0
      ? (melhor.preco / melhor.qtdBase) * ing.q * PARA_KG[ing.u]
      : melhor.preco * (["lata", "emb.", "un"].includes(ing.u) ? Math.ceil(ing.q) : 1);
  } else if ((unidade === "kg" || unidade === "l") && PARA_KG[ing.u]) {
    valor = melhor.precoUnidade * ing.q * PARA_KG[ing.u];
  } else if (unidade === "un" && CONTAVEIS.has(ing.u)) {
    valor = melhor.precoUnidade * ing.q;
  } else if (unidade === "kg" && ing.u === "un") {
    // Fruta e legumes vendidos ao kg: um dióspiro, uma cebola ≈ 200 g.
    valor = melhor.precoUnidade * ing.q * 0.2;
  }
  if (!(valor > 0) || valor > 100) return null;
  return {
    valor: Math.round(valor * 100) / 100,
    loja: melhor.lojaNome || melhor.loja || null,
    produto: melhor.nome || null,
    precoUnidade: melhor.precoUnidade || null,
    unidade: modo === "embalagem" ? null : unidade,
    preco: melhor.preco || null,
  };
}

/*
 * O que se escreve na pesquisa: o nome como está na prateleira. Sai a
 * quantidade ("400 ml leite de coco") e o estado ("dióspiros maduros",
 * "cebola picada"), que nenhum produto traz no nome e fariam a pesquisa
 * estrita não encontrar nada. O resto fica: "arroz glutinoso" não é arroz.
 */
const ESTADOS = /\b(maduros?|maduras?|moles?|rij[oa]s?|verdes? e rij[oa]s?|frescos?|frescas?|picad[oa]s?|cortad[oa]s?|fatiad[oa]s?|em (cubos|rodelas|tiras|fatias|pedaços)|grandes?|pequen[oa]s?|médi[oa]s?|medi[oa]s?|inteir[oa]s?|descascad[oa]s?|cozid[oa]s?|crus?|cruas?|a gosto|q\.?b\.?|bem|q\.? ?b)\b/gi;
// Como se chama na prateleira o que a receita diz de outra maneira.
const NA_PRATELEIRA = [
  [/^fermento (qu[íi]mico|para bolos?|em p[óo])\b.*$/, "fermento em pó"],
  [/^(ess[êe]ncia|extrat[oa]) de baunilha.*$/, "aroma de baunilha"],
  [/^bicarbonato\b.*$/, "bicarbonato de sódio"],
];
export function termoPesquisa(nome) {
  let t = String(nome || "")
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/^[\d.,/½¼¾\s]+(g|kg|ml|l|cl|un|unid\.?|latas?|emb\.?)?\s+(de\s+)?/i, "")
    .replace(ESTADOS, " ")
    .replace(/\b(de|da|do)\s*$/, "")
    .replace(/[,;:].*$/, "")
    .replace(/\s+para\s+.*$/, "")
    .replace(/\s+/g, " ")
    .trim();
  for (const [re, nomeLoja] of NA_PRATELEIRA) if (re.test(t)) { t = nomeLoja; break; }
  return t.slice(0, 60);
}

/* Ingredientes que contam para o custo (não da despensa, não q.b.) e ainda sem preço. */
export const precisaPesquisa = (i) => !i.despensa && i.u !== "q.b." && i.q > 0 && !(i.custo > 0);

/* Total e cobertura com os preços do servidor e os da pesquisa. */
export function totalReceita(ingredientes, extra = {}) {
  let total = 0, comPreco = 0, contados = 0;
  for (const i of ingredientes) {
    if (i.despensa || i.u === "q.b." || !(i.q > 0)) continue;
    contados++;
    const v = i.custo > 0 ? i.custo : extra[i.key]?.valor;
    if (v > 0) { total += v; comPreco++; }
  }
  return { total: Math.round(total * 100) / 100, comPreco, contados };
}
