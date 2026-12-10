/*
 * Imagens de partilha com preços (/api/og?v=precos).
 *
 * Um link do PoupeJá enviado no WhatsApp mostrava só o logótipo: nenhum
 * número, nenhuma razão para tocar. Estas imagens levam os preços que a
 * página já tem (a loja mais barata primeiro), por isso quem recebe vê a
 * resposta antes de abrir.
 *
 * As páginas montam o URL com os números já formatados; o /api/og só os
 * desenha. Nada é lido na Vercel por pedido (regra 1 do CLAUDE.md): a
 * imagem sai do que a página já calculou, e a CDN guarda-a um dia.
 *
 * Formato do URL: r (rótulo), t (título), l (linhas do 1.º grupo:
 * "nome~valor~sub"), s e m (2.º grupo, só no quadrado), n (nota),
 * h=0 (sem destaque na 1.ª linha), q=1 (quadrado 1080×1080).
 */

export const LIMITES = { rotulo: 44, titulo: 72, subtitulo: 44, nome: 28, valor: 18, sub: 40, nota: 96, linhas: 4, linhas2: 3 };

const SEP = "~";

function limpar(txt, max) {
  return String(txt ?? "")
    .replace(/[~\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function linha(l) {
  return [limpar(l.nome, LIMITES.nome), limpar(l.valor, LIMITES.valor), limpar(l.sub, LIMITES.sub)]
    .join(SEP)
    .replace(/~+$/, "");
}

/**
 * URL da imagem. `base` é o URL do site (URL_SITE). Devolve null se não
 * houver pelo menos uma linha com nome e valor: sem números, fica a
 * imagem genérica do site.
 */
export function urlImagemPrecos(base, { rotulo = "", titulo = "", linhas = [], subtitulo = "", linhas2 = [], nota = "", destaque = true, quadrado = false } = {}) {
  const validas = (linhas || []).filter((l) => l && limpar(l.nome, 99) && limpar(l.valor, 99)).slice(0, LIMITES.linhas);
  if (!validas.length || !limpar(titulo, 99)) return null;
  const p = new URLSearchParams();
  p.set("v", "precos");
  if (rotulo) p.set("r", limpar(rotulo, LIMITES.rotulo));
  p.set("t", limpar(titulo, LIMITES.titulo));
  for (const l of validas) p.append("l", linha(l));
  if (quadrado) {
    const segundas = (linhas2 || []).filter((l) => l && limpar(l.nome, 99) && limpar(l.valor, 99)).slice(0, LIMITES.linhas2);
    if (segundas.length) {
      if (subtitulo) p.set("s", limpar(subtitulo, LIMITES.subtitulo));
      for (const l of segundas) p.append("m", linha(l));
    }
  }
  if (nota) p.set("n", limpar(nota, LIMITES.nota));
  if (!destaque) p.set("h", "0");
  if (quadrado) p.set("q", "1");
  return `${base}/api/og?${p.toString()}`;
}

function lerLinha(txt) {
  const [nome = "", valor = "", sub = ""] = String(txt || "").split(SEP);
  const l = { nome: limpar(nome, LIMITES.nome), valor: limpar(valor, LIMITES.valor), sub: limpar(sub, LIMITES.sub) };
  return l.nome && l.valor ? l : null;
}

/** O que o /api/og desenha, validado e cortado (o URL pode vir de qualquer lado). */
export function lerImagemPrecos(sp) {
  const quadrado = sp.get("q") === "1";
  return {
    rotulo: limpar(sp.get("r"), LIMITES.rotulo),
    titulo: limpar(sp.get("t"), LIMITES.titulo) || "Preços de hoje",
    linhas: sp.getAll("l").map(lerLinha).filter(Boolean).slice(0, LIMITES.linhas),
    subtitulo: quadrado ? limpar(sp.get("s"), LIMITES.subtitulo) : "",
    linhas2: quadrado ? sp.getAll("m").map(lerLinha).filter(Boolean).slice(0, LIMITES.linhas2) : [],
    nota: limpar(sp.get("n"), LIMITES.nota),
    destaque: sp.get("h") !== "0",
    quadrado,
  };
}

/* "2 dez." para as notas das imagens. */
export function diaCurto(iso) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso || "")) return "";
  const M = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
  const [, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${M[m - 1]}`;
}
