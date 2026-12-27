/*
 * Cópia local da tabela paginas_marca, para gerar o site sem a reler toda.
 *
 * Cada publicação pede ~9 000 páginas e cada uma lia a sua linha: ~35 MB de
 * tráfego do Supabase de cada vez (370 MB a 26 dez 2026, com várias
 * publicações no mesmo dia). A cópia fica na cache do GitHub Actions entre
 * publicações; aqui pede-se a lista de hashes e só as linhas que mudaram.
 */
import fs from "node:fs";
import path from "node:path";
import { fetchContado, terminarConsumo } from "../lib/consumoSupabase.js";

const TIPOS = ["produto", "marca", "artigo", "indice"];
const LOTE = 100, PAGINA = 1000, PARALELO = 6;
const chaveDe = (l) => `${l.tipo}|${l.slug}`;

function lerCopia(ficheiro) {
  try { return new Map(JSON.parse(fs.readFileSync(ficheiro, "utf8")).linhas.map((l) => [chaveDe(l), l])); } catch { return new Map(); }
}

/* Atualiza a cópia e devolve { linhas, pedidas }. Lança se faltar alguma coisa: não se publica com dados a menos. */
export async function atualizarPaginasLocais(ficheiro, { url, chave, fetch: f = fetchContado(url, chave) }) {
  const pedir = async (consulta) => {
    for (let t = 0; ; t++) {
      try {
        const r = await f(`${url}/rest/v1/paginas_marca?${consulta}`, { headers: { apikey: chave, authorization: `Bearer ${chave}` }, signal: AbortSignal.timeout(30000) });
        if (!r.ok) throw new Error(`paginas_marca: HTTP ${r.status}`);
        return await r.json();
      } catch (e) {
        if (t === 2) throw e;
        await new Promise((s) => setTimeout(s, 500 * (t + 1)));
      }
    }
  };

  const antes = lerCopia(ficheiro);
  const [meta] = await pedir("select=tipo,slug,props&tipo=eq.meta&slug=eq.estado");
  if (!meta) throw new Error("paginas_marca: falta o estado");
  const lista = [];
  for (let de = 0; ; de += PAGINA) {
    const l = await pedir(`select=tipo,slug,hash,indexavel&tipo=in.(${TIPOS})&order=tipo,slug&offset=${de}&limit=${PAGINA}`);
    lista.push(...l);
    if (l.length < PAGINA) break;
  }

  const linhas = new Map();
  const lotes = [];
  for (const tipo of TIPOS) {
    const faltam = [];
    for (const l of lista) {
      if (l.tipo !== tipo) continue;
      const a = antes.get(chaveDe(l));
      if (a && l.hash && a.hash === l.hash) linhas.set(chaveDe(l), a);
      else faltam.push(l.slug);
    }
    for (let i = 0; i < faltam.length; i += LOTE) lotes.push({ tipo, slugs: faltam.slice(i, i + LOTE) });
  }
  const pedidas = lotes.reduce((s, l) => s + l.slugs.length, 0);
  let i = 0;
  await Promise.all(Array.from({ length: PARALELO }, async () => {
    while (i < lotes.length) {
      const { tipo, slugs } = lotes[i++];
      for (const l of await pedir(`select=tipo,slug,hash,indexavel,props&tipo=eq.${tipo}&slug=in.(${slugs.map(encodeURIComponent)})`)) linhas.set(chaveDe(l), l);
    }
  }));
  const faltam = lista.filter((l) => !linhas.has(chaveDe(l)));
  // Uma ou outra pode ter saído entretanto; muitas é leitura incompleta.
  if (faltam.length > Math.max(5, lista.length * 0.01)) throw new Error(`paginas_marca: faltam ${faltam.length} linhas`);

  const todas = [...linhas.values()];
  fs.mkdirSync(path.dirname(ficheiro), { recursive: true });
  fs.writeFileSync(ficheiro, JSON.stringify({ meta, linhas: todas }));
  await terminarConsumo();
  return { linhas: todas, pedidas };
}
