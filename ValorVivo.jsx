import { useEffect, useRef, useState } from "react";
import { eur } from "./lib/formato";

/* Um número que conta até ao valor novo em vez de saltar. Com "reduzir
   movimento" salta. O valor final é lido por leitores de ecrã à parte. */
export default function ValorVivo({ v, casas = 2, ms = 450 }) {
  const [x, setX] = useState(v);
  const atual = useRef(v);
  useEffect(() => {
    if (atual.current === v) return;
    const ini = atual.current, t0 = performance.now();
    if (!Number.isFinite(ini) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { atual.current = v; setX(v); return; }
    let id;
    const anda = (t) => {
      const k = Math.max(0, Math.min(1, (t - t0) / ms));
      atual.current = k < 1 ? ini + (v - ini) * (1 - (1 - k) ** 3) : v;
      setX(atual.current);
      if (k < 1) id = requestAnimationFrame(anda);
    };
    id = requestAnimationFrame(anda);
    return () => cancelAnimationFrame(id);
  }, [v, ms]);
  return <>{eur(x, casas)}</>;
}
