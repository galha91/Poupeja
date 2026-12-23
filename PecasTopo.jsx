import LogoMini from "./LogoMini";
import { eur } from "./lib/formato";

/*
 * A resposta dentro do topo verde. Quem chega do Google a uma página de
 * preços quer uma coisa: onde e quanto. Isso vai logo por baixo do título,
 * antes de qualquer texto. O amarelo é só a diferença que se poupa.
 *
 *   RankingLojas   o mesmo cabaz em cada cadeia, da mais barata para a mais cara
 *   VencedorTopo   o preço mais baixo de um artigo, com a loja
 *   PrecosTopo     dois ou três preços lado a lado (combustíveis)
 *   DueloTopo      duas cadeias frente a frente
 */
const NUM = { fontWeight: 600, letterSpacing: "-0.02em", whiteSpace: "nowrap", lineHeight: 1 };

/* linhas: [{ nome, total }], já por ordem. A largura da barra é o preço. */
export function RankingLojas({ linhas, max = 4, style }) {
  const l = linhas.length > max ? [...linhas.slice(0, max - 1), linhas[linhas.length - 1]] : linhas;
  const caro = l[l.length - 1].total;
  return (
    <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 6, ...style }}>
      {l.map((x, i) => {
        const pct = i === 0 ? Math.max(66, Math.min(98, (x.total / caro) * 100)) : 100;
        return (
          <li key={x.nome} style={{ display: "flex", borderRadius: 14, overflow: "hidden", background: i === 0 ? "var(--pj-acao)" : "var(--pj-topo-fundo)" }}>
            <div className={i === 0 ? "pj-barra" : undefined} style={{ width: `${pct}%`, minHeight: i === 0 ? 56 : 46, padding: "0 14px 0 10px", display: "flex", alignItems: "center", gap: 9, background: i === 0 ? "#fff" : "transparent", color: i === 0 ? "#0b6b4f" : "#fff" }}>
              <LogoMini loja={x.nome} px={i === 0 ? 34 : 28} />
              <span className="truncate" style={{ flex: 1, minWidth: 0, fontSize: i === 0 ? "clamp(15.5px, 4.4vw, 17px)" : 15.5, fontWeight: i === 0 ? 700 : 500 }}>{x.nome}</span>
              {i > 0 && <span className="pj-num" style={{ fontSize: 13, color: "#cfe3d9" }}>+{eur(x.total - l[0].total, 2)} €</span>}
              <span className="pj-num" style={{ fontSize: i === 0 ? 21 : 16, fontWeight: i === 0 ? 700 : 600, whiteSpace: "nowrap" }}>{eur(x.total, 2)} €</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function VencedorTopo({ loja, produto = null, valor, unidade = "", nota = null, aviso = null }) {
  return (
    <div className="pj-claro" style={{ marginTop: 16, padding: "14px 16px", borderRadius: 18, background: "#fff" }}>
      <div className="flex items-center" style={{ gap: 12 }}>
        <LogoMini loja={loja} px={44} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 13, color: "#5c6b62" }}>Mais barato {loja === "Apolónia" ? "na" : "no"}</p>
          <p style={{ fontSize: 18, fontWeight: 700, color: "#14231c", lineHeight: 1.25 }}>{loja}</p>
        </div>
        <p className="font-display pj-num" style={{ ...NUM, fontSize: "clamp(27px, 8.6vw, 34px)", color: "#0b6b4f" }}>
          {eur(valor, 2)} €<span style={{ fontSize: 15, fontWeight: 600 }}>{unidade}</span>
        </p>
      </div>
      {produto && <p style={{ fontSize: 13.5, color: "#5c6b62", marginTop: 8, lineHeight: 1.4 }}>{produto}</p>}
      {nota && <p style={{ display: "inline-block", marginTop: 10, padding: "5px 11px", borderRadius: 10, background: "var(--pj-acao)", color: "var(--pj-acao-texto)", fontSize: 14, fontWeight: 700 }}>{nota}</p>}
      {aviso && <p style={{ fontSize: 14, color: "#7a4a12", marginTop: 8, lineHeight: 1.4 }}>{aviso}</p>}
    </div>
  );
}

/* itens: [{ rotulo, valor, onde, nota }] */
export function PrecosTopo({ itens, casas = 3 }) {
  if (!itens?.length) return null;
  const [a, ...resto] = itens;
  const cartao = (x, grande) => (
    <div key={x.rotulo} style={{ minWidth: 0, padding: grande ? "14px 16px" : "12px 14px", borderRadius: 18, background: grande ? "#fff" : "var(--pj-topo-fundo)", color: grande ? "#14231c" : "#fff", ...(grande ? { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 } : {}) }}>
      <div style={{ minWidth: 0 }}>
        <p style={{ fontSize: grande ? 17 : 14, fontWeight: 700 }}>{x.rotulo}</p>
        {grande && x.onde && <p style={{ fontSize: 13.5, color: "#5c6b62", marginTop: 2, lineHeight: 1.35 }}>{x.onde}</p>}
        {grande && x.nota && <p style={{ fontSize: 13, fontWeight: 600, color: "#0b6b4f", marginTop: 2 }}>{x.nota}</p>}
      </div>
      <p className="font-display pj-num" style={{ ...NUM, fontSize: grande ? 34 : 24, color: grande ? "#0b6b4f" : "#fff", marginTop: grande ? 0 : 8 }}>
        {eur(x.valor, casas)} €
      </p>
      {!grande && x.onde && <p className="truncate" style={{ fontSize: 13, color: "#cfe3d9", marginTop: 5 }}>{x.onde}</p>}
    </div>
  );
  return (
    <div style={{ display: "grid", gap: 6, marginTop: 16 }}>
      {cartao(a, true)}
      {resto.length > 0 && <div style={{ display: "grid", gap: 6, gridTemplateColumns: `repeat(${Math.min(resto.length, 2)}, minmax(0, 1fr))` }}>{resto.map((x) => cartao(x, false))}</div>}
    </div>
  );
}

/* Quantas vezes ganha cada uma. lados: [{ nome, n }, { nome, n }] */
export function DueloTopo({ lados, legenda }) {
  const melhor = Math.max(...lados.map((l) => l.n));
  const empate = lados[0].n === lados[1].n;
  return (
    <div style={{ marginTop: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 6 }}>
        {lados.map((l) => {
          const ganha = !empate && l.n === melhor;
          return (
            <div key={l.nome} style={{ padding: "14px 13px", borderRadius: 18, background: ganha ? "#fff" : "var(--pj-topo-fundo)", color: ganha ? "#14231c" : "#fff" }}>
              <div className="flex items-center" style={{ gap: 9 }}><LogoMini loja={l.nome} px={30} /><span style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.15, minWidth: 0 }}>{l.nome}</span></div>
              <p className="font-display pj-num" style={{ ...NUM, fontSize: 44, marginTop: 12, color: ganha ? "#0b6b4f" : "#fff" }}>{l.n}</p>
              <p style={{ fontSize: 13.5, marginTop: 5, color: ganha ? "#5c6b62" : "#cfe3d9" }}>artigos mais baratos</p>
            </div>
          );
        })}
      </div>
      {legenda && <p style={{ fontSize: 14, color: "#e3efe9", marginTop: 10, lineHeight: 1.5 }}>{legenda}</p>}
    </div>
  );
}
