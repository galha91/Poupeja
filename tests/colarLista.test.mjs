import test from "node:test";
import assert from "node:assert/strict";
import { lerListaColada, lerArtigo, juntarColados } from "../lib/colarLista.js";
import { doCatalogo } from "../lib/catalogoLista.js";
import { seloPreco } from "../lib/historicoPrecos.js";
import { seloDaLinha } from "../lib/seloLista.js";

const ler = (t) => lerListaColada(t, doCatalogo);
const curto = (t) => ler(t).artigos.map((a) => `${a.nome}|${a.kg ? `${a.kg}kg` : a.qty}`);

test("mensagens copiadas do WhatsApp: sem data, hora nem nome", () => {
  assert.deepEqual(curto("[27/12/26, 10:33:10] Ana: 2 leites\n27/12/26, 10:34 - Zé Silva: arroz agulha\n[27/12/26, 10:35] Ana: https://x.pt\n[27/12/26, 10:36] Ana: <Media omitted>"),
    ["Leite meio-gordo|2", "Arroz agulha|1"]);
});

test("quantidades e pesos escritos de várias maneiras", () => {
  const casos = {
    "2x leite magro": ["Leite magro", 2, null], "leite magro x3": ["Leite magro", 3, null], "Leite magro (2)": ["Leite magro", 2, null],
    "2 pacotes de arroz": ["Arroz", 2, null], "duas latas de atum": ["Atum", 2, null], "1,5 kg de maçãs": ["Maçãs", 1, 1.5],
    "batatas 2kg": ["Batatas", 1, 2], "500g carne picada": ["Carne picada", 1, 0.5], "meio quilo de fiambre": ["Fiambre", 1, 0.5],
    "1 dúzia de ovos": ["Ovos", 1, null], "meia dúzia de ovos": ["Ovos", 1, null], "12 ovos": ["Ovos", 1, null], "24 ovos": ["Ovos", 2, null],
    "7up": ["7up", 1, null], "gel de banho": ["Gel de banho", 1, null], "2 gelados": ["Gelados", 2, null], "uma garrafa de azeite": ["Azeite", 1, null],
    "2 limões": ["Limões", 2, null], "umas bolachas": ["Umas bolachas", 1, null],
  };
  for (const [t, [nome, qty, kg]] of Object.entries(casos)) assert.deepEqual(lerArtigo(t), { nome, qty, kg }, t);
});

test("marcadores, emojis, vírgulas e linhas que não são artigos", () => {
  assert.deepEqual(curto("Lista de compras:\n- 🥛 leite magro\n• [ ] ovos\n1. azeite\n[x] manteiga\nTalho:\nNão te esqueças de passar na farmácia antes das sete"),
    ["Leite magro|1", "Ovos|1", "Azeite|1"]);
  assert.deepEqual(curto("leite magro, 1,5 kg de bananas e ovos"), ["Leite magro|1", "Bananas|1.5kg", "Ovos|1"]);
  assert.equal(ler("").artigos.length, 0);
  assert.equal(ler("arroz\n".repeat(5)).artigos[0].qty, 5);
  assert.ok(ler(Array.from({ length: 300 }, (_, i) => `coisa${String.fromCharCode(97 + i % 26)}${String.fromCharCode(97 + (i / 26 | 0))}`).join("\n")).artigos.length <= 60);
});

test("palavra solta conta como o tipo habitual e a geral fica dita", () => {
  const [p, c] = ler("pão\ncarne").artigos;
  assert.deepEqual([p.nome, p.palavra], ["Pão de forma", "Pão"]);
  assert.equal(c.geral, true);
});

test("juntar: soma ao que já lá está, pela ordem escrita, sem ids repetidos", () => {
  const antes = [{ id: 1, nome: "Leite magro", qty: 1, feito: false }, { id: 2, nome: "Arroz agulha", qty: 1, feito: true }];
  const r = juntarColados(antes, ler("ovos\n2 leite magro\nbananas\n2 kg de batatas\narroz agulha").artigos, { doCatalogo });
  assert.deepEqual(r.map((i) => `${i.nome}|${i.kg || i.qty}|${!!i.feito}`),
    ["Ovos|1|false", "Bananas|1|false", "Batatas|2|false", "Arroz agulha|1|false", "Leite magro|3|false", "Arroz agulha|1|true"]);
  assert.equal(new Set(r.map((i) => i.id)).size, r.length);
});

const h = (min, max, dias = 20) => ({ minimo: { valor: min }, maximo: { valor: max }, dias });
test("selo: só com uma semana de dias e preço que mexe", () => {
  assert.equal(seloPreco(1, 1, h(1, 1.5)), "bom");
  assert.equal(seloPreco(1.5, 1.5, h(1, 1.5)), "alto");
  assert.equal(seloPreco(1.25, 1.25, h(1, 1.5)), null);
  assert.equal(seloPreco(1, 1, h(1, 1.5, 6)), null);
  assert.equal(seloPreco(1, 1, h(1, 1.01)), null);
  assert.equal(seloPreco(1, 1, null), null);
});

test("selo: uma loja cara num dia normal não é «acima do habitual»", () => {
  assert.equal(seloPreco(2, 1.2, h(1, 1.5)), null);
});

test("selo da linha: fora os preços guardados e a escolha à mão", () => {
  const p = { id: 1, loja: "continente", nome: "Arroz", preco: 1, precoUnidade: 1, qtdBase: 1, unidade: "kg", nomeUnidade: "kg", relevancia: 2 };
  const l = { dados: { produtos: [p], modo: "unidade", historico: h(1, 1.5) }, custos: { continente: { produto: p, custo: 1 } } };
  assert.equal(seloDaLinha(l, "continente").tipo, "bom");
  assert.equal(seloDaLinha({ ...l, guardado: true }, "continente"), null);
  assert.equal(seloDaLinha({ ...l, custos: { continente: { produto: p, custo: 1, escolhido: true } } }, "continente"), null);
  assert.equal(seloDaLinha(l, "auchan"), null);
});
