/*
 * Os ecrãs que esta pessoa mais abre, para o Início os pôr à frente. Fica só
 * neste dispositivo: um número por ecrã, a valer metade ao fim de 30 dias,
 * para um hábito antigo dar lugar ao novo.
 */
const LS = "poupeja_usos";
const MEIA_VIDA = 30 * 86400000;

export const pesoAgora = (u, agora) => (u ? u.n * 0.5 ** (Math.max(0, agora - u.em) / MEIA_VIDA) : 0);

export function juntarUso(usos, id, agora = Date.now()) {
  return { ...usos, [id]: { n: Math.round((pesoAgora(usos?.[id], agora) + 1) * 1000) / 1000, em: agora } };
}
export function ordenarPorUso(ids, usos, agora = Date.now()) {
  return ids.map((id, i) => ({ id, i, p: pesoAgora(usos?.[id], agora) })).sort((a, b) => b.p - a.p || a.i - b.i).map((x) => x.id);
}
export function lerUsos() { try { return JSON.parse(localStorage.getItem(LS) || "{}") || {}; } catch { return {}; } }
export function registarUso(id) { try { localStorage.setItem(LS, JSON.stringify(juntarUso(lerUsos(), id))); } catch {} }
