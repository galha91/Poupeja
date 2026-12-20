import { getSupabaseAdmin } from "./supabaseAdmin";
import { resolverFolhetos } from "./folhetos-viewer";
import { buscar } from "./supermercados/comum";
import { textosDasPaginas, promosDoFolheto, validadeDoUrl } from "./folhetoIntermarche";

/*
 * Lê os folhetos semanais do Intermarché (Super, Contact, Mini) e guarda as
 * promoções com preço seguro na tabela promos_folheto (ver
 * lib/folhetoIntermarche). Corre no cron-paginas-marca, uma vez por dia, nos
 * GitHub Actions: três páginas HTML por dia, nada na Vercel.
 *
 * Só substitui as linhas da loja quando a leitura trouxe artigos: um folheto
 * que mude de formato deixa ficar as promoções de ontem até ao fim da
 * validade delas, em vez de apagar tudo.
 */
const LOJA = "intermarche";
const MIN_ARTIGOS = 20;

export async function gerarPromosIntermarche() {
  const admin = getSupabaseAdmin();
  if (!admin) return { ok: false, erro: "sem service role" };
  const folhetos = (await resolverFolhetos("Intermarché")).filter((f) => /folheto-semanal-/.test(f.url));
  const linhas = [];
  const vistos = new Set();
  const lidos = [];
  for (const f of folhetos) {
    const validade = validadeDoUrl(f.url);
    if (!validade) continue;
    let html;
    try { html = await buscar(f.url); } catch (e) { lidos.push({ url: f.url, erro: String(e?.message || e).slice(0, 60) }); continue; }
    const promos = promosDoFolheto(textosDasPaginas(html));
    lidos.push({ url: f.url, artigos: promos.length });
    for (const p of promos) {
      const k = `${p.nome_busca}|${p.preco}`;
      if (vistos.has(k)) continue;
      vistos.add(k);
      linhas.push({ loja: LOJA, ...p, valido_de: validade.de, valido_ate: validade.ate, fonte: f.url });
    }
  }
  if (linhas.length < MIN_ARTIGOS) return { ok: false, artigos: linhas.length, lidos };

  const { error: errApagar } = await admin.from("promos_folheto").delete().eq("loja", LOJA);
  if (errApagar) throw new Error(`apagar: ${errApagar.message}`);
  for (let i = 0; i < linhas.length; i += 500) {
    const { error } = await admin.from("promos_folheto").insert(linhas.slice(i, i + 500));
    if (error) throw new Error(`inserir: ${error.message}`);
  }
  return { ok: true, artigos: linhas.length, lidos };
}
