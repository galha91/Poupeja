import { useEffect, useMemo, useState } from "react";
import { ClipboardPaste, X } from "lucide-react";
import { lerListaColada } from "./lib/colarLista";
import { textoPeso } from "./lib/quantidadeFresca";

/*
 * Colar uma lista do WhatsApp ou das notas. Mostra o que percebeu antes de
 * juntar: o que não interessa tira-se com a cruz. O texto não sai do telemóvel.
 */
export default function ColarLista({ inicial = "", catalogo, onJuntar }) {
  const [texto, setTexto] = useState(inicial);
  const [fora, setFora] = useState(() => new Set());
  const [podeLer, setPodeLer] = useState(false);
  useEffect(() => { setPodeLer(!!navigator.clipboard?.readText); }, []);
  const lido = useMemo(() => lerListaColada(texto, catalogo?.doCatalogo), [texto, catalogo]);
  const artigos = lido.artigos.filter((a) => !fora.has(a.nome));
  const mudar = (t) => { setTexto(t); setFora(new Set()); };

  async function lerCopiado() {
    try { const t = await navigator.clipboard.readText(); if (t.trim()) mudar(t); } catch { setPodeLer(false); }
  }

  return (
    <div style={{ padding: "14px 16px 0" }}>
      <label htmlFor="pj-colar" style={{ display: "block", fontSize: 16, fontWeight: 600, color: "var(--pj-text)" }}>Cola aqui a tua lista</label>
      <p style={{ fontSize: 15, color: "var(--pj-text-muted)", lineHeight: 1.45, marginTop: 2 }}>Do WhatsApp ou das notas. Um artigo por linha, ou separados por vírgulas.</p>
      <textarea id="pj-colar" value={texto} onChange={(e) => mudar(e.target.value)} rows={lido.artigos.length ? 3 : 6} placeholder={"2 leites\npão\n1 kg de bananas\novos"}
        style={{ width: "100%", marginTop: 10, padding: 12, borderRadius: 14, border: "1px solid var(--pj-border)", background: "var(--pj-surface)", color: "var(--pj-text)", fontSize: 16, lineHeight: 1.45, resize: "vertical" }} />
      {podeLer && !texto.trim() && (
        <button type="button" onClick={lerCopiado} className="pj-tap press w-full flex items-center justify-center" style={{ gap: 8, minHeight: 48, marginTop: 8, borderRadius: 14, border: "1px solid var(--pj-border)", background: "var(--pj-card)", fontSize: 16, fontWeight: 600, color: "var(--pj-brand-ink)" }}>
          <ClipboardPaste size={18} aria-hidden /> Colar o que copiei
        </button>
      )}
      {artigos.length > 0 && (
        <ul aria-label="Artigos encontrados" style={{ marginTop: 8 }}>
          {artigos.map((a, i) => (
            <li key={a.nome} className="flex items-center" style={{ listStyle: "none", minHeight: 52, borderTop: i ? "1px solid var(--pj-subtle)" : "none" }}>
              <span className="flex-1 min-w-0">
                <span className="block truncate" style={{ fontSize: 17, fontWeight: 500, color: "var(--pj-text)" }}>{a.nome}</span>
                {(a.palavra || a.geral) && <span className="block" style={{ fontSize: 14, color: "var(--pj-text-muted)" }}>{a.palavra ? `Escreveste «${a.palavra}»` : "Muito geral para ter preço"}</span>}
              </span>
              <span className="pj-num flex-none" style={{ fontSize: 15, fontWeight: 600, color: "var(--pj-text)", paddingLeft: 8 }}>{a.kg ? textoPeso(a.kg) : a.qty > 1 ? `${a.qty}×` : ""}</span>
              <button type="button" onClick={() => setFora((s) => new Set(s).add(a.nome))} aria-label={`Não juntar ${a.nome}`} className="pj-tap flex items-center justify-center flex-none"
                style={{ width: 44, height: 44, marginRight: -10, background: "transparent", border: 0, color: "var(--pj-text-faint)" }}><X size={18} /></button>
            </li>
          ))}
        </ul>
      )}
      {lido.ignoradas > 0 && <p style={{ fontSize: 14, color: "var(--pj-text-muted)", marginTop: 6 }}>{lido.ignoradas === 1 ? "1 linha não parecia um artigo e ficou de fora." : `${lido.ignoradas} linhas não pareciam artigos e ficaram de fora.`}</p>}
      <div className="sticky bottom-0" style={{ padding: "12px 0 16px", background: "var(--pj-card)" }}>
        <button type="button" disabled={!artigos.length} onClick={() => onJuntar(artigos)} className="pj-tap press w-full"
          style={{ minHeight: 52, borderRadius: 16, border: 0, fontSize: 17, fontWeight: 700, background: artigos.length ? "var(--pj-brand)" : "var(--pj-subtle)", color: artigos.length ? "#fff" : "var(--pj-text-muted)" }}>
          {artigos.length ? `Juntar ${artigos.length === 1 ? "1 artigo" : `${artigos.length} artigos`}` : "Juntar à lista"}
        </button>
      </div>
    </div>
  );
}
