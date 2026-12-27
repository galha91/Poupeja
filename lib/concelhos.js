import CONCELHOS from "../data/concelhos.json";
import { slugify } from "./slug.js";

/*
 * Concelhos do continente com postos na DGEG, cada um com o ponto central
 * dos seus postos (mediana das coordenadas, dezembro de 2026). Serve para
 * procurar combustível sem dar a localização: escreve-se a terra.
 */
export const LS_TERRA = "poupeja_combustivel_terra";

const LISTA = CONCELHOS.map(([nome, lat, lon]) => ({ nome, lat, lon, slug: slugify(nome) }));

/* "gaia" → Vila Nova de Gaia. Primeiro os que começam pelo que se escreveu. */
export function procurarConcelho(texto, max = 5) {
  const q = slugify(texto || "");
  if (q.length < 2) return [];
  const nota = (c) => (c.slug === q ? 0 : c.slug.startsWith(q) ? 1 : c.slug.includes(`-${q}`) ? 2 : 9);
  return LISTA.map((c) => ({ c, n: nota(c) })).filter((x) => x.n < 9)
    .sort((a, b) => a.n - b.n || a.c.nome.localeCompare(b.c.nome, "pt"))
    .slice(0, max).map((x) => x.c);
}

export const concelhoPorNome = (nome) => LISTA.find((c) => c.nome === nome) || null;
