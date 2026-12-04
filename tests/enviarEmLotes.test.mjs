import test from "node:test";
import assert from "node:assert/strict";
import { enviarEmLotes, etiqueta } from "../lib/enviarEmail.js";

const msgs = (n) => Array.from({ length: n }, (_, i) => ({ to: `a${i}@x.pt`, tags: etiqueta("folhetos") }));

test("envia em lotes de 100 e conta recusados", async () => {
  const lotes = [], contados = [];
  const resend = { batch: { send: async (l) => { lotes.push(l.length); return { data: { data: [], errors: lotes.length === 1 ? [{ index: 0 }] : [] }, error: null }; } } };
  const r = await enviarEmLotes(resend, msgs(216), { pausaMs: 0, contar: async (t, n) => contados.push(n) });
  assert.deepEqual(lotes, [100, 100, 16]);
  assert.deepEqual(r, { enviados: 215, falhas: 1 });
  assert.deepEqual(contados, [99, 100, 16]);
});

test("um lote recusado não trava os seguintes", async () => {
  let n = 0;
  const resend = { batch: { send: async () => (++n === 1 ? { data: null, error: { name: "x" } } : { data: { data: [] }, error: null }) } };
  const r = await enviarEmLotes(resend, msgs(150), { pausaMs: 0, contar: async () => {} });
  assert.deepEqual(r, { enviados: 50, falhas: 100 });
});
