import { emailValido, normalizarEmail } from "./subscritores.js";
import { avaliarVigia } from "./alertas.js";

/*
 * Alertas de preço por email, para quem não tem conta (ou não quer
 * notificações). O convidado escreve o email no próprio alerta do
 * "Comparar preços"; o cron-alertas-email verifica uma vez por dia e manda
 * um email só quando algum alerta dispara. Funções puras, testadas em
 * tests/alertasEmail.test.mjs.
 */

export const MAX_ALERTAS_POR_EMAIL = 20;
export const SUPRESSAO_DIAS = 3; // o mesmo que as notificações (cron-avisos)
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UNIDADE = /^[a-zà-ú.]{1,12}$/i;

// Valida o pedido do browser. Devolve { erro } ou { alerta } pronto a gravar.
export function validarPedido(corpo) {
  const { email, q, alvo, unidade, modo, valorAtual, consentimento, convidado, tipo, promo } = corpo || {};
  if (consentimento !== true) return { erro: "Falta aceitar receber o aviso por email." };
  if (!emailValido(email)) return { erro: "Escreve um email válido." };
  const termo = typeof q === "string" ? q.trim().toLowerCase().slice(0, 80) : "";
  if (termo.length < 2) return { erro: "Pesquisa inválida." };
  // "aparecer": a pesquisa não deu nada; avisa-se (uma vez) quando houver preço.
  if (tipo === "aparecer") {
    return {
      alerta: {
        email: normalizarEmail(email), q: termo, tipo: "aparecer", alvo: null, referencia: 0, unidade: "embalagem",
        modo: "unidade", promo_na_criacao: false,
        convidado_id: typeof convidado === "string" && UUID.test(convidado) ? convidado : null,
      },
    };
  }
  if (typeof unidade !== "string" || !UNIDADE.test(unidade)) return { erro: "Unidade inválida." };
  const vigiar = tipo === "vigiar";
  const ref = Number(valorAtual);
  const a = Number(alvo);
  if (!(ref > 0 && ref < 10000)) return { erro: "Preço inválido." };
  if (!vigiar && !(a > 0 && a < 10000)) return { erro: "Preço alvo inválido." };
  return {
    alerta: {
      email: normalizarEmail(email),
      q: termo,
      tipo: vigiar ? "vigiar" : "alvo",
      alvo: vigiar ? null : Math.round(a * 100) / 100,
      referencia: Math.round(ref * 1000) / 1000,
      unidade,
      modo: modo === "embalagem" ? "embalagem" : "unidade",
      promo_na_criacao: !!promo,
      convidado_id: typeof convidado === "string" && UUID.test(convidado) ? convidado : null,
    },
  };
}

/*
 * O mesmo alerta, para o aviso por notificação (sem email): reutiliza a
 * validação acima com um email fictício e devolve o alerta sem ele.
 */
export function validarAlertaPush(dados) {
  const { erro, alerta } = validarPedido({ ...(dados || {}), email: "aviso@push.invalid", consentimento: true });
  if (erro) return { erro };
  const { email, ...resto } = alerta;
  return { alerta: resto };
}

const diasEntre = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);

/*
 * Decide se um alerta dispara hoje.
 * - alvo: o mais barato está ≤ alvo, e não se avisou nos últimos 3 dias.
 * - aparecer: a pesquisa passou a ter preço (avisa uma vez e fecha o alerta).
 * - vigiar: desceu face à referência ou entrou em promoção, uma vez por
 *   preço (as mesmas regras das notificações, em lib/alertas).
 * Devolve { avisar, motivo, registo } — registo é o novo ultimo_aviso a
 * gravar (ou null para limpar, undefined para manter).
 */
export function decidirAviso(alerta, atual, hojeISO) {
  // Pesquisa que não tinha resultado: avisa uma vez, quando passa a ter, e termina.
  if (alerta.tipo === "aparecer") {
    return atual ? { avisar: true, motivo: "apareceu", registo: { valor: atual.valor, dia: hojeISO }, terminar: true } : { avisar: false };
  }
  if (!atual || atual.unidade !== alerta.unidade) return { avisar: false };
  if (alerta.tipo === "vigiar") {
    const v = avaliarVigia({ referencia: Number(alerta.referencia), promoNaCriacao: alerta.promo_na_criacao }, atual, alerta.ultimo_aviso || undefined);
    if (v.avisar) return { avisar: true, motivo: v.motivo, registo: { valor: atual.valor, dia: hojeISO } };
    return { avisar: false, registo: v.limpar ? null : undefined };
  }
  if (!(Number(alerta.alvo) > 0) || atual.valor > Number(alerta.alvo)) return { avisar: false };
  const ultimo = alerta.ultimo_aviso?.dia;
  if (ultimo && diasEntre(ultimo, hojeISO) < SUPRESSAO_DIAS) return { avisar: false };
  return { avisar: true, motivo: "alvo", registo: { valor: atual.valor, dia: hojeISO } };
}
