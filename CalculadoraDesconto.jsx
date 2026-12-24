import { useState } from "react";
import { verificarDesconto } from "./lib/seoBlackFriday";
import { euros } from "./lib/seoFormato";
import { Contas, Deslizar, Resultado, Simulador, paraNumero } from "./PecasSimulador";

/*
 * "Este desconto é verdadeiro?" para a página pública /black-friday.
 * Tudo no browser; nada é guardado.
 */
const TITULO = {
  real: "O desconto bate certo",
  inflacionado: "O desconto é menor do que dizem",
  falso: "Não há desconto nenhum",
  "sem-desconto": "O preço riscado não é mais alto",
};

export default function CalculadoraDesconto() {
  const [agora, setAgora] = useState("79");
  const [riscado, setRiscado] = useState("129");
  const [minimo, setMinimo] = useState("89");
  const numero = (t) => (String(t).trim() === "" ? null : paraNumero(t));
  const r = verificarDesconto({ agora: numero(agora), riscado: numero(riscado), minimo30: numero(minimo) });
  const teto = Math.max(100, Math.ceil((paraNumero(riscado) * 1.5) / 50) * 50);

  return (
    <Simulador resultado={r
      ? <Resultado rotulo={TITULO[r.estado]} valor={r.real} casas={0} sufixo="% de desconto" detalhe={r.estado === "sem-desconto" ? "O riscado tem de ser mais alto do que o preço de agora" : <>Anunciam {r.anunciado}%</>} />
      : <Resultado rotulo="Desconto real" texto="Escreve o preço de agora e o riscado" />}>
      <Deslizar rotulo="Preço com desconto" valor={agora} onChange={setAgora} min={0} max={teto} />
      <Deslizar rotulo="Preço riscado («antes»)" valor={riscado} onChange={setRiscado} min={0} max={Math.max(500, paraNumero(riscado))} />
      <Deslizar rotulo="Mais barato que viste" valor={minimo} onChange={setMinimo} min={0} max={teto} ajuda="Opcional: apaga se não sabes. Na mesma loja, nos últimos 30 dias." />
      {r && (
        <Contas linhas={[]}>
          {r.estado === "real" && `Poupas ${euros(r.poupancaReal)} €. Confirma que o riscado é mesmo o preço mais baixo dos últimos 30 dias: é o que a lei exige.`}
          {r.estado === "inflacionado" && `Anunciam ${r.anunciado}%, mas como já esteve a ${euros(r.referencia)} €, o desconto real é de ${r.real}% (${euros(r.poupancaReal)} €). Pela lei, o preço riscado devia ser ${euros(r.referencia)} €.`}
          {r.estado === "falso" && `Anunciam ${r.anunciado}%, mas já esteve a ${euros(r.referencia)} €, o mesmo ou menos do que agora. Podes reclamar no Livro de Reclamações.`}
          {r.estado === "sem-desconto" && "Confirma os preços: o riscado tem de ser mais alto do que o preço com desconto."}
        </Contas>
      )}
    </Simulador>
  );
}
