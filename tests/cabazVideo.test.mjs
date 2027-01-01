import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { desenhoArtigo, fundosArtigos } from "../scripts/cabaz/emojis.mjs";
import { roteiro } from "../scripts/cabaz/roteiro.mjs";
import { musica } from "../scripts/cabaz/musica.mjs";

const config = JSON.parse(fs.readFileSync(new URL("../data/cabazes-social.json", import.meta.url)));
const cabaz = (custos, empate) => {
  const itens = custos.map((x, k) => ({ q: `q${k}`, nome: `Q${k}`, custos: { a: x[0], b: x[1], c: x[2] } }));
  const totais = Object.fromEntries(["a", "b", "c"].map((l) => [l, itens.reduce((s, i) => s + i.custos[l], 0)]));
  const ordem = ["a", "b", "c"].sort((x, y) => totais[x] - totais[y]);
  return { lojas: ["a", "b", "c"], itens, totais, maisBarata: ordem[0], maisCara: ordem[2], empate };
};

test("todos os artigos dos temas têm desenho próprio", () => {
  const sem = Object.values(config.temas).flatMap((t) => t.artigos).filter((a) => desenhoArtigo(a.q).desenho === "🛒").map((a) => a.q);
  assert.deepEqual(sem, []);
});

test("o fundo muda sempre de um artigo para o seguinte", () => {
  for (const t of Object.values(config.temas)) {
    const f = fundosArtigos(t.artigos.map((a) => desenhoArtigo(a.q).cor));
    f.slice(1).forEach((x, k) => assert.notEqual(x, f[k]));
  }
});

test("reviravolta: o artigo que decide vai para o fim e diz-se quem ganhava sem ele", () => {
  const r = roteiro(cabaz([[1, 5, 6], [5, 3, 7], [4, 3.5, 6]], true));
  assert.equal(r.tipo, "reviravolta");
  assert.equal(r.itens.at(-1).q, "q0");
  assert.equal(r.liderSem, "b");
});

test("sem um artigo único a decidir, segue a regra do empate e a ordem original", () => {
  const e = roteiro(cabaz([[2, 2.01, 3], [2, 2, 3]], true));
  assert.equal(e.tipo, "empate");
  const v = roteiro(cabaz([[1, 2, 3], [1, 2, 3]], false));
  assert.equal(v.tipo, "vencedor");
  assert.deepEqual(v.itens.map((i) => i.q), ["q0", "q1"]);
});

test("a música dura o mesmo que o vídeo", () => {
  const b = musica({ dur: 2, bat: 0.4, entradas: [0.4], suspense: 0.8, viragem: 1.2, revela: 1.2, fim: 1.6 });
  assert.equal(b.length, 44 + 2 * 44100 * 2);
});
