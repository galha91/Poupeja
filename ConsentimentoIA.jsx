import { FINALIDADES, definirConsentimentoIA } from "./lib/consentimentoIA";

/*
 * O pedido de autorização antes do primeiro envio a uma IA de terceiros: o que
 * vai, a quem e para quê. Os dois botões têm o mesmo tamanho e o mesmo peso
 * (recusar tão fácil como aceitar), como no AvisoCookies.
 */
export default function ConsentimentoIA({ finalidade, onPermitir, onRecusar }) {
  const f = FINALIDADES[finalidade];
  const botao = { flex: "1 1 0", minHeight: 52, padding: "0 12px", borderRadius: 14, fontSize: 15.5, fontWeight: 600,
    color: "var(--pj-text)", background: "var(--pj-card)", border: "1.5px solid var(--pj-brand)" };
  return (
    <section aria-labelledby="consentimento-ia-titulo">
      <h2 id="consentimento-ia-titulo" className="font-display" style={{ fontSize: 22, fontWeight: 600, lineHeight: 1.2, color: "var(--pj-text)" }}>{f.titulo}</h2>
      <dl style={{ margin: "14px 0 0", fontSize: 15, lineHeight: 1.5, color: "var(--pj-text-muted)" }}>
        {[["O que é enviado", f.envia], ["Quem recebe", f.recebe], ["Para quê", f.para]].map(([t, d]) => (
          <div key={t} style={{ marginBottom: 12 }}>
            <dt style={{ fontWeight: 600, color: "var(--pj-text)" }}>{t}</dt>
            <dd style={{ margin: 0 }}>{d}</dd>
          </div>
        ))}
      </dl>
      <div className="flex" style={{ gap: 10, marginTop: 16 }}>
        <button type="button" onClick={onRecusar} className="pj-tap press" style={botao}>{f.recusar}</button>
        <button type="button" onClick={() => { definirConsentimentoIA(finalidade, true); onPermitir(); }} className="pj-tap press" style={botao}>Permitir</button>
      </div>
      <p style={{ fontSize: 13, lineHeight: 1.5, marginTop: 12, color: "var(--pj-text-muted)" }}>
        Se permitires, não voltamos a perguntar. Podes mudar em Definições → Privacidade.{" "}
        <a href="/privacidade" target="_blank" rel="noopener" style={{ color: "var(--pj-brand-ink)", textDecoration: "underline" }}>Política de privacidade</a>
      </p>
    </section>
  );
}
