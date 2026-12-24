import Head from "next/head";
import LayoutPublico from "../../LayoutPublico";
import TopoPagina from "../../TopoPagina";
import { DueloTopo } from "../../PecasTopo";
import {
  Atualizado, BotaoAbrirPoupeja, NotaCadeias, Pilulas, Migalhas, estiloH1, estiloH2, estiloTexto, estiloCartao,
} from "../../PaginasPrecos";
import { PARES, parPorSlug, comComparacao, compararPar, fraseParComparado, breadcrumbLd, hojeLisboa, porUnidade, euros } from "../../lib/seoPrecos";
import { resumosRecentes, paraProps } from "../../lib/seoPrecosDados";
import { URL_SITE } from "../../lib/site";
import { cortar } from "../../lib/seoFormato";

import { jsonLdSeguro } from "../../lib/escapar";
const A_VISTA = 25;

/* Três colunas que cabem em 320 px: a unidade vai para baixo do nome (com
   ela em cada preço, a segunda cadeia ficava fora do ecrã). */
function TabelaPar({ a, b, linhas }) {
  const cabeca = { padding: "12px 6px", fontSize: 13, fontWeight: 700, color: "var(--pj-text)", textAlign: "right" };
  const celula = (ganha) => ({ padding: "0 6px", textAlign: "right", whiteSpace: "nowrap", fontSize: 16, fontWeight: ganha ? 700 : 400, color: ganha ? "var(--pj-brand-ink)" : "var(--pj-text-muted)", background: ganha ? "var(--pj-brand-wash)" : "transparent" });
  return (
    <div className="overflow-hidden" style={{ ...estiloCartao, borderRadius: 20 }}>
      <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
        <colgroup><col /><col style={{ width: 88 }} /><col style={{ width: 88 }} /></colgroup>
        <thead>
          <tr>
            <th scope="col" style={{ ...cabeca, textAlign: "left", paddingLeft: 16 }}>Artigo</th>
            <th scope="col" style={cabeca}>{a.nome}</th>
            <th scope="col" style={{ ...cabeca, paddingRight: 12 }}>{b.nome}</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.slug} style={{ borderTop: "1px solid var(--pj-subtle)" }}>
              <td style={{ paddingLeft: 16 }}>
                <a href={`/precos/${l.slug}`} style={{ display: "block", padding: "9px 0", fontSize: 15, fontWeight: 600, lineHeight: 1.25, color: "var(--pj-text)", textDecoration: "none" }}>
                  {l.nome}{porUnidade(l.unidade) && <span style={{ display: "block", fontSize: 13, fontWeight: 400, color: "var(--pj-text-muted)" }}>por {l.unidade}</span>}
                </a>
              </td>
              <td className="pj-num" style={celula(l.ganha === a.id)}>{euros(l.a)} €</td>
              <td className="pj-num" style={{ ...celula(l.ganha === b.id), paddingRight: 12 }}>{euros(l.b)} €</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/*
 * Página pública SEO — duas cadeias frente a frente, nos artigos que as
 * duas têm. Alvo: "continente ou pingo doce mais barato", "lidl vs aldi".
 * "pingo-doce-vs-continente" redireciona para a ordem canónica.
 */
export default function CompararPar({ par, r, frase, atualizado, outros }) {
  const { a, b } = par;
  const slug = `${a.slug}-vs-${b.slug}`;
  const titulo = `${a.nome} vs ${b.nome}: qual é mais barato? | PoupeJá`;
  const descricao = r.linhas.length
    ? `${frase} Preços de hoje, artigo a artigo, por kg e por litro.`
    : `${a.nome} ou ${b.nome}: qual é mais barato? Comparamos os mesmos artigos nas duas cadeias, por kg e por litro.`;
  const passos = [{ nome: "PoupeJá", path: "/" }, { nome: "Comparar", path: "/comparar" }, { nome: `${a.nome} vs ${b.nome}`, path: `/comparar/${slug}` }];
  const cab = { fontSize: 11, fontWeight: 600, color: "var(--pj-text-faint)", textTransform: "uppercase", letterSpacing: "0.06em", padding: "10px 12px", textAlign: "right" };

  return (
    <LayoutPublico destaqueEmentas>
      <Head>
        <title>{titulo}</title>
        <meta name="description" content={cortar(descricao)} />
        {!r.indexavel && <meta name="robots" content="noindex, follow" />}
        <link rel="canonical" href={`${URL_SITE}/comparar/${slug}`} />
        <meta property="og:title" content={`${a.nome} vs ${b.nome}: qual é mais barato?`} key="og:title" />
        <meta property="og:description" content={cortar(descricao)} key="og:description" />
        <meta property="og:url" content={`${URL_SITE}/comparar/${slug}`} key="og:url" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdSeguro(breadcrumbLd(URL_SITE, passos)) }} />
      </Head>

      <div>
        <TopoPagina>
        <Migalhas passos={passos.slice(1)} />
        <h1 className="font-display" style={estiloH1}>{a.nome} ou {b.nome}: qual é mais barato?</h1>
        <p style={{ fontSize: 12.5, color: "var(--pj-text-faint)", marginTop: 8, fontWeight: 600 }}><Atualizado dia={atualizado} /></p>
        {r.linhas.length > 0 ? <DueloTopo lados={[{ nome: a.nome, n: r.ganhaA }, { nome: b.nome, n: r.ganhaB }]} legenda={frase} /> : <p style={estiloTexto}>{frase}</p>}
        </TopoPagina>

        {r.linhas.length > 0 && (
          <>
            <h2 className="font-display" style={estiloH2}>Artigo a artigo</h2>
            <TabelaPar a={a} b={b} linhas={r.linhas.slice(0, A_VISTA)} />
            {r.linhas.length > A_VISTA && (
              <details style={{ marginTop: 10 }}>
                <summary className="pj-tap" style={{ fontSize: 16, fontWeight: 600, color: "var(--pj-brand-ink)", cursor: "pointer" }}>Ver os outros {r.linhas.length - A_VISTA} artigos</summary>
                <TabelaPar a={a} b={b} linhas={r.linhas.slice(A_VISTA)} />
              </details>
            )}
          </>
        )}
        <NotaCadeias lojas={[a.nome, b.nome]} />
        <p style={{ fontSize: 12.5, color: "var(--pj-text-faint)", lineHeight: 1.6, marginTop: 6 }}>
          Em cada cadeia conta o produto mais barato por kg, litro ou unidade — muitas vezes a marca própria.
          O que pagas depende da tua lista: na app, a comparação faz-se com os artigos que compras.
        </p>

        <BotaoAbrirPoupeja href="/?atalho=lista" tipo="comparar" texto={`Vê se a tua lista fica mais barata no ${a.nome} ou no ${b.nome}`} />

        <h2 className="font-display" style={estiloH2}>Outras comparações</h2>
        <Pilulas itens={[...outros.map((p) => ({ href: `/comparar/${p.slug}`, texto: p.texto })), { href: "/precos", texto: "Todos os preços", fraco: true }]} />
      </div>
    </LayoutPublico>
  );
}

export async function getStaticPaths() {
  return { paths: PARES.map((p) => ({ params: { par: p.slug } })), fallback: "blocking" };
}

export async function getStaticProps({ params }) {
  const achado = parPorSlug(params.par);
  if (!achado) return { notFound: true };
  const { par, invertido } = achado;
  if (invertido) return { redirect: { destination: `/comparar/${par.slug}`, permanent: true } };
  const artigos = comComparacao(await resumosRecentes(hojeLisboa()));
  const r = compararPar(par, artigos);
  const usados = new Set(r.linhas.map((l) => l.slug));
  const atualizado = artigos.filter((x) => usados.has(x.slug)).reduce((m, x) => (x.atualizado > m ? x.atualizado : m), "") || null;
  return {
    props: paraProps({
      par,
      r: { ...r, linhas: r.linhas.map(({ slug, nome, unidade, a, b, ganha }) => ({ slug, nome, unidade, a, b, ganha })) },
      frase: fraseParComparado(par, r),
      atualizado,
      outros: PARES.filter((p) => p.slug !== par.slug && (p.a.id === par.a.id || p.b.id === par.b.id || p.a.id === par.b.id || p.b.id === par.a.id))
        .map((p) => ({ slug: p.slug, texto: `${p.a.nome} vs ${p.b.nome}` })),
    }),
    revalidate: 21600, // 6 h: os preços de cada artigo mudam uma vez por dia (histórico no GitHub)
  };
}
