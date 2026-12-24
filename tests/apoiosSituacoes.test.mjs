import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/* Um apoio que mude de id no ficheiro, ou um novo que ninguém ligue a uma situação, desaparecia da triagem sem aviso. */
test("todas as situações apontam para apoios que existem e nenhum apoio fica sem situação", () => {
  const ids = JSON.parse(readFileSync("public/apoios.json", "utf8")).apoios.map((a) => a.id);
  const fonte = readFileSync("SecaoApoios.jsx", "utf8");
  const bloco = fonte.slice(fonte.indexOf("export const SITUACOES"), fonte.indexOf("];", fonte.indexOf("export const SITUACOES")));
  const usados = [...bloco.matchAll(/apoios: \[([^\]]+)\]/g)].flatMap((m) => [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]));
  assert.deepEqual(usados.filter((x) => !ids.includes(x)), []);
  assert.deepEqual(ids.filter((x) => !usados.includes(x)), []);
});
