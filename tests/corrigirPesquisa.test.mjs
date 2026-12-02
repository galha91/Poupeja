import { test } from "node:test";
import assert from "node:assert/strict";
import { corrigir, alternativas } from "../lib/corrigirPesquisa.js";

test("corrige marcas e nomes que as lojas não usam", () => {
  assert.equal(corrigir("azeite galo"), "azeite gallo");
  assert.equal(corrigir("psylium"), "psyllium");
  assert.equal(corrigir("bochecha de bovino"), "bochecha de novilho");
  assert.equal(corrigir("arroz"), "arroz");
  assert.equal(corrigir("galões"), "galões");
});

test("alternativas tiram tamanhos e adjetivos", () => {
  assert.equal(alternativas("sagres 33")[0], "sagres");
  assert.equal(alternativas("agua das pedras 0 33")[0], "agua das pedras");
  assert.equal(alternativas("chocapic xxl")[0], "chocapic");
  assert.equal(alternativas("mel tamanho familiar")[0], "mel");
  assert.equal(alternativas("vinho tinto 5 litros")[0], "vinho tinto");
  assert.equal(alternativas("café delta q 100")[0], "café delta");
  assert.equal(alternativas("carne bovina para estufar")[0], "novilho");
  assert.equal(alternativas("peixe bacalhau")[0], "bacalhau");
  assert.deepEqual(alternativas("bacalhau especial seco"), ["bacalhau seco", "bacalhau"]);
});

test("nunca mais de 2 e nunca igual à original", () => {
  for (const q of ["arroz", "leite meio gordo", "azeite galo 1l"]) {
    const a = alternativas(q);
    assert.ok(a.length <= 2);
    assert.ok(!a.includes(corrigir(q)));
  }
  assert.deepEqual(alternativas("arroz"), []);
});
