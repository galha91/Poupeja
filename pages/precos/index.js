import Head from "next/head";
import LayoutPublico from "../../LayoutPublico";
import TopoPagina from "../../TopoPagina";
import LogoMini from "../../LogoMini";
import {
  Atualizado, BotaoAbrirPoupeja, NotaCadeias, Pilulas, ListaArtigos, Migalhas,
  estiloH1, estiloH2, estiloTexto, estiloCartao,
} from "../../PaginasPrecos";
import { ARTIGOS_SEO, CATEGORIAS_SEO, LOJAS_SEO, comComparacao, paraLista, vitoriasPorLoja, breadcrumbLd, hojeLisboa } from "../../lib/seoPrecos";
import { resumosRecentes, paraProps } from "../../lib/seoPrecosDados";
import { URL_SITE } from "../../lib/site";
import { cortar } from "../../lib/seoFormato";

import { jsonLdSeguro } from "../../lib/escapar";
/*
 * Hub dos preços: por onde o Google (e quem chega) encontra todos os
 * artigos. O conteúdo próprio é o do dia: quantas vezes cada cadeia é a
 * mais barata e as maiores diferenças de hoje.
 */
export default function Precos({ artigos, vitorias, maioresDiferencas, porCategoria, atualizado }) {
  const titulo = "Preços de supermercado hoje: quem é mais barato | PoupeJá";
  const descricao = artigos
    ? `${artigos} artigos comparados hoje no ${vitorias.map((v) => v.nome).join(", ")}. Vê onde cada um está mais barato, com preço por kg e por litro.`
    : "Compara os preços dos supermercados em Portugal: Continente, Pingo Doce, Auchan, Lidl e Aldi. Preço por kg e por litro, grátis.";
  const passos = [{ nome: "PoupeJá", path: "/" }, { nome: "Preços", path: "/precos" }];

  return (
    <LayoutPublico destaqueEmentas>
      <Head>
        <title>{titulo}</title>
        <meta name="description" content={cortar(descricao)} />
        <link rel="canonical" href={`${URL_SITE}/precos`} />
        <meta property="og:title" content="Preços de supermercado hoje" key="og:title" />
        <meta property="og:description" content={cortar(descricao)} key="og:description" />
        <meta property="og:url" content={`${URL_SITE}/precos`} key="og:url" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdSeguro(breadcrumbLd(URL_SITE, passos)) }} />
      </Head>

      <div>
        <TopoPagina>
        <Migalhas passos={passos.slice(1)} />
        <h1 className="font-display" style={estiloH1}>Preços de supermercado hoje</h1>
        <p style={{ fontSize: 12.5, color: "var(--pj-text-faint)", marginTop: 8, fontWeight: 600 }}><Atualizado dia={atualizado} /></p>
        </TopoPagina>
        <p style={estiloTexto}>
          {artigos
            ? <>Hoje comparamos <strong style={{ color: "var(--pj-text)" }}>{artigos} artigos</strong> em pelo menos duas cadeias.{vitorias[0] && <> O <strong style={{ color: "var(--pj-text)" }}>{vitorias[0].nome}</strong> é o mais barato em {vitorias[0].vitorias} deles.</>}</>
            : "O preço de cada artigo, cadeia a cadeia, comparado por kg, litro ou unidade."}
        </p>

        {vitorias.length > 0 && (
          <div className="grid gap-3 mt-6" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" }}>
            {vitorias.map((v) => (
              <a key={v.id} href={`/precos/loja/${v.slug}`} className="pj-tap p-4 no-underline" style={{ ...estiloCartao, borderRadius: 20 }}>
                <span className="flex items-center" style={{ gap: 9 }}><LogoMini loja={v.nome} px={30} /><span className="truncate" style={{ fontSize: 15.5, fontWeight: 700, color: "var(--pj-text)" }}>{v.nome}</span></span>
                <span className="font-display pj-num" style={{ display: "block", fontSize: 32, fontWeight: 600, lineHeight: 1, letterSpacing: "-0.02em", color: "var(--pj-brand-ink)", marginTop: 12 }}>{v.vitorias}</span>
                <span style={{ display: "block", fontSize: 13.5, color: "var(--pj-text-muted)", marginTop: 4 }}>mais baratos, de {v.presente}</span>
              </a>
            ))}
          </div>
        )}
        <NotaCadeias lojas={(vitorias.length ? vitorias : LOJAS_SEO).map((l) => l.nome)} />

        {maioresDiferencas.length > 0 && (
          <>
            <h2 className="font-display" style={estiloH2}>Onde escolher a loja faz mais diferença hoje</h2>
            <p style={{ ...estiloTexto, marginTop: -6, marginBottom: 14 }}>A percentagem é face à segunda loja mais barata.</p>
            <ListaArtigos artigos={maioresDiferencas} />
          </>
        )}

        <BotaoAbrirPoupeja href="/?atalho=lista" tipo="hub" texto="Faz a lista e vê onde fica mais barata" />

        <h2 className="font-display" style={estiloH2}>Comparar duas cadeias</h2>
        <Pilulas itens={[{ href: "/precos/boas-compras", texto: "Boas compras de hoje" }, { href: "/comparar", texto: "Continente vs Pingo Doce, Lidl vs Aldi…" }, { href: "/marcas", texto: "Preços por marca" }, { href: "/reduflacao", texto: "Produtos que encolheram" }]} />

        {porCategoria.map((c) => (
          <section key={c.slug}>
            <h2 className="font-display" style={estiloH2}>
              <a href={`/precos/categoria/${c.slug}`} style={{ color: "var(--pj-text)", textDecoration: "none" }}>{c.nome}</a>
            </h2>
            <Pilulas itens={c.artigos.map((a) => ({ href: `/precos/${a.slug}`, texto: a.nome, fraco: !a.comPreco }))} />
          </section>
        ))}
      </div>
    </LayoutPublico>
  );
}

export async function getStaticProps() {
  const resumos = await resumosRecentes(hojeLisboa());
  const artigos = comComparacao(resumos);
  const comPreco = new Set(artigos.map((a) => a.slug));
  const atualizado = artigos.reduce((m, a) => (a.atualizado > m ? a.atualizado : m), "") || null;
  return {
    props: paraProps({
      artigos: artigos.length,
      vitorias: vitoriasPorLoja(artigos),
      maioresDiferencas: [...artigos].sort((a, b) => b.pct - a.pct).slice(0, 10).map((a) => paraLista(a)),
      porCategoria: CATEGORIAS_SEO.map((c) => ({
        ...c,
        artigos: ARTIGOS_SEO.filter((a) => a.categoria === c.slug).map((a) => ({ slug: a.slug, nome: a.nome, comPreco: comPreco.has(a.slug) })),
      })),
      atualizado,
    }),
    revalidate: 21600, // 6 h: os preços de cada artigo mudam uma vez por dia (histórico no GitHub)
  };
}
