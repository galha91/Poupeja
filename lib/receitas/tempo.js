/* À parte do motor (que traz as receitas todas) para as páginas que só mostram a duração. */
export function formatarTempo(min) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
}
