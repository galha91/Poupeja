import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

/*
 * O BCE falha: as páginas da Euribor não podem trocar a página boa por uma
 * vazia (21/12/2026). Servidor local no lugar do Data Portal.
 */
const OBS = { dataSets: [{ series: { "0:0:0:0:0:0:0": { observations: { 0: [2.5], 1: [2.4] } } } }], structure: { dimensions: { observation: [{ values: [{ id: "2026-10" }, { id: "2026-11" }] }] } } };

function servidor(respostas) {
  let pedidos = 0;
  const srv = http.createServer((req, res) => {
    const r = respostas(++pedidos, req.url);
    res.writeHead(r.estado, { "Content-Type": "application/json" });
    res.end(JSON.stringify(r.corpo ?? {}));
  });
  return new Promise((ok) => srv.listen(0, () => ok({ srv, porta: srv.address().port, pedidos: () => pedidos })));
}
async function carregar(porta) {
  process.env.BCE_API = `http://127.0.0.1:${porta}`;
  process.env.BCE_ESPERA_MS = "5";
  return import(`../lib/euriborDados.js?t=${Math.random()}`);
}

test("euribor: repete uma vez e fica com a série quando a segunda tentativa funciona", async () => {
  const s = await servidor((n) => (n <= 3 ? { estado: 503 } : { estado: 200, corpo: OBS }));
  const { seriesEuribor } = await carregar(s.porta);
  const series = await seriesEuribor();
  assert.ok(Object.values(series).every((x) => x.length === 2), JSON.stringify(series));
  s.srv.close();
});

test("euribor: com o BCE em baixo devolve as últimas séries boas, ou falha sem elas", async () => {
  let em_baixo = false;
  const s = await servidor(() => (em_baixo ? { estado: 500 } : { estado: 200, corpo: OBS }));
  const mod = await carregar(s.porta);
  const boas = await mod.seriesEuribor();
  assert.ok(Object.values(boas).every((x) => x.length === 2));
  em_baixo = true;
  // Dentro do prazo da cache: não vai ao BCE.
  assert.deepEqual(await mod.seriesEuribor(), boas);
  s.srv.close();

  // Sem nada em memória e o BCE em baixo: séries vazias, e fora do build a página não se regenera.
  const s2 = await servidor(() => ({ estado: 500 }));
  const mod2 = await carregar(s2.porta);
  const vazias = await mod2.seriesEuribor();
  assert.ok(Object.values(vazias).every((x) => x.length === 0));
  assert.throws(() => mod2.exigirSeries(vazias), /BCE não respondeu/);
  s2.srv.close();
});

test("exigirSeries: com dados passa; no build aceita sem dados", async () => {
  const { exigirSeries } = await import(`../lib/euriborDados.js?t=${Math.random()}`);
  const com = { "3m": [{ periodo: "2026-11", valor: 2.4 }] };
  assert.equal(exigirSeries(com), com);
  const antes = process.env.NEXT_PHASE;
  process.env.NEXT_PHASE = "phase-production-build";
  assert.deepEqual(exigirSeries({ "3m": [] }), { "3m": [] });
  if (antes === undefined) delete process.env.NEXT_PHASE; else process.env.NEXT_PHASE = antes;
});
