/* A chave pública das notificações: conversão e comparação (sem browser, para testar). */
export function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const raw = atob((base64String + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

/*
 * A subscrição foi feita com esta chave? Um browser que não diz a chave conta
 * como igual: trocar às cegas repetia-se a cada visita.
 */
export function mesmaChave(sub, publica) {
  if (!sub) return false;
  const chave = sub.options?.applicationServerKey;
  if (!chave) return true;
  const a = new Uint8Array(chave), b = urlBase64ToUint8Array(publica);
  return a.length === b.length && a.every((x, i) => x === b[i]);
}
