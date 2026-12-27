import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { primeirosPorTipo } from "../lib/porTipo.js";

const LISTA = JSON.parse(fs.readFileSync(new URL("../data/concelhos.json", import.meta.url), "utf8"));

test("concelhos: nomes únicos e coordenadas no continente", () => {
  assert.ok(LISTA.length >= 270);
  assert.equal(new Set(LISTA.map((c) => c[0])).size, LISTA.length);
  for (const [nome, lat, lon] of LISTA) assert.ok(lat > 36.8 && lat < 42.3 && lon > -9.7 && lon < -6, nome);
});

test("a página do concelho mostra todos os postos, para o mais caro ser mesmo o mais caro", () => {
  const postos = Array.from({ length: 40 }, (_, i) => ({ tipoLabel: "Gasóleo", preco: 1.9 + i / 100 }));
  const r = primeirosPorTipo(postos, ["Gasóleo"], Infinity);
  assert.equal(r.length, 40);
  const codigo = fs.readFileSync(new URL("../lib/municipios.js", import.meta.url), "utf8");
  assert.match(codigo, /noConcelho: primeirosPorTipo\(noConcelho, \["Gasóleo", "Gasolina 95"\], Infinity\)/);
});
