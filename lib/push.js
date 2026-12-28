import { supabase } from "./supabase";
import { VAPID_PUBLICA } from "./vapidPublica.js";
import { mesmaChave, urlBase64ToUint8Array } from "./chavePush.js";

/*
 * Notificações push fora das Definições — o alerta de preço precisa delas
 * e pede-as no momento em que faz sentido (ao criar o alerta), em vez de
 * obrigar a ir às Definições primeiro. Mesma subscrição, mesmo endpoint.
 */

/*
 * A subscrição deste browser, feita com a chave atual. A chave mudou a 28 de
 * dezembro de 2026: uma subscrição antiga já não recebe nada, por isso é
 * trocada aqui, sem voltar a pedir autorização.
 */
export async function subscricaoAtual(reg) {
  const sub = await reg.pushManager.getSubscription();
  if (sub && mesmaChave(sub, VAPID_PUBLICA)) return sub;
  if (sub) {
    await guardarSubscricao(sub, "DELETE").catch(() => {});
    await sub.unsubscribe();
  }
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLICA) });
}

/** "ativo" | "inativo" | "bloqueado" | "sem-suporte" */
export async function estadoPush() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) return "sem-suporte";
  if (Notification.permission === "denied") return "bloqueado";
  try {
    const reg = await navigator.serviceWorker.ready;
    return mesmaChave(await reg.pushManager.getSubscription(), VAPID_PUBLICA) ? "ativo" : "inativo";
  } catch {
    return "inativo";
  }
}

/** Pede autorização e regista a subscrição na conta. Devolve o novo estado. */
export async function ativarPush() {
  if ((await estadoPush()) === "sem-suporte") return "sem-suporte";
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return "bloqueado";
  const reg = await navigator.serviceWorker.ready;
  await guardarSubscricao(await subscricaoAtual(reg));
  return "ativo";
}

/*
 * Envia a subscrição ao servidor: com sessão fica na conta; sem sessão
 * (convidado) fica sem dono e recebe só os avisos gerais.
 */
export async function guardarSubscricao(sub, metodo = "POST") {
  let token = null;
  try { token = (await supabase.auth.getSession()).data.session?.access_token || null; } catch {}
  await fetch("/api/push-subscribe", {
    method: metodo,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(metodo === "DELETE" ? { endpoint: sub.endpoint } : { subscription: sub }),
  });
}

/*
 * O aviso por notificação é personalizado e só existe para contas (o cron
 * percorre as subscrições com user_id). Sem conta, não vale a pena pedir
 * autorização: o aviso aparece dentro da app.
 */
export async function temConta() {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    return !!session?.access_token;
  } catch {
    return false;
  }
}
