import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { Check, Pause, Play, Plus } from "lucide-react";
import { evento } from "./lib/analytics";
import ValorVivo from "./ValorVivo";
import LogoMini from "./LogoMini";
import Mealheiro from "./Mealheiro";

const PainelCobertura = dynamic(() => import("./Cobertura").then((m) => m.PainelCobertura), { ssr: false });

/*
 * A corrida dos preços (24/12/2026): o mesmo artigo em cada cadeia, um artigo
 * de cada vez. A cada troca as cadeias mudam de lugar, as barras ajustam-se e
 * cai uma moeda no mealheiro. Substitui a lista parada de seis preços, que
 * era alta e só dizia quem ganhava, não quanto.
 *
 * Barra = preço: a mais curta é a mais barata. O amarelo é o que se poupa
 * face à mais cara. Anda sozinha só enquanto está à vista, pára com o botão
 * ou quando se escolhe um artigo, e não se mexe com "reduzir movimento".
 */
const PASSO = 4200;
const LINHA = 54;

export default function Corrida({ cabaz, melhores, escolhidos, onAlternar }) {
  const artigos = useMemo(() => [
    ...(cabaz ? [{ nome: `${cabaz.artigos.length} básicos`, unidade: "", ofertas: cabaz.porLoja.slice(0, 4).map((l) => ({ loja: l.nome, valor: l.total })), menos: Math.round((1 - cabaz.porLoja[0].total / cabaz.porLoja[Math.min(3, cabaz.porLoja.length - 1)].total) * 100) }] : []),
    ...(melhores?.artigos || []),
  ], [cabaz, melhores]);
  const lojas = useMemo(() => [...new Set(artigos.flatMap((a) => a.ofertas.map((o) => o.loja)))], [artigos]);
  const linhas = Math.max(0, ...artigos.map((a) => a.ofertas.length));
  const [i, setI] = useState(0);
  const [anda, setAnda] = useState(false);
  const [aVista, setAVista] = useState(true);
  const [quais, setQuais] = useState(false);
  const caixa = useRef(null);

  useEffect(() => {
    if (artigos.length > 1 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) setAnda(true);
    if (!caixa.current || !("IntersectionObserver" in window)) return;
    const o = new IntersectionObserver(([e]) => setAVista(e.isIntersecting), { threshold: 0.3 });
    o.observe(caixa.current);
    return () => o.disconnect();
  }, [artigos.length]);

  useEffect(() => {
    if (!anda || !aVista) return;
    const id = setTimeout(() => setI((x) => (x + 1) % artigos.length), PASSO);
    return () => clearTimeout(id);
  }, [anda, aVista, i, artigos.length]);

  if (!artigos.length) return null;
  const a = artigos[i % artigos.length];
  const caro = a.ofertas[a.ofertas.length - 1];
  const junto = a.lista && escolhidos.includes(a.lista);
  const un = a.unidade && a.unidade !== "un" ? `/${a.unidade}` : "";

  return (
    <div ref={caixa} role="group" aria-label="Comparação de preços, artigo a artigo">
      <div className="flex items-end justify-between" style={{ marginTop: 6, gap: 8 }}>
        <div key={i} className="pj-troca" style={{ minWidth: 0, paddingBottom: 16 }}>
          <p className="font-display" style={{ fontSize: 28, fontWeight: 600, lineHeight: 1.1, letterSpacing: "-0.02em", color: "#fff" }}>{a.nome}</p>
          <p style={{ fontSize: 16, lineHeight: 1.35, color: "#e3efe9", marginTop: 5 }}>
            <strong style={{ color: "var(--pj-acao)", fontWeight: 700 }}>menos {a.menos}%</strong><br />que no {caro.loja}
          </p>
        </div>
        <Mealheiro key={`m${i}`} tamanho={132} style={{ marginRight: 4 }} />
      </div>

      {/* A posição de cada cadeia é a classificação: muda de lugar em vez de piscar. */}
      <ol style={{ listStyle: "none", padding: 0, margin: 0, position: "relative", height: linhas * LINHA - 6 }}>
        {lojas.map((loja) => {
          const p = a.ofertas.findIndex((o) => o.loja === loja);
          const o = a.ofertas[p];
          const fora = p < 0;
          const ganha = p === 0;
          // Nunca abaixo de 64%, para caberem o ícone, o nome e o preço.
          const largura = o ? 64 + 36 * Math.max(0, 1 - (1 - o.valor / caro.valor) / 0.38) : 64;
          return (
            <li key={loja} aria-hidden={fora} className="pj-corre" style={{ position: "absolute", left: 0, right: 0, top: 0, height: LINHA - 6, transform: `translateY(${(fora ? linhas - 1 : p) * LINHA}px)`, opacity: fora ? 0 : 1, zIndex: ganha ? 2 : 1 }}>
              <div className="pj-corre flex items-center" style={{ width: `${largura}%`, height: "100%", gap: 10, padding: "0 14px 0 8px", borderRadius: 14, background: ganha ? "#fff" : "var(--pj-topo-fundo)", color: ganha ? "#0b6b4f" : "#fff" }}>
                <LogoMini loja={loja} px={34} />
                <span className="truncate" style={{ flex: 1, minWidth: 0, fontSize: 16, fontWeight: ganha ? 700 : 500 }}>{loja}</span>
                <span className="pj-num" style={{ fontSize: ganha ? 19 : 16, fontWeight: 700, whiteSpace: "nowrap" }}>
                  {o ? <ValorVivo v={o.valor} ms={600} /> : ""} €<span style={{ fontSize: 13, fontWeight: 600 }}>{un}</span>
                </span>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="flex items-center" style={{ gap: 4, marginTop: 8 }}>
        <div className="flex" style={{ flex: 1, gap: 5 }}>
          {artigos.map((x, k) => (
            <button key={x.nome} type="button" aria-label={x.nome} aria-current={k === i ? "true" : undefined} onClick={() => { setAnda(false); setI(k); evento("inicio_corrida", { acao: "escolher" }); }}
              style={{ flex: 1, height: 44, padding: 0, border: 0, background: "none", display: "flex", alignItems: "center" }}>
              <span style={{ display: "block", width: "100%", height: 4, borderRadius: 2, overflow: "hidden", background: "rgba(255,255,255,0.28)" }}>
                {k === i && <span key={`${i}${anda}`} className={anda ? "pj-passo" : undefined} style={{ display: "block", height: "100%", background: "#fff", animationDuration: `${PASSO}ms`, animationPlayState: aVista ? "running" : "paused" }} />}
              </span>
            </button>
          ))}
        </div>
        {artigos.length > 1 && (
          <button type="button" aria-label={anda ? "Parar" : "Continuar"} onClick={() => setAnda(!anda)} className="pj-tap flex items-center justify-center" style={{ width: 44, height: 44, marginRight: -10, border: 0, background: "none", color: "#fff" }}>
            {anda ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
          </button>
        )}
      </div>

      {a.lista && (
        <button type="button" aria-pressed={junto} onClick={() => { setAnda(false); onAlternar(a.lista); evento("inicio_corrida", { acao: "juntar" }); }} className="pj-tap press flex items-center justify-center w-full"
          style={{ minHeight: 48, gap: 7, borderRadius: 14, border: `1.5px solid ${junto ? "#fff" : "rgba(255,255,255,0.42)"}`, background: junto ? "#fff" : "transparent", color: junto ? "#0b6b4f" : "#fff", fontSize: 16, fontWeight: 600 }}>
          {junto ? <Check size={17} strokeWidth={2.5} /> : <Plus size={17} strokeWidth={2.5} />}{junto ? "Na tua lista" : `Juntar ${a.nome.toLowerCase()} à lista`}
        </button>
      )}
      {!a.lista && <div style={{ height: 48 }} />}
      <p style={{ fontSize: 14, color: "#e3efe9", marginTop: 10, lineHeight: 1.45 }}>
        Preços de ontem e hoje nos sites das lojas.{" "}
        <button type="button" className="pj-alvo" onClick={() => { setQuais(true); evento("cobertura_ver"); }} style={{ background: "none", border: 0, padding: 0, color: "#fff", fontSize: 14, textDecoration: "underline", textUnderlineOffset: 2 }}>Ver quais</button>
        {/* Portal: este ecrã vive num contentor animado, que cortava o painel. */}
        {quais && createPortal(<PainelCobertura onFechar={() => setQuais(false)} />, document.body)}
      </p>
    </div>
  );
}
