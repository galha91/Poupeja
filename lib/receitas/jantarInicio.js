/*
 * O jantar do Início, do lado do browser. Sem o motor das receitas: esse é
 * grande e a lista dos próximos dias já vem escolhida do servidor
 * (lib/receitas/jantarDoDia, no getStaticProps).
 */

/** Data em Lisboa, "2026-12-23". */
export const diaLisboa = (agora = new Date()) => agora.toLocaleDateString("sv-SE", { timeZone: "Europe/Lisbon" });

/*
 * Os 3 jantares a mostrar. É o browser que escolhe o dia de hoje: uma página
 * em cache (ISR) nunca fica no prato de ontem. `salto` é o "Outra ideia".
 */
export function jantaresDe(lista, { dia = diaLisboa(), salto = 0 } = {}) {
  if (!lista?.length) return [];
  const i = Math.max(0, lista.findIndex((x) => x.dia === dia));
  return Array.from({ length: Math.min(3, lista.length) }, (_, n) => lista[(i + salto + n) % lista.length]);
}

/* "Hoje" → "Ver a minha semana": o Início deixa aqui os pratos do cartão. */
export const SS_JANTARES = "poupeja_jantares_inicio";
