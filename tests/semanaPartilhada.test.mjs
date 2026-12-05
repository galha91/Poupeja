import { test } from "node:test";
import assert from "node:assert/strict";
import { gerarPlano, ajustarDia, receitas, PREFS_PADRAO } from "../lib/receitas/motor.js";
import { codificarSemana, descodificarSemana, planoDaSemana } from "../lib/receitas/semanaPartilhada.js";

const pratos = () => receitas().filter((r) => r.tipo === "prato");

test("partilhar a semana: só os jantares em casa, pela ordem", () => {
  const p = gerarPlano({ ...PREFS_PADRAO, jantares: 5 }, { semente: 3 });
  const fora = ajustarDia(p, 1, { fora: true });
  const codigo = codificarSemana(fora);
  assert.deepEqual(codigo.split("."), fora.dias.filter((d) => d.dia !== 1).map((d) => d.id));
  assert.deepEqual(descodificarSemana(codigo), codigo.split("."));
});

test("abrir uma semana: ignora o que não é um jantar conhecido", () => {
  const [a, b] = pratos();
  const sopa = receitas().find((r) => r.tipo === "sopa");
  assert.deepEqual(descodificarSemana(`${a.id}.nao-existe.${sopa.id}.${a.id}.<script>.${b.id}`), [a.id, b.id]);
  assert.deepEqual(descodificarSemana(""), []);
  assert.deepEqual(descodificarSemana(null), []);
  const muitos = pratos().slice(0, 12).map((r) => r.id).join(".");
  assert.equal(descodificarSemana(muitos).length, 7);
});

test("usar a semana recebida: os mesmos jantares, nos mesmos dias", () => {
  const ids = pratos().slice(3, 7).map((r) => r.id);
  const p = planoDaSemana(ids, { pessoas: 3 }, { semente: 9 });
  assert.equal(p.prefs.pessoas, 3);
  assert.equal(p.prefs.jantares, 4);
  assert.deepEqual(p.dias.map((d) => d.id), ids);
  assert.ok(p.dias.every((d) => d.fixa));
});
