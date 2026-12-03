import { test } from "node:test";
import assert from "node:assert/strict";
import { urlImagemPrecos, lerImagemPrecos, diaCurto, LIMITES } from "../lib/imagemPrecos.js";

const BASE = "https://xn--poupej-uta.com";
const ler = (url) => lerImagemPrecos(new URL(url).searchParams);

test("ida e volta: o que a página manda é o que a imagem desenha", () => {
  const url = urlImagemPrecos(BASE, {
    rotulo: "Preço hoje · por kg",
    titulo: "Azeite: onde é mais barato",
    linhas: [{ nome: "Auchan", valor: "6,49 €/l" }, { nome: "Pingo Doce", valor: "6,99 €/l", sub: "Gallo" }],
    nota: "Preços online a 2 dez.",
  });
  assert.ok(url.startsWith(`${BASE}/api/og?v=precos&`));
  const d = ler(url);
  assert.equal(d.titulo, "Azeite: onde é mais barato");
  assert.equal(d.rotulo, "Preço hoje · por kg");
  assert.deepEqual(d.linhas, [{ nome: "Auchan", valor: "6,49 €/l", sub: "" }, { nome: "Pingo Doce", valor: "6,99 €/l", sub: "Gallo" }]);
  assert.equal(d.destaque, true);
  assert.equal(d.quadrado, false);
});

test("sem linhas com preço não há imagem (fica a genérica)", () => {
  assert.equal(urlImagemPrecos(BASE, { titulo: "X", linhas: [] }), null);
  assert.equal(urlImagemPrecos(BASE, { titulo: "X", linhas: [{ nome: "Auchan", valor: "" }] }), null);
  assert.equal(urlImagemPrecos(BASE, { titulo: "", linhas: [{ nome: "Auchan", valor: "1 €" }] }), null);
});

test("corta textos e linhas a mais, e o separador não parte as linhas", () => {
  const longo = "a".repeat(200);
  const linhas = Array.from({ length: 9 }, (_, i) => ({ nome: `Loja~${i}`, valor: `${i} €` }));
  const d = ler(urlImagemPrecos(BASE, { titulo: longo, linhas }));
  assert.equal(d.titulo.length, LIMITES.titulo);
  assert.equal(d.linhas.length, LIMITES.linhas);
  assert.equal(d.linhas[0].nome, "Loja 0");
});

test("o 2.º grupo só existe no quadrado", () => {
  const base = { titulo: "Semana", linhas: [{ nome: "A", valor: "1 €" }], subtitulo: "Combustível", linhas2: [{ nome: "Gasóleo", valor: "2,054 €" }] };
  assert.equal(ler(urlImagemPrecos(BASE, base)).linhas2.length, 0);
  const q = ler(urlImagemPrecos(BASE, { ...base, quadrado: true }));
  assert.equal(q.quadrado, true);
  assert.equal(q.subtitulo, "Combustível");
  assert.deepEqual(q.linhas2, [{ nome: "Gasóleo", valor: "2,054 €", sub: "" }]);
});

test("URLs vindos de fora: lixo é ignorado", () => {
  const d = lerImagemPrecos(new URLSearchParams("v=precos&l=semvalor&l=~1%20€&l=Ok~2%20€&m=X~1&h=0"));
  assert.deepEqual(d.linhas, [{ nome: "Ok", valor: "2 €", sub: "" }]);
  assert.equal(d.linhas2.length, 0);
  assert.equal(d.destaque, false);
  assert.equal(d.titulo, "Preços de hoje");
});

test("diaCurto", () => {
  assert.equal(diaCurto("2026-12-02"), "2 dez.");
  assert.equal(diaCurto("2026-01-15T10:00:00Z"), "15 jan.");
  assert.equal(diaCurto(""), "");
  assert.equal(diaCurto(null), "");
});

import { combustivelDaSemana, montarSemana } from "../lib/imagemSemana.js";

const MEDIAS = [
  { dia: "2026-11-26", tipo: "Gasóleo", media: 2.108 }, { dia: "2026-11-26", tipo: "Gasolina 95", media: 1.909 },
  { dia: "2026-11-30", tipo: "Gasóleo", media: 2.087 },
  { dia: "2026-12-03", tipo: "Gasóleo", media: 2.054 }, { dia: "2026-12-03", tipo: "Gasolina 95", media: 1.876 },
  { dia: "2026-12-03", tipo: "GPL Auto", media: 1.108 },
];

test("combustível: média de hoje e diferença para ~7 dias antes", () => {
  const c = combustivelDaSemana(MEDIAS);
  assert.deepEqual(c.map((x) => x.tipo), ["Gasóleo", "Gasolina 95"]);
  assert.equal(c[0].media, 2.054);
  assert.equal(c[0].difCent, -5.4);
  assert.equal(c[1].difCent, -3.3);
  // Sem dia de comparação entre 5 e 9 dias antes: sem variação.
  assert.equal(combustivelDaSemana([{ dia: "2026-12-03", tipo: "Gasóleo", media: 2 }])[0].difCent, null);
  assert.deepEqual(combustivelDaSemana(null), []);
});

test("semana: imagem quadrada com cabaz e combustível, e texto", () => {
  const semana = { dia: "2026-11-30", empate: false, artigos: new Array(20).fill(0), lojas: [
    { nome: "Auchan", total: 45.12 }, { nome: "Continente", total: 46.03 }, { nome: "Pingo Doce", total: 47.9 }, { nome: "Intermarché", total: 49 },
  ] };
  const r = montarSemana(BASE, semana, combustivelDaSemana(MEDIAS));
  const d = ler(r.url);
  assert.equal(d.quadrado, true);
  assert.equal(d.linhas.length, 3);
  assert.equal(d.linhas[0].valor, "45,12 €");
  assert.equal(d.linhas2[0].valor, "2,054 €/L");
  assert.match(d.linhas2[0].sub, /Desceu 5,4 cênt/);
  assert.match(r.texto, /Auchan 45,12 € \(o mais barato\)/);
  assert.match(r.texto, /Gasóleo: 2,054 €\/L em média no país \(desceu 5,4 cênt\. numa semana\)/);
  assert.match(r.texto, /\?o=semana$/);
});

test("semana: só combustível, só cabaz, ou nada", () => {
  assert.equal(montarSemana(BASE, null, []), null);
  const soComb = montarSemana(BASE, null, combustivelDaSemana(MEDIAS));
  assert.equal(ler(soComb.url).titulo, "Combustível esta semana");
  const empate = montarSemana(BASE, { dia: "2026-11-30", empate: true, lojas: [{ nome: "A", total: 1 }, { nome: "B", total: 1.01 }] }, []);
  assert.equal(ler(empate.url).destaque, false);
  assert.doesNotMatch(empate.texto, /\(o mais barato\)/);
});
