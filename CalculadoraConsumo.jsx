import { useState } from "react";
import { APARELHOS, PRECO_KWH, aparelhoPorId, custoAparelho } from "./lib/consumoEletrico";
import { euros } from "./lib/seoFormato";
import { Contas, Deslizar, Opcoes, Resultado, Simulador, paraNumero } from "./PecasSimulador";

/*
 * "Quanto gasta este aparelho?" para a página pública
 * /consumo-eletrodomesticos. Tudo no browser; nada é guardado.
 */
const texto = (v) => String(v).replace(".", ",");

export default function CalculadoraConsumo() {
  const inicial = APARELHOS[0];
  const [aparelho, setAparelho] = useState(inicial.id);
  const [watts, setWatts] = useState(texto(inicial.watts));
  const [horas, setHoras] = useState(texto(inicial.horasDia));
  const [dias, setDias] = useState(texto(inicial.diasMes));
  const [preco, setPreco] = useState(texto(PRECO_KWH));

  function escolher(id) {
    setAparelho(id);
    const a = aparelhoPorId(id);
    if (!a) return; // "Outro": fica o que lá está
    setWatts(texto(a.watts));
    setHoras(texto(a.horasDia));
    setDias(texto(a.diasMes));
  }

  const precoKwh = paraNumero(preco);
  const r = custoAparelho({ watts: paraNumero(watts), horasDia: paraNumero(horas), diasMes: paraNumero(dias), precoKwh });
  const nota = aparelhoPorId(aparelho)?.nota;
  // Os outros aparelhos com o uso normal, para se perceber se isto é muito ou pouco.
  const lista = APARELHOS.map((a) => ({ id: a.id, nome: a.nome, mes: custoAparelho({ watts: a.watts, horasDia: a.horasDia, diasMes: a.diasMes, precoKwh })?.mes || 0 }));
  const barras = (r ? [...lista.filter((a) => a.id !== aparelho), { id: "teu", nome: aparelhoPorId(aparelho)?.nome || "O teu aparelho", mes: r.mes }] : lista).sort((a, b) => b.mes - a.mes);
  const topo = Math.max(...barras.map((b) => b.mes), 0.01);

  return (
    <Simulador resultado={r
      ? <Resultado rotulo="Custa por mês" valor={r.mes} detalhe={<>{euros(r.ano)} € por ano · {euros(r.porHora)} € por cada hora ligado</>} />
      : <Resultado rotulo="Custa por mês" texto="Confirma a potência e as horas" />}>
      <div>
        <Opcoes fila rotulo="Aparelho" opcoes={[...APARELHOS.map((a) => [a.id, a.nome]), ["outro", "Outro"]]} valor={aparelho} onChange={escolher} />
        {nota && <p style={{ fontSize: 14, color: "var(--pj-text-muted)", marginTop: 10, lineHeight: 1.45 }}>{nota}. Muda os valores se o teu for diferente.</p>}
      </div>
      <Deslizar rotulo="Potência" valor={watts} onChange={(v) => { setWatts(v); setAparelho("outro"); }} min={5} max={3500} passo={5} sufixo="W" />
      <Deslizar rotulo="Horas por dia" valor={horas} onChange={(v) => { setHoras(v); setAparelho("outro"); }} min={0} max={24} passo={0.5} sufixo="h" />
      <Deslizar rotulo="Dias por mês" valor={dias} onChange={(v) => { setDias(v); setAparelho("outro"); }} min={1} max={31} sufixo="dias" />
      <Deslizar rotulo="Preço do kWh" valor={preco} onChange={setPreco} min={0.05} max={0.4} passo={0.005} />
      <Contas linhas={[]}>
        <p style={{ fontSize: 16, fontWeight: 600, color: "var(--pj-text)", marginBottom: 12 }}>Comparado com os outros, por mês</p>
        {barras.map((b) => (
          <div key={b.id} style={{ marginBottom: 12, color: b.id === "teu" ? "var(--pj-brand-ink)" : "var(--pj-text-muted)", fontWeight: b.id === "teu" ? 700 : 400 }}>
            <div className="flex justify-between pj-num" style={{ gap: 12, fontSize: 15, lineHeight: 1.35 }}><span>{b.nome}</span><span style={{ whiteSpace: "nowrap" }}>{euros(b.mes)} €</span></div>
            <div aria-hidden="true" style={{ height: 8, marginTop: 4, borderRadius: 4, background: "var(--pj-subtle)" }}>
              <div className="pj-barra-cheia" style={{ height: 8, borderRadius: 4, width: `${Math.max(1.5, (b.mes / topo) * 100)}%`, background: b.id === "teu" ? "var(--pj-brand)" : "#a9cbbd" }} />
            </div>
          </div>
        ))}
      </Contas>
    </Simulador>
  );
}
