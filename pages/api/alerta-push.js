import { getSupabaseAdmin } from "../../lib/supabaseAdmin";
import { origemValida, excedeuLimite } from "../../lib/protecao-api";
import { subscricaoPushValida } from "../../lib/pushSubscricao";
import { validarAlertaPush, MAX_ALERTAS_POR_EMAIL } from "../../lib/alertasEmail";

/*
 * Alertas de preço por notificação, sem conta (convidados).
 *   POST   { subscription, alertas: [{ q, tipo, unidade, modo, valorAtual, promo, alvo }], convidado }
 *          cria ou atualiza um alerta por pesquisa → { guardados }
 *   DELETE { endpoint, q }  cancela o alerta dessa pesquisa neste aparelho
 *
 * O endpoint da subscrição é o identificador: é um URL longo e aleatório que
 * só o browser deste aparelho conhece. O cron-alertas-email verifica estes
 * alertas uma vez por dia, como os de email, e manda uma notificação.
 * Entre convidados, quem vigia um artigo volta 7x mais (30% contra 4%).
 */
const MAX_POR_PEDIDO = 10;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST" && req.method !== "DELETE") return res.status(405).json({ erro: "Método não suportado." });
  if (!origemValida(req)) return res.status(403).json({ erro: "Origem não autorizada." });
  if (excedeuLimite(req, "alerta-push", 15, 10 * 60_000)) return res.status(429).json({ erro: "Demasiados pedidos. Tenta daqui a pouco." });
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ erro: "Serviço indisponível. Tenta mais tarde." });

  if (req.method === "DELETE") {
    const { endpoint, q } = req.body || {};
    if (typeof endpoint !== "string" || endpoint.length > 1000 || typeof q !== "string") return res.status(400).end();
    await admin.from("alertas_push").update({ cancelado_em: new Date().toISOString() })
      .eq("endpoint", endpoint).eq("q", q.trim().toLowerCase().slice(0, 80)).is("cancelado_em", null);
    return res.status(204).end();
  }

  const { subscription, alertas, convidado } = req.body || {};
  if (!subscricaoPushValida(subscription)) return res.status(400).json({ erro: "Subscrição inválida." });
  if (!Array.isArray(alertas) || !alertas.length || alertas.length > MAX_POR_PEDIDO) return res.status(400).json({ erro: "Pedido inválido." });
  const endpoint = subscription.endpoint;
  const convidadoId = typeof convidado === "string" && UUID.test(convidado) ? convidado : null;

  const validos = [];
  for (const a of alertas) {
    const { erro, alerta } = validarAlertaPush(a);
    if (erro) return res.status(400).json({ erro });
    validos.push({ ...alerta, convidado_id: convidadoId });
  }

  const { data: ativos } = await admin.from("alertas_push").select("id, q").eq("endpoint", endpoint).is("cancelado_em", null);
  const porQ = Object.fromEntries((ativos || []).map((a) => [a.q, a.id]));
  let total = (ativos || []).length;
  let guardados = 0;
  for (const a of validos) {
    if (porQ[a.q]) {
      const { convidado_id, ...mudar } = a;
      const { error } = await admin.from("alertas_push").update({ ...mudar, subscription, ultimo_aviso: null }).eq("id", porQ[a.q]);
      if (!error) guardados++;
      continue;
    }
    if (total >= MAX_ALERTAS_POR_EMAIL) break;
    const { error } = await admin.from("alertas_push").insert({ ...a, endpoint, subscription });
    if (error) { console.error("alerta-push:", error.message); continue; }
    total++; guardados++;
  }
  if (!guardados) return res.status(400).json({ erro: `Já tens ${MAX_ALERTAS_POR_EMAIL} artigos a vigiar neste aparelho.` });

  return res.status(200).json({ guardados });
}
