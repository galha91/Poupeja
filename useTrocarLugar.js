import { useLayoutEffect, useRef } from "react";

/*
 * Quando uma lista muda de ordem, cada filho desliza do sítio antigo para o
 * novo em vez de saltar. Uso: <div ref={useTrocarLugar(chaveDaOrdem)}> com
 * `data-id` nos filhos. Só os que se veem perto do ecrã se mexem.
 */
const useLayout = typeof window === "undefined" ? () => {} : useLayoutEffect;
export default function useTrocarLugar(ordem) {
  const caixa = useRef(null);
  const antes = useRef(new Map());
  useLayout(() => {
    const c = caixa.current;
    if (!c) return;
    const base = c.getBoundingClientRect().top;
    const agora = new Map();
    const parado = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const f of c.children) {
      const id = f.dataset.id;
      if (!id) continue;
      const y = f.getBoundingClientRect().top - base;
      agora.set(id, y);
      const d = antes.current.has(id) ? antes.current.get(id) - y : 0;
      if (!parado && Math.abs(d) > 1 && y + base < window.innerHeight * 1.5 && f.animate) {
        const de = Math.max(-window.innerHeight, Math.min(window.innerHeight, d));
        f.animate([{ transform: `translateY(${de}px)` }, { transform: "none" }], { duration: 480, easing: "cubic-bezier(.22,.9,.3,1)" });
      }
    }
    antes.current = agora;
  }, [ordem]);
  return caixa;
}
