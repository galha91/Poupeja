import { useState } from "react";
import { MapPin } from "lucide-react";
import { eur } from "./lib/formato";
import LogoPosto from "./LogoPosto";
import { Deslizar, Opcoes, Resultado, Simulador, paraNumero } from "./PecasSimulador";
import ValorVivo from "./ValorVivo";

/*
 * "Quanto custa atestar?" — os preços por litro passados ao depósito da
 * pessoa. Muda-se o combustível ou os litros e a lista reordena-se.
 *
 * grupos: [{ tipo, linhas: [{ nome, marca?, contexto?, preco }], referencia: { preco, texto } }]
 *   linhas vêm por ordem de preço; referencia é com quem se compara
 *   ("a média do país", "o mais caro do concelho").
 * As barras medem o que cada um custa A MAIS do que o primeiro.
 */
const LINHA = 64;

export default function Atestar({ grupos, max = 6, sitio = false, titulo = "Quanto custa atestar" }) {
  const validos = (grupos || []).filter((g) => g.linhas?.length > 1);
  const [tipo, setTipo] = useState(validos[0]?.tipo);
  const [litros, setLitros] = useState("50");
  const [vezes, setVezes] = useState("2");
  const g = validos.find((x) => x.tipo === tipo) || validos[0];
  if (!g) return null;
  const l = paraNumero(litros), v = paraNumero(vezes);
  const linhas = g.linhas.slice(0, max);
  const min = linhas[0].preco, amplitude = Math.max(linhas[linhas.length - 1].preco - min, 0.001);
  const poupa = g.referencia ? Math.max(0, g.referencia.preco - min) * l : 0;

  return (
    <section aria-label={titulo} style={{ marginTop: 28 }}>
      <h2 className="font-display" style={{ fontSize: 24, fontWeight: 600, letterSpacing: "-0.02em", marginBottom: 14 }}>{titulo}</h2>
      <Simulador resultado={(
        <Resultado rotulo={`${eur(l, l % 1 ? 1 : 0)} litros de ${g.tipo}`} valor={min * l} detalhe={poupa >= 0.05 ? (
          <>
            <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: 9, background: "var(--pj-acao)", color: "var(--pj-acao-texto)", fontWeight: 700, whiteSpace: "nowrap" }}>Menos <ValorVivo v={poupa} /> €</span>{" "}
            do que {g.referencia.texto}{v > 0 && <>. São <strong>{eur(poupa * v * 12, 0)} € num ano</strong></>}
          </>
        ) : null} />
      )}>
        {validos.length > 1 && <Opcoes rotulo="Combustível" opcoes={validos.map((x) => [x.tipo, x.tipo])} valor={g.tipo} onChange={setTipo} />}
        <Deslizar rotulo="Litros" valor={litros} onChange={setLitros} min={5} max={90} sufixo="L" />
        <Deslizar rotulo="Vezes por mês" valor={vezes} onChange={setVezes} min={1} max={8} sufixo="×" />
        <ol style={{ position: "relative", height: linhas.length * LINHA, margin: 0, padding: 0, listStyle: "none" }}>
          {/* Ordem fixa no código e posição por transform: assim trocam de lugar em vez de saltar. */}
          {linhas.map((x, i) => ({ ...x, i, chave: `${x.nome}|${x.contexto || ""}|${linhas.slice(0, i).filter((o) => o.nome === x.nome).length}` })).sort((a, b) => (a.nome + (a.contexto || "")).localeCompare(b.nome + (b.contexto || ""), "pt")).map((x) => {
            const mais = (x.preco - min) * l;
            return (
              <li key={x.chave} className="pj-corre flex items-center" style={{ position: "absolute", left: 0, right: 0, top: 0, height: LINHA, gap: 12, transform: `translateY(${x.i * LINHA}px)`, transition: "transform 550ms cubic-bezier(.22,.9,.3,1)" }}>
                {sitio
                  ? <span aria-hidden="true" className="flex items-center justify-center" style={{ width: 40, height: 40, flex: "none", borderRadius: 12, background: "var(--pj-subtle)", color: "var(--pj-brand-ink)" }}><MapPin size={19} /></span>
                  : <LogoPosto posto={x.marca || x.nome} size={40} />}
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span className="flex items-baseline" style={{ gap: 10 }}>
                    <span className="truncate" style={{ flex: 1, minWidth: 0, fontSize: 16, fontWeight: x.i === 0 ? 700 : 500, color: "var(--pj-text)" }}>{x.nome}</span>
                    <span className="pj-num" style={{ fontSize: 16, fontWeight: 700, whiteSpace: "nowrap", color: x.i === 0 ? "var(--pj-brand-ink)" : "var(--pj-text)" }}><ValorVivo v={x.preco * l} /> €</span>
                  </span>
                  <span className="flex items-center" style={{ gap: 10, marginTop: 3 }}>
                    <span className="truncate" style={{ flex: "0 1 auto", minWidth: 0, fontSize: 13.5, color: "var(--pj-text-muted)" }}>{eur(x.preco, 3)} €/L{x.contexto ? ` · ${x.contexto}` : ""}</span>
                    <span aria-hidden="true" style={{ flex: "1 0 24px", height: 6, borderRadius: 3, background: "var(--pj-subtle)" }}><span className="pj-barra-cheia" style={{ display: "block", height: 6, borderRadius: 3, width: `${x.i === 0 ? 0 : Math.max(5, ((x.preco - min) / amplitude) * 100)}%`, background: "#a9cbbd" }} /></span>
                    <span className="pj-num" style={{ fontSize: 13.5, fontWeight: 600, whiteSpace: "nowrap", color: x.i === 0 ? "var(--pj-brand-ink)" : "var(--pj-text-muted)" }}>{x.i === 0 ? "mais barato" : mais < 0.005 ? "igual" : `+${eur(mais, 2)} €`}</span>
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      </Simulador>
    </section>
  );
}
