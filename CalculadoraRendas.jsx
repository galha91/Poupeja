import { useState } from "react";
import { calcularAtualizacao, COEFICIENTE_2027 } from "./lib/rendas";
import { Contas, Deslizar, Escrever, Resultado, Simulador, eur2 as eur, paraNumero } from "./PecasSimulador";

/*
 * "Quanto sobe a minha renda em 2027?" para a página pública
 * /atualizacao-de-rendas. Tudo no browser; nada é guardado.
 */
const dataPt = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("pt-PT", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function textoCarta(r) {
  const efeito = r.efeito ? dataPt(r.efeito) : "[data do aniversário do contrato]";
  return [
    "Exmo(a). Senhor(a) [nome do inquilino]",
    "",
    "Assunto: atualização da renda para 2027",
    "",
    `Na qualidade de senhorio do imóvel sito em [morada], venho comunicar que, nos termos do artigo 1077.º do Código Civil, vou atualizar a renda com o coeficiente de ${String(COEFICIENTE_2027).replace(".", ",")}, fixado pelo Aviso do INE n.º 24199/2026/2, de 1 de outubro.`,
    "",
    `A renda atual é de ${eur(r.renda)} € e passa a ser de ${eur(r.nova)} € por mês, a partir de ${efeito}, até nova atualização.`,
    "",
    "Com os melhores cumprimentos,",
    "[nome do senhorio], [local], [data]",
    "",
    "Enviar por carta registada com aviso de receção, ou entregar em mão com assinatura do inquilino a confirmar a receção.",
  ].join("\n");
}

export default function CalculadoraRendas() {
  const [renda, setRenda] = useState("750");
  const [inicio, setInicio] = useState("");
  const [copiado, setCopiado] = useState(false);
  const v = paraNumero(renda);
  const r = v > 0 ? calcularAtualizacao({ renda: v, inicio }) : null;
  const copiar = async () => {
    try { await navigator.clipboard.writeText(textoCarta(r)); setCopiado(true); setTimeout(() => setCopiado(false), 2500); } catch {}
  };

  return (
    <Simulador resultado={
      !r ? <Resultado rotulo="Renda máxima em 2027" texto="Escreve a renda de hoje" />
        : r.data === "adiada" ? <Resultado rotulo="Renda em 2027" texto="Fica igual" detalhe={<>Só se atualiza em {r.inicioAno + 1}, ao fim do 1.º ano</>} />
          : <Resultado rotulo="Renda máxima em 2027" valor={r.nova} detalhe={<>Mais {eur(r.aumentoMensal)} € por mês, {eur(r.aumentoAnual)} € por ano</>} />
    }>
      <Deslizar rotulo="Renda mensal de hoje" valor={renda} onChange={setRenda} min={100} max={2500} passo={5} />
      <Escrever rotulo="Início do contrato (opcional)" tipo="date" valor={inicio} onChange={setInicio} />
      {r && (
        <Contas linhas={[]}>
          {r.data === "adiada" && <>Um contrato que começa em {r.inicioAno} só se atualiza ao fim do 1.º ano, em {r.inicioAno + 1}, com o coeficiente desse ano.</>}
          {r.data === "2027" && <>A renda nova só pode valer a partir de <strong style={{ color: "var(--pj-text)" }}>{dataPt(r.efeito)}</strong>. O senhorio tem de enviar a carta até <strong style={{ color: "var(--pj-text)" }}>{dataPt(r.comunicarAte)}</strong>, para o inquilino a receber 30 dias antes.</>}
          {!r.data && <>Com a data de início vês quando a renda nova começa e até quando o senhorio tem de avisar.</>}
          {r.data !== "adiada" && (
            <button type="button" onClick={copiar} className="pj-tap press" style={{ display: "block", width: "100%", minHeight: 50, marginTop: 16, padding: "10px 16px", borderRadius: 14, fontSize: 16, fontWeight: 600, background: "var(--pj-brand)", color: "#fff", border: 0 }}>
              {copiado ? "Carta copiada" : "Copiar carta ao inquilino"}
            </button>
          )}
        </Contas>
      )}
    </Simulador>
  );
}
