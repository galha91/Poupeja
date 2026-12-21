import { useState, useEffect } from "react";
import { Bell, BellRing, X, TrendingDown, ChartLine, Mail } from "lucide-react";
import { eur } from "./lib/formato";
import { evento } from "./lib/analytics";
import { estadoPush, ativarPush } from "./lib/push";
import { avaliarPreco } from "./lib/historicoPrecos";
import { N_COMPARADAS } from "./lib/cobertura";
import { idConvidadoAtual } from "./lib/convidado";

/*
 * Alertas de preço e histórico do "Comparar preços".
 *
 * Os alertas vivem em poupeja_alertas_precos (sincronizado com a conta
 * pelo lib/sync). Quem os verifica é o /api/cron-avisos, uma vez por dia,
 * e o aviso chega por notificação — por isso criar um alerta pede
 * notificações logo ali, e não obriga a ir às Definições.
 */

const LS = "poupeja_alertas_precos";
const MAX_ALERTAS = 20;

export function lerAlertas() {
  try { return JSON.parse(localStorage.getItem(LS) || "[]"); } catch { return []; }
}
function guardarAlertas(lista) {
  try { localStorage.setItem(LS, JSON.stringify(lista.slice(0, MAX_ALERTAS))); } catch {}
}
export function alertaDe(q) {
  return lerAlertas().find((a) => a.q === q) || null;
}

/*
 * Aviso por email, sem conta (pages/api/alerta-email.js). O alerta local
 * guarda { id, t } do servidor para o poder cancelar quando é apagado.
 * O último email usado fica neste aparelho para vir preenchido.
 */
const LS_EMAIL = "poupeja_email_alertas";
export const lerEmail = () => { try { return localStorage.getItem(LS_EMAIL) || ""; } catch { return ""; } };

export async function criarAlertaEmail(dados) {
  const r = await fetch("/api/alerta-email", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...dados, consentimento: true, convidado: idConvidadoAtual() }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || "Não foi possível guardar o aviso por email.");
  try { localStorage.setItem(LS_EMAIL, dados.email.trim()); } catch {}
  return { id: j.id, t: j.t, email: dados.email.trim() };
}

/*
 * Aviso por notificação sem conta: o aparelho subscreve o push (como
 * convidado) e entrega ao servidor os artigos a vigiar. Lista de
 * { q, valor, unidade, modo, promo }. Devolve quantos ficaram guardados.
 */
export async function criarAlertasPush(lista) {
  const estado = await ativarPush().catch(() => "inativo");
  if (estado !== "ativo") throw new Error(estado === "bloqueado"
    ? "As notificações estão bloqueadas neste browser. Podes pedir o aviso por email."
    : "Este browser não deixa receber notificações. Podes pedir o aviso por email.");
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (!sub) throw new Error("Não foi possível ativar as notificações.");
  const r = await fetch("/api/alerta-push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      subscription: sub.toJSON(),
      convidado: idConvidadoAtual(),
      alertas: lista.slice(0, 10).map((d) => ({ q: d.q, tipo: "vigiar", unidade: d.unidade, modo: d.modo, valorAtual: d.valor, promo: d.promo })),
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || "Não foi possível guardar o aviso.");
  const qs = new Set(lista.slice(0, 10).map((d) => d.q));
  guardarAlertas(lerAlertas().map((a) => (qs.has(a.q) ? { ...a, push: { endpoint: sub.endpoint } } : a)));
  return j.guardados || 0;
}

function cancelarAlertaPush(alerta) {
  if (!alerta?.push?.endpoint) return;
  fetch("/api/alerta-push", {
    method: "DELETE", keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: alerta.push.endpoint, q: alerta.q }),
  }).catch(() => {});
}

function cancelarAlertaEmail(alerta) {
  cancelarAlertaPush(alerta);
  if (!alerta?.email?.id) return;
  fetch(`/api/alerta-email?s=${encodeURIComponent(alerta.email.id)}&t=${encodeURIComponent(alerta.email.t)}`, { method: "DELETE", keepalive: true }).catch(() => {});
}

/*
 * "Vigiar" um artigo da lista: sem preço-alvo. A referência é o melhor
 * preço de hoje; avisa quando descer ou entrar em promoção (lib/alertas).
 * Uma pesquisa tem um alerta só — vigiar substitui um alvo que lá estivesse.
 */
export function vigiar({ q, valor, unidade, modo, promo }) {
  const atual = lerAlertas();
  if (atual.length >= MAX_ALERTAS && !atual.some((a) => a.q === q)) return null;
  const novo = { id: Date.now(), q, tipo: "vigiar", referencia: valor, unidade, modo, promoNaCriacao: !!promo, criadoEm: new Date().toISOString() };
  guardarAlertas([novo, ...atual.filter((a) => a.q !== q)]);
  evento("alerta_preco_criado", { q, tipo: "vigiar", origem: "lista" });
  return novo;
}
/* Junta o aviso por email a um alerta que já existe neste aparelho. */
export function juntarEmailAoAlerta(q, email) {
  guardarAlertas(lerAlertas().map((a) => (a.q === q ? { ...a, email } : a)));
}

export function deixarDeVigiar(q) {
  cancelarAlertaEmail(alertaDe(q));
  guardarAlertas(lerAlertas().filter((a) => a.q !== q));
  evento("alerta_preco_removido", { q, origem: "lista" });
}

const sufixo = (unidade) => (unidade === "embalagem" ? "" : `/${unidade}`);
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const dataCurta = (iso) => { const [, m, d] = String(iso).split("-"); return `${Number(d)} ${MESES[Number(m) - 1]}`; };

/* ── Histórico: mínimo, máximo e hoje, logo abaixo do preço ── */
const VEREDITO = {
  minimo: (dias) => `O preço mais baixo dos últimos ${dias} dias`,
  bom: () => "Bom preço face aos últimos 30 dias",
  normal: () => "Preço habitual nos últimos 30 dias",
  alto: () => "Acima do habitual nos últimos 30 dias",
};
export function LinhaHistorico({ historico, valorAtual, unidade }) {
  if (!historico?.minimo || valorAtual == null) return null;
  const min = historico.minimo.valor;
  const aval = avaliarPreco(valorAtual, historico);
  const destaque = aval === "minimo" || aval === "bom";
  const suf = sufixo(unidade);
  return (
    <div className="flex items-start gap-2 mt-3" style={{ padding: "8px 10px", borderRadius: 10, background: destaque ? "var(--pj-brand-wash)" : "var(--pj-surface)" }}>
      {destaque
        ? <TrendingDown size={15} style={{ color: "var(--pj-brand-ink)", flexShrink: 0, marginTop: 1 }} />
        : <ChartLine size={15} style={{ color: "var(--pj-text-faint)", flexShrink: 0, marginTop: 1 }} />}
      <span style={{ fontSize: 12.5, lineHeight: 1.45, color: destaque ? "var(--pj-brand-ink)" : "var(--pj-text-muted)" }}>
        {historico.maximo ? (
          <>
            <span style={{ display: "block", fontWeight: 600 }}>{VEREDITO[aval](historico.dias)}</span>
            <span className="pj-num" style={{ display: "block", color: "var(--pj-text-muted)" }}>
              Mín. {eur(min, 2)} € · Máx. {eur(historico.maximo.valor, 2)} € · Hoje {eur(valorAtual, 2)} €{suf}
            </span>
          </>
        ) : aval === "minimo"
          ? <span style={{ fontWeight: 600 }}>{VEREDITO.minimo(historico.dias)}</span>
          : <>Nos últimos 30 dias já esteve a <strong className="pj-num" style={{ color: "var(--pj-text)" }}>{eur(min, 2)} €{suf}</strong> ({dataCurta(historico.minimo.dia)})</>}
      </span>
    </div>
  );
}

/* ── Criar / editar o alerta de uma pesquisa ── */
export function CriarAlerta({ q, valorAtual, unidade, modo, onFechar, onGuardado }) {
  const existente = alertaDe(q);
  const sugestao = Math.max(0.01, Math.floor(valorAtual * 0.95 * 100) / 100);
  const [valor, setValor] = useState(String(existente?.alvo ?? sugestao).replace(".", ","));
  const [push, setPush] = useState("a-ver");
  const [aGuardar, setAGuardar] = useState(false);
  const [email, setEmail] = useState(existente?.email?.email || "");
  const [porEmail, setPorEmail] = useState(!!existente?.email);
  const [aceito, setAceito] = useState(!!existente?.email);
  const [erro, setErro] = useState("");

  useEffect(() => {
    estadoPush().then((e) => {
      setPush(e);
      // Sem notificações possíveis, o email é o caminho: abre-se já.
      if (e === "bloqueado" || e === "sem-suporte") setPorEmail(true);
    });
    if (!existente?.email) setEmail(lerEmail());
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const alvo = parseFloat(String(valor).replace(",", "."));
  const valido = alvo > 0 && alvo < 10000;

  async function guardar() {
    if (!valido) return;
    setErro("");
    if (porEmail && email.trim() && !aceito) return setErro("Marca a caixa para receberes o aviso por email.");
    setAGuardar(true);
    let viaEmail = null;
    if (porEmail && email.trim()) {
      try {
        viaEmail = await criarAlertaEmail({ email, q, alvo: Math.round(alvo * 100) / 100, unidade, modo, valorAtual });
        evento("alerta_email_criado", { origem: "comparar" });
      } catch (e) {
        setErro(e.message);
        setAGuardar(false);
        return;
      }
    } else if (existente?.email) {
      cancelarAlertaEmail(existente);
    }
    // Com email, não se insiste nas notificações; sem email, pede-as.
    let estado = push;
    if (!viaEmail && estado === "inativo") estado = await ativarPush().catch(() => "inativo");
    setPush(estado);
    const novo = { id: existente?.id || Date.now(), q, alvo: Math.round(alvo * 100) / 100, unidade, modo, valorNaCriacao: valorAtual, criadoEm: new Date().toISOString(), ...(viaEmail ? { email: viaEmail } : {}) };
    guardarAlertas([novo, ...lerAlertas().filter((a) => a.q !== q)]);
    evento("alerta_preco_criado", { q });
    setAGuardar(false);
    onGuardado?.(novo, viaEmail ? "email" : estado);
  }

  function apagar() {
    cancelarAlertaEmail(existente);
    guardarAlertas(lerAlertas().filter((a) => a.q !== q));
    onGuardado?.(null);
  }

  return (
    <div className="mt-3" style={{ padding: 14, borderRadius: 14, background: "var(--pj-surface)", border: "1px solid var(--pj-border)" }}>
      <div className="flex items-center justify-between">
        <p style={{ fontSize: 13.5, fontWeight: 600, color: "var(--pj-text)" }}>Avisa-me quando baixar de</p>
        <button onClick={onFechar} aria-label="Fechar" className="pj-tap" style={{ background: "transparent", border: 0, padding: 2, color: "var(--pj-text-faint)" }}><X size={16} /></button>
      </div>
      <div className="flex items-center gap-2 mt-2.5">
        <label className="flex items-center" style={{ flex: 1, minWidth: 0, background: "var(--pj-card)", border: "1px solid var(--pj-border)", borderRadius: 12, padding: "0 12px" }}>
          <input
            value={valor}
            onChange={(e) => setValor(e.target.value.replace(/[^\d.,]/g, ""))}
            inputMode="decimal"
            aria-label="Preço alvo"
            className="pj-num"
            style={{ flex: 1, minWidth: 0, background: "transparent", border: 0, outline: "none", fontSize: 18, fontWeight: 600, padding: "10px 0", color: "var(--pj-text)" }}
          />
          <span style={{ fontSize: 13, fontWeight: 600, color: "var(--pj-text-muted)" }}>€{sufixo(unidade)}</span>
        </label>
        <button onClick={guardar} disabled={!valido || aGuardar} className="pj-tap press"
          style={{ flexShrink: 0, background: "var(--pj-brand)", color: "#fff", border: 0, borderRadius: 12, padding: "12px 16px", fontSize: 13.5, fontWeight: 600, opacity: valido ? 1 : 0.5 }}>
          {existente ? "Atualizar" : "Criar alerta"}
        </button>
      </div>
      <p style={{ fontSize: 11.5, color: "var(--pj-text-faint)", marginTop: 8, lineHeight: 1.5 }}>
        Hoje está a {eur(valorAtual, 2)} €{sufixo(unidade)}. Verificamos todos os dias nos {N_COMPARADAS} supermercados comparados e avisamos quando baixar
        {porEmail ? " — por email" : " — por notificação"}.
        {!porEmail && push === "bloqueado" && " As notificações estão bloqueadas neste telemóvel: recebe o aviso por email."}
        {!porEmail && push === "sem-suporte" && " Este browser não recebe notificações: recebe o aviso por email."}
      </p>

      {/* Aviso por email: sem conta, com consentimento explícito. */}
      {!porEmail ? (
        <button onClick={() => setPorEmail(true)} className="pj-tap flex items-center gap-1.5 mt-2.5"
          style={{ background: "transparent", border: 0, padding: 0, fontSize: 12.5, fontWeight: 600, color: "var(--pj-brand-ink)" }}>
          <Mail size={14} /> {push === "ativo" ? "Receber também por email" : "Receber o aviso por email"}
        </button>
      ) : (
        <div className="mt-3" style={{ paddingTop: 10, borderTop: "1px solid var(--pj-border)" }}>
          <label className="flex items-center gap-2" style={{ background: "var(--pj-card)", border: "1px solid var(--pj-border)", borderRadius: 12, padding: "0 12px" }}>
            <Mail size={15} style={{ color: "var(--pj-text-faint)", flexShrink: 0 }} />
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="o.teu@email.pt" autoComplete="email" aria-label="Email para o aviso"
              style={{ flex: 1, minWidth: 0, background: "transparent", border: 0, outline: "none", fontSize: 14, padding: "11px 0", color: "var(--pj-text)" }} />
          </label>
          <label className="flex items-start gap-2 mt-2" style={{ fontSize: 11.5, color: "var(--pj-text-muted)", lineHeight: 1.5 }}>
            <input type="checkbox" checked={aceito} onChange={(e) => setAceito(e.target.checked)} style={{ marginTop: 2 }} />
            <span>Aceito receber por email os avisos deste alerta. Sem conta; cancelo num toque em cada email. <a href="/privacidade" style={{ color: "var(--pj-brand-ink)", textDecoration: "underline" }}>Privacidade</a></span>
          </label>
        </div>
      )}
      {erro && <p role="alert" style={{ fontSize: 12, fontWeight: 600, color: "var(--pj-danger)", marginTop: 8 }}>{erro}</p>}
      {existente && (
        <button onClick={apagar} className="pj-tap mt-2" style={{ background: "transparent", border: 0, padding: 0, fontSize: 12, fontWeight: 600, color: "var(--pj-danger)" }}>
          Apagar este alerta
        </button>
      )}
    </div>
  );
}

/* ── Os teus alertas (no ecrã inicial do Comparar) ── */
export function ListaAlertas({ onAbrir }) {
  const [alertas, setAlertas] = useState([]);
  useEffect(() => { setAlertas(lerAlertas()); }, []);
  if (!alertas.length) return null;

  function apagar(q) {
    cancelarAlertaEmail(alertaDe(q));
    const l = lerAlertas().filter((a) => a.q !== q);
    guardarAlertas(l);
    setAlertas(l);
    evento("alerta_preco_removido", { q, origem: "comparar" });
  }

  return (
    <div style={{ background: "var(--pj-card)", border: "1px solid var(--pj-border)", borderRadius: 18, overflow: "hidden" }}>
      <p className="flex items-center gap-1.5" style={{ fontSize: 14, fontWeight: 600, color: "var(--pj-text)", padding: "14px 16px 6px" }}>
        <BellRing size={15} style={{ color: "var(--pj-brand-ink)" }} /> Os teus alertas de preço
      </p>
      {alertas.map((a) => (
        <div key={a.id} className="flex items-center gap-3" style={{ padding: "9px 16px", borderTop: "1px solid var(--pj-subtle)" }}>
          <button onClick={() => onAbrir(a.q)} className="pj-tap flex-1 min-w-0 text-left" style={{ background: "transparent", border: 0, padding: 0 }}>
            <span style={{ display: "block", fontSize: 14, fontWeight: 600, color: "var(--pj-text)" }}>{a.q.charAt(0).toUpperCase() + a.q.slice(1)}</span>
            <span className="pj-num" style={{ display: "block", fontSize: 12, color: "var(--pj-text-faint)", marginTop: 1 }}>
              {a.tipo === "vigiar"
                ? `A vigiar · avisamos se descer de ${eur(a.referencia, 2)} €${sufixo(a.unidade)}`
                : `Avisar abaixo de ${eur(a.alvo, 2)} €${sufixo(a.unidade)}`}
              {a.email && " · por email"}
            </span>
          </button>
          <button onClick={() => apagar(a.q)} aria-label={`Apagar alerta de ${a.q}`} className="pj-tap flex items-center justify-center"
            style={{ width: 30, height: 30, borderRadius: 9, background: "var(--pj-subtle)", border: 0, color: "var(--pj-text-muted)" }}>
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

/* Botão do cartão do vencedor. */
export function BotaoAlerta({ ativo, aberto, onClick }) {
  return (
    <button onClick={onClick} aria-expanded={aberto} aria-label={ativo ? "Alerta de preço ativo" : "Criar alerta de preço"}
      className="pj-tap press flex items-center justify-center gap-1.5"
      style={{ background: ativo ? "var(--pj-brand-wash)" : "var(--pj-subtle)", color: ativo ? "var(--pj-brand-ink)" : "var(--pj-text)", fontSize: 13.5, fontWeight: 600, padding: "11px 13px", borderRadius: 12, border: 0 }}>
      {ativo ? <BellRing size={15} /> : <Bell size={15} />}
    </button>
  );
}

/* ── Pesquisa sem resultado: «avisa-me por email quando houver» ──
 * Um aviso único (tipo "aparecer"): o cron-alertas-email procura a pesquisa
 * todos os dias e escreve quando passa a haver um produto igual ao pedido. */
export function AvisarQuandoHouver({ q }) {
  const [aberto, setAberto] = useState(false);
  const [email, setEmail] = useState("");
  const [aceito, setAceito] = useState(false);
  const [estado, setEstado] = useState("pronto"); // pronto | a-guardar | feito
  const [erro, setErro] = useState("");

  useEffect(() => { setEstado("pronto"); setErro(""); setAberto(false); setEmail(lerEmail()); }, [q]);

  async function guardar() {
    setErro("");
    if (!aceito) return setErro("Marca a caixa para receberes o aviso por email.");
    setEstado("a-guardar");
    try {
      await criarAlertaEmail({ email, q, tipo: "aparecer", unidade: "embalagem", modo: "unidade", valorAtual: 1 });
      evento("alerta_email_criado", { origem: "sem_resultado" });
      setEstado("feito");
    } catch (e) {
      setErro(e.message);
      setEstado("pronto");
    }
  }

  if (estado === "feito") {
    return (
      <p className="flex items-start gap-2 mt-3" style={{ fontSize: 13, lineHeight: 1.5, color: "var(--pj-brand-ink)", fontWeight: 600 }}>
        <BellRing size={15} style={{ flexShrink: 0, marginTop: 2 }} />
        Combinado. Escrevemos-te quando houver «{q}» nos supermercados comparados.
      </p>
    );
  }
  if (!aberto) {
    return (
      <button onClick={() => { setAberto(true); evento("sem_resultado_alerta_aberto"); }} className="pj-tap press inline-flex items-center gap-1.5 mt-3"
        style={{ background: "var(--pj-brand-wash)", color: "var(--pj-brand-ink)", border: 0, borderRadius: 12, padding: "9px 14px", fontSize: 13, fontWeight: 600 }}>
        <Bell size={14} /> Avisa-me por email quando houver
      </button>
    );
  }
  return (
    <div className="mt-3" style={{ padding: 12, borderRadius: 14, background: "var(--pj-surface)", border: "1px solid var(--pj-border)" }}>
      <p style={{ fontSize: 13, fontWeight: 600, color: "var(--pj-text)" }}>Escrevemos-te uma vez, quando aparecer.</p>
      <div className="flex items-center gap-2 mt-2">
        <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" inputMode="email" autoComplete="email" placeholder="o-teu@email.pt" aria-label="O teu email"
          style={{ flex: 1, minWidth: 0, background: "var(--pj-card)", border: "1px solid var(--pj-border)", borderRadius: 12, padding: "10px 12px", fontSize: 14, color: "var(--pj-text)", outline: "none" }} />
        <button onClick={guardar} disabled={estado === "a-guardar" || !email.includes("@")} className="pj-tap press"
          style={{ flexShrink: 0, background: "var(--pj-brand)", color: "#fff", border: 0, borderRadius: 12, padding: "11px 14px", fontSize: 13.5, fontWeight: 600, opacity: email.includes("@") ? 1 : 0.5 }}>
          {estado === "a-guardar" ? "A guardar…" : "Avisar"}
        </button>
      </div>
      <label className="flex items-start gap-2 mt-2.5" style={{ fontSize: 12, color: "var(--pj-text-muted)", lineHeight: 1.45 }}>
        <input type="checkbox" checked={aceito} onChange={(e) => setAceito(e.target.checked)} style={{ marginTop: 2 }} />
        Aceito receber este aviso por email. Só uso o email para isto e posso cancelar no próprio email.
      </label>
      {erro && <p role="alert" style={{ fontSize: 12.5, color: "#b4472e", marginTop: 6 }}>{erro}</p>}
    </div>
  );
}
