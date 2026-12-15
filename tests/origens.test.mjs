import { test } from "node:test";
import assert from "node:assert/strict";
import { origemValida } from "../lib/protecao-api.js";

const pedido = (origin) => ({ headers: { origin } });

test("origens: só os nossos domínios e previews da nossa conta Vercel", () => {
  const antes = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    assert.equal(origemValida(pedido("https://xn--poupej-uta.com")), true);
    assert.equal(origemValida(pedido("https://poupeja-a1b2c3d4e-galha91s-projects.vercel.app")), true);
    assert.equal(origemValida(pedido("https://poupeja-git-ramo-galha91s-projects.vercel.app")), true);
    assert.equal(origemValida(pedido("https://atacante.vercel.app")), false);
    assert.equal(origemValida(pedido("https://poupeja-x-outro-projects.vercel.app")), false);
    assert.equal(origemValida(pedido("https://poupeja.com")), false);
  } finally {
    process.env.NODE_ENV = antes;
  }
});
