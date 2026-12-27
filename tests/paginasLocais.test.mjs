import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { atualizarPaginasLocais } from "../cloudflare/paginasLocais.mjs";
import { lerPaginaMarca } from "../lib/paginasMarca.js";

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "pj-"));
const ficheiro = path.join(pasta, "c/paginas.json");
const linha = (tipo, slug, hash) => ({ tipo, slug, hash, indexavel: true, props: { slug, hash } });
const meta = { tipo: "meta", slug: "estado", props: { geradoEm: new Date().toISOString() } };

/* Um Supabase a fingir: responde às três consultas e conta as linhas completas. */
function base(linhas) {
  const b = { linhas, completas: 0, esconder: 0 };
  b.fetch = async (u) => {
    const p = new URL(u).searchParams;
    let r;
    if (p.get("tipo") === "eq.meta") r = [meta];
    else if (p.get("select").includes("props")) {
      const slugs = p.get("slug").slice(4, -1).split(",");
      r = b.linhas.filter((l) => `eq.${l.tipo}` === p.get("tipo") && slugs.includes(l.slug)).slice(b.esconder);
      b.completas += r.length;
    } else r = b.linhas.slice(+p.get("offset"), +p.get("offset") + +p.get("limit")).map(({ props, ...l }) => l);
    return new Response(JSON.stringify(r));
  };
  return b;
}
const correr = (b) => atualizarPaginasLocais(ficheiro, { url: "https://x.test", chave: "k", fetch: b.fetch });

test("a segunda publicação só pede as linhas que mudaram, e larga as que saíram", async () => {
  const b = base([...Array.from({ length: 1150 }, (_, i) => linha("produto", `p-${i}`, "a")), linha("marca", "mimosa", "a")]);
  assert.equal((await correr(b)).linhas.length, 1151);
  assert.equal(b.completas, 1151);
  b.completas = 0;
  assert.equal((await correr(b)).pedidas, 0);
  assert.equal(b.completas, 0);
  b.linhas = [linha("produto", "p-1", "novo"), ...b.linhas.slice(2)]; // sai p-0, muda p-1
  const r = await correr(b);
  assert.deepEqual([r.linhas.length, b.completas], [1150, 1]);
  assert.equal(r.linhas.find((l) => l.slug === "p-1").props.hash, "novo");
});

test("leitura incompleta: não se publica", async () => {
  fs.rmSync(ficheiro);
  const b = base(Array.from({ length: 50 }, (_, i) => linha("produto", `p-${i}`, "a")));
  b.esconder = 20;
  await assert.rejects(correr(b), /faltam 20 linhas/);
});

test("ao gerar o site, as páginas leem a cópia e não a base de dados", async () => {
  await correr(base([linha("produto", "leite", "a")]));
  process.env.PAGINAS_MARCA_LOCAL = ficheiro;
  try {
    assert.deepEqual(await lerPaginaMarca("produto", "leite"), { estado: "ok", props: { slug: "leite", hash: "a" } });
    assert.deepEqual(await lerPaginaMarca("marca", "leite"), { estado: "nao-existe" });
  } finally { delete process.env.PAGINAS_MARCA_LOCAL; fs.rmSync(pasta, { recursive: true, force: true }); }
});
