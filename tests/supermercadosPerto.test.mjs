import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const LOJAS = JSON.parse(fs.readFileSync(new URL("../data/supermercados.json", import.meta.url), "utf8"));

test("a lista de supermercados tem as cadeias comparadas, dentro de Portugal", () => {
  const conta = {};
  for (const [cadeia, nome, lat, lon] of LOJAS) {
    conta[cadeia] = (conta[cadeia] || 0) + 1;
    assert.ok(nome, cadeia);
    assert.ok(lat > 32 && lat < 42.2 && lon > -31.5 && lon < -6, `${nome} ${lat} ${lon}`);
  }
  for (const c of ["continente", "pingo-doce", "auchan", "lidl", "aldi"]) assert.ok(conta[c] >= 15, c);
});
