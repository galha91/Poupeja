import { TEXTO_SELO } from "./lib/seloLista";

/* "bom preço" ou "acima do habitual", face aos últimos 30 dias. */
export default function SeloPreco({ selo, style }) {
  if (!selo) return null;
  const bom = selo.tipo === "bom";
  return (
    <span style={{ display: "inline-block", padding: "1px 8px", borderRadius: 999, fontSize: 14, fontWeight: 700, whiteSpace: "nowrap",
      background: bom ? "var(--pj-brand-wash)" : "var(--pj-subtle)", color: bom ? "var(--pj-brand-ink)" : "var(--pj-text)", ...style }}>
      {TEXTO_SELO[selo.tipo]}
    </span>
  );
}
