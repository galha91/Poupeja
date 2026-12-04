/*
 * Envia um email pelo Resend e FALHA quando o envio falha.
 *
 * O SDK do Resend não lança erro quando a API recusa o email (chave
 * inválida, domínio por verificar, rate limit): devolve { data, error } e
 * segue. Com `await resend.emails.send(...)` sozinho, um envio recusado
 * passava por bem-sucedido — o email semanal contava-o como "enviado" e o
 * log não dizia nada. Assim, quem chama continua a usar try/catch como
 * sempre, e o catch passa a apanhar também as recusas da API.
 */
export async function enviarEmail(resend, mensagem) {
  const { data, error } = await resend.emails.send(mensagem);
  if (error) {
    const e = new Error(`Resend recusou o email: ${error.name ?? "erro"} — ${error.message ?? ""}`.trim());
    e.resend = error;
    throw e;
  }
  await contarEnviados(tipoDe(mensagem));
  return data;
}

/*
 * Cada email leva a etiqueta "tipo" (folhetos, combustivel, alerta_preco…).
 * O Resend devolve-a nos eventos (entregue, aberto, devolvido…) e o /admin
 * junta tudo por tipo. Aqui conta-se o envio (metricas_dia, tipo "email").
 */
export const etiqueta = (tipo) => [{ name: "tipo", value: tipo }];
export const tipoDe = (mensagem) => mensagem?.tags?.find((t) => t.name === "tipo")?.value || "outro";

export async function contarEnviados(tipo, n = 1) {
  try {
    const { getSupabaseAdmin } = await import("./supabaseAdmin");
    const admin = getSupabaseAdmin();
    if (!admin || n < 1) return;
    await admin.rpc("registar_metricas", { p_itens: Array.from({ length: n }, () => ({ tipo: "email", chave: "enviado", detalhe: tipo, valor: 0, bom: false })) });
  } catch (_) {}
}

/*
 * Envia muitos emails em lotes de 100 (API batch do Resend). Um a um, o
 * resumo semanal passou os 60 s da função na Vercel (30 nov): foi cortado a
 * meio, sem ficar registado. Em modo "permissive", um endereço inválido não
 * faz o Resend recusar o lote inteiro.
 */
export const TAMANHO_LOTE = 100;

export async function enviarEmLotes(resend, mensagens, { pausaMs = 600, contar = contarEnviados } = {}) {
  let enviados = 0, falhas = 0;
  for (let i = 0; i < mensagens.length; i += TAMANHO_LOTE) {
    if (i) await new Promise((r) => setTimeout(r, pausaMs));
    const lote = mensagens.slice(i, i + TAMANHO_LOTE);
    try {
      const { data, error } = await resend.batch.send(lote, { batchValidation: "permissive" });
      if (error) throw new Error(`${error.name ?? "erro"} — ${error.message ?? ""}`);
      const recusados = new Set((data?.errors || []).map((e) => e.index));
      const porTipo = {};
      lote.forEach((m, j) => { if (!recusados.has(j)) porTipo[tipoDe(m)] = (porTipo[tipoDe(m)] || 0) + 1; });
      enviados += lote.length - recusados.size;
      falhas += recusados.size;
      for (const [tipo, n] of Object.entries(porTipo)) await contar(tipo, n);
    } catch (e) {
      falhas += lote.length;
      console.error("enviarEmLotes: lote recusado:", e?.message);
    }
  }
  return { enviados, falhas };
}
