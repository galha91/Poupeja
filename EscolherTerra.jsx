import { useId, useState } from "react";
import { MapPin, Search } from "lucide-react";
import { procurarConcelho } from "./lib/concelhos";

/*
 * Escolher o concelho pelo nome, para ver postos sem dar a localização.
 * onEscolher recebe { nome, lat, lon }.
 */
export default function EscolherTerra({ onEscolher, foco = false }) {
  const id = useId();
  const [texto, setTexto] = useState("");
  const opcoes = procurarConcelho(texto);
  return (
    <form role="search" onSubmit={(e) => { e.preventDefault(); if (opcoes[0]) onEscolher(opcoes[0]); }}>
      <label htmlFor={id} style={{ display: "block", fontSize: 15, fontWeight: 600, color: "var(--pj-text)", marginBottom: 6 }}>Em que concelho?</label>
      <div style={{ position: "relative" }}>
        <Search size={18} aria-hidden="true" style={{ position: "absolute", left: 14, top: 15, color: "var(--pj-text-muted)" }} />
        <input id={id} type="text" value={texto} onChange={(e) => setTexto(e.target.value)} autoFocus={foco} autoComplete="off" enterKeyHint="search" placeholder="Lisboa, Gaia, Évora…"
          style={{ width: "100%", height: 48, padding: "0 14px 0 42px", borderRadius: 14, border: "1px solid var(--pj-border)", background: "var(--pj-card)", color: "var(--pj-text)", fontSize: 16 }} />
      </div>
      {opcoes.length > 0 && (
        <ul style={{ listStyle: "none", margin: "8px 0 0", padding: 0, borderRadius: 14, border: "1px solid var(--pj-border)", background: "var(--pj-card)", overflow: "hidden" }}>
          {opcoes.map((c, i) => (
            <li key={c.slug} style={{ borderTop: i ? "1px solid var(--pj-subtle)" : 0 }}>
              <button type="button" onClick={() => onEscolher(c)} className="pj-tap flex items-center w-full text-left" style={{ gap: 10, minHeight: 48, padding: "0 14px", border: 0, background: "none", fontSize: 16, color: "var(--pj-text)" }}>
                <MapPin size={17} aria-hidden="true" style={{ flex: "none", color: "var(--pj-brand-ink)" }} /> {c.nome}
              </button>
            </li>
          ))}
        </ul>
      )}
      {texto.trim().length >= 3 && !opcoes.length && (
        <p role="status" style={{ marginTop: 8, fontSize: 15, color: "var(--pj-text-muted)" }}>Não encontro esse concelho. Escreve a sede do concelho; as ilhas não têm dados da DGEG.</p>
      )}
    </form>
  );
}
