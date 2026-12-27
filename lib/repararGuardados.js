/*
 * Dados guardados no aparelho com a forma errada (escrita a meio, versão
 * antiga, sincronização estragada) faziam o ecrã falhar sempre que se abria.
 * Corre uma vez ao abrir a app e em cada valor que chega da sincronização.
 */
const objeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const listaDe = (serve) => (v) => (Array.isArray(v) ? (v.every(serve) ? v : v.filter(serve)) : undefined);
const listaObjetos = listaDe(objeto);
const umObjeto = (v) => (objeto(v) ? v : undefined);

const FORMAS = {
  poupeja_lista_compras: listaDe((i) => objeto(i) && typeof i.nome === "string"),
  poupeja_taloes: listaObjetos,
  poupeja_contas: listaObjetos,
  poupeja_renovacoes: listaObjetos,
  poupeja_garantias: listaObjetos,
  poupeja_listas_guardadas: listaDe((l) => objeto(l) && Array.isArray(l.itens)),
  poupeja_alertas_precos: listaObjetos,
  poupeja_avisos: listaObjetos,
  poupeja_pesquisas_precos: listaDe((q) => typeof q === "string"),
  poupeja_poupanca_listas: listaObjetos,
  poupeja_contas_pago: umObjeto,
  poupeja_ementas_prefs: (v) => (objeto(v) && ["equip", "dietas", "vontades"].every((k) => Array.isArray(v[k])) ? v : undefined),
  poupeja_prefs: umObjeto,
  poupeja_casa: umObjeto,
  poupeja_irs: umObjeto,
  poupeja_ementas_plano: (v) => (objeto(v) && Array.isArray(v.dias) && v.dias.every(objeto) ? v : undefined),
};

/* O valor com a forma certa, ou undefined se não tem arranjo. Chaves que não conhecemos passam. */
export function arranjar(chave, valor) {
  return Object.hasOwn(FORMAS, chave) ? FORMAS[chave](valor) : valor;
}

/* Devolve as chaves mexidas. O que não tem arranjo sai do caminho mas fica em «<chave>__estragado». */
export function repararGuardados(guarda) {
  const mexidas = [];
  for (const chave of Object.keys(FORMAS)) {
    try {
      const cru = guarda.getItem(chave);
      if (cru == null) continue;
      let valor;
      try { valor = JSON.parse(cru); } catch { valor = undefined; }
      const bom = arranjar(chave, valor);
      if (bom === valor && bom !== undefined) continue;
      mexidas.push(chave);
      if (bom !== undefined) { guarda.setItem(chave, JSON.stringify(bom)); continue; }
      guarda.removeItem(chave);
      if (valor !== null) guarda.setItem(`${chave}__estragado`, cru);
    } catch {}
  }
  return mexidas;
}
