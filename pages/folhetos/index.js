import Head from "next/head";
import LayoutPublico, { CtaApp } from "../../LayoutPublico";
import TopoPagina from "../../TopoPagina";
import LogoMini from "../../LogoMini";
import dadosFolhetos from "../../public/folhetos.json";
import { slugify, LOGO } from "../../lib/seo-slugs";
import { semanaAtual } from "../../lib/semana-atual";

import { jsonLdSeguro } from "../../lib/escapar";
const SITE_URL = "https://xn--poupej-uta.com";

/*
 * Página pública SEO — folhetos dos supermercados desta semana.
 * Estática (revalida de hora a hora); alvo: "folheto continente",
 * "folheto lidl esta semana", etc.
 */
export default function Folhetos({ folhetos, semana, atualizadoEm }) {
  const lojas = folhetos.map(f => f.loja).join(", ");
  // Só as primeiras no <title>: o Google corta por volta dos 60 caracteres,
  // e as nove lojas não cabem lá. A lista completa fica na descrição.
  const lojasTitulo = folhetos.slice(0, 4).map(f => f.loja).join(", ");
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Folhetos dos supermercados desta semana",
    numberOfItems: folhetos.length,
    itemListElement: folhetos.map((f, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: `Folheto ${f.loja}`,
      url: `${SITE_URL}/folhetos/${slugify(f.loja)}`,
    })),
  };
  return (
    <LayoutPublico destaqueEmentas>
      <Head>
        {/*
          Uma expressão só, numa template string. Misturar texto literal com
          {expressões} dentro do <title> faz o React separar os pedaços com
          nós de comentário, e eles saem no HTML: o Google chegou a indexar
          "Folhetos dos Supermercados desta Semana — <!-- -->Aldi, Auchan…".
        */}
        <title>{`Folhetos dos Supermercados desta Semana — ${lojasTitulo} e mais | PoupeJá`}</title>
        <meta name="description" content={`Todos os folhetos e promoções da semana num só sítio: ${lojas}. Links diretos e grátis, com aviso semanal na app PoupeJá.`} />
        <link rel="canonical" href={`${SITE_URL}/folhetos`} />
        <meta property="og:title" content="Folhetos dos supermercados desta semana" key="og:title" />
        <meta property="og:description" content={`${lojas} — links diretos para os folhetos oficiais.`} key="og:description" />
        <meta property="og:url" content={`${SITE_URL}/folhetos`} key="og:url" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdSeguro(jsonLd) }} />
      </Head>

      <div>
        <TopoPagina>
        <p style={{ fontSize: 11, color: "var(--pj-text-faint)", fontWeight: 600, letterSpacing: "0.09em", textTransform: "uppercase" }}>
          {semana ? `Semana de ${semana} · ` : ""}
          links verificados a {new Date(atualizadoEm).toLocaleDateString("pt-PT", { day: "numeric", month: "long" })}
        </p>
        <h1 className="font-display" style={{ fontSize: 30, fontWeight: 600, lineHeight: 1.15, letterSpacing: "-0.02em", marginTop: 10 }}>
          Folhetos dos supermercados desta semana
        </h1>
        <p style={{ fontSize: 14.5, color: "var(--pj-text-muted)", lineHeight: 1.6, marginTop: 12 }}>
          Links diretos para os folhetos oficiais de {folhetos.length} supermercados em Portugal.
          Na app PoupeJá recebes um <strong style={{ color: "var(--pj-text)" }}>aviso todas as semanas</strong> quando
          saem folhetos novos.
        </p>
        </TopoPagina>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10 }}>
          {folhetos.map((f) => (
            <div key={f.id} className="flex flex-col items-center" style={{ padding: "18px 10px 8px", borderRadius: 20, background: "var(--pj-card)", border: "1px solid var(--pj-border)", textAlign: "center" }}>
              <a href={`/folhetos/${slugify(f.loja)}`} className="flex flex-col items-center no-underline" style={{ width: "100%" }}>
                <LogoMini loja={f.loja} px={60} />
                <span style={{ fontSize: 16, fontWeight: 700, color: "var(--pj-text)", marginTop: 10 }}><span className="sr-only">Folheto </span>{f.loja}</span>
              </a>
              <a href={f.url} target="_blank" rel="noopener noreferrer" className="pj-tap flex items-center justify-center no-underline" aria-label={`Ver o folheto do ${f.loja}`}
                style={{ minHeight: 44, fontSize: 15, fontWeight: 600, color: "var(--pj-brand-ink)" }}>
                Ver folheto
              </a>
            </div>
          ))}
        </div>

        {/* Do folheto à comparação: o mesmo artigo pode estar mais barato
            noutra cadeia sem promoção nenhuma. */}
        <a href="/precos" className="pj-tap no-underline flex items-center justify-between rounded-2xl px-4 py-3 mt-6"
          style={{ background: "var(--pj-brand-wash)", border: "1px solid var(--pj-border)", color: "var(--pj-text)", fontWeight: 600, fontSize: 14 }}>
          Preços de hoje: onde cada artigo está mais barato <span aria-hidden="true">→</span>
        </a>

        <CtaApp texto="Recebe os folhetos novos toda a semana — grátis" />
      </div>
    </LayoutPublico>
  );
}

export async function getStaticProps() {
  const { semana, atualizadoEm } = semanaAtual();
  return {
    props: {
      // Sem validade por loja — ver lib/semana-atual.js. A do ficheiro é de
      // junho, fixa e igual para todas; nunca descreveu folheto nenhum.
      folhetos: (dadosFolhetos.folhetos || []).map(({ validade, ...f }) => f),
      semana,
      atualizadoEm,
    },
    revalidate: 3600,
  };
}
