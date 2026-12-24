import { useState } from "react";
import { calcularRecibosVerdes } from "./lib/recibosVerdes";
import { Contas, Deslizar, Marca, Opcoes, Resultado, Simulador, eur2, paraNumero } from "./PecasSimulador";

/*
 * "Quanto me sobra dos recibos verdes?" para a página pública
 * /recibos-verdes. Tudo no browser; nada é guardado.
 */
export default function CalculadoraRecibos() {
  const [mensal, setMensal] = useState("2000");
  const [tipo, setTipo] = useState("profissional");
  const [inicio, setInicio] = useState("0");
  const [retem, setRetem] = useState(true);
  const m = paraNumero(mensal);
  const r = m > 0 ? calcularRecibosVerdes({ mensal: m, tipo, inicio: Number(inicio), retem }) : null;

  return (
    <Simulador resultado={r
      ? <Resultado rotulo="Sobra-te por mês, em média" valor={r.liquidoMes} detalhe={<>Guarda <strong>{eur2(r.guardarMes)} €</strong> por mês para impostos</>}
          partes={[{ rotulo: "Sobra", valor: r.liquidoMes }, { rotulo: "SS", valor: r.ssMes }, { rotulo: "IRS", valor: r.irsMes }]} />
      : <Resultado rotulo="Sobra-te por mês, em média" texto="Escreve quanto faturas por mês" />}>
      <Deslizar rotulo="Faturas por mês, sem IVA" valor={mensal} onChange={setMensal} min={200} max={6000} passo={50} />
      <Opcoes rotulo="Tipo de atividade" opcoes={[["profissional", "Profissão da lista do art. 151.º"], ["servicos", "Outros serviços"]]} valor={tipo} onChange={setTipo} />
      <Opcoes rotulo="Atividade aberta" opcoes={[["1", "Este ano"], ["2", "No 2.º ano"], ["0", "Há mais de 2 anos"]]} valor={inicio} onChange={setInicio} />
      <Marca sim={retem} onChange={setRetem}>Os clientes são empresas e retêm IRS na fonte</Marca>
      {r && (
        <Contas cores linhas={[{ rotulo: "Fica para ti", valor: r.liquidoMes }, { rotulo: "Segurança Social", valor: r.ssMes }, { rotulo: "IRS (estimativa)", valor: r.irsMes }]}>
          <p>Para impostos vão {String(r.percentagem).replace(".", ",")}% do que faturas.{Number(inicio) === 1 && " No 1.º ano não pagas Segurança Social."}</p>
          {retem && <p style={{ marginTop: 8 }}>Os clientes já retêm {eur2(r.retidoMes)} € por mês de IRS. {r.acerto > 0 ? `No fim do ano pagas mais ${eur2(r.acerto)} €.` : `No fim do ano recebes de volta cerca de ${eur2(-r.acerto)} €.`}</p>}
          <p style={{ marginTop: 8 }}>
            {r.iva > 0
              ? `Acima de 15 000 € por ano cobras IVA de 23%: na fatura de ${eur2(m)} € somas ${eur2(m * 0.23)} € que entregas ao Estado.`
              : "Até 15 000 € por ano podes ficar isento de IVA."}
          </p>
        </Contas>
      )}
    </Simulador>
  );
}
