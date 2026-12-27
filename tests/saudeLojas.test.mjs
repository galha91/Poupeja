import { test } from "node:test";
import assert from "node:assert/strict";
import { LOJAS } from "../lib/supermercados/index.js";

// Mercadona (talões) e Intermarché (folheto) não têm site lido: contá-los
// como loja online dava um falso alarme por email todos os dias.
test("a verificação diária só olha para lojas com site lido", () => {
  const verificadas = LOJAS.filter((l) => !l.soTaloes && !l.semVerificacao).map((l) => l.id).sort();
  assert.deepEqual(verificadas, ["aldi", "apolonia", "auchan", "continente", "lidl", "pingo-doce"]);
});
