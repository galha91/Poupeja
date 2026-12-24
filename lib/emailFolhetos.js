import fs from "fs";
import path from "path";
import { semanaAtual as semanaAtualCompartilhada } from "./semana-atual";
import { eur } from "./formato";
import { escaparHtml } from "./escapar";

const LOJA_COR = {
  "Continente": "#F97316",
  "Pingo Doce": "#16A34A",
  "Lidl": "#2563EB",
  "Aldi": "#E11D48",
  "Intermarché": "#B91C1C",
  "Mercadona": "#006DB7",
  "El Corte Inglés": "#006400",
  "Auchan": "#D6180B",
  "E.Leclerc": "#0066B2",
  "Froiz": "#C8102E",
};

function semanaAtual() {
  return semanaAtualCompartilhada().semana;
}

export function lerFolhetos() {
  try {
    const filePath = path.join(process.cwd(), "public", "folhetos.json");
    const raw = fs.readFileSync(filePath, "utf-8");
    return JSON.parse(raw).folhetos || [];
  } catch {
    return [];
  }
}

/* Resumo pessoal calculado a partir dos talões sincronizados (server-side). */
export function calcularResumoUtilizador(taloes) {
  if (!Array.isArray(taloes) || !taloes.length) return null;
  const hoje = new Date();
  const mesAtual = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`;
  const dataDe = t => t.dataCompra || (t.criadoEm || "").slice(0, 10) || null;

  const comprasMes = taloes.filter(t =>
    t.tipo === "compra" && t.valorPoupado != null && (dataDe(t) || "").slice(0, 7) === mesAtual
  );
  const totalMes = comprasMes.reduce((acc, t) => acc + (t.valorPoupado || 0), 0);

  const garantias = taloes
    .filter(t => t.tipo === "garantia" && t.dataExpiracao)
    .map(t => ({ nome: t.nome || "um artigo", dias: Math.round((new Date(t.dataExpiracao) - hoje) / 86400000) }))
    .filter(g => g.dias >= 0 && g.dias <= 30)
    .sort((a, b) => a.dias - b.dias);

  const segunda = d => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.toISOString().slice(0, 10); };
  const semanas = new Set(taloes.map(dataDe).filter(Boolean).map(segunda));
  let streak = 0;
  const cursor = new Date(segunda(hoje));
  if (semanas.has(cursor.toISOString().slice(0, 10))) streak++;
  for (;;) {
    cursor.setDate(cursor.getDate() - 7);
    if (semanas.has(cursor.toISOString().slice(0, 10))) streak++;
    else break;
  }

  return { totalMes, nTaloesMes: comprasMes.length, garantias, streak };
}

/*
 * O jantar da semana no email: o ritual de segunda-feira de manhã (antes
 * das compras da semana) passa a ser "folhetos + o que fazer para o
 * jantar". Sai às 07:00 UTC, uma hora antes do email do combustível, para
 * os dois não chegarem juntos. A receita é a sugestão da
 * semana da app (lib/receitas/motor), com o custo por pessoa quando o
 * mapa de lib/receitasCusto o tem.
 */
export function receitaDoEmail(r, custos = null) {
  if (!r?.id) return null;
  const pp = custos?.[r.id];
  return { id: r.id, nome: r.nome, emoji: r.emoji || "🍽️", tempoMin: r.tempoMin, pp: Number.isFinite(pp) ? pp : null };
}

export function construirEmailFolhetos({ nome, folhetos, base, unsubscribeUrl, resumo = null, receita = null, campanha = null }) {
  const primeiroNome = (nome || "").split(" ")[0] || "Olá";
  const semana = semanaAtual();
  const linkCancelar = unsubscribeUrl || `${base}/definicoes`;

  const linhasHtml = folhetos.map(f => {
    const cor = LOJA_COR[f.loja] || "#059669";
    // Sem "válido de X a Y" por loja: cada cadeia tem o seu período e nós
    // não o sabemos. A semana já está no cabeçalho do email, como contexto.
    const validade = "Datas no folheto oficial";
    return `
      <tr>
        <td style="padding:12px 0;border-bottom:1px solid #f1f5f9;">
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="padding-left:12px;border-left:3px solid ${cor};">
                <div style="font-size:14px;font-weight:700;color:#0f172a;">${f.loja}</div>
                <div style="font-size:11px;color:#94a3b8;margin-top:2px;">${validade}</div>
              </td>
              <td align="right" style="white-space:nowrap;padding-left:12px;">
                <a href="${f.url}"
                   style="display:inline-block;background:${cor};color:#ffffff;font-size:12px;font-weight:700;text-decoration:none;padding:7px 14px;border-radius:8px;">
                  Ver folheto →
                </a>
              </td>
            </tr>
          </table>
        </td>
      </tr>`;
  }).join("");

  const previewLojas = folhetos.slice(0, 3).map(f => f.loja).join(", ");

  // Bloco pessoal — só aparece se houver dados reais do utilizador
  let blocoResumo = "";
  if (resumo && (resumo.totalMes > 0 || resumo.streak >= 2 || (resumo.garantias || []).length)) {
    const partes = [];
    if (resumo.totalMes > 0) {
      partes.push(`<td align="center" style="padding:10px 6px;">
        <div style="font-size:20px;font-weight:900;color:#0b6b4f;">${eur(resumo.totalMes, 2)} €</div>
        <div style="font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:0.06em;margin-top:2px;">poupados este mês</div>
      </td>`);
    }
    if (resumo.nTaloesMes > 0) {
      partes.push(`<td align="center" style="padding:10px 6px;border-left:1px solid #e2e8f0;">
        <div style="font-size:20px;font-weight:900;color:#0f172a;">${resumo.nTaloesMes}</div>
        <div style="font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:0.06em;margin-top:2px;">tal${resumo.nTaloesMes !== 1 ? "ões" : "ão"} este mês</div>
      </td>`);
    }
    if (resumo.streak >= 2) {
      partes.push(`<td align="center" style="padding:10px 6px;border-left:1px solid #e2e8f0;">
        <div style="font-size:20px;font-weight:900;color:#ea580c;">🔥 ${resumo.streak}</div>
        <div style="font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:0.06em;margin-top:2px;">semanas seguidas</div>
      </td>`);
    }
    const garantiasHtml = (resumo.garantias || []).slice(0, 2).map(g =>
      `<p style="margin:6px 0 0;font-size:12px;color:#9a3412;">🛡️ A garantia de <strong>${escaparHtml(g.nome)}</strong> termina em ${g.dias} dia${g.dias !== 1 ? "s" : ""}.</p>`
    ).join("");
    blocoResumo = `
            <div style="background:#f8faf9;border:1px solid #e2e8f0;border-radius:12px;padding:8px 10px;margin:0 0 22px;">
              <p style="margin:4px 0 2px;text-align:center;font-size:11px;font-weight:700;color:#0b6b4f;text-transform:uppercase;letter-spacing:0.08em;">A tua semana no PoupeJá</p>
              <table width="100%" cellpadding="0" cellspacing="0"><tr>${partes.join("")}</tr></table>
              ${garantiasHtml ? `<div style="padding:0 8px 8px;">${garantiasHtml}</div>` : ""}
            </div>`;
  }

  const linkReceita = receita ? `${base}/receitas/${receita.id}?o=email-receita` : "";
  const detalheReceita = receita
    ? [receita.tempoMin ? `${receita.tempoMin} min` : "", receita.pp ? `cerca de ${eur(receita.pp, 2)} € por pessoa` : "", "4 pessoas"].filter(Boolean).join(" · ")
    : "";
  const blocoReceita = receita ? `
        <!-- Jantar da semana -->
        <tr>
          <td style="padding:0 28px 16px;">
            <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:16px 18px;">
              <p style="margin:0 0 4px;font-size:11px;font-weight:700;color:#92400e;text-transform:uppercase;letter-spacing:0.08em;">🍽️ Jantar da semana</p>
              <p style="margin:0 0 4px;font-size:16px;font-weight:900;color:#0f172a;line-height:1.3;">${receita.emoji} ${escaparHtml(receita.nome)}</p>
              <p style="margin:0 0 14px;font-size:13px;color:#78350f;">${escaparHtml(detalheReceita)}</p>
              <a href="${linkReceita}"
                 style="display:inline-block;background:#b45309;color:#ffffff;font-weight:900;font-size:13px;text-decoration:none;padding:10px 20px;border-radius:10px;">
                Ver receita e pôr na lista →
              </a>
            </div>
          </td>
        </tr>` : "";

  const linkCampanha = campanha ? `${base}${campanha.href}?o=email-${campanha.id}` : "";
  const blocoCampanha = campanha ? `
        <!-- Campanha da época -->
        <tr>
          <td style="padding:0 28px 16px;">
            <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;padding:16px 18px;">
              <p style="margin:0 0 4px;font-size:11px;font-weight:700;color:#1d4ed8;text-transform:uppercase;letter-spacing:0.08em;">${campanha.emoji} Esta semana</p>
              <p style="margin:0 0 4px;font-size:16px;font-weight:900;color:#0f172a;line-height:1.3;">${escaparHtml(campanha.titulo)}</p>
              <p style="margin:0 0 14px;font-size:13px;color:#1e3a8a;">${escaparHtml(campanha.texto)}</p>
              <a href="${linkCampanha}"
                 style="display:inline-block;background:#1d4ed8;color:#ffffff;font-weight:900;font-size:13px;text-decoration:none;padding:10px 20px;border-radius:10px;">
                Ver →
              </a>
            </div>
          </td>
        </tr>` : "";

  const html = `<!DOCTYPE html>
<html lang="pt">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="light only">
  <meta name="supported-color-schemes" content="light">
  <title>Folhetos desta semana — PoupeJá</title>
  <style>
    :root { color-scheme: light only !important; }
    body { background-color: #f3f4f2 !important; color: #0f172a !important; }
    @media (prefers-color-scheme: dark) {
      body, table, td, div, p, a { background-color: inherit !important; color: inherit !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background:#f3f4f2 !important;font-family:'Segoe UI',Arial,sans-serif;color-scheme:light;">

  <!-- Preheader: texto visível na pré-visualização do inbox -->
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">
    ${previewLojas} e mais — as promoções de ${semana} antes de ires às compras.${receita ? ` E o jantar da semana: ${escaparHtml(receita.nome)}.` : ""} 🛒
    &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  </div>

  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f2 !important;padding:32px 16px;">
    <tr><td align="center">
      <table width="100%" style="max-width:500px;background:#ffffff !important;border-radius:20px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.07);">

        <!-- Cabeçalho -->
        <tr>
          <td style="background:linear-gradient(135deg,#064e3b 0%,#059669 100%);padding:36px 32px 28px;text-align:center;">
            <div style="display:inline-block;background:rgba(255,255,255,0.15);border-radius:14px;padding:8px 20px;margin-bottom:14px;">
              <span style="font-size:20px;font-weight:900;color:#ffffff;letter-spacing:-0.5px;">PoupeJá</span>
            </div>
            <h1 style="margin:0 0 8px;color:#ffffff;font-size:22px;font-weight:900;line-height:1.2;">🛒 Folhetos desta semana</h1>
            <p style="margin:0;color:rgba(255,255,255,0.8);font-size:13px;">Semana de ${semana}</p>
          </td>
        </tr>

        <!-- Corpo -->
        <tr>
          <td style="padding:28px 28px 8px;">
            <p style="margin:0 0 4px;font-size:16px;color:#0f172a !important;font-weight:700;">Bom dia, ${escaparHtml(primeiroNome)}! 👋</p>
            <p style="margin:0 0 22px;font-size:14px;color:#64748b !important;line-height:1.6;">
              Esta semana há promoções em <strong>${folhetos.length} supermercados</strong>. Vê antes de ires às compras e poupa mais.
            </p>

            ${blocoResumo}

            <table width="100%" cellpadding="0" cellspacing="0">
              ${linhasHtml}
            </table>

            <div style="text-align:center;margin:28px 0 8px;">
              <a href="${base}/folhetos"
                 style="display:inline-block;background:linear-gradient(135deg,#064e3b,#059669);color:#ffffff;font-weight:900;font-size:15px;text-decoration:none;padding:15px 36px;border-radius:14px;box-shadow:0 6px 16px -4px rgba(5,150,105,0.45);">
                Ver todos os folhetos →
              </a>
            </div>
          </td>
        </tr>

${blocoReceita}
${blocoCampanha}

        <!-- Novidade: comparar preços -->
        <tr>
          <td style="padding:0 28px 16px;">
            <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:16px 18px;">
              <p style="margin:0 0 4px;font-size:11px;font-weight:700;color:#047857;text-transform:uppercase;letter-spacing:0.08em;">🆕 Novidade</p>
              <p style="margin:0 0 6px;font-size:15px;font-weight:900;color:#065f46;line-height:1.3;">Onde está mais barato?</p>
              <p style="margin:0 0 14px;font-size:13px;color:#065f46;line-height:1.6;">
                Escreve um produto — laranjas, leite, azeite… — e vê logo o supermercado mais barato.
                Compara <strong>Continente, Pingo Doce, Auchan, Lidl e Aldi</strong>, por kg ou por litro, para ser justo.
              </p>
              <a href="${base}/?atalho=mercados"
                 style="display:inline-block;background:#059669;color:#ffffff;font-weight:900;font-size:13px;text-decoration:none;padding:10px 20px;border-radius:10px;">
                Comparar preços →
              </a>
            </div>
          </td>
        </tr>

        <!-- Banner instalar app -->
        <tr>
          <td style="padding:0 28px 24px;">
            <div style="background:linear-gradient(135deg,#1e3a8a,#2563eb);border-radius:12px;padding:16px 18px;">
              <p style="margin:0 0 4px;font-size:14px;font-weight:900;color:#ffffff;">📲 Tens a app instalada?</p>
              <p style="margin:0 0 12px;font-size:12px;color:rgba(255,255,255,0.8);line-height:1.6;">
                Instala o PoupeJá no ecrã inicial e recebe notificações dos folhetos semanais diretamente no telemóvel.
              </p>
              <a href="${base}"
                 style="display:inline-block;background:#ffffff;color:#1e3a8a;font-weight:900;font-size:12px;text-decoration:none;padding:9px 18px;border-radius:8px;">
                Instalar agora →
              </a>
            </div>
          </td>
        </tr>

        <!-- Rodapé -->
        <tr>
          <td style="padding:16px 28px 24px;border-top:1px solid #f1f5f9;">
            <p style="margin:0;font-size:11px;color:#94a3b8;text-align:center;line-height:1.8;">
              Recebeste este email porque tens conta no PoupeJá.<br>
              <a href="${linkCancelar}" style="color:#059669;text-decoration:none;font-weight:600;">Cancelar o resumo semanal</a>
              ou gere as preferências nas
              <a href="${base}/definicoes" style="color:#059669;text-decoration:none;font-weight:600;">Definições</a>.<br>
              © ${new Date().getFullYear()} PoupeJá ·
              <a href="${base}/privacidade" style="color:#059669;text-decoration:none;">Privacidade</a>
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;

  // Versão texto simples (multipart) — melhora muito a entrega na caixa de
  // entrada e dá fallback a clientes que não mostram HTML.
  const linhasTexto = folhetos
    .map(f => {
      return `• ${f.loja}: ${f.url}`;
    })
    .join("\n");

  const text = `PoupeJá — Folhetos desta semana (${semana})

Bom dia, ${primeiroNome}!

Esta semana há promoções em ${folhetos.length} supermercados:

${linhasTexto}

Ver todos os folhetos: ${base}/folhetos
${campanha ? `
ESTA SEMANA — ${campanha.titulo}
${linkCampanha}
` : ""}${receita ? `
JANTAR DA SEMANA — ${receita.nome} (${detalheReceita})
${linkReceita}
` : ""}
NOVIDADE — Onde está mais barato?
Escreve um produto (laranjas, leite, azeite…) e vê o supermercado mais barato.
Compara Continente, Pingo Doce, Auchan, Lidl e Aldi: ${base}/?atalho=mercados

—
Recebeste este email porque tens conta no PoupeJá.
Cancelar o resumo semanal: ${linkCancelar}
© ${new Date().getFullYear()} PoupeJá`;

  return {
    subject: `🛒 Folhetos ${semana} — PoupeJá`,
    html,
    text,
  };
}
