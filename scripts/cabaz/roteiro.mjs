// Roteiro do vídeo do cabaz: que artigo fica para o fim e o que se pode dizer.
// Regra de honestidade (docs/cabaz-social.md): se o 1.º lugar depende de um só
// artigo, o vídeo mostra isso mesmo e diz quem ganhava sem ele.
const ordenar = (lojas, tot) => [...lojas].sort((a, b) => tot[a] - tot[b]);
const red = (n) => Math.round(n * 100) / 100;

export function roteiro(c) {
  const sem = (i) => Object.fromEntries(c.lojas.map((l) => [l, red(c.totais[l] - i.custos[l])]));
  const viram = c.itens.map((i) => ({ i, lider: ordenar(c.lojas, sem(i))[0] })).filter((x) => x.lider !== c.maisBarata);
  const [primeiro, segundo] = ordenar(c.lojas, c.totais);
  const margem = (c.totais[segundo] - c.totais[primeiro]) / c.totais[primeiro];
  // Só há "reviravolta" com um único artigo a decidir e um 1.º lugar por 3% ou mais.
  const decisivo = viram.length === 1 && margem >= 0.03 ? viram[0] : null;
  const itens = decisivo ? [...c.itens.filter((i) => i !== decisivo.i), decisivo.i] : c.itens;
  return { itens, tipo: decisivo ? "reviravolta" : c.empate ? "empate" : "vencedor", liderSem: decisivo?.lider || null };
}
