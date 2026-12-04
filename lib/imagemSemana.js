/*
 * A imagem da semana (página /semana): o cabaz básico em cada supermercado
 * e o preço médio do gasóleo e da gasolina no país, com a variação numa
 * semana. Quadrada, para publicar à segunda (Instagram, Facebook, grupos)
 * e para parceiros como a ACOP a reencaminharem aos sócios.
 *
 * Sem React nem rede: recebe o histórico do Barómetro (uma linha já
 * calculada no GitHub) e as médias diárias do país da DGEG (poucas linhas),
 * e devolve o URL da imagem e o texto para acompanhar.
 */
import { urlImagemPrecos, diaCurto } from "./imagemPrecos.js";

const TIPOS = ["Gasóleo", "Gasolina 95"];
const eur = (v, c = 2) => v.toFixed(c).replace(".", ",");

/**
 * Média de hoje e de ~7 dias antes, por combustível.
 * @param linhas [{ dia, tipo, media }] do país (precos_dgeg_diario, escopo "pais")
 * @returns [{ tipo, media, dia, difCent }] (difCent null sem dia de comparação)
 */
export function combustivelDaSemana(linhas) {
  const out = [];
  for (const tipo of TIPOS) {
    const doTipo = (linhas || [])
      .filter((l) => l.tipo === tipo && Number(l.media) > 0 && /^\d{4}-\d{2}-\d{2}$/.test(l.dia))
      .sort((a, b) => a.dia.localeCompare(b.dia));
    const ultima = doTipo[doTipo.length - 1];
    if (!ultima) continue;
    const alvo = new Date(`${ultima.dia}T12:00:00Z`).getTime() - 7 * 86400000;
    // O dia mais próximo de há 7 dias, entre 5 e 9 dias antes.
    const antes = doTipo
      .map((l) => ({ l, d: Math.abs(new Date(`${l.dia}T12:00:00Z`).getTime() - alvo) }))
      .filter(({ d }) => d <= 2 * 86400000)
      .sort((a, b) => a.d - b.d)[0]?.l;
    out.push({
      tipo,
      media: Number(ultima.media),
      dia: ultima.dia,
      difCent: antes ? Math.round((Number(ultima.media) - Number(antes.media)) * 1000) / 10 : null,
    });
  }
  return out;
}

function variacao(difCent) {
  if (difCent == null) return "";
  if (Math.abs(difCent) < 0.5) return "igual à semana passada";
  const v = Math.abs(difCent).toFixed(1).replace(".", ",").replace(/,0$/, "");
  return `${difCent < 0 ? "Desceu" : "Subiu"} ${v} cênt. numa semana`;
}

/**
 * @param semana a última semana do Barómetro ({ dia, lojas: [{ nome, total }], artigos, empate })
 * @param combustivel combustivelDaSemana(...)
 * @returns null sem cabaz nem combustível; senão { url, texto, dia }
 */
export function montarSemana(base, semana, combustivel = []) {
  const temCabaz = semana && Array.isArray(semana.lojas) && semana.lojas.length >= 2 && semana.lojas.every((l) => l.total > 0);
  const comb = (combustivel || []).filter((c) => c.media > 0);
  if (!temCabaz && !comb.length) return null;

  const linhasCabaz = temCabaz ? semana.lojas.slice(0, 3).map((l) => ({ nome: l.nome, valor: `${eur(l.total)} €` })) : [];
  const linhasComb = comb.map((c) => ({ nome: `${c.tipo} · média`, valor: `${eur(c.media, 3)} €/L`, sub: variacao(c.difCent) }));
  const dia = temCabaz ? semana.dia : comb[0].dia;

  const url = urlImagemPrecos(base, temCabaz ? {
    rotulo: `Semana de ${diaCurto(dia)}`,
    titulo: `${semana.artigos?.length ? `Cabaz básico de ${semana.artigos.length} artigos` : "Cabaz básico"}: onde é mais barato`,
    linhas: linhasCabaz,
    destaque: !semana.empate,
    subtitulo: linhasComb.length ? "Combustível no país (DGEG)" : "",
    linhas2: linhasComb,
    nota: "Preços das lojas online e dados oficiais da DGEG.",
    quadrado: true,
  } : {
    rotulo: `Semana de ${diaCurto(dia)}`,
    titulo: "Combustível esta semana",
    linhas: linhasComb,
    destaque: false,
    nota: "Médias do país, dados oficiais da DGEG.",
    quadrado: true,
  });

  const partes = [];
  if (temCabaz) {
    const [a, ...resto] = semana.lojas.slice(0, 3);
    partes.push(`🛒 Cabaz básico esta semana: ${a.nome} ${eur(a.total)} €${semana.empate ? "" : " (o mais barato)"}` +
      resto.map((l) => ` · ${l.nome} ${eur(l.total)} €`).join(""));
  }
  for (const c of comb) {
    const v = variacao(c.difCent).replace(/^./, (x) => x.toLowerCase());
    partes.push(`⛽ ${c.tipo}: ${eur(c.media, 3)} €/L em média no país${v ? ` (${v})` : ""}`);
  }
  partes.push(`Compara a tua lista de compras e vê o posto mais barato perto de ti, grátis e sem conta: ${base}/?o=semana`);
  return { url, texto: partes.join("\n"), dia };
}
