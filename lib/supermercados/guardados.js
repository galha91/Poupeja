import { getSupabaseAdmin } from "../supabaseAdmin";
import { nomeBusca, termosBusca } from "../precosTalao.js";
import { pesquisarTaloes } from "./taloes";

/*
 * Últimos preços conhecidos de uma cadeia cujo site deixou de responder.
 *
 * A 23 dez 2026 o Continente passou a recusar todos os pedidos automáticos
 * (403 da Cloudflare) e a 27 voltou a responder. Não se contorna: enquanto
 * recusar, a pesquisa lê o
 * que já estava guardado (produtos_embalagem, produtos_marca e o histórico
 * da fruta ao peso) e os talões que as pessoas leem. Cada produto leva
 * `vistoEm`, para a app dizer sempre de que dia é o preço, e nada disto
 * volta a ser gravado como preço de hoje (ver ./historico).
 *
 * Os preços caducam sozinhos ao fim de DIAS_GUARDADO dias: sem dados novos,
 * a loja passa a falhada em vez de mostrar preços velhos.
 */
export const DIAS_GUARDADO = 10;

const diaAntes = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
const arred = (v) => Math.round(v * 100) / 100;

// "cafe" → "c[...]af[...]": a coluna tem acentos e a pesquisa não.
const COM_ACENTOS = { a: "[aáàâã]", e: "[eéèê]", i: "[ií]", o: "[oóòôõ]", u: "[uúü]", c: "[cç]" };
export const regexSemAcentos = (termo) => termo.replace(/[^a-z0-9]/g, ".").replace(/[aeiouc]/g, (l) => COM_ACENTOS[l]);

/* Junta as três fontes num artigo por produto, com o preço mais recente de cada um. */
export function juntarGuardados({ embalagens = [], marcas = [], historico = [] }) {
  const porId = new Map();
  for (const l of [...marcas, ...embalagens]) {
    const preco = Number(l.preco), qtd = Number(l.qtd);
    if (!(preco > 0) || !(qtd > 0)) continue;
    const id = String(l.produto_id);
    const antes = porId.get(id);
    const novo = {
      id, nome: l.nome, marca: l.marca || antes?.marca || null,
      quantidade: `${String(qtd).replace(".", ",")} ${l.unidade === "l" ? "L" : l.unidade}`,
      aoPeso: false, preco, precoAntigo: null, precoUnidade: arred(preco / qtd), unidade: l.unidade,
      url: l.url || antes?.url || null, imagem: l.imagem || antes?.imagem || null, vistoEm: String(l.ultimo_dia),
    };
    if (!antes || novo.vistoEm > antes.vistoEm) porId.set(id, novo);
  }
  const itens = [...porId.values()];
  // Fruta, talho e peixe ao peso só existem no histórico de cada pesquisa.
  const nomes = new Set(itens.map((i) => nomeBusca(i.nome)));
  for (const l of [...historico].sort((x, y) => (x.dia < y.dia ? 1 : x.dia > y.dia ? -1 : 0))) {
    const chave = nomeBusca(l.produto);
    if (l.unidade !== "kg" || !(Number(l.preco) > 0) || Number(l.preco) !== Number(l.valor) || !chave || nomes.has(chave)) continue;
    nomes.add(chave);
    itens.push({
      id: `guardado:${chave}`, nome: l.produto, marca: null, quantidade: null, aoPeso: true,
      preco: Number(l.preco), precoAntigo: null, precoUnidade: Number(l.valor), unidade: "kg", url: null, imagem: null, vistoEm: String(l.dia),
    });
  }
  return itens;
}

/* Um talão só acrescenta se for mais recente do que os preços guardados, ou se não houver nenhum. */
export function juntarTaloes(guardados, taloes) {
  const ultimo = guardados.reduce((m, p) => (p.vistoEm > m ? p.vistoEm : m), "");
  return [...guardados, ...taloes.filter((t) => t.dataTalao && t.dataTalao > ultimo).map((t) => ({ ...t, vistoEm: t.dataTalao }))];
}

async function lerGuardados(admin, loja, q) {
  const desde = diaAntes(DIAS_GUARDADO);
  const termos = termosBusca(q);
  if (!termos.length) return [];
  const filtrar = (p, nome = "nome", dia = "ultimo_dia") => termos.reduce((x, t) => x.filter(nome, "imatch", regexSemAcentos(t)), p.eq("loja", loja).gte(dia, desde)).order(dia, { ascending: false }).limit(200);
  const [e, m, h] = await Promise.all([
    filtrar(admin.from("produtos_embalagem").select("produto_id, nome, qtd, unidade, preco, ultimo_dia")),
    filtrar(admin.from("produtos_marca").select("produto_id, nome, marca, qtd, unidade, preco, url, imagem, ultimo_dia")),
    filtrar(admin.from("precos_supermercado_historico").select("dia, preco, valor, unidade, produto").eq("unidade", "kg"), "produto", "dia"),
  ]);
  const erro = e.error || m.error || h.error;
  if (erro) throw new Error(`preços guardados: ${erro.message}`);
  return juntarGuardados({ embalagens: e.data, marcas: m.data, historico: h.data });
}

async function pesquisarGuardados(loja, q) {
  const admin = getSupabaseAdmin();
  if (!admin) throw new Error("preços guardados: sem ligação à base de dados");
  const [guardados, taloes] = await Promise.all([lerGuardados(admin, loja.id, q), pesquisarTaloes(loja.id, q).catch(() => [])]);
  const itens = juntarTaloes(guardados, taloes);
  if (!itens.length) {
    // Não há este artigo, ou já caducou tudo? No segundo caso a loja falhou.
    const { data } = await admin.from("produtos_embalagem").select("produto_id").eq("loja", loja.id).gte("ultimo_dia", diaAntes(DIAS_GUARDADO)).limit(1);
    if (!data?.length) throw new Error("sem preços recentes");
  }
  return itens;
}

/*
 * A loja ao vivo, com os preços guardados como reserva.
 *
 * Quando o site recusa um pedido (403/429), não se insiste: durante
 * PAUSA_RECUSA_MS não se lhe pede mais nada nesta instância. A resposta de
 * reserva traz `guardados = true` e cada produto o seu `vistoEm`.
 *
 *   pesquisar  ao vivo e, se falhar, o que está guardado (Comparar preços)
 *   hoje       só ao vivo: falha em vez de dar preços velhos (histórico,
 *              alertas, cabazes)
 *   aoVivo     a loja sem pausa, para a verificação diária
 */
export const PAUSA_RECUSA_MS = 6 * 3600000;
export function comReserva(loja, { guardados = (q) => pesquisarGuardados(loja, q), agora = Date.now } = {}) {
  let recusadoAte = 0;
  const hoje = {
    ...loja,
    async pesquisar(q) {
      if (agora() < recusadoAte) throw new Error("o site recusou pedidos há pouco");
      try {
        return await loja.pesquisar(q);
      } catch (e) {
        if (/HTTP (403|429)/.test(e?.message || "")) recusadoAte = agora() + PAUSA_RECUSA_MS;
        throw e;
      }
    },
  };
  return {
    id: loja.id, nome: loja.nome, aoVivo: loja, hoje,
    async pesquisar(q) {
      try {
        return await hoje.pesquisar(q);
      } catch (e) {
        const itens = await guardados(q).catch(() => { throw e; });
        return Object.assign(itens, { guardados: true });
      }
    },
  };
}
