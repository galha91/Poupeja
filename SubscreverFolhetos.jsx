import { useState } from "react";
import { evento } from "./lib/analytics";
import { idConvidadoAtual } from "./lib/convidado";

/*
 * Resumo semanal dos folhetos por email, sem conta. Consentimento explícito
 * (caixa por marcar) e cancelamento num toque em cada email.
 */
// titulo/texto: para uma página dar o motivo dela (ex.: /iva-zero). O email é sempre o mesmo resumo semanal.
const TITULO = "Folhetos da semana no teu email";
const TEXTO = "Um email por semana (à segunda-feira de manhã) com os folhetos e o jantar da semana. Sem conta, grátis, cancelas num toque.";
export default function SubscreverFolhetos({ origem = "pagina", titulo = TITULO, texto = TEXTO }) {
  const [email, setEmail] = useState("");
  const [ok, setOk] = useState(false);
  const [aceito, setAceito] = useState(false);
  const [erro, setErro] = useState("");
  const [a, setA] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setErro("");
    if (!aceito) return setErro("Marca a caixa para receberes o resumo.");
    setA(true);
    try {
      const r = await fetch("/api/subscrever", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, origem, consentimento: true, convidado: idConvidadoAtual() }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.erro || "Não foi possível guardar.");
      evento("subscrever_folhetos", { origem });
      try { localStorage.setItem("poupeja_subscrito", "1"); } catch {}
      setOk(true);
    } catch (err) {
      setErro(err.message);
    } finally {
      setA(false);
    }
  }

  return (
    <section className="mt-8 px-5 py-5" style={{ borderRadius: 24, background: "var(--pj-menta)" }} aria-label="Receber os folhetos por email">
      <h2 className="font-display" style={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1.15 }}>{titulo}</h2>
      <p style={{ fontSize: 15, color: "var(--pj-text-muted)", lineHeight: 1.5, marginTop: 6 }}>{texto}</p>
      {ok ? (
        <p style={{ fontSize: 14, fontWeight: 600, color: "var(--pj-brand-ink)", marginTop: 12 }}>Feito! Recebes o próximo resumo esta semana.</p>
      ) : (
        <form onSubmit={enviar} style={{ marginTop: 12 }}>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              type="email" required value={email} onChange={e => setEmail(e.target.value)}
              placeholder="o.teu@email.pt" autoComplete="email" aria-label="Email"
              style={{ flex: 1, minWidth: 0, padding: "12px 14px", borderRadius: 12, fontSize: 16, minHeight: 50, background: "var(--pj-card)", border: "1px solid var(--pj-border)", color: "var(--pj-text)" }}
            />
            <button type="submit" disabled={a} className="pj-tap"
              style={{ padding: "12px 18px", borderRadius: 12, background: "var(--pj-brand)", color: "#fff", fontWeight: 600, fontSize: 14, opacity: a ? 0.7 : 1 }}>
              {a ? "…" : "Subscrever"}
            </button>
          </div>
          <label style={{ display: "flex", gap: 8, alignItems: "flex-start", marginTop: 10, fontSize: 13, color: "var(--pj-text-muted)", lineHeight: 1.5 }}>
            <input type="checkbox" checked={aceito} onChange={e => setAceito(e.target.checked)} style={{ marginTop: 3 }} />
            <span>Aceito receber o resumo semanal por email. Ver <a href="/privacidade" style={{ color: "var(--pj-brand-ink)", textDecoration: "underline" }}>Política de Privacidade</a>.</span>
          </label>
          {erro && <p role="alert" style={{ fontSize: 12.5, fontWeight: 600, color: "var(--pj-danger)", marginTop: 8 }}>{erro}</p>}
        </form>
      )}
    </section>
  );
}
