import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const raiz = new URL("../", import.meta.url);
const ler = (f) => readFileSync(new URL(f, raiz), "utf8");

test("todos os simuladores públicos usam as mesmas peças e mostram logo um resultado", () => {
  const fs = [...readdirSync(raiz).filter((f) => /^Calculadora.*\.jsx$/.test(f)), "SimuladorCredito.jsx", "EscalaoIRS.jsx", "VerificadorTarifaSocial.jsx"];
  assert.ok(fs.length >= 15);
  for (const f of fs) {
    const s = ler(f);
    assert.match(s, /from "\.\/PecasSimulador"/, f);
    assert.match(s, /<Simulador resultado=/, f);
    assert.doesNotMatch(s, /<select|type="number"/, `${f}: usar Opcoes e Deslizar`);
  }
});

test("paraNumero lê os números como se escrevem em Portugal", () => {
  const s = ler("PecasSimulador.jsx");
  const corpo = s.slice(s.indexOf("export function paraNumero"), s.indexOf("\n}\n", s.indexOf("export function paraNumero")) + 2).replace("export ", "");
  const paraNumero = new Function(`${corpo}; return paraNumero;`)();
  for (const [t, n] of [["150 000", 150000], ["150.000", 150000], ["1.234.567,5", 1234567.5], ["1500,50", 1500.5], ["0.21", 0.21], ["2.5", 2.5], ["", 0], [null, 0], ["1,", 1], ["abc", 0]]) assert.equal(paraNumero(t), n, String(t));
});

test("símbolos de lojas e postos: ícone do site da marca, nunca iniciais", () => {
  for (const f of ["LogoPosto.jsx", "LogoMini.jsx", "LogoLoja.jsx"]) {
    const s = ler(f).replace(/\/\*[\s\S]*?\*\//g, "");
    assert.doesNotMatch(s, /slice\(0, ?[12]\)\.toUpperCase|clearbit/i, f);
  }
});
