import { useState } from "react";
import { simular } from "./lib/credito";
import { Contas, Deslizar, JurosPorAno, Opcoes, Resultado, Simulador, eur2, paraNumero } from "./PecasSimulador";

/*
 * Simulador de crédito habitação para a página pública /credito-habitacao.
 * As mesmas contas da secção Contas da app (lib/credito), com a Euribor do
 * mês já preenchida. Tudo no browser; nada é guardado nem enviado.
 */
const eur0 = (v) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0 });
const pct = (v) => String(v).replace(".", ",");

export default function SimuladorCredito({ euribores }) {
  const inicial = euribores.find((e) => e.id === "6M") || euribores[0];
  const [capital, setCapital] = useState("150000");
  const [anos, setAnos] = useState("30");
  const [spread, setSpread] = useState("1");
  const [taxaEur, setTaxaEur] = useState(inicial ? pct(inicial.valor) : "2,5");
  const euribor = paraNumero(taxaEur) || 0;
  const c = Math.max(paraNumero(capital) || 0, 1), a = Math.min(Math.max(paraNumero(anos) || 0, 1), 50), s = Math.max(paraNumero(spread) || 0, 0);
  const r = simular({ capital: c, anos: a, spread: s, euribor });
  // E se a Euribor subir ou descer 1 ponto?
  const mais = simular({ capital: c, anos: a, spread: s, euribor: euribor + 1 });
  const menos = simular({ capital: c, anos: a, spread: s, euribor: Math.max(euribor - 1, 0) });
  const escolhido = euribores.find((e) => Math.abs(e.valor - euribor) < 1e-9)?.id;

  return (
    <Simulador resultado={<Resultado rotulo="Pagas por mês" valor={r.prestacao} partes={[{ rotulo: "Casa", valor: c }, { rotulo: "Juros", valor: r.juros }]}
      detalhe={<>{eur0(c)} € de casa e {eur0(r.juros)} € de juros</>} />}>
      <Deslizar rotulo="Valor em dívida" valor={capital} onChange={setCapital} min={10000} max={500000} passo={5000} />
      <Deslizar rotulo="Prazo" valor={anos} onChange={setAnos} min={5} max={40} sufixo="anos" />
      <Deslizar rotulo="Spread" valor={spread} onChange={setSpread} min={0.3} max={3} passo={0.05} sufixo="%" />
      <div>
        <Deslizar rotulo="Euribor" valor={taxaEur} onChange={setTaxaEur} min={0} max={5} passo={0.05} sufixo="%" />
        {euribores.length > 0 && <div style={{ marginTop: 6 }}><Opcoes rotulo="Valores de hoje" opcoes={euribores.map((e) => [e.id, `${e.curto}: ${pct(e.valor)}%`])} valor={escolhido} onChange={(id) => setTaxaEur(pct(euribores.find((e) => e.id === id).valor))} /></div>}
      </div>
      <JurosPorAno capital={c} taxa={r.taxa} anos={a} prestacao={r.prestacao} />
      <Contas linhas={[
        { rotulo: "Taxa anual (Euribor + spread)", texto: `${r.taxa.toLocaleString("pt-PT", { maximumFractionDigits: 3 })}%` },
        { rotulo: "Se a Euribor subir 1 ponto", texto: `${eur2(mais.prestacao)} €` },
        ...(euribor >= 1 ? [{ rotulo: "Se a Euribor descer 1 ponto", texto: `${eur2(menos.prestacao)} €` }] : []),
      ]} />
    </Simulador>
  );
}
