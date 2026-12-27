import { melhoresPorLoja } from "./comparacao.js";

/*
 * Últimos preços conhecidos, guardados no dispositivo.
 *
 * A lista de compras tem de funcionar no supermercado, onde a rede é
 * fraca ou não há. Cada pesquisa que corre bem fica guardada em versão
 * compacta (só o melhor produto de cada loja, sem fotos); sem rede, a
 * comparação usa estes preços e diz de quando são.
 *
 * Não sincroniza com a conta: são preços públicos, não dados da pessoa.
 */

export const LS_PRECOS = "poupeja_precos_cache";
const MAX_PESQUISAS = 80;

const CAMPOS = ["loja", "id", "lojaNome", "nome", "marca", "preco", "precoUnidade", "unidade", "nomeUnidade", "aoPeso", "qtdBase",
  "quantidade", "precoAntigo", "promo", "url", "onde", "periodo", "validoDe", "validoAte", "soComCartao", "variante"];

/*
 * Fica só o que a soma da lista precisa: o melhor de cada loja, já na
 * ordem do ranking. Marcados como relevância 2, a leitura (melhoresPorLoja,
 * custoPorLoja) dá exatamente o mesmo resultado que com a resposta inteira.
 */
export function compactar(dados) {
  // Só o que é mesmo o artigo: sem isso, uma pesquisa sem resultado direto guardava
  // os «parecidos» como se fossem o artigo (o pão de hambúrguer por hambúrguer, sem rede).
  const { ranking } = melhoresPorLoja(dados, undefined, { estrito: true });
  return {
    q: dados.q,
    modo: dados.modo || "unidade",
    nomeUnidade: dados.nomeUnidade || null,
    obtidoEm: dados.obtidoEm || new Date().toISOString(),
    historico: dados.historico || null,
    lojas: (dados.lojas || []).map((l) => ({ id: l.id, nome: l.nome, ok: l.ok })),
    produtos: ranking.map((p) => {
      const o = { relevancia: 2 };
      for (const c of CAMPOS) if (p[c] != null) o[c] = p[c];
      return o;
    }),
  };
}

function lerTudo() {
  try { return JSON.parse(localStorage.getItem(LS_PRECOS) || "{}") || {}; } catch { return {}; }
}

export function lerGuardado(q) {
  return lerTudo()[q] || null;
}

export function guardar(q, dados) {
  try {
    const tudo = lerTudo();
    tudo[q] = compactar(dados);
    const chaves = Object.keys(tudo);
    if (chaves.length > MAX_PESQUISAS) {
      chaves.sort((a, b) => String(tudo[a].obtidoEm).localeCompare(String(tudo[b].obtidoEm)))
        .slice(0, chaves.length - MAX_PESQUISAS)
        .forEach((k) => delete tudo[k]);
    }
    localStorage.setItem(LS_PRECOS, JSON.stringify(tudo));
  } catch {}
}

/*
 * Pesquisa com recurso ao guardado. Devolve { dados, guardado } — guardado
 * é true quando a resposta veio do dispositivo (sem rede ou API em baixo).
 */
/*
 * Em memória, 30 min: a lista compara-se sozinha a cada artigo novo, e só
 * o artigo novo vai ao servidor (os outros já estão aqui). Poupa pedidos à
 * CDN e à Vercel. Só respostas completas (200); as parciais voltam a pedir.
 */
const MEMORIA = new Map();
const MEMORIA_MS = 30 * 60 * 1000;

export async function pesquisarComRecurso(q, { fresco = false, soGuardados = false } = {}) {
  const m = fresco ? null : MEMORIA.get(q);
  if (m && Date.now() - m.em < MEMORIA_MS) return { dados: m.dados, guardado: false };
  // Modo loja: só o que já está no telemóvel, sem esperar por uma rede fraca.
  if (soGuardados) {
    const antigo = lerGuardado(q);
    if (antigo) return { dados: antigo, guardado: true };
    throw new Error("sem preço guardado");
  }
  try {
    const r = await fetch(`/api/precos-supermercado?q=${encodeURIComponent(q)}`);
    if (!r.ok && r.status !== 502) throw new Error(`HTTP ${r.status}`);
    const dados = await r.json();
    if (r.ok && Array.isArray(dados?.produtos)) MEMORIA.set(q, { dados, em: Date.now() });
    if (r.ok && dados?.produtos?.length) guardar(q, dados);
    if (!r.ok) throw new Error("lojas em baixo");
    return { dados, guardado: false };
  } catch (e) {
    const antigo = lerGuardado(q);
    if (antigo) return { dados: antigo, guardado: true };
    throw e;
  }
}
