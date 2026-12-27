import { Component } from "react";
import { metrica } from "./lib/analytics";
import { recarregarSeChunk } from "./lib/recargaChunk";

/*
 * Um erro a desenhar um ecrã fica nesse ecrã. Sem isto, o React desmonta tudo
 * e a app fica em branco. Mudar de ecrã (`chave`) volta a tentar.
 */
export default class LimiteErro extends Component {
  state = { falhou: false };

  static getDerivedStateFromError() { return { falhou: true }; }

  componentDidCatch(e) {
    const msg = `${e?.name || ""}: ${e?.message || e}`;
    if (recarregarSeChunk(msg)) return;
    try { metrica({ tipo: "erro", chave: this.props.pagina || "/", detalhe: `ecrã ${this.props.chave || ""}: ${msg}` }); } catch {}
  }

  componentDidUpdate(antes) {
    if (this.state.falhou && antes.chave !== this.props.chave) this.setState({ falhou: false });
  }

  render() {
    if (!this.state.falhou) return this.props.children;
    return (
      <div role="alert" style={{ maxWidth: 420, margin: "0 auto", padding: "72px 24px 120px", textAlign: "center", color: "var(--pj-text)" }}>
        <p className="font-display" style={{ fontSize: 22, fontWeight: 600 }}>Este ecrã não abriu</p>
        <p style={{ fontSize: 14.5, color: "var(--pj-text-muted)", marginTop: 8, lineHeight: 1.5 }}>
          O que guardaste continua neste aparelho.
        </p>
        <button type="button" className="pj-tap" onClick={() => window.location.reload()}
          style={{ marginTop: 20, padding: "13px 20px", borderRadius: 14, border: 0, background: "var(--pj-brand)", color: "#fff", fontSize: 15, fontWeight: 600 }}>
          Tentar outra vez
        </button>
      </div>
    );
  }
}
