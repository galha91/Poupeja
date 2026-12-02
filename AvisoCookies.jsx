import { useEffect, useState } from "react";
import { escolhaCookies, aplicarEscolha, retomarEscolha } from "./lib/cookies";

/*
 * Faixa fina no topo da página, dentro do fluxo (não flutua).
 *
 * 02/12/2026: era um cartão fixo em baixo, por cima da barra de
 * separadores e dos botões principais ("Comprar tudo", o resumo da lista)
 * — a primeira coisa que 85% dos visitantes (novos) viam, a tapar o que
 * vieram fazer. No topo e no fluxo não tapa nada: empurra a página uns
 * 40 px e desaparece ao deslocar. Recusar e Aceitar têm o mesmo tamanho e
 * o mesmo peso visual (RGPD: recusar tão fácil como aceitar).
 */
export default function AvisoCookies() {
  const [ver, setVer] = useState(false);
  useEffect(() => {
    retomarEscolha();
    setVer(escolhaCookies() === null);
  }, []);
  if (!ver) return null;
  function escolher(e) { aplicarEscolha(e); setVer(false); }
  const botao = { minHeight: 32, padding: "0 12px", borderRadius: 9, fontSize: 12.5, fontWeight: 600, flex: "none",
    color: "var(--pj-text)", background: "var(--pj-card)", border: "1px solid var(--pj-border)" };
  return (
    <div role="region" aria-label="Cookies" className="pj-cookies" style={{
      position: "relative", zIndex: 60, width: "100%",
      padding: "calc(env(safe-area-inset-top, 0px) + 6px) 12px 6px",
      background: "var(--pj-subtle)", borderBottom: "1px solid var(--pj-border)",
    }}>
      <div style={{ maxWidth: 720, margin: "0 auto", display: "flex", alignItems: "center", gap: 8 }}>
        <p style={{ flex: "1 1 0", minWidth: 0, fontSize: 11.5, lineHeight: 1.3, color: "var(--pj-text-muted)", margin: 0 }}>
          Cookies de medição e de lojas parceiras.{" "}
          <a href="/privacidade" style={{ color: "var(--pj-brand-ink)", textDecoration: "underline" }}>Saber mais</a>
        </p>
        <button onClick={() => escolher("nao")} className="pj-tap" style={botao}>Recusar</button>
        <button onClick={() => escolher("sim")} className="pj-tap" style={botao}>Aceitar</button>
      </div>
    </div>
  );
}
