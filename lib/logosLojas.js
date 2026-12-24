/* Ficheiros de public/logos das cadeias de supermercado. À parte de
   seo-slugs (que traz as receitas todas) para poder ir para o browser. */
export const LOGO = {
  "Continente": "continente", "Pingo Doce": "pingodoce", "Lidl": "lidl",
  "Aldi": "aldi", "Auchan": "auchan", "Intermarché": "intermarche",
  "Froiz": "froiz", "E.Leclerc": "eleclerc", "El Corte Inglés": "elcorteingles",
};

/* O site de cada cadeia: é de lá que vem o ícone oficial (LogoMini, LogoLoja). */
export const DOMINIO = {
  "Continente": "continente.pt", "Pingo Doce": "pingodoce.pt", "Lidl": "lidl.pt",
  "Aldi": "aldi.pt", "Auchan": "auchan.pt", "Intermarché": "intermarche.pt",
  "E.Leclerc": "e-leclerc.pt", "El Corte Inglés": "elcorteingles.pt",
  "Froiz": "froiz.pt", "Apolónia": "apolonia.com",
};
export const iconeDaLoja = (loja) => (DOMINIO[loja] ? `https://www.google.com/s2/favicons?domain=${DOMINIO[loja]}&sz=128` : null);
