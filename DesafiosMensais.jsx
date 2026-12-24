import { useState, useEffect } from "react";
import { Trophy, Flame, Share2, Swords, Lock, Sparkles, ChevronDown, ChevronUp, Check, Lightbulb, Coins } from "lucide-react";
import { eur } from "./lib/formato";
import {
  calcularEstado, calcularConquistas, nivelAtual,
  partilharDesafio, desafiarAmigo, partilharConquista,
  lerDesafio52, alternarSemana52, semanaDoAno, partilharDesafio52,
} from "./lib/desafios";

export default function DesafiosMensais({ setTab }) {
  const [estado, setEstado] = useState(null);
  const [feedback, setFeedback] = useState("");
  const [conquistaAberta, setConquistaAberta] = useState(null);
  const [estado52, setEstado52] = useState(null);
  const [aberto52, setAberto52] = useState(false);
  const [feedback52, setFeedback52] = useState("");

  useEffect(() => {
    setEstado(calcularEstado());
    setEstado52(lerDesafio52());
  }, []);

  if (!estado) return null;

  const { desafio, totalMes, progresso, completo, diasRestantes, streak } = estado;
  const conquistas = calcularConquistas(estado);
  const nFeitas = conquistas.filter(c => c.feito).length;
  const nivel = nivelAtual(estado.totalGeral);
  const pct = Math.round(progresso * 100);
  const semTaloes = estado.nTaloes === 0;

  async function comFeedback(fn, ...args) {
    const r = await fn(...args);
    if (r === "copiado") {
      setFeedback("Copiado ✓");
      setTimeout(() => setFeedback(""), 2500);
    }
  }

  return (
    <div className="px-4 anim-up anim-up-3">

      {/* ── Desafio do mês ── */}
      <div className="card p-5 relative overflow-hidden mb-3">
        <div className="relative z-10">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[14px] flex items-center gap-1.5" style={{ fontWeight: 600, color: "var(--pj-text-muted)" }}>
              <Trophy size={11} /> Desafio do mês
            </p>
            {!completo && (
              <span className="text-[14px] px-2.5 py-1 rounded-full" style={{ fontWeight: 600, background: "var(--pj-subtle)", color: "var(--pj-text-muted)" }}>
                {diasRestantes === 0 ? "Último dia!" : `Faltam ${diasRestantes} dias`}
              </span>
            )}
          </div>

          <p className="font-display leading-tight" style={{ fontSize: "19px", fontWeight: 600, color: "var(--pj-text)", letterSpacing: "-0.01em" }}>
            {desafio.emoji} {desafio.nome}
          </p>
          <p className="text-[15px] mt-1" style={{ color: "var(--pj-text-muted)" }}>
            {completo
              ? `Conseguiste! Poupaste ${eur(totalMes, 2)} € este mês.`
              : `Poupa ${desafio.meta} € nas compras até ao fim do mês`}
          </p>

          {/* Barra de progresso */}
          <div className="mt-4">
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-display text-[16px]" style={{ fontWeight: 600, color: "var(--pj-text)" }}>{eur(totalMes, 2)} €</span>
              <span className="text-[14px]" style={{ fontWeight: 600, color: "var(--pj-text-faint)" }}>{desafio.meta} €</span>
            </div>
            <div className="h-3 rounded-full overflow-hidden" style={{ background: "var(--pj-border)" }}>
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{ width: `${Math.max(pct, 3)}%`, background: "var(--pj-brand)" }}
              />
            </div>
            <p className="text-[14px] mt-1.5" style={{ fontWeight: 600, color: "var(--pj-text-faint)" }}>
              {completo ? "Desafio completo. Partilha a tua vitória!" : `${pct}%. ${semTaloes ? "Guarda o primeiro talão para começar" : "Estás no bom caminho"}`}
            </p>
          </div>

          {/* Ações */}
          <div className="mt-4 flex gap-2 flex-wrap">
            {semTaloes ? (
              <button
                onClick={() => setTab("taloes")}
                className="press pj-tap inline-flex items-center gap-1.5 text-[15px] px-4 min-h-[46px] rounded-xl"
                style={{ fontWeight: 600, background: "var(--pj-brand)", color: "#fff" }}
              >
                <Sparkles size={12} /> Começar agora
              </button>
            ) : (
              <button
                onClick={() => comFeedback(partilharDesafio, estado)}
                className="press pj-tap inline-flex items-center gap-1.5 text-[15px] px-4 min-h-[46px] rounded-xl"
                style={{ fontWeight: 600, background: "var(--pj-brand)", color: "#fff" }}
              >
                <Share2 size={12} /> {feedback || (completo ? "Partilhar vitória" : "Partilhar progresso")}
              </button>
            )}
            <button
              onClick={() => comFeedback(desafiarAmigo, estado)}
              className="press pj-tap inline-flex items-center gap-1.5 text-[15px] px-4 min-h-[46px] rounded-xl"
              style={{ fontWeight: 600, background: "var(--pj-subtle)", color: "var(--pj-text-muted)" }}
            >
              <Swords size={12} /> Desafiar um amigo
            </button>
          </div>

          {/* Dica */}
          <p className="text-[14px] mt-3 leading-relaxed flex items-start gap-1.5" style={{ color: "var(--pj-text-faint)" }}><Lightbulb size={11} className="flex-none mt-px" /> <span>{desafio.dica}</span></p>
        </div>
      </div>

      {/* ── Streak + Nível ── */}
      <div className={`grid ${streak > 0 ? "grid-cols-2" : ""} gap-3 mb-3`}>
        {streak > 0 && <div className="card p-4 flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-2xl flex items-center justify-center flex-shrink-0"
            style={{ background: streak > 0 ? "var(--pj-brand-wash)" : "var(--pj-subtle)" }}
          >
            <Flame size={20} style={{ color: streak > 0 ? "var(--pj-brand-ink)" : "var(--pj-text-faint)" }} />
          </div>
          <div>
            <p className="font-display leading-none" style={{ fontSize: "18px", fontWeight: 600, color: "var(--pj-text)" }}>{streak}</p>
            <p className="text-[14px] mt-0.5" style={{ fontWeight: 600, color: "var(--pj-text-faint)" }}>
              {streak === 1 ? "semana seguida" : "semanas seguidas"}
            </p>
          </div>
        </div>}
        <div className="card p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center flex-shrink-0 text-lg" style={{ background: "var(--pj-subtle)" }}>
            {nivel.emoji}
          </div>
          <div className="min-w-0">
            <p className="text-[15px] leading-tight" style={{ fontWeight: 700, color: "var(--pj-text)" }}>{nivel.nome}</p>
            <p className="text-[14px] mt-0.5" style={{ fontWeight: 600, color: "var(--pj-text-faint)" }}>
              {nivel.proximo ? `Faltam ${Math.ceil(nivel.proximo.min - estado.totalGeral)} € para ${nivel.proximo.nome}` : "Nível máximo!"}
            </p>
          </div>
        </div>
      </div>

      {/* ── Conquistas ── */}
      <div className="card p-4">
        <div className="flex items-center justify-between mb-3">
          <p className="text-[15px] flex items-center gap-1.5" style={{ fontWeight: 700, color: "var(--pj-text)" }}>
            <Trophy size={13} style={{ color: "var(--pj-brand-ink)" }} /> Conquistas
          </p>
          <span className="text-[14px]" style={{ fontWeight: 700, color: "var(--pj-text-faint)" }}>{nFeitas}/{conquistas.length}</span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {conquistas.map(c => (
            <button
              key={c.id}
              onClick={() => setConquistaAberta(conquistaAberta === c.id ? null : c.id)}
              className="press pj-tap flex flex-col items-center gap-1 py-2 rounded-xl transition-all"
              style={{ background: "var(--pj-subtle)", opacity: c.feito ? 1 : 0.55 }}
            >
              <span className="text-xl" style={{ filter: c.feito ? "none" : "grayscale(1)" }}>
                {c.feito ? c.emoji : <Lock size={16} style={{ color: "var(--pj-text-faint)" }} className="mx-auto" />}
              </span>
              <span className="text-[13px] text-center leading-tight px-0.5" style={{ fontWeight: 700, color: c.feito ? "var(--pj-brand-ink)" : "var(--pj-text-faint)" }}>
                {c.nome}
              </span>
            </button>
          ))}
        </div>

        {/* Detalhe da conquista selecionada */}
        {conquistaAberta && (() => {
          const c = conquistas.find(x => x.id === conquistaAberta);
          if (!c) return null;
          return (
            <div className="mt-3 p-3 rounded-xl flex items-center justify-between gap-2" style={{ background: "var(--pj-subtle)" }}>
              <p className="text-[14px]" style={{ fontWeight: 600, color: "var(--pj-text-muted)" }}>
                {c.emoji} <strong style={{ color: "var(--pj-text)" }}>{c.nome}</strong> — {c.desc} {c.feito ? "✓" : ""}
              </p>
              {c.feito && (
                <button
                  onClick={() => comFeedback(partilharConquista, c)}
                  className="press pj-tap flex-shrink-0 inline-flex items-center gap-1 text-[14px] px-3 min-h-[44px] rounded-lg"
                  style={{ fontWeight: 700, color: "var(--pj-brand-ink)", background: "var(--pj-brand-wash)" }}
                >
                  <Share2 size={10} /> Partilhar
                </button>
              )}
            </div>
          );
        })()}
      </div>

      {/* ── Desafio das 52 Semanas ── */}
      {estado52 && (
        <div className="card p-4 mt-3 overflow-hidden">
          <button
            onClick={() => setAberto52(a => !a)}
            className="press pj-tap w-full flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2.5 text-left">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-base" style={{ background: "var(--pj-subtle)" }}><Coins size={18} aria-hidden="true" style={{ color: "var(--pj-brand-ink)" }} /></div>
              <div>
                <p className="text-[15px] leading-tight" style={{ fontWeight: 700, color: "var(--pj-text)" }}>Desafio das 52 Semanas</p>
                <p className="text-[14px] mt-0.5" style={{ fontWeight: 600, color: "var(--pj-text-faint)" }}>
                  {estado52.ativo
                    ? `${estado52.total} € de 1378 € · ${estado52.semanas.size}/52 semanas`
                    : "O desafio mais famoso de Portugal: 1378 € num ano"}
                </p>
              </div>
            </div>
            {aberto52 ? <ChevronUp size={16} style={{ color: "var(--pj-text-faint)" }} className="flex-shrink-0" /> : <ChevronDown size={16} style={{ color: "var(--pj-text-faint)" }} className="flex-shrink-0" />}
          </button>

          {aberto52 && (
            <div className="mt-4 anim-up">
              <p className="text-[14px] leading-relaxed mb-3" style={{ color: "var(--pj-text-muted)" }}>
                Semana 1 guarda <strong style={{ color: "var(--pj-text)" }}>1 €</strong>, semana 2 guarda <strong style={{ color: "var(--pj-text)" }}>2 €</strong>… semana 52 guarda <strong style={{ color: "var(--pj-text)" }}>52 €</strong>.
                No fim do ano tens <strong style={{ color: "var(--pj-text)" }}>1378 €</strong> de lado. Toca nas semanas que já cumpriste:
              </p>

              {/* Barra */}
              <div className="h-2 rounded-full overflow-hidden mb-1.5" style={{ background: "var(--pj-border)" }}>
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.max((estado52.total / 1378) * 100, estado52.total > 0 ? 2 : 0)}%`, background: "var(--pj-brand)" }}
                />
              </div>
              <p className="text-[14px] mb-3" style={{ fontWeight: 600, color: "var(--pj-text-faint)" }}>
                {estado52.total} € guardados · estamos na semana {semanaDoAno()} do ano
              </p>

              {/* Grelha 52 semanas */}
              <div className="grid grid-cols-7 gap-1.5 mb-4">
                {Array.from({ length: 52 }, (_, i) => i + 1).map(n => {
                  const feita = estado52.semanas.has(n);
                  const atual = n === semanaDoAno();
                  return (
                    <button
                      key={n}
                      onClick={() => setEstado52(alternarSemana52(n))}
                      className="press pj-tap aspect-square rounded-lg flex items-center justify-center text-[14px] transition-all"
                      style={{
                        fontWeight: 700,
                        background: feita ? "var(--pj-brand)" : atual ? "var(--pj-brand-wash)" : "var(--pj-subtle)",
                        color: feita ? "#fff" : atual ? "var(--pj-brand-ink)" : "var(--pj-text-faint)",
                        border: atual && !feita ? "1.5px solid var(--pj-brand-ink)" : "1.5px solid transparent",
                      }}
                    >
                      {feita ? <Check size={11} strokeWidth={3.5} /> : n}
                    </button>
                  );
                })}
              </div>

              {estado52.ativo && (
                <button
                  onClick={async () => {
                    const r = await partilharDesafio52(estado52);
                    if (r === "copiado") { setFeedback52("Copiado ✓"); setTimeout(() => setFeedback52(""), 2500); }
                  }}
                  className="press pj-tap w-full inline-flex items-center justify-center gap-1.5 text-[15px] px-4 py-2.5 rounded-xl"
                  style={{ fontWeight: 700, background: "var(--pj-brand)", color: "#fff" }}
                >
                  <Share2 size={12} /> {feedback52 || "Partilhar o meu progresso"}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <p className="text-[14px] text-center mt-4" style={{ color: "var(--pj-text-faint)" }}>
        Tudo calculado a partir dos teus talões. Guarda talões para subir de nível.
      </p>
    </div>
  );
}
