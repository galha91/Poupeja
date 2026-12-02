import { emailValido, normalizarEmail } from "./subscritores.js";

/*
 * Lembrete semanal do dia das compras, por email, sem conta. A pessoa
 * escolhe o dia; nessa manhã recebe a lista que tem no PoupeJá e um botão
 * para ver onde fica mais barata. O pedido nasce no fim da comparação da
 * lista (LembreteCompras.jsx). Funções puras, testadas em
 * tests/lembreteCompras.test.mjs.
 */

export const DIAS = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"]; // 1..7
export const MAX_ITENS = 25;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Só os nomes dos artigos, curtos e sem duplicados.
export function limparItens(itens) {
  if (!Array.isArray(itens)) return [];
  const vistos = new Set();
  const out = [];
  for (const i of itens) {
    const nome = String(typeof i === "string" ? i : i?.nome || "").replace(/\s+/g, " ").trim().slice(0, 60);
    const k = nome.toLowerCase();
    if (!nome || vistos.has(k)) continue;
    vistos.add(k);
    out.push(nome);
    if (out.length >= MAX_ITENS) break;
  }
  return out;
}

export const diaValido = (d) => Number.isInteger(Number(d)) && Number(d) >= 1 && Number(d) <= 7;

/*
 * O resultado da última comparação da lista (loja mais barata, total e
 * poupança), para o email do dia das compras dizer onde ficou mais barata
 * da última vez. Só números e o nome da cadeia; nada mais entra.
 */
export function limparResumo(r) {
  if (!r || typeof r !== "object") return null;
  const total = Number(r.total), poupanca = Number(r.poupanca || 0);
  const nome = String(r.nome || "").replace(/[<>]/g, "").trim().slice(0, 40);
  if (!nome || !Number.isFinite(total) || total <= 0 || total > 10000) return null;
  return {
    nome,
    total: Math.round(total * 100) / 100,
    poupanca: Number.isFinite(poupanca) && poupanca > 0 && poupanca < total ? Math.round(poupanca * 100) / 100 : 0,
    em: new Date().toISOString().slice(0, 10),
  };
}

export function validarLembrete(corpo) {
  const { email, dia, itens, consentimento, convidado, resumo } = corpo || {};
  if (consentimento !== true) return { erro: "Falta aceitar receber o lembrete por email." };
  if (!emailValido(email)) return { erro: "Escreve um email válido." };
  if (!diaValido(dia)) return { erro: "Escolhe o dia das compras." };
  return {
    lembrete: {
      email: normalizarEmail(email),
      dia: Number(dia),
      itens: limparItens(itens),
      resumo: limparResumo(resumo),
      convidado_id: typeof convidado === "string" && UUID.test(convidado) ? convidado : null,
    },
  };
}

// Dia da semana em Lisboa, de 1 (segunda) a 7 (domingo).
export function diaDaSemanaLisboa(data = new Date()) {
  const nome = data.toLocaleDateString("en-GB", { weekday: "short", timeZone: "Europe/Lisbon" });
  return ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(nome) + 1;
}

const escHtml = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const eur = (v) => Number(v).toFixed(2).replace(".", ",");
/*
 * Onde ficou mais barata da última vez (se foi nos últimos 14 dias). Não é
 * o preço de hoje: diz de quando é e pede para comparar outra vez.
 */
export function blocoResumo(r, hoje = new Date()) {
  if (!r?.nome || !(r.total > 0) || !r.em) return "";
  const dias = Math.round((hoje - new Date(r.em)) / 864e5);
  if (!(dias >= 0 && dias <= 14)) return "";
  const quando = dias === 0 ? "hoje" : dias === 1 ? "ontem" : `há ${dias} dias`;
  return `<div style="margin:16px 0 0;padding:12px 14px;border-radius:12px;background:#eaf3ee;">
      <div style="font-size:13px;color:#2c3b33;">Da última vez que comparaste (${quando}):</div>
      <div style="font-size:17px;font-weight:700;color:#0b6b4f;margin-top:2px;">Mais barata no ${escHtml(r.nome)}: ${eur(r.total)} €</div>
      ${r.poupanca >= 0.01 ? `<div style="font-size:13px;color:#2c3b33;margin-top:2px;">Poupavas ${eur(r.poupanca)} € face à loja mais cara.</div>` : ""}
      <div style="font-size:12px;color:#636d66;margin-top:6px;">Os preços mudam: compara outra vez antes de saíres.</div>
    </div>`;
}

