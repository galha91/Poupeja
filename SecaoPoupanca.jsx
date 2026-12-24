import { useState, useEffect } from "react";
import { ExternalLink, Gift, Landmark, ListChecks, Receipt, Share2, Zap } from "lucide-react";
import DesafiosMensais from "./DesafiosMensais";
import MetaPoupanca from "./MetaPoupanca";
import PoupancaListas from "./PoupancaListas";
import Mealheiro from "./Mealheiro";
import ValorVivo from "./ValorVivo";
import { Painel, NUMERO_PAINEL, BotaoPainel } from "./UiSimples";
import { partilharPoupanca } from "./lib/partilhar";
import { eur } from "./lib/formato";

/*
 * Maiúscula só na primeira letra. O CSS `capitalize` punha maiúscula em
 * TODAS as palavras e os meses saíam "Setembro De 2026" — em português
 * escreve-se "Setembro de 2026".
 */
function cap(texto) {
  if (!texto) return texto;
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/*
 * A poupança por mês, dentro do bloco verde: tocar num mês muda o número
 * grande; tocar outra vez volta ao total.
 */
function Meses({ meses, max, escolhido, onEscolher }) {
  return (
    <div className="flex items-end" role="group" aria-label="Poupança por mês" style={{ gap: 5, height: 128, marginTop: 18 }}>
      {meses.map((m) => {
        const sim = escolhido?.k === m.k;
        return (
          <button key={m.k} type="button" aria-pressed={sim} aria-label={`${cap(m.labelLong)}: ${eur(m.v, 2)} €`} onClick={() => onEscolher(sim ? null : m)} className="pj-tap flex flex-col justify-end"
            style={{ flex: 1, minWidth: 0, height: "100%", padding: 0, border: 0, background: "none" }}>
            <span aria-hidden="true" className="pj-sobe" style={{ display: "block", height: m.v > 0 ? `${Math.max(10, (m.v / max) * 100)}%` : 5, borderRadius: "8px 8px 3px 3px", background: sim ? "var(--pj-acao)" : m.v > 0 ? "#8fc4ae" : "rgba(255,255,255,0.2)", transition: "background-color 200ms ease" }} />
            <span aria-hidden="true" className="truncate" style={{ flex: "none", width: "100%", marginTop: 7, fontSize: 13, fontWeight: sim ? 700 : 500, color: sim ? "#fff" : "#dcebe4", textAlign: "center" }}>{m.label.replace(".", "").slice(0, meses.length > 6 ? 1 : 3)}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ─── Converter convidado em conta — updateUser mantém o user_id, zero migração ─── */

/* ─── Convite a instalar — leva à página /instalar (ou instala já no Android) ─── */

export default function SecaoPoupanca({ setTab, retrato, onAbrirRetrato }) {
  const [dados, setDados] = useState(null);
  const [feedbackPartilha, setFeedbackPartilha] = useState("");
  const [barSelecionada, setBarSelecionada] = useState(null);
  const [mostrar12, setMostrar12] = useState(false);

  async function partilhar() {
    if (!dados) return;
    const valor = dados.totalMes > 0 ? dados.totalMes : dados.totalGeral;
    const periodo = dados.totalMes > 0 ? "este mês" : "até hoje";
    const r = await partilharPoupanca(valor, periodo);
    if (r === "copiado") {
      setFeedbackPartilha("Copiado ✓");
      setTimeout(() => setFeedbackPartilha(""), 2500);
    }
  }

  useEffect(() => {
    try {
      const taloes = JSON.parse(localStorage.getItem("poupeja_taloes") || "[]");
      const compras = taloes.filter(t => t.tipo === "compra" && t.valorPoupado != null);
      const agora = new Date();
      const mesAtual = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}`;
      const mesAnterior = (() => {
        const d = new Date(agora.getFullYear(), agora.getMonth() - 1, 1);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      })();

      // Agrupar por mês (últimos 12 meses)
      const porMes = {};
      for (let i = 11; i >= 0; i--) {
        const d = new Date(agora.getFullYear(), agora.getMonth() - i, 1);
        const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        porMes[k] = 0;
      }
      compras.forEach(t => {
        const data = t.dataCompra || t.criadoEm?.slice(0, 7) || mesAtual;
        const k = data.slice(0, 7);
        if (k in porMes) porMes[k] += t.valorPoupado;
      });

      const meses12 = Object.entries(porMes).map(([k, v]) => ({
        k, v,
        label: new Date(k + "-01").toLocaleDateString("pt-PT", { month: "short" }),
        labelLong: new Date(k + "-01").toLocaleDateString("pt-PT", { month: "long", year: "numeric" }),
      }));

      const totalMes    = porMes[mesAtual] || 0;
      const totalAnterior = porMes[mesAnterior] || 0;
      const totalGeral  = compras.reduce((acc, t) => acc + (t.valorPoupado || 0), 0);
      const mesesComValor = meses12.filter(m => m.v > 0);
      const melhorMes   = mesesComValor.length ? mesesComValor.reduce((a, b) => b.v > a.v ? b : a) : null;
      const mediaMensal = mesesComValor.length ? totalGeral / mesesComValor.length : 0;
      /*
       * Dizia "+343% vs. o mês passado" — de €5,10 para €22,60. A conta
       * está certa e não diz nada: uma percentagem sobre uma base de dois
       * talões dispara para números absurdos, e a poupança já é uma
       * razão, pelo que isto era uma razão de razões. O Início passou a
       * dizer "+€17,50 face a agosto"; a mesma comparação escrevia-se
       * aqui de outra maneira. A unidade nativa deste produto é o euro.
       */
      const tendencia   = totalMes - totalAnterior;
      const nomeMesAnterior = new Date(mesAnterior + "-01").toLocaleDateString("pt-PT", { month: "long" });
      const maxBar = Math.max(...meses12.map(m => m.v), 0.01);

      setDados({ meses12, totalMes, totalGeral, count: compras.length, maxBar, melhorMes, mediaMensal, tendencia, totalAnterior, nomeMesAnterior });
    } catch {}
  }, []);

  /*
   * Quem ainda não guardou nenhum talão via aqui "€0,00" a 64px e, por
   * baixo, quatro convites seguidos para o mesmo talão, uma meta, um
   * histórico vazio, oito conquistas trancadas e um desafio a 0%. Para
   * essa pessoa fica um convite só (no sítio do número) e o atalho da
   * lista; o resto aparece com o primeiro talão. `carregado` evita que
   * quem já tem talões veja o ecrã de quem começa durante um instante.
   */
  const carregado = !!dados;
  const novo = carregado && dados.totalGeral === 0;
  const mesesVisiveis = dados ? (mostrar12 ? dados.meses12 : dados.meses12.slice(6)) : [];

  const mostrado = barSelecionada || (dados ? { v: dados.totalGeral } : null);
  const LINHA = { gap: 14, minHeight: 74, padding: "12px 16px", borderRadius: 20, background: "var(--pj-card)", border: "1px solid var(--pj-border)", color: "var(--pj-text)" };

  return (
    <div className="pb-28 pt-4">
      <div className="mx-4 mb-5" style={{ minHeight: 300 }}>
        {novo && (
          <Painel>
            <div className="flex items-end justify-between" style={{ gap: 8 }}>
              <p className="font-display" style={{ flex: 1, margin: 0, fontSize: 30, fontWeight: 600, lineHeight: 1.08, letterSpacing: "-0.025em" }}>O mealheiro enche com o teu próximo talão.</p>
              <Mealheiro tamanho={104} />
            </div>
            <p style={{ margin: "14px 0 20px", fontSize: 16, lineHeight: 1.45, color: "#dcebe4" }}>Tira uma foto. Lemos quanto pagaste a menos em promoções e cartão, e somamos aqui mês a mês.</p>
            <BotaoPainel onClick={() => setTab("taloes")}><Receipt size={19} aria-hidden="true" /> Guardar o primeiro talão</BotaoPainel>
          </Painel>
        )}
        {carregado && !novo && (
          <Painel>
            <p style={{ margin: 0, fontSize: 16, color: "#dcebe4" }}>{barSelecionada ? cap(barSelecionada.labelLong) : `Já poupaste, em ${dados.count} ${dados.count === 1 ? "talão" : "talões"}`}</p>
            <p className="font-display pj-num" aria-live="polite" style={{ ...NUMERO_PAINEL, margin: "4px 0 0" }}><ValorVivo v={mostrado.v} /> €</p>
            {Math.abs(dados.tendencia) >= 0.01 && dados.totalAnterior > 0 && !barSelecionada && (
              <p className="pj-num" style={{ margin: "8px 0 0", fontSize: 15, color: "#dcebe4" }}><b style={{ color: dados.tendencia > 0 ? "var(--pj-acao)" : "#fff" }}>{dados.tendencia > 0 ? "+" : "−"}{eur(Math.abs(dados.tendencia), 2)} €</b> este mês, face a {dados.nomeMesAnterior}</p>
            )}
            <Meses meses={mesesVisiveis} max={dados.maxBar} escolhido={barSelecionada} onEscolher={setBarSelecionada} />
            <div className="flex items-center justify-between" style={{ gap: 12, marginTop: 6 }}>
              <span className="pj-num" style={{ fontSize: 14, lineHeight: 1.35, color: "#dcebe4" }}>{dados.melhorMes ? <>Melhor mês: {dados.melhorMes.label.replace(".", "")}, {eur(dados.melhorMes.v, 2)} €</> : null}</span>
              <button type="button" onClick={() => { setMostrar12((v) => !v); setBarSelecionada(null); }} className="pj-tap" style={{ flex: "none", minHeight: 44, padding: 0, border: 0, background: "none", color: "#fff", fontSize: 15, fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 3 }}>{mostrar12 ? "6 meses" : "12 meses"}</button>
            </div>
            <div className="flex" style={{ gap: 8, marginTop: 10 }}>
              <BotaoPainel onClick={() => setTab("taloes")} style={{ flex: 1 }}>Guardar talão</BotaoPainel>
              <button type="button" onClick={partilhar} className="pj-tap press flex items-center justify-center" style={{ gap: 7, minHeight: 54, padding: "0 16px", border: "1.5px solid rgba(255,255,255,0.42)", borderRadius: 16, background: "transparent", color: "#fff", fontSize: 16, fontWeight: 600 }}><Share2 size={18} aria-hidden="true" /> {feedbackPartilha || "Partilhar"}</button>
            </div>
          </Painel>
        )}
      </div>

      {retrato && (
        <button type="button" onClick={onAbrirRetrato} className="pj-tap press flex items-center text-left mx-4 mb-5" style={{ ...LINHA, width: "calc(100% - 32px)" }}>
          <Gift size={25} strokeWidth={1.8} aria-hidden="true" style={{ flex: "none", color: "var(--pj-brand-ink)" }} />
          <span style={{ flex: 1, fontSize: 16, fontWeight: 700 }}>O teu retrato de {retrato.mes.nome}</span>
        </button>
      )}

      {/* Quanto poupaste com a lista otimizada (estimativa). A quem começa
          só aparece se já houver valor: o convite repetia o atalho da lista. */}
      {carregado && <PoupancaListas setTab={setTab} semVazio />}

      {/* Meta de poupança — "estou a poupar para…" */}
      {carregado && !novo && <MetaPoupanca />}

      <button type="button" onClick={() => setTab("lista")} className="pj-tap press flex items-center text-left mx-4 mb-5" style={{ ...LINHA, width: "calc(100% - 32px)" }}>
        <ListChecks size={25} strokeWidth={1.8} aria-hidden="true" style={{ flex: "none", color: "var(--pj-brand-ink)" }} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 17, fontWeight: 700 }}>Compara a tua lista</span>
          <span style={{ display: "block", fontSize: 14, lineHeight: 1.4, color: "var(--pj-text-muted)" }}>É na compra da semana que mais se poupa</span>
        </span>
      </button>

      {/* Desafios — conquistas e metas só fazem sentido depois do primeiro talão */}
      {carregado && !novo && <DesafiosMensais setTab={setTab} />}

      {/* Parceiros, sempre no fim */}
      <div className="px-4 mt-8 mb-5">
        <p className="font-display" style={{ margin: "0 0 12px", fontSize: 22, fontWeight: 600, letterSpacing: "-0.015em", color: "var(--pj-text)" }}>Poupa também nas contas</p>
        <div className="flex flex-col" style={{ gap: 10 }}>
          {LEADS_FINANCEIROS.map((lead) => (
            <a key={lead.id} href={lead.url} target="_blank" rel="noopener noreferrer" className="pj-tap press flex items-center no-underline" style={LINHA}>
              <lead.Icone size={25} strokeWidth={1.8} aria-hidden="true" style={{ flex: "none", color: "var(--pj-brand-ink)" }} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 16, fontWeight: 700 }}>{lead.nome}</span>
                <span style={{ display: "block", fontSize: 14, lineHeight: 1.4, color: "var(--pj-text-muted)" }}>{lead.desc}</span>
              </span>
              <ExternalLink size={17} aria-hidden="true" style={{ flex: "none", color: "var(--pj-text-faint)" }} />
            </a>
          ))}
        </div>
        <p style={{ margin: "10px 0 0", fontSize: 14, color: "var(--pj-text-muted)", textAlign: "center" }}>Parceiros. Comparar é grátis e sem compromisso.</p>
      </div>
    </div>
  );
}

/* ─── Leads financeiros ─── */
const LEADS_FINANCEIROS = [
  {
    id: "comparaja",
    nome: "ComparaJá",
    Icone: Zap,
    desc: "Compara tarifas de eletricidade, gás, internet e seguros.",
    url: "https://www.comparaja.pt/?ref=poupeja",
  },
  {
    id: "doutorfinancas",
    nome: "Doutor Finanças",
    Icone: Landmark,
    desc: "Simula crédito habitação, crédito pessoal e seguros.",
    url: "https://www.doutorfinancas.pt/?ref=poupeja",
  },
];
