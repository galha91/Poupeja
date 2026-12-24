import { useState, useEffect, useMemo } from "react";
import {
  Info, Users,
  Heart, GraduationCap, Home, Building2, ShoppingCart, Wallet,
} from "lucide-react";
import FonteOficial from "./FonteOficial";
import { Deslizar, Opcoes, Resultado, paraNumero } from "./PecasSimulador";

import { ESCALOES_IRS, DEDUCAO_ESPECIFICA } from "./lib/irs";

/*
 * IRS 2026 (Continente) — tabela do art. 68.º e dedução específica em
 * lib/irs.js, partilhadas com a página pública /irs.
 */
export { ESCALOES_IRS };

// Art. 78.º-E: limite da dedução com rendas em 2026 — 900 € pela norma
// transitória do DL 97/2026 (1000 € a partir de 2027). Rendimentos baixos
// podem ter limite maior (n.º 4); o simulador fica pelo geral.
const LIMITE_RENDAS = 900;

const fmt = (v) =>
  (Number.isFinite(v) ? v : 0).toLocaleString("pt-PT", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  });

const num = paraNumero;

const ESTADO_INICIAL = {
  rendimento: "",
  estadoCivil: "solteiro",
  tributacao: "separada",
  dependentes: "0",
  retido: "",
  despGerais: "",
  saude: "",
  educacao: "",
  habitacao: "",
  lares: "",
};

export default function SecaoIRS() {
  const [form, setForm] = useState(ESTADO_INICIAL);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("poupeja_irs");
      if (raw) setForm({ ...ESTADO_INICIAL, ...JSON.parse(raw) });
    } catch (_) {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("poupeja_irs", JSON.stringify(form));
    } catch (_) {}
  }, [form]);

  const set = (campo) => (e) =>
    setForm((f) => ({ ...f, [campo]: e.target.value }));

  const calc = useMemo(() => {
    const bruto = num(form.rendimento);
    const casado = form.estadoCivil === "casado";
    const conjunta = casado && form.tributacao === "conjunta";
    const deps = Math.max(0, Math.min(10, Math.round(num(form.dependentes))));
    const retido = num(form.retido);

    const rendimentoColetavel = Math.max(0, bruto - DEDUCAO_ESPECIFICA);
    const quociente = conjunta ? 2 : 1;

    const base = rendimentoColetavel / quociente;
    const escalao =
      ESCALOES_IRS.find((e) => base <= e.ate) ||
      ESCALOES_IRS[ESCALOES_IRS.length - 1];
    const coleta = Math.max(0, (base * escalao.taxa - escalao.abater) * quociente);

    const multTitular = conjunta ? 2 : 1;
    const dGerais = Math.min(num(form.despGerais) * 0.35, 250 * multTitular);
    const dSaude = Math.min(num(form.saude) * 0.15, 1000);
    const dEducacao = Math.min(num(form.educacao) * 0.30, 800);
    const dHabitacao = Math.min(num(form.habitacao) * 0.15, LIMITE_RENDAS);
    const dLares = Math.min(num(form.lares) * 0.25, 403.75);
    const dDependentes = deps * 600;

    const totalDeducoes =
      dDependentes + dGerais + dSaude + dEducacao + dHabitacao + dLares;

    const irsFinal = Math.max(0, coleta - totalDeducoes);
    const temRetido = form.retido !== "" && retido > 0;
    const resultado = retido - irsFinal;
    const taxaEfetiva = bruto > 0 ? (irsFinal / bruto) * 100 : 0;

    return {
      bruto,
      rendimentoColetavel,
      coleta,
      totalDeducoes,
      irsFinal,
      temRetido,
      retido,
      resultado,
      taxaEfetiva,
      casado,
      preenchido: bruto > 0,
    };
  }, [form]);

  const por = (campo) => (v) => setForm((f) => ({ ...f, [campo]: v }));
  const reembolso = calc.resultado >= 0;

  const LABEL = {
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: "0.09em",
    textTransform: "uppercase",
    color: "var(--pj-text-faint)",
  };
  const inputCls =
    "w-full px-3 py-2.5 rounded-xl border border-[color:var(--pj-border)] bg-white text-sm outline-none pj-tap focus:border-[color:var(--pj-brand)] focus:ring-2 focus:ring-[#0b6b4f]/10";
  const inputStyle = { color: "var(--pj-text)", accentColor: "var(--pj-brand-ink)" };

  return (
    <div className="pb-28" style={{ background: "var(--pj-surface)" }}>
      <p className="mx-4 mt-5 mb-3" style={{ fontSize: 15, color: "var(--pj-text-muted)" }}>Rendimentos de 2026, a declarar em 2027</p>
      <div className="mx-4 mb-3 pj-preso">
        {!calc.preenchido
          ? <Resultado rotulo="Vais receber ou pagar?" texto="Arrasta o teu rendimento anual" />
          : calc.temRetido
            ? <Resultado rotulo={reembolso ? "Recebes de volta, cerca de" : "Ainda pagas, cerca de"} valor={Math.round(Math.abs(calc.resultado))} casas={0}
                detalhe={<>IRS do ano: {fmt(calc.irsFinal)}. Já te retiveram {fmt(calc.retido)}</>} />
            : <Resultado rotulo="IRS do ano, cerca de" valor={Math.round(calc.irsFinal)} casas={0}
                partes={[{ rotulo: "Fica", valor: calc.bruto - calc.irsFinal }, { rotulo: "IRS", valor: calc.irsFinal }]}
                detalhe={<>{calc.taxaEfetiva.toLocaleString("pt-PT", { maximumFractionDigits: 1 })}% do rendimento. Junta o IRS retido para saberes se recebes</>} />}
      </div>

      {/* Formulário */}
      <div
        className="anim-up mx-4 mb-4 rounded-2xl p-5"
        style={{ background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}
      >
        <p
          className="font-display mb-4 flex items-center gap-2"
          style={{ fontSize: 16, fontWeight: 600, color: "var(--pj-text)" }}
        >
          <Wallet size={16} style={{ color: "var(--pj-brand-ink)" }} /> Os teus dados
        </p>

        <div className="flex flex-col" style={{ gap: 24 }}>
          <Deslizar rotulo="Rendimento bruto anual" valor={form.rendimento} onChange={por("rendimento")} min={0} max={80000} passo={500} />
          <Deslizar rotulo="IRS já retido no ano" valor={form.retido} onChange={por("retido")} min={0} max={Math.max(5000, Math.round(calc.bruto * 0.45 / 1000) * 1000)} passo={50} ajuda="Está no recibo de dezembro ou na declaração anual da empresa." />
          <Opcoes rotulo="Estado civil" opcoes={[["solteiro", "Não casado"], ["casado", "Casado ou unido de facto"]]} valor={form.estadoCivil} onChange={por("estadoCivil")} />
          {calc.casado && <Opcoes rotulo="Tributação" opcoes={[["separada", "Separada"], ["conjunta", "Conjunta"]]} valor={form.tributacao} onChange={por("tributacao")} />}
          <Opcoes rotulo="Dependentes" opcoes={Array.from({ length: Math.max(6, num(form.dependentes) + 1) }, (_, i) => [String(i), String(i)])} valor={form.dependentes || "0"} onChange={por("dependentes")} />
        </div>

        <div className="mt-5 mb-4" style={{ borderTop: "1px solid var(--pj-subtle)" }} />
        <p style={{ ...LABEL, marginBottom: 12 }}>Despesas dedutíveis</p>
        <div className="flex flex-col gap-3">
          {[
            { campo: "despGerais", label: "Despesas gerais familiares (€)", icon: ShoppingCart },
            { campo: "saude", label: "Saúde (€)", icon: Heart },
            { campo: "educacao", label: "Educação (€)", icon: GraduationCap },
            { campo: "habitacao", label: "Habitação — renda ou juros (€)", icon: Home },
            { campo: "lares", label: "Lares (€)", icon: Building2 },
          ].map((d) => (
            <label key={d.campo} className="flex items-center gap-3">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: "var(--pj-subtle)" }}
              >
                <d.icon size={16} style={{ color: "var(--pj-brand-ink)" }} />
              </div>
              <div className="flex-1">
                <span
                  className="block mb-1 leading-tight"
                  style={{ fontSize: 12, color: "var(--pj-text-muted)" }}
                >
                  {d.label}
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  value={form[d.campo]}
                  onChange={set(d.campo)}
                  placeholder="0"
                  className="w-full px-3 py-2 rounded-xl border border-[color:var(--pj-border)] bg-white text-sm outline-none pj-tap focus:border-[color:var(--pj-brand)] focus:ring-2 focus:ring-[#0b6b4f]/10"
                  style={inputStyle}
                />
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* Resultados */}
      {calc.preenchido && (
        <>
          {/* Desdobramento */}
          <div
            className="anim-up mx-4 mb-4 rounded-2xl p-5"
            style={{ background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}
          >
            <p
              className="font-display mb-4 flex items-center gap-2"
              style={{ fontSize: 16, fontWeight: 600, color: "var(--pj-text)" }}
            >
              <Users size={16} style={{ color: "var(--pj-brand-ink)" }} /> Desdobramento
            </p>
            <div className="flex flex-col">
              {[
                { label: "Rendimento coletável", valor: fmt(calc.rendimentoColetavel) },
                { label: "Coleta", valor: fmt(calc.coleta) },
                { label: "Total deduções", valor: "− " + fmt(calc.totalDeducoes) },
                { label: "IRS final", valor: fmt(calc.irsFinal), forte: true },
                { label: "Taxa efetiva", valor: calc.taxaEfetiva.toLocaleString("pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%" },
              ].map((r, i, arr) => (
                <div
                  key={r.label}
                  className="flex items-center justify-between py-2.5"
                  style={
                    i < arr.length - 1 ? { borderBottom: "1px solid var(--pj-subtle)" } : undefined
                  }
                >
                  <span
                    className={r.forte ? "font-display" : ""}
                    style={{
                      fontSize: 14,
                      fontWeight: r.forte ? 600 : 500,
                      color: r.forte ? "var(--pj-text)" : "var(--pj-text-muted)",
                    }}
                  >
                    {r.label}
                  </span>
                  <span
                    className={r.forte ? "font-display" : ""}
                    style={{
                      fontSize: 14,
                      fontWeight: 600,
                      color: r.forte ? "var(--pj-brand-ink)" : "var(--pj-text)",
                    }}
                  >
                    {r.valor}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Disclaimer */}
      <div
        className="anim-up mx-4 mb-4 rounded-2xl p-4 flex gap-2.5"
        style={{ background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}
      >
        <Info size={16} style={{ color: "var(--pj-text-faint)" }} className="flex-shrink-0 mt-0.5" />
        <p style={{ fontSize: 12, color: "var(--pj-text-muted)", lineHeight: 1.6 }}>
          ⚠️ Esta é uma estimativa simplificada para te orientares. O valor real
          depende de outros fatores. Confirma sempre no Portal das Finanças.
        </p>
      </div>
      <FonteOficial fontes={["irs68", "cirs", "ias"]} prefixo="Fontes oficiais" className="mx-4 mb-4" />
    </div>
  );
}
