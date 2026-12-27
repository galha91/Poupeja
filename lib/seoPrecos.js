/*
 * Páginas públicas de preços (/precos, /comparar) — as contas e os textos,
 * sem base de dados, para se poderem testar à parte.
 *
 * A fonte é a tabela precos_supermercado_historico: o melhor preço de cada
 * cadeia, por artigo e por dia (ver lib/supermercados/historico). Cada
 * página diz o que só ela pode dizer — quem é mais barato hoje, por quanto,
 * e se o preço está bom face aos últimos 30 dias. Sem dados suficientes, a
 * página existe (os links não partem) mas fica fora do Google (noindex).
 */
import { CATEGORIAS, ITENS } from "../data/catalogo-lista.js";
import { resumirHistorico, avaliarPreco } from "./historicoPrecos.js";
import { outroProduto } from "./supermercados/relevancia.js";

/* Cadeias com preços online — as únicas que a comparação conhece. */
export const LOJAS_SEO = [
  { id: "continente", nome: "Continente", slug: "continente", logo: "continente" },
  { id: "pingo-doce", nome: "Pingo Doce", slug: "pingo-doce", logo: "pingodoce" },
  { id: "auchan", nome: "Auchan", slug: "auchan", logo: "auchan" },
  { id: "lidl", nome: "Lidl", slug: "lidl", logo: "lidl" },
  { id: "aldi", nome: "Aldi", slug: "aldi", logo: "aldi" },
  { id: "apolonia", nome: "Apolónia", slug: "apolonia", logo: null },
];
const LOJA = Object.fromEntries(LOJAS_SEO.map((l) => [l.id, l]));
export const nomeLoja = (id) => LOJA[id]?.nome || id;
export const lojaPorSlug = (slug) => LOJAS_SEO.find((l) => l.slug === slug) || null;


/* Um preço só conta como "de hoje" se tiver sido visto há 3 dias ou menos. */
export const FRESCO_DIAS = 3;
/*
 * No Lidl só há preços de folheto, que acabam a meio da semana ou ao
 * domingo: um preço de há 3 dias pode já não existir. Conta só o de hoje
 * ou de ontem.
 * O Continente pode recusar pedidos (aconteceu a 23 dez 2026): valem os últimos preços
 * conhecidos (com a data ao lado), até 10 dias. Ver supermercados/guardados.
 */
export const FRESCO_DIAS_LOJA = { lidl: 1, continente: 10 };
const limiteFresco = (hoje, loja) => diasAntes(hoje, FRESCO_DIAS_LOJA[loja] ?? FRESCO_DIAS);
/* Abaixo disto não há comparação: uma cadeia sozinha não é "mais barata" que nada. */
export const MIN_LOJAS = 2;
/* Uma comparação entre duas cadeias só vale com artigos suficientes em comum. */
export const MIN_COMUNS = 10;

// O mesmo que a API faz à pesquisa antes de gravar: é a chave da tabela.
export const normalizarQ = (q) => String(q || "").toLowerCase().replace(/\s+/g, " ").trim().slice(0, 60);

const NOME_CAT = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c.nome]));
export const CATEGORIAS_SEO = CATEGORIAS.map((c) => ({ slug: c.id, nome: c.nome }));

/* Os artigos do catálogo da lista, cada um com a sua página. */
export const ARTIGOS_SEO = ITENS.map((i) => ({
  slug: i.id,
  nome: i.nome,
  nomeCurto: i.nome.replace(/\s*\([^)]*\)/g, "").trim(),
  q: normalizarQ(i.q),
  categoria: i.cat,
  categoriaNome: NOME_CAT[i.cat],
}));
const POR_SLUG = new Map(ARTIGOS_SEO.map((a) => [a.slug, a]));
const POR_NOME = new Map(ARTIGOS_SEO.map((a) => [semAcentos(a.nome), a]));
export const artigoPorSlug = (slug) => POR_SLUG.get(slug) || null;
/* "Batatas" (o nome de compra de um ingrediente) → o artigo, se houver. */
export const artigoPorNome = (nome) => POR_NOME.get(semAcentos(nome)) || null;

function semAcentos(s) {
  return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

export { dataCurta, diasAntes, hojeLisboa, euros, porUnidade, cortar, SEM_PRECOS_ONLINE } from "./seoFormato.js";
import { dataCurta, diasAntes, euros, porUnidade, cortar } from "./seoFormato.js";

/* Código UN/CEFACT para o UnitPriceSpecification do schema.org. */
const CODIGO_UNIDADE = { kg: "KGM", L: "LTR", l: "LTR" };

/* ── Um artigo ── */

/*
 * linhas: [{ dia, loja, unidade, valor, preco, produto }] dos últimos 30 dias.
 * Devolve as ofertas de hoje (a mais recente de cada cadeia, se for fresca),
 * a série do melhor preço de cada dia e o resumo dos 30 dias — tudo na
 * mesma unidade (não se compara €/kg de ontem com €/un de hoje).
 */
/*
 * Preços que não podem ser verdade. A tabela guarda o que a pesquisa leu
 * do site de cada loja, e às vezes a leitura falha: uma embalagem de 3,15 €
 * a "0,01 €/kg" (seriam 315 kg). Isso não pode ir para uma página que o
 * Google mostra. Dois filtros, como em semPrecosAbsurdos dos combustíveis:
 *  - a embalagem implícita (preço ÷ preço por kg/L) tem de ter um tamanho
 *    de embalagem de supermercado;
 *  - com 3 ou mais preços no mesmo artigo, fica de fora o que estiver a
 *    mais de 3× da mediana, para cima ou para baixo.
 */
const EMBALAGEM_MAX = { kg: 25, L: 25, l: 25 };
function embalagemPlausivel(l) {
  if (!(l.preco > 0)) return true; // sem preço da embalagem não há como verificar
  const qtd = l.preco / l.valor;
  const max = EMBALAGEM_MAX[l.unidade] ?? 500; // contáveis: até 500 unidades
  return qtd >= 0.005 && qtd <= max;
}
const mediana = (v) => { const o = [...v].sort((a, b) => a - b); const m = Math.floor(o.length / 2); return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };
export function semForaDaEscala(linhas, fator = 3) {
  if (linhas.length < 3) return linhas;
  const med = mediana(linhas.map((l) => l.valor));
  return linhas.filter((l) => l.valor >= med / fator && l.valor <= med * fator);
}

export function montarArtigo(linhas, hoje) {
  const limpas = semForaDaEscala((linhas || [])
    .map((l) => ({ ...l, valor: Number(l.valor), preco: l.preco != null ? Number(l.preco) : null }))
    .filter((l) => l.dia && l.loja && LOJA[l.loja] && l.valor > 0 && embalagemPlausivel(l))
    // Linhas guardadas antes de uma regra nova (ex.: postas de bacalhau como
    // "o bacalhau" da loja) saem já da página e do histórico, sem esperar
    // pela leitura seguinte dos preços.
    .filter((l) => !(l.q && l.produto && outroProduto(l.produto, l.q))));
  const recentes = limpas.filter((l) => l.dia >= limiteFresco(hoje, l.loja));

  // A unidade é a das linhas recentes (a mais frequente; em empate, a mais nova).
  const contagem = new Map();
  for (const l of recentes) {
    const c = contagem.get(l.unidade) || { n: 0, dia: "" };
    contagem.set(l.unidade, { n: c.n + 1, dia: l.dia > c.dia ? l.dia : c.dia });
  }
  const unidade = [...contagem.entries()].sort((a, b) => b[1].n - a[1].n || b[1].dia.localeCompare(a[1].dia))[0]?.[0] ?? null;

  const daUnidade = limpas.filter((l) => l.unidade === unidade);
  const ultima = new Map();
  for (const l of daUnidade) {
    if (l.dia < limiteFresco(hoje, l.loja)) continue;
    const atual = ultima.get(l.loja);
    if (!atual || l.dia > atual.dia) ultima.set(l.loja, l);
  }
  const ofertas = semForaDaEscala([...ultima.values()])
    .sort((a, b) => a.valor - b.valor || a.loja.localeCompare(b.loja))
    .map((l) => ({ loja: l.loja, lojaNome: nomeLoja(l.loja), valor: l.valor, preco: l.preco, produto: l.produto || null, dia: l.dia }));

  const porDia = new Map();
  for (const l of daUnidade) if (!porDia.has(l.dia) || l.valor < porDia.get(l.dia)) porDia.set(l.dia, l.valor);
  const serie = [...porDia.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([dia, v]) => ({ dia, media: v, minimo: v }));

  const atualizado = ofertas.reduce((m, o) => (o.dia > m ? o.dia : m), "") || null;
  return {
    unidade,
    ofertas,
    serie,
    historico: resumirHistorico(daUnidade),
    atualizado,
    // Só duas cadeias e uma a mais de 3× a outra: o filtro da mediana não
    // tem a quem perguntar qual das leituras está errada. Fica fora do Google.
    indexavel: ofertas.length >= MIN_LOJAS && !(ofertas.length === 2 && ofertas[1].valor > ofertas[0].valor * 3),
  };
}

/*
 * Frases da página, tiradas dos números. Nada de texto igual em todas as
 * páginas: se não houver números para dizer uma coisa, essa frase não sai.
 */
/* "no Auchan", "na Apolónia" */
export const noNa = (loja) => `${loja === "Apolónia" ? "na" : "no"} ${loja}`;

export function frasesArtigo(artigo, dados, hoje = null) {
  const { ofertas, unidade, historico } = dados;
  // "Hoje" só se os preços comparados forem mesmo de hoje; senão, o dia do
  // mais antigo deles (a frase compara o 1.º com o 2.º).
  const diaFrase = ofertas.slice(0, 2).reduce((m, o) => (!m || o.dia < m ? o.dia : m), null) || dados.atualizado;
  const quando = !hoje || diaFrase === hoje ? "Hoje" : `A ${dataCurta(diaFrase, { ano: false })}`;
  const u = porUnidade(unidade);
  const out = [];
  if (ofertas.length >= 2) {
    const [a, b] = ofertas;
    const dif = Math.round((b.valor - a.valor) * 100) / 100;
    out.push(dif >= 0.01
      ? `${quando} é ${euros(dif)} €${u} mais barato ${noNa(a.lojaNome)} (${euros(a.valor)} €${u}) do que ${noNa(b.lojaNome)}, o segundo mais barato.`
      : `${quando} o ${a.lojaNome} e o ${b.lojaNome} estão empatados, a ${euros(a.valor)} €${u}.`);
  }
  if (ofertas.length >= 3) {
    const a = ofertas[0], z = ofertas[ofertas.length - 1];
    const pct = Math.round(((z.valor - a.valor) / z.valor) * 100);
    if (pct >= 3) out.push(`Entre o mais barato e o mais caro (${z.lojaNome}, ${euros(z.valor)} €${u}) a diferença é de ${pct}%.`);
  }
  if (ofertas.length && historico) {
    const atual = ofertas[0].valor;
    const min = historico.minimo, max = historico.maximo;
    const juizo = avaliarPreco(atual, historico);
    if (juizo === "minimo") out.push(`É o preço mais baixo dos últimos ${historico.dias} dias com registo.`);
    else if (juizo === "bom") out.push(`Está perto do mínimo dos últimos 30 dias: ${euros(min.valor)} €${u} ${noNa(nomeLoja(min.loja))}, a ${dataCurta(min.dia, { ano: false })}.`);
    else if (juizo === "alto") out.push(`Está acima do habitual: nos últimos 30 dias chegou a ${euros(min.valor)} €${u} (${nomeLoja(min.loja)}, ${dataCurta(min.dia, { ano: false })}). Se puderes, espera por uma promoção.`);
    else if (juizo === "normal" && max.valor > min.valor) out.push(`Nos últimos 30 dias o melhor preço andou entre ${euros(min.valor)} e ${euros(max.valor)} €${u}.`);
  }
  const media = mediaAntes(dados);
  if (media && Math.abs(media.pct) >= 3) {
    out.push(media.pct > 0
      ? `Está ${media.pct}% abaixo da média dos ${media.dias} dias anteriores (${euros(media.valor)} €${u}).`
      : `Está ${-media.pct}% acima da média dos ${media.dias} dias anteriores (${euros(media.valor)} €${u}).`);
  }
  const vencedor = ofertas[0];
  if (vencedor?.produto && vencedor.preco > 0 && unidade !== "embalagem") {
    out.push(`O mais barato ${u ? `por ${unidade}` : ""} é «${vencedor.produto}», a ${euros(vencedor.preco)} € a embalagem.`.replace(/\s+/g, " "));
  }
  return out;
}

/*
 * O melhor preço de hoje contra a média do melhor preço de cada dia
 * ANTERIOR (o próprio dia não entra). pct > 0: hoje está abaixo da média.
 * Com menos de 7 dias de registo, uma média não diz nada.
 */
export function mediaAntes(dados, minDias = 7) {
  const melhor = dados?.ofertas?.[0];
  if (!melhor) return null;
  const antes = (dados.serie || []).filter((s) => s.dia < melhor.dia).map((s) => s.minimo);
  if (antes.length < minDias) return null;
  const valor = antes.reduce((s, v) => s + v, 0) / antes.length;
  return { valor: Math.round(valor * 100) / 100, pct: Math.round(((valor - melhor.valor) / valor) * 100), dias: antes.length };
}

/* Corta um título para caber em ~60 caracteres, pela ordem das opções. */
export function escolherTitulo(opcoes, max = 60) {
  return opcoes.find((t) => t.length <= max) || opcoes[opcoes.length - 1].slice(0, max);
}

export function metaArtigo(artigo, dados) {
  const nome = artigo.nomeCurto;
  const [a, b] = dados.ofertas;
  const u = porUnidade(dados.unidade);
  const titulo = escolherTitulo([
    a && b ? `Preço de ${nome.toLowerCase()} hoje: ${a.lojaNome} vs ${b.lojaNome} | PoupeJá` : null,
    a && b ? `Preço de ${nome.toLowerCase()} hoje: ${a.lojaNome} vs ${b.lojaNome}` : null,
    `Preço de ${nome.toLowerCase()} hoje nos supermercados | PoupeJá`,
    `Preço de ${nome.toLowerCase()} hoje | PoupeJá`,
    `${nome} | PoupeJá`,
  ].filter(Boolean));
  const lojas = dados.ofertas.map((o) => o.lojaNome).join(", ");
  const descricao = a
    ? `${nome} hoje desde ${euros(a.valor)} €${u} ${noNa(a.lojaNome)}. Comparamos ${dados.ofertas.length} supermercados (${lojas}), com histórico de 30 dias. Grátis.`
    : `Preço de ${nome.toLowerCase()} no Continente, Pingo Doce, Auchan, Lidl e Aldi, com histórico de 30 dias. Compara grátis na app PoupeJá.`;
  return { titulo, descricao: cortar(descricao) };
}

/* ── Hubs: categorias, cadeias e comparações entre duas cadeias ── */

/*
 * resumos: Map slug → montarArtigo(...) com as linhas recentes.
 * Devolve só os artigos com comparação (≥ 2 cadeias), já com o vencedor.
 */
export function comComparacao(resumos) {
  const out = [];
  for (const art of ARTIGOS_SEO) {
    const d = resumos.get(art.slug);
    if (!d?.indexavel) continue;
    const [a, b] = d.ofertas;
    out.push({ ...art, unidade: d.unidade, ofertas: d.ofertas, atualizado: d.atualizado, vencedor: a, diferenca: Math.round((b.valor - a.valor) * 100) / 100, pct: Math.round(((b.valor - a.valor) / b.valor) * 100) });
  }
  return out;
}

/* Só o que uma linha de lista mostra: as props das páginas ficam pequenas. */
export const paraLista = (a, contexto = null) => ({
  slug: a.slug, nome: a.nome, unidade: a.unidade, pct: a.pct,
  vencedor: { lojaNome: a.vencedor.lojaNome, valor: a.vencedor.valor },
  ...(contexto ? { contexto } : {}),
});

/* ── Boas compras: o preço de hoje contra os 30 dias anteriores ── */

/* Com menos dias de registo, uma "média" não diz nada a ninguém. */
export const BOA_COMPRA_MIN_DIAS = 7;
/* Abaixo disto não é uma boa compra, é o preço de sempre a mexer uns cêntimos. */
export const BOA_COMPRA_MIN_PCT = 5;
/* Acima disto é quase de certeza uma leitura errada do site da loja. */
export const BOA_COMPRA_MAX_PCT = 70;

/*
 * dados: montarArtigo(...) com as linhas de 30 dias. Compara o melhor
 * preço de hoje com o melhor preço de cada dia ANTERIOR (o próprio dia
 * não entra, senão hoje seria sempre "o mínimo"). É boa compra se está no
 * mínimo ou no terço de baixo desses dias e pelo menos 5% abaixo da média.
 */
export function boaCompra(dados) {
  if (!dados?.indexavel || !dados.ofertas?.length) return null;
  const melhor = dados.ofertas[0];
  const antes = (dados.serie || []).filter((s) => s.dia < melhor.dia).map((s) => s.minimo);
  if (antes.length < BOA_COMPRA_MIN_DIAS) return null;
  const media = antes.reduce((s, v) => s + v, 0) / antes.length;
  const historico = { minimo: { valor: Math.min(...antes) }, maximo: { valor: Math.max(...antes) } };
  const juizo = avaliarPreco(melhor.valor, historico);
  const pct = Math.round(((media - melhor.valor) / media) * 100);
  if (!(juizo === "minimo" || juizo === "bom") || pct < BOA_COMPRA_MIN_PCT || pct > BOA_COMPRA_MAX_PCT) return null;
  return { juizo, pct, media: Math.round(media * 100) / 100, minimoAntes: historico.minimo.valor, dias: antes.length, loja: melhor.loja, lojaNome: melhor.lojaNome, valor: melhor.valor };
}

/*
 * resumos30: Map slug → montarArtigo(...) com 30 dias. As boas compras de
 * hoje, da maior descida para a menor, já no formato de ListaArtigos.
 */
export function boasCompras(resumos30) {
  const out = [];
  for (const art of ARTIGOS_SEO) {
    const d = resumos30.get(art.slug);
    const b = boaCompra(d);
    if (!b) continue;
    out.push({
      slug: art.slug, nome: art.nome, categoria: art.categoria, unidade: d.unidade, atualizado: d.atualizado,
      juizo: b.juizo, pctMedia: b.pct,
      vencedor: { lojaNome: b.lojaNome, valor: b.valor },
      contexto: `${b.lojaNome} · ${b.pct}% abaixo da média de ${b.dias} dias${b.juizo === "minimo" ? " · o mais baixo do mês" : ""}`,
    });
  }
  return out.sort((a, b) => b.pctMedia - a.pctMedia || a.nome.localeCompare(b.nome, "pt"));
}

/* Quantas vezes cada cadeia é a mais barata, por ordem. */
export function vitoriasPorLoja(artigos) {
  const n = new Map(LOJAS_SEO.map((l) => [l.id, { ...l, vitorias: 0, presente: 0 }]));
  for (const a of artigos) {
    for (const o of a.ofertas) n.get(o.loja).presente++;
    n.get(a.vencedor.loja).vitorias++;
  }
  return [...n.values()].filter((l) => l.presente).sort((a, b) => b.vitorias - a.vitorias || b.presente - a.presente);
}

/* Pares de cadeias, sempre pela ordem de LOJAS_SEO: "continente-vs-pingo-doce". */
export const PARES = LOJAS_SEO.flatMap((a, i) => LOJAS_SEO.slice(i + 1).map((b) => ({ slug: `${a.slug}-vs-${b.slug}`, a, b })));
export function parPorSlug(slug) {
  const direto = PARES.find((p) => p.slug === slug);
  if (direto) return { par: direto, invertido: false };
  const inv = PARES.find((p) => `${p.b.slug}-vs-${p.a.slug}` === slug);
  return inv ? { par: inv, invertido: true } : null;
}

/*
 * Duas cadeias frente a frente, nos artigos que ambas têm (na mesma
 * unidade, porque saem do mesmo montarArtigo). A média é da diferença em
 * percentagem: somar €/kg com €/L não dava um cesto, dava um número.
 */
export function compararPar(par, artigos) {
  const linhas = [];
  for (const art of artigos) {
    const oa = art.ofertas.find((o) => o.loja === par.a.id);
    const ob = art.ofertas.find((o) => o.loja === par.b.id);
    if (!oa || !ob) continue;
    const dif = Math.round((ob.valor - oa.valor) * 100) / 100;
    linhas.push({ slug: art.slug, nome: art.nome, unidade: art.unidade, a: oa.valor, b: ob.valor, ganha: Math.abs(dif) < 0.01 ? null : dif > 0 ? par.a.id : par.b.id, pct: ((ob.valor - oa.valor) / Math.max(oa.valor, ob.valor)) * 100 });
  }
  const ganhaA = linhas.filter((l) => l.ganha === par.a.id).length;
  const ganhaB = linhas.filter((l) => l.ganha === par.b.id).length;
  // pct > 0: A mais barato que B, em média.
  const media = linhas.length ? Math.round((linhas.reduce((s, l) => s + l.pct, 0) / linhas.length) * 10) / 10 : 0;
  linhas.sort((x, y) => Math.abs(y.pct) - Math.abs(x.pct));
  return { linhas, ganhaA, ganhaB, empates: linhas.length - ganhaA - ganhaB, media, indexavel: linhas.length >= MIN_COMUNS };
}

export function fraseParComparado(par, r) {
  if (!r.linhas.length) return `Ainda não temos artigos com preço recente nas duas cadeias.`;
  const [maisBarata, outra, vit, vitOutra] = r.ganhaA >= r.ganhaB ? [par.a, par.b, r.ganhaA, r.ganhaB] : [par.b, par.a, r.ganhaB, r.ganhaA];
  const media = r.ganhaA >= r.ganhaB ? r.media : -r.media;
  const quanto = Math.abs(media) >= 1
    ? ` Em média, o ${media > 0 ? maisBarata.nome : outra.nome} fica ${Math.abs(media).toLocaleString("pt-PT", { maximumFractionDigits: 1 })}% abaixo, artigo a artigo.`
    : " Em média, os preços ficam praticamente iguais.";
  return `Em ${r.linhas.length} artigos à venda nas duas cadeias, o ${maisBarata.nome} é mais barato em ${vit} e o ${outra.nome} em ${vitOutra}${r.empates ? ` (${r.empates} empate${r.empates > 1 ? "s" : ""})` : ""}.${quanto}`;
}

/* ── Receitas: quanto custam os ingredientes com os preços de hoje ── */

const CONVERTE = { g: ["kg", 1 / 1000], kg: ["kg", 1], ml: ["L", 1 / 1000], l: ["L", 1], L: ["L", 1], un: ["un", 1] };

/*
 * Peso médio de uma unidade, para as receitas que pedem "2 cebolas" e os
 * supermercados que vendem ao kg. Valores de referência (uma cebola média,
 * uma lata de grão escorrida com o líquido…), em kg ou L conforme o preço.
 * É uma estimativa — a página diz que o custo é aproximado.
 */
const PESO_MEDIO = {
  un: {
    cebolas: 0.15, "cebola-roxa": 0.15, tomate: 0.12, cenouras: 0.1, limoes: 0.1, laranjas: 0.2,
    bananas: 0.15, macas: 0.18, peras: 0.18, kiwis: 0.08, abacate: 0.2, alface: 0.35,
    pimentos: 0.17, curgete: 0.25, pepino: 0.3, chourico: 0.25, carcacas: 0.06, baguete: 0.25,
    "iogurte-natural": 0.125, "iogurte-grego": 0.12, mozarela: 0.125, "queijo-fresco": 0.2,
  },
  dente: { alho: 0.005 },
  lata: { "atum-em-lata": 0.12, "grao-cozido": 0.54, "feijao-cozido": 0.54, "milho-doce": 0.34, "salsichas-em-lata": 0.2 },
  "emb.": { "polpa-de-tomate": 0.5 },
  fatia: { "pao-de-forma": 0.025, "queijo-flamengo": 0.02 },
};

/*
 * Custo estimado: os ingredientes cuja quantidade se converte na unidade
 * do preço (500 g de batatas × €/kg; 2 cebolas × peso médio × €/kg; um
 * molho de salsa × preço do molho). Colheres, "q.b." e o que está na
 * despensa ficam de fora — e a página diz quantos entraram.
 */
export function custoReceita(ingredientes, resumos) {
  let total = 0, comPreco = 0, contados = 0;
  const ligacoes = [];
  for (const ing of ingredientes || []) {
    const art = artigoPorNome(ing.compra || ing.nome);
    const d = art ? resumos.get(art.slug) : null;
    if (art) ligacoes.push({ slug: art.slug, nome: art.nomeCurto, valor: d?.ofertas[0]?.valor ?? null, unidade: d?.unidade ?? null, loja: d?.ofertas[0]?.lojaNome ?? null });
    if (ing.despensa) continue;
    contados++;
    const melhor = d?.ofertas[0];
    if (!melhor) continue;
    const unidadePreco = d.unidade === "l" ? "L" : ["ovo", "un"].includes(d.unidade) ? "un" : d.unidade;
    const conv = CONVERTE[ing.u];
    const peso = PESO_MEDIO[ing.u]?.[art.slug];
    let qtd = null;
    if (conv && conv[0] === unidadePreco) qtd = ing.q * conv[1];
    else if (peso && (unidadePreco === "kg" || unidadePreco === "L")) qtd = ing.q * peso;
    // Ervas: o preço já é o do molho (modo "embalagem").
    else if (ing.u === "molho" && d.unidade === "embalagem") qtd = ing.q;
    if (qtd == null) continue;
    total += melhor.valor * qtd;
    comPreco++;
  }
  const unicas = [...new Map(ligacoes.map((l) => [l.slug, l])).values()];
  // Menos de metade dos ingredientes com preço não é estimativa, é palpite.
  const valido = contados > 0 && comPreco / contados >= 0.5;
  return { total: valido ? Math.round(total * 100) / 100 : null, comPreco, contados, ligacoes: unicas };
}

/*
 * O custo por pessoa (ou fatia) para pôr em destaque. Mais exigente do que
 * custoReceita: só com 75% ou mais dos ingredientes com preço, porque é o
 * número que aparece no título, na imagem de partilha e no Google.
 */
export const MIN_COBERTURA_DESTAQUE = 0.75;
export function custoPorPessoa(custo, porcoes) {
  if (!(custo?.total > 0) || !(porcoes > 0) || !(custo.contados > 0)) return null;
  if (custo.comPreco / custo.contados < MIN_COBERTURA_DESTAQUE) return null;
  return Math.round((custo.total / porcoes) * 100) / 100;
}

/* Receitas que levam este artigo (pelo nome de compra dos ingredientes). */
export function receitasComArtigo(artigo, receitas, max = 6) {
  return receitas
    .filter((r) => (r.ingredientes || []).some((i) => artigoPorNome(i.compra || i.nome)?.slug === artigo.slug))
    .slice(0, max)
    .map((r) => ({ id: r.id, nome: r.nome, emoji: r.emoji, tempoMin: r.tempoMin }));
}

/* ── JSON-LD ── */

export function breadcrumbLd(urlSite, passos) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: passos.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.nome, item: `${urlSite}${p.path}` })),
  };
}

/*
 * Product + AggregateOffer. lowPrice/highPrice são preços de embalagem
 * (o que o schema.org pede numa oferta); o preço por kg/L vai em cada
 * oferta como UnitPriceSpecification, que é o que se compara.
 */
export function produtoLd(urlSite, artigo, dados) {
  // O preço é o da unidade de comparação (€/kg, €/L), o mesmo da página e do
  // título: o da embalagem misturava pesos diferentes e dava ao Google um
  // "desde 3,12 €" na vitela vendida a 25,95 €/kg (20/12/2026).
  const comPreco = dados.ofertas.filter((o) => o.valor > 0);
  if (!comPreco.length) return null;
  const precos = comPreco.map((o) => o.valor);
  const codigo = CODIGO_UNIDADE[dados.unidade];
  const url = `${urlSite}/precos/${artigo.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: artigo.nomeCurto,
    description: `Preço de ${artigo.nomeCurto.toLowerCase()} nos supermercados em Portugal, comparado por ${dados.unidade || "unidade"}.`,
    category: artigo.categoriaNome,
    url,
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "EUR",
      lowPrice: Math.min(...precos).toFixed(2),
      highPrice: Math.max(...precos).toFixed(2),
      offerCount: comPreco.length,
      offers: comPreco.map((o) => ({
        "@type": "Offer",
        price: o.valor.toFixed(2),
        priceCurrency: "EUR",
        availability: "https://schema.org/InStock",
        seller: { "@type": "Organization", name: o.lojaNome },
        ...(codigo ? {
          priceSpecification: {
            "@type": "UnitPriceSpecification",
            price: o.valor.toFixed(2),
            priceCurrency: "EUR",
            referenceQuantity: { "@type": "QuantitativeValue", value: 1, unitCode: codigo },
          },
        } : {}),
      })),
    },
  };
}

/* Link que abre a app já com a pesquisa feita (ver SecaoComparar). */
export const linkApp = (q) => `/?atalho=mercados&q=${encodeURIComponent(q)}`;
/* O mesmo, com o alerta de preço já aberto. */
export const linkAlerta = (q) => `${linkApp(q)}&alerta=1`;
