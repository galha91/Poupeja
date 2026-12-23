import { useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { Check, Plus } from "lucide-react";
import { eur } from "./lib/formato";
import { evento } from "./lib/analytics";
import { adicionar } from "./lib/listaCompras";
import { MEIOS_IMPRENSA } from "./lib/imprensa";
import { N_COMPARADAS } from "./lib/cobertura";
import { RankingLojas } from "./PecasTopo";
import LogoMini from "./LogoMini";

const PainelCobertura = dynamic(() => import("./Cobertura").then((m) => m.PainelCobertura), { ssr: false });

/* O mealheiro da marca (public/icon.svg), de pé e a receber a moeda. */
export function Mealheiro({ tamanho = 150, style }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="76 60 366 366" aria-hidden="true" style={{ display: "block", flex: "none", overflow: "visible", ...style }}>
      <path d="M112 260Q80 240 90 210Q100 180 120 200" stroke="#fff" strokeWidth="11" fill="none" strokeLinecap="round" />
      <rect x="165" y="372" width="34" height="54" rx="10" fill="#cfe3d9" /><rect x="292" y="372" width="34" height="54" rx="10" fill="#cfe3d9" />
      <rect x="200" y="378" width="34" height="48" rx="10" fill="#fff" /><rect x="326" y="368" width="34" height="58" rx="10" fill="#fff" />
      <ellipse cx="256" cy="280" rx="148" ry="122" fill="#fff" /><circle cx="370" cy="220" r="66" fill="#fff" />
      <path d="M330 178Q334 138 368 146Q374 166 358 178Z" fill="#8fc4ae" /><circle cx="386" cy="206" r="8" fill="#14231c" />
      <ellipse cx="415" cy="236" rx="19" ry="16" fill="#8fc4ae" /><circle cx="410" cy="235" r="3.5" fill="#14231c" /><circle cx="421" cy="235" r="3.5" fill="#14231c" />
      <g className="pj-moeda">
        <circle cx="246" cy="122" r="44" fill="#ffd36b" /><circle cx="246" cy="122" r="33" fill="none" stroke="#b97a14" strokeWidth="4" />
        <path d="M260 109a17 17 0 1 0 0 26M224 117h24M224 127h22" stroke="#8a5616" strokeWidth="5.5" fill="none" strokeLinecap="round" />
      </g>
      <path d="M196 170Q246 146 298 170L298 182Q246 160 196 182Z" fill="#fff" /><rect x="206" y="166" width="80" height="11" rx="5.5" fill="#084c39" />
    </svg>
  );
}

const TITULO = { fontWeight: 600, fontSize: "clamp(36px, 12.2vw, 48px)", lineHeight: 1.02, letterSpacing: "-0.035em", color: "#fff", margin: "16px 0 0" };
const diaCurto = (dia) => { const [, m, d] = dia.split("-"); return `${d}/${m}`; };

const NOTA = { fontSize: 14, color: "#e3efe9", marginTop: 10, lineHeight: 1.45 };

function VerQuais({ children }) {
  const [aberto, setAberto] = useState(false);
  return (
    <p style={NOTA}>
      {children}{" "}
      <button type="button" className="pj-alvo" onClick={() => { setAberto(true); evento("cobertura_ver"); }}
        style={{ background: "none", border: 0, padding: 0, color: "#fff", fontSize: 14, textDecoration: "underline", textUnderlineOffset: 2 }}>Ver quais</button>
      {/* Portal: este ecrã vive num contentor animado, que cortava o painel. */}
      {aberto && createPortal(<PainelCobertura onFechar={() => setAberto(false)} />, document.body)}
    </p>
  );
}

/*
 * A promessa e a prova: o mesmo cabaz em todas as cadeias que o têm completo
 * (3 ou mais; com menos, o servidor nem manda o cabaz). O amarelo é a
 * diferença para a mais cara, no título e na barra. Quando as lojas quase
 * empatam (cabaz.empate) não se promete um valor no título.
 */
function Prova({ cabaz }) {
  const hoje = cabaz.dia === new Date().toLocaleDateString("sv-SE");
  return (
    <div>
      <div className="flex items-end justify-between" style={{ marginTop: 14 }}>
        <p style={{ fontSize: 16, lineHeight: 1.4, color: "#e3efe9", paddingBottom: 16 }}>
          {cabaz.artigos.length} básicos,<br />preços de {hoje ? "hoje" : cabaz.dia ? diaCurto(cabaz.dia) : "esta semana"}
        </p>
        <Mealheiro />
      </div>
      <RankingLojas linhas={cabaz.porLoja} max={4} />
      <VerQuais>Só entram aqui as cadeias com os {cabaz.artigos.length} artigos. Na tua lista comparamos {N_COMPARADAS} supermercados.</VerQuais>
    </div>
  );
}

/*
 * Sem 3 cadeias para o cabaz: onde está mais barato cada básico. Cada artigo
 * compara-se sozinho, por isso entram todas as cadeias com preço.
 */
function UmAUm({ melhores }) {
  return (
    <div>
      <div className="flex items-end justify-between" style={{ marginTop: 14 }}>
        <p style={{ fontSize: 16, lineHeight: 1.4, color: "#e3efe9", paddingBottom: 16 }}>
          O mais barato<br />agora, artigo<br />a artigo
        </p>
        <Mealheiro />
      </div>
      <ul className="pj-claro" style={{ listStyle: "none", margin: 0, padding: "4px 14px", borderRadius: 18, background: "#fff" }}>
        {melhores.artigos.map((a, i) => (
          <li key={a.nome} className="flex items-center" style={{ gap: 11, minHeight: 50, borderTop: i ? "1px solid #eeece4" : 0 }}>
            <LogoMini loja={a.loja} px={32} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontSize: 16, fontWeight: 600, lineHeight: 1.25 }}>{a.nome}</span>
              <span style={{ display: "block", fontSize: 13, color: "#5c6b62" }}>{a.loja}</span>
            </span>
            <span className="pj-num" style={{ fontSize: 18, fontWeight: 700, color: "#0b6b4f", whiteSpace: "nowrap" }}>
              {eur(a.valor, 2)} €{a.unidade && <span style={{ fontSize: 13, fontWeight: 600 }}>/{a.unidade}</span>}
            </span>
          </li>
        ))}
      </ul>
      <VerQuais>Entre {melhores.cadeias} cadeias com preço ontem ou hoje.</VerQuais>
    </div>
  );
}

/* Rótulo curto no botão, nome do catálogo na lista (é o que a comparação reconhece). */
const RAPIDOS = [["Leite", "Leite meio-gordo"], ["Ovos", "Ovos"], ["Café", "Café moído"], ["Azeite", "Azeite"]];

/*
 * "E a tua lista?": tocar num artigo já é começar. Os escolhidos entram na
 * lista de compras (o mesmo localStorage) e ela abre a comparar sozinha.
 * Sem nada escolhido, abre com o cabaz de arranque, como antes.
 */
function ComecarLista({ onComparar }) {
  const [escolhidos, setEscolhidos] = useState([]);
  const [texto, setTexto] = useState("");
  const escrito = texto.trim();
  const n = escolhidos.length + (escrito.length > 1 ? 1 : 0);

  function comparar(e) {
    e.preventDefault();
    const nomes = [...escolhidos, ...(escrito.length > 1 ? [escrito] : [])];
    evento("inicio_lista", { artigos: nomes.length, escrito: escrito.length > 1 });
    if (nomes.length) {
      try {
        let itens = JSON.parse(localStorage.getItem("poupeja_lista_compras") || "[]");
        for (const nome of [...nomes].reverse()) itens = adicionar(itens, nome);
        localStorage.setItem("poupeja_lista_compras", JSON.stringify(itens));
      } catch {}
    }
    onComparar(nomes.length > 0);
  }
  return (
    <form onSubmit={comparar} className="flex flex-col" style={{ gap: 10, marginTop: 24 }}>
      <label htmlFor="pj-inicio-artigo" className="font-display" style={{ fontSize: 24, fontWeight: 600, letterSpacing: "-0.015em", color: "#fff" }}>E a tua lista?</label>
      <div className="flex flex-wrap" style={{ gap: 8 }}>
        {RAPIDOS.map(([curto, nome]) => {
          const sim = escolhidos.includes(nome);
          const Icone = sim ? Check : Plus;
          return (
            <button key={nome} type="button" aria-pressed={sim} onClick={() => setEscolhidos((l) => (sim ? l.filter((x) => x !== nome) : [...l, nome]))}
              className="pj-tap flex items-center justify-center" style={{ flex: "1 1 auto", minHeight: 44, gap: 4, padding: "0 6px", borderRadius: 22, fontSize: 15, fontWeight: 600, whiteSpace: "nowrap",
                border: `1.5px solid ${sim ? "#fff" : "rgba(255,255,255,0.42)"}`, background: sim ? "#fff" : "transparent", color: sim ? "#0b6b4f" : "#fff" }}>
              <Icone size={14} strokeWidth={2.5} aria-hidden="true" />{curto}
            </button>
          );
        })}
      </div>
      <div className="pj-claro flex items-center" style={{ minHeight: 54, padding: "0 18px", borderRadius: 14, background: "#fff" }}>
        <input id="pj-inicio-artigo" type="text" enterKeyHint="go" autoComplete="off" maxLength={60} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ou escreve outro artigo"
          style={{ width: "100%", border: 0, outline: "none", background: "transparent", fontSize: 17, color: "#14231c" }} />
      </div>
      <button type="submit" className="pj-tap press" style={{ minHeight: 56, border: 0, borderRadius: 14, background: "var(--pj-acao)", color: "var(--pj-acao-texto)", fontSize: 18, fontWeight: 700 }}>
        {n === 0 ? "Comparar" : n === 1 ? "Comparar 1 artigo" : `Comparar ${n} artigos`}
      </button>
      <p style={{ fontSize: 14, color: "#e3efe9", textAlign: "center", marginTop: 2 }}>Com o caminho incluído. Grátis e sem conta.</p>
    </form>
  );
}

/*
 * O topo de quem chega pela primeira vez (23/12/2026): uma promessa com um
 * número real, a prova logo por baixo e uma só ação, começar a lista. Só 1
 * em 10 convidados chegava a comparar, e são esses que voltam (25% contra 4%).
 */
export function TopoPrimeiraVisita({ cabaz, melhores, onComparar }) {
  const comValor = cabaz && !cabaz.empate;
  return (
    <div className="lg:grid lg:grid-cols-2 lg:gap-12 lg:items-end">
      <div>
        <p className="font-display" style={TITULO}>
          {comValor
            ? <>A mesma lista,<br /><span className="font-display" style={{ color: "var(--pj-acao)", whiteSpace: "nowrap" }}>menos {eur(cabaz.poupanca, 2)} €.</span></>
            : <>A tua lista,<br /><span className="font-display" style={{ color: "var(--pj-acao)" }}>onde sai mais barata.</span></>}
        </p>
        {cabaz ? <Prova cabaz={cabaz} /> : melhores ? <UmAUm melhores={melhores} /> : null}
      </div>
      <ComecarLista onComparar={onComparar} />
    </div>
  );
}

export function FalaramDeNos() {
  return (
    <p style={{ fontSize: 15, textAlign: "center", color: "var(--pj-text-muted)", marginTop: 20 }}>
      Falaram de nós:{" "}
      <a href="/imprensa" className="pj-alvo" onClick={() => evento("inicio_imprensa", { acao: "aberto" })} style={{ color: "var(--pj-brand-ink)", fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 2 }}>{MEIOS_IMPRENSA}</a>
    </p>
  );
}
