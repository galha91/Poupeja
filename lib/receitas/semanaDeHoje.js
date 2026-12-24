import { gerarPlano, receitaPorId, compativel, PREFS_PADRAO } from "./motor.js";

/*
 * A semana do botão "Ver a minha semana" (Início): os próximos jantares a
 * começar hoje, e não na segunda-feira que já passou. Os primeiros são os
 * que o cartão mostrou. `hoje`: 0 = segunda. Nenhum fica fixado: trocam-se
 * como os outros. Um prato que não sirva às preferências fica de fora.
 */
export function semanaDeHoje(ids, prefs = null, { hoje = (new Date().getDay() + 6) % 7, ...opcoes } = {}) {
  const base = { ...PREFS_PADRAO, ...(prefs || {}) };
  const servem = ids.filter((id) => receitaPorId(id) && compativel(receitaPorId(id), base)).slice(0, base.jantares);
  const plano = gerarPlano(base, { ...opcoes, fixas: Object.fromEntries(servem.map((id, i) => [i, id])) });
  return { ...plano, dias: plano.dias.map(({ fixa, ...d }) => ({ ...d, dia: (hoje + d.dia) % 7 })) };
}
