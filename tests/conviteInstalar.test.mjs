import { test } from "node:test";
import assert from "node:assert/strict";
import { devePedirInstalacao, INTERVALO_MS, POUPANCA_MINIMA } from "../lib/conviteInstalar.js";

const AGORA = 1_800_000_000_000;
const base = { modo: "android", valor: 3, ultimo: 0, agora: AGORA, convidado: false, listasGuardadas: 1 };

test("convida em telemóvel, com poupança real e sem convite recente", () => {
  assert.equal(devePedirInstalacao(base), true);
  assert.equal(devePedirInstalacao({ ...base, modo: "ios" }), true);
});

test("nunca a quem já instalou, nem sem modo móvel", () => {
  assert.equal(devePedirInstalacao({ ...base, modo: "instalado" }), false);
  assert.equal(devePedirInstalacao({ ...base, modo: null }), false);
  assert.equal(devePedirInstalacao({ ...base, modo: undefined }), false);
});

test("só com uma poupança concreta", () => {
  assert.equal(devePedirInstalacao({ ...base, valor: 0 }), false);
  assert.equal(devePedirInstalacao({ ...base, valor: POUPANCA_MINIMA - 0.01 }), false);
  assert.equal(devePedirInstalacao({ ...base, valor: POUPANCA_MINIMA }), true);
  assert.equal(devePedirInstalacao({ ...base, valor: NaN }), false);
  assert.equal(devePedirInstalacao({ ...base, valor: undefined }), false);
});

test("no máximo uma vez por semana", () => {
  assert.equal(devePedirInstalacao({ ...base, ultimo: AGORA - 1000 }), false);
  assert.equal(devePedirInstalacao({ ...base, ultimo: AGORA - INTERVALO_MS + 1 }), false);
  assert.equal(devePedirInstalacao({ ...base, ultimo: AGORA - INTERVALO_MS }), true);
});

test("a quem não tem conta, só a partir da segunda lista guardada", () => {
  assert.equal(devePedirInstalacao({ ...base, convidado: true, listasGuardadas: 1 }), false);
  assert.equal(devePedirInstalacao({ ...base, convidado: true, listasGuardadas: 2 }), true);
  assert.equal(devePedirInstalacao({ ...base, convidado: false, listasGuardadas: 1 }), true);
});

test("sem argumentos não rebenta nem convida", () => {
  assert.equal(devePedirInstalacao(), false);
  assert.equal(devePedirInstalacao({}), false);
});
