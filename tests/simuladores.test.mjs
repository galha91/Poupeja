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

test("o total mostrado numa loja leva também os artigos que nem todas têm", async () => {
  const { otimizarCabaz, custoForaDaComparacao } = await import("../lib/cabaz.js");
  const linhas = [
    { item: { id: 1 }, custos: { a: { custo: 1.1 }, b: { custo: 1.5 } } }, { item: { id: 2 }, custos: { a: { custo: 2.2 }, b: { custo: 2 } } },
    { item: { id: 3 }, custos: { a: { custo: 3 }, b: { custo: 3 } } }, { item: { id: 4 }, custos: { a: { custo: 1 }, b: { custo: 1 } } },
    { item: { id: 5 }, custos: { a: { custo: 0.99 } } },
  ];
  const r = otimizarCabaz(linhas.map((l) => ({ id: String(l.item.id), custos: Object.fromEntries(Object.entries(l.custos).map(([s, c]) => [s, c.custo])) })), ["a", "b"]);
  assert.equal(r.unica.loja, "a");
  assert.equal(r.unica.total, 7.3);
  assert.equal(custoForaDaComparacao(linhas, r.comparaveis, "a"), 0.99);
  assert.equal(custoForaDaComparacao(linhas, r.comparaveis, "b"), 0);
});
