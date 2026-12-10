import { ImageResponse } from "next/og";
import { lerImagemPrecos } from "../../lib/imagemPrecos";

export const config = { runtime: "edge" };

const CACHE = "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800";

/* Noto Sans normal e negrito (latim, 17 KB cada), dentro da função: o
   tipo de letra por omissão só tem o normal e os preços saíam sem peso. */
let fontes = null;
function lerFontes() {
  if (!fontes) {
    fontes = Promise.all([
      fetch(new URL("../../lib/og-fontes/noto-sans-latin-400-normal.woff", import.meta.url)).then((r) => r.arrayBuffer()),
      fetch(new URL("../../lib/og-fontes/noto-sans-latin-700-normal.woff", import.meta.url)).then((r) => r.arrayBuffer()),
    ]).then(([normal, negrito]) => [
      { name: "Noto Sans", data: normal, weight: 400, style: "normal" },
      { name: "Noto Sans", data: negrito, weight: 700, style: "normal" },
    ]).catch(() => { fontes = null; return []; });
  }
  return fontes;
}

/*
 * Preços numa imagem (lib/imagemPrecos): o fundo creme e o verde do site,
 * a loja mais barata destacada, a fonte dos dados em baixo. 1200×630 para
 * o WhatsApp e as redes; 1080×1080 (quadrado) para publicar à segunda.
 */
function imagemPrecos(d, fonts = []) {
  const W = d.quadrado ? 1080 : 1200;
  const H = d.quadrado ? 1080 : 630;
  const q = d.quadrado;
  const n = d.linhas.length + d.linhas2.length;
  const comSub = d.linhas.some((l) => l.sub);
  const alturaLinha = q ? (n > 5 ? 92 : 108) : (comSub ? 96 : d.linhas.length > 3 ? 74 : 84);
  const VERDE = "#0b6b4f", ESCURO = "#163126", SUAVE = "#5b6b63", FUNDO = "#f6f5f0", CARTAO = "#ffffff", BORDA = "#e4e2d9";
  const Linha = ({ l, i, destaque }) => (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: alturaLinha, padding: q ? "0 36px" : "0 32px",
      borderTop: i ? `2px solid ${BORDA}` : "none", background: destaque ? "#e3f1ea" : CARTAO, borderLeft: destaque ? `8px solid ${VERDE}` : "8px solid transparent" }}>
      <div style={{ display: "flex", flexDirection: "column", maxWidth: q ? 600 : 700 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ display: "flex", fontSize: q ? 40 : 36, fontWeight: 700, color: ESCURO }}>{l.nome}</div>
          {destaque && <div style={{ display: "flex", fontSize: q ? 20 : 18, fontWeight: 700, letterSpacing: 1, color: "#fff", background: VERDE, padding: "4px 12px", borderRadius: 8 }}>MAIS BARATO</div>}
        </div>
        {l.sub && <div style={{ display: "flex", fontSize: q ? 26 : 22, color: SUAVE, marginTop: 2 }}>{l.sub}</div>}
      </div>
      <div style={{ display: "flex", fontSize: q ? 48 : 42, fontWeight: 700, color: destaque ? VERDE : ESCURO }}>{l.valor}</div>
    </div>
  );
  return new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", flexDirection: "column", background: FUNDO, padding: q ? "64px 64px 52px" : "44px 64px 36px", fontFamily: "Noto Sans", color: ESCURO }}>
        {d.rotulo && <div style={{ display: "flex", fontSize: q ? 26 : 22, fontWeight: 700, letterSpacing: 3, textTransform: "uppercase", color: SUAVE }}>{d.rotulo}</div>}
        <div style={{ display: "flex", fontSize: q ? 64 : (d.titulo.length > 40 ? 46 : 54), fontWeight: 700, lineHeight: 1.08, marginTop: 10, letterSpacing: -1 }}>{d.titulo}</div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: q ? 36 : 22, borderRadius: 24, overflow: "hidden", border: `2px solid ${BORDA}`, background: CARTAO }}>
          {d.linhas.map((l, i) => <Linha key={`a${i}`} l={l} i={i} destaque={d.destaque && i === 0 && d.linhas.length > 1} />)}
        </div>
        {d.linhas2.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", marginTop: 28 }}>
            {d.subtitulo && <div style={{ display: "flex", fontSize: 26, fontWeight: 700, letterSpacing: 3, textTransform: "uppercase", color: SUAVE, marginBottom: 12 }}>{d.subtitulo}</div>}
            <div style={{ display: "flex", flexDirection: "column", borderRadius: 24, overflow: "hidden", border: `2px solid ${BORDA}`, background: CARTAO }}>
              {d.linhas2.map((l, i) => <Linha key={`b${i}`} l={l} i={i} destaque={false} />)}
            </div>
          </div>
        )}
        <div style={{ display: "flex", flex: 1 }} />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24 }}>
          <div style={{ display: "flex", fontSize: q ? 22 : 19, color: SUAVE, maxWidth: q ? 600 : 760, lineHeight: 1.3 }}>{d.nota}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: q ? 52 : 46, height: q ? 52 : 46, borderRadius: 12, background: VERDE, color: "#fff", fontSize: q ? 22 : 20, fontWeight: 700 }}>PJ</div>
            <div style={{ display: "flex", fontSize: q ? 32 : 28, fontWeight: 700, color: VERDE }}>poupejá.com</div>
          </div>
        </div>
      </div>
    ),
    { width: W, height: H, fonts, headers: { "Cache-Control": CACHE } }
  );
}

export default async function handler(req) {
  let variante = "default", valorRaw = null, mesRaw = "", taloesRaw = null, streakRaw = null;
  let nomeRaw = "", tempoRaw = 0, custoRaw = 1, ppRaw = 0, fotoRaw = null, origem = "";
  try {
    const sp = new URL(req.url).searchParams;
    variante = sp.get("v") || "default";
    valorRaw = sp.get("valor") || sp.get("total");
    mesRaw = (sp.get("mes") || "").slice(0, 12).replace(/[^a-zçã]/gi, "");
    taloesRaw = parseInt(sp.get("taloes")) || 0;
    streakRaw = parseInt(sp.get("streak")) || 0;
    nomeRaw = (sp.get("nome") || "").slice(0, 60);
    tempoRaw = Math.min(parseInt(sp.get("tempo")) || 0, 999);
    custoRaw = Math.min(Math.max(parseInt(sp.get("custo")) || 1, 1), 3);
    // Custo por pessoa com os preços de hoje (as receitas mandam-no quando o sabem).
    ppRaw = Math.min(Math.max(parseFloat(sp.get("pp")) || 0, 0), 99);
    // Fotografia da receita (public/receitas/fotos/<id>-og.jpg), quando existe.
    const f = sp.get("foto") || "";
    if (/^[a-z0-9-]{1,80}$/.test(f)) fotoRaw = f;
    origem = new URL(req.url).origin;
  } catch {}
  if (variante === "precos") {
    try {
      const d = lerImagemPrecos(new URL(req.url).searchParams);
      if (d.linhas.length) return imagemPrecos(d, await lerFontes());
    } catch {}
  }

  const lista = variante === "lista";
  const retrato = variante === "retrato";
  const receita = variante === "receita";
  const poupanca = variante === "poupanca" || retrato;
  const valorNum = poupanca ? Math.min(Math.max(parseFloat(valorRaw) || 0, 0), 99999) : 0;
  const valorFmt = valorNum.toFixed(2).replace(".", ",");

  /* Receita com fotografia: a fotografia ocupa tudo, com o nome e o preço
     por pessoa em baixo. É o que se vê no WhatsApp quando alguém partilha. */
  if (receita && fotoRaw && origem) {
    const tempo = tempoRaw ? (tempoRaw < 60 ? `${tempoRaw} min` : `${Math.floor(tempoRaw / 60)} h${tempoRaw % 60 ? ` ${String(tempoRaw % 60).padStart(2, "0")}` : ""}`) : "";
    const linha = [ppRaw > 0 ? `${ppRaw.toFixed(2).replace(".", ",")} € por pessoa` : "", tempo].filter(Boolean).join("  ·  ");
    return new ImageResponse(
      (
        <div style={{ width: "1200px", height: "630px", display: "flex", position: "relative", fontFamily: "system-ui", color: "#fff" }}>
          <img src={`${origem}/receitas/fotos/${fotoRaw}-og.jpg`} width={1200} height={630} style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 630, objectFit: "cover" }} />
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 300, display: "flex", background: "linear-gradient(180deg, rgba(8,76,57,0) 0%, rgba(8,76,57,0.92) 75%)" }} />
          <div style={{ position: "absolute", left: 64, right: 64, bottom: 48, display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 60, fontWeight: 800, lineHeight: 1.05, display: "flex" }}>{nomeRaw || "Receita barata"}</div>
            <div style={{ display: "flex", alignItems: "center", marginTop: 16, gap: 24 }}>
              {linha && <div style={{ fontSize: 32, fontWeight: 700, display: "flex", background: "#fff", color: "#084c39", padding: "8px 20px", borderRadius: 16 }}>{linha}</div>}
              <div style={{ fontSize: 28, display: "flex", color: "rgba(255,255,255,0.9)" }}>poupejá.com</div>
            </div>
          </div>
        </div>
      ),
      { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800" } }
    );
  }

  const statsRetrato = [taloesRaw > 0 ? `${taloesRaw} tal${taloesRaw !== 1 ? "ões" : "ão"}` : null, streakRaw >= 2 ? `${streakRaw} semanas seguidas` : null].filter(Boolean).join(" · ");
  const eyebrow = lista ? "Lista de compras partilhada"
    : receita ? "Receita económica"
    : retrato ? `O meu retrato de ${mesRaw || "mês"}`
    : poupanca ? "Poupança real, medida talão a talão"
    : "A app de poupança portuguesa";
  const titulo1 = lista ? "A nossa lista"
    : receita ? (nomeRaw || "Receita barata")
    : poupanca ? `${retrato ? "Poupei" : "Já poupei"} €${valorFmt}`
    : "Poupa nas compras";
  const titulo2 = lista ? "de compras"
    : receita ? `${tempoRaw ? `${tempoRaw < 60 ? `${tempoRaw} min` : `${Math.floor(tempoRaw / 60)} h${tempoRaw % 60 ? ` ${String(tempoRaw % 60).padStart(2, "0")}` : ""}`} · ` : ""}${ppRaw > 0 ? `${ppRaw.toFixed(2).replace(".", ",")} € por pessoa` : "€".repeat(custoRaw)} 🍲`
    : retrato ? "num só mês 🐷"
    : poupanca ? "nas compras 🐷"
    : "do dia a dia";
  const subtitulo = lista
    ? "Abre o link e edita a lista comigo — em tempo real, grátis."
    : receita
    ? "Ingredientes direto para a lista de compras — grátis, em poupejá.com"
    : retrato
    ? `${statsRetrato ? statsRetrato + " — " : ""}vê o teu retrato em poupejá.com`
    : poupanca
    ? "Folhetos, talões e combustíveis — experimenta grátis, sem registo."
    : "Folhetos, combustíveis e 50 lojas. Grátis.";

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #084c39 0%, #0b6b4f 100%)",
          padding: "60px 80px",
          color: "#fff",
          position: "relative",
          overflow: "hidden",
          fontFamily: "system-ui",
        }}
      >
        {/* Círculos decorativos */}
        <div
          style={{
            position: "absolute",
            top: -150,
            right: -100,
            width: 500,
            height: 500,
            borderRadius: "50%",
            background: "rgba(255,255,255,0.05)",
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: -80,
            left: -80,
            width: 380,
            height: 380,
            borderRadius: "50%",
            background: "rgba(255,255,255,0.04)",
            display: "flex",
          }}
        />

        {/* Cabeçalho */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            position: "relative",
            zIndex: 10,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <div
              style={{
                width: 70,
                height: 70,
                borderRadius: 18,
                background: "rgba(255,255,255,0.15)",
                border: "2px solid rgba(255,255,255,0.25)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 28,
                fontWeight: "900",
                color: "#ffffff",
              }}
            >
              PJ
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div
                style={{
                  fontSize: 40,
                  fontWeight: "900",
                  lineHeight: "1",
                  marginBottom: 4,
                  display: "flex",
                }}
              >
                PoupeJá
              </div>
              <div
                style={{
                  fontSize: 14,
                  fontWeight: "600",
                  color: "rgba(167,243,208,0.9)",
                  display: "flex",
                }}
              >
                poupejá.com
              </div>
            </div>
          </div>
          <div
            style={{
              fontSize: 16,
              fontWeight: "800",
              background: "rgba(251,191,36,0.2)",
              border: "1.5px solid rgba(251,191,36,0.5)",
              borderRadius: 40,
              padding: "10px 22px",
              color: "#fcd34d",
              display: "flex",
            }}
          >
            100% Grátis
          </div>
        </div>

        {/* Conteúdo principal */}
        <div style={{ position: "relative", zIndex: 10, display: "flex", flexDirection: "column" }}>
          <div
            style={{
              fontSize: 14,
              fontWeight: "700",
              color: "#6ee7b7",
              letterSpacing: "2px",
              marginBottom: 24,
              textTransform: "uppercase",
              display: "flex",
            }}
          >
            {eyebrow}
          </div>
          <div
            style={{
              fontSize: receita ? 54 : 70,
              fontWeight: "900",
              lineHeight: "1.05",
              marginBottom: 12,
              display: "flex",
            }}
          >
            {titulo1}
          </div>
          <div
            style={{
              fontSize: 70,
              fontWeight: "900",
              lineHeight: "1.05",
              color: "#6ee7b7",
              marginBottom: 20,
              display: "flex",
            }}
          >
            {titulo2}
          </div>
          <div
            style={{
              fontSize: 20,
              fontWeight: "400",
              color: "rgba(167,243,208,0.85)",
              lineHeight: "1.6",
              maxWidth: 600,
              display: "flex",
            }}
          >
            {subtitulo}
          </div>
        </div>

        {/* Cards de estatísticas */}
        <div
          style={{
            display: "flex",
            gap: 16,
            position: "relative",
            zIndex: 10,
          }}
        >
          {[
            { valor: "50",     label: "Lojas" },
            { valor: "9",      label: "Supermercados" },
            { valor: "52",     label: "Semanas poupança" },
            { valor: "0 ads",  label: "Sem publicidade" },
          ].map((item) => (
            <div
              key={item.label}
              style={{
                flex: 1,
                display: "flex",
                alignItems: "center",
                gap: 12,
                background: "rgba(255,255,255,0.08)",
                border: "1px solid rgba(255,255,255,0.15)",
                borderRadius: 14,
                padding: 16,
              }}
            >
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div
                  style={{
                    fontWeight: "800",
                    fontSize: 18,
                    display: "flex",
                    color: "#ffffff",
                  }}
                >
                  {item.valor}
                </div>
                <div
                  style={{
                    color: "rgba(167,243,208,0.75)",
                    fontSize: 11,
                    marginTop: 2,
                    display: "flex",
                  }}
                >
                  {item.label}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
      },
    }
  );
}
