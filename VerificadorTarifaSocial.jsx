import { useState } from "react";
import { Check, X } from "lucide-react";
import { PRESTACOES, VALOR_TARIFA, MAX_PESSOAS, verificarTarifaSocial } from "./lib/seoTarifaSocial";
import { Contas, Deslizar, Marca, Opcoes, Resultado, Simulador, eur2, paraNumero } from "./PecasSimulador";

/*
 * "Tenho direito à tarifa social?" para a página pública /tarifa-social.
 * Tudo no browser; nada é guardado nem enviado.
 */
const NOMES = { luz: "Eletricidade", gas: "Gás natural", internet: "Internet" };

function motivo(tipo, r) {
  if (r.tem) {
    if (r.porque === "prestacao") return `Por receberes: ${r.prestacao.toLowerCase()}.`;
    return `O rendimento está abaixo do limite de ${eur2(r.limite)} €.`;
  }
  if (r.porque === "rendimento-acima") return `O rendimento passa o limite de ${eur2(r.limite)} € em ${eur2(r.falta)} €.`;
  if (r.porque === "abono-escalao") return "No gás, o abono só conta se for do 1.º escalão.";
  if (r.porque === "falta-rendimento") return "Sem prestação: indica o rendimento do agregado para vermos.";
  return tipo === "gas" ? "No gás natural só se tem direito através de uma prestação social." : "Sem prestação e sem rendimento indicado.";
}

export default function VerificadorTarifaSocial() {
  const [prestacoes, setPrestacoes] = useState([]);
  const [escalao, setEscalao] = useState("1");
  const [rendimento, setRendimento] = useState("5000");
  const [semRendimento, setSemRendimento] = useState("0");
  const alternar = (id) => setPrestacoes((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const r = verificarTarifaSocial({ prestacoes, escalaoAbono: Number(escalao), rendimento: rendimento === "" ? null : paraNumero(rendimento), semRendimento });
  const tipos = ["luz", "gas", "internet"];
  const quantas = tipos.filter((t) => r[t].tem).length;

  return (
    <Simulador resultado={
      <Resultado rotulo="Tarifa social" texto={quantas === 0 ? "Sem direito, com estes valores" : quantas === 3 ? "Tens direito às três" : `Tens direito a ${quantas} de 3`}
        detalhe={(
          <span className="flex flex-wrap" style={{ columnGap: 16, rowGap: 4 }}>
            {tipos.map((t) => (
              <span key={t} className="flex items-center" style={{ gap: 5, color: r[t].tem ? "#fff" : "#a9cbbd", fontWeight: r[t].tem ? 600 : 400 }}>
                {r[t].tem ? <Check size={17} strokeWidth={3} aria-label="Sim:" /> : <X size={17} aria-label="Não:" />}{NOMES[t]}
              </span>
            ))}
          </span>
        )} />
    }>
      <Deslizar rotulo="Rendimento anual do agregado" valor={rendimento} onChange={setRendimento} min={0} max={30000} passo={100} ajuda="Total do ano, como na declaração de IRS (tu e os dependentes)." />
      <Opcoes rotulo="Pessoas sem rendimentos" opcoes={Array.from({ length: MAX_PESSOAS + 1 }, (_, i) => [String(i), String(i)])} valor={semRendimento} onChange={setSemRendimento} />
      <div role="group" aria-label="Prestações">
        <p style={{ fontSize: 16, fontWeight: 600, color: "var(--pj-text)", marginBottom: 6 }}>Recebes alguma destas prestações?</p>
        {PRESTACOES.map((p) => <Marca key={p.id} sim={prestacoes.includes(p.id)} onChange={() => alternar(p.id)}>{p.nome}</Marca>)}
      </div>
      {prestacoes.includes("abono") && <Opcoes rotulo="Escalão do abono" opcoes={[["1", "1.º escalão"], ["2", "2.º escalão ou acima"]]} valor={escalao} onChange={setEscalao} />}
      <Contas linhas={[]}>
        {tipos.map((t) => (
          <p key={t} style={{ marginBottom: 10 }}>
            <strong style={{ color: "var(--pj-text)" }}>{NOMES[t]}:</strong> {motivo(t, r[t])}
            {r[t].tem && <> {t === "internet" ? `Pagas ${VALOR_TARIFA.internet.preco}.` : `Desconto de ${String(VALOR_TARIFA[t].pct).replace(".", ",")}%.`}</>}
          </p>
        ))}
      </Contas>
    </Simulador>
  );
}
