import { useState } from "react";
import Head from "next/head";
import { Share2, Download, Copy, Check } from "lucide-react";
import LayoutPublico from "../LayoutPublico";
import { estiloH1, estiloTexto } from "../PaginasPrecos";
import { URL_SITE } from "../lib/site";
import { lerBarometro } from "../lib/barometro";
import { lerMediasPais } from "../lib/precosSnapshot";
import { combustivelDaSemana, montarSemana } from "../lib/imagemSemana";
import { evento } from "../lib/analytics";

/*
 * A imagem da semana, pronta a publicar: o cabaz básico em cada
 * supermercado e o combustível no país (lib/imagemSemana). Para o
 * Instagram e o Facebook do PoupeJá à segunda e para parceiros (ACOP)
 * reencaminharem. Fora do Google: é uma ferramenta, não uma página.
 *
 * Lê uma linha do Barómetro e ~20 médias da DGEG, com ISR de 12 h
 * (regra 1 e 3 do CLAUDE.md). A imagem em si sai do /api/og, com um dia
 * de cache na CDN.
 */
export default function Semana({ semana }) {
  const [copiado, setCopiado] = useState(false);
  const [aPartilhar, setAPartilhar] = useState(false);
  const nomeFicheiro = `poupeja-semana-${semana?.dia || "hoje"}.png`;

  async function partilhar() {
    evento("imagem_semana", { acao: "partilhar" });
    setAPartilhar(true);
    try {
      const blob = await (await fetch(semana.url)).blob();
      const ficheiro = new File([blob], nomeFicheiro, { type: "image/png" });
      if (navigator.canShare?.({ files: [ficheiro] })) {
        await navigator.share({ files: [ficheiro], text: semana.texto });
        return;
      }
      descarregarBlob(blob);
    } catch { /* cancelado ou sem suporte: nada a fazer */ } finally {
      setAPartilhar(false);
    }
  }
  function descarregarBlob(blob) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = nomeFicheiro;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  async function descarregar() {
    evento("imagem_semana", { acao: "descarregar" });
    try { descarregarBlob(await (await fetch(semana.url)).blob()); } catch { window.open(semana.url, "_blank"); }
  }
  async function copiar() {
    evento("imagem_semana", { acao: "copiar_texto" });
    try { await navigator.clipboard.writeText(semana.texto); setCopiado(true); setTimeout(() => setCopiado(false), 2500); } catch {}
  }

  const botao = { minHeight: 48, borderRadius: 14, fontSize: 14.5, fontWeight: 600, border: 0, gap: 8 };
  return (
    <LayoutPublico>
      <Head>
        <title>A semana no PoupeJá: cabaz e combustível</title>
        <meta name="robots" content="noindex, follow" />
        <meta name="description" content="O cabaz básico em cada supermercado e o preço do combustível esta semana, numa imagem pronta a partilhar." />
        <meta property="og:title" content="A semana no PoupeJá: cabaz e combustível" key="og:title" />
        <meta property="og:url" content={`${URL_SITE}/semana`} key="og:url" />
        {semana && <meta property="og:image" content={semana.url} key="og:image" />}
        {semana && <meta property="og:image:width" content="1080" key="og:image:width" />}
        {semana && <meta property="og:image:height" content="1080" key="og:image:height" />}
        {semana && <meta property="og:image:alt" content="Cabaz básico em cada supermercado e preço do combustível esta semana" key="og:image:alt" />}
      </Head>
      <div style={{ paddingTop: 24 }}>
        <h1 className="font-display" style={estiloH1}>A semana em números</h1>
        {!semana ? (
          <p style={estiloTexto}>Ainda não há dados desta semana. Volta daqui a umas horas.</p>
        ) : (
          <>
            <p style={estiloTexto}>O cabaz básico em cada supermercado e o combustível no país, numa imagem pronta a publicar.</p>
            <img src={semana.url} alt="Cabaz básico em cada supermercado e preço do combustível esta semana" width={1080} height={1080}
              style={{ width: "100%", height: "auto", aspectRatio: "1 / 1", borderRadius: 18, border: "1px solid var(--pj-border)", marginTop: 20, background: "var(--pj-card)" }} />
            <div className="grid gap-2 mt-4" style={{ gridTemplateColumns: "1fr 1fr" }}>
              <button onClick={partilhar} disabled={aPartilhar} className="pj-tap press flex items-center justify-center" style={{ ...botao, background: "var(--pj-brand)", color: "#fff" }}>
                <Share2 size={17} /> {aPartilhar ? "A preparar…" : "Partilhar"}
              </button>
              <button onClick={descarregar} className="pj-tap press flex items-center justify-center" style={{ ...botao, background: "var(--pj-subtle)", color: "var(--pj-text-strong)" }}>
                <Download size={17} /> Descarregar
              </button>
            </div>
            <p style={{ fontSize: 11, color: "var(--pj-text-faint)", fontWeight: 600, letterSpacing: "0.09em", textTransform: "uppercase", marginTop: 28 }}>Texto para acompanhar</p>
            <div className="rounded-2xl p-4 mt-2" style={{ background: "var(--pj-card)", border: "1px solid var(--pj-border)", whiteSpace: "pre-line", fontSize: 14, lineHeight: 1.55, color: "var(--pj-text)" }}>
              {semana.texto}
            </div>
            <button onClick={copiar} className="pj-tap press w-full flex items-center justify-center mt-2" style={{ ...botao, background: "var(--pj-subtle)", color: "var(--pj-text-strong)" }}>
              {copiado ? <><Check size={17} /> Copiado</> : <><Copy size={17} /> Copiar texto</>}
            </button>
          </>
        )}
      </div>
    </LayoutPublico>
  );
}

export async function getStaticProps() {
  const [barometro, medias] = await Promise.all([
    lerBarometro().catch(() => null),
    lerMediasPais(10).catch(() => []),
  ]);
  const semanas = barometro?.semanas || [];
  const ultima = semanas[semanas.length - 1] || null;
  // Um cabaz com mais de 10 dias já não é "desta semana".
  const fresca = ultima && Date.now() - Date.parse(`${ultima.dia}T12:00:00Z`) < 10 * 86400000 ? ultima : null;
  const semana = montarSemana(URL_SITE, fresca, combustivelDaSemana(medias));
  return { props: { semana }, revalidate: 12 * 3600 };
}
