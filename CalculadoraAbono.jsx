import { useState } from "react";
import { calcularAbono } from "./lib/abono";
import { Contas, Deslizar, Marca, Opcoes, Resultado, Simulador, eur2, paraNumero } from "./PecasSimulador";

/*
 * "Quanto recebo de abono?" para a página pública /abono-de-familia.
 * Tudo no browser; nada é guardado.
 */
const IDADES = { ate3: "Até 3 anos", de3a6: "3 a 6 anos", mais6: "Mais de 6 anos" };

export default function CalculadoraAbono() {
  const [rendimento, setRendimento] = useState("18000");
  const [ano, setAno] = useState("2025");
  const [idades, setIdades] = useState(["mais6"]);
  const [monoparental, setMonoparental] = useState(false);
  const mudarIdade = (i, v) => setIdades((l) => l.map((x, j) => (j === i ? v : x)));
  const mudarNumero = (n) => setIdades((l) => Array.from({ length: n }, (_, i) => l[i] || "mais6"));
  const r = rendimento === "" ? null : calcularAbono({ rendimentoAnual: paraNumero(rendimento), idades, monoparental, anoRendimentos: Number(ano) });

  return (
    <Simulador resultado={
      !r ? <Resultado rotulo="Recebes por mês" texto="Escreve o rendimento da casa" />
        : r.escalao === 5 ? <Resultado rotulo="5.º escalão" texto="Sem direito a abono" detalhe={<>Rendimento de referência: {eur2(r.referencia)} €, acima do limite do 4.º escalão</>} />
          : <Resultado rotulo={`${r.escalao}.º escalão · recebes por mês`} valor={r.total} partes={r.criancas.length > 1 ? r.criancas.map((c, i) => ({ rotulo: String(i), valor: c.valor })) : null} detalhe={<>{eur2(r.total * 12)} € em 12 meses</>} />
    }>
      <Deslizar rotulo="Rendimento bruto anual da casa" valor={rendimento} onChange={setRendimento} min={0} max={80000} passo={500} ajuda="De todos os que vivem em casa, num ano inteiro." />
      <Opcoes rotulo="Filhos com direito a abono" opcoes={[1, 2, 3, 4, 5, 6].map((n) => [n, String(n)])} valor={idades.length} onChange={(n) => mudarNumero(Number(n))} />
      {idades.map((idade, i) => <Opcoes key={i} rotulo={idades.length === 1 ? "Idade" : `Idade do ${i + 1}.º filho`} opcoes={Object.entries(IDADES)} valor={idade} onChange={(v) => mudarIdade(i, v)} />)}
      <Opcoes rotulo="O pedido" opcoes={[["2025", "Novo em 2026 (rendimentos de 2025)"], ["2024", "Já recebo (rendimentos de 2024)"]]} valor={ano} onChange={setAno} />
      <Marca sim={monoparental} onChange={setMonoparental}>Família monoparental (só uma pessoa responsável)</Marca>
      {r && r.escalao < 5 && (
        <Contas linhas={r.criancas.map((c, i) => ({ rotulo: `${i + 1}.º filho (${IDADES[c.idade].toLowerCase()})`, valor: c.valor }))}>
          Rendimento de referência: {eur2(r.referencia)} € (o rendimento a dividir pelo número de filhos com abono mais um).
          {r.escalao === 4 && r.criancas.some((c) => c.idade === "mais6") && " No 4.º escalão o abono acaba aos 6 anos."}
        </Contas>
      )}
    </Simulador>
  );
}
