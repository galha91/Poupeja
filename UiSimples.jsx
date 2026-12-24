import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

/*
 * Peças pequenas, partilhadas pelas Renovações, Prazos e Garantias.
 * Regras: toques com pelo menos 44px, labels ligados aos campos, uma ação
 * principal por ecrã, notas legais em texto pequeno e suave.
 */

export const ROTULO = { display: "block", fontSize: 15, fontWeight: 600, color: "var(--pj-text)" };
const CAMPO = {
  width: "100%", minHeight: 48, padding: "0 14px", borderRadius: 14, fontSize: 16,
  background: "var(--pj-card)", border: "1px solid var(--pj-border)", color: "var(--pj-text)", outline: "none",
};

export function Campo({ label, opcional, erro, ajuda, as = "input", children, ...props }) {
  const id = useId();
  const Tag = as;
  return (
    <div>
      <label htmlFor={id} style={ROTULO}>
        {label}{opcional && <span style={{ fontWeight: 400, color: "var(--pj-text-faint)" }}> (opcional)</span>}
      </label>
      <Tag
        id={id}
        aria-invalid={erro ? true : undefined}
        style={{ ...CAMPO, marginTop: 6, borderColor: erro ? "var(--pj-danger)" : "var(--pj-border)" }}
        {...props}
      >
        {children}
      </Tag>
      {ajuda && <p style={{ fontSize: 14, color: "var(--pj-text-muted)", marginTop: 6, lineHeight: 1.45 }}>{ajuda}</p>}
    </div>
  );
}

export function BotaoPrincipal({ children, className = "", style, ...props }) {
  return (
    <button
      className={`press pj-tap w-full flex items-center justify-center gap-2 ${className}`}
      style={{ minHeight: 54, borderRadius: 16, fontSize: 17, fontWeight: 600, background: "var(--pj-brand)", color: "#fff", border: 0, ...style }}
      {...props}
    >
      {children}
    </button>
  );
}

export function BotaoSecundario({ children, className = "", style, ...props }) {
  return (
    <button
      className={`press pj-tap flex items-center justify-center gap-1.5 ${className}`}
      style={{ minHeight: 44, padding: "0 14px", borderRadius: 14, fontSize: 15, fontWeight: 600, background: "var(--pj-subtle)", color: "var(--pj-text-strong)", border: 0, ...style }}
      {...props}
    >
      {children}
    </button>
  );
}

/** Escolhas curtas (tipo, duração, perfil). */
export function Chip({ ativo, children, ...props }) {
  return (
    <button
      type="button"
      aria-pressed={!!ativo}
      className="press pj-tap"
      style={{
        minHeight: 46, padding: "0 15px", borderRadius: 14, fontSize: 15, fontWeight: 600, border: 0,
        background: ativo ? "var(--pj-brand)" : "var(--pj-subtle)", color: ativo ? "#fff" : "var(--pj-text)",
        transition: "background-color 180ms ease, color 180ms ease",
      }}
      {...props}
    >
      {children}
    </button>
  );
}

/** Os separadores no topo de um ecrã da app. opcoes: [{ id, label, icon }] */
export function Separadores({ opcoes, valor, onChange, style }) {
  return (
    <div className="flex mx-4" style={{ gap: 4, padding: 4, borderRadius: 18, background: "var(--pj-subtle)", marginTop: 16, marginBottom: 16, ...style }}>
      {opcoes.map((o) => (
        <button key={o.id} type="button" aria-pressed={valor === o.id} onClick={() => onChange(o.id)} className={`pj-tap press flex items-center justify-center ${valor === o.id ? "shadow-sm" : ""}`}
          style={{ flex: "1 1 auto", minWidth: 0, gap: 6, minHeight: 44, padding: "0 6px", border: 0, borderRadius: 14, fontSize: "clamp(13.5px, 3.8vw, 15px)", fontWeight: 600, whiteSpace: "nowrap", background: valor === o.id ? "var(--pj-card)" : "transparent", color: valor === o.id ? "var(--pj-text)" : "var(--pj-text-muted)", transition: "background-color 180ms ease, color 180ms ease" }}>
          <o.icon size={16} aria-hidden="true" style={{ flex: "none" }} /> {o.label}
        </button>
      ))}
    </div>
  );
}

/** O bloco verde com a resposta do ecrã (Contas, Poupança, Talões…). */
export function Painel({ children, className = "", style }) {
  return <div className={`pj-claro anim-up ${className}`} style={{ padding: 20, borderRadius: 24, background: "#084c39", color: "#fff", ...style }}>{children}</div>;
}
export const NUMERO_PAINEL = { fontSize: "clamp(40px, 12.5vw, 52px)", fontWeight: 600, lineHeight: 1.05, letterSpacing: "-0.03em", whiteSpace: "nowrap" };
export function BotaoPainel({ children, style, ...props }) {
  return <button type="button" className="pj-tap press flex items-center justify-center w-full" style={{ gap: 8, minHeight: 54, padding: "8px 16px", border: 0, borderRadius: 16, background: "var(--pj-acao)", color: "var(--pj-acao-texto)", fontSize: 17, fontWeight: 700, lineHeight: 1.25, ...style }} {...props}>{children}</button>;
}

/** A nota discreta — uma por ecrã. */
export function Nota({ children, className = "", style }) {
  return (
    <p className={className} style={{ fontSize: 14, lineHeight: 1.5, color: "var(--pj-text-muted)", ...style }}>
      {children}
    </p>
  );
}

export function Erro({ children }) {
  if (!children) return null;
  return <p role="alert" style={{ fontSize: 15, fontWeight: 600, color: "var(--pj-danger)" }}>{children}</p>;
}

export function LinkExterno({ href, children, style }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer"
      style={{ color: "var(--pj-brand-ink)", fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 2, ...style }}>
      {children}
    </a>
  );
}

/** Folha que sobe de baixo — para formulários e detalhes. Fecha com Esc e no fundo. */
export function Folha({ titulo, onFechar, children }) {
  const ref = useRef(null);
  // Guardado numa ref: os pais passam funções novas a cada render, e o
  // efeito não pode correr outra vez (roubava o foco a cada tecla).
  const fechar = useRef(onFechar);
  fechar.current = onFechar;
  useEffect(() => {
    const anterior = document.activeElement;
    ref.current?.focus();
    const tecla = e => { if (e.key === "Escape") fechar.current(); };
    document.addEventListener("keydown", tecla);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", tecla);
      document.body.style.overflow = overflow;
      anterior?.focus?.();
    };
  }, []);

  // Portal para o <body>: dentro do ecrã, um antepassado animado (transform)
  // prendia a folha por baixo da barra de navegação.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center" style={{ background: "rgba(20,35,28,0.45)" }} onClick={onFechar}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        tabIndex={-1}
        className="w-full max-w-md rounded-t-3xl max-h-[92vh] overflow-y-auto no-scrollbar outline-none"
        style={{ background: "var(--pj-surface)", paddingBottom: "max(24px, env(safe-area-inset-bottom))" }}
        onClick={e => e.stopPropagation()}
      >
        <div className="sticky top-0 flex items-center justify-between px-5 pt-5 pb-3" style={{ background: "var(--pj-surface)", zIndex: 1 }}>
          <h2 className="font-display" style={{ fontSize: 24, letterSpacing: "-0.02em", fontWeight: 600, color: "var(--pj-text)" }}>{titulo}</h2>
          <button onClick={onFechar} aria-label="Fechar" className="pj-tap flex items-center justify-center"
            style={{ width: 44, height: 44, borderRadius: 14, background: "var(--pj-subtle)", border: 0 }}>
            <X size={18} style={{ color: "var(--pj-text-muted)" }} />
          </button>
        </div>
        <div className="px-5">{children}</div>
      </div>
    </div>,
    document.body
  );
}

export function EstadoVazio({ Icone, titulo, texto, children }) {
  return (
    <div className="flex flex-col items-center text-center px-6 py-10">
      {Icone && (
        <div className="flex items-center justify-center mb-4" style={{ width: 56, height: 56, borderRadius: 18, background: "var(--pj-subtle)" }}>
          <Icone size={24} style={{ color: "var(--pj-brand-ink)" }} />
        </div>
      )}
      <p className="font-display" style={{ fontSize: 21, fontWeight: 600, color: "var(--pj-text)" }}>{titulo}</p>
      {texto && <p style={{ fontSize: 15, lineHeight: 1.5, color: "var(--pj-text-muted)", marginTop: 6, maxWidth: 320 }}>{texto}</p>}
      {children}
    </div>
  );
}

export function Cartao({ children, className = "", style, ...props }) {
  return (
    <div className={`rounded-2xl ${className}`} style={{ background: "var(--pj-card)", border: "1px solid var(--pj-border)", ...style }} {...props}>
      {children}
    </div>
  );
}

/** Volta a pôr `item` na lista ATUAL, no sítio de onde saiu (sem duplicar). */
export function reporItem(lista, item, indice) {
  if (lista.some(x => x.id === item.id)) return lista;
  const n = [...lista];
  n.splice(Math.min(Math.max(indice, 0), n.length), 0, item);
  return n;
}

/**
 * Apagar sem perguntar, com "Desfazer" durante uns segundos — em vez do
 * confirm() do browser, que no telemóvel é feio e às vezes vem em inglês.
 *   const [avisoDesfazer, oferecerDesfazer] = useDesfazer();
 *   oferecerDesfazer("Conta apagada", () => repor(), () => apagarFoto());
 *   … {avisoDesfazer}
 */
export function useDesfazer(ms = 5000) {
  const [aviso, setAviso] = useState(null);
  const temporizador = useRef(null);
  // O que só se faz quando já não há volta (apagar uma foto, por exemplo).
  const definitivo = useRef(null);
  const concluir = () => { const f = definitivo.current; definitivo.current = null; f?.(); };
  useEffect(() => {
    // Fechar a app dentro dos 5 s não desmonta nada: sem isto, a foto de
    // uma garantia apagada ficava para sempre no telemóvel.
    window.addEventListener("pagehide", concluir);
    return () => { window.removeEventListener("pagehide", concluir); clearTimeout(temporizador.current); concluir(); };
  }, []);

  function oferecer(texto, desfazer, aoConcluir) {
    clearTimeout(temporizador.current);
    concluir();
    definitivo.current = aoConcluir || null;
    setAviso({ texto, desfazer, id: Date.now() });
    temporizador.current = setTimeout(() => { concluir(); setAviso(null); }, ms);
  }

  const elemento = aviso && typeof document !== "undefined" ? createPortal(
    <div role="status" aria-live="polite" className="fixed left-0 right-0 z-[60] flex justify-center px-4"
      style={{ bottom: "calc(88px + env(safe-area-inset-bottom))" }}>
      <div key={aviso.id} className="anim-up flex items-center gap-3 w-full max-w-md"
        style={{ minHeight: 52, padding: "0 6px 0 16px", borderRadius: 16, background: "var(--pj-text)", color: "var(--pj-surface)", boxShadow: "0 8px 24px -8px rgba(0,0,0,0.35)" }}>
        <span className="flex-1" style={{ fontSize: 14, fontWeight: 500 }}>{aviso.texto}</span>
        <button type="button" className="pj-tap press"
          onClick={() => { clearTimeout(temporizador.current); definitivo.current = null; aviso.desfazer(); setAviso(null); }}
          style={{ minHeight: 44, padding: "0 12px", borderRadius: 12, background: "none", border: 0, color: "var(--pj-surface)", fontSize: 14, fontWeight: 700, textDecoration: "underline", textUnderlineOffset: 3 }}>
          Desfazer
        </button>
      </div>
    </div>,
    document.body
  ) : null;

  return [elemento, oferecer];
}
