import { Resend } from "resend";
import { enviarEmail, etiqueta } from "../../lib/enviarEmail";
import { bearerValido } from "../../lib/seguranca";
import { getSupabaseAdmin } from "../../lib/supabaseAdmin";
import { garantirWebhook } from "../../lib/resendWebhook";
import { trafegoProprio, metricas } from "../../lib/adminDados";
import { comRegisto } from "../../lib/cronRegisto";
import { avaliarConsumo } from "../../lib/consumoSupabase";
import { resumirImportacoes, origensEmFalha } from "../../lib/receitasImportacoes";

/*
 * Avisos do /admin por email (Vercel Cron, todos os dias de manhã).
 *
 * Só escreve se alguma coisa parece partida: o contador de visitas ou o de
 * métricas parou, os erros dispararam, o tráfego do Supabase se aproxima do
 * limite grátis, ou uma origem de receitas deixou de dar receita. Os preços
 * das lojas já têm o seu próprio aviso (cron-saude-precos).
 *
 * O resumo semanal de segunda-feira saiu a pedido do Ricardo (21 dez 2026):
 * não era preciso e gastava um dos envios diários do Resend, que chocava com
 * o email do combustível.
 */

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Coisas partidas, comparando ontem com a média dos 7 dias antes.
function detetarAlertas({ trafego, metr }) {
  const alertas = [];
  const ontemEMedia = (serie) => {
    if (!serie || serie.length < 9) return null;
    const ontem = serie[serie.length - 2].n;
    const antes = serie.slice(-9, -2);
    return { ontem, media: antes.reduce((s, d) => s + d.n, 0) / antes.length };
  };
  const vis = ontemEMedia(trafego?.serie?.map(s => ({ n: s.visitantes })));
  if (vis && vis.ontem === 0 && vis.media >= 5) alertas.push("O contador de visitas registou 0 visitantes ontem (a média era " + Math.round(vis.media) + "). Pode ter parado.");
  const ev = ontemEMedia(metr?.eventosDia);
  if (ev && ev.ontem === 0 && ev.media >= 20) alertas.push("Não chegou nenhuma métrica de uso ontem (média " + Math.round(ev.media) + "). Confirma /api/metrica.");
  const er = ontemEMedia(metr?.erros?.porDia);
  if (er && er.ontem >= 10 && er.ontem > 3 * er.media) alertas.push(`Os erros no browser dispararam: ${er.ontem} ontem (média ${er.media.toFixed(1)}). O mais comum: ${metr.erros.lista[0]?.mensagem || "—"}.`);
  return alertas;
}

async function handler(req, res) {
  if (!bearerValido(req.headers.authorization, process.env.CRON_SECRET)) {
    return res.status(401).json({ erro: "Não autorizado." });
  }
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ erro: "Sem Supabase." });

  const seguro = (p) => p.catch(() => null);
  const [trafego, metr] = await Promise.all([seguro(trafegoProprio(admin, 7)), seguro(metricas(admin, 7))]);
  const alertas = detetarAlertas({ trafego, metr });
  // Tráfego do Supabase (lib/consumoSupabase): aviso antes de passar o plano grátis.
  try {
    const ontem = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
    const desde = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
    const { data } = await admin.from("consumo_supabase").select("dia, tabela, bytes").gte("dia", desde);
    alertas.push(...avaliarConsumo(data, ontem));
  } catch (_) {}
  // Importar receitas: uma origem (TikTok, Instagram…) que deixou de dar receita.
  try {
    const ontem = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
    const { data } = await admin.from("receitas_importacoes").select("fonte, resultado, total, ms_total").eq("dia", ontem);
    for (const f of origensEmFalha(resumirImportacoes(data))) {
      alertas.push(`Importar receitas do ${f.fonte}: só ${f.ok} de ${f.total} deram receita ontem (${Math.round(f.taxa * 100)}%). A página pode ter mudado.`);
    }
  } catch (_) {}
  await garantirWebhook(admin).catch(() => null); // estatísticas dos emails (uma vez)

  if (!alertas.length) return res.status(200).json({ enviado: false, alertas });
  if (!process.env.RESEND_API_KEY) return res.status(200).json({ enviado: false, alertas, motivo: "Sem RESEND_API_KEY." });

  const base = process.env.NEXT_PUBLIC_URL || "https://xn--poupej-uta.com";
  const para = process.env.ADMIN_EMAIL_RESUMO || process.env.ADMIN_EMAIL || "ricardogalha1@hotmail.com";
  const mensagem = {
    subject: `⚠️ PoupeJá: ${alertas.length === 1 ? "uma coisa parece partida" : `${alertas.length} coisas parecem partidas`}`,
    html: `<div style="font-family:'Segoe UI',Arial,sans-serif;font-size:14px;color:#14231c;">${alertas.map(a => `<p>${esc(a)}</p>`).join("")}<p><a href="${base}/admin" style="color:#0b6b4f;">Abrir o painel →</a></p></div>`,
  };
  try {
    await enviarEmail(new Resend(process.env.RESEND_API_KEY), { tags: etiqueta("admin"), from: "PoupeJá <noreply@xn--poupej-uta.com>", to: para, ...mensagem });
    return res.status(200).json({ enviado: true, alertas });
  } catch (e) {
    console.error("cron-resumo-admin:", e?.message);
    return res.status(500).json({ enviado: false, erro: e?.message });
  }
}

// Cada execução fica registada para o /admin (Qualidade → Tarefas automáticas).
export default comRegisto("cron-resumo-admin", handler);
