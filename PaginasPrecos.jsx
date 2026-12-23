import { ArrowRight, Bell } from "lucide-react";
import LogoMini from "./LogoMini";
import { evento } from "./lib/analytics";
import { euros, porUnidade, dataCurta, SEM_PRECOS_ONLINE } from "./lib/seoFormato";

/*
 * Peças das páginas públicas de preços (/precos, /comparar). Mesmo estilo
 * das outras páginas públicas (LayoutPublico): cartões, var(--pj-*), o
 * verde só no vencedor.
 */

export const estiloRotulo = { fontSize: 11, color: "var(--pj-text-faint)", fontWeight: 600, letterSpacing: "0.09em", textTransform: "uppercase" };
export const estiloH1 = { fontSize: 32, fontWeight: 600, lineHeight: 1.15, letterSpacing: "-0.02em", marginTop: 10 };
export const estiloH2 = { fontSize: 24, fontWeight: 600, lineHeight: 1.15, letterSpacing: "-0.02em", marginTop: 40, marginBottom: 14, textWrap: "balance" };
export const estiloTexto = { fontSize: 15.5, color: "var(--pj-text-muted)", lineHeight: 1.6, marginTop: 12 };
export const estiloCartao = { background: "var(--pj-card)", border: "1px solid var(--pj-border)" };
const estiloLink = { color: "var(--pj-brand-ink)", textDecoration: "underline", textUnderlineOffset: 2 };

/* "Atualizado a 21 out 2026" — a data dos preços, nunca a do render. */
export function Atualizado({ dia, prefixo = "Atualizado a" }) {
  if (!dia) return <span>Sem preços recentes</span>;
  return <time dateTime={dia}>{prefixo} {dataCurta(dia)}</time>;
}

/*
 * O botão que leva à app. Conta no GA4 como abrir_poupeja, com a origem
 * (que página) e o tipo — só isso, nunca o artigo nem valores.
 */
export function BotaoAbrirPoupeja({ href, texto, tipo }) {
  return (
    <a
      href={href}
      rel="nofollow"
      // beacon: o evento tem de sair antes de a página mudar.
      onClick={() => evento("abrir_poupeja", { origem: "seo", tipo, transport_type: "beacon" })}
      className="pj-tap flex items-center justify-between no-underline mt-8 rounded-2xl px-5 py-4"
      style={{ background: "var(--pj-brand)", color: "#fff" }}
    >
      <span style={{ fontSize: 14.5, fontWeight: 600 }}>{texto}</span>
      <ArrowRight size={18} />
    </a>
  );
}

/*
 * "Avisa-me quando baixar": abre a app na pesquisa com o alerta já aberto
 * (/?atalho=mercados&q=…&alerta=1). Mais discreto do que o botão verde.
 */
export function BotaoAlertaPreco({ href, texto = "Avisa-me quando baixar", detalhe }) {
  return (
    <a
      href={href}
      rel="nofollow"
      onClick={() => evento("abrir_poupeja", { origem: "seo", tipo: "alerta", transport_type: "beacon" })}
      className="pj-tap flex items-center gap-3 no-underline mt-6 rounded-2xl px-5 py-4"
      style={estiloCartao}
    >
      <Bell size={18} style={{ color: "var(--pj-brand-ink)", flexShrink: 0 }} aria-hidden />
      <span style={{ minWidth: 0, flex: 1 }}>
        <span style={{ display: "block", fontSize: 14.5, fontWeight: 600, color: "var(--pj-text)" }}>{texto}</span>
        {detalhe && <span style={{ display: "block", fontSize: 12.5, color: "var(--pj-text-muted)", marginTop: 2 }}>{detalhe}</span>}
      </span>
      <ArrowRight size={16} style={{ color: "var(--pj-text-faint)", flexShrink: 0 }} aria-hidden />
    </a>
  );
}

/*
 * Preços de um artigo, uma linha por cadeia; a primeira é a mais barata. A
 * barra diz a distância ao mais barato sem obrigar a fazer contas.
 */
export function TabelaPrecos({ ofertas, unidade }) {
  const u = porUnidade(unidade);
  // Os preços não são todos do mesmo dia: o que for mais antigo do que o
  // mais recente diz quando foi visto, para ninguém o tomar pelo de hoje.
  const recente = ofertas.reduce((m, o) => (o.dia && o.dia > m ? o.dia : m), "");
  const caro = Math.max(...ofertas.map((o) => o.valor));
  const barato = ofertas[0].valor;
  return (
    <ol className="overflow-hidden" style={{ ...estiloCartao, listStyle: "none", padding: 0, margin: 0, borderRadius: 20 }}>
      {ofertas.map((o, i) => (
        <li key={o.loja} style={{ padding: "14px 16px", borderTop: i ? "1px solid var(--pj-subtle)" : 0 }}>
          <div className="flex items-center" style={{ gap: 12 }}>
            <LogoMini loja={o.lojaNome} px={36} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontSize: 16, fontWeight: 700, color: "var(--pj-text)" }}>{o.lojaNome}</span>
              {o.produto && <span style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", fontSize: 13, color: "var(--pj-text-muted)", lineHeight: 1.35, marginTop: 1 }}>{o.produto}</span>}
            </span>
            <span style={{ textAlign: "right", whiteSpace: "nowrap" }}>
              <span className="pj-num font-display" style={{ display: "block", fontSize: 20, fontWeight: 600, color: i === 0 ? "var(--pj-brand-ink)" : "var(--pj-text)" }}>
                {euros(o.valor)} €{u && <span style={{ fontSize: 13 }}>{u}</span>}
              </span>
              {o.preco > 0 && Math.abs(o.preco - o.valor) >= 0.005 && <span className="pj-num" style={{ display: "block", fontSize: 13, color: "var(--pj-text-muted)", marginTop: 1 }}>embalagem {euros(o.preco)} €</span>}
            </span>
          </div>
          <div aria-hidden="true" style={{ height: 6, marginTop: 10, marginLeft: 48, borderRadius: 3, background: "var(--pj-subtle)", overflow: "hidden" }}>
            <div style={{ width: `${Math.max(4, (o.valor / caro) * 100)}%`, height: "100%", borderRadius: 3, background: i === 0 ? "var(--pj-brand)" : "var(--pj-text-faint)", opacity: i === 0 ? 1 : 0.42 }} />
          </div>
          {((o.dia && o.dia < recente) || (i > 0 && o.valor > barato)) && (
            <p style={{ fontSize: 13, marginTop: 6, marginLeft: 48, color: "var(--pj-text-muted)" }}>
              {i > 0 && o.valor > barato && <>mais {Math.round((o.valor / barato - 1) * 100)}%</>}
              {o.dia && o.dia < recente && <span style={{ fontWeight: 600, color: "var(--pj-warn)" }}>{i > 0 && o.valor > barato ? " · " : ""}preço visto a {dataCurta(o.dia, { ano: false })}</span>}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}

/* "Comparamos apenas cadeias com preços online: …" — sempre visível. */
export function NotaCadeias({ lojas }) {
  return (
    <p style={{ fontSize: 12.5, color: "var(--pj-text-faint)", lineHeight: 1.6, marginTop: 12 }}>
      Comparamos apenas cadeias com preços online: {lojas.join(", ")}.
      {" "}{SEM_PRECOS_ONLINE.join(", ")} e outras não publicam preços, por isso não entram.
      Preços vistos nos sites das lojas; na loja física podem ser diferentes.
    </p>
  );
}

/* Uma lista de links em "pílulas", como em /folhetos/[loja]. */
export function Pilulas({ itens }) {
  return (
    <div className="flex flex-wrap gap-2">
      {itens.map((it) => (
        <a key={it.href} href={it.href} className="pj-tap no-underline"
          style={{ display: "inline-flex", alignItems: "center", minHeight: 42, fontSize: 14.5, fontWeight: 600, color: it.fraco ? "var(--pj-text-muted)" : "var(--pj-brand-ink)", ...estiloCartao, borderRadius: 21, padding: "0 16px" }}>
          {it.texto}
        </a>
      ))}
    </div>
  );
}

/*
 * Lista de artigos com o vencedor e o preço, para os hubs. Cada linha é um
 * link para a página do artigo.
 */
export function ListaArtigos({ artigos, mostrarLoja = true }) {
  return (
    <div className="overflow-hidden" style={{ ...estiloCartao, borderRadius: 20 }}>
      {artigos.map((a, i) => (
        <a key={a.slug} href={a.href || `/precos/${a.slug}`} className="flex items-center gap-3 px-4 no-underline"
          style={{ minHeight: 60, paddingTop: 10, paddingBottom: 10, ...(i > 0 ? { borderTop: "1px solid var(--pj-subtle)" } : {}) }}>
          {mostrarLoja && a.vencedor?.lojaNome && <LogoMini loja={a.vencedor.lojaNome} px={34} />}
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 15.5, fontWeight: 600, lineHeight: 1.3, color: "var(--pj-text)" }}>{a.nome}</span>
            {a.contexto && <span style={{ display: "block", fontSize: 13, color: "var(--pj-text-muted)", marginTop: 1 }}>{a.contexto}</span>}
            {!a.contexto && mostrarLoja && a.vencedor && (
              <span style={{ display: "block", fontSize: 13, color: "var(--pj-text-muted)", marginTop: 1 }}>
                {a.vencedor.lojaNome}{a.pct >= 1 ? <>, <strong style={{ color: "var(--pj-brand-ink)" }}>menos {a.pct}%</strong></> : ""}
              </span>
            )}
          </span>
          {a.vencedor
            ? <span className="pj-num font-display flex-shrink-0" style={{ fontSize: 18, fontWeight: 600, color: "var(--pj-brand-ink)", whiteSpace: "nowrap" }}>{euros(a.vencedor.valor)} €{porUnidade(a.unidade)}</span>
            : <span style={{ fontSize: 12, color: "var(--pj-text-faint)" }}>ver</span>}
        </a>
      ))}
    </div>
  );
}

export function Migalhas({ passos }) {
  return (
    <p style={estiloRotulo}>
      {passos.map((p, i) => (
        <span key={p.path}>
          {i > 0 && " · "}
          {i < passos.length - 1
            ? <a href={p.path} className="pj-alvo" style={{ color: "var(--pj-text-faint)" }}>{p.nome}</a>
            : p.nome}
        </span>
      ))}
    </p>
  );
}

export { estiloLink };

/*
 * Histórico do melhor preço de cada dia. Um SVG estático, sem JavaScript
 * (o gráfico dos combustíveis tem leitura ao toque e fala em médias por
 * litro com 3 casas; aqui não há média, há o mais barato do dia). Com
 * menos de 7 dias não é tendência nenhuma e não aparece.
 */
const GL = 360, GA = 140, GM = { top: 12, right: 12, bottom: 22, left: 44 };
const fmtDia = (d) => { const [, m, dd] = d.split("-").map(Number); return `${dd}/${String(m).padStart(2, "0")}`; };

export function GraficoHistorico({ serie, unidade, titulo = "Histórico de preço", legenda = null, fmt = null, eixo = null, minPontos = 7, rotuloDia = null }) {
  if (!serie || serie.length < minPontos) return null;
  const u = porUnidade(unidade);
  // Por omissão, euros; a Euribor passa um formato de percentagem e dias "set 26".
  const valorTxt = fmt || ((v) => `${euros(v)} €${u}`);
  const eixoTxt = eixo || ((v) => euros(v));
  const diaTxt = rotuloDia || fmtDia;
  const v = serie.map((p) => p.media);
  let lo = Math.min(...v), hi = Math.max(...v);
  const folga = Math.max((hi - lo) * 0.15, 0.01);
  lo -= folga; hi += folga;
  const w = GL - GM.left - GM.right, h = GA - GM.top - GM.bottom;
  const x = (i) => GM.left + (i / (serie.length - 1)) * w;
  const y = (val) => GM.top + (1 - (val - lo) / (hi - lo)) * h;
  const caminho = serie.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.media).toFixed(1)}`).join("");
  const primeiro = serie[0], ultimo = serie[serie.length - 1];
  const diff = Math.round((ultimo.media - primeiro.media) * 100) / 100;
  const marcas = [lo + folga, hi - folga];
  return (
    <figure className="rounded-2xl p-4 mt-6" style={{ ...estiloCartao, margin: 0, marginTop: 24 }}>
      <figcaption>
        <p className="font-display" style={{ fontSize: 17, fontWeight: 600, color: "var(--pj-text)" }}>{titulo}</p>
        <p className="pj-num" style={{ fontSize: 12.5, color: "var(--pj-text-muted)", marginTop: 2 }}>
          {legenda || <>Melhor preço de cada dia{u ? ` (€${u})` : ""}, {serie.length} dias</>} ·{" "}
          {Math.abs(diff) < 0.01 ? "praticamente igual" : `${diff < 0 ? "desceu" : "subiu"} ${valorTxt(Math.abs(diff)).replace(/\/.*$/, "")}`} desde {diaTxt(primeiro.dia)}
        </p>
      </figcaption>
      <svg viewBox={`0 0 ${GL} ${GA}`} width="100%" role="img" style={{ display: "block", marginTop: 8, color: "var(--pj-brand-ink)" }}
        aria-label={`De ${valorTxt(primeiro.media)} a ${diaTxt(primeiro.dia)} para ${valorTxt(ultimo.media)} a ${diaTxt(ultimo.dia)}`}>
        {marcas.map((m, i) => (
          <g key={i}>
            <line x1={GM.left} x2={GL - GM.right} y1={y(m)} y2={y(m)} stroke="var(--pj-border)" strokeWidth="1" />
            <text x={GM.left - 6} y={y(m)} dy="0.32em" textAnchor="end" fontSize="10" fill="var(--pj-text-faint)">{eixoTxt(m)}</text>
          </g>
        ))}
        <text x={GM.left} y={GA - 6} fontSize="10" fill="var(--pj-text-faint)">{diaTxt(primeiro.dia)}</text>
        <text x={GL - GM.right} y={GA - 6} fontSize="10" fill="var(--pj-text-faint)" textAnchor="end">{diaTxt(ultimo.dia)}</text>
        <path d={caminho} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(serie.length - 1)} cy={y(ultimo.media)} r="4" fill="currentColor" stroke="var(--pj-card)" strokeWidth="2" />
      </svg>
      <details style={{ marginTop: 8 }}>
        <summary className="pj-tap" style={{ fontSize: 12, color: "var(--pj-text-muted)", cursor: "pointer" }}>Ver os valores</summary>
        <table className="pj-num" style={{ width: "100%", fontSize: 12, marginTop: 6, borderCollapse: "collapse", color: "var(--pj-text)" }}>
          <tbody>
            {serie.slice().reverse().map((l) => (
              <tr key={l.dia} style={{ borderTop: "1px solid var(--pj-subtle)" }}>
                <td style={{ padding: "4px 0" }}>{diaTxt(l.dia)}</td>
                <td style={{ textAlign: "right" }}>{valorTxt(l.media)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
