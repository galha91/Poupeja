import { useCallback, useState } from "react";
import { Store } from "lucide-react";
import { iconeDaLoja } from "./lib/logosLojas";

/*
 * Ícone oficial de um supermercado nos ecrãs da app — o do próprio site da
 * cadeia. O Clearbit, que vinha primeiro, fechou; e as letras desenhadas à
 * mão de public/logos passavam por logótipos. Sem ícone fica uma loja.
 */
/* O fundo do chip fica claro nos dois temas, de propósito: os logótipos dos
   supermercados são desenhados para fundo claro e perdem-se num fundo escuro.
   Por isso `bg` é hex literal e não um token. */
export default function LogoLoja({ loja, size = 44, radius = 12, bg = "#eeece4" }) {
  const url = iconeDaLoja(loja);
  const [falhou, setFalhou] = useState(false);
  const ver = useCallback((img) => { if (img?.complete && !img.naturalWidth) setFalhou(true); }, []);
  return (
    <div className="flex items-center justify-center flex-none overflow-hidden" style={{ width: size, height: size, borderRadius: radius, background: bg, color: "#0b6b4f" }}>
      {url && !falhou
        ? <img ref={ver} src={url} alt={loja} referrerPolicy="no-referrer" onError={() => setFalhou(true)} style={{ width: "100%", height: "100%", objectFit: "contain", padding: Math.round(size * 0.14) }} />
        : <Store size={Math.round(size * 0.5)} strokeWidth={1.9} role="img" aria-label={loja} />}
    </div>
  );
}
