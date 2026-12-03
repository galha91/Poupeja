/*
 * Convite a instalar a app no momento certo: logo depois de uma poupança
 * concreta (a pessoa acabou de ver que o PoupeJá lhe poupa dinheiro).
 *
 * Regras, todas aqui para se poderem testar sem browser:
 *  - só em telemóvel (iOS ou Android) e só se ainda não estiver instalado;
 *  - só com uma poupança de pelo menos 0,50 €;
 *  - no máximo uma vez por semana (conta-se quando o convite aparece, não
 *    quando é aceite: quem o ignora não volta a vê-lo durante 7 dias);
 *  - a quem ainda não tem conta, o primeiro pedido nessa altura é o de criar
 *    conta (ver ResultadoLista). Dois pedidos seguidos diluem os dois, por
 *    isso o de instalar só aparece a partir da segunda lista guardada.
 */

export const LS_CONVITE_INSTALAR = "poupeja_convite_instalar";
export const EVENTO_PEDIR_INSTALAR = "poupeja:instalar";
export const POUPANCA_MINIMA = 0.5;
export const INTERVALO_MS = 7 * 24 * 3600 * 1000;

const MODOS_MOVEIS = ["ios", "android"];

export function devePedirInstalacao({ modo, valor, ultimo = 0, agora = Date.now(), convidado = false, listasGuardadas = 0 } = {}) {
  if (!MODOS_MOVEIS.includes(modo)) return false;
  if (!(valor >= POUPANCA_MINIMA)) return false;
  if (agora - ultimo < INTERVALO_MS) return false;
  if (convidado && listasGuardadas < 2) return false;
  return true;
}

/*
 * O modo de instalação (ios | android | instalado) é detetado em pages/index.js
 * (o evento beforeinstallprompt do Chrome chega uma só vez, cedo). Fica aqui
 * para o cartão, que está muitos níveis abaixo, o poder ler.
 */
export function registarModo(modo) {
  if (typeof window !== "undefined") window.__pjInstalarModo = modo || null;
}

export function modoAtual() {
  return typeof window !== "undefined" ? window.__pjInstalarModo || null : null;
}

export function lerUltimoConvite() {
  try { return parseInt(localStorage.getItem(LS_CONVITE_INSTALAR) || "0", 10) || 0; } catch { return 0; }
}

export function marcarConvite(agora = Date.now()) {
  try { localStorage.setItem(LS_CONVITE_INSTALAR, String(agora)); } catch {}
}

/* O cartão pede; quem tem o modal (pages/index.js) abre-o. */
export function pedirInstalar() {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EVENTO_PEDIR_INSTALAR));
}
