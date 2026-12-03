import { useState, useEffect, useRef } from "react";
import { Smartphone } from "lucide-react";
import { evento } from "./lib/analytics";
import { lerRegistos } from "./lib/poupancaListas";
import {
  devePedirInstalacao, modoAtual, lerUltimoConvite, marcarConvite, pedirInstalar,
} from "./lib/conviteInstalar";

/*
 * "Instala a app" logo depois de uma poupança registada. Discreto: um cartão
 * por baixo do resultado, no máximo uma vez por semana (regras em
 * lib/conviteInstalar). Não tem custo de servidor: só localStorage e um
 * evento anónimo.
 */
export default function ConviteInstalar({ valor, convidado = false }) {
  const [visivel, setVisivel] = useState(false);
  const jaVisto = useRef(false);

  useEffect(() => {
    if (jaVisto.current) return;
    const pedir = devePedirInstalacao({
      modo: modoAtual(),
      valor,
      ultimo: lerUltimoConvite(),
      convidado,
      listasGuardadas: lerRegistos().length,
    });
    if (!pedir) return;
    jaVisto.current = true;
    marcarConvite();
    evento("convite_instalar", { acao: "visto", platform: modoAtual() });
    setVisivel(true);
  }, [valor, convidado]);

  if (!visivel) return null;

  return (
    <div role="region" aria-label="Instalar a app" style={{ marginTop: 12, padding: "12px 14px", borderRadius: 14, background: "var(--pj-subtle)" }}>
      <div className="flex items-start gap-3">
        <div className="flex-none flex items-center justify-center" style={{ width: 36, height: 36, borderRadius: 12, background: "var(--pj-card)" }}>
          <Smartphone size={18} style={{ color: "var(--pj-brand-ink)" }} aria-hidden />
        </div>
        <div className="min-w-0">
          <p style={{ fontSize: 13.5, fontWeight: 700, color: "var(--pj-text)", lineHeight: 1.35 }}>
            Tens a lista à mão no supermercado
          </p>
          <p style={{ fontSize: 12.5, color: "var(--pj-text-muted)", lineHeight: 1.4, marginTop: 2 }}>
            Instala o PoupeJá no ecrã principal: abre como uma app, sem escreveres o endereço. Grátis.
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2" style={{ marginTop: 10 }}>
        <button
          onClick={() => { evento("convite_instalar", { acao: "abrir", platform: modoAtual() }); setVisivel(false); pedirInstalar(); }}
          className="pj-tap press"
          style={{ padding: "10px 16px", borderRadius: 12, border: 0, background: "var(--pj-brand)", color: "#fff", fontSize: 13.5, fontWeight: 700 }}
        >
          {modoAtual() === "ios" ? "Ver como instalar" : "Instalar"}
        </button>
        <button
          onClick={() => { evento("convite_instalar", { acao: "dispensar", platform: modoAtual() }); setVisivel(false); }}
          className="pj-tap press"
          style={{ padding: "10px 12px", borderRadius: 12, border: 0, background: "transparent", color: "var(--pj-text-faint)", fontSize: 13, fontWeight: 600 }}
        >
          Agora não
        </button>
      </div>
    </div>
  );
}
