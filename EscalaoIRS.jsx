import { useState } from "react";
import { escalaoDe, DEDUCAO_ESPECIFICA, ESCALOES_IRS } from "./lib/irs";
import { evento } from "./lib/analytics";
import { Contas, Deslizar, Resultado, Seguinte, Simulador, paraNumero } from "./PecasSimulador";

/*
 * "Em que escalão fico?" para a página pública /irs. De propósito, mostra
 * só o escalão: o valor a pagar ou a receber (com deduções, dependentes e
 * retenções) é o simulador da app. O botão deixa o rendimento já escrito
 * no simulador (mesma chave de localStorage que a SecaoIRS usa).
 */
const eur = (v) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0 });
const pct = (t) => `${(t * 100).toLocaleString("pt-PT", { maximumFractionDigits: 1 })}%`;

function abrirSimulador(rendimento) {
  try {
    const atual = JSON.parse(localStorage.getItem("poupeja_irs") || "{}");
    if (rendimento > 0) localStorage.setItem("poupeja_irs", JSON.stringify({ ...atual, rendimento: String(rendimento) }));
  } catch {}
  evento("abrir_poupeja", { origem: "seo", tipo: "irs", transport_type: "beacon" });
}

export default function EscalaoIRS() {
  const [bruto, setBruto] = useState("21000");
  const b = paraNumero(bruto);
  const coletavel = b > 0 ? Math.max(0, b - DEDUCAO_ESPECIFICA) : 0;
  const e = b > 0 ? escalaoDe(coletavel) : null;

  return (
    <Simulador resultado={e
      ? <Resultado rotulo={`Ficas no ${e.numero}.º escalão`} valor={e.taxa * 100} casas={1} sufixo="%" detalhe={<>Só na parte acima de {eur(e.de)} €. Em média pagas menos.</>} />
      : <Resultado rotulo="Ficas no" texto="Escreve o teu salário bruto anual" />}>
      <Deslizar rotulo="Ganhas por ano, em bruto" valor={bruto} onChange={setBruto} min={5000} max={100000} passo={500} ajuda="Trabalho por conta de outrem, com os subsídios (14 meses)." />
      <div>
        <p style={{ fontSize: 16, fontWeight: 600, color: "var(--pj-text)", marginBottom: 12 }}>Os teus degraus, em %</p>
        <div role="img" aria-label={e ? `Estás no ${e.numero}.º de ${ESCALOES_IRS.length} escalões.` : "Escalões de IRS"} className="flex items-end" style={{ gap: 4, height: 132 }}>
          {ESCALOES_IRS.map((x, i) => {
            const cheio = Math.max(0, Math.min(1, (coletavel - x.de) / ((x.ate === Infinity ? x.de * 1.5 : x.ate) - x.de)));
            const meu = e && e.numero === i + 1;
            return (
              <div key={i} className="flex flex-col items-center" style={{ flex: 1, minWidth: 0, gap: 6 }}>
                <span className="pj-num" style={{ fontSize: 12, fontWeight: meu ? 700 : 500, color: meu ? "var(--pj-brand-ink)" : "var(--pj-text-muted)" }}>{(x.taxa * 100).toLocaleString("pt-PT", { maximumFractionDigits: 1 })}</span>
                <span style={{ position: "relative", display: "block", width: "100%", height: 14 + x.taxa * 175, borderRadius: 6, overflow: "hidden", background: "var(--pj-subtle)", outline: meu ? "2px solid var(--pj-brand)" : "none", outlineOffset: 2 }}>
                  <span className="pj-enche" style={{ position: "absolute", inset: 0, transformOrigin: "bottom", transform: `scaleY(${cheio})`, background: meu ? "var(--pj-brand)" : "#8fc4ae" }} />
                </span>
              </div>
            );
          })}
        </div>
        <p style={{ fontSize: 15, color: "var(--pj-text-muted)", lineHeight: 1.5, marginTop: 14 }}>Cada degrau enche à sua taxa. Subir de escalão não faz subir o imposto do que está para trás.</p>
      </div>
      {e && (
        <Contas linhas={[]}>
          Rendimento coletável de cerca de {eur(coletavel)} € (o bruto menos a dedução específica de {eur(DEDUCAO_ESPECIFICA)} €). Os {pct(e.taxa)} só se aplicam à parte acima de {eur(e.de)} €.
        </Contas>
      )}
      <Seguinte href="/?atalho=irs" onClick={() => abrirSimulador(b)} nota="O simulador conta dependentes, despesas de saúde, educação, casa e o que já te retiveram. Grátis, sem conta.">{e ? "Ver quanto vais pagar ou receber" : "Abrir o simulador de IRS"}</Seguinte>
    </Simulador>
  );
}
