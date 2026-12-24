import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { eur } from "./lib/formato";
import { evento } from "./lib/analytics";
import { adicionar } from "./lib/listaCompras";
import { MEIOS_IMPRENSA } from "./lib/imprensa";
import Corrida from "./CorridaPrecos";

const TITULO = { fontWeight: 600, fontSize: "clamp(36px, 12.2vw, 48px)", lineHeight: 1.02, letterSpacing: "-0.035em", color: "#fff", margin: "16px 0 0" };
/* Rótulo curto no botão, nome do catálogo na lista (é o que a comparação reconhece). */
const RAPIDOS = [["Leite", "Leite meio-gordo"], ["Ovos", "Ovos"], ["Café", "Café moído"], ["Azeite", "Azeite"]];

/*
 * "E a tua lista?": tocar num artigo já é começar. Os escolhidos entram na
 * lista de compras (o mesmo localStorage) e ela abre a comparar sozinha.
 * Sem nada escolhido, abre com o cabaz de arranque, como antes.
 */
function ComecarLista({ onComparar, escolhidos, setEscolhidos }) {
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
        {[...RAPIDOS, ...escolhidos.filter((n) => !RAPIDOS.some(([, x]) => x === n)).map((n) => [n, n])].map(([curto, nome]) => {
          const sim = escolhidos.includes(nome);
          const Icone = sim ? Check : Plus;
          return (
            <button key={nome} type="button" aria-pressed={sim} onClick={() => setEscolhidos((l) => (sim ? l.filter((x) => x !== nome) : [...l, nome]))}
              className="pj-tap flex items-center justify-center" style={{ flex: "1 1 auto", minHeight: 44, gap: 4, padding: "0 8px", borderRadius: 22, fontSize: 15, fontWeight: 600, whiteSpace: "nowrap",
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
  const [escolhidos, setEscolhidos] = useState([]);
  const alternar = (nome) => setEscolhidos((l) => (l.includes(nome) ? l.filter((x) => x !== nome) : [...l, nome]));
  return (
    <div className="lg:grid lg:grid-cols-2 lg:gap-12 lg:items-end">
      <div>
        <p className="font-display" style={TITULO}>
          {comValor
            ? <>A mesma lista,<br /><span className="font-display" style={{ color: "var(--pj-acao)", whiteSpace: "nowrap" }}>menos {eur(cabaz.poupanca, 2)} €.</span></>
            : <>A tua lista,<br /><span className="font-display" style={{ color: "var(--pj-acao)" }}>onde sai mais barata.</span></>}
        </p>
        <Corrida cabaz={cabaz} melhores={melhores} escolhidos={escolhidos} onAlternar={alternar} />
      </div>
      <ComecarLista onComparar={onComparar} escolhidos={escolhidos} setEscolhidos={setEscolhidos} />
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
