import { useCallback, useState } from "react";
import { Store } from "lucide-react";
import { iconeDaLoja } from "./lib/logosLojas";

/*
 * O ícone oficial de uma cadeia (o do próprio site dela) num quadrado branco.
 * Se não carregar fica o desenho de uma loja: o nome está sempre escrito ao
 * lado. Nunca letras a fazer de logótipo (até 24/12/2026 aparecia "PD" e "A").
 */
export default function LogoMini({ loja, px = 28 }) {
  const url = iconeDaLoja(loja);
  const [falhou, setFalhou] = useState(false);
  // Pode falhar antes de o React chegar à página: aí já não há onError.
  const ver = useCallback((img) => { if (img?.complete && !img.naturalWidth) setFalhou(true); }, []);
  return (
    <span aria-hidden="true" className="flex items-center justify-center" style={{ width: px, height: px, flex: "none", borderRadius: Math.round(px * 0.28), background: "#fff", border: "1px solid rgba(20,35,28,0.1)", overflow: "hidden", color: "#0b6b4f" }}>
      {url && !falhou
        ? <img ref={ver} src={url} alt="" width={px} height={px} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFalhou(true)} style={{ width: "78%", height: "78%", objectFit: "contain" }} />
        : <Store size={Math.round(px * 0.56)} strokeWidth={1.9} />}
    </span>
  );
}
