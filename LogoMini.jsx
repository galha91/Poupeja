import { LOGO } from "./lib/logosLojas";

/*
 * O logótipo de uma cadeia nas listas de preços: um quadrado branco com o
 * ficheiro local de public/logos (ou a inicial). Sem JavaScript nem pedidos
 * a sites de fora, para poder aparecer dezenas de vezes numa página pública.
 */
export default function LogoMini({ loja, px = 28 }) {
  const f = LOGO[loja];
  return (
    <span aria-hidden="true" className="flex items-center justify-center" style={{ width: px, height: px, flex: "none", borderRadius: Math.round(px * 0.28), background: "#fff", border: "1px solid rgba(20,35,28,0.1)", overflow: "hidden" }}>
      {f
        ? <img src={`/logos/${f}.svg`} alt="" width={px - 8} height={px - 8} loading="lazy" decoding="async" style={{ width: px - 8, height: px - 8, objectFit: "contain", borderRadius: 4 }} />
        : <span style={{ fontSize: px * 0.46, fontWeight: 700, color: "#0b6b4f" }}>{(loja || "?")[0]}</span>}
    </span>
  );
}
