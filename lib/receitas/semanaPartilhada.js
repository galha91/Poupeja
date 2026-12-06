/*
 * Partilhar a semana: o plano viaja no próprio link (?semana=id.id.id),
 * sem base de dados. Quem abre vê os jantares e pode usá-los como o seu
 * plano. Só vão os ids das receitas e o número de pessoas: nada de
 * preferências, restrições ou despensa (podem dizer algo sobre a saúde).
 */

import { receitaPorId, gerarPlano, PREFS_PADRAO } from "./motor.js";

export const PARAM_SEMANA = "semana";
const SEP = "."; // não é codificado nos links (o "~" saía "%7E")
const MAX_DIAS = 7;

/* Os jantares cozinhados em casa, por ordem dos dias. */
export function codificarSemana(plano) {
  const ids = (plano?.dias || []).filter((d) => d.id && !d.fora).map((d) => d.id).slice(0, MAX_DIAS);
  return ids.join(SEP);
}

/* Do texto do link para receitas que existem (as desconhecidas caem). */
export function descodificarSemana(texto) {
  if (typeof texto !== "string" || !texto) return [];
  const vistos = new Set();
  const out = [];
  for (const id of texto.split(SEP).slice(0, MAX_DIAS)) {
    const r = /^[a-z0-9-]{1,80}$/.test(id) ? receitaPorId(id) : null;
    if (!r || r.tipo !== "prato" || vistos.has(id)) continue;
    vistos.add(id);
    out.push(r.id);
  }
  return out;
}

/*
 * O plano de quem recebe: os jantares partilhados fixados nos primeiros
 * dias, com as preferências de quem recebe (ou as de origem).
 */
export function planoDaSemana(ids, prefs = null, opcoes = {}) {
  const base = { ...PREFS_PADRAO, ...(prefs || {}), jantares: ids.length };
  const fixas = Object.fromEntries(ids.map((id, i) => [i, id]));
  return gerarPlano(base, { ...opcoes, fixas });
}
