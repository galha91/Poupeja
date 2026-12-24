import { fotosDe } from "./lib/receitas/fotos";
import { formatarTempo } from "./lib/receitas/tempo";

/*
 * Receitas pela fotografia, em grelha ou em fila. A comida vende-se pelos
 * olhos: as listas mostravam 153 miniaturas de 52 px. Usa só o ficheiro de
 * 480 px (até 35 KB), carregado quando se aproxima do ecrã.
 *   receitas: [{ id, nome, emoji, tempoMin?, custo?, preco? }]
 */
export function CartaoFoto({ r, href = `/receitas/${r.id}`, onClick = null }) {
  const f = fotosDe(r.id);
  const Tag = onClick ? "button" : "a";
  const preco = r.preco || (r.custo ? "€".repeat(r.custo) : null);
  return (
    <Tag {...(onClick ? { type: "button", onClick } : { href })} className="pj-tap press block w-full text-left no-underline" style={{ padding: 0, border: 0, background: "none", color: "var(--pj-text)" }}>
      <span style={{ position: "relative", display: "block", aspectRatio: "1 / 1", borderRadius: 20, overflow: "hidden", background: "var(--pj-menta)" }}>
        {f
          ? <img src={f.pequena} alt="" loading="lazy" decoding="async" width={240} height={240} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
          : <span aria-hidden="true" className="flex items-center justify-center" style={{ position: "absolute", inset: 0, fontSize: 52 }}>{r.emoji}</span>}
        {preco && <span className="pj-num" style={{ position: "absolute", left: 9, bottom: 9, padding: "5px 10px", borderRadius: 11, background: "#fff", color: "#0b6b4f", fontSize: 14, fontWeight: 700 }}>{preco}</span>}
      </span>
      <span style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", fontSize: 15, fontWeight: 600, lineHeight: 1.3, marginTop: 9 }}>{r.nome}</span>
      {(r.tempoMin || r.extra) && <span style={{ display: "block", fontSize: 13, color: "var(--pj-text-muted)", marginTop: 2 }}>{[r.tempoMin && formatarTempo(r.tempoMin), r.extra].filter(Boolean).join(", ")}</span>}
    </Tag>
  );
}

export const GrelhaReceitas = ({ receitas }) => <div className="pj-grelha-receitas">{receitas.map((r) => <CartaoFoto key={r.id} r={r} />)}</div>;
export const FilaReceitas = ({ receitas }) => <div className="pj-fila">{receitas.map((r) => <CartaoFoto key={r.id} r={r} />)}</div>;
