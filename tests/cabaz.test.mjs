import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { calcularCabaz, escolherArtigos, legenda, MAX_GANCHO } from "../scripts/cabaz/calcular.mjs";

const config = JSON.parse(fs.readFileSync(new URL("../data/cabazes-social.json", import.meta.url)));

// Preço de 1 por unidade em todas as lojas, exceto onde se diz.
function linhas(tema, ajustes = {}) {
  const out = [];
  for (const a of config.temas[tema].artigos) for (const l of config.lojas) out.push({ q: a.q, loja: l, valor: ajustes[`${a.q}|${l}`] ?? 1, dia: "2026-11-04" });
  return out;
}

test("os temas só têm artigos com q único e qtd positiva", () => {
  for (const [id, t] of Object.entries(config.temas)) {
    const qs = t.artigos.map((a) => a.q);
    assert.equal(new Set(qs).size, qs.length, `q repetido em ${id}`);
    assert.ok(qs.length >= 12, `${id} precisa de pelo menos 12 artigos para variar`);
    assert.ok(t.artigos.every((a) => a.qtd > 0 && a.nome && a.rotulo), id);
  }
});

test("cabaz: 10 artigos, totais e poupança certos", () => {
  const ajustes = {};
  for (const a of config.temas.despensa.artigos) { ajustes[`${a.q}|auchan`] = 2; }
  const c = calcularCabaz({ tema: "despensa", config, linhas: linhas("despensa", ajustes) });
  assert.equal(c.itens.length, 10);
  assert.equal(c.maisCara, "auchan");
  assert.notEqual(c.maisBarata, "auchan");
  const soma = c.itens.reduce((s, i) => s + i.custos.continente, 0);
  assert.ok(Math.abs(c.totais.continente - soma) < 0.02);
  assert.ok(c.poupanca > 0 && c.poupancaPct > 0);
  assert.match(legenda(c), /10 artigos da despensa/);
});

test("artigos que saíram há mais tempo têm prioridade", () => {
  const usados = {};
  // Só os 12 primeiros: o tema cresce, o teste não deve depender do tamanho.
  const artigos = config.temas.despensa.artigos.slice(0, 12);
  ["2026-11-02", "2026-11-03", "2026-11-04"].forEach((d, k) => (usados[artigos[k].q] = d));
  const { escolhidos } = escolherArtigos(artigos, linhas("despensa"), config.lojas, usados);
  assert.equal(escolhidos.length, 10);
  // 12 artigos, 10 lugares: ficam de fora os 2 usados mais recentemente.
  for (const a of artigos.slice(1, 3)) assert.ok(!escolhidos.some((e) => e.q === a.q), "recentes ficam de fora");
  assert.ok(escolhidos.some((e) => e.q === artigos[0].q));
});

test("artigo sem preço numa loja ou com preços incomparáveis sai do cabaz", () => {
  const artigos = config.temas.despensa.artigos;
  const l = linhas("despensa", { [`${artigos[0].q}|auchan`]: 10 }).filter((x) => !(x.q === artigos[1].q && x.loja === "lidl"));
  const semUm = l.filter((x) => !(x.q === artigos[2].q && x.loja === "continente"));
  const { escolhidos } = escolherArtigos(artigos, semUm, config.lojas, {});
  assert.ok(!escolhidos.some((e) => e.q === artigos[0].q), "razão >3x");
  assert.ok(!escolhidos.some((e) => e.q === artigos[2].q), "falta uma loja");
});

test("falha se não há artigos comparáveis suficientes", () => {
  const curto = { ...config, temas: { despensa: { ...config.temas.despensa, artigos: config.temas.despensa.artigos.slice(0, 12) } } };
  const l = linhas("despensa").filter((x) => x.q !== "arroz" && x.q !== "farinha" && x.q !== "azeite");
  assert.throws(() => calcularCabaz({ tema: "despensa", config: curto, linhas: l }), /comparáveis/);
});

test("artigos de preço consistente entram antes dos suspeitos (2x a 3x)", () => {
  const artigos = config.temas["jantar-de-semana"].artigos;
  const ajustes = {};
  // Os 3 primeiros ficam suspeitos: 2,5x entre lojas.
  for (const a of artigos.slice(0, 3)) ajustes[`${a.q}|auchan`] = 2.5;
  const { escolhidos, suspeitos } = escolherArtigos(artigos, linhas("jantar-de-semana", ajustes), config.lojas, {});
  assert.equal(escolhidos.length, 10);
  assert.deepEqual(suspeitos, [], "há artigos seguros que chegam");
  for (const a of artigos.slice(0, 3)) assert.ok(!escolhidos.some((e) => e.q === a.q));
});

test("vencedor que muda ao tirar um artigo conta como empate", () => {
  const artigos = config.temas.despensa.artigos;
  const ajustes = {};
  // Pingo Doce ganha só por causa de um artigo muito mais barato.
  for (const a of artigos) { ajustes[`${a.q}|pingo-doce`] = 1.03; ajustes[`${a.q}|continente`] = 1.2; ajustes[`${a.q}|apolonia`] = 1.2; }
  ajustes[`${artigos[0].q}|pingo-doce`] = 0.6;
  const c = calcularCabaz({ tema: "despensa", config, linhas: linhas("despensa", ajustes) });
  assert.equal(c.maisBarata, "pingo-doce");
  assert.equal(c.robusto, false);
  assert.equal(c.empate, true);
  assert.match(legenda(c), /quase empatam/);
});

test("vencedor claro não é empate; Apolónia leva o artigo feminino", () => {
  const ajustes = {};
  for (const a of config.temas.despensa.artigos) { ajustes[`${a.q}|apolonia`] = 1.8; ajustes[`${a.q}|auchan`] = 1.3; ajustes[`${a.q}|pingo-doce`] = 1.2; }
  const c = calcularCabaz({ tema: "despensa", config, linhas: linhas("despensa", ajustes) });
  assert.equal(c.maisBarata, "continente");
  assert.equal(c.empate, false);
  assert.match(legenda(c), /na Apolónia/);
});

// Regra da legenda (docs/cabaz-social.md): gancho curto, números com data,
// um só apelo, "Compara grátis: link na bio." e exatamente 5 hashtags.
test("a legenda cumpre a regra em todos os temas, com e sem empate", () => {
  const emojis = (t) => (t.match(/\p{Extended_Pictographic}/gu) || []).length;
  const genericas = ["#portugal", "#poupar", "#poupanca", "#supermercado", "#dicasdepoupanca", "#fyp", "#viral"];
  for (const tema of Object.keys(config.temas)) {
    assert.ok(config.temas[tema].social?.contexto && config.temas[tema].social?.hashtag && config.temas[tema].social?.apelo, `${tema} sem dados da legenda`);
    for (const ajustes of [{}, Object.fromEntries(config.temas[tema].artigos.flatMap((a) => [[`${a.q}|apolonia`, 1.8], [`${a.q}|auchan`, 1.3], [`${a.q}|pingo-doce`, 1.2]]))]) {
      const c = calcularCabaz({ tema, config, linhas: linhas(tema, ajustes) });
      const texto = legenda(c);
      const [gancho] = texto.split("\n");
      assert.ok([...gancho].length <= MAX_GANCHO, `gancho longo: ${gancho}`);
      assert.ok(emojis(gancho) <= 1, "no máximo 1 emoji no gancho");
      assert.match(texto, /Comparei os preços do supermercado/);
      assert.match(texto, /04\/11\/2026; os preços podem variar\./);
      assert.match(texto, /\d+,\d{2} €/);
      assert.match(texto, /Compara grátis: link na bio\./);
      assert.equal((texto.match(/\b(Guarda|Envia)\b/g) || []).length, 1, "um só apelo");
      const tags = texto.trim().split("\n").pop().split(" ");
      assert.equal(tags.length, 5);
      assert.equal(new Set(tags).size, 5);
      for (const t of tags) {
        assert.match(t, /^#[a-z0-9]+$/);
        assert.ok(!genericas.includes(t), `hashtag genérica: ${t}`);
      }
      assert.equal((texto.match(/#/g) || []).length, 5, "hashtags só no fim");
    }
  }
});

test("loja sem preços recentes sai do cabaz em vez de o impedir", () => {
  const l = linhas("despensa", {}).filter((x) => x.loja !== "continente");
  const c = calcularCabaz({ tema: "despensa", config, linhas: l });
  assert.deepEqual(c.lojas, config.lojas.filter((x) => x !== "continente"));
  assert.equal(c.itens.length, 10);
  assert.ok(!("continente" in c.totais));
  assert.doesNotMatch(legenda(c), /continente|undefined|NaN|4 supermercados/i);
});

test("com menos de 3 lojas não há cabaz", () => {
  const l = linhas("despensa", {}).filter((x) => !["continente", "auchan"].includes(x.loja));
  assert.throws(() => calcularCabaz({ tema: "despensa", config, linhas: l }), /lojas com preços/);
});
