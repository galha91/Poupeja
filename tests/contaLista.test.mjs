import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { otimizarCabaz } from "../lib/cabaz.js";
import { custoPorLoja } from "../lib/comparacao.js";
import { resumoDeLinhas } from "../lib/resumoDeLinhas.js";

const custos = (o) => Object.fromEntries(Object.entries(o).map(([l, custo]) => [l, { custo }]));
// Leite sem preço, arroz e azeite com: 4,07 / 4,14 / 5,54 €.
const linhas = [
  { item: { id: 1, nome: "Leite" }, custos: {} },
  { item: { id: 2, nome: "Arroz" }, custos: custos({ continente: 1.08, "pingo-doce": 0.89, auchan: 1.15 }) },
  { item: { id: 3, nome: "Azeite" }, custos: custos({ continente: 2.99, "pingo-doce": 3.25, auchan: 4.39 }) },
];

test("a poupança da lista é face à segunda loja, não à mais cara", () => {
  const r = resumoDeLinhas(linhas);
  assert.equal(r.loja, "continente");
  assert.equal(r.total, 4.07);
  assert.equal(r.poupanca, 0.07);
});

test("um artigo sem preço conta na lista: 2 de 3", () => {
  const r = resumoDeLinhas(linhas);
  assert.deepEqual([r.com, r.de], [2, 3]);
});

test("com uma só loja não há poupança", () => {
  const r = otimizarCabaz([{ id: "1", custos: { a: 2 } }], ["a", "b"]);
  assert.equal(r.segunda, null);
  assert.equal(r.poupancaSegunda, 0);
});

test("o ecrã não volta a comparar com a loja mais cara", () => {
  assert.doesNotMatch(fs.readFileSync(new URL("../ResultadoLista.jsx", import.meta.url), "utf8"), /maisCara|poupancaUnica/);
});

const p = (loja, preco, qtdBase, extra = {}) => ({ id: loja + preco, loja, nome: "Leite", preco, qtdBase, precoUnidade: preco / qtdBase, unidade: "l", relevancia: 2, ...extra });
test("na caixa pagam-se embalagens inteiras", () => {
  const dados = { produtos: [p("continente", 6.56, 8), p("pingo-doce", 0.85, 1), p("auchan", 0.85, 1)] };
  const { custos: c } = custoPorLoja(dados, 1);
  assert.equal(c.continente.custo, 0.82);
  assert.equal(c.continente.caixa, 6.56);
  assert.equal(c["pingo-doce"].caixa, 0.85);
  assert.equal(custoPorLoja(dados, 3).custos["pingo-doce"].caixa, 2.55);
});

test("ao peso, na caixa paga-se o mesmo", () => {
  const { custos: c } = custoPorLoja({ produtos: [p("continente", 2, 1, { unidade: "kg", aoPeso: true })] }, 1);
  assert.equal(c.continente.caixa, c.continente.custo);
});

test("palavras gerais: o tipo habitual existe no catálogo e não é outra palavra geral", async () => {
  const { tipoHabitual, eGenerico } = await import("../lib/comparacao.js");
  const { ITENS } = await import("../data/catalogo-lista.js");
  const nomes = new Set(ITENS.map((i) => i.nome));
  for (const w of ["leite", "Leite", "pão", "queijo", "iogurtes", "café", "bolachas", "sumo", "feijão", "ervilhas", "milho", "salsichas", "aveia"]) {
    const t = tipoHabitual(w);
    assert.ok(t && nomes.has(t), `${w}: ${t}`);
    assert.ok(eGenerico(w) && !eGenerico(t), w);
  }
  for (const w of ["carne", "fruta", "vinho", "detergente", "leite magro", "arroz", "constructor"]) assert.equal(tipoHabitual(w), null, w);
});
