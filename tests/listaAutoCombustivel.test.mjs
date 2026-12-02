import { test } from "node:test";
import assert from "node:assert/strict";
import { resumoDeLinhas } from "../lib/resumoDeLinhas.js";
import { COMPARADAS } from "../lib/cobertura.js";
import { maisBaratoDe, urlNavegar } from "../lib/tipoCombustivel.js";

const [a, b] = COMPARADAS.map((c) => c.id);
const linha = (id, ca, cb) => ({ item: { id, nome: id }, custos: { [a]: { custo: ca }, [b]: { custo: cb } } });

test("resumoDeLinhas: loja única mais barata e a poupança", () => {
  const r = resumoDeLinhas([linha("leite", 1, 1.5), linha("ovos", 2, 2.2)]);
  assert.equal(r.loja, a);
  assert.equal(Math.round(r.total * 100), 300);
  assert.equal(Math.round(r.poupanca * 100), 70);
  assert.equal(r.artigos, 2);
});

test("resumoDeLinhas: sem preços não há resumo", () => {
  assert.equal(resumoDeLinhas([{ item: { id: 1, nome: "x" }, custos: {} }]), null);
  assert.equal(resumoDeLinhas([]), null);
});

test("combustível: género do rótulo e link do mapa", () => {
  assert.equal(maisBaratoDe("Gasóleo"), "Gasóleo mais barato");
  assert.equal(maisBaratoDe("Gasolina 95"), "Gasolina 95 mais barata");
  assert.match(urlNavegar({ lat: 38.7, lon: -9.2 }), /destination=38\.7,-9\.2$/);
});

test("semana nova: mantém os fixados, não repete a semana passada, sem ajustes antigos", async () => {
  const { gerarPlano, semanaNova, PREFS_PADRAO, alternarFixa } = await import("../lib/receitas/motor.js");
  let plano = gerarPlano(PREFS_PADRAO, { semente: 7 });
  plano = alternarFixa(plano, 0);
  plano = { ...plano, dias: plano.dias.map((d) => (d.dia === 4 ? { ...d, fora: true } : d)) };
  const novo = semanaNova(plano, { semente: 8 });
  assert.equal(novo.dias[0].id, plano.dias[0].id);
  assert.ok(novo.dias[0].fixa);
  const antes = new Set(plano.dias.slice(1).map((d) => d.id));
  const repetidas = novo.dias.slice(1).filter((d) => antes.has(d.id)).length;
  assert.equal(repetidas, 0);
  assert.ok(!novo.dias.some((d) => d.fora));
});

test("lembrete: resumo limpo e bloco do email só com dados recentes", async () => {
  const { limparResumo, blocoResumo, validarLembrete } = await import("../lib/lembreteCompras.js");
  assert.equal(limparResumo({ nome: "", total: 3 }), null);
  assert.equal(limparResumo({ nome: "Pingo Doce", total: -1 }), null);
  const r = limparResumo({ nome: "Pingo <b>Doce", total: 12.345, poupanca: 2.1, loja: "x" });
  assert.equal(r.nome, "Pingo bDoce");
  assert.equal(r.total, 12.35);
  assert.equal(r.loja, undefined);
  const hoje = new Date(r.em);
  assert.match(blocoResumo(r, hoje), /Mais barata no Pingo bDoce: 12,35 €/);
  assert.match(blocoResumo(r, hoje), /hoje/);
  assert.equal(blocoResumo(r, new Date(hoje.getTime() + 20 * 864e5)), "");
  const v = validarLembrete({ email: "a@b.pt", dia: 6, itens: ["leite"], consentimento: true, resumo: { nome: "Aldi", total: 5 } });
  assert.equal(v.lembrete.resumo.nome, "Aldi");
});
