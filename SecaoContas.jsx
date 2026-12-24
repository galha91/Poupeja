import { useState, useEffect, useCallback, useRef } from "react";
import dynamic from "next/dynamic";
import {
  Plus, Trash2, Check, ChevronLeft, ChevronRight, ExternalLink, Pencil,
  CalendarDays, Building2, RefreshCw,
} from "lucide-react";
import { eur } from "./lib/formato";
import ValorVivo from "./ValorVivo";
import { Campo, BotaoPrincipal, BotaoSecundario, Chip, Nota, Erro, Folha, Cartao, Separadores, NUMERO_GRANDE, ROTULO, useDesfazer, reporItem } from "./UiSimples";

// Crédito Habitação / Renda — sub-secção irmã, carregada só quando aberta
const SecaoCasaConteudo = dynamic(() => import("./SecaoCasa"), {
  loading: () => <div className="mx-4 mt-4 h-40 rounded-2xl animate-pulse" style={{ background: "var(--pj-subtle)" }} />,
});

// Eletricidade, gás, telecomunicações e seguros: renovações e fidelizações
const ContasRenovacoes = dynamic(() => import("./ContasRenovacoes"), {
  loading: () => <div className="mx-4 mt-4 h-40 rounded-2xl animate-pulse" style={{ background: "var(--pj-subtle)" }} />,
});

/*
 * Contas fixas do mês. Mesmo desenho das Renovações (UiSimples): um número
 * grande, uma lista, uma ação principal e os formulários numa folha.
 * Sem emojis nem valores "sugeridos" inventados — as sugestões só dão o nome.
 */

const CATS = [
  { id: "habitacao",  label: "Habitação",    cor: "var(--pj-cat-verde)" },
  { id: "energia",    label: "Energia",      cor: "var(--pj-cat-ocre)" },
  { id: "internet",   label: "Internet/Tel", cor: "var(--pj-cat-azul)" },
  { id: "seguro",     label: "Seguros",      cor: "var(--pj-cat-ameixa)" },
  { id: "saude",      label: "Saúde",        cor: "var(--pj-cat-rosa)" },
  { id: "transporte", label: "Transporte",   cor: "var(--pj-cat-terracota)" },
  { id: "lazer",      label: "Lazer",        cor: "var(--pj-cat-petroleo)" },
  { id: "outro",      label: "Outro",        cor: "var(--pj-cat-cinza)" },
];
const catById = Object.fromEntries(CATS.map(c => [c.id, c]));

const SUGESTOES = [
  { nome: "Renda",            cat: "habitacao" },
  { nome: "Prestação da casa", cat: "habitacao" },
  { nome: "Condomínio",       cat: "habitacao" },
  { nome: "Eletricidade",     cat: "energia" },
  { nome: "Gás",              cat: "energia" },
  { nome: "Água",             cat: "energia" },
  { nome: "Internet",         cat: "internet" },
  { nome: "Telemóvel",        cat: "internet" },
  { nome: "Seguro automóvel", cat: "seguro" },
  { nome: "Seguro de saúde",  cat: "saude" },
  { nome: "Passe",            cat: "transporte" },
  { nome: "Ginásio",          cat: "lazer" },
  { nome: "Streaming",        cat: "lazer" },
];

const MESES_PT = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
const MESES_CURTOS = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];

const euros = v => `${eur(v, 2)} €`;
const eurosRedondo = v => `${Math.round(v).toLocaleString("pt-PT")} €`;

function mesChave(offset = 0) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function mesNomeCompleto(offset = 0) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + offset);
  const ano = d.getFullYear();
  const mesLabel = MESES_PT[d.getMonth()];
  return ano !== new Date().getFullYear() ? `${mesLabel} ${ano}` : mesLabel;
}

function lerContas() {
  try { return JSON.parse(localStorage.getItem("poupeja_contas") || "[]"); } catch { return []; }
}
function guardarContas(lista) {
  localStorage.setItem("poupeja_contas", JSON.stringify(lista));
}
function lerPagamentos() {
  try { return JSON.parse(localStorage.getItem("poupeja_contas_pago") || "{}"); } catch { return {}; }
}
function guardarPagamentos(obj) {
  localStorage.setItem("poupeja_contas_pago", JSON.stringify(obj));
}
function novoId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

/** O estado de cada conta, em palavras. O dia já está à esquerda. */
function quandoVence(conta, { pago, esMesAtual, hoje }) {
  const falta = conta.diaVencimento - hoje;
  if (pago) return { texto: "Paga", tom: "ok" };
  if (!esMesAtual) return { texto: "Por marcar", tom: null };
  if (falta === 0) return { texto: "Vence hoje", tom: "danger" };
  if (falta === 1) return { texto: "Vence amanhã", tom: "warn" };
  if (falta < 0) return { texto: "Já passou", tom: "warn" };
  return { texto: `Daqui a ${falta} dias`, tom: falta <= 3 ? "warn" : null };
}

/* ─── Formulário ─── */
function FormConta({ inicial, sugestao = null, onGuardar }) {
  const [nome,  setNome]  = useState(inicial?.nome || sugestao?.nome || "");
  const [valor, setValor] = useState(inicial?.valor != null ? String(inicial.valor).replace(".", ",") : "");
  const [dia,   setDia]   = useState(inicial?.diaVencimento ? String(inicial.diaVencimento) : "");
  const [cat,   setCat]   = useState(inicial?.categoria || sugestao?.cat || "");
  const [erro,  setErro]  = useState("");
  const formRef = useRef(null);

  // Veio de uma sugestão: só falta o valor e o dia.
  // A folha põe o foco nela própria ao abrir: espera-se que acabe.
  useEffect(() => {
    if (!sugestao) return;
    const t = setTimeout(() => formRef.current?.querySelector('[data-campo="valor"]')?.focus(), 80);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function usarSugestao(s) {
    setNome(s.nome);
    setCat(s.cat);
    formRef.current?.querySelector('[data-campo="valor"]')?.focus();
  }

  function submeter(e) {
    e.preventDefault();
    const v = parseFloat(valor.replace(/\s|€/g, "").replace(",", "."));
    const d = parseInt(dia, 10);
    if (!nome.trim())                 { setErro("Escreve o nome da conta."); return; }
    if (!Number.isFinite(v) || v <= 0) { setErro("Indica quanto pagas por mês."); return; }
    if (isNaN(d) || d < 1 || d > 31) { setErro("Indica o dia do mês em que pagas (1 a 31)."); return; }
    setErro("");
    // `emoji` fica vazio: já não é mostrado e não deve ficar um antigo agarrado.
    onGuardar({ nome: nome.trim(), valor: Math.round(v * 100) / 100, diaVencimento: d, categoria: cat || "outro", emoji: "" });
  }

  return (
    <form ref={formRef} onSubmit={submeter} className="flex flex-col gap-4 pb-2" noValidate>
      {!inicial && !sugestao && (
        <div>
          <p style={{ ...ROTULO, marginBottom: 8 }}>Sugestões</p>
          <div className="flex flex-wrap gap-2">
            {SUGESTOES.map(s => (
              <Chip key={s.nome} ativo={nome === s.nome} onClick={() => usarSugestao(s)}>{s.nome}</Chip>
            ))}
          </div>
        </div>
      )}

      <Campo label="Nome" type="text" maxLength={40} placeholder="ex: Renda, NOS, Fidelidade"
        value={nome} onChange={e => setNome(e.target.value)} />

      <div className="grid gap-3" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <Campo label="Valor por mês" type="text" inputMode="decimal" placeholder="0,00 €"
          value={valor} onChange={e => setValor(e.target.value)} data-campo="valor" />
        <Campo label="Dia do pagamento" type="text" inputMode="numeric" placeholder="1 a 31" maxLength={2}
          value={dia} onChange={e => setDia(e.target.value.replace(/\D/g, ""))} />
      </div>

      {!sugestao && <div>
        <p style={{ ...ROTULO, marginBottom: 8 }}>Categoria</p>
        <div className="flex flex-wrap gap-2">
          {CATS.map(c => (
            <Chip key={c.id} ativo={cat === c.id} onClick={() => setCat(c.id)}>{c.label}</Chip>
          ))}
        </div>
      </div>}

      <Erro>{erro}</Erro>
      <BotaoPrincipal type="submit">{inicial ? "Guardar alterações" : "Guardar"}</BotaoPrincipal>
    </form>
  );
}

/* ─── Oportunidades de poupança por categoria ─── */
const OPORTUNIDADES = [
  { cats: ["energia"],   label: "Luz, gás e água",      provider: "ComparaJá",       url: "https://www.comparaja.pt/?ref=poupeja" },
  { cats: ["internet"],  label: "Internet e telemóvel", provider: "ComparaJá",       url: "https://www.comparaja.pt/?ref=poupeja" },
  { cats: ["seguro"],    label: "Seguros",              provider: "ComparaJá",       url: "https://www.comparaja.pt/?ref=poupeja" },
  // Só para a prestação: uma renda ou o condomínio não são crédito.
  { cats: ["habitacao"], label: "Crédito habitação",    provider: "Doutor Finanças", url: "https://www.doutorfinancas.pt/?ref=poupeja", minMensal: 200, nome: /presta|cr[eé]dito|empr[eé]stimo|hipoteca/i },
];

/*
 * Antes mostrava "podes poupar até €X/ano" com percentagens fixas (22%, 25%…)
 * sem fonte — um valor inventado. Agora só aparece um número quando vem de
 * uma comparação real: o resultado do simulador da ERSE guardado em
 * Contas → Renovações. O resto é o convite a comparar, sem prometer valores.
 */
function serveOportunidade(op, c) {
  return op.cats.includes(c.categoria) && (!op.minMensal || c.valor >= op.minMensal) && (!op.nome || op.nome.test(c.nome || ""));
}

function calcOportunidades(contas) {
  return OPORTUNIDADES.filter(op =>
    contas.some(c => serveOportunidade(op, c))
  );
}

function poupancaErse() {
  try {
    const ren = JSON.parse(localStorage.getItem("poupeja_renovacoes") || "[]");
    let total = 0;
    for (const c of Array.isArray(ren) ? ren : []) {
      const alt = Number(c?.resultadoErse?.valorAnual);
      const porAno = { mensal: 12, trimestral: 4, semestral: 2, anual: 1 }[c?.periodicidade] || 12;
      const atual = Number(c?.valor) * porAno;
      if (Number.isFinite(alt) && alt > 0 && Number.isFinite(atual) && atual > alt) total += atual - alt;
    }
    return Math.round(total);
  } catch { return 0; }
}

function PagarMenos({ contas, onIrRenovacoes }) {
  const ativas = calcOportunidades(contas);
  if (ativas.length === 0) return null;
  const erse = poupancaErse();
  const temEnergia = contas.some(c => c.categoria === "energia");

  return (
    <Cartao className="mt-6 overflow-hidden">
      <div className="px-4 pt-4 pb-2">
        <p className="font-display" style={{ fontSize: 20, fontWeight: 600, letterSpacing: "-0.015em", color: "var(--pj-text)" }}>Pagar menos</p>
        <p style={{ fontSize: 15, lineHeight: 1.45, color: "var(--pj-text-muted)", marginTop: 2 }}>
          {erse > 0
            ? <>O simulador da ERSE encontrou <strong style={{ color: "var(--pj-brand-ink)" }}>{eurosRedondo(erse)}/ano</strong> de poupança na energia.</>
            : "Compara estas contas pelo menos uma vez por ano."}
        </p>
      </div>
      {ativas.map(op => (
        <a key={op.label} href={op.url} target="_blank" rel="noopener noreferrer"
          className="press pj-tap flex items-center gap-3 px-4 no-underline"
          style={{ minHeight: 60, borderTop: "1px solid var(--pj-subtle)" }}>
          <span className="flex-1 min-w-0">
            <span className="block" style={{ fontSize: 16, fontWeight: 600, color: "var(--pj-text)" }}>{op.label}</span>
            <span className="block" style={{ fontSize: 14, color: "var(--pj-text-muted)" }}>Comparar no {op.provider}</span>
          </span>
          <ExternalLink size={14} style={{ color: "var(--pj-text-faint)" }} aria-hidden="true" />
        </a>
      ))}
      {temEnergia && onIrRenovacoes && (
        <button onClick={onIrRenovacoes} className="press pj-tap w-full flex items-center gap-3 px-4 text-left"
          style={{ minHeight: 60, borderTop: "1px solid var(--pj-subtle)", background: "none" }}>
          <span className="flex-1" style={{ fontSize: 15, fontWeight: 600, color: "var(--pj-brand-ink)" }}>
            Comparar a energia no simulador oficial da ERSE
          </span>
          <ChevronRight size={16} style={{ color: "var(--pj-brand-ink)" }} aria-hidden="true" />
        </button>
      )}
    </Cartao>
  );
}

/* ─── Para onde vai o dinheiro ─── */
function PorCategoria({ contas, total }) {
  const linhas = CATS
    .map(c => ({ ...c, valor: contas.filter(x => x.categoria === c.id).reduce((s, x) => s + x.valor, 0) }))
    .filter(c => c.valor > 0)
    .sort((a, b) => b.valor - a.valor);
  if (linhas.length < 2 || total <= 0) return null;

  return (
    <Cartao className="mt-6 p-4">
      <p className="font-display" style={{ fontSize: 20, fontWeight: 600, letterSpacing: "-0.015em", color: "var(--pj-text)" }}>Para onde vai o dinheiro</p>
      <div className="flex mt-3 overflow-hidden" style={{ height: 14, borderRadius: 99, gap: 2 }} aria-hidden="true">
        {linhas.map(c => <div key={c.id} className="pj-parte" style={{ flexGrow: c.valor, flexBasis: 0, background: c.cor }} />)}
      </div>
      <ul className="mt-3 flex flex-col">
        {linhas.map(c => (
          <li key={c.id} className="flex items-center gap-2.5" style={{ minHeight: 42, fontSize: 16 }}>
            <span style={{ width: 11, height: 11, borderRadius: 99, background: c.cor, flexShrink: 0 }} aria-hidden="true" />
            <span className="flex-1" style={{ color: "var(--pj-text)" }}>{c.label}</span>
            <span style={{ fontSize: 14, color: "var(--pj-text-muted)" }}>{Math.round((c.valor / total) * 100)}%</span>
            <span style={{ fontWeight: 600, color: "var(--pj-text)", minWidth: 76, textAlign: "right" }}>{euros(c.valor)}</span>
          </li>
        ))}
      </ul>
    </Cartao>
  );
}

/*
 * Uma conta na linha do tempo do mês: o dia à esquerda, ligado ao seguinte,
 * e o círculo de "paga" à direita, com espaço para o polegar.
 */
function LinhaConta({ conta, pago, podeMarcar, vence, primeira, ultima, onMarcar, onAbrir }) {
  const cor = vence.tom === "danger" ? "var(--pj-danger)" : vence.tom === "warn" ? "var(--pj-warn)" : vence.tom === "ok" ? "var(--pj-brand-ink)" : "var(--pj-text-muted)";
  const fio = (visivel) => ({ flex: 1, width: 2, background: visivel ? "var(--pj-border)" : "transparent" });
  return (
    <li className="flex items-stretch" style={{ minHeight: 76 }}>
      <span aria-hidden="true" className="flex flex-col items-center" style={{ width: 48, flex: "none" }}>
        <span style={fio(!primeira)} />
        <span className="pj-num" style={{ padding: "4px 0", fontSize: 19, fontWeight: 700, color: pago ? "var(--pj-text-faint)" : vence.tom === "danger" || vence.tom === "warn" ? cor : "var(--pj-text)" }}>{conta.diaVencimento}</span>
        <span style={fio(!ultima)} />
      </span>
      <button type="button" onClick={onAbrir} aria-label={`${conta.nome}, dia ${conta.diaVencimento}, ${euros(conta.valor)}, ${vence.texto}`} className="press pj-tap flex-1 min-w-0 flex items-center text-left" style={{ gap: 10, padding: "0 2px 0 12px", background: "none", border: 0 }}>
        <span className="flex-1 min-w-0">
          <span className="block truncate" style={{ fontSize: 17, fontWeight: 600, color: pago ? "var(--pj-text-muted)" : "var(--pj-text)" }}>{conta.nome}</span>
          <span className="block truncate" style={{ fontSize: 14, color: cor, fontWeight: vence.tom ? 600 : 400 }}>{vence.texto}</span>
        </span>
        <span className="pj-num" style={{ fontSize: 17, fontWeight: 700, color: pago ? "var(--pj-text-muted)" : "var(--pj-text)", whiteSpace: "nowrap" }}>{euros(conta.valor)}</span>
      </button>
      <button type="button" onClick={onMarcar} disabled={!podeMarcar} aria-pressed={pago} aria-label={pago ? `${conta.nome}: marcar como por pagar` : `${conta.nome}: marcar como paga`}
        className="pj-tap press flex items-center justify-center flex-shrink-0" style={{ width: 50, background: "none", border: 0 }}>
        <span className="flex items-center justify-center" style={{ width: 32, height: 32, borderRadius: 99, border: pago ? "0" : "2px solid var(--pj-text-faint)", background: pago ? "var(--pj-brand)" : "transparent", opacity: podeMarcar || pago ? 1 : 0.4 }}>
          {pago && <Check className="pj-visto" size={19} strokeWidth={3} color="#fff" aria-hidden="true" />}
        </span>
      </button>
    </li>
  );
}

/*
 * Sem contas ainda: uma folha para preencher de uma vez, sem abrir um
 * formulário por conta. Só os nomes vêm postos; o que ficar em branco não conta.
 */
const PRIMEIRAS = ["Renda", "Prestação da casa", "Eletricidade", "Água", "Internet", "Telemóvel", "Seguro automóvel", "Ginásio"];
const COLUNAS = { display: "grid", gridTemplateColumns: "minmax(0,1fr) 52px 104px", columnGap: 8, alignItems: "center" };
const lerValor = (t) => { const v = parseFloat(String(t || "").replace(/\s|€/g, "").replace(",", ".")); return Number.isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : 0; };
const lerDia = (t) => { const d = parseInt(t, 10); return d >= 1 && d <= 31 ? d : 0; };

function FolhaInicial({ onGuardar, onOutra }) {
  const [campos, setCampos] = useState({});
  const [erro, setErro] = useState(false);
  const muda = (nome, c, v) => { setErro(false); setCampos((x) => ({ ...x, [nome]: { ...x[nome], [c]: v } })); };
  const cheias = PRIMEIRAS.filter((n) => lerValor(campos[n]?.valor));
  const total = cheias.reduce((t, n) => t + lerValor(campos[n].valor), 0);
  const semDia = cheias.filter((n) => !lerDia(campos[n]?.dia));

  function submeter(e) {
    e.preventDefault();
    if (!cheias.length) return;
    if (semDia.length) { setErro(true); document.getElementById(`dia-${PRIMEIRAS.indexOf(semDia[0])}`)?.focus(); return; }
    onGuardar(cheias.map((n) => ({ id: novoId(), nome: n, valor: lerValor(campos[n].valor), diaVencimento: lerDia(campos[n].dia), categoria: SUGESTOES.find((x) => x.nome === n).cat, emoji: "" })));
  }
  const CX = { width: "100%", minWidth: 0, height: 44, padding: "0 10px", borderRadius: 8, border: "1px solid var(--pj-border)", background: "var(--pj-card)", color: "var(--pj-text)", fontSize: 17, textAlign: "right", outlineColor: "var(--pj-brand)" };
  return (
    <form onSubmit={submeter} noValidate>
      <p style={{ margin: "4px 0 16px", fontSize: 16, lineHeight: 1.45, color: "var(--pj-text)" }}>Preenche as que pagas. O resto fica em branco.</p>
      <div aria-hidden="true" style={{ ...COLUNAS, paddingBottom: 6, fontSize: 14, color: "var(--pj-text-muted)" }}><span>Conta</span><span style={{ textAlign: "right" }}>Dia</span><span style={{ textAlign: "right" }}>Por mês</span></div>
      {PRIMEIRAS.map((n, i) => {
        const falta = erro && semDia.includes(n);
        return (
          <div key={n} style={{ ...COLUNAS, minHeight: 56, borderTop: "1px solid var(--pj-border)" }}>
            <label htmlFor={`valor-${i}`} style={{ fontSize: 17, lineHeight: 1.2, color: "var(--pj-text)" }}>{n}</label>
            <input id={`dia-${i}`} aria-label={`${n}: dia do mês em que pagas`} aria-invalid={falta} inputMode="numeric" maxLength={2} autoComplete="off" value={campos[n]?.dia || ""} onChange={(e) => muda(n, "dia", e.target.value.replace(/\D/g, ""))} className="pj-num" style={{ ...CX, borderColor: falta ? "var(--pj-danger)" : "var(--pj-border)" }} />
            <span style={{ position: "relative" }}>
              <input id={`valor-${i}`} inputMode="decimal" autoComplete="off" value={campos[n]?.valor || ""} onChange={(e) => muda(n, "valor", e.target.value.replace(/[^\d.,]/g, ""))} className="pj-num" style={{ ...CX, paddingRight: 28 }} />
              <span aria-hidden="true" style={{ position: "absolute", right: 10, top: 11, fontSize: 16, color: "var(--pj-text-muted)" }}>€</span>
            </span>
          </div>
        );
      })}
      <div className="flex items-baseline justify-between" style={{ padding: "14px 0", borderTop: "2px solid var(--pj-text)" }}>
        <span style={{ fontSize: 17, fontWeight: 700, color: "var(--pj-text)" }}>Total</span>
        <span className="pj-num" aria-live="polite" style={{ fontSize: 22, fontWeight: 700, color: "var(--pj-text)" }}><ValorVivo v={total} ms={250} /> €</span>
      </div>
      {erro && semDia.length > 0 && <p role="alert" style={{ margin: "0 0 12px", fontSize: 15, color: "var(--pj-danger)" }}>Falta o dia em: {semDia.join(", ")}.</p>}
      <BotaoPrincipal type="submit" disabled={!cheias.length} style={{ borderRadius: 10 }}>{cheias.length > 1 ? `Guardar ${cheias.length} contas` : "Guardar"}</BotaoPrincipal>
      <button type="button" onClick={onOutra} className="pj-tap w-full" style={{ minHeight: 48, marginTop: 4, border: 0, background: "none", fontSize: 16, fontWeight: 600, color: "var(--pj-brand-ink)" }}>Tenho uma que não está aqui</button>
    </form>
  );
}

/* ─── Detalhe ─── */
function Detalhe({ conta, pagamentos, pago, podeMarcar, onMarcar, onEditar, onApagar }) {
  const cat = catById[conta.categoria] || catById.outro;
  const meses = Array.from({ length: 6 }, (_, i) => {
    const k = mesChave(i - 5);
    return { k, pago: !!pagamentos[k]?.[conta.id], label: MESES_CURTOS[parseInt(k.split("-")[1], 10) - 1] };
  });
  const op = OPORTUNIDADES.find(o => serveOportunidade(o, conta));

  return (
    <div className="flex flex-col gap-5 pb-2">
      <div>
        <p className="font-display" style={{ fontSize: 40, letterSpacing: "-0.03em", fontWeight: 600, color: "var(--pj-text)", lineHeight: 1.1 }}>
          {euros(conta.valor)}<span style={{ fontSize: 17, letterSpacing: 0, color: "var(--pj-text-muted)", fontWeight: 500 }}> /mês</span>
        </p>
        <p style={{ fontSize: 15, color: "var(--pj-text-muted)", marginTop: 4 }}>
          {eurosRedondo(conta.valor * 12)} por ano · paga-se ao dia {conta.diaVencimento} · {cat.label}
        </p>
      </div>

      {podeMarcar && (
        pago
          ? <BotaoSecundario onClick={onMarcar} className="w-full" style={{ minHeight: 52 }}>Paga este mês · desfazer</BotaoSecundario>
          : <BotaoPrincipal onClick={onMarcar}><Check size={18} /> Marcar como paga</BotaoPrincipal>
      )}

      <div>
        <p style={{ ...ROTULO, marginBottom: 8 }}>Últimos 6 meses</p>
        <div className="grid grid-cols-6 gap-1.5">
          {meses.map(m => (
            <div key={m.k} className="flex flex-col items-center gap-1">
              <div className="flex items-center justify-center" title={m.pago ? "Paga" : "Por marcar"}
                style={{ width: "100%", height: 40, borderRadius: 12, background: m.pago ? "var(--pj-brand)" : "var(--pj-subtle)" }}>
                {m.pago && <Check size={14} strokeWidth={3} color="#fff" />}
              </div>
              <span style={{ fontSize: 13, color: "var(--pj-text-muted)" }}>{m.label}</span>
            </div>
          ))}
        </div>
      </div>

      {op && (
        <a href={op.url} target="_blank" rel="noopener noreferrer" className="press pj-tap flex items-center gap-3 no-underline"
          style={{ minHeight: 52, padding: "0 16px", borderRadius: 16, background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}>
          <span className="flex-1" style={{ fontSize: 16, fontWeight: 600, color: "var(--pj-text)" }}>Comparar preços no {op.provider}</span>
          <ExternalLink size={14} style={{ color: "var(--pj-text-faint)" }} aria-hidden="true" />
        </a>
      )}

      <div className="flex gap-2">
        <BotaoSecundario onClick={onEditar} className="flex-1"><Pencil size={14} /> Editar</BotaoSecundario>
        <BotaoSecundario onClick={onApagar} aria-label="Apagar" style={{ color: "var(--pj-danger)", background: "var(--pj-danger-wash)" }}><Trash2 size={15} /></BotaoSecundario>
      </div>
    </div>
  );
}

/* ─── Ecrã ─── */
function ContasFixasConteudo({ onIrRenovacoes }) {
  const [contas, setContas]         = useState([]);
  const [pagamentos, setPagamentos] = useState({});
  const [lido, setLido]             = useState(false);
  const [mesOff, setMesOff]         = useState(0);
  const [folha, setFolha]           = useState(null); // { modo: "nova" | "ver" | "editar", id? }
  const [avisoDesfazer, oferecerDesfazer] = useDesfazer();
  const contasRef = useRef(contas);
  contasRef.current = contas;

  const hoje       = new Date().getDate();
  const esMesAtual = mesOff === 0;
  const mes        = mesChave(mesOff);

  const carregar = useCallback(() => {
    setContas(lerContas());
    setPagamentos(lerPagamentos());
    setLido(true);
  }, []);
  useEffect(() => { carregar(); }, [carregar]);

  const pagosMes      = pagamentos[mes] || {};
  const totalMensal   = contas.reduce((s, c) => s + c.valor, 0);
  const totalPago     = contas.filter(c => pagosMes[c.id]).reduce((s, c) => s + c.valor, 0);
  const totalPendente = totalMensal - totalPago;
  const pct           = totalMensal > 0 ? (totalPago / totalMensal) * 100 : 0;
  const porDia        = (a, b) => a.diaVencimento - b.diaVencimento;
  const pagas         = contas.filter(c => pagosMes[c.id]);
  const atual         = folha?.id ? contas.find(c => c.id === folha.id) : null;

  function gravarContas(lista) {
    setContas(lista);
    guardarContas(lista);
  }

  function togglePago(id) {
    if (!esMesAtual) return;
    const novos = { ...pagamentos, [mes]: { ...(pagamentos[mes] || {}) } };
    if (novos[mes][id]) delete novos[mes][id]; else novos[mes][id] = true;
    setPagamentos(novos);
    guardarPagamentos(novos);
  }

  function adicionar(dados) {
    gravarContas([...contas, { id: novoId(), ...dados }]);
    setFolha(null);
  }

  function apagar(id) {
    const idx = contas.findIndex(c => c.id === id), item = contas[idx];
    gravarContas(contas.filter(c => c.id !== id));
    setFolha(null);
    oferecerDesfazer("Conta apagada", () => gravarContas(reporItem(contasRef.current, item, idx)));
  }

  const porOrdem = [...contas].sort(porDia);
  const linha = (c, i) => (
    <LinhaConta
      key={c.id}
      conta={c}
      primeira={i === 0}
      ultima={i === porOrdem.length - 1}
      pago={!!pagosMes[c.id]}
      podeMarcar={esMesAtual}
      vence={quandoVence(c, { pago: !!pagosMes[c.id], esMesAtual, hoje })}
      onMarcar={() => togglePago(c.id)}
      onAbrir={() => setFolha({ modo: "ver", id: c.id })}
    />
  );
  const SETA = { width: 44, height: 44, background: "none", border: 0, color: "var(--pj-text)" };

  return (
    <div className="pb-28 px-4">
      {avisoDesfazer}
      {contas.length === 0 ? (lido && <FolhaInicial onGuardar={gravarContas} onOutra={() => setFolha({ modo: "nova" })} />) : (
        <>
          <div>
            <div className="flex items-center justify-between">
              <span style={{ fontSize: 16, color: "var(--pj-text-muted)" }}>{totalPendente > 0.004 ? (esMesAtual ? "Falta sair" : "Ficou por marcar") : "Tudo pago"}</span>
              <span className="flex items-center">
                <button type="button" onClick={() => setMesOff(o => o - 1)} aria-label="Mês anterior" className="press pj-tap flex items-center justify-center" style={SETA}><ChevronLeft size={20} /></button>
                <span className="text-center" style={{ minWidth: 78, fontSize: 15, fontWeight: 600 }}>{mesNomeCompleto(mesOff)}</span>
                <button type="button" onClick={() => setMesOff(o => Math.min(0, o + 1))} aria-label="Mês seguinte" disabled={esMesAtual} className="press pj-tap flex items-center justify-center" style={{ ...SETA, opacity: esMesAtual ? 0.3 : 1 }}><ChevronRight size={20} /></button>
              </span>
            </div>
            <div>
              <p className="font-display pj-num" aria-live="polite" style={{ ...NUMERO_GRANDE, margin: 0, color: "var(--pj-text)" }}><ValorVivo v={totalPendente > 0.004 ? totalPendente : totalMensal} /> €</p>
              <div className="overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label="Pago este mês" style={{ height: 6, marginTop: 14, borderRadius: 3, background: "var(--pj-border)" }}>
                <div className="pj-enche" style={{ width: "100%", height: "100%", borderRadius: 3, background: "var(--pj-brand)", transformOrigin: "left", transform: `scaleX(${pct / 100})` }} />
              </div>
              <p className="pj-num" style={{ margin: "10px 0 0", fontSize: 15, color: "var(--pj-text-muted)" }}>{pagas.length} de {contas.length} pagas · {euros(totalMensal)} por mês</p>
            </div>
          </div>
          <ol className="anim-up anim-up-1" style={{ listStyle: "none", margin: "14px 0 0", padding: 0 }}>{porOrdem.map(linha)}</ol>
          <BotaoPrincipal className="mt-4" onClick={() => setFolha({ modo: "nova" })}><Plus size={18} /> Adicionar conta</BotaoPrincipal>
        </>
      )}

      <PorCategoria contas={contas} total={totalMensal} />
      <PagarMenos contas={contas} onIrRenovacoes={onIrRenovacoes} />

      {contas.length > 0 && (
        <Nota className="mt-6 text-center">
          Toca no círculo para marcar uma conta como paga. No início de cada mês começam todas por pagar.
        </Nota>
      )}

      {folha?.modo === "nova" && (
        <Folha titulo="Nova conta" onFechar={() => setFolha(null)}>
          <FormConta sugestao={folha.sugestao} onGuardar={adicionar} />
        </Folha>
      )}
      {folha?.modo === "ver" && atual && (
        <Folha titulo={atual.nome} onFechar={() => setFolha(null)}>
          <Detalhe
            conta={atual}
            pagamentos={pagamentos}
            pago={!!pagosMes[atual.id]}
            podeMarcar={esMesAtual}
            onMarcar={() => togglePago(atual.id)}
            onEditar={() => setFolha({ modo: "editar", id: atual.id })}
            onApagar={() => apagar(atual.id)}
          />
        </Folha>
      )}
      {folha?.modo === "editar" && atual && (
        <Folha titulo="Editar conta" onFechar={() => setFolha({ modo: "ver", id: atual.id })}>
          <FormConta inicial={atual} onGuardar={d => { gravarContas(contas.map(c => c.id === atual.id ? { ...c, ...d } : c)); setFolha({ modo: "ver", id: atual.id }); }} />
        </Folha>
      )}
    </div>
  );
}

/* ═══ Root — Contas fixas, Renovações e Crédito Habitação, num só separador ═══ */
export default function SecaoContas({ inicioAba = "contas" }) {
  const [sub, setSub] = useState(inicioAba);
  return (
    <div>
      <Separadores
        valor={sub}
        onChange={setSub}
        opcoes={[
          { id: "contas",     icon: CalendarDays, label: "Mensais" },
          { id: "renovacoes", icon: RefreshCw,    label: "Renovações" },
          { id: "casa",       icon: Building2,    label: "Crédito" },
        ]}
      />
      {sub === "contas" && <ContasFixasConteudo onIrRenovacoes={() => setSub("renovacoes")} />}
      {sub === "renovacoes" && <ContasRenovacoes />}
      {sub === "casa"   && <SecaoCasaConteudo />}
    </div>
  );
}
