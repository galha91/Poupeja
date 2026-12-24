import { useEffect, useState } from "react";
import { calcularDevolucao } from "./lib/seoDevolucoes";
import { hojeIso, dataExtenso } from "./lib/datas";
import { Contas, Escrever, Opcoes, Resultado, Simulador } from "./PecasSimulador";

/*
 * "Até quando posso devolver?" para a página pública /devolucoes.
 * Tudo no browser; nada é guardado. O "hoje" só se lê depois de montar,
 * para o HTML estático não depender do dia em que foi gerado.
 */
export default function CalculadoraDevolucao() {
  const [hoje, setHoje] = useState(null);
  const [dataRececao, setDataRececao] = useState("");
  const [onde, setOnde] = useState("online");
  const [informado, setInformado] = useState("sim");
  useEffect(() => { const h = hojeIso(); setHoje(h); setDataRececao(h); }, []);
  const r = hoje && dataRececao ? calcularDevolucao({ dataRececao, onde, informado: informado === "sim" }, hoje) : null;

  return (
    <Simulador resultado={r
      ? <Resultado rotulo={r.aberto ? "Podes desistir até" : "O prazo acabou a"} texto={dataExtenso(r.fim)}
          detalhe={r.aberto ? (r.faltam === 0 ? "Hoje é o último dia: envia o aviso hoje." : `Faltam ${r.faltam} dia${r.faltam !== 1 ? "s" : ""}`) : `Há ${-r.faltam} dia${r.faltam !== -1 ? "s" : ""}`} />
      : <Resultado rotulo="Podes desistir até" texto={dataRececao && hoje ? "A data não pode ser no futuro" : "Escolhe o dia em que recebeste"} />}>
      <Escrever rotulo="Dia em que recebeste" tipo="date" valor={dataRececao} onChange={setDataRececao} />
      <Opcoes rotulo="Onde compraste" opcoes={[["online", "Online, telefone ou catálogo"], ["casa", "Vendedor em casa ou excursão"]]} valor={onde} onChange={setOnde} />
      <Opcoes rotulo="A loja avisou que podias desistir?" opcoes={[["sim", "Sim"], ["nao", "Não"]]} valor={informado} onChange={setInformado} />
      {r && (
        <Contas linhas={[]}>
          {r.aberto ? "Basta enviares o aviso dentro do prazo. Se a encomenda veio separada, conta o dia da última parte." : "Se o produto tem defeito, ainda tens a garantia de 3 anos."}
          {r.alargado && " Como a loja não te informou, o prazo cresceu 12 meses."}
        </Contas>
      )}
    </Simulador>
  );
}
