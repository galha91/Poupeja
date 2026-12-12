import { useState, useEffect } from "react";
import { UserPlus, X } from "lucide-react";
import { evento } from "./lib/analytics";
import { IconGoogle, entrarComGoogle } from "./EcraAuth";
import { lerRegistos, somarPeriodos } from "./lib/poupancaListas";
import { eur } from "./lib/formato";

/* ─── Convite a criar conta, para o convidado ───
 * É um convite em contexto ("guarda os teus X € de poupança"), não um
 * segundo formulário de registo: o Google entra num toque e o email leva
 * ao mesmo ecrã de entrar que toda a gente usa (um caminho só). Os dados
 * do convidado sobem para a conta no primeiro login (pull do lib/sync). */
export default function ModalCriarConta({ local = false, onFechar, onEmail }) {
  const [poupado] = useState(() => { try { return somarPeriodos(lerRegistos()).total; } catch { return 0; } });
  const [erro, setErro]       = useState("");
  const [googleLoading, setGoogleLoading] = useState(false);

  /* A mesma função do ecrã de entrar. Convidado local: entra/regista com a
     Google; convidado com sessão anónima: liga a Google à mesma conta. */
  async function continuarComGoogle() {
    setErro("");
    setGoogleLoading(true);
    evento("sign_up", { method: "convidado_upgrade_google" });
    const falhou = await entrarComGoogle({ ligarAConta: !local });
    if (falhou) { setErro(falhou); setGoogleLoading(false); }
  }

  useEffect(() => {
    const f = e => { if (e.persisted) setGoogleLoading(false); };
    window.addEventListener("pageshow", f);
    return () => window.removeEventListener("pageshow", f);
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end" style={{ background: "rgba(20,35,28,0.55)" }} onClick={onFechar}>
      <div className="w-full rounded-t-3xl overflow-hidden" style={{ maxHeight: "92vh", overflowY: "auto", background: "var(--pj-card)" }} onClick={e => e.stopPropagation()}>
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full" style={{ background: "var(--pj-border)" }} />
        </div>

        <div className="px-5 py-4 flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: "var(--pj-subtle)" }}>
            <UserPlus size={20} style={{ color: "var(--pj-brand-ink)" }} />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.09em]" style={{ color: "var(--pj-text-faint)" }}>Modo convidado</p>
            <p className="font-display text-[17px] font-semibold leading-tight" style={{ color: "var(--pj-text)" }}>Cria a tua conta grátis</p>
          </div>
          <button onClick={onFechar} className="pj-tap ml-auto w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "var(--pj-subtle)" }} aria-label="Fechar">
            <X size={16} style={{ color: "var(--pj-text-muted)" }} />
          </button>
        </div>

        <div className="mx-5" style={{ height: 1, background: "var(--pj-border)" }} />

          <div className="px-5 pt-4 pb-9 flex flex-col gap-3">
            <p className="text-[12.5px] leading-relaxed" style={{ color: "var(--pj-text-muted)" }}>
              O teu progresso de convidado <strong style={{ color: "var(--pj-text)" }}>passa todo</strong> para a conta.
              E desbloqueias o que é só para membros:
            </p>
            <div className="rounded-2xl px-4 py-3 flex flex-col gap-1.5" style={{ background: "var(--pj-subtle)" }}>
              {["Avisos no telemóvel: gasóleo barato, garantias, contas a vencer", "Dados seguros e sincronizados em todos os dispositivos", "Folhetos da semana no teu email"].map((b, i) => (
                <p key={i} className="text-[12px] font-semibold flex items-start gap-1.5" style={{ color: "var(--pj-text)" }}>
                  <span style={{ color: "var(--pj-brand-ink)" }}>✓</span> {b}
                </p>
              ))}
            </div>
            <button type="button" onClick={continuarComGoogle} disabled={googleLoading} aria-busy={googleLoading || undefined}
              className="pj-tap w-full py-4 rounded-2xl font-semibold text-[15px] flex items-center justify-center gap-2.5"
              /* Fundo branco fixo (marca Google) → tinta e borda fixas também. */
              style={{ background: "#fff", color: "#1f1f1f", border: "1.5px solid #dadce0", opacity: googleLoading ? 0.7 : 1 }}>
              <IconGoogle size={18} /> {googleLoading ? "A abrir a Google…" : "Continuar com a Google"}
            </button>
            {poupado >= 0.01 && (
              <p className="text-[12px] text-center -mt-1" style={{ color: "var(--pj-text-muted)" }}>
                Um toque e ficam guardados os teus <strong className="pj-num" style={{ color: "var(--pj-text)" }}>{eur(poupado, 2)} €</strong> de poupança.
              </p>
            )}
            <button type="button" onClick={() => { evento("pedir_conta", { acao: "email_abrir" }); onEmail?.(); }} disabled={googleLoading}
              className="pj-tap w-full py-3.5 rounded-2xl font-semibold text-[15px]"
              style={{ background: "var(--pj-subtle)", color: "var(--pj-text)" }}>
              Continuar com email
            </button>
            {erro && <p role="alert" className="text-[12px] font-semibold" style={{ color: "var(--pj-danger)" }}>{erro}</p>}
            <button type="button" onClick={onFechar} className="pj-tap w-full font-semibold text-[13px]" style={{ minHeight: 44, color: "var(--pj-text-faint)" }}>
              Agora não
            </button>
          </div>
      </div>
    </div>
  );
}

