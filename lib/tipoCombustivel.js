/*
 * O combustível de cada pessoa: quem tem um carro a gasóleo trocava o
 * separador para "Gasóleo" sempre que abria os Combustíveis (abria em
 * Gasolina 95), e o Início mostrava sempre o gasóleo. Fica guardado aqui
 * e serve aos dois.
 */
export const LS_TIPO_COMB = "poupeja_combustivel_tipo";

export function lerTipoCombustivel(padrao = null) {
  try { return localStorage.getItem(LS_TIPO_COMB) || padrao; } catch { return padrao; }
}

export function guardarTipoCombustivel(tipo) {
  try { if (tipo) localStorage.setItem(LS_TIPO_COMB, tipo); } catch {}
}

/* "Gasóleo mais barato", "Gasolina 95 mais barata". */
export function maisBaratoDe(tipo = "Gasóleo") {
  return `${tipo} mais ${/^gasolina/i.test(tipo) ? "barata" : "barato"}`;
}

/* Abre o Google Maps com o caminho até ao posto. */
export function urlNavegar(e) {
  const dest = (e?.lat && e?.lon) ? `${e.lat},${e.lon}` : encodeURIComponent(`${e?.nome || e?.posto || e?.marca || ""} ${e?.municipio || ""}`.trim());
  return `https://www.google.com/maps/dir/?api=1&destination=${dest}`;
}
