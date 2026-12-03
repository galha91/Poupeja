/*
 * Snapshot durável dos preços da DGEG.
 *
 * O problema que isto resolve: a cache dos preços vivia dentro de cada
 * instância serverless. Uma instância fria não tinha nada, e se a DGEG
 * estivesse em baixo nesse instante o utilizador não via preço nenhum —
 * mesmo que os dados estivessem bons cinco minutos antes, noutra instância.
 * A frescura passava a depender do tráfego e da sorte.
 *
 * Agora há uma linha no Supabase, reescrita uma vez por dia pelo cron. Quem
 * serve páginas lê daí; a DGEG ao vivo é só a rede de recurso para o caso
 * de ainda não haver snapshot nenhum.
 *
 * O snapshot carrega sempre a SUA data — nunca a de quem o leu.
 */
import { getSupabaseAdmin } from "./supabaseAdmin";
import { todosOsPostos, normalizarPosto, postoUtilizavel, VALIDADE_PRECOS, semPrecosAbsurdos } from "./dgeg";
import { resumoDiario } from "./combustivelSemana";
import { segundosCacheCombustivel } from "./cacheCombustivel";

/* O mesmo prazo do resto — definido uma vez em lib/dgeg.js. */
export const VALIDADE_SNAPSHOT = VALIDADE_PRECOS;

/*
 * Idade a partir da qual convém alguém ser avisado de que isto encravou.
 *
 * Tem de ser maior do que um ciclo do cron, senão deixa de distinguir o
 * que foi feito para distinguir. Com a actualização de hora a hora, uma
 * falha isolada deixava o snapshot com ~1h e não valia um email; só seis
 * horas seguidas a falhar valiam. Agora que a actualização é diária
 * (o plano Hobby do Vercel não deixa mais do que isso), uma falha isolada
 * deixa o snapshot com ~24h — com o limite nas 6h, o PRIMEIRO falhanço
 * mandava email, todos os dias, e o aviso deixava de querer dizer nada.
 *
 * 30h é pouco mais do que um ciclo: um dia falhado não é notícia, dois
 * seguidos são.
 */
export const IDADE_PREOCUPANTE = 30 * 60 * 60 * 1000;

// Em memória o mesmo tempo que as páginas ficam em cache (lib/cacheCombustivel).
let memoria = null; // { snapshot, ts, expira }

/*
 * Guardamos os postos já normalizados e filtrados — só o que as páginas
 * mostram. Poupa uns megabytes e evita repetir a filtragem a cada leitura.
 */
function paraGuardar(postos) {
  return postos.map(p => ({
    i: p.id, n: p.nome, ma: p.marca, mu: p.municipio, di: p.distrito,
    t: p.tipoLabel, p: p.preco, la: p.lat, lo: p.lon, dp: p.dataPreco,
  }));
}

/*
 * Os postos também vão comprimidos (gzip em base64, coluna postos_gz): são
 * ~11 500 e o JSON tem 2,1 MB, lido por cada instância da Vercel. Comprimido
 * fica 4 a 5 vezes mais pequeno, o que conta para o tráfego de saída do
 * Supabase (5,5 GB/mês no plano grátis). A coluna postos fica como recurso.
 */
// zlib carregado só quando é preciso (este módulo também chega ao bundle do
// browser por causa de constantes partilhadas; lá nunca corre).
export async function comprimirPostos(linhas) {
  const { gzipSync } = await import("zlib");
  return gzipSync(Buffer.from(JSON.stringify(linhas))).toString("base64");
}

export async function descomprimirPostos(b64) {
  const { gunzipSync } = await import("zlib");
  return JSON.parse(gunzipSync(Buffer.from(b64, "base64")).toString("utf8"));
}

function daGuardado(linhas) {
  return (linhas || []).map(l => ({
    id: l.i, nome: l.n, marca: l.ma, municipio: l.mu, distrito: l.di,
    tipoLabel: l.t, preco: l.p, lat: l.la, lon: l.lo, dataPreco: l.dp,
  }));
}

/* Lê o último snapshot guardado. null se não houver, ou se for velho demais. */
export async function lerSnapshot() {
  const agora = Date.now();
  if (memoria && agora < memoria.expira) return memoria.snapshot;

  const sb = getSupabaseAdmin();
  if (!sb) return null;

  // Primeiro a versão comprimida; só se ainda não existir, a coluna antiga.
  const { data, error } = await sb
    .from("precos_dgeg")
    .select("postos_gz, n_postos, obtido_em, data_preco")
    .eq("id", "dgeg")
    .maybeSingle();

  if (error || !data) return null;

  let linhas = null;
  if (data.postos_gz) {
    try { linhas = await descomprimirPostos(data.postos_gz); } catch { linhas = null; }
  }
  if (!linhas) {
    const antigo = await sb.from("precos_dgeg").select("postos").eq("id", "dgeg").maybeSingle();
    linhas = antigo.data?.postos || null;
  }
  if (!linhas) return null;

  const obtidoEm = new Date(data.obtido_em).getTime();
  if (!Number.isFinite(obtidoEm)) return null;
  if (agora - obtidoEm > VALIDADE_SNAPSHOT) return null; // velho demais para servir

  const snapshot = {
    postos: daGuardado(linhas),
    obtidoEm,
    dataPreco: data.data_preco ? new Date(data.data_preco).getTime() : null,
    origem: "snapshot",
  };
  memoria = { snapshot, ts: agora, expira: agora + segundosCacheCombustivel(new Date(agora)) * 1000 };
  return snapshot;
}

/*
 * Vai à DGEG e guarda o resultado. Só escreve se trouxer postos: um
 * snapshot bom nunca é substituído por uma falha — é precisamente nessas
 * horas que ele faz falta.
 */
export async function atualizarSnapshot() {
  // forcar: ignora a cache em memória desta instância. O cron existe para
  // trazer dados novos — reescrever o snapshot com o que já cá estava seria
  // dar-lhe uma data nova sem lhe dar preços novos.
  const cru = await todosOsPostos({ forcar: true });
  const postos = cru.postos.map(normalizarPosto).filter(postoUtilizavel);

  if (!postos.length) {
    return { ok: false, motivo: "a DGEG não devolveu postos — snapshot anterior mantido", nPostos: 0 };
  }

  const sb = getSupabaseAdmin();
  if (!sb) return { ok: false, motivo: "SUPABASE_SERVICE_ROLE_KEY em falta", nPostos: postos.length };

  const datas = postos.map(p => p.dataPreco).filter(Boolean);
  const obtidoEm = cru.obtidoEm ?? Date.now();

  const guardados = paraGuardar(postos);
  const { error } = await sb.from("precos_dgeg").upsert({
    id: "dgeg",
    postos: guardados,
    postos_gz: await comprimirPostos(guardados),
    n_postos: postos.length,
    obtido_em: new Date(obtidoEm).toISOString(),
    data_preco: datas.length ? new Date(Math.max(...datas)).toISOString() : null,
    atualizado_em: new Date().toISOString(),
  });

  if (error) return { ok: false, motivo: `Supabase: ${error.message}`, nPostos: postos.length };

  memoria = null; // a próxima leitura vai buscar o novo

  // Resumo do dia para "Combustíveis esta semana". É um extra: se falhar
  // (ex.: a tabela ainda não existe), o snapshot já está guardado na mesma.
  const resumo = await guardarResumoDiario(sb, postos, obtidoEm).catch(e => ({ ok: false, motivo: e.message }));
  if (!resumo.ok) console.warn("precosSnapshot: resumo diário não guardado —", resumo.motivo);
  return {
    ok: true,
    nPostos: postos.length,
    obtidoEm,
    dataPreco: datas.length ? Math.max(...datas) : null,
    parcial: cru.stale, // algum distrito veio de cache em vez de fresco
  };
}

/*
 * Resumo do dia (lib/combustivelSemana) na tabela precos_dgeg_diario. O
 * dia é o de Lisboa no momento da consulta. Os preços impossíveis saem
 * antes, tal como na leitura do snapshot.
 */
async function guardarResumoDiario(sb, postos, obtidoEm) {
  const dia = new Date(obtidoEm).toLocaleDateString("sv-SE", { timeZone: "Europe/Lisbon" }); // AAAA-MM-DD
  const linhas = resumoDiario(semPrecosAbsurdos(postos).postos, dia);
  if (!linhas.length) return { ok: false, motivo: "sem linhas" };
  const { error } = await sb.from("precos_dgeg_diario").upsert(
    linhas.map(l => ({ ...l, atualizado_em: new Date().toISOString() })),
    { onConflict: "dia,tipo,escopo,chave" },
  );
  return error ? { ok: false, motivo: error.message } : { ok: true, n: linhas.length };
}

const COLUNAS = "dia, tipo, escopo, chave, nome, media, minimo, n";
const comNumeros = (data) => (data || []).map(l => ({ ...l, media: Number(l.media), minimo: Number(l.minimo) }));
const desdeHa = (dias) => new Date(Date.now() - dias * 86400000).toISOString().slice(0, 10);

/* País e marcas dos últimos `dias` dias (variação semanal). [] se não houver. */
export async function lerResumosDiarios(dias = 10) {
  const sb = getSupabaseAdmin();
  if (!sb) return [];
  const { data, error } = await sb.from("precos_dgeg_diario")
    .select(COLUNAS).in("escopo", ["pais", "marca"]).gte("dia", desdeHa(dias))
    .order("dia", { ascending: true }).limit(5000);
  if (error) { console.warn("lerResumosDiarios:", error.message); return []; }
  return comNumeros(data);
}

/* Médias diárias do país do gasóleo e da gasolina 95 (imagem da semana): ~20 linhas. */
export async function lerMediasPais(dias = 10) {
  const sb = getSupabaseAdmin();
  if (!sb) return [];
  const { data, error } = await sb.from("precos_dgeg_diario")
    .select("dia, tipo, media").eq("escopo", "pais").in("tipo", ["Gasóleo", "Gasolina 95"]).gte("dia", desdeHa(dias))
    .order("dia", { ascending: true }).limit(60);
  if (error) { console.warn("lerMediasPais:", error.message); return []; }
  return (data || []).map(l => ({ ...l, media: Number(l.media) }));
}

/* Série de um distrito ou concelho (gráfico de 30 dias). [] se não houver. */
export async function lerSerie({ escopo, chave, tipo, dias = 30 }) {
  const sb = getSupabaseAdmin();
  if (!sb) return [];
  const { data, error } = await sb.from("precos_dgeg_diario")
    .select(COLUNAS).eq("escopo", escopo).eq("chave", chave).eq("tipo", tipo).gte("dia", desdeHa(dias))
    .order("dia", { ascending: true }).limit(400);
  if (error) { console.warn("lerSerie:", error.message); return []; }
  return comNumeros(data).map(l => ({ dia: l.dia, media: l.media, minimo: l.minimo }));
}

/* Idade do snapshot, para vigilância. */
export async function idadeSnapshot() {
  const sb = getSupabaseAdmin();
  if (!sb) return null;
  const { data, error } = await sb
    .from("precos_dgeg").select("obtido_em, n_postos").eq("id", "dgeg").maybeSingle();
  if (error || !data) return null;
  const obtidoEm = new Date(data.obtido_em).getTime();
  return { obtidoEm, nPostos: data.n_postos, idadeMs: Date.now() - obtidoEm };
}
