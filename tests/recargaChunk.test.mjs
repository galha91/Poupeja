import { test } from "node:test";
import assert from "node:assert/strict";
import { recarregarSeChunk } from "../lib/recargaChunk.js";

test("pedaço que já não existe: recarrega uma vez por 10 minutos, e só nesse erro", () => {
  const m = new Map(), guarda = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  let n = 0; const recarregar = () => n++;
  const t = 1e12;
  assert.equal(recarregarSeChunk("ChunkLoadError: Loading chunk 12 failed.", { agora: t, guarda, recarregar }), true);
  assert.equal(recarregarSeChunk("ChunkLoadError: Loading chunk 12 failed.", { agora: t + 1000, guarda, recarregar }), false);
  assert.equal(recarregarSeChunk("TypeError: x is null", { agora: t, guarda, recarregar }), false);
  assert.equal(recarregarSeChunk("Loading chunk 3 failed", { agora: t + 700000, guarda, recarregar }), true);
  assert.equal(n, 2);
});
