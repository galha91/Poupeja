import { PRAZOS_EURIBOR, lerSerieBce } from "./seoEuribor";

/*
 * Séries mensais da Euribor (24 meses) do Data Portal do BCE, para as
 * páginas públicas. Só servidor; cache em memória de 6 horas (o valor
 * muda uma vez por mês).
 *
 * 21/12/2026: o BCE às vezes demora mais de 8 s (9 falhas desde outubro, as
 * três taxas ao mesmo tempo) e as páginas regeneravam-se SEM taxas,
 * trocando a página boa por uma vazia durante 10 minutos. Agora:
 * - cada taxa tenta outra vez uma vez antes de desistir;
 * - se mesmo assim falhar tudo, devolve as últimas séries boas desta
 *   instância (mesmo velhas) em vez de vazias;
 * - e sem séries nenhumas, `exigirSeries` faz a regeneração falhar, e o
 *   Next continua a servir a última página boa e tenta de novo no pedido
 *   seguinte (só no build é que se aceita uma página sem dados).
 */
const TTL_MS = 6 * 60 * 60 * 1000;
// Endereço do Data Portal; BCE_API só existe para testes locais.
const BASE = process.env.BCE_API || "https://data-api.ecb.europa.eu";
const ESPERA_ANTES_DE_REPETIR_MS = Number(process.env.BCE_ESPERA_MS ?? 1500);
let memoria = null;

async function lerPrazo(p) {
  const url = `${BASE}/service/data/FM/M.U2.EUR.RT.MM.${p.codigo}.HSTA?lastNObservations=24&format=jsondata`;
  const r = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`BCE respondeu ${r.status}`);
  return lerSerieBce(await r.json());
}

export async function seriesEuribor() {
  if (memoria && Date.now() - memoria.em < TTL_MS) return memoria.series;
  const series = {};
  await Promise.all(PRAZOS_EURIBOR.map(async (p) => {
    for (let tentativa = 1; tentativa <= 2; tentativa++) {
      try {
        series[p.id] = await lerPrazo(p);
        return;
      } catch (e) {
        console.error(`euribor ${p.id} (tentativa ${tentativa}):`, e.message);
        if (tentativa === 1) await new Promise((r) => setTimeout(r, ESPERA_ANTES_DE_REPETIR_MS));
      }
    }
    series[p.id] = [];
  }));
  if (Object.values(series).some((s) => s.length)) {
    // Um prazo que falhou fica com o valor guardado, se houver.
    for (const p of PRAZOS_EURIBOR) if (!series[p.id]?.length && memoria?.series?.[p.id]?.length) series[p.id] = memoria.series[p.id];
    memoria = { em: Date.now(), series };
    return series;
  }
  // O BCE não respondeu a nada: melhor as últimas séries boas do que nenhuma.
  return memoria?.series || series;
}

/*
 * Para o getStaticProps: sem nenhuma série, falha (e o Next mantém a última
 * página boa), exceto no build, onde falhar partia o deploy.
 */
export function exigirSeries(series) {
  if (Object.values(series || {}).some((s) => s?.length)) return series;
  if (process.env.NEXT_PHASE === "phase-production-build") return series;
  throw new Error("Euribor: o BCE não respondeu; fica a última página boa.");
}
