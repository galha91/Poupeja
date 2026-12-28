import webpush from "web-push";
import { VAPID_PUBLICA } from "./vapidPublica.js";

/*
 * Prepara o web-push. A chave privada vive só no Vault do Supabase
 * (`vapid_privada`, lida por uma função que só o service_role pode chamar) e
 * fica em memória nesta instância. Falha com erro se faltar: uma tarefa que
 * não envia nada tem de aparecer como falhada no /admin.
 */
let privada = null;
export async function prepararPush(admin) {
  if (!privada) {
    const { data, error } = await admin.rpc("vapid_privada");
    if (error || !data) throw new Error(`Chave das notificações indisponível: ${error?.message || "vazia"}`);
    privada = data;
  }
  webpush.setVapidDetails("mailto:poupeja.portugal@gmail.com", VAPID_PUBLICA, privada);
  return webpush;
}
