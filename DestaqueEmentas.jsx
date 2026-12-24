import { useEffect, useState } from "react";
import { ChevronRight, ArrowRight, CalendarDays, Play, UtensilsCrossed } from "lucide-react";

/*
 * O destaque das Ementas — para saltar à vista no Início da app e nas
 * páginas públicas. Fundo menta, como o cartão do jantar (JantarInicio).
 *
 * O selo "Novo" fica até a pessoa abrir as Ementas pela primeira vez
 * (SecaoEmentas marca LS_VISTO).
 */

export const LS_VISTO = "poupeja_ementas_visto";
const LS_PLANO = "poupeja_ementas_plano";

export function jaViuEmentas() {
  try { return !!localStorage.getItem(LS_VISTO); } catch { return true; }
}
export function marcarEmentasVistas() {
  try { localStorage.setItem(LS_VISTO, "1"); } catch {}
}

function SeloNovo() {
  return (
    <span className="text-[10px] font-bold uppercase tracking-[0.1em]"
      style={{ padding: "3px 8px", borderRadius: 8, background: "#e3b341", color: "#2a2208" }}>
      Novo
    </span>
  );
}

/*
 * Cartão grande do Início da app. Sem plano: o convite. Com plano: o
 * jantar de hoje (o mais útil a esta hora) e quantos dias faltam.
 * O motor das receitas só descarrega se houver plano — não pesa no arranque.
 */
function lerPlanoDeHoje() {
  if (typeof window === "undefined") return { hoje: null };
  let plano = null;
  try { plano = JSON.parse(localStorage.getItem(LS_PLANO) || "null"); } catch {}
  if (!plano?.dias?.length) return { hoje: null };
  const n = plano.dias.filter((d) => d.id).length;
  // Plano de uma semana anterior: o "hoje ao jantar" dele já não vale.
  // Pergunta-se pelo desta semana (gera-se nas Receitas, com um toque).
  const seg = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.getTime(); };
  if (plano.criadoEm && seg(plano.criadoEm) < seg(Date.now())) return { hoje: { semanaNova: true, n } };
  const dia = (new Date().getDay() + 6) % 7; // 0 = segunda
  const entrada = plano.dias.find((d) => d.dia === dia && d.id);
  if (!entrada) return { hoje: { semJantar: true, n } };
  return { hoje: { aCarregar: true, n }, entrada };
}

export function CartaoEmentasInicio({ onAbrir }) {
  // Lido logo no 1.º desenho (o Início só desenha isto no browser, depois
  // de ler o localStorage): o cartão não muda de altura depois de aparecer
  // — só o nome da receita de hoje chega um instante depois (motor), e esse
  // ocupa a linha que já lá está.
  const [{ hoje: hojeInicial, entrada }] = useState(lerPlanoDeHoje);
  const [hoje, setHoje] = useState(hojeInicial); // { r, n } | { semJantar, n } | { semanaNova, n } | { aCarregar, n } | null
  const [novo] = useState(() => (typeof window === "undefined" ? false : !jaViuEmentas()));

  useEffect(() => {
    if (!entrada) return;
    import("./lib/receitas/motor")
      .then((m) => { const r = m.receitaPorId(entrada.id); setHoje(r ? { r, n: hojeInicial.n, tempo: m.formatarTempo(r.tempoMin) } : { semJantar: true, n: hojeInicial.n }); })
      .catch(() => setHoje({ semJantar: true, n: hojeInicial.n }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const comPlano = !!hoje;
  return (
    <button onClick={onAbrir} className="pj-tap press w-full text-left anim-up overflow-hidden"
      style={{ marginTop: 14, borderRadius: 24, background: "var(--pj-menta)", border: 0, padding: 0 }}>
      <span className="block" style={{ padding: "18px 18px 20px" }}>
        <span className="flex items-center gap-2">
          <span className="text-[12px] font-semibold uppercase tracking-[0.09em]" style={{ color: "var(--pj-brand-ink)" }}>
            {hoje?.semanaNova ? "Semana nova" : (hoje?.r || hoje?.aCarregar) ? "Hoje ao jantar" : comPlano ? "O teu plano da semana" : "Ementas da semana"}
          </span>
          {novo && <SeloNovo />}
        </span>

        {hoje?.semanaNova ? (
          <span className="flex items-center gap-3 mt-2">
            <UtensilsCrossed size={26} aria-hidden="true" style={{ color: "var(--pj-text-muted)", flexShrink: 0 }} />
            <span style={{ flex: 1 }}>
              <span className="block font-display" style={{ fontSize: 21, fontWeight: 600, color: "var(--pj-text)" }}>Fazemos o plano desta semana?</span>
              <span className="block" style={{ fontSize: 14, color: "var(--pj-text-muted)", marginTop: 3 }}>Com as tuas preferências, ou mudas antes · sem repetir a semana passada</span>
            </span>
            <ChevronRight size={20} style={{ color: "var(--pj-brand-ink)", flexShrink: 0 }} />
          </span>
        ) : (hoje?.r || hoje?.aCarregar) ? (
          // Uma linha só no nome: o cartão tem a mesma altura a carregar e pronto.
          <span className="flex items-center gap-3 mt-2">
            <span className="flex items-center justify-center flex-shrink-0" style={{ fontSize: 30, width: 54, height: 54, borderRadius: 16, background: "var(--pj-card)" }}>{hoje.r?.emoji || "🍽️"}</span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span className="block font-display truncate" style={{ fontSize: 21, fontWeight: 600, color: "var(--pj-text)", lineHeight: 1.2 }}>{hoje.r?.nome || "A ver o jantar de hoje…"}</span>
              <span className="block truncate" style={{ fontSize: 14, color: "var(--pj-text-muted)", marginTop: 3 }}>{hoje.r ? `${hoje.tempo} · toca para cozinhar passo a passo` : `${hoje.n} jantares planeados`}</span>
            </span>
            <ChevronRight size={20} style={{ color: "var(--pj-brand-ink)", flexShrink: 0 }} />
          </span>
        ) : comPlano ? (
          <span className="flex items-center gap-3 mt-2">
            <UtensilsCrossed size={26} aria-hidden="true" style={{ color: "var(--pj-text-muted)", flexShrink: 0 }} />
            <span style={{ flex: 1 }}>
              <span className="block font-display" style={{ fontSize: 21, fontWeight: 600, color: "var(--pj-text)" }}>Hoje não há jantar no plano</span>
              <span className="block" style={{ fontSize: 14, color: "var(--pj-text-muted)", marginTop: 3 }}>{hoje.n} jantares planeados · ver ou gerar um novo</span>
            </span>
            <ChevronRight size={20} style={{ color: "var(--pj-brand-ink)", flexShrink: 0 }} />
          </span>
        ) : (
          <>
            <span className="block font-display mt-1.5" style={{ fontSize: 21, fontWeight: 600, color: "var(--pj-text)", lineHeight: 1.22 }}>
              O que é o jantar esta semana? Nós planeamos.
            </span>
            <span className="block" style={{ fontSize: 13, color: "var(--pj-text-muted)", marginTop: 6, lineHeight: 1.45 }}>
              Liga os aparelhos que tens, diz o orçamento e o que não comes — sai o plano, a lista de compras e onde fica mais barata.
            </span>
            <span className="flex items-center justify-between mt-3.5" style={{ gap: 10 }}>
              <span style={{ fontSize: 14, color: "var(--pj-text-muted)" }}>Grátis, sem criar conta</span>
              <span className="inline-flex items-center gap-1.5 flex-shrink-0"
                style={{ padding: "9px 14px", borderRadius: 12, background: "var(--pj-brand)", color: "#fff", fontSize: 13.5, fontWeight: 700 }}>
                <CalendarDays size={15} /> Planear
              </span>
            </span>
          </>
        )}
      </span>
    </button>
  );
}

/*
 * Faixa para as páginas públicas (folhetos, combustíveis, apoios…):
 * leva direto ao planeador na app, que funciona sem conta.
 */
export function DestaqueEmentasPublico({ tiktok = true }) {
  return (
    <>
    <a href="/?atalho=ementas" rel="nofollow" className="pj-tap block no-underline overflow-hidden mt-10"
      style={{ borderRadius: 24, background: "var(--pj-menta)", color: "var(--pj-text)" }}>
      <img src="/receitas/fotos/bacalhau-broa-1200.webp" srcSet="/receitas/fotos/bacalhau-broa-480.webp 480w, /receitas/fotos/bacalhau-broa-1200.webp 1200w" sizes="(max-width: 480px) 45vw, 680px"
        alt="" width={1200} height={500} loading="lazy" decoding="async" style={{ display: "block", width: "100%", height: 170, objectFit: "cover" }} />
      <div style={{ padding: "18px 20px 20px" }}>
        <p className="font-display" style={{ fontSize: 28, fontWeight: 600, lineHeight: 1.1, letterSpacing: "-0.02em" }}>
          E o jantar?<br /><span className="font-display" style={{ color: "var(--pj-brand-ink)" }}>Já está pensado.</span>
        </p>
        <ul style={{ listStyle: "none", padding: 0, margin: "12px 0 0", fontSize: 15, color: "var(--pj-text-muted)", lineHeight: 1.7 }}>
          <li>✓ Diz o orçamento e o que não comes</li>
          <li>✓ Escolhemos os jantares da semana</li>
          <li>✓ Sai a lista, com os preços de hoje</li>
        </ul>
        <div className="flex items-center justify-between mt-4" style={{ gap: 12 }}>
          <span style={{ fontSize: 14, color: "var(--pj-text-muted)" }}>Mais de 100 receitas · grátis, sem conta</span>
          <span className="inline-flex items-center gap-1.5 flex-shrink-0"
            style={{ padding: "11px 16px", borderRadius: 14, background: "var(--pj-brand)", color: "#fff", fontSize: 14, fontWeight: 700 }}>
            Criar o meu plano <ArrowRight size={16} />
          </span>
        </div>
      </div>
    </a>
    {tiktok && <a href="/receitas/importar" className="pj-tap flex items-center no-underline" style={{ gap: 12, minHeight: 64, marginTop: 10, padding: "10px 16px", borderRadius: 18, background: "#084c39", color: "#fff" }}>
      <span className="flex items-center justify-center" aria-hidden="true" style={{ flex: "none", width: 40, height: 40, borderRadius: 13, background: "var(--pj-acao)", color: "var(--pj-acao-texto)" }}><Play size={18} fill="currentColor" style={{ marginLeft: 2 }} /></span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 16, fontWeight: 700 }}>Viste uma receita no TikTok?</span>
        <span style={{ display: "block", fontSize: 14, color: "#cfe3d9" }}>Cola o link e vê quanto custa</span>
      </span>
      <ArrowRight size={18} aria-hidden="true" />
    </a>}
    </>
  );
}
