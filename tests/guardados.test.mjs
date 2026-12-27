import { test } from "node:test";
import assert from "node:assert/strict";
import { juntarGuardados, juntarTaloes, regexSemAcentos, comReserva, PAUSA_RECUSA_MS } from "../lib/supermercados/guardados.js";
import { LOJAS, LOJAS_HOJE, pesquisarTudo } from "../lib/supermercados/index.js";
import { linhasMarca } from "../lib/supermercados/historico.js";
import { artigosDeTalao } from "../lib/precosTalao.js";

test("o Continente entra ao vivo nos preços de hoje, sem a reserva", () => {
  const c = LOJAS.find((l) => l.id === "continente");
  const h = LOJAS_HOJE.find((l) => l.id === "continente");
  assert.equal(c.aoVivo.id, "continente");
  assert.equal(h, c.hoje);
  assert.equal(LOJAS_HOJE.length, LOJAS.length);
});

const leite = (extra = {}) => ({ id: "1", nome: "Leite Meio Gordo 1 L", marca: "X", quantidade: "1 L", preco: 0.82, precoUnidade: 0.82, unidade: "l", ...extra });
function cenario(erro) {
  const c = { pedidos: 0, relogio: 0, erro };
  const viva = { id: "continente", nome: "Continente", async pesquisar() { c.pedidos++; if (c.erro) throw new Error(c.erro); return [leite()]; } };
  c.loja = comReserva(viva, { guardados: async () => [leite({ preco: 0.9, precoUnidade: 0.9, vistoEm: "2026-12-22" })], agora: () => c.relogio });
  return c;
}

test("site a responder: preço de hoje, sem data", async () => {
  const r = await pesquisarTudo("leite meio gordo", [cenario().loja]);
  assert.equal(r.produtos[0].preco, 0.82);
  assert.equal(r.produtos[0].vistoEm, undefined);
  assert.equal(r.lojas[0].guardada, undefined);
});

test("site a recusar: preço guardado com data, e não se insiste durante a pausa", async () => {
  const c = cenario("HTTP 403");
  for (let i = 0; i < 3; i++) {
    const r = await pesquisarTudo("leite meio gordo", [c.loja]);
    assert.deepEqual([r.produtos[0].preco, r.produtos[0].vistoEm, r.lojas[0].guardada], [0.9, "2026-12-22", true]);
  }
  assert.equal(c.pedidos, 1);
  c.erro = null;
  c.relogio = PAUSA_RECUSA_MS + 1;
  assert.equal((await pesquisarTudo("leite meio gordo", [c.loja])).produtos[0].preco, 0.82);
});

test("preços de hoje: a recusa é uma falha, nunca um preço guardado", async () => {
  const r = await pesquisarTudo("leite meio gordo", [cenario("HTTP 403").loja.hoje]);
  assert.equal(r.produtos.length, 0);
  assert.equal(r.lojas[0].ok, false);
});

test("uma recusa no histórico não tira a reserva a quem pesquisa", async () => {
  const c = cenario("HTTP 403");
  await pesquisarTudo("leite meio gordo", [c.loja.hoje]);
  const r = await pesquisarTudo("leite meio gordo", [c.loja]);
  assert.equal(r.produtos[0].vistoEm, "2026-12-22");
  assert.equal(c.pedidos, 1);
});

test("junta marca e embalagem num só produto, com a data do preço mais recente", () => {
  const r = juntarGuardados({
    marcas: [{ produto_id: "1", nome: "Leite Mimosa", marca: "Mimosa", qtd: "1", unidade: "l", preco: "0.99", url: "u", imagem: "i", ultimo_dia: "2026-12-20" }],
    embalagens: [{ produto_id: "1", nome: "Leite Mimosa", qtd: "1", unidade: "l", preco: "0.95", ultimo_dia: "2026-12-22" }, { produto_id: "2", nome: "Leite X", qtd: "6", unidade: "l", preco: "6", ultimo_dia: "2026-12-21" }],
    historico: [{ dia: "2026-12-22", preco: "1.19", valor: "1.19", unidade: "kg", produto: "Banana Continente" }, { dia: "2026-12-21", preco: "1.29", valor: "1.29", unidade: "kg", produto: "Banana Continente" }],
  });
  assert.equal(r.length, 3);
  assert.deepEqual([r[0].preco, r[0].vistoEm, r[0].marca, r[0].url], [0.95, "2026-12-22", "Mimosa", "u"]);
  assert.equal(r[1].precoUnidade, 1);
  assert.deepEqual([r[2].aoPeso, r[2].preco, r[2].vistoEm], [true, 1.19, "2026-12-22"]);
});

test("histórico de embalagem (preço diferente do €/kg) não passa por fruta ao peso", () => {
  assert.equal(juntarGuardados({ historico: [{ dia: "2026-12-21", preco: 5.69, valor: 1.14, unidade: "kg", produto: "Batata 5 kg" }] }).length, 0);
});

test("talão antigo não passa à frente de um preço guardado mais recente", () => {
  const talao = (data) => artigosDeTalao([{ nome: "Leite", nome_busca: "leite", preco: 0.5, preco_unidade: 0.5, unidade: "l", data }]);
  const g = [{ id: "1", vistoEm: "2026-12-22" }];
  assert.equal(juntarTaloes(g, talao("2026-12-04")).length, 1);
  assert.equal(juntarTaloes(g, talao("2026-12-27"))[1].vistoEm, "2026-12-27");
  assert.equal(juntarTaloes([], talao("2026-12-04")).length, 1);
});

test("um preço guardado nunca é gravado como visto hoje", () => {
  const p = { loja: "continente", id: "1", nome: "Leite Mimosa", marca: "Mimosa", relevancia: 2, preco: 1, precoUnidade: 1, qtdBase: 1, unidade: "l" };
  assert.equal(linhasMarca({ q: "leite", produtos: [p] }, "2026-12-24").length, 1);
  assert.equal(linhasMarca({ q: "leite", produtos: [{ ...p, vistoEm: "2026-12-22" }] }, "2026-12-24").length, 0);
});

test("pesquisa sem acentos encontra nomes com acentos", () => {
  assert.match("Café Moído", new RegExp(regexSemAcentos("cafe"), "i"));
  assert.match("Pão de Forma", new RegExp(regexSemAcentos("pao"), "i"));
});
