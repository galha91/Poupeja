import Head from "next/head";
import { URL_SITE } from "./lib/site";

import { eur } from "./lib/formato";
import { jsonLdSeguro } from "./lib/escapar";
/*
 * O que a home (/) mostra antes de a app hidratar — e portanto o que o
 * Google vê. Antes disto o servidor devolvia uma página vazia e o texto
 * indexado era o do primeiro slide do onboarding, sem links.
 * Depois de hidratar, a app abre por cima (como convidado, se não houver
 * sessão), por isso isto só se vê uma fração de segundo a quem tem JS.
 */

const TITULO = "PoupeJá — Folhetos, lista de compras e combustível mais barato";
const DESCRICAO = "Folhetos de 9 supermercados, uma lista de compras que diz onde fica mais barata e os postos de combustível mais baratos perto de ti. Grátis e sem registo.";

export function HeadInicio() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "PoupeJá",
    url: URL_SITE,
    inLanguage: "pt-PT",
    description: DESCRICAO,
  };
  return (
    <Head>
      <title key="title">{TITULO}</title>
      <meta name="description" content={DESCRICAO} />
      <link rel="canonical" href={URL_SITE} />
      <meta property="og:title" content={TITULO} key="og:title" />
      <meta property="og:description" content={DESCRICAO} key="og:description" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdSeguro(jsonLd) }} />
    </Head>
  );
}

const BLOCOS = [
  { href: "/folhetos", t: "Folhetos desta semana", d: "Aldi, Auchan, Continente, E.Leclerc, Intermarché, Lidl, Pingo Doce e mais, num só sítio." },
  { href: "/combustiveis", t: "Combustível mais barato", d: "Preços oficiais da DGEG, por concelho, atualizados todos os dias." },
  { href: "/receitas", t: "Receitas baratas", d: "Mais de 100 receitas: jantares, sopas, pequenos-almoços e sobremesas." },
  { href: "/apoios", t: "Apoios do Estado", d: "O que existe, quem pode pedir e onde requerer." },
];

export default function ConteudoPublicoInicio({ cabaz = null }) {
  return (
    <main style={{ color: "var(--pj-text)", minHeight: "100vh", background: "var(--pj-surface)" }}>
      <div className="pj-topo" style={{ padding: "calc(env(safe-area-inset-top) + 20px) 24px 32px", borderRadius: "0 0 32px 32px" }}>
        <div className="mx-auto" style={{ maxWidth: 720 }}>
          <p className="font-display" style={{ fontSize: 23, fontWeight: 600, letterSpacing: "-0.01em" }}>PoupeJá</p>
          <h1 className="font-display" style={{ fontSize: 34, fontWeight: 600, lineHeight: 1.1, letterSpacing: "-0.025em", marginTop: 22 }}>
            Folhetos, lista de compras e combustível mais barato, num só sítio
          </h1>
          <p style={{ fontSize: 16, color: "var(--pj-text-muted)", lineHeight: 1.5, marginTop: 12 }}>
            {cabaz && !cabaz.empate
              ? `Os mesmos ${cabaz.artigos.length} básicos custam menos ${eur(cabaz.poupanca, 2)} € no ${cabaz.nome} do que no ${cabaz.cara.nome}. `
              : "Descobre onde a tua lista de compras fica mais barata e onde atestar o carro perto de ti. "}
            Grátis e sem registo.
          </p>
          <a href="/?atalho=lista" rel="nofollow" className="no-underline flex items-center justify-center" style={{ marginTop: 20, minHeight: 56, borderRadius: 14, background: "var(--pj-acao)", color: "var(--pj-acao-texto)", fontSize: 18, fontWeight: 700 }}>Comparar a minha lista</a>
        </div>
      </div>
      <div className="mx-auto px-6 pb-12" style={{ maxWidth: 768 }}>
      <a href="/?atalho=ementas" rel="nofollow" className="no-underline" style={{ display: "block", marginTop: 24, padding: "20px 18px", borderRadius: 24, background: "var(--pj-menta)", color: "var(--pj-text)" }}>
        <strong className="font-display" style={{ display: "block", fontSize: 26, fontWeight: 600, lineHeight: 1.12, letterSpacing: "-0.02em" }}>E o jantar? Já está pensado.</strong>
        <span style={{ display: "block", fontSize: 15, color: "var(--pj-text-muted)", marginTop: 8, lineHeight: 1.5 }}>
          Diz quantos são, o orçamento e o que não comem. Sai o plano de jantares, a lista de compras e onde fica mais barata.
        </span>
      </a>
      <ul style={{ listStyle: "none", padding: 0, margin: "24px 0 0", display: "grid", gap: 12 }}>
        {BLOCOS.map(b => (
          <li key={b.href}>
            <a href={b.href} className="no-underline" style={{ display: "block", padding: "16px 18px", borderRadius: 20, background: "var(--pj-card)", border: "1px solid var(--pj-border)", color: "inherit" }}>
              <strong style={{ display: "block", fontSize: 17 }}>{b.t}</strong>
              <span style={{ fontSize: 14, color: "var(--pj-text-muted)" }}>{b.d}</span>
            </a>
          </li>
        ))}
      </ul>
      <p style={{ fontSize: 13, color: "var(--pj-text-faint)", marginTop: 24 }}>
        Independente: não é um serviço do Estado nem está ligado às cadeias de supermercados.{" "}
        <a href="/fontes" style={{ color: "var(--pj-brand-ink)" }}>Ver fontes</a>
      </p>
      <nav aria-label="Informação legal" className="flex flex-wrap" style={{ gap: "0 20px", marginTop: 8, fontSize: 14 }}>
        {[["/privacidade", "Privacidade"], ["/termos", "Termos de utilização"], ["mailto:poupeja.portugal@gmail.com", "Contacto"]].map(([href, t]) => (
          <a key={href} href={href} className="inline-flex items-center" style={{ minHeight: 44, color: "var(--pj-brand-ink)" }}>{t}</a>
        ))}
      </nav>
      </div>
    </main>
  );
}
