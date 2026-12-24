import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

/*
 * Todas as páginas têm o topo verde. Uma página nova usa LayoutPublico com
 * <TopoPagina> à volta do título (ver qualquer calculadora), ou a classe
 * .pj-topo quando tem desenho próprio. Se este teste falhar, falta isso.
 */
const RAIZ = path.resolve(import.meta.dirname, "..");
const SEM_ECRA = ["pages/_app.js", "pages/_document.js", "pages/sitemap.xml.js", "pages/sitemaps/[n].js"];
const REENCAMINHA = ["pages/confirmar.jsx"]; // 1,5 s de espera, todo verde

function paginas(dir) {
  return fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true }).flatMap((f) => {
    const p = `${dir}/${f.name}`;
    if (f.isDirectory()) return p === "pages/api" ? [] : paginas(p);
    return /\.jsx?$/.test(f.name) ? [p] : [];
  });
}
const ler = (p) => fs.readFileSync(path.join(RAIZ, p), "utf8").replace(/\/\*[\s\S]*?\*\//g, ""); // sem comentários
const temTopo = (src) => /<TopoPagina>|className="[^"]*pj-topo/.test(src);

test("todas as páginas têm o topo verde", () => {
  const falta = paginas("pages").filter((p) => {
    if (SEM_ECRA.includes(p) || REENCAMINHA.includes(p)) return false;
    const src = ler(p);
    if (temTopo(src)) return false;
    // Páginas finas que só mostram um componente partilhado (ex.: PaginaTipoCombustivel).
    const usados = [...src.matchAll(/from "((?:\.\.\/)+)([A-Z]\w+)"/g)].map((m) => `${m[2]}.jsx`).filter((f) => f !== "LayoutPublico.jsx" && fs.existsSync(path.join(RAIZ, f)));
    return !usados.some((f) => temTopo(ler(f)));
  });
  assert.deepEqual(falta, []);
});

test("quem usa LayoutPublico põe o título dentro do topo", () => {
  const falta = [...paginas("pages"), ...fs.readdirSync(RAIZ).filter((f) => f.endsWith(".jsx") && f !== "LayoutPublico.jsx")]
    .filter((p) => { const s = ler(p); return s.includes("<LayoutPublico") && (s.match(/<h1/g) || []).length > (s.match(/<TopoPagina>/g) || []).length; });
  assert.deepEqual(falta, []);
});
