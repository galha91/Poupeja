/*
 * O topo verde de uma página pública: migalhas, título e introdução.
 * Vai logo a seguir ao cabeçalho do LayoutPublico (a mesma faixa verde).
 * As cores do texto vêm de .pj-topo (styles/globals.css).
 */
export default function TopoPagina({ children }) {
  return <div className="pj-topo pj-topo-pagina">{children}</div>;
}
