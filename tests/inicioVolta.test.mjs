import { test } from "node:test";
import assert from "node:assert/strict";
import { proximaConta, quandoPagar } from "../lib/contasMes.js";
import { juntarUso, ordenarPorUso } from "../lib/usos.js";
import { ultimoResumo, chaveDaLista } from "../lib/resumoLista.js";

const renda = { id: "r", nome: "Renda", valor: 650, diaVencimento: 1 }, luz = { id: "l", nome: "Luz", valor: 40, diaVencimento: 28 }, fim = { id: "f", nome: "Ginásio", valor: 30, diaVencimento: 31 };
const d = (iso) => new Date(`${iso}T10:00:00`);

test("proximaConta: a seguinte por pagar, com os dias certos", () => {
  const r = proximaConta([renda, luz], { "2026-12": { r: true } }, d("2026-12-24"));
  assert.equal(r.conta.id, "l"); assert.equal(r.dias, 4); assert.equal(quandoPagar(r), "daqui a 4 dias");
  assert.equal(quandoPagar(proximaConta([luz], {}, d("2026-12-28"))), "hoje");
  assert.equal(quandoPagar(proximaConta([luz], {}, d("2026-12-27"))), "amanhã");
});
test("proximaConta: por marcar, tudo pago e dia 31 num mês curto", () => {
  const a = proximaConta([renda], {}, d("2026-12-24"));
  assert.equal(a.atrasada, true); assert.equal(quandoPagar(a), "por marcar desde dia 1");
  const p = proximaConta([renda, luz], { "2026-12": { r: true, l: true } }, d("2026-12-24"));
  assert.equal(p.conta.id, "r"); assert.equal(p.dias, 8);
  assert.equal(proximaConta([fim], {}, d("2027-02-28")).dias, 0);
  assert.equal(proximaConta([], {}, d("2026-12-24")), null);
  assert.equal(proximaConta(null, null), null);
});
test("usos: o mais aberto vem primeiro, empates mantêm a ordem, hábitos antigos perdem peso", () => {
  const t = 1e12;
  let u = juntarUso(juntarUso({}, "contas", t), "contas", t); u = juntarUso(u, "lojas", t);
  assert.deepEqual(ordenarPorUso(["mobilidade", "lojas", "contas"], u, t), ["contas", "lojas", "mobilidade"]);
  assert.deepEqual(ordenarPorUso(["a", "b"], {}, t), ["a", "b"]);
  const tarde = t + 120 * 86400000;
  assert.equal(ordenarPorUso(["contas", "lojas"], juntarUso(u, "lojas", tarde), tarde)[0], "lojas");
});
test("ultimoResumo: vale para a mesma lista até 7 dias e diz se ainda é fresco", () => {
  const l = [{ nome: "Leite", qty: 1 }], g = { nome: "Lidl", total: 2, chave: chaveDaLista(l), em: 1e12 };
  assert.equal(ultimoResumo(g, l, 1e12 + 3600e3).fresco, true);
  assert.equal(ultimoResumo(g, l, 1e12 + 26 * 3600e3).fresco, false);
  assert.equal(ultimoResumo(g, l, 1e12 + 8 * 86400e3), null);
  assert.equal(ultimoResumo(g, [{ nome: "Pão" }], 1e12), null);
});
