import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { eur } from "./lib/formato";
import LogoMini from "./LogoMini";
import ValorVivo from "./ValorVivo";

/*
 * As lojas por ordem de preço, uma por linha (Compras). Quando os preços
 * mudam — outra quantidade, combustível ligado — trocam de lugar. A barra é
 * o que cada uma custa A MAIS do que a primeira; a primeira não tem barra.
 *
 * linhas: [{ id, nome, sub, valor, sufixo, href?, onClick?, ativo?, logos? }],
 * já por ordem. `valor` null fica no fim, só com o texto (`sub`).
 */
const LINHA = 66;

export default function CorridaLojas({ linhas, visiveis = 0, empate = false, soDiferenca = false, rotulo = "Preço em cada loja" }) {
  const [tudo, setTudo] = useState(false);
  const com = linhas.filter((l) => l.valor != null);
  const ordem = [...com, ...linhas.filter((l) => l.valor == null)];
  // A escolhida fica sempre à vista, mesmo recolhida.
  const mostrar = !visiveis || tudo || ordem.length <= visiveis + 1 ? ordem : ordem.filter((l, i) => i < visiveis || l.ativo);
  const min = com[0]?.valor ?? 0;
  const amplitude = Math.max((com[com.length - 1]?.valor ?? 0) - min, 0.01);
  return (
    <div>
      <ul aria-label={rotulo} style={{ position: "relative", height: mostrar.length * LINHA, margin: 0, padding: 0, listStyle: "none", transition: "height 300ms ease" }}>
        {[...mostrar].sort((a, b) => String(a.id).localeCompare(String(b.id))).map((l) => {
          const p = mostrar.indexOf(l);
          const mais = l.valor == null ? null : l.valor - min;
          const ganha = mais != null && mais < 0.005;
          const El = l.href ? "a" : l.onClick ? "button" : "div";
          const props = l.href ? { href: l.href, target: "_blank", rel: "noopener noreferrer" } : l.onClick ? { type: "button", onClick: l.onClick, "aria-pressed": !!l.ativo } : {};
          return (
            <li key={l.id} className="pj-corre" style={{ position: "absolute", left: 0, right: 0, top: 0, height: LINHA, transform: `translateY(${p * LINHA}px)`, transition: "transform 550ms cubic-bezier(.22,.9,.3,1)" }}>
              <El {...props} className={`flex items-center w-full text-left no-underline ${l.href || l.onClick ? "pj-tap" : ""}`}
                style={{ height: LINHA - 4, gap: 12, padding: "0 10px", border: 0, borderRadius: 16, background: l.ativo ? "var(--pj-brand-wash)" : "transparent", color: "var(--pj-text)", opacity: l.valor == null ? 0.7 : 1 }}>
                {l.logos
                  ? <span className="flex" style={{ width: 40, flex: "none" }}>{l.logos.slice(0, 2).map((n, i) => <span key={n} style={{ marginLeft: i ? -14 : 0 }}><LogoMini loja={n} px={27} /></span>)}</span>
                  : <LogoMini loja={l.nome} px={40} />}
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span className="flex items-baseline" style={{ gap: 10 }}>
                    <span className="truncate" style={{ flex: 1, minWidth: 0, fontSize: 16, fontWeight: ganha || l.ativo ? 700 : 500 }}>{l.nome}</span>
                    {l.valor != null && soDiferenca && <span className="pj-num" style={{ fontSize: 16, fontWeight: 700, whiteSpace: "nowrap", color: ganha ? "var(--pj-brand-ink)" : "var(--pj-text)" }}>{ganha ? "mais barato" : `+${eur(mais, 2)} €`}</span>}
                    {l.valor != null && !soDiferenca && (
                      <span className="pj-num" style={{ fontSize: 17, fontWeight: 700, whiteSpace: "nowrap", color: ganha ? "var(--pj-brand-ink)" : "var(--pj-text)" }}>
                        <ValorVivo v={l.valor} /> €<span style={{ fontSize: 13, fontWeight: 600, color: "var(--pj-text-muted)" }}>{l.sufixo}</span>
                      </span>
                    )}
                  </span>
                  <span className="flex items-center" style={{ gap: 10, marginTop: 2 }}>
                    <span className="truncate" style={{ flex: "1 1 auto", minWidth: 0, fontSize: 14, color: "var(--pj-text-muted)" }}>{l.sub}</span>
                    {mais != null && !ganha && <span aria-hidden="true" style={{ flex: "none", width: 44, height: 6, borderRadius: 3, background: "var(--pj-subtle)" }}><span className="pj-barra-cheia" style={{ display: "block", height: 6, borderRadius: 3, width: `${Math.max(8, (mais / amplitude) * 100)}%`, background: "#8fc4ae" }} /></span>}
                    {mais != null && !soDiferenca && <span className="pj-num" style={{ flex: "none", fontSize: 14, fontWeight: 600, color: ganha ? "var(--pj-brand-ink)" : "var(--pj-text-muted)" }}>{ganha ? (empate ? "mesmo preço" : "mais barato") : `+${eur(mais, 2)} €`}</span>}
                  </span>
                </span>
              </El>
            </li>
          );
        })}
      </ul>
      {mostrar.length < ordem.length && (
        <button type="button" onClick={() => setTudo(true)} className="pj-tap flex items-center justify-center w-full" style={{ gap: 6, minHeight: 44, border: 0, background: "none", fontSize: 15, fontWeight: 600, color: "var(--pj-brand-ink)" }}>
          Ver mais {ordem.length - mostrar.length} {ordem.length - mostrar.length === 1 ? "loja" : "lojas"} <ChevronDown size={17} aria-hidden />
        </button>
      )}
    </div>
  );
}
