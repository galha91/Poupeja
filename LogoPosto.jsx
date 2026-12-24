import { useEffect, useRef, useState } from "react";
import { Fuel } from "lucide-react";

/*
 * O ícone da marca de um posto, tirado do site da própria marca (o mesmo
 * serviço do LogoMini). Sem ícone, uma bomba — nunca as iniciais nem um
 * logótipo desenhado por nós.
 */
const DOMINIOS = [
  ["galp", "galp.com"], ["bp", "bp.com"], ["shell", "shell.com"], ["repsol", "repsol.pt"], ["cepsa", "moeve.pt"], ["moeve", "moeve.pt"],
  ["prio", "prio.pt"], ["intermarch", "intermarche.pt"], ["auchan", "auchan.pt"], ["petroprix", "petroprix.com"], ["total", "totalenergies.com"],
  ["esso", "esso.com"], ["plenergy", "plenergy.pt"], ["leclerc", "e-leclerc.pt"], ["pingo doce", "pingodoce.pt"], ["continente", "continente.pt"],
];
export function dominioDoPosto(nome) {
  const palavras = ` ${String(nome || "").toLowerCase().replace(/[.,/()-]/g, " ").replace(/\s+/g, " ")} `.replace(" e leclerc", " leclerc");
  const d = DOMINIOS.find(([k]) => palavras.includes(` ${k}`));
  return d ? d[1] : null;
}

export default function LogoPosto({ posto, size = 44 }) {
  const dominio = dominioDoPosto(posto);
  const [falhou, setFalhou] = useState(false);
  const img = useRef(null);
  useEffect(() => { setFalhou(false); }, [dominio]);
  // O erro pode chegar antes de o React ouvir.
  useEffect(() => { const i = img.current; if (i && i.complete && !i.naturalWidth) setFalhou(true); }, [dominio]);
  return (
    <span aria-hidden="true" className="flex items-center justify-center" style={{ width: size, height: size, flex: "none", borderRadius: Math.round(size * 0.27), overflow: "hidden", background: "#fff", border: "1px solid var(--pj-border)", color: "#0b6b4f" }}>
      {dominio && !falhou
        ? <img ref={img} src={`https://www.google.com/s2/favicons?domain=${dominio}&sz=128`} alt="" width={size} height={size} loading="lazy" referrerPolicy="no-referrer" onError={() => setFalhou(true)} style={{ width: "74%", height: "74%", objectFit: "contain" }} />
        : <Fuel size={Math.round(size * 0.5)} strokeWidth={1.8} />}
    </span>
  );
}
