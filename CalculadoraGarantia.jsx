import { useEffect, useState } from "react";
import { calcularGarantia, MAX_REPARACOES } from "./lib/seoGarantias";
import { hojeIso, dataExtenso } from "./lib/datas";
import { Contas, Escrever, Opcoes, Resultado, Simulador } from "./PecasSimulador";

/*
 * "Até quando vai a minha garantia?" para a página pública /garantias.
 * Tudo no browser; nada é guardado nem enviado. O "hoje" só se lê depois
 * de montar, para o HTML estático não depender do dia em que foi gerado.
 */
export default function CalculadoraGarantia() {
  const [hoje, setHoje] = useState(null);
  const [dataCompra, setDataCompra] = useState("");
  const [estado, setEstado] = useState("novo");
  const [reparacoes, setReparacoes] = useState("0");
  useEffect(() => { const h = hojeIso(); setHoje(h); setDataCompra(h); }, []);
  const r = hoje && dataCompra ? calcularGarantia({ dataCompra, estado, reparacoes }, hoje) : null;

  return (
    <Simulador resultado={r
      ? <Resultado rotulo={r.valida ? "A garantia vai até" : "A garantia acabou a"} texto={dataExtenso(r.fim)}
          detalhe={<>{r.valida ? `Faltam ${r.dias} dia${r.dias !== 1 ? "s" : ""}` : `Há ${-r.dias} dia${r.dias !== -1 ? "s" : ""}`} · {r.meses} meses de garantia{r.reparacoes > 0 ? `, com ${r.reparacoes * 6} a mais pelas reparações` : ""}</>} />
      : <Resultado rotulo="A garantia vai até" texto={dataCompra && hoje ? "A data não pode ser no futuro" : "Escolhe a data da compra"} />}>
      <Escrever rotulo="Data da compra (entrega)" tipo="date" valor={dataCompra} onChange={setDataCompra} />
      <Opcoes rotulo="O produto era" opcoes={[["novo", "Novo ou recondicionado"], ["usado", "Usado"], ["usado-18", "Usado, com garantia reduzida por escrito"]]} valor={estado} onChange={setEstado} />
      <Opcoes rotulo="Reparações já feitas" opcoes={Array.from({ length: MAX_REPARACOES + 1 }, (_, i) => [String(i), i === MAX_REPARACOES ? `${i} ou mais` : String(i)])} valor={reparacoes} onChange={setReparacoes} />
      {r && (
        <Contas linhas={[]}>
          <ul style={{ fontSize: 15, color: "var(--pj-text-muted)", lineHeight: 1.7, paddingLeft: 18, listStyle: "disc" }}>
              {r.antigo && <li>Compra anterior a 2022: aplica-se o regime antigo, de 2 anos.</li>}
              {r.rejeicao && <li><strong style={{ color: "var(--pj-text)" }}>Ainda estás no 1.º mês</strong> (até {dataExtenso(r.fimRejeicao)}): se tem defeito, podes pedir logo outro igual ou o dinheiro de volta.</li>}
              {r.valida && (r.presuncao
                ? <li>Até {dataExtenso(r.fimPresuncao)}, um defeito presume-se de origem: é a loja que tem de provar o contrário.</li>
                : <li>Desde {dataExtenso(r.fimPresuncao)} és tu que tens de mostrar que o defeito é de origem (um relatório técnico ajuda).</li>)}
              {!r.valida && <li>A garantia comercial (da marca ou da loja) pode ser mais longa: vê o certificado.</li>}
            </ul>
        </Contas>
      )}
    </Simulador>
  );
}
