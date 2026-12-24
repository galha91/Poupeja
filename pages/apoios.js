import Head from "next/head";
import LayoutPublico, { CtaApp } from "../LayoutPublico";
import TopoPagina from "../TopoPagina";
import dadosApoios from "../public/apoios.json";
import { slugApoio } from "../lib/seoEstado";

import { jsonLdSeguro } from "../lib/escapar";
const SITE_URL = "https://xn--poupej-uta.com";

/*
 * Página pública SEO — apoios e benefícios do Estado.
 * Estática; alvo: "apoios do estado 2026", "tarifa social eletricidade",
 * e o nome de cada apoio individualmente (âncoras por id).
 */
export default function Apoios({ apoios, categorias, atualizado }) {
  const nomeCat = Object.fromEntries(categorias.map(c => [c.id, c.nome]));
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Apoios do Estado a que podes ter direito",
    numberOfItems: apoios.length,
    itemListElement: apoios.map((a, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: a.titulo,
      url: `${SITE_URL}/apoios/${slugApoio(a)}`,
    })),
  };
  return (
    <LayoutPublico>
      <Head>
        {/* Template string: ver a nota em folhetos/index.js — aqui saíam quatro comentários no título. */}
        <title>{`Apoios do Estado ${new Date(atualizado).getFullYear()}: ${apoios.length} benefícios e como pedir | PoupeJá`}</title>
        <meta name="description" content={`${apoios.length} apoios e benefícios oficiais em Portugal — tarifa social de eletricidade e gás, passes, habitação e mais. Quem pode pedir e como, com link direto para o Estado.`} />
        <link rel="canonical" href={`${SITE_URL}/apoios`} />
        <meta property="og:title" content={`Apoios do Estado — ${apoios.length} benefícios a que podes ter direito`} key="og:title" />
        <meta property="og:description" content="Quem pode pedir e como requerer, com links diretos para os serviços oficiais." key="og:description" />
        <meta property="og:url" content={`${SITE_URL}/apoios`} key="og:url" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdSeguro(jsonLd) }} />
      </Head>

      <div>
        <TopoPagina>
        <p style={{ fontSize: 11, color: "var(--pj-text-faint)", fontWeight: 600, letterSpacing: "0.09em", textTransform: "uppercase" }}>
          Estado Português · atualizado a {new Date(atualizado).toLocaleDateString("pt-PT", { day: "numeric", month: "long", year: "numeric" })}
        </p>
        <h1 className="font-display" style={{ fontSize: 30, fontWeight: 600, lineHeight: 1.15, letterSpacing: "-0.02em", marginTop: 10 }}>
          Apoios do Estado a que podes ter direito
        </h1>
        <p style={{ fontSize: 14.5, color: "var(--pj-text-muted)", lineHeight: 1.6, marginTop: 12 }}>
          {apoios.length} apoios e benefícios oficiais, com quem pode pedir, como requerer e
          link direto para o serviço do Estado. Sem intermediários, sem custos.
        </p>
        </TopoPagina>

        <div className="mt-8 flex flex-col gap-3">
          {apoios.map(a => (
            <article key={a.id} id={a.id} className="p-5" style={{ borderRadius: 20, background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}>
              <p style={{ fontSize: 11, color: "var(--pj-text-faint)", fontWeight: 600, letterSpacing: "0.09em", textTransform: "uppercase" }}>
                {nomeCat[a.categoria] || a.categoria}
              </p>
              <h2 className="font-display" style={{ fontSize: 18, fontWeight: 600, marginTop: 6 }}><a href={`/apoios/${slugApoio(a)}`} style={{ color: "inherit", textDecoration: "none" }}>{a.titulo}</a></h2>
              {a.valor && <p style={{ display: "inline-block", fontSize: 15, fontWeight: 700, lineHeight: 1.35, color: "var(--pj-brand-ink)", background: "var(--pj-menta)", borderRadius: 10, padding: "5px 11px", marginTop: 10 }}>{a.valor}</p>}
              <p style={{ fontSize: 15, color: "var(--pj-text-muted)", lineHeight: 1.55, marginTop: 10 }}>{a.descricao}</p>
              {a.quemPode?.length > 0 && (
                <details style={{ marginTop: 10, borderTop: "1px solid var(--pj-subtle)" }}>
                  <summary className="pj-tap" style={{ fontSize: 15, fontWeight: 600, color: "var(--pj-text)", cursor: "pointer" }}>Quem pode pedir</summary>
                  <ul style={{ margin: "0 0 10px", paddingLeft: 18, listStyle: "disc" }}>
                    {a.quemPode.map((q, i) => (
                      <li key={i} style={{ fontSize: 15, color: "var(--pj-text-muted)", lineHeight: 1.6 }}>{q}</li>
                    ))}
                  </ul>
                </details>
              )}
              {a.link && (
                <a href={a.link} target="_blank" rel="noopener noreferrer" className="pj-alvo inline-block no-underline mt-3" style={{ fontSize: 15, fontWeight: 600, color: "var(--pj-brand-ink)" }}>
                  Ver no site oficial →
                </a>
              )}
              <a href={`/apoios/${slugApoio(a)}`} className="pj-alvo inline-block no-underline mt-3" style={{ fontSize: 15, fontWeight: 600, color: "var(--pj-text-muted)", marginLeft: a.link ? 16 : 0 }}>
                Como pedir →
              </a>
            </article>
          ))}
        </div>

        <p style={{ fontSize: 12.5, color: "var(--pj-text-faint)", lineHeight: 1.6, marginTop: 20 }}>
          Informação baseada em fontes oficiais: <a href="https://www.gov.pt/" target="_blank" rel="noopener noreferrer" style={{ color: "var(--pj-brand-ink)", fontWeight: 600 }}>gov.pt</a>,{" "}
          <a href="https://www.seg-social.pt/" target="_blank" rel="noopener noreferrer" style={{ color: "var(--pj-brand-ink)", fontWeight: 600 }}>Segurança Social</a> e{" "}
          <a href="https://www.erse.pt/" target="_blank" rel="noopener noreferrer" style={{ color: "var(--pj-brand-ink)", fontWeight: 600 }}>ERSE</a>.
          O PoupeJá é independente e não é um serviço do Estado — <a href="/fontes" style={{ color: "var(--pj-brand-ink)", fontWeight: 600 }}>ver todas as fontes</a>.
        </p>

        <CtaApp texto="Pesquisa e filtra os apoios na app — grátis" />
      </div>
    </LayoutPublico>
  );
}

export async function getStaticProps() {
  return {
    props: {
      apoios: dadosApoios.apoios || [],
      categorias: dadosApoios.categorias || [],
      atualizado: dadosApoios.atualizado || null,
    },
    revalidate: 3600,
  };
}
