import { test } from "node:test";
import assert from "node:assert/strict";
import { arranjar, repararGuardados } from "../lib/repararGuardados.js";

const guardaDe = (o) => { const m = new Map(Object.entries(o)); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };

test("dados bons não se mexem", () => {
  const g = guardaDe({ poupeja_lista_compras: '[{"nome":"Leite","qty":1}]', poupeja_taloes: "[]", poupeja_prefs: '{"temaEscuro":true}', poupeja_ementas_plano: '{"dias":[{"id":"a"}]}', outra: "{{" });
  const antes = [...g.m];
  assert.deepEqual(repararGuardados(g), []);
  assert.deepEqual([...g.m], antes);
});

test("lista com um artigo estragado: sai só esse", () => {
  const g = guardaDe({ poupeja_lista_compras: '[null,{"nome":"Leite"},{"qty":2}]' });
  repararGuardados(g);
  assert.equal(g.getItem("poupeja_lista_compras"), '[{"nome":"Leite"}]');
});

test("sem arranjo: sai do caminho e fica uma cópia", () => {
  const g = guardaDe({ poupeja_contas: '{"a":1}', poupeja_taloes: "[{", poupeja_contas_pago: "null" });
  repararGuardados(g);
  for (const k of ["poupeja_contas", "poupeja_taloes", "poupeja_contas_pago"]) assert.equal(g.getItem(k), null);
  assert.equal(g.getItem("poupeja_contas__estragado"), '{"a":1}');
  assert.equal(g.getItem("poupeja_taloes__estragado"), "[{");
});

test("sincronização: o que vem estragado não substitui o que está no aparelho", () => {
  assert.equal(arranjar("poupeja_taloes", null), undefined);
  assert.equal(arranjar("poupeja_meta", 50), 50);
});
