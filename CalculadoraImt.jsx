import { useState } from "react";
import { calcularImt } from "./lib/imt";
import { Contas, Deslizar, Opcoes, Resultado, Simulador, eur2, paraNumero } from "./PecasSimulador";

/*
 * "Quanto pago de IMT e Imposto do Selo?" para a página pública /imt.
 * Tudo no browser; nada é guardado.
 */
export default function CalculadoraImt() {
  const [valor, setValor] = useState("250000");
  const [destino, setDestino] = useState("hpp");
  const [regiao, setRegiao] = useState("continente");
  const [compradores, setCompradores] = useState("1");
  const [jovens, setJovens] = useState("0");
  const [emprestimo, setEmprestimo] = useState("0");
  const n = Number(compradores);
  const preco = paraNumero(valor);
  const r = preco > 0 ? calcularImt({
    valor: preco, destino, regiao, compradores: n,
    jovens: Math.min(Number(jovens), n), emprestimo: paraNumero(emprestimo),
  }) : null;

  return (
    <Simulador resultado={r
      ? <Resultado rotulo="Pagas em impostos" valor={r.total} partes={[{ rotulo: "IMT", valor: r.imt }, { rotulo: "Selo", valor: r.selo }, { rotulo: "Selo do crédito", valor: r.seloCredito }]}
          detalhe={r.poupancaJovem > 0 ? <>O IMT Jovem poupa-te <strong>{eur2(r.poupancaJovem)} €</strong></> : <>{((r.total / preco) * 100).toLocaleString("pt-PT", { maximumFractionDigits: 1 })}% do preço da casa</>} />
      : <Resultado rotulo="Pagas em impostos" texto="Escreve o preço da casa" />}>
      <Deslizar rotulo="Preço da casa" valor={valor} onChange={setValor} min={50000} max={800000} passo={5000} ajuda="Se o valor patrimonial (VPT) for maior, usa esse." />
      <Opcoes rotulo="Para quê" opcoes={[["hpp", "Para viver"], ["habitacao", "Segunda casa ou arrendar"], ["rustico", "Terreno rústico"], ["outro", "Loja, escritório ou terreno urbano"]]} valor={destino} onChange={setDestino} />
      <Opcoes rotulo="Onde" opcoes={[["continente", "Continente"], ["ilhas", "Açores ou Madeira"]]} valor={regiao} onChange={setRegiao} />
      <Opcoes rotulo="Quem compra" opcoes={[["1", "Uma pessoa"], ["2", "Casal, em partes iguais"]]} valor={compradores} onChange={setCompradores} />
      {destino === "hpp" && <Opcoes rotulo="Até 35 anos e primeira casa" opcoes={[["0", "Não"], ["1", n === 1 ? "Sim" : "Um dos dois"], ...(n === 2 ? [["2", "Os dois"]] : [])]} valor={Math.min(Number(jovens), n)} onChange={setJovens} />}
      <Deslizar rotulo="Crédito à habitação" valor={emprestimo} onChange={setEmprestimo} min={0} max={Math.max(50000, Math.round(preco / 5000) * 5000)} passo={5000} ajuda="Deixa a zero se não pedes crédito." />
      {r && (
        <Contas cores linhas={[{ rotulo: "IMT", valor: r.imt }, { rotulo: "Imposto do Selo da compra (0,8%)", valor: r.selo }, ...(r.seloCredito > 0 ? [{ rotulo: "Imposto do Selo do crédito (0,6%)", valor: r.seloCredito }] : [])]}>
          {r.jovemSemBeneficio && <>Acima de {regiao === "ilhas" ? "826 228" : "660 982"} € o IMT Jovem já não se aplica.</>}
        </Contas>
      )}
    </Simulador>
  );
}
