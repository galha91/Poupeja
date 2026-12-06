import { test } from "node:test";
import assert from "node:assert/strict";
import { semanaEconomica } from "../lib/ementaEconomica.js";

const C = (id, proteina, porPessoa) => ({ id, nome: id, proteina, porPessoa });
const LISTA = [
  C("a", "leguminosa", 0.8), C("b", "leguminosa", 0.85), C("c", "ovo", 0.9), C("d", "frango", 1.1),
  C("e", "frango", 1.2), C("f", "peixe", 1.5), C("g", "carne", 2.4), C("x", "carne", 0),
];

test("semana: o mais barato a dobrar com sobras, sem repetir proteína seguida", () => {
  const s = semanaEconomica(LISTA);
  assert.deepEqual(s.dias.map((d) => d.id), ["a", "a", "c", "b", "d", "f", "e"]);
  assert.ok(s.dias[1].sobras && !s.dias[0].sobras);
  for (let i = 2; i < 7; i++) assert.notEqual(s.dias[i].proteina, s.dias[i - 1].proteina, `dia ${i}`);
  assert.equal(new Set(s.dias.slice(1).map((d) => d.id)).size, 6, "um prato repetido além das sobras");
});

test("semana: contas ao cêntimo para 4 pessoas", () => {
  const s = semanaEconomica(LISTA);
  assert.equal(s.porPessoa, 7.15);
  assert.equal(s.total, 28.6);
  assert.equal(s.mediaDose, 1.02);
  assert.equal(s.maisCara.id, "f");
  // Trocar a mais cara (1,50) pelo prato mais barato (0,80): -0,70 por pessoa.
  assert.equal(s.semMaisCara, 25.8);
});

test("semana: sem candidatos suficientes não inventa", () => {
  assert.equal(semanaEconomica(LISTA.slice(0, 5)), null);
  assert.equal(semanaEconomica(null), null);
  // Quando só há uma proteína, repete-a em vez de falhar.
  const iguais = ["a", "b", "c", "d", "e", "f"].map((id, i) => C(id, "ovo", 1 + i / 10));
  assert.equal(semanaEconomica(iguais).dias.length, 7);
});
