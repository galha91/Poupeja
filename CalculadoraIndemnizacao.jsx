import { useState } from "react";
import { calcularCompensacao, SIMULADOR_ACT } from "./lib/indemnizacao";
import { estiloLink } from "./PaginasPrecos";
import { Contas, Deslizar, Escrever, Opcoes, Resultado, Simulador, eur2 as eur, paraNumero } from "./PecasSimulador";

/*
 * "Quanto recebo se for despedido?" para a página pública
 * /indemnizacao-despedimento. Tudo no browser; nada é guardado.
 */
const num = (n) => String(Math.round(n * 100) / 100).replace(".", ",");
const duracao = (meses) => {
  const m = Math.floor(meses + 1e-9);
  const a = Math.floor(m / 12);
  const r = m % 12;
  return [a ? `${a} ${a === 1 ? "ano" : "anos"}` : "", r ? `${r} ${r === 1 ? "mês" : "meses"}` : ""].filter(Boolean).join(" e ") || "menos de um mês";
};

export default function CalculadoraIndemnizacao() {
  const [tipo, setTipo] = useState("coletivo");
  const [retribuicao, setRetribuicao] = useState("1500");
  const [inicio, setInicio] = useState("2020-01-01");
  const [fim, setFim] = useState("2026-12-31");
  const r = retribuicao === "" ? null : calcularCompensacao({ tipo, retribuicao: paraNumero(retribuicao), inicio, fim });

  return (
    <Simulador resultado={
      !r ? <Resultado rotulo="Compensação" texto="Escreve o ordenado e as datas do contrato" />
        : r.foraDoAmbito ? <Resultado rotulo="Compensação" texto="Este contrato tem regras antigas" detalhe="Usa o simulador oficial da ACT, em baixo" />
          : r.tipo === "justa-causa" ? <Resultado rotulo="Indemnização, no mínimo" valor={r.minimoLegal} detalhe={<>Pode chegar a <strong>{eur(r.maximoLegal)} €</strong>. Antiguidade: {duracao(r.antiguidadeMeses)}</>} />
            : <Resultado rotulo="Compensação" valor={r.total} detalhe={<>Antiguidade: {duracao(r.antiguidadeMeses)}</>} />
    }>
      <Opcoes rotulo="Como acaba o contrato" opcoes={[["coletivo", "Despedimento coletivo, fim do posto ou inadaptação"], ["termo", "Fim de contrato a termo (decisão da empresa)"], ["justa-causa", "Saio com justa causa (culpa da empresa)"]]} valor={tipo} onChange={setTipo} />
      <Deslizar rotulo="Ordenado base e diuturnidades" valor={retribuicao} onChange={setRetribuicao} min={900} max={5000} passo={10} ajuda="Por mês, sem subsídios." />
      <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
        <Escrever rotulo="Primeiro dia do contrato" tipo="date" valor={inicio} onChange={setInicio} />
        <Escrever rotulo="Último dia do contrato" tipo="date" valor={fim} onChange={setFim} />
      </div>
      {r && (
        <Contas linhas={r.partes ? r.partes.map((p) => ({ rotulo: `${num(p.dias)} dias por ano, ${num(p.meses)} meses`, valor: p.valor })) : []}>
          {r.foraDoAmbito && <p>Contratos a termo anteriores a outubro de 2013 têm regras antigas que esta calculadora não cobre. Usa o <a href={SIMULADOR_ACT} target="_blank" rel="noopener noreferrer" style={estiloLink}>simulador oficial da ACT</a>.</p>}
          {r.tipo === "justa-causa" && <p>O valor exato, entre 15 e 45 dias por ano, depende do ordenado e da gravidade do que a empresa fez. Nunca é menos de três meses.</p>}
          {r.limitado && <p>O total foi limitado a 12 meses de ordenado ({eur(r.teto)} €).</p>}
          {r.subminimo && <p>Subiu para o mínimo de três meses de ordenado.</p>}
          {r.partes && r.retribuicao > r.tetoRetribuicao && <p>O ordenado conta até {eur(r.tetoRetribuicao)} € (20 vezes o salário mínimo) nas parcelas recentes.</p>}
          {!r.foraDoAmbito && <p style={{ marginTop: 8 }}>Valor bruto, sem férias nem subsídios por receber. Confirma no <a href={SIMULADOR_ACT} target="_blank" rel="noopener noreferrer" style={estiloLink}>simulador oficial da ACT</a>.</p>}
        </Contas>
      )}
    </Simulador>
  );
}
