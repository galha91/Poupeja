import { useState } from "react";
import { calcularMaisValia } from "./lib/maisValias";
import { Contas, Deslizar, Escrever, Marca, Opcoes, Resultado, Simulador, eur2 as eur, paraNumero } from "./PecasSimulador";

/*
 * "Quanto pago de mais-valias na venda da casa?" para a página pública
 * /mais-valias. Tudo no browser; nada é guardado.
 */
const estiloGrelha = { gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" };
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const OPCOES_MES = MESES.map((m, i) => [i + 1, m]);

export default function CalculadoraMaisValias() {
  const [venda, setVenda] = useState("300000");
  const [compra, setCompra] = useState("150000");
  const [ano, setAno] = useState("2008");
  const [mesCompra, setMesCompra] = useState(1);
  const [mesVenda, setMesVenda] = useState(12);
  const [dCompra, setDCompra] = useState("");
  const [obras, setObras] = useState("");
  const [dVenda, setDVenda] = useState("");
  const [propria, setPropria] = useState(false);
  const [tipo, setTipo] = useState("hpp");
  const [reinvestido, setReinvestido] = useState("0");
  const [divida, setDivida] = useState("");
  const [outros, setOutros] = useState("");
  const n = paraNumero;
  const r = n(venda) > 0 && n(compra) > 0 && n(ano) > 0 ? calcularMaisValia({
    venda: n(venda), compra: n(compra), anoCompra: n(ano), mesCompra: Number(mesCompra), mesVenda: Number(mesVenda),
    despesasCompra: n(dCompra), obras: n(obras), despesasVenda: n(dVenda),
    habitacaoPropria: propria, reinvestimento: tipo, reinvestido: n(reinvestido), divida: n(divida), outrosRendimentos: n(outros),
  }) : null;
  const paga = r && !r.naoSujeito && r.maisValia > 0;

  return (
    <Simulador resultado={
      !r ? <Resultado rotulo="IRS estimado da venda" texto="Escreve os preços e o ano da compra" />
        : r.naoSujeito ? <Resultado rotulo="IRS estimado da venda" texto="Não pagas mais-valias" detalhe="Casa comprada antes de 1989. Declaras a venda na mesma." />
          : !paga ? <Resultado rotulo="IRS estimado da venda" texto="Não pagas imposto" detalhe={<>Com a correção e as despesas, a venda dá {eur(r.maisValia)} €. Declaras na mesma.</>} />
            : <Resultado rotulo="IRS estimado da venda" valor={r.imposto} partes={[{ rotulo: "Fica", valor: Math.max(0, n(venda) - r.imposto) }, { rotulo: "IRS", valor: r.imposto }]} detalhe={<>{((r.imposto / n(venda)) * 100).toLocaleString("pt-PT", { maximumFractionDigits: 1 })}% do preço da venda</>} />
    }>
      <Deslizar rotulo="Vendes por" valor={venda} onChange={setVenda} min={20000} max={1000000} passo={5000} />
      <Deslizar rotulo="Compraste por" valor={compra} onChange={setCompra} min={5000} max={800000} passo={5000} />
      <Deslizar rotulo="Ano da compra" valor={ano} onChange={setAno} min={1980} max={2026} sufixo="" />
      <Opcoes fila rotulo="Mês da compra" opcoes={OPCOES_MES} valor={mesCompra} onChange={setMesCompra} />
      <Opcoes fila rotulo="Mês da venda (em 2026)" opcoes={OPCOES_MES} valor={mesVenda} onChange={setMesVenda} />
      <div className="grid gap-4" style={estiloGrelha}>
        <Escrever rotulo="IMT, selo e escritura da compra (€)" valor={dCompra} onChange={setDCompra} placeholder="opcional" />
        <Escrever rotulo="Obras dos últimos 12 anos (€)" valor={obras} onChange={setObras} placeholder="opcional" />
        <Escrever rotulo="Comissão e despesas da venda (€)" valor={dVenda} onChange={setDVenda} placeholder="opcional" />
        <Escrever rotulo="Outros rendimentos brutos no ano (€)" valor={outros} onChange={setOutros} placeholder="para o escalão" />
      </div>
      <Marca sim={propria} onChange={setPropria}>Esta casa era a minha habitação própria e permanente nos últimos 12 meses</Marca>
      <Deslizar rotulo="Quanto reinvestes" valor={reinvestido} onChange={setReinvestido} min={0} max={Math.max(20000, Math.round(n(venda) / 5000) * 5000)} passo={5000} />
      {n(reinvestido) > 0 && <Opcoes rotulo="Onde reinvestes" opcoes={[["hpp", "Outra casa para viver"], ["arrendamento", "Casa para arrendamento acessível"], ["poupanca", "Seguro ou PPR (65 anos ou reformado)"]]} valor={tipo} onChange={setTipo} />}
      <Escrever rotulo="Crédito da casa ainda em dívida (€)" valor={divida} onChange={setDivida} placeholder="opcional" />
      {paga && (
        <Contas linhas={[
          { rotulo: "Compra corrigida pela inflação", valor: r.aquisicaoCorrigida },
          ...(r.despesas > 0 ? [{ rotulo: "Despesas e obras", valor: r.despesas }] : []),
          { rotulo: "Mais-valia", valor: r.maisValia },
          { rotulo: "Entra no IRS (50%)", valor: r.entraNoIrs },
          ...(r.excluido > 0 ? [{ rotulo: "Excluído pelo reinvestimento", valor: r.excluido }] : []),
          { rotulo: "Rendimento tributável", valor: r.tributavel },
        ]}>
          {r.coeficiente > 1 && <p>Coeficiente de correção: {String(r.coeficiente).replace(".", ",")}. Só conta com mais de 24 meses entre a compra e a venda.</p>}
          {!r.elegivelReinvestimento && n(reinvestido) > 0 && <p style={{ marginTop: 8, color: "var(--pj-text)" }}>Para reinvestir numa casa ou num seguro tinha de ser a tua habitação própria e permanente nos últimos 12 meses.</p>}
          {r.elegivelReinvestimento && r.fracaoExcluida < 1 && <p style={{ marginTop: 8 }}>Para não pagar nada tens de reinvestir {eur(r.aReinvestir)} €, o valor da venda sem a dívida do crédito.</p>}
        </Contas>
      )}
    </Simulador>
  );
}
