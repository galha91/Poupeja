import { test } from "node:test";
import assert from "node:assert/strict";
import { textosDasPaginas, promosDoTexto, promosDoFolheto, validadeDoUrl } from "../lib/folhetoIntermarche.js";

// Texto como vem no folheto do iPaper: o preço partido em pedaços antes da linha.
const PAGINA = "AQUI POUPA * % 30 8,49 € * /Unid. , 89 € /Unid. 5 PAPA FIGOS Vinho DOC Douro Tinto, Branco 0,75 L - 7,85€/L "
  + "AQUI POUPA * % 58 12,09 € * /Unid. , 99 € /Unid. 4 AZEITE VIRGEM EXTRA Oliveira da Serra Seleção Ouro 0,75 L - 6,65€/L "
  + "BORREGO Importado Inteiro, Metades 17 , 99 € /kg "
  + "AQUI POUPA * % 9 50 ,99 19,99€ * /Pack € CERVEJA Super Bock Mini Pack: 20 x 0,25 L T.P. - 2,00€/L 14 , 35 € /Pack CERVEJA Sagres Mini Pack: 30 x 0,25 L - T.P. 1,91€/L";

test("folheto Intermarché: preço da embalagem confirmado pelos cêntimos impressos", () => {
  const p = promosDoTexto(PAGINA);
  const vinho = p.find((x) => x.nome.startsWith("PAPA FIGOS"));
  assert.equal(vinho.preco, 5.89);
  assert.equal(vinho.unidade, "l");
  const azeite = p.find((x) => x.nome.startsWith("AZEITE VIRGEM EXTRA Oliveira"));
  assert.equal(azeite.preco, 4.99, "0,75 × 6,65 = 4,9875 → 4,99 impresso");
  const sagres = p.find((x) => /Sagres/.test(x.nome));
  assert.equal(sagres.preco, 14.35);
  assert.equal(sagres.quantidade, "30 x 0,25 L");
});

test("folheto Intermarché: sem os cêntimos impressos, o artigo fica de fora", () => {
  assert.equal(promosDoTexto("CAFÉ Delta 250 g - 15,96€/kg").length, 0);
  // Ao peso sem embalagem nunca entra.
  assert.equal(promosDoTexto("BORREGO Importado Inteiro, Metades 17 , 99 € /kg").length, 0);
});

test("folheto Intermarché: sem repetidos entre páginas", () => {
  assert.equal(promosDoFolheto([PAGINA, PAGINA]).length, promosDoTexto(PAGINA).length);
});

test("folheto Intermarché: texto das páginas tirado do HTML", () => {
  const html = `<script>var x = {"a":1,"pageTexts":["um \\"dois\\" ]","tr]ês"],"b":2};</script>`;
  assert.deepEqual(textosDasPaginas(html), ['um "dois" ]', "tr]ês"]);
  assert.deepEqual(textosDasPaginas("<html></html>"), []);
});

test("folheto Intermarché: validade a partir do endereço", () => {
  assert.deepEqual(validadeDoUrl("https://folhetos.intermarche.pt/2026/dezembro/semana-51/folheto-semanal-super-17-a-24-dezembro/"), { de: "2026-12-17", ate: "2026-12-24" });
  assert.deepEqual(validadeDoUrl("https://folhetos.intermarche.pt/2026/dezembro/semana-53/folheto-semanal-mini-28-dezembro-a-3-janeiro/"), { de: "2026-12-28", ate: "2027-01-03" });
  assert.equal(validadeDoUrl("https://folhetos.intermarche.pt/qualquer-coisa/"), null);
});
