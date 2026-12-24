import { useState } from "react";
import { salarioLiquido } from "./lib/salario";
import { evento } from "./lib/analytics";
import { Contas, Deslizar, Marca, Opcoes, Resultado, Seguinte, Simulador, paraNumero } from "./PecasSimulador";

/*
 * Bruto → líquido para a página pública /salario-liquido. Mostra o mês;
 * o "vou receber ou pagar IRS?" fica no simulador da app, que abre com o
 * rendimento anual e o IRS retido já escritos (chave poupeja_irs).
 */
const eur0 = (v) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0 });
const SITUACOES = [["nao-casado", "Solteiro, divorciado ou viúvo"], ["casado-dois", "Casado, dois ordenados"], ["casado-unico", "Casado, um ordenado"]];
const DEPENDENTES = [0, 1, 2, 3, 4, 5].map((n) => [String(n), n === 5 ? "5 ou mais" : String(n)]);

function abrirSimulador(r, situacao, dependentes) {
  try {
    const atual = JSON.parse(localStorage.getItem("poupeja_irs") || "{}");
    localStorage.setItem("poupeja_irs", JSON.stringify({
      ...atual,
      rendimento: String(Math.round(r.bruto * 14)),
      retido: String(Math.round(r.irs * 14)),
      estadoCivil: situacao === "nao-casado" ? "solteiro" : "casado",
      dependentes: String(dependentes),
    }));
  } catch {}
  evento("abrir_poupeja", { origem: "seo", tipo: "salario", transport_type: "beacon" });
}

export default function CalculadoraSalario() {
  const [bruto, setBruto] = useState("1500");
  const [situacao, setSituacao] = useState("nao-casado");
  const [dependentes, setDependentes] = useState("0");
  const [irsJovem, setIrsJovem] = useState("0");
  const [deficiencia, setDeficiencia] = useState(false);
  const r = salarioLiquido(paraNumero(bruto), { situacao, dependentes: Number(dependentes), irsJovemAno: Number(irsJovem), deficiencia });

  return (
    <Simulador resultado={r
      ? <Resultado rotulo="Recebes por mês" valor={r.liquido} detalhe={<>De cada 100 € ficas com {eur0((r.liquido / r.bruto) * 100)} €</>}
          partes={[{ rotulo: "Líquido", valor: r.liquido }, { rotulo: "SS", valor: r.ss }, { rotulo: "IRS", valor: r.irs }]} />
      : <Resultado rotulo="Recebes por mês" texto="Escreve o salário bruto do contrato" />}>
      <Deslizar rotulo="Salário bruto" valor={bruto} onChange={setBruto} min={900} max={5000} passo={10} />
      <Opcoes rotulo="Situação" opcoes={SITUACOES} valor={situacao} onChange={setSituacao} />
      <Opcoes rotulo="Dependentes" opcoes={DEPENDENTES} valor={dependentes} onChange={setDependentes} />
      <Opcoes rotulo="IRS Jovem (até 35 anos)" opcoes={[["0", "Não"], ["1", "1.º ano: 100% isento"], ["2", "2.º ao 4.º: 75%"], ["5", "5.º ao 7.º: 50%"], ["8", "8.º ao 10.º: 25%"]]} valor={irsJovem} onChange={setIrsJovem} />
      <Marca sim={deficiencia} onChange={setDeficiencia}>Tenho incapacidade igual ou superior a 60%</Marca>
      {r && (
        <>
          <Contas cores linhas={[
            { rotulo: "Fica para ti", valor: r.liquido },
            { rotulo: "Segurança Social (11%)", valor: r.ss },
            { rotulo: `Retenção de IRS (tabela ${r.tabela}${irsJovem !== "0" ? ", IRS Jovem" : ""})`, valor: r.irs },
          ]}>
            Por ano, com subsídios de férias e de Natal: cerca de <strong style={{ color: "var(--pj-text)" }}>{eur0(r.liquido * 14)} €</strong> líquidos.
          </Contas>
          <Seguinte href="/?atalho=irs" onClick={() => abrirSimulador(r, situacao, dependentes)} nota="O simulador abre com o teu rendimento anual e o IRS retido já preenchidos. Grátis, sem conta.">Vais receber ou pagar IRS? Vê na app</Seguinte>
        </>
      )}
    </Simulador>
  );
}
