import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { temConsentimentoIA, definirConsentimentoIA, FINALIDADES } from "../lib/consentimentoIA.js";

const loja = new Map();
beforeEach(() => {
  loja.clear();
  globalThis.localStorage = { getItem: (k) => loja.get(k) ?? null, setItem: (k, v) => loja.set(k, String(v)) };
});

test("sem escolha não há consentimento; aceitar vale só para essa finalidade; retirar apaga", () => {
  for (const f of Object.keys(FINALIDADES)) assert.equal(temConsentimentoIA(f), false);
  definirConsentimentoIA("talao", true);
  assert.equal(temConsentimentoIA("talao"), true);
  assert.equal(temConsentimentoIA("receita"), false);
  definirConsentimentoIA("talao", false);
  assert.equal(temConsentimentoIA("talao"), false);
});

test("dados estragados, versão antiga ou finalidade desconhecida não contam", () => {
  for (const v of ["{", "null", "[]", '{"talao":true}', '{"talao":{"versao":0}}']) {
    loja.set("poupeja_consentimento_ia", v);
    assert.equal(temConsentimentoIA("talao"), false);
  }
  definirConsentimentoIA("toString", true);
  assert.equal(temConsentimentoIA("toString"), false);
});

test("quem chama uma rota de IA pede o consentimento", () => {
  const raiz = new URL("../", import.meta.url);
  const usam = fs.readdirSync(raiz).filter((f) => f.endsWith(".jsx"))
    .filter((f) => /fetch\("\/api\/(ler-talao|receita-video)"/.test(fs.readFileSync(new URL(f, raiz), "utf8")));
  assert.deepEqual(usam.sort(), ["ImportarReceita.jsx", "SecaoTaloes.jsx"]);
  for (const f of usam) assert.match(fs.readFileSync(new URL(f, raiz), "utf8"), /temConsentimentoIA\("(talao|receita)"\)/);
});
