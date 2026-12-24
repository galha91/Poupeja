import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import ValorVivo from "./ValorVivo";

/*
 * Peças de todos os simuladores (24/12/2026). O resultado vem primeiro, já
 * com um exemplo, e fica preso no topo do ecrã enquanto se mexe nos valores:
 * arrasta-se e vê-se o número a mudar. Antes era um formulário vazio com o
 * resultado escondido por baixo.
 *
 *   <Simulador resultado={<Resultado … />}> controlos </Simulador>
 *
 * As contas continuam todas em lib/; aqui só há desenho.
 */
/* "150 000", "150.000" e "1500,50": tudo se lê como em Portugal. */
export function paraNumero(s) {
  let t = String(s ?? "").replace(/\s/g, "");
  if (/^\d{1,3}(\.\d{3})+(,\d*)?$/.test(t)) t = t.replace(/\./g, "");
  const n = Number(t.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}
export const eur2 = (v) => v.toLocaleString("pt-PT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/* Do que fica para a pessoa (branco) ao que sai. Sobre verde escuro. */
export const CORES = ["#ffffff", "#8fc4ae", "#4f9a80", "#2f7a61"];

export function Simulador({ resultado, children }) {
  return (
    <div style={{ marginTop: 4 }}>
      <div className="pj-preso">{resultado}</div>
      <div className="flex flex-col" style={{ gap: 26, marginTop: 10, padding: "24px 20px", borderRadius: 24, background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}>{children}</div>
    </div>
  );
}

/* partes: [{ rotulo, valor }] somam o todo; desenham a barra. */
export function Resultado({ rotulo, valor, casas = 2, sufixo = "€", partes = null, detalhe = null, texto = null }) {
  const junto = sufixo.startsWith("%") ? sufixo : `\u00a0${sufixo}`;
  const total = (partes || []).reduce((s, p) => s + Math.max(0, p.valor), 0);
  return (
    <div className="pj-claro" style={{ padding: "16px 20px 18px", borderRadius: 24, background: "#084c39", color: "#fff" }}>
      <p style={{ fontSize: 15, color: "#cfe3d9" }}>{rotulo}</p>
      {texto
        ? <p className="font-display" style={{ fontSize: 24, fontWeight: 600, lineHeight: 1.2, marginTop: 4 }}>{texto}</p>
        : (
          <p className="font-display pj-num" style={{ fontSize: "clamp(36px, 11.5vw, 46px)", fontWeight: 600, lineHeight: 1.05, letterSpacing: "-0.03em", marginTop: 2, whiteSpace: "nowrap" }}>
            <span aria-hidden="true"><ValorVivo v={valor} casas={casas} />{junto}</span>
            <span className="sr-only" aria-live="polite">{valor.toLocaleString("pt-PT", { maximumFractionDigits: casas })}{junto}</span>
          </p>
        )}
      {total > 0 && (
        <div aria-hidden="true" className="flex" style={{ gap: 3, height: 12, marginTop: 12 }}>
          {partes.map((p, i) => (
            <span key={p.rotulo} className="pj-parte" style={{ flexGrow: Math.max(0, p.valor) / total, flexBasis: 0, minWidth: p.valor > 0 ? 4 : 0, borderRadius: 4, background: CORES[i % CORES.length] }} />
          ))}
        </div>
      )}
      {detalhe && <p style={{ fontSize: 14, lineHeight: 1.4, color: "#e3efe9", marginTop: 10 }}>{detalhe}</p>}
    </div>
  );
}

/* A legenda da barra e as contas, linha a linha. */
export function Contas({ linhas, cores = false, children }) {
  return (
    <div style={{ borderTop: "1px solid var(--pj-subtle)", paddingTop: 18 }}>
      {linhas.map((l, i) => (
        <div key={l.rotulo} className="flex items-center pj-num" style={{ gap: 10, minHeight: 34, fontSize: 15, color: "var(--pj-text-muted)" }}>
          {cores && <span aria-hidden="true" style={{ width: 12, height: 12, flex: "none", borderRadius: 4, background: ["#0b6b4f", "#8fc4ae", "#4f9a80", "#2f7a61"][i % 4] }} />}
          <span style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}>{l.rotulo}</span>
          <span style={{ fontWeight: 600, color: "var(--pj-text)", whiteSpace: "nowrap" }}>{l.texto ?? <>{eur2(l.valor)} €</>}</span>
        </div>
      ))}
      {children && <div style={{ fontSize: 15, lineHeight: 1.55, color: "var(--pj-text-muted)", marginTop: linhas.length ? 12 : 0 }}>{children}</div>}
    </div>
  );
}

/* "150000" → "150 000", só para ler; ao editar volta ao que se escreveu. */
const comEspacos = (v) => (/^\d{5,}$/.test(String(v)) ? String(v).replace(/\B(?=(\d{3})+$)/g, " ") : String(v));

/* Arrastar ou escrever: o número à direita também se edita à mão, e pode
   passar dos limites da régua. `valor` é o texto do campo. */
export function Deslizar({ rotulo, valor, onChange, min, max, passo = 1, sufixo = "€", ajuda = null }) {
  const id = useId();
  const [foco, setFoco] = useState(false);
  const aVista = foco ? String(valor) : comEspacos(valor);
  const n = Math.min(max, Math.max(min, paraNumero(valor) || 0));
  return (
    <div>
      <div className="flex items-center" style={{ gap: 12 }}>
        <label htmlFor={id} style={{ flex: 1, minWidth: 0, fontSize: 16, fontWeight: 600, lineHeight: 1.3, color: "var(--pj-text)" }}>{rotulo}</label>
        <span className="flex items-center" style={{ flex: "none", height: 46, padding: "0 12px", borderRadius: 13, background: "var(--pj-subtle)" }}>
          <input id={id} inputMode="decimal" autoComplete="off" value={aVista} onChange={(e) => onChange(e.target.value.replace(/[^\d.,\s]/g, ""))} onFocus={(e) => { setFoco(true); const c = e.target; requestAnimationFrame(() => c.select()); }} onBlur={() => setFoco(false)} className="pj-num pj-num-campo"
            style={{ width: `${Math.max(2, aVista.length) + 0.6}ch`, maxWidth: 130, padding: 0, border: 0, outline: "none", background: "transparent", textAlign: "right", fontSize: 18, fontWeight: 700, color: "var(--pj-brand-ink)" }} />
          {sufixo && <span style={{ fontSize: 15, fontWeight: 600, color: "var(--pj-text-muted)", marginLeft: 5 }}>{sufixo}</span>}
        </span>
      </div>
      <input type="range" aria-label={rotulo} aria-valuetext={`${String(valor).replace(".", ",")} ${sufixo}`} className="pj-regua" min={min} max={max} step={passo} value={n}
        onChange={(e) => onChange(String(e.target.value).replace(".", ","))} style={{ "--p": `${((n - min) / (max - min)) * 100}%` }} />
      {ajuda && <p style={{ fontSize: 14, color: "var(--pj-text-muted)", lineHeight: 1.45, marginTop: 2 }}>{ajuda}</p>}
    </div>
  );
}

/* Escolha à vista em vez de uma lista que abre. opcoes: [[valor, texto]] */
export function Opcoes({ rotulo, opcoes, valor, onChange, fila = false }) {
  const id = useId();
  const caixa = useRef(null);
  // Numa fila que desliza, a opção escolhida tem de se ver ao abrir.
  useEffect(() => {
    const c = caixa.current, b = fila && c?.querySelector('[aria-pressed="true"]');
    if (b) c.scrollLeft = b.offsetLeft - c.offsetLeft - 20;
  }, [fila]);
  return (
    <div role="group" aria-labelledby={id} style={{ minWidth: 0 }}>
      <p id={id} style={{ fontSize: 16, fontWeight: 600, color: "var(--pj-text)", marginBottom: 10 }}>{rotulo}</p>
      <div ref={caixa} className={fila ? "flex no-scrollbar" : "flex flex-wrap"} style={{ gap: 8, ...(fila ? { overflowX: "auto", margin: "0 -20px", padding: "0 20px" } : {}) }}>
        {opcoes.map(([v, t]) => {
          const sim = String(v) === String(valor);
          return (
            <button key={v} type="button" aria-pressed={sim} onClick={() => onChange(v)} className="pj-tap press"
              style={{ flex: fila ? "none" : "0 1 auto", minWidth: 46, minHeight: 46, padding: "8px 15px", borderRadius: 14, fontSize: 15, fontWeight: 600, lineHeight: 1.25, textAlign: String(t).length < 3 ? "center" : "left", border: 0, whiteSpace: fila ? "nowrap" : "normal",
                background: sim ? "var(--pj-brand)" : "var(--pj-subtle)", color: sim ? "#fff" : "var(--pj-text)", transition: "background-color 180ms ease, color 180ms ease" }}>
              {t}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Marca({ sim, onChange, children }) {
  return (
    <button type="button" role="checkbox" aria-checked={sim} onClick={() => onChange(!sim)} className="pj-tap flex items-center w-full text-left" style={{ gap: 12, minHeight: 46, padding: 0, border: 0, background: "none", fontSize: 16, lineHeight: 1.4, color: "var(--pj-text)" }}>
      <span aria-hidden="true" className="flex items-center justify-center" style={{ width: 28, height: 28, flex: "none", borderRadius: 9, border: `2px solid ${sim ? "var(--pj-brand)" : "var(--pj-text-faint)"}`, background: sim ? "var(--pj-brand)" : "transparent", color: "#fff", transition: "background-color 180ms ease" }}>{sim && <Check size={17} strokeWidth={3} />}</span>
      <span>{children}</span>
    </button>
  );
}

const CAMPO = { width: "100%", minHeight: 50, padding: "0 14px", borderRadius: 13, border: 0, fontSize: 17, background: "var(--pj-subtle)", color: "var(--pj-text)" };
export function Escrever({ rotulo, valor, onChange, tipo = "text", placeholder }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} style={{ display: "block", fontSize: 15, fontWeight: 600, lineHeight: 1.3, color: "var(--pj-text)", marginBottom: 8 }}>{rotulo}</label>
      <input id={id} type={tipo} inputMode={tipo === "date" ? undefined : "decimal"} autoComplete="off" placeholder={placeholder} value={valor} onChange={(e) => onChange(e.target.value)} style={CAMPO} />
    </div>
  );
}

/*
 * Ano a ano, quanto da prestação é juro e quanto abate a dívida. Vê-se que
 * no início se paga quase só juro, e muda ao arrastar o prazo e a Euribor.
 */
export function JurosPorAno({ capital, taxa, anos, prestacao }) {
  const n = Math.max(1, Math.round(anos));
  const barras = [];
  let d = capital;
  for (let a = 0; a < n; a++) {
    let juros = 0;
    for (let m = 0; m < 12 && d > 0.005; m++) { const j = d * (taxa / 1200); juros += j; d = Math.max(0, d - (prestacao - j)); }
    barras.push(Math.min(1, juros / (prestacao * 12)));
  }
  const meio = barras.findIndex((x) => x < 0.5);
  return (
    <div>
      <p style={{ fontSize: 16, fontWeight: 600, color: "var(--pj-text)" }}>Para onde vai a prestação, ano a ano</p>
      <div role="img" aria-label={`No primeiro ano, ${Math.round(barras[0] * 100)}% da prestação são juros.`} className="flex items-end" style={{ gap: n > 30 ? 2 : 3, height: 96, marginTop: 14 }}>
        {barras.map((x, i) => (
          <span key={i} style={{ flex: 1, height: "100%", borderRadius: 3, overflow: "hidden", background: "var(--pj-brand)", display: "flex", alignItems: "flex-start" }}>
            <span className="pj-corre" style={{ display: "block", width: "100%", height: `${x * 100}%`, background: "#b9d8ca", borderBottom: x > 0.01 ? "2px solid var(--pj-card)" : 0 }} />
          </span>
        ))}
      </div>
      <div className="flex justify-between" style={{ fontSize: 14, color: "var(--pj-text-muted)", marginTop: 6 }}><span>1.º ano</span><span>{n}.º ano</span></div>
      <p style={{ fontSize: 15, lineHeight: 1.5, color: "var(--pj-text-muted)", marginTop: 8 }}>
        <span aria-hidden="true" style={{ display: "inline-block", width: 12, height: 12, borderRadius: 4, background: "#b9d8ca", marginRight: 6, verticalAlign: -1 }} />Juros{" "}
        <span aria-hidden="true" style={{ display: "inline-block", width: 12, height: 12, borderRadius: 4, background: "var(--pj-brand)", margin: "0 6px 0 10px", verticalAlign: -1 }} />Casa paga.{" "}
        No 1.º ano, <strong style={{ color: "var(--pj-text)" }}>{Math.round(barras[0] * 100)}%</strong> são juros{meio > 0 ? <>. Só a partir do {meio + 1}.º ano pagas mais casa do que juros</> : ""}.
      </p>
    </div>
  );
}

/* A saída para a app, no fim de um simulador. */
export function Seguinte({ href, onClick, nota, children }) {
  return (
    <div>
      <a href={href} rel="nofollow" onClick={onClick} className="pj-tap press flex items-center justify-between no-underline" style={{ gap: 12, minHeight: 54, padding: "10px 18px", borderRadius: 16, background: "var(--pj-brand)", color: "#fff", fontSize: 16, fontWeight: 600, lineHeight: 1.3 }}>
        <span>{children}</span><ArrowRight size={19} aria-hidden="true" style={{ flex: "none" }} />
      </a>
      {nota && <p style={{ fontSize: 14, color: "var(--pj-text-muted)", marginTop: 8, lineHeight: 1.5 }}>{nota}</p>}
    </div>
  );
}
