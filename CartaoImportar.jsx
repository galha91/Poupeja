import { useState } from "react";
import { ClipboardPaste, ArrowRight, X, Play } from "lucide-react";
import { evento } from "./lib/analytics";

/*
 * Entrada para /receitas/importar: no Início e nas Receitas da app e nas
 * páginas de receitas. "Colar link" lê o link copiado (do TikTok) e abre logo
 * a receita importada; sem acesso à área de transferência, abre a página.
 * Pequeno de propósito, para não puxar o importador inteiro.
 *
 * 23/12/2026: quase ninguém importava receitas. O cartão falava de
 * "versão mais barata" e não mostrava o que acontece; agora vê-se: o vídeo de
 * um lado, o preço por pessoa do outro.
 */
export async function colarReceita(onde) {
  evento("receita_importar_cartao", { onde, acao: "colar" });
  let texto = "";
  try { texto = (await navigator.clipboard.readText()) || ""; } catch {}
  const link = texto.match(/https?:\/\/[^\s<>"']+/i)?.[0];
  window.location.href = link ? `/receitas/importar?url=${encodeURIComponent(link)}` : "/receitas/importar";
}

/* Um vídeo no telemóvel, com a etiqueta do preço a sair dele. */
function Video({ foto = "esparguete-bolonhesa", preco = "? €" }) {
  return (
    <div aria-hidden="true" style={{ position: "relative", width: 128, flex: "none", alignSelf: "flex-end" }}>
      <div style={{ position: "relative", height: 150, borderRadius: "18px 18px 0 0", overflow: "hidden", border: "4px solid #14231c", borderBottom: 0, background: "#14231c" }}>
        <img src={`/receitas/fotos/${foto}-480.webp`} alt="" loading="lazy" decoding="async" style={{ width: "100%", height: "100%", objectFit: "cover", opacity: 0.92 }} />
        <span className="flex items-center justify-center" style={{ position: "absolute", left: "50%", top: "42%", transform: "translate(-50%,-50%)", width: 40, height: 40, borderRadius: "50%", background: "rgba(20,35,28,0.72)", color: "#fff" }}>
          <Play size={18} fill="#fff" style={{ marginLeft: 2 }} />
        </span>
      </div>
      <span className="font-display pj-num" style={{ position: "absolute", right: -10, bottom: 12, padding: "8px 12px 9px", borderRadius: 12, background: "var(--pj-acao)", color: "var(--pj-acao-texto)", fontSize: 21, fontWeight: 600, lineHeight: 1, transform: "rotate(-4deg)", whiteSpace: "nowrap" }}>
        {preco}
        <span style={{ display: "block", fontSize: 11.5, fontWeight: 600, marginTop: 3 }}>por pessoa</span>
      </span>
    </div>
  );
}

export default function CartaoImportar({ onde, compacto = false, className = "", style = {}, onFechar = null }) {
  const [a_abrir, setAbrir] = useState(false);
  const colar = () => { setAbrir(true); colarReceita(onde); };

  // Compacto (Receitas, com plano feito): uma linha só, e o toque já cola o link.
  if (compacto) {
    const cartao = (
      <button type="button" onClick={colar} disabled={a_abrir} className={`pj-tap press w-full text-left flex items-center ${onFechar ? "" : className}`}
        style={{ gap: 12, padding: onFechar ? "12px 52px 12px 14px" : "12px 14px", minHeight: 64, borderRadius: 18, border: 0, background: "#084c39", color: "#fff", ...style }}>
        <span className="flex items-center justify-center" style={{ flexShrink: 0, width: 40, height: 40, borderRadius: 13, background: "var(--pj-acao)", color: "var(--pj-acao-texto)" }}>
          <Play size={18} fill="currentColor" style={{ marginLeft: 2 }} />
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="block" style={{ fontSize: 16, fontWeight: 700 }}>{a_abrir ? "A abrir…" : "Viste uma receita no TikTok?"}</span>
          <span className="block" style={{ fontSize: 14, color: "#cfe3d9", marginTop: 1 }}>Cola o link e vê quanto custa</span>
        </span>
        {!onFechar && <ArrowRight size={18} />}
      </button>
    );
    if (!onFechar) return cartao;
    // Com botão de fechar: o X fica por cima, fora do botão que cola o link.
    return (
      <div className={`relative ${className}`}>
        {cartao}
        <button type="button" onClick={onFechar} aria-label="Fechar"
          className="pj-tap absolute flex items-center justify-center"
          style={{ top: "50%", right: 6, transform: "translateY(-50%)", width: 44, height: 44, borderRadius: 12, border: 0, background: "transparent", color: "#fff" }}>
          <X size={18} />
        </button>
      </div>
    );
  }

  return (
    <section aria-label="Receitas do TikTok" className={className} style={{ borderRadius: 24, background: "#084c39", color: "#fff", overflow: "hidden", ...style }}>
      <p className="font-display" style={{ padding: "22px 20px 0", fontSize: 30, fontWeight: 600, lineHeight: 1.08, letterSpacing: "-0.025em" }}>
        Viste no TikTok?<br /><span className="font-display" style={{ color: "var(--pj-acao)" }}>Vê quanto custa.</span>
      </p>
      <div className="flex items-end" style={{ gap: 18, padding: "12px 20px 0" }}>
        <p style={{ flex: 1, minWidth: 0, alignSelf: "flex-start", fontSize: 16, color: "#e3efe9", lineHeight: 1.45, paddingBottom: 18 }}>
          Cola o link: vês os ingredientes, o custo e uma versão mais barata.
        </p>
        <Video />
      </div>
      <div style={{ padding: "0 14px 14px", position: "relative" }}>
        <button type="button" onClick={colar} disabled={a_abrir} className="pj-tap press w-full flex items-center justify-center"
          style={{ minHeight: 54, gap: 9, border: 0, borderRadius: 14, background: "var(--pj-acao)", color: "var(--pj-acao-texto)", fontSize: 17, fontWeight: 700 }}>
          <ClipboardPaste size={18} /> {a_abrir ? "A abrir…" : "Colar o link do vídeo"}
        </button>
        <a href="/receitas/importar" onClick={() => evento("receita_importar_cartao", { onde, acao: "abrir" })} className="flex items-center justify-center"
          style={{ minHeight: 46, marginBottom: -8, fontSize: 15, textAlign: "center", color: "#e3efe9", textDecoration: "underline", textUnderlineOffset: 3 }}>
          Ou de um texto ou fotografia
        </a>
      </div>
    </section>
  );
}
