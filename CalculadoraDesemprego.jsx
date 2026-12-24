import { useState } from "react";
import { valorSubsidio, duracaoSubsidio } from "./lib/desemprego";
import { Contas, Deslizar, Marca, Opcoes, Resultado, Simulador, eur2, paraNumero } from "./PecasSimulador";

/*
 * "Quanto recebo de subsídio de desemprego e durante quanto tempo?" para
 * a página pública /subsidio-desemprego. Tudo no browser.
 */
const eur0 = (v) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0 });
const SITUACOES = [["nao-casado", "Solteiro, divorciado ou viúvo"], ["casado-dois", "Casado, dois ordenados"], ["casado-unico", "Casado, um ordenado"]];
const DEPENDENTES = [0, 1, 2, 3, 4, 5].map((n) => [String(n), n === 5 ? "5 ou mais" : String(n)]);

export default function CalculadoraDesemprego() {
  const [salario, setSalario] = useState("1200");
  const [situacao, setSituacao] = useState("nao-casado");
  const [dependentes, setDependentes] = useState("0");
  const [acrescimo, setAcrescimo] = useState(false);
  const [idade, setIdade] = useState("35");
  const [meses, setMeses] = useState("24");
  const [anos20, setAnos20] = useState("5");
  const s = paraNumero(salario), i = paraNumero(idade);
  const rr = s > 0 ? Math.round((s * 14) / 12 * 100) / 100 : 0;
  const v = rr ? valorSubsidio({ rr, situacao, dependentes: Number(dependentes), acrescimo }) : null;
  const d = i > 0 ? duracaoSubsidio({ idade: i, meses: Number(meses), anos20: Number(anos20) }) : null;
  const semDireito = i > 0 && !d;

  return (
    <Simulador resultado={
      !v ? <Resultado rotulo="Recebes por mês" texto="Escreve o salário bruto" />
        : semDireito ? <Resultado rotulo="Subsídio de desemprego" texto="Ainda não tens direito" detalhe="São precisos 12 meses de descontos nos últimos 24" />
          : <Resultado rotulo="Recebes por mês" valor={v.valor} detalhe={d ? <>Durante <strong>{d.dias} dias</strong>, cerca de {String(d.meses).replace(".", ",")} meses</> : "Escreve a idade para veres durante quanto tempo"} />
    }>
      <Deslizar rotulo="Salário bruto mensal" valor={salario} onChange={setSalario} min={900} max={5000} passo={10} />
      <Deslizar rotulo="Idade" valor={idade} onChange={setIdade} min={16} max={67} sufixo="anos" />
      <Opcoes rotulo="Meses de descontos" opcoes={[["6", "Menos de 12"], ["12", "12 a 14"], ["15", "15 a 23"], ["24", "24 ou mais"]]} valor={meses} onChange={setMeses} />
      <Opcoes rotulo="Anos de descontos nos últimos 20" opcoes={[["0", "Menos de 5"], ["5", "5 a 9"], ["10", "10 a 14"], ["15", "15 a 19"], ["20", "20"]]} valor={anos20} onChange={setAnos20} />
      <Opcoes rotulo="Situação (para o IRS)" opcoes={SITUACOES} valor={situacao} onChange={setSituacao} />
      <Opcoes rotulo="Dependentes" opcoes={DEPENDENTES} valor={dependentes} onChange={setDependentes} />
      <Marca sim={acrescimo} onChange={setAcrescimo}>O cônjuge também está desempregado e há filhos a cargo, ou sou o único responsável pelos filhos (+10%)</Marca>
      {v && (semDireito
        ? <Contas linhas={[]}><strong style={{ color: "var(--pj-text)" }}>Com menos de 12 meses de descontos nos últimos 24 não há subsídio de desemprego.</strong> Podes ter direito ao subsídio social de desemprego.</Contas>
        : (
          <Contas linhas={[
            ...(d ? [{ rotulo: "No total, cerca de", texto: `${eur0((v.valor * d.dias) / 30)} €` }] : []),
            ...(d?.extra ? [{ rotulo: "Dias a mais pelos anos de descontos", texto: String(d.extra) }] : []),
            { rotulo: "Remuneração de referência", valor: v.rr },
            { rotulo: "65% da referência", valor: v.bruto },
          ]}>
            A referência é o salário com subsídios a dividir por 12. Aplica-se o limite: {v.limite}.{acrescimo && " Já com o acréscimo de 10%."}
          </Contas>
        ))}
    </Simulador>
  );
}
