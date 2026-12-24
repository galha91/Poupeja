import { useState } from "react";
import { calcularIuc, categoriaIuc } from "./lib/iuc";
import { Contas, Deslizar, Opcoes, Resultado, Simulador, paraNumero } from "./PecasSimulador";

/*
 * "Quanto paga o meu carro de IUC?" para a página pública /iuc. Tudo no
 * browser; nada é guardado.
 */
export default function CalculadoraIuc() {
  const [combustivel, setCombustivel] = useState("gasolina");
  const [ano, setAno] = useState("2018");
  const [mes, setMes] = useState("7");
  const [cilindrada, setCilindrada] = useState("1200");
  const [co2, setCo2] = useState("120");
  const [norma, setNorma] = useState("nedc");
  const [voltagem, setVoltagem] = useState("100");
  const a = paraNumero(ano);
  const cat = a > 1900 ? categoriaIuc(a, Number(mes)) : null;
  const r = a > 1900 ? calcularIuc({
    combustivel, ano: a, mes: Number(mes), cilindrada: paraNumero(cilindrada), co2: co2 === "" ? "" : paraNumero(co2), norma, voltagem: paraNumero(voltagem),
  }) : null;
  const linhas = !r || r.motivo ? [] : r.categoria === "A"
    ? [{ rotulo: "Imposto do escalão", valor: r.base }, ...(r.adicional > 0 ? [{ rotulo: "Taxa adicional do gasóleo", valor: r.adicional }] : [])]
    : [
      { rotulo: "Cilindrada", valor: r.taxaCilindrada },
      { rotulo: "Emissões de CO₂", valor: r.taxaCo2 },
      ...(r.adicionalCo2 > 0 ? [{ rotulo: "Adicional de CO₂ (matrícula desde 2017)", valor: r.adicionalCo2 }] : []),
      { rotulo: "Agravamento pela idade do carro", texto: `× ${String(r.coeficiente).replace(".", ",")}` },
      ...(r.adicionalGasoleo > 0 ? [{ rotulo: "Taxa adicional do gasóleo", valor: r.adicionalGasoleo }] : []),
    ];

  return (
    <Simulador resultado={
      !cat ? <Resultado rotulo="IUC por ano" texto="Escreve o ano da matrícula" />
        : r && r.motivo ? <Resultado rotulo="IUC por ano" texto={r.motivo} />
          : r ? <Resultado rotulo="IUC por ano" valor={r.devido} detalhe={<>{(r.devido / 12).toLocaleString("pt-PT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € por mês</>} />
            : <Resultado rotulo="IUC por ano" texto={cat === "B" && combustivel !== "eletrico" ? "Falta a cilindrada ou o CO₂" : combustivel === "eletrico" ? "Falta a voltagem" : "Falta a cilindrada"} />
    }>
      <Opcoes rotulo="Combustível" opcoes={[["gasolina", "Gasolina ou híbrido"], ["gasoleo", "Gasóleo ou híbrido"], ["eletrico", "Elétrico"]]} valor={combustivel} onChange={setCombustivel} />
      <Deslizar rotulo="Ano da 1.ª matrícula" valor={ano} onChange={setAno} min={1981} max={2026} sufixo="" ajuda="Está no livrete e no DUA." />
      {a === 2007 && <Opcoes rotulo="Mês da matrícula" opcoes={[["6", "Antes de julho"], ["7", "Julho ou depois"]]} valor={mes} onChange={setMes} />}
      {combustivel !== "eletrico" && <Deslizar rotulo="Cilindrada" valor={cilindrada} onChange={setCilindrada} min={800} max={4000} sufixo="cm³" />}
      {combustivel === "eletrico" && cat === "A" && <Deslizar rotulo="Voltagem total" valor={voltagem} onChange={setVoltagem} min={12} max={400} sufixo="V" />}
      {combustivel !== "eletrico" && cat === "B" && (
        <>
          <Deslizar rotulo="Emissões de CO₂" valor={co2} onChange={setCo2} min={0} max={300} sufixo="g/km" ajuda="No livrete ou no certificado de conformidade." />
          <Opcoes rotulo="CO₂ medido pela norma" opcoes={[["wltp", "WLTP (novos desde 2020)"], ["nedc", "NEDC (até 2018)"]]} valor={norma} onChange={setNorma} />
        </>
      )}
      {linhas.length > 0 && (
        <Contas linhas={linhas}>
          {r.valor !== r.devido && "Abaixo de 10 € não se paga: a cobrança é de zero, mas continuas a ter de fazer a declaração no Portal das Finanças."}
        </Contas>
      )}
    </Simulador>
  );
}
