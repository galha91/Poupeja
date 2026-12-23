import { test } from "node:test";
import assert from "node:assert/strict";
import { candidatos, proximosJantares, fixoDe, DATAS_FIXAS, DESCANSO } from "../lib/receitas/jantarDoDia.js";
import { jantaresDe, diaLisboa } from "../lib/receitas/jantarInicio.js";
import { semanaDeHoje } from "../lib/receitas/semanaDeHoje.js";
import { receitaPorId } from "../lib/receitas/motor.js";

const ano = proximosJantares({ dia: "2026-12-23", quantos: 730 });

test("um jantar diferente todos os dias, durante um ano", () => {
  for (let i = 1; i < ano.length; i++) assert.notEqual(ano[i].id, ano[i - 1].id, ano[i].dia);
});
test("nenhum prato volta antes do descanso", () => {
  const visto = new Map();
  ano.forEach((x, i) => { if (visto.has(x.id)) assert.ok(i - visto.get(x.id) > DESCANSO, `${x.id} em ${x.dia}`); visto.set(x.id, i); });
});
test("todos os pratos aparecem", () => {
  assert.equal(new Set(ano.map((x) => x.id)).size, candidatos().length);
});
test("proteína repetida em dias seguidos é exceção", () => {
  const n = ano.filter((x, i) => i && receitaPorId(x.id).proteina === receitaPorId(ano[i - 1].id).proteina).length;
  assert.ok(n <= 40, `${n} dias`);
});
test("o amanhã de hoje é o hoje de amanhã", () => {
  const [, amanha] = jantaresDe(proximosJantares({ dia: "2026-12-23" }), { dia: "2026-12-23" });
  assert.equal(jantaresDe(proximosJantares({ dia: "2026-12-24" }), { dia: "2026-12-24" })[0].id, amanha.id);
});
test("página em cache de ontem mostra o prato de hoje", () => {
  const cache = proximosJantares({ dia: "2026-12-23" });
  assert.equal(jantaresDe(cache, { dia: "2026-12-26" })[0].dia, "2026-12-26");
});
test("'Outra ideia' muda sempre o prato", () => {
  const l = proximosJantares({ dia: "2026-12-23" });
  for (let s = 0; s < 13; s++) assert.notEqual(jantaresDe(l, { dia: "2026-12-23", salto: s })[0].id, jantaresDe(l, { dia: "2026-12-23", salto: s + 1 })[0].id);
});
test("o dia é o de Lisboa, também no verão", () => {
  assert.equal(diaLisboa(new Date("2026-07-01T23:30:00Z")), "2026-07-02");
  assert.equal(diaLisboa(new Date("2026-12-23T23:30:00Z")), "2026-12-23");
});
test("as datas especiais têm o seu prato, e os ids existem", () => {
  for (const id of Object.values(DATAS_FIXAS)) assert.ok(candidatos().includes(id), id);
  assert.equal(ano.find((x) => x.dia === "2026-12-24").id, "bacalhau-broa");
  assert.equal(ano.find((x) => x.dia === "2027-06-12").id, "sardinhas-assadas");
  assert.equal(fixoDe("2027-03-26"), "bacalhau-gomes-sa"); // Sexta-feira Santa
});
test("a semana do Início começa hoje, pelos pratos do cartão, e nada fica fixado", () => {
  const ids = ["bacalhau-broa", "lombo-assado", "esparguete-atum"];
  const sabado = semanaDeHoje(ids, null, { hoje: 5, semente: 1 });
  assert.deepEqual(sabado.dias.map((d) => d.dia), [5, 6, 0, 1, 2]);
  assert.deepEqual(sabado.dias.slice(0, 3).map((d) => d.id), ids);
  assert.ok(sabado.dias.every((d) => !d.fixa && d.id));
  const vegan = semanaDeHoje(ids, { dietas: ["vegano"] }, { hoje: 0, semente: 1 });
  assert.ok(vegan.dias.every((d) => !ids.includes(d.id)));
});
