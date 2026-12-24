import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { jantaresDe, diaLisboa, SS_JANTARES } from "./lib/receitas/jantarInicio";
import { eur } from "./lib/formato";
import { evento } from "./lib/analytics";

/*
 * O jantar de hoje no Início: um prato novo todos os dias, com fotografia,
 * tempo e custo por pessoa. Antes era uma linha ("O jantar da semana,
 * planeado") e quase ninguém experimentava. O botão abre a semana já feita,
 * a começar por estes três pratos; as perguntas ficam em "Mudar".
 *
 * As fotografias carregam só quando o cartão se aproxima (loading="lazy").
 */
const foto = (id, t) => `/receitas/fotos/${id}-${t}.webp`;
const tempo = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60}` : ""}`);
const SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export default function JantarInicio({ jantares, custos, onPlanear }) {
  const [salto, setSalto] = useState(0);
  const [hoje, ...seguintes] = jantaresDe(jantares, { salto });
  if (!hoje) return null;
  const depois = SEMANA[(new Date(`${diaLisboa()}T12:00:00Z`).getUTCDay() + 2) % 7];
  const custo = custos?.[hoje.id];

  function planear() {
    try { sessionStorage.setItem(SS_JANTARES, JSON.stringify([hoje, ...seguintes].map((x) => x.id))); } catch {}
    evento("inicio_jantar", { acao: "planear", salto });
    onPlanear();
  }
  return (
    <section aria-labelledby="pj-jantar" className="anim-up anim-up-1" style={{ marginTop: 28 }}>
      <h2 id="pj-jantar" className="font-display" style={{ fontSize: 30, fontWeight: 600, lineHeight: 1.1, letterSpacing: "-0.025em", color: "var(--pj-text)" }}>
        E o jantar?<br /><span className="font-display" style={{ color: "var(--pj-brand-ink)" }}>Já está pensado.</span>
      </h2>
      <div className="lg:grid lg:grid-cols-2" style={{ marginTop: 14, borderRadius: 24, background: "var(--pj-menta)", overflow: "hidden" }}>
        <div style={{ position: "relative", minHeight: 214 }}>
          <img key={hoje.id} src={foto(hoje.id, "480")} srcSet={`${foto(hoje.id, "480")} 480w, ${foto(hoje.id, "1200")} 1200w`} sizes="(max-width: 480px) 45vw, 480px"
            alt={`${hoje.nome}, uma dose servida no prato`} width={480} height={360} loading="lazy" decoding="async"
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", background: "var(--pj-subtle)" }} />
          <span style={{ position: "absolute", left: 14, top: 14, padding: "7px 13px", borderRadius: 999, background: "#084c39", color: "#fff", fontSize: 14, fontWeight: 600 }}>Hoje ao jantar</span>
          <button type="button" onClick={() => { setSalto((s) => s + 1); evento("inicio_jantar", { acao: "outra_ideia" }); }}
            className="pj-tap press flex items-center" style={{ position: "absolute", right: 12, bottom: 12, minHeight: 44, gap: 7, padding: "0 15px", border: 0, borderRadius: 22, background: "#fff", color: "#0b6b4f", fontSize: 15, fontWeight: 600 }}>
            <RefreshCw size={16} strokeWidth={2.2} aria-hidden="true" /> Outra ideia
          </button>
        </div>
        <div className="flex flex-col" style={{ gap: 16, padding: "16px 18px 18px" }}>
          <div aria-live="polite" className="flex items-start justify-between" style={{ gap: 14, minHeight: 74 }}>
            <div>
              <p className="font-display" style={{ fontSize: 21, fontWeight: 600, lineHeight: 1.2, letterSpacing: "-0.01em", color: "var(--pj-text)", textWrap: "balance" }}>{hoje.nome}</p>
              <p style={{ fontSize: 14, color: "var(--pj-text-muted)", marginTop: 3 }}>{tempo(hoje.tempo)}</p>
            </div>
            {custo > 0 && (
              <div style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                <p className="font-display pj-num" style={{ fontSize: 26, fontWeight: 600, lineHeight: 1, letterSpacing: "-0.03em", color: "var(--pj-brand-ink)" }}>{eur(custo, 2)} €</p>
                <p style={{ fontSize: 13, color: "var(--pj-text-muted)", marginTop: 5 }}>por pessoa</p>
              </div>
            )}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12, paddingTop: 14, borderTop: "1px solid var(--pj-border)" }}>
            {seguintes.map((p, i) => (
              <div key={p.id} className="flex items-center" style={{ gap: 10, minHeight: 54 }}>
                <img src={foto(p.id, "480")} alt="" width={52} height={52} loading="lazy" decoding="async" style={{ width: 52, height: 52, flex: "none", objectFit: "cover", borderRadius: 13, background: "var(--pj-subtle)" }} />
                <span style={{ fontSize: 13, lineHeight: 1.3, color: "var(--pj-text)", minWidth: 0 }}>
                  <strong style={{ color: "var(--pj-brand-ink)" }}>{i === 0 ? "Amanhã" : depois}</strong><br />
                  <span style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{p.nome}</span>
                </span>
              </div>
            ))}
          </div>
          <button type="button" onClick={planear} className="pj-tap press" style={{ minHeight: 52, border: 0, borderRadius: 14, background: "var(--pj-brand)", color: "#fff", fontSize: 17, fontWeight: 700 }}>
            Ver a minha semana
          </button>
          <p style={{ fontSize: 13, lineHeight: 1.4, textAlign: "center", color: "var(--pj-text-muted)", marginTop: -4 }}>
            Com a lista de compras já feita.<br />Imagens ilustrativas, criadas com IA.
          </p>
        </div>
      </div>
    </section>
  );
}
