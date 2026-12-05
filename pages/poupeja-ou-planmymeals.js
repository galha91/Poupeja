import Head from "next/head";
import LayoutPublico, { CtaApp } from "../LayoutPublico";
import { Migalhas, estiloH1, estiloH2, estiloTexto, estiloCartao, estiloLink } from "../PaginasPrecos";
import { breadcrumbLd } from "../lib/seoPrecos";
import { jsonLdSeguro } from "../lib/escapar";
import { URL_SITE } from "../lib/site";
import { COMPARADAS } from "../lib/cobertura";
import { receitas } from "../lib/receitas/motor";

/*
 * "PoupeJá ou PlanMyMeals?" — comparação honesta com a app de que a
 * imprensa fala, para quem a pesquisa pelo nome. Somos parte interessada
 * e dizemo-lo logo no início. Tudo o que se diz da PlanMyMeals vem das
 * páginas dela, com a data em que foram lidas; onde ela é melhor, diz-se.
 *
 * Estática. Os factos da PlanMyMeals mudam: rever VERIFICADO quando se
 * atualizar a tabela.
 */
const VERIFICADO = "5 de dezembro de 2026";
const FONTE = "https://www.planmymeals.ai/pt";
const TITULO = "PoupeJá ou PlanMyMeals? Diferenças, preços e qual escolher";
const N_RECEITAS = receitas().length;
const CADEIAS = COMPARADAS.map((c) => c.nome);

const LINHAS = [
  ["Preço", "Grátis, sem plano pago", "Grátis com limites; Plus 6,99 €/mês ou 49,99 €/ano; Pro 14,99 €/mês ou 99,99 €/ano"],
  ["Comparar a lista em todos os supermercados", `Grátis, em ${CADEIAS.length}`, "Só no Plus ou no Pro; no Grátis, preços de um supermercado à escolha"],
  ["Supermercados com preços", CADEIAS.join(", "), "Continente, Pingo Doce, Lidl, Auchan e Mercadona"],
  ["Dividir as compras por duas lojas", "Grátis, já com o combustível da viagem", "Só no Pro («lista dividida por supermercados»)"],
  ["Conta e instalação", "Sem conta; abre no browser e instala-se a partir dele", "App para iPhone e Android"],
  ["Plano da semana", `Grátis, com ${N_RECEITAS} receitas, sopa, marmita, convidados e jantar fora`, "Grátis até 4 semanas novas por mês; sem limite no Plus"],
  ["Importar receitas", "Sim: link (TikTok, sites), texto ou fotografia", "3 por semana no Grátis; sem limite no Plus"],
  ["Contas na mesma casa", "Não há contas: a lista partilha-se por link", "Até 2 no Grátis, até 6 no Plus e no Pro"],
  ["Encomendar online", "Não", "Só no Pro"],
  ["Folhetos da semana", "Sim", "Sim, no site"],
  ["Preços dos combustíveis", "Sim, de todos os postos", "Não encontrámos"],
];

const FAQ = [
  { p: "A PlanMyMeals é grátis?", r: `Tem um plano grátis com limites: quatro semanas novas por mês, os preços de um supermercado à escolha, três receitas importadas por semana e até duas contas. Comparar a lista em todos os supermercados é do Plus (6,99 € por mês ou 49,99 € por ano). Informação da página da PlanMyMeals, lida a ${VERIFICADO}.` },
  { p: "Qual é a alternativa grátis à PlanMyMeals?", r: `O PoupeJá planeia a semana de jantares, faz a lista de compras e compara-a em ${CADEIAS.length} supermercados sem pagar e sem criar conta. Não tem a app nativa nem as encomendas online da PlanMyMeals.` },
  { p: "Qual compara mais supermercados?", r: `O PoupeJá compara ${CADEIAS.join(", ")}. A PlanMyMeals compara Continente, Pingo Doce, Lidl, Auchan e Mercadona. O PoupeJá tem Aldi e Apolónia; a PlanMyMeals tem Mercadona, que o PoupeJá não consegue ver porque não vende online nem publica preços.` },
  { p: "Posso usar as duas?", r: "Sim. Há quem planeie a semana numa e compare a lista na outra: o PoupeJá não pede conta, por isso basta abrir o site no dia das compras." },
];

const cel = { fontSize: 13, lineHeight: 1.45, padding: "10px 12px", verticalAlign: "top" };

export default function PoupejaOuPlanmymeals() {
  const canonical = `${URL_SITE}/poupeja-ou-planmymeals`;
  const passos = [{ nome: "PoupeJá", path: "/" }, { nome: "PoupeJá ou PlanMyMeals?", path: "/poupeja-ou-planmymeals" }];
  const descricao = `Comparação das duas apps portuguesas para planear refeições e poupar no supermercado: preços, supermercados, o que é grátis e o que é pago. Lida a ${VERIFICADO}.`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((x) => ({ "@type": "Question", name: x.p, acceptedAnswer: { "@type": "Answer", text: x.r } })),
  };
  return (
    <LayoutPublico>
      <Head>
        <title>{`${TITULO} | PoupeJá`}</title>
        <meta name="description" content={descricao} />
        <link rel="canonical" href={canonical} />
        <meta property="og:title" content={TITULO} key="og:title" />
        <meta property="og:description" content={descricao} key="og:description" />
        <meta property="og:url" content={canonical} key="og:url" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdSeguro(ld) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdSeguro(breadcrumbLd(URL_SITE, passos)) }} />
      </Head>
      <div style={{ paddingTop: 24 }}>
        <Migalhas passos={passos.slice(1)} />
        <h1 className="font-display" style={estiloH1}>PoupeJá ou PlanMyMeals?</h1>
        <p style={{ ...estiloTexto, color: "var(--pj-text)", fontWeight: 500 }}>
          As duas são portuguesas e as duas planeiam a semana e comparam a lista de compras nos supermercados.
          A grande diferença: no PoupeJá, comparar a lista em todos os supermercados é grátis e não pede conta; na PlanMyMeals é do plano pago.
        </p>
        <p style={estiloTexto}>
          Somos o PoupeJá, por isso somos parte interessada. Tudo o que dizemos da PlanMyMeals vem da <a href={FONTE} rel="nofollow noopener" target="_blank" style={estiloLink}>página dela</a>,
          lida a {VERIFICADO}. Se alguma coisa mudou, escreve-nos e corrigimos.
        </p>

        <h2 className="font-display" style={estiloH2}>Lado a lado</h2>
        <div className="rounded-2xl overflow-hidden" style={estiloCartao}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "var(--pj-surface)" }}>
                <th scope="col" style={{ ...cel, textAlign: "left", width: "30%", color: "var(--pj-text-faint)" }}></th>
                <th scope="col" style={{ ...cel, textAlign: "left", color: "var(--pj-brand-ink)" }}>PoupeJá</th>
                <th scope="col" style={{ ...cel, textAlign: "left", color: "var(--pj-text)" }}>PlanMyMeals</th>
              </tr>
            </thead>
            <tbody>
              {LINHAS.map(([k, a, b]) => (
                <tr key={k} style={{ borderTop: "1px solid var(--pj-subtle)" }}>
                  <th scope="row" style={{ ...cel, textAlign: "left", fontWeight: 600, color: "var(--pj-text)" }}>{k}</th>
                  <td style={{ ...cel, color: "var(--pj-text-strong)" }}>{a}</td>
                  <td style={{ ...cel, color: "var(--pj-text-muted)" }}>{b}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="font-display" style={estiloH2}>Quando escolher a PlanMyMeals</h2>
        <p style={{ ...estiloTexto, marginTop: 0 }}>
          Se queres uma app nativa no telemóvel, várias contas na mesma casa, doses e objetivos de proteína pessoa a pessoa, os preços do Mercadona
          ou encomendar online a partir da lista, e não te importas de pagar o Plus ou o Pro.
        </p>

        <h2 className="font-display" style={estiloH2}>Quando escolher o PoupeJá</h2>
        <p style={{ ...estiloTexto, marginTop: 0 }}>
          Se queres saber onde fica mais barata a lista inteira sem pagar nem criar conta, dividir as compras por duas lojas só quando compensa,
          e ter no mesmo sítio os folhetos, o preço dos combustíveis e o histórico de preços de cada artigo.
        </p>

        <h2 className="font-display" style={estiloH2}>Perguntas frequentes</h2>
        {FAQ.map((x) => (
          <div key={x.p} style={{ marginTop: 16 }}>
            <h3 style={{ fontSize: 15.5, fontWeight: 600, color: "var(--pj-text)" }}>{x.p}</h3>
            <p style={{ ...estiloTexto, marginTop: 6 }}>{x.r}</p>
          </div>
        ))}

        <p style={{ ...estiloTexto, marginTop: 24 }}>
          Vê também <a href="/supermercado-mais-barato" style={estiloLink}>qual é o supermercado mais barato</a> e a <a href="/ementa-semanal-economica" style={estiloLink}>ementa semanal económica</a>, com o custo de cada prato.
        </p>

        <CtaApp texto="Compara a tua lista em todos os supermercados, grátis e sem conta" href="/?atalho=lista" />
      </div>
    </LayoutPublico>
  );
}
