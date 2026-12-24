import { useState, useEffect } from "react";
import { RefreshCw, AlertCircle, ChevronRight, ExternalLink } from "lucide-react";
import LogoLoja from "./LogoLoja";
import FolhetoViewer from "./FolhetoViewer";
import { embutivel } from "./lib/folhetos-embed";

function CardSkeleton() {
  return (
    <div
      className="p-4 flex flex-col items-center gap-3 animate-pulse"
      style={{ background: "var(--pj-card)", borderRadius: 16, border: "1px solid var(--pj-border)" }}
    >
      <div style={{ width: 56, height: 56, borderRadius: 14, background: "var(--pj-subtle)" }} />
      <div style={{ height: 10, width: 80, borderRadius: 999, background: "var(--pj-subtle)" }} />
      <div style={{ height: 8, width: 56, borderRadius: 999, background: "var(--pj-border)" }} />
    </div>
  );
}

export default function SecaoFolhetos() {
  const [aberto, setAberto] = useState(null); // folheto aberto dentro da app
  const [folhetos, setFolhetos] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [erro, setErro]         = useState(false);

  function carregar() {
    setLoading(true);
    setErro(false);
    fetch("/api/folhetos")
      .then(r => r.json())
      .then(json => {
        setFolhetos(json.folhetos || []);
        setLoading(false);
      })
      .catch(() => { setErro(true); setLoading(false); });
  }

  useEffect(() => { carregar(); }, []);

  return (
    <div className="pb-6" style={{ background: "var(--pj-surface)" }}>

      <div className="px-4 pt-2 flex items-center justify-between" style={{ gap: 12 }}>
        <h2 className="font-display" style={{ fontSize: 27, fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1.12, color: "var(--pj-text)" }}>Folhetos da semana</h2>
        <button onClick={carregar} className="pj-tap flex items-center justify-center flex-none" aria-label="Atualizar folhetos" style={{ width: 44, height: 44, border: 0, borderRadius: 14, background: "var(--pj-subtle)", color: "var(--pj-text)" }}>
          <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {/* Erro */}
      {erro && (
        <div
          className="mx-4 mt-4 p-5 text-center anim-up"
          style={{ background: "var(--pj-card)", borderRadius: 16, border: "1px solid var(--pj-border)" }}
        >
          <AlertCircle size={28} style={{ color: "var(--pj-danger)" }} className="mx-auto mb-2" />
          <p className="font-display" style={{ fontSize: 15, fontWeight: 600, color: "var(--pj-text)", marginBottom: 12 }}>
            Não conseguimos carregar os folhetos
          </p>
          <button
            onClick={carregar}
            className="pj-tap"
            style={{ fontSize: 13, fontWeight: 600, color: "white", background: "var(--pj-brand)", padding: "10px 20px", borderRadius: 12 }}
          >
            Tentar de novo
          </button>
        </div>
      )}

      {/* Grid */}
      <div className="px-4 pt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
        {loading
          ? [1, 2, 3, 4].map(i => <CardSkeleton key={i} />)
          : folhetos.map(f => {
              const aqui = embutivel(f.loja);
              return (
                <button key={f.id} onClick={() => (aqui ? setAberto(f) : window.open(f.url, "_blank"))} className="pj-tap press text-left anim-up"
                  style={{ padding: 14, minHeight: 138, display: "flex", flexDirection: "column", justifyContent: "space-between", borderRadius: 20, background: "var(--pj-card)", border: "1px solid var(--pj-border)", color: "var(--pj-text)" }}>
                  <span className="flex items-start justify-between w-full">
                    <LogoLoja loja={f.loja} size={58} radius={16} bg="#fbfaf6" />
                    {aqui ? <ChevronRight size={20} aria-hidden style={{ color: "var(--pj-text-muted)" }} /> : <ExternalLink size={18} aria-hidden style={{ color: "var(--pj-text-muted)" }} />}
                  </span>
                  {/* Sem validade: a que havia era a semana civil, não a de cada
                      cadeia (ver lib/semana-atual.js). */}
                  <span>
                    <span className="block" style={{ fontSize: 17, fontWeight: 600, lineHeight: 1.25 }}>{f.loja}</span>
                    <span className="block" style={{ fontSize: 14, color: "var(--pj-text-muted)", marginTop: 2 }}>{aqui ? "Abre aqui" : "No site da loja"}</span>
                  </span>
                </button>
              );
            })}
      </div>

      {aberto && <FolhetoViewer folheto={aberto} onFechar={() => setAberto(null)} />}
    </div>
  );
}
