import Head from "next/head";
import LayoutPublico, { CtaApp } from "../LayoutPublico";
import TopoPagina from "../TopoPagina";
import { Migalhas, estiloH1, estiloH2, estiloTexto, estiloCartao, estiloLink } from "../PaginasPrecos";
import { breadcrumbLd } from "../lib/seoPrecos";
import { jsonLdSeguro } from "../lib/escapar";
import { eur } from "../lib/formato";
import { dataExtenso } from "../lib/datas";
import { URL_SITE } from "../lib/site";
import { receitas } from "../lib/receitas/motor";
import { semanaEconomica, PESSOAS } from "../lib/ementaEconomica";

/*
 * "Ementa semanal económica": sete refeições para 4 pessoas com o custo
 * por dose de cada prato, com os preços de hoje. Responde a "ementa
 * semanal barata", "ementa económica para 4 pessoas", "quanto custa a
 * comida de uma semana".
 *
 * Lê só o mapa { receita: €/pessoa } de paginas_marca, calculado uma vez
 * por dia no GitHub (lib/receitasCusto, regra 1 do CLAUDE.md). Sem mapa
 * recente, mostra a ementa sem preços e fica fora do Google.
 */

const TITULO = "Ementa semanal económica para 4 pessoas, com o custo de cada prato";
const forte = { color: "var(--pj-text)" };
const linha = (i) => (i ? { borderTop: "1px solid var(--pj-subtle)" } : {});
const e2 = (v) => `${eur(v, 2)} €`;

export default function EmentaSemanalEconomica({ semana = null, dia = null }) {
  const canonical = `${URL_SITE}/ementa-semanal-economica`;
  const passos = [{ nome: "PoupeJá", path: "/" }, { nome: "Receitas baratas", path: "/receitas" }, { nome: "Ementa semanal económica", path: "/ementa-semanal-economica" }];
  const quando = dia ? dataExtenso(dia) : "";
  const descricao = semana
    ? `Sete refeições para 4 pessoas por ${e2(semana.total)} em ingredientes (${e2(semana.mediaDose)} por dose), com os preços de ${quando}. Com a receita e o custo de cada prato.`
    : "Uma ementa semanal económica para 4 pessoas, com sete refeições baratas, a receita de cada prato e a lista de compras.";
  const resposta = semana
    ? `Com os preços de ${quando}, esta ementa de sete refeições para 4 pessoas custa ${e2(semana.total)} em ingredientes: ${e2(semana.porPessoa)} por pessoa na semana, ${e2(semana.mediaDose)} por dose em média.`
    : "";
  const faq = semana ? [
    { p: "Quanto custa uma ementa semanal para 4 pessoas?", r: `${resposta} É o que vai para o prato, sem temperos, pequeno-almoço nem lanche.` },
    { p: "Qual é a refeição mais barata desta semana?", r: `${semana.dias[0].nome}, a ${e2(semana.dias[0].porPessoa)} por dose. Faz-se a dobrar à segunda e as sobras são o jantar de terça.` },
    { p: "Quanto deve uma família gastar por semana em comida?", r: "Não há um valor certo para todas: o número de pessoas, a região, a loja, as marcas e as refeições fora mudam muito o total. Parte do que a tua casa gasta hoje e compara a lista no dia das compras." },
    { p: "Porque é que no supermercado vou pagar mais?", r: "Porque se paga a embalagem inteira e não só o que a receita usa: a primeira semana sai mais cara, e o resto do arroz, da massa ou do azeite fica para as seguintes. E os preços mudam de loja para loja e de dia para dia." },
  ] : [];
  const ld = faq.length ? {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((x) => ({ "@type": "Question", name: x.p, acceptedAnswer: { "@type": "Answer", text: x.r } })),
  } : null;

  return (
    <LayoutPublico destaqueEmentas>
      <Head>
        <title>{`${TITULO} | PoupeJá`}</title>
        <meta name="description" content={descricao} />
        <link rel="canonical" href={canonical} />
        {!semana && <meta name="robots" content="noindex" />}
        <meta property="og:title" content={TITULO} key="og:title" />
        <meta property="og:description" content={descricao} key="og:description" />
        <meta property="og:url" content={canonical} key="og:url" />
        {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdSeguro(ld) }} />}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdSeguro(breadcrumbLd(URL_SITE, passos)) }} />
      </Head>
      <div>
        <TopoPagina>
        <Migalhas passos={passos.slice(1)} />
        <h1 className="font-display" style={estiloH1}>Ementa semanal económica para 4 pessoas</h1>
        </TopoPagina>

        {!semana ? (
          <p style={estiloTexto}>
            Os preços desta semana ainda não foram calculados. Entretanto, vê as <a href="/receitas" style={estiloLink}>receitas baratas</a> ou
            cria o teu plano na app, com a lista de compras comparada nos supermercados.
          </p>
        ) : (
          <>
            <p style={{ ...estiloTexto, color: "var(--pj-text)", fontWeight: 500 }}>{resposta}</p>
            <p style={estiloTexto}>
              Cada prato abre a receita, com as quantidades e o passo a passo. A segunda-feira cozinha a dobrar e a terça aproveita as sobras.
            </p>

            <h2 className="font-display" style={estiloH2}>A semana, com a conta feita</h2>
            <div className="rounded-2xl overflow-hidden" style={estiloCartao}>
              {semana.dias.map((d, i) => (
                <a key={d.dia} href={`/receitas/${d.id}`} className="pj-tap no-underline flex items-center justify-between px-4 py-3" style={{ gap: 12, ...linha(i) }}>
                  <span style={{ minWidth: 0 }}>
                    <span style={{ display: "block", fontSize: 12, fontWeight: 600, color: "var(--pj-text-faint)", textTransform: "uppercase", letterSpacing: "0.06em" }}>{d.dia}</span>
                    <span style={{ display: "block", fontSize: 14.5, fontWeight: 600, color: "var(--pj-text)" }}>
                      {d.sobras ? `Sobras de segunda: ${d.nome.charAt(0).toLowerCase()}${d.nome.slice(1)}` : d.nome}
                    </span>
                    {i === 0 && <span style={{ display: "block", fontSize: 12, color: "var(--pj-text-muted)" }}>Cozinha a dobrar: 8 doses</span>}
                  </span>
                  <span className="pj-num" style={{ fontSize: 14, fontWeight: 700, color: "var(--pj-text)", whiteSpace: "nowrap" }}>{e2(d.porPessoa)}<span style={{ fontSize: 11, fontWeight: 500, color: "var(--pj-text-faint)" }}> /dose</span></span>
                </a>
              ))}
              <div className="px-4 py-3" style={{ borderTop: "1px solid var(--pj-border)", background: "var(--pj-surface)" }}>
                {[
                  ["Uma pessoa, a semana", e2(semana.porPessoa)],
                  [`${PESSOAS} pessoas, ${PESSOAS * 7} doses`, e2(semana.total)],
                  ["Média por dose", e2(semana.mediaDose)],
                ].map(([k, v]) => (
                  <p key={k} className="flex justify-between pj-num" style={{ fontSize: 13.5, color: "var(--pj-text)", marginTop: 2 }}><span>{k}</span><strong>{v}</strong></p>
                ))}
              </div>
            </div>
            <p style={{ fontSize: 12.5, color: "var(--pj-text-faint)", marginTop: 8, lineHeight: 1.5 }}>
              Custo dos ingredientes que vão para o prato, com o preço mais baixo de cada ingrediente entre os supermercados comparados, a {quando}.
              Ficam de fora os básicos da despensa (azeite, sal, especiarias).
            </p>

            <h2 className="font-display" style={estiloH2}>Onde é que esta semana poupa?</h2>
            <p style={{ ...estiloTexto, marginTop: 0 }}>
              <strong style={forte}>No prato mais caro.</strong> {semana.maisCara.nome} ({semana.maisCara.dia.toLowerCase()}) custa {e2(semana.maisCara.porPessoa)} por dose.
              Trocado por mais uma vez {semana.dias[0].nome.charAt(0).toLowerCase()}{semana.dias[0].nome.slice(1)}, a semana das 4 pessoas fica em {e2(semana.semMaisCara)}.
              Não é preciso cortar o prato de que se gosta: chega decidir quantos dias podem ser assim.
            </p>
            <p style={estiloTexto}>
              <strong style={forte}>Nas sobras.</strong> Cozinhar a dobrar à segunda dá o jantar de terça sem mais compras nem mais tempo ao fogão.
              O mesmo truque serve para a marmita do almoço.
            </p>
            <p style={estiloTexto}>
              <strong style={forte}>Na lista.</strong> Antes de ir às compras, tira o que já tens em casa e compara o total da lista no mesmo dia:
              vê <a href="/supermercado-mais-barato" style={estiloLink}>qual é o supermercado mais barato</a> e os <a href="/folhetos" style={estiloLink}>folhetos desta semana</a>.
            </p>

            <h2 className="font-display" style={estiloH2}>Como escolhemos os pratos</h2>
            <p style={{ ...estiloTexto, marginTop: 0 }}>
              Sem escolhas à mão: entre os jantares das nossas receitas com preço para pelo menos três quartos dos ingredientes, a segunda-feira é o mais barato
              (feito a dobrar), e cada dia seguinte é o mais barato que não repete o prato nem a proteína do dia anterior. Os preços mudam todos os dias,
              por isso a ementa também pode mudar.
            </p>

            <h2 className="font-display" style={estiloH2}>Perguntas frequentes</h2>
            {faq.map((x) => (
              <div key={x.p} style={{ marginTop: 16 }}>
                <h3 style={{ fontSize: 15.5, fontWeight: 600, color: "var(--pj-text)" }}>{x.p}</h3>
                <p style={{ ...estiloTexto, marginTop: 6 }}>{x.r}</p>
              </div>
            ))}

            <h2 className="font-display" style={estiloH2}>Mais ideias</h2>
            <div className="flex flex-wrap gap-2">
              {[["/receitas/jantares-rapidos", "Jantares rápidos"], ["/receitas/grao-e-feijao", "Grão, feijão e lentilhas"], ["/receitas/frango", "Receitas de frango"], ["/receitas/sopas", "Sopas baratas"], ["/receitas", "Todas as receitas"]].map(([h, t]) => (
                <a key={h} href={h} className="pj-tap no-underline" style={{ fontSize: 13, fontWeight: 600, color: "var(--pj-brand-ink)", background: "var(--pj-card)", border: "1px solid var(--pj-border)", borderRadius: 12, padding: "8px 14px" }}>{t}</a>
              ))}
            </div>
          </>
        )}

        <CtaApp texto="Faz a tua ementa da semana, com lista de compras e preços, grátis e sem conta" href="/?atalho=ementas" />
      </div>
    </LayoutPublico>
  );
}

export async function getStaticProps() {
  const { lerCustosReceitasComDia } = await import("../lib/receitasCusto");
  const mapa = await lerCustosReceitasComDia();
  const candidatos = mapa ? receitas()
    .filter((r) => r.tipo === "prato" && r.un === "pessoas" && mapa.custos[r.id])
    .map((r) => ({ id: r.id, nome: r.nome, proteina: r.proteina, porPessoa: mapa.custos[r.id] })) : [];
  const semana = semanaEconomica(candidatos);
  return { props: { semana, dia: mapa?.dia || null }, revalidate: semana ? 24 * 3600 : 3600 };
}
