import { getSupabaseAdmin } from "./supabaseAdmin.js";

/*
 * Taxa de sucesso da importação de receitas por origem (tiktok, instagram,
 * youtube, site, foto, texto): uma linha por dia/origem/resultado na tabela
 * receitas_importacoes (RPC registar_importacao). As páginas do TikTok e do
 * Instagram mudam sem aviso; isto é o que diz no /admin que partiram.
 * Nunca atrasa a resposta mais de PRAZO_MS nem falha o pedido.
 */
const PRAZO_MS = 800;

export const RESULTADOS = ["ok", "sem_receita", "falhou"];

export function resultadoDe(status, corpo) {
  if (corpo?.receita) return "ok";
  if (status >= 500) return "falhou";
  return "sem_receita";
}

export async function registarImportacao(fonte, resultado, ms) {
  const admin = getSupabaseAdmin();
  if (!admin) return;
  const pedido = admin.rpc("registar_importacao", { p_fonte: fonte, p_resultado: resultado, p_ms: Math.round(ms) }).then(() => {}, () => {});
  await Promise.race([pedido, new Promise((ok) => setTimeout(ok, PRAZO_MS))]);
}

/* Para o /admin e o aviso por email: por origem, os últimos `dias`. */
export function resumirImportacoes(linhas) {
  const porFonte = {};
  for (const l of linhas || []) {
    const f = (porFonte[l.fonte] ||= { fonte: l.fonte, total: 0, ok: 0, ms: 0 });
    f.total += l.total;
    if (l.resultado === "ok") { f.ok += l.total; f.ms += Number(l.ms_total) || 0; }
  }
  return Object.values(porFonte)
    .map((f) => ({ ...f, taxa: f.total ? f.ok / f.total : null, msMedio: f.ok ? Math.round(f.ms / f.ok) : null }))
    .sort((a, b) => b.total - a.total);
}

/* As origens que estão a falhar: pelo menos `minimo` tentativas e menos de `limite` com receita. */
export function origensEmFalha(resumo, { minimo = 10, limite = 0.6 } = {}) {
  return resumo.filter((f) => f.total >= minimo && f.taxa < limite);
}
