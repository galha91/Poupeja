import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import CARROS_EV from "./data/carrosEV";
import { Preco } from "./Preco";
import { eur } from "./lib/formato";
import { FONTES } from "./lib/fontes";
import DescontosCombustivel from "./DescontosCombustivel";
import { lerDescontos, guardarDescontos, aplicarDesconto } from "./lib/descontosCombustivel";
import { lerTipoCombustivel, guardarTipoCombustivel, urlNavegar } from "./lib/tipoCombustivel";
import {
  minutosCarregamento, formatarTempo, kwhFornecidos, custoCarregamento, descreverTarifa, ePrecoCompleto, ENERGIA_CEME_PADRAO,
} from "./lib/custoCarregamento";
import { CARTOES_EV, CARTAO_MANUAL, CARTAO_SEM, energiaEscolhida, energiaDoCartao, energiaMedia, ativacaoDoCartao } from "./lib/cartoesEV";

/* Distâncias em português: 9,9 km e não 9.9 km — o mesmo ponto decimal
   que já tínhamos corrigido nos preços andava aqui à solta. */
function km(v) {
  const n = typeof v === "number" ? v : parseFloat(v);
  if (!Number.isFinite(n)) return "";
  return `${n.toLocaleString("pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`;
}
import {
  Fuel, Battery, Zap, MapPin, Navigation, RefreshCw,
  Bell, Plus, Trash2,
  Check, Info, ChevronDown, X, TrendingDown, TrendingUp, Calendar, Car, Clock, Star, CreditCard,
  Map as MapIcon, List as ListIcon,
} from "lucide-react";

// Mapa carregado só no cliente (a Leaflet precisa do `window`).
const MapaPostos = dynamic(() => import("./MapaPostos"), {
  ssr: false,
  loading: () => <div className="mx-4 h-[380px] rounded-2xl bg-[color:var(--pj-subtle)] animate-pulse" />,
});

/* ─── ícones dos conectores EV ─── */
const CONECTOR_ICONS = {
  "Tipo 2": (s = 36) => (
    <svg width={s} height={s} viewBox="0 0 36 36">
      <polygon points="13,2 23,2 34,13 34,23 23,34 13,34 2,23 2,13" fill="#f1f5f9" stroke="#8a978e" strokeWidth="1.8" strokeLinejoin="round"/>
      <circle cx="18" cy="9"  r="2.2" fill="#5f718c"/>
      <circle cx="11" cy="14" r="2.2" fill="#5f718c"/>
      <circle cx="25" cy="14" r="2.2" fill="#5f718c"/>
      <circle cx="11" cy="22" r="2.2" fill="#5f718c"/>
      <circle cx="25" cy="22" r="2.2" fill="#5f718c"/>
      <circle cx="15" cy="28" r="2.2" fill="#5f718c"/>
      <circle cx="21" cy="28" r="2.2" fill="#5f718c"/>
    </svg>
  ),
  "CCS2": (s = 36) => (
    <svg width={s} height={s} viewBox="0 0 36 40">
      <polygon points="12,2 24,2 34,12 34,22 24,30 12,30 2,22 2,12" fill="#e2e7ee" stroke="#456fb5" strokeWidth="1.8" strokeLinejoin="round"/>
      <circle cx="18" cy="8"  r="1.8" fill="#456fb5"/>
      <circle cx="12" cy="13" r="1.8" fill="#456fb5"/>
      <circle cx="24" cy="13" r="1.8" fill="#456fb5"/>
      <circle cx="12" cy="20" r="1.8" fill="#456fb5"/>
      <circle cx="24" cy="20" r="1.8" fill="#456fb5"/>
      <rect x="2" y="32" width="32" height="8" rx="4" fill="#e2e7ee" stroke="#456fb5" strokeWidth="1.8"/>
      <circle cx="11" cy="36" r="2.8" fill="#456fb5"/>
      <circle cx="25" cy="36" r="2.8" fill="#456fb5"/>
    </svg>
  ),
  "CHAdeMO": (s = 36) => (
    <svg width={s} height={s} viewBox="0 0 36 36">
      <circle cx="18" cy="18" r="16" fill="#efe8d8" stroke="#906737" strokeWidth="1.8"/>
      <circle cx="18" cy="18" r="6"  fill="none"    stroke="#906737" strokeWidth="1.5"/>
      <circle cx="18" cy="4"   r="2.2" fill="#906737"/>
      <circle cx="28" cy="8"   r="2.2" fill="#906737"/>
      <circle cx="32" cy="18"  r="2.2" fill="#906737"/>
      <circle cx="28" cy="28"  r="2.2" fill="#906737"/>
      <circle cx="18" cy="32"  r="2.2" fill="#906737"/>
      <circle cx="8"  cy="28"  r="2.2" fill="#906737"/>
      <circle cx="4"  cy="18"  r="2.2" fill="#906737"/>
      <circle cx="8"  cy="8"   r="2.2" fill="#906737"/>
    </svg>
  ),
  "CCS1": (s = 36) => (
    <svg width={s} height={s} viewBox="0 0 36 40">
      <circle cx="18" cy="16" r="14" fill="#e7e3ee" stroke="#7f59c0" strokeWidth="1.8"/>
      <circle cx="13" cy="12" r="2"  fill="#7f59c0"/>
      <circle cx="23" cy="12" r="2"  fill="#7f59c0"/>
      <circle cx="13" cy="20" r="2"  fill="#7f59c0"/>
      <circle cx="23" cy="20" r="2"  fill="#7f59c0"/>
      <rect x="6"  cy="14" x="6"  y="32" width="24" height="7" rx="3.5" fill="#e7e3ee" stroke="#7f59c0" strokeWidth="1.8"/>
      <circle cx="11" cy="35.5" r="2.5" fill="#7f59c0"/>
      <circle cx="25" cy="35.5" r="2.5" fill="#7f59c0"/>
    </svg>
  ),
  "Tipo 1": (s = 36) => (
    <svg width={s} height={s} viewBox="0 0 36 36">
      <circle cx="18" cy="18" r="16" fill="#e9efe9" stroke="#2e7a63" strokeWidth="1.8"/>
      <circle cx="12" cy="13" r="2.2" fill="#2e7a63"/>
      <circle cx="24" cy="13" r="2.2" fill="#2e7a63"/>
      <circle cx="12" cy="22" r="2.2" fill="#2e7a63"/>
      <circle cx="24" cy="22" r="2.2" fill="#2e7a63"/>
      <rect x="16" y="24" width="4" height="6" rx="2" fill="#2e7a63"/>
    </svg>
  ),
  "Tesla": (s = 36) => (
    <svg width={s} height={s} viewBox="0 0 36 36">
      <rect width="36" height="36" rx="10" fill="#eee0dd" stroke="#ba4a4a" strokeWidth="1.5"/>
      <path d="M9 10 L27 10 L27 12 L20 12 L20 28 L16 28 L16 12 L9 12 Z" fill="#ba4a4a"/>
      <path d="M13 10 L23 10 Q27 10 27 10 L18 14 Q9 10 9 10 Z" fill="#ba4a4a"/>
    </svg>
  ),
  "Schuko": (s = 36) => (
    <svg width={s} height={s} viewBox="0 0 36 36">
      <circle cx="18" cy="18" r="16" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.8"/>
      <circle cx="12" cy="18" r="3"  fill="#8a978e"/>
      <circle cx="24" cy="18" r="3"  fill="#8a978e"/>
    </svg>
  ),
};

/* ─── cálculo de tempo de carregamento ─── */
// A conta (tempo e custo) vive em lib/custoCarregamento.js, testada.

/*
 * A bateria do carro desenhada: cinzento o que já tem, verde o que vai
 * carregar. Lê-se de relance o "de quanto a quanto" antes de ler números.
 */
function BateriaVisual({ de, ate, kwh }) {
  const carga = Math.max(0, ate - de);
  return (
    <div>
      <div className="flex items-center gap-1" role="img" aria-label={`Bateria de ${de}% até ${ate}%, ${kwh} kWh a carregar`}>
        <div className="relative flex-1 h-10 rounded-[10px] border-2 border-[color:var(--pj-text-faint)] p-[3px] overflow-hidden">
          <div className="relative w-full h-full rounded-[6px] bg-[color:var(--pj-subtle)] overflow-hidden">
            <div className="absolute inset-y-0 left-0 bg-[color:var(--pj-border)] motion-safe:transition-[width] duration-300" style={{ width: `${de}%` }} />
            <div
              className="absolute inset-y-0 bg-[color:var(--pj-brand)] flex items-center justify-center motion-safe:transition-all duration-300"
              style={{ left: `${de}%`, width: `${carga}%` }}
            >
              {carga >= 12 && <Zap size={15} className="text-white" fill="currentColor" aria-hidden="true" />}
            </div>
          </div>
        </div>
        <div className="w-1.5 h-4 rounded-r-sm bg-[color:var(--pj-text-faint)]" aria-hidden="true" />
      </div>
      <div className="flex justify-between mt-1.5 text-[11px] pj-num">
        <span className="text-[color:var(--pj-text-muted)]">Tenho <b className="text-[color:var(--pj-text)]">{de}%</b></span>
        <span className="text-[color:var(--pj-brand-ink)] font-semibold">+{kwh} kWh</span>
        <span className="text-[color:var(--pj-text-muted)]">Quero <b className="text-[color:var(--pj-text)]">{ate}%</b></span>
      </div>
    </div>
  );
}

/* Tarifa de um ponto: preço final (já com tudo) ou só a taxa do operador. */
function LinhaTarifa({ tarifa, className = "" }) {
  if (!tarifa) return null;
  const completo = ePrecoCompleto(tarifa);
  return (
    <p className={`text-[10px] text-[color:var(--pj-text-muted)] ${className}`}>
      {completo ? "Preço final: " : "Taxa do posto: "}{descreverTarifa(tarifa)}
      <span className="text-[color:var(--pj-text-faint)]">{completo ? " (c/ IVA)" : " + energia"}</span>
    </p>
  );
}

/* ─── inline SVG logos para marcas sem logo no Clearbit ─── */
const BRAND_LOGOS = {
  prio: (s) => (
    <svg viewBox="0 0 44 44" width={s} height={s}>
      <rect width="44" height="44" rx="10" fill="#00a04b"/>
      <path d="M22 7 C20 12 13 19 13 25 C13 29.97 17.03 34 22 34 C26.97 34 31 29.97 31 25 C31 19 24 12 22 7Z" fill="white"/>
      <text x="22" y="41" textAnchor="middle" fill="white" fontWeight="900" fontSize="7" fontFamily="Arial,sans-serif" letterSpacing="0.5">prio</text>
    </svg>
  ),
  plenergy: (s) => (
    <svg viewBox="0 0 44 44" width={s} height={s}>
      <rect width="44" height="44" rx="10" fill="#ff6600"/>
      <text x="22" y="21" textAnchor="middle" fill="white" fontWeight="900" fontSize="13" fontFamily="Arial,sans-serif">PL</text>
      <text x="22" y="33" textAnchor="middle" fill="white" fontWeight="700" fontSize="7.5" fontFamily="Arial,sans-serif" letterSpacing="0.5">ENERGY</text>
    </svg>
  ),
  eclerc: (s) => (
    <svg viewBox="0 0 44 44" width={s} height={s}>
      <rect width="44" height="44" rx="10" fill="#003189"/>
      <text x="22" y="25" textAnchor="middle" fill="white" fontWeight="900" fontSize="16" fontFamily="Arial,sans-serif">E.</text>
      <text x="22" y="35" textAnchor="middle" fill="white" fontWeight="700" fontSize="6.5" fontFamily="Arial,sans-serif" letterSpacing="0.3">Leclerc</text>
    </svg>
  ),
};

/* ─── brand logo domains for Clearbit / Google favicons ─── */
const BRAND_DOMAINS = {
  galp:        "galp.com",
  bp:          "bp.com",
  shell:       "shell.com",
  repsol:      "repsol.com",
  cepsa:       "cepsa.com",
  moeve:       "moeve.com",
  prio:        "prioenergy.pt",
  intermarche: "intermarche.pt",
  auchan:      "auchan.pt",
  petroprix:   "petroprix.com",
  total:       "totalenergies.com",
  esso:        "esso.com",
};

const POSTO_CORES = {
  galp: "#e63329", bp: "#007a33", repsol: "#ff6b00", intermarché: "#e2001a",
  intermarche: "#e2001a", cepsa: "#0077c8", moeve: "#00a39b", prio: "#6dc82a",
  esso: "#e60000", shell: "#f7a600", auchan: "#e2001a", petroprix: "#003087",
  total: "#e30613", totalenergies: "#e30613", "prio energy": "#6dc82a",
  plenergy: "#ff6600", eclerc: "#003189",
};

function resolverMarca(nome) {
  if (!nome) return { cor: "#5f718c", logoKey: null };
  const key = nome.toLowerCase().trim();
  const ALIASES = {
    "intermarché": "intermarche", "intermarche": "intermarche",
    "prio energy": "prio", "totalenergies": "total",
    "moeve": "moeve", "cepsa": "cepsa",
    "e.leclerc": "eclerc", "e. leclerc": "eclerc", "leclerc": "eclerc",
    "plenergy": "plenergy", "pl energy": "plenergy",
  };
  const ALL_KEYS = new Set([...Object.keys(BRAND_LOGOS), ...Object.keys(BRAND_DOMAINS)]);
  const logoKey = ALIASES[key]
    || (ALL_KEYS.has(key) ? key : null)
    || [...ALL_KEYS].find(k => key.startsWith(k) || k.startsWith(key.split(" ")[0]))
    || null;
  const cor = POSTO_CORES[logoKey || key] || "#5f718c";
  return { cor, logoKey };
}
const EST = {
  "disponível": { dot: "bg-[color:var(--pj-brand)]", txt: "text-[color:var(--pj-brand-ink)]", label: "Disponível", border: "border-[color:var(--pj-border)]" },
  "ocupado":    { dot: "bg-[color:var(--pj-danger)]",     txt: "text-[color:var(--pj-danger)]",     label: "Ocupado",    border: "border-[color:var(--pj-danger-border)]" },
  "manutenção": { dot: "bg-[color:var(--pj-warn)]",  txt: "text-[color:var(--pj-warn)]",  label: "Manutenção", border: "border-[color:var(--pj-warn-border)]" },
};

/* ─── micro components ─── */
function TabBar({ options, value, onChange }) {
  return (
    <div className="flex gap-1 p-1 bg-[color:var(--pj-subtle)] rounded-2xl mx-4 mb-4">
      {options.map(o => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          aria-pressed={value === o.id}
          className={`pj-tap press flex-1 py-2.5 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
            value === o.id ? "shadow-sm" : ""
          }`}
          style={value === o.id ? { background: "var(--pj-card)", color: "var(--pj-text)" } : { color: "var(--pj-text-faint)" }}
        >
          <o.icon size={13} /> {o.label}
        </button>
      ))}
    </div>
  );
}

function FonteBadge({ fonte, atualizadoEm, href }) {
  if (!fonte) return null;
  /*
   * Só a hora ("DGEG · 14:32") é enganador quando os dados não são de hoje:
   * lê-se como "há bocado". Se não for do próprio dia, mostra-se o dia.
   */
  let quando = null;
  if (atualizadoEm) {
    const d = new Date(atualizadoEm), agora = new Date();
    const hoje = d.toDateString() === agora.toDateString();
    quando = hoje
      ? d.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" })
      : d.toLocaleDateString("pt-PT", { day: "numeric", month: "long" });
  }
  return (
    <div className="mx-4 mt-4 mb-2 flex items-center gap-1.5">
      <span className="w-1.5 h-1.5 rounded-full bg-[color:var(--pj-brand)]" />
      <p className="text-[10px] text-[color:var(--pj-text-faint)]">
        {href
          ? <a href={href} target="_blank" rel="noopener noreferrer" style={{ color: "var(--pj-brand-ink)", fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 2 }}>{fonte}</a>
          : fonte}
        {quando ? ` · ${quando}` : ""}
      </p>
    </div>
  );
}

function LogoPosto({ posto, size = 44 }) {
  const s = size;
  const { cor, logoKey } = resolverMarca(posto);
  const [nivel, setNivel] = useState(0);
  const iniciais = posto.slice(0, 2).toUpperCase();
  if (logoKey && BRAND_LOGOS[logoKey]) {
    return (
      <div className="rounded-xl overflow-hidden flex-shrink-0" style={{ width: s, height: s }}>
        {BRAND_LOGOS[logoKey](s)}
      </div>
    );
  }
  const dominio = logoKey && BRAND_DOMAINS[logoKey];
  const fontes = dominio ? [
    `https://logo.clearbit.com/${dominio}?size=80`,
    `https://www.google.com/s2/favicons?domain=${dominio}&sz=128`,
  ] : [];
  return (
    <div
      className="rounded-xl flex items-center justify-center overflow-hidden flex-shrink-0"
      style={{ width: s, height: s, backgroundColor: cor + "18", border: `1.5px solid ${cor}33` }}
    >
      {nivel < fontes.length ? (
        <img
          src={fontes[nivel]} alt={posto}
          onError={() => setNivel(n => n + 1)}
          style={{ width: s * 0.72, height: s * 0.72, objectFit: "contain" }}
        />
      ) : (
        <span style={{ fontSize: s * 0.32, fontWeight: 900, color: cor }}>{iniciais}</span>
      )}
    </div>
  );
}

function ErroCard({ onRetry, titulo = "Sem dados de momento", sub = "A fonte não respondeu agora mesmo. Tenta novamente daqui a pouco." }) {
  return (
    <div className="mx-4 card p-6 text-center">
      <div className="w-11 h-11 rounded-2xl bg-[color:var(--pj-subtle)] flex items-center justify-center mx-auto mb-3">
        <RefreshCw size={18} className="text-[color:var(--pj-text-faint)]" />
      </div>
      <p className="font-display text-[17px] font-semibold text-[color:var(--pj-text)]">{titulo}</p>
      <p className="text-[12px] text-[color:var(--pj-text-muted)] mt-1 mb-4 leading-relaxed max-w-[240px] mx-auto">{sub}</p>
      <button onClick={onRetry} className="press text-[13px] font-semibold text-white bg-[color:var(--pj-brand)] px-5 py-2.5 rounded-xl">
        Tentar de novo
      </button>
    </div>
  );
}

/* ─── tendência de preços (localStorage) ─── */
const HISTORICO_KEY = "poupeja_combustivel_historico";

// Semana ISO -> ex. "2026-W25"
function semanaISO(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;            // Mon=1 ... Sun=7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);    // quinta-feira da semana
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const semana = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(semana).padStart(2, "0")}`;
}

function lerHistorico() {
  try {
    const raw = localStorage.getItem(HISTORICO_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (_) { return {}; }
}

// Regista o preço mais baixo da semana atual para cada tipo (sem duplicar a semana)
function registarSnapshots(precosPorTipo) {
  try {
    const hist = lerHistorico();
    const hoje = new Date();
    const semana = semanaISO(hoje);
    const dataStr = hoje.toISOString().slice(0, 10);
    let alterado = false;
    Object.entries(precosPorTipo).forEach(([tipo, preco]) => {
      if (typeof preco !== "number" || !isFinite(preco)) return;
      const arr = hist[tipo] || [];
      if (arr.some(s => s.semana === semana)) return; // já existe snapshot desta semana
      arr.push({ semana, preco, data: dataStr });
      hist[tipo] = arr.slice(-8); // máx. 8 snapshots
      alterado = true;
    });
    if (alterado) localStorage.setItem(HISTORICO_KEY, JSON.stringify(hist));
    return hist;
  } catch (_) { return lerHistorico(); }
}

// Compara semana atual vs semana anterior -> { atual, anterior, diffCent, dir }
function calcularTendencia(snapshots) {
  if (!snapshots || snapshots.length < 2) return null;
  const atual    = snapshots[snapshots.length - 1];
  const anterior = snapshots[snapshots.length - 2];
  if (atual.semana === anterior.semana) return null;
  const diffCent = (atual.preco - anterior.preco) * 100;
  const dir = Math.abs(diffCent) < 0.5 ? "estavel" : diffCent < 0 ? "desceu" : "subiu";
  return { atual, anterior, diffCent, dir };
}

/* ─── card de tendência de preços ─────────────────────────────────
 *
 * Mostrava os 7 combustíveis que a DGEG publica, cada um com um chip
 * vermelho de "subiu". Sete linhas e seis alarmes vermelhos antes de se
 * ver um único posto — e quando tudo é alarme, nada é alarme.
 *
 * Duas mudanças:
 *
 *  - Começa pelo combustível que a pessoa está mesmo a ver, e mostra
 *    três. Os outros ficam atrás de um toque. Quem põe gasóleo no carro
 *    não precisa da gasolina 98 aditivada à frente dos olhos.
 *
 *  - Uma subida de preço não é um erro da app. O vermelho é para coisas
 *    que correram mal; um preço que sobe é uma notícia chata, não uma
 *    avaria. Descer fica verde (é boa notícia e vale destacar), subir
 *    fica discreto.
 * ─────────────────────────────────────────────────────────────────── */
const TENDENCIAS_VISIVEIS = 3;

function TendenciaPrecos({ historico, tipoAtivo }) {
  const [verTodos, setVerTodos] = useState(false);
  const tipos = Object.keys(historico || {}).filter(t => (historico[t] || []).length > 0);
  if (tipos.length === 0) return null;

  // O que a pessoa está a ver primeiro, depois os correntes, depois o resto.
  const PRIORIDADE = [tipoAtivo, "Gasóleo", "Gasolina 95", "GPL Auto"].filter(Boolean);
  const ordenados = tipos.slice().sort((a, b) => {
    const ia = PRIORIDADE.indexOf(a), ib = PRIORIDADE.indexOf(b);
    if (ia !== ib) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    return a.localeCompare(b, "pt");
  });

  const linhas = ordenados.map(tipo => {
    const snaps = historico[tipo];
    const atual = snaps[snaps.length - 1];
    return { tipo, preco: atual?.preco, tendencia: calcularTendencia(snaps) };
  });

  const temTendencia = linhas.some(l => l.tendencia);
  const mostradas = verTodos ? linhas : linhas.slice(0, TENDENCIAS_VISIVEIS);
  const escondidas = linhas.length - mostradas.length;
  // A dica de abastecer só vale se for o combustível DESTA pessoa a descer.
  const oMeuDesceu = linhas.find(l => l.tipo === tipoAtivo)?.tendencia?.dir === "desceu";

  return (
    <div className="mx-4 mb-4 card p-4">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-7 h-7 rounded-lg bg-[color:var(--pj-subtle)] flex items-center justify-center">
          <Calendar size={14} className="text-[color:var(--pj-accent)]" />
        </div>
        <p className="font-display text-[17px] font-semibold text-[color:var(--pj-text)]">Tendência de preços</p>
      </div>

      {!temTendencia ? (
        <p className="text-[11px] text-[color:var(--pj-text-faint)] leading-relaxed">
          Estamos a recolher o histórico de preços. A tendência aparece a partir da próxima semana.
        </p>
      ) : (
        <div className="flex flex-col divide-y divide-[color:var(--pj-subtle)]">
          {mostradas.map(({ tipo, preco, tendencia }) => {
            const mexeu = tendencia && (tendencia.dir === "subiu" || tendencia.dir === "desceu");
            const desceu = tendencia?.dir === "desceu";
            const cent = tendencia ? Math.abs(tendencia.diffCent).toFixed(1).replace(".", ",") : null;
            return (
              <div key={tipo} className="flex items-center justify-between gap-2 py-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[13px] font-semibold text-[color:var(--pj-text)] truncate">{tipo}</span>
                  {mexeu && (
                    <span
                      className="pj-num inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-md flex-shrink-0"
                      style={desceu
                        ? { background: "var(--pj-brand-wash)", color: "var(--pj-brand-ink)" }
                        : { background: "var(--pj-subtle)", color: "var(--pj-text-muted)" }}
                    >
                      {desceu ? <TrendingDown size={11} /> : <TrendingUp size={11} />}{cent}
                    </span>
                  )}
                </div>
                {typeof preco === "number" && (
                  <span className="flex-shrink-0"><Preco valor={preco} casas={3} tamanho={16} cor="var(--pj-text)" /></span>
                )}
              </div>
            );
          })}

          {escondidas > 0 && (
            <button
              onClick={() => setVerTodos(true)}
              className="press pj-tap text-[11px] font-semibold pt-2.5 text-left"
              style={{ color: "var(--pj-brand-ink)" }}
            >
              Ver os outros {escondidas} combustíveis
            </button>
          )}

          {oMeuDesceu && (
            <p className="text-[11px] font-semibold text-[color:var(--pj-brand-ink)] pt-2.5 flex items-center gap-1">
              <TrendingDown size={12} /> {tipoAtivo} em queda — boa altura para abastecer
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* ═══ Combustíveis ═══ */
function SubCombustiveis() {
  const [estacoes, setEstacoes]     = useState([]);
  const [tipos, setTipos]           = useState([]);
  const [loading, setLoading]       = useState(true);
  const [erro, setErro]             = useState(null);
  const [fonte, setFonte]           = useState("");
  const [atualizado, setAtualizado] = useState(null);
  const [tipo, setTipoRaw]          = useState("Gasolina 95");
  // O tipo escolhido fica guardado: abre sempre no combustível da pessoa.
  useEffect(() => { const t = lerTipoCombustivel(); if (t) setTipoRaw(t); }, []);
  const setTipo = (t) => { setTipoRaw(t); guardarTipoCombustivel(t); };
  const [loc, setLoc]               = useState(null);
  const [locNome, setLocNome]       = useState(null);
  const [locPedido, setLocPedido]   = useState(false);
  const [raio, setRaio]             = useState(10);
  const [verRaio, setVerRaio]       = useState(false); // slider do raio: escondido por omissão
  const [historico, setHistorico]   = useState({});
  const [ordenar, setOrdenar]       = useState("preco");   // "preco" | "distancia"
  const [favoritos, setFavoritos]   = useState([]);
  const [soFavoritos, setSoFavoritos] = useState(false);
  const [descontos, setDescontos]   = useState({});        // "o meu desconto", por marca (lib/descontosCombustivel)
  useEffect(() => { setDescontos(lerDescontos()); }, []);
  const [vista, setVista]           = useState("lista");   // "lista" | "mapa"

  useEffect(() => { setHistorico(lerHistorico()); }, []);
  useEffect(() => {
    try { const r = localStorage.getItem("poupeja_postos_fav"); if (r) setFavoritos(JSON.parse(r)); } catch {}
  }, []);

  function favKey(e) { return `${(e.nome || e.posto || "").toLowerCase()}__${e.municipio || ""}`; }
  function ehFavorito(e) { return favoritos.includes(favKey(e)); }
  function toggleFavorito(e) {
    const k = favKey(e);
    setFavoritos(prev => {
      const nova = prev.includes(k) ? prev.filter(x => x !== k) : [...prev, k];
      try { localStorage.setItem("poupeja_postos_fav", JSON.stringify(nova)); } catch {}
      return nova;
    });
  }
  function navegarPara(e) {
    window.open(urlNavegar(e), "_blank", "noopener");
  }

  function obterLocalizacao() {
    if (!navigator.geolocation) return;
    setLocPedido(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        setLoc({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        setLocNome("A tua localização");
      },
      () => { setLocNome("Localização negada"); }
    );
  }

  function carregar(latArg, lonArg, raioArg) {
    const useLat  = latArg  ?? loc?.lat;
    const useLon  = lonArg  ?? loc?.lon;
    const useRaio = raioArg ?? raio;
    setLoading(true); setErro(null);
    const url = useLat && useLon
      ? `/api/combustiveis?lat=${useLat}&lon=${useLon}&raio=${useRaio}`
      : "/api/combustiveis";
    fetch(url)
      .then(r => r.json())
      .then(json => {
        if (!json.success) { setErro(json.erro || "Sem dados"); setLoading(false); return; }
        const items = json.estacoes || json.dados || [];
        setEstacoes(items);
        setTipos(json.tipos || [...new Set(items.map(e => e.tipoLabel || e.tipo).filter(Boolean))]);
        setFonte(json.fonte || "");
        setAtualizado(json.atualizadoEm);
        setLoading(false);

        /*
         * Snapshot semanal (preço mais baixo por tipo) para a tendência —
         * só a partir de dados LOCAIS (json.estacoes, com localização).
         *
         * O modo nacional (sem localização) é o mínimo por marca em TODO
         * o país — um único distrito com dados desatualizados pode ganhar
         * essa comparação sem se notar (era exatamente o que fazia o
         * cartão da Início mostrar um preço que já não era real). Como só
         * se grava UM snapshot por semana — o primeiro que aparecer — um
         * valor assim, uma vez registado, ficava a semana inteira "errado"
         * na tendência, mesmo depois dos dados reais corrigirem sozinhos.
         */
        if (json.modo === "local") {
          const precosPorTipo = {};
          items.forEach(e => {
            const t = e.tipoLabel || e.tipo;
            if (!t || typeof e.preco !== "number") return;
            if (precosPorTipo[t] === undefined || e.preco < precosPorTipo[t]) precosPorTipo[t] = e.preco;
          });
          if (Object.keys(precosPorTipo).length) setHistorico(registarSnapshots(precosPorTipo));
        }
      })
      .catch(e => { setErro(e.message); setLoading(false); });
  }

  useEffect(() => { obterLocalizacao(); }, []);
  useEffect(() => {
    if (loc) carregar(loc.lat, loc.lon, raio);
  }, [loc]);
  useEffect(() => {
    if (!loc && !locPedido) carregar();
  }, []);

  const tiposDisponiveis = tipos.length ? tipos : [...new Set(estacoes.map(e => e.tipoLabel || e.tipo).filter(Boolean))];
  const tipoAtivo   = tiposDisponiveis.includes(tipo) ? tipo : (tiposDisponiveis[0] || "Gasolina 95");
  /*
   * Com desconto, `preco` passa a ser o que a pessoa paga (e o afixado fica
   * em `precoAfixado`): a ordenação, o "mais barato", o cartão de cima e o
   * mapa usam todos o mesmo número. No modo nacional a marca vem em `posto`.
   */
  const doTipo = estacoes
    .map(e => aplicarDesconto({ ...e, marca: e.marca || e.posto }, descontos))
    .filter(e => (e.tipoLabel || e.tipo) === tipoAtivo)
    .filter(e => !soFavoritos || ehFavorito(e));

  // Lista para mostrar — ordenada por preço ou por distância (escolha do utilizador)
  const filtrados = [...doTipo].sort((a, b) => {
    if (ordenar === "distancia") {
      const dA = a.distancia != null ? parseFloat(a.distancia) : 9999;
      const dB = b.distancia != null ? parseFloat(b.distancia) : 9999;
      if (Math.abs(dA - dB) > 0.001) return dA - dB;
      return a.preco - b.preco;
    }
    if (Math.abs(a.preco - b.preco) > 0.001) return a.preco - b.preco;
    const dA = a.distancia != null ? parseFloat(a.distancia) : 9999;
    const dB = b.distancia != null ? parseFloat(b.distancia) : 9999;
    return dA - dB;
  });

  // "Mais barato" e "mais próximo" calculados independentemente da ordenação
  const maisBarato  = doTipo.reduce((best, e) => (!best || e.preco < best.preco ? e : best), null);
  const maisProximo = doTipo.reduce((best, e) => {
    const dE = parseFloat(e.distancia ?? 9999);
    const dB = parseFloat(best?.distancia ?? 9999);
    return dE < dB ? e : best;
  }, null);
  const keyMaisProximo = maisProximo ? `${maisProximo.nome}__${maisProximo.distancia}` : null;
  const keyMaisBarato  = maisBarato  ? `${maisBarato.nome}__${maisBarato.preco}` : null;
  /*
   * O cartão diz "Melhor preço" e estava ligado ao posto MAIS PRÓXIMO —
   * que pode perfeitamente ser o mais caro da lista. E sem localização
   * autorizada, `maisProximo` é sempre null (todas as distâncias ficam a
   * 9999 e o reduce nunca escolhe nenhuma), pelo que o cartão escrevia
   * "Sem preços para mostrar de momento" mesmo com a lista cheia de
   * preços logo por baixo. O que o rótulo promete é o mais barato — com
   * localização, o mais barato dentro do raio, que é o que `doTipo` já
   * traz filtrado.
   */
  const melhor      = maisBarato;
  const min         = maisBarato?.preco || 0;
  const max         = doTipo.reduce((m, e) => Math.max(m, e.preco), 0);

  return (
    <div>
      {/* Hero — card editorial. Com a DGEG em baixo e sem preço guardado
          ficava um cartão só com o título; o aviso de erro mais abaixo chega. */}
      {!(erro && !loading && tiposDisponiveis.length === 0) && (
      <div className="mx-4 mb-4 card overflow-hidden">
        <div className="px-5 pt-4 pb-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[color:var(--pj-subtle)] flex items-center justify-center">
                <Fuel size={15} className="text-[color:var(--pj-accent)]" />
              </div>
              <span className="text-[11px] font-semibold text-[color:var(--pj-text-faint)] uppercase tracking-[0.09em]">
                {locNome ? `Melhor preço · ${raio} km` : "Melhor preço · DGEG"}
              </span>
            </div>
            <button onClick={() => carregar()} aria-label="Atualizar preços" className="press w-8 h-8 bg-[color:var(--pj-subtle)] rounded-xl flex items-center justify-center">
              <RefreshCw size={14} className={`text-[color:var(--pj-text-muted)] ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 py-1">
              <div className="w-5 h-5 rounded-full border-2 border-[color:var(--pj-border)] border-t-[color:var(--pj-accent)] animate-spin" />
              <span className="text-xs font-semibold text-[color:var(--pj-text-faint)]">A obter preços…</span>
            </div>
          ) : melhor ? (
            <>
              <p className="text-[12px] font-semibold text-[color:var(--pj-text-muted)]">{tipoAtivo}</p>
              <p className="mt-1">
                <Preco valor={melhor.preco} casas={3} tamanho={34} cor="var(--pj-text)" />
                <span className="text-sm font-semibold text-[color:var(--pj-text-faint)] ml-1">por litro</span>
              </p>
              {melhor.desconto ? (
                <p className="pj-num text-[11px] font-semibold text-[color:var(--pj-brand-ink)] mt-1">
                  Com o teu desconto de {String(melhor.desconto).replace(".", ",")} cênt. · afixado {eur(melhor.precoAfixado, 3)} €
                </p>
              ) : null}
              {/*
                Sem localização isto não é um posto — é a marca com o
                preço mais baixo do país. O pino de mapa ao lado de
                "Galp" dava a entender que havia ali uma morada.
              */}
              <p className="text-[12px] text-[color:var(--pj-text-muted)] mt-2 flex items-center gap-1">
                {locNome
                  ? <MapPin size={11} className="text-[color:var(--pj-text-faint)]" />
                  : <Fuel size={11} className="text-[color:var(--pj-text-faint)]" />}
                {melhor.nome || melhor.posto}
                {melhor.distancia && <span className="pj-num text-[color:var(--pj-text-faint)]">· {km(melhor.distancia)}</span>}
              </p>
              {/* Um toque até ao posto: antes era descer à lista e procurá-lo. */}
              {locNome && melhor.lat && melhor.lon && (
                <button onClick={() => navegarPara(melhor)} className="pj-tap press inline-flex items-center gap-2 mt-3 px-4 py-2.5 rounded-xl bg-[color:var(--pj-brand)] text-white text-[13.5px] font-semibold">
                  <Navigation size={15} /> Ir para lá
                </button>
              )}
            </>
          ) : erro ? null : (
            <p className="text-[13px] text-[color:var(--pj-text-faint)] py-2">Sem preços para mostrar de momento.</p>
          )}
        </div>

        {/* Tipo selector */}
        {!loading && tiposDisponiveis.length > 0 && (
          <div className="px-4 pb-4 pt-1 flex gap-2 overflow-x-auto no-scrollbar border-t border-[color:var(--pj-subtle)]">
            {tiposDisponiveis.map(t => (
              <button key={t} onClick={() => setTipo(t)}
                className={`press flex-shrink-0 mt-3 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  tipoAtivo === t ? "bg-[color:var(--pj-brand)] text-white" : "bg-[color:var(--pj-subtle)] text-[color:var(--pj-text-muted)]"
                }`}
              >{t}</button>
            ))}
          </div>
        )}
      </div>
      )}

      {/* Tendência de preços */}
      <TendenciaPrecos historico={historico} tipoAtivo={tipoAtivo} />

      {/*
        O raio ocupava um cartão inteiro — rótulo, slider, três marcas de
        escala e um botão — entre a pessoa e a lista de postos. E o valor
        já estava escrito no cartão de cima ("Melhor preço · 10 km").
        Passa a uma linha; quem quiser mexer toca em "ajustar" e o slider
        aparece. Mexe-se uma vez e esquece-se; não tem de estar sempre à
        frente de quem só quer ver os preços.
      */}
      {loc && (
        <div className="mx-4 mb-4">
          {!verRaio ? (
            <button
              onClick={() => setVerRaio(true)}
              className="press pj-tap w-full flex items-center gap-1.5 text-[12px]"
              style={{ color: "var(--pj-text-muted)", padding: "2px 2px" }}
            >
              <MapPin size={13} style={{ color: "var(--pj-text-faint)" }} />
              <span>Postos a menos de <strong style={{ color: "var(--pj-text)" }}>{raio} km</strong></span>
              <span style={{ color: "var(--pj-brand-ink)", fontWeight: 600 }}>ajustar</span>
            </button>
          ) : (
            <div className="card p-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[color:var(--pj-text-faint)] flex items-center gap-1.5">
                  <MapPin size={13} className="text-[color:var(--pj-accent)]" /> Raio de pesquisa
                </p>
                <span className="font-display pj-num text-lg font-semibold text-[color:var(--pj-text)]">{raio} km</span>
              </div>
              <input
                type="range" min="5" max="30" step="5" value={raio}
                onChange={e => setRaio(parseInt(e.target.value))}
                onMouseUp={() => carregar(loc.lat, loc.lon, raio)}
                onTouchEnd={() => carregar(loc.lat, loc.lon, raio)}
                className="w-full mb-3" style={{ accentColor: "var(--pj-accent)" }}
              />
              <div className="flex justify-between text-[11px] text-[color:var(--pj-text-faint)] mb-3">
                <span>5 km</span><span>15 km</span><span>30 km</span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={obterLocalizacao}
                  className="press flex-1 py-2.5 rounded-xl bg-[color:var(--pj-subtle)] text-[color:var(--pj-text)] text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <MapPin size={13} className="text-[color:var(--pj-accent)]" /> Atualizar localização
                </button>
                <button
                  onClick={() => setVerRaio(false)}
                  className="press px-4 py-2.5 rounded-xl text-xs font-semibold"
                  style={{ background: "var(--pj-subtle)", color: "var(--pj-text-muted)" }}
                >
                  Fechar
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Botão localização (se ainda não autorizou) */}
      {!loc && !loading && (
        <div className="mx-4 mb-4">
          <button
            onClick={obterLocalizacao}
            className="press w-full py-3 rounded-2xl bg-[color:var(--pj-brand)] text-white text-sm font-semibold flex items-center justify-center gap-2"
          >
            <MapPin size={15} /> Usar a minha localização
          </button>
        </div>
      )}

      {/* Ordenar + favoritos */}
      {/* Seletor Lista / Mapa */}
      {!loading && !erro && doTipo.length > 0 && (
        <div className="px-4 mb-3 flex gap-1 p-1 bg-[color:var(--pj-subtle)] rounded-xl">
          <button
            onClick={() => setVista("lista")}
            className={`press flex-1 py-2 rounded-lg text-[12px] font-semibold flex items-center justify-center gap-1.5 transition-all ${vista === "lista" ? "bg-[color:var(--pj-brand)] text-white" : "text-[color:var(--pj-text-muted)]"}`}
          ><ListIcon size={14} /> Lista</button>
          <button
            onClick={() => setVista("mapa")}
            className={`press flex-1 py-2 rounded-lg text-[12px] font-semibold flex items-center justify-center gap-1.5 transition-all ${vista === "mapa" ? "bg-[color:var(--pj-brand)] text-white" : "text-[color:var(--pj-text-muted)]"}`}
          ><MapIcon size={14} /> Mapa</button>
        </div>
      )}

      {/* Mapa */}
      {!erro && vista === "mapa" && doTipo.length > 0 && (
        <div className="px-4 mb-4">
          <MapaPostos postos={doTipo} userLoc={loc} min={min} onNavegar={(lat, lon) => navegarPara({ lat, lon })} />
          <p className="text-[10px] text-[color:var(--pj-text-faint)] mt-1.5 text-center">
            Toca num pino para ver o preço e navegar · <span className="text-[color:var(--pj-accent)] font-semibold">laranja = mais barato</span>
          </p>
        </div>
      )}

      {/* O meu desconto — por cima da lista, discreto */}
      {!loading && !erro && doTipo.length > 0 && (
        <DescontosCombustivel
          marcas={[...new Set(doTipo.map(e => e.marca).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt"))}
          descontos={descontos}
          onChange={d => setDescontos(guardarDescontos(d))}
        />
      )}

      {/* Ordenar + favoritos (só na vista de lista) */}
      {!loading && !erro && vista === "lista" && doTipo.length > 0 && (
        <div className="px-4 mb-3 flex items-center gap-2">
          <div className="flex gap-1 p-1 bg-[color:var(--pj-subtle)] rounded-xl flex-1">
            <button
              onClick={() => setOrdenar("preco")}
              className={`press flex-1 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${ordenar === "preco" ? "bg-[color:var(--pj-brand)] text-white" : "text-[color:var(--pj-text-muted)]"}`}
            >Mais barato</button>
            <button
              onClick={() => setOrdenar("distancia")}
              disabled={!loc}
              className={`press flex-1 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${ordenar === "distancia" ? "bg-[color:var(--pj-brand)] text-white" : "text-[color:var(--pj-text-muted)]"} ${!loc ? "opacity-40" : ""}`}
            >Mais perto</button>
          </div>
          <button
            onClick={() => setSoFavoritos(v => !v)}
            aria-label={soFavoritos ? "Mostrar todos os postos" : "Mostrar só os favoritos"}
            aria-pressed={soFavoritos}
            className={`press px-3 py-2 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 border transition-all ${soFavoritos ? "bg-[color:var(--pj-subtle)] text-[color:var(--pj-accent)] border-[color:var(--pj-border)]" : "bg-[color:var(--pj-card)] text-[color:var(--pj-text-muted)] border-[color:var(--pj-border)]"}`}
          >
            <Star size={13} className={soFavoritos ? "fill-[color:var(--pj-accent)] text-[color:var(--pj-accent)]" : ""} />
            {favoritos.length || ""}
          </button>
        </div>
      )}

      {/* Lista */}
      {erro ? <ErroCard onRetry={() => carregar()} titulo="Preços indisponíveis de momento" sub={Object.values(historico || {}).some(h => h?.length)
        ? "A DGEG não respondeu agora mesmo. A tendência acima continua disponível."
        : "A DGEG não respondeu agora mesmo. Tenta daqui a pouco."} /> : vista === "mapa" ? null : (
        <div className="px-4 flex flex-col gap-2.5">
          {soFavoritos && filtrados.length === 0 && (
            <div className="card p-6 text-center">
              <Star size={28} className="text-[#c9c6ba] mx-auto mb-2" />
              <p className="font-display text-[17px] font-semibold text-[color:var(--pj-text)]">Sem postos favoritos</p>
              <p className="text-xs text-[color:var(--pj-text-faint)] mt-0.5">Toca na estrela de um posto para o guardar aqui</p>
            </div>
          )}
          {filtrados.map((c, i) => {
            const isBest = keyMaisBarato && `${c.nome}__${c.preco}` === keyMaisBarato;
            const nome   = c.nome || c.posto || "";
            const marca  = c.marca || c.posto || "";
            const cor    = POSTO_CORES[marca] || "#5f718c";
            /*
              A barra dizia o contrário do número ao lado. Enchia para o
              mais barato (100%) e encolhia para o mais caro (18%) — mas
              a etiqueta por baixo diz "+4c" ao mais caro. Na mesma linha,
              barra comprida e "+1c"; barra curta e "+4c". Uma das duas
              estava a mentir.
              Agora é a mesma leitura das páginas de concelho: a barra é a
              DISTÂNCIA ao mais barato. Vazia = é este. Cheia = é o mais
              caro da lista. Cresce com o número, em vez de o contrariar.
            */
            // Barra e etiqueta contam a MESMA coisa, por isso aparecem e
            // desaparecem juntas: abaixo de um cêntimo não há distância
            // que valha a pena desenhar nem número que valha a pena dizer.
            const difCent = Math.round((c.preco - min) * 100);
            const acima   = (c.preco - min) / (max - min || 1);
            const pct     = difCent >= 1 ? Math.max(4, acima * 100) : 0;
            const fav    = ehFavorito(c);
            return (
              <div key={c.id || `${nome}-${i}`}
                className={`card p-4 ${isBest ? "border-[color:var(--pj-accent)]" : ""}`}
              >
                <div className="flex items-center gap-3">
                  <LogoPosto posto={marca} size={44} />
                  <div className="flex-1 min-w-0">
                    {/*
                      Sem flex-wrap: com ele, um nome comprido empurrava o
                      chip ("Mais barato") para uma segunda linha e o cartão
                      crescia — e só nos cartões que TÊM chip, o que
                      desalinhava a lista toda. O nome encolhe com
                      reticências quando é preciso; o chip fica onde está.
                    */}
                    <div className="flex items-center gap-2 mb-0.5 min-w-0">
                      <p className="font-semibold text-[color:var(--pj-text)] text-sm truncate min-w-0">{nome}</p>
                      {`${c.nome}__${c.distancia}` === keyMaisProximo && (
                        <span className="text-[11px] font-semibold bg-[color:var(--pj-subtle)] text-[color:var(--pj-brand-ink)] px-1.5 py-0.5 rounded-full flex-shrink-0">Mais próximo</span>
                      )}
                      {isBest && (
                        <span className="text-[11px] font-semibold bg-[color:var(--pj-accent-wash)] text-[color:var(--pj-accent)] px-1.5 py-0.5 rounded-full flex-shrink-0">Mais barato</span>
                      )}
                    </div>
                    {c.municipio && <p className="text-[10px] text-[color:var(--pj-text-faint)] mb-1">{c.municipio}</p>}
                    <div className="h-1.5 bg-[color:var(--pj-subtle)] rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: "var(--pj-text-muted)", opacity: 0.42 }} />
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    {/*
                      toFixed(3) escrevia "1.661" — ponto decimal. Em
                      português isso lê-se mil seiscentos e sessenta e um.
                      Passa pelo componente de preço, que compõe €1,661.
                    */}
                    <Preco valor={c.preco} casas={3} tamanho={20} cor="var(--pj-text)" />
                    {c.desconto ? (
                      <p className="pj-num text-[11px] text-[color:var(--pj-brand-ink)] font-semibold mt-0.5">
                        com desconto · afixado {eur(c.precoAfixado, 3)} €
                      </p>
                    ) : (
                      <p className="text-[11px] text-[color:var(--pj-text-faint)] mt-0.5">por litro</p>
                    )}
                    {c.distancia && (
                      <p className="text-[10px] text-[color:var(--pj-text-faint)] flex items-center gap-0.5 justify-end mt-0.5">
                        <MapPin size={9} /> <span className="pj-num">{km(c.distancia)}</span>
                      </p>
                    )}
                    {/*
                      Era "+0.001 €" a vermelho de perigo. Um décimo de
                      cêntimo não é um alarme — e a vermelho parecia um
                      erro na app, não uma diferença de preço. Fica em
                      cêntimos inteiros, discreto, e desaparece quando
                      não chega a um cêntimo.
                    */}
                    {!isBest && difCent >= 1 && (
                      <p className="pj-num text-[10px] text-[color:var(--pj-text-faint)] font-semibold mt-0.5">
                        +{difCent}c
                      </p>
                    )}
                  </div>
                </div>

                {/*
                  Cada posto trazia um botão verde cheio, de largura
                  inteira, a dizer "Navegar". Numa lista de oito postos
                  eram oito paredes de verde empilhadas — e a navegação
                  só interessa ao posto que se escolhe, não aos oito.
                  O verde cheio é o peso mais forte da paleta; gastá-lo
                  oito vezes seguidas faz com que deixe de significar
                  alguma coisa, e empurra os preços (que são o conteúdo)
                  para longe uns dos outros.

                  Fica uma linha discreta, alinhada à direita: a estrela
                  como ícone e "Navegar" como acção de texto. Continuam
                  a ser alvos de toque com tamanho suficiente.
                */}
                <div className="flex items-center justify-end gap-1 mt-2.5 pt-2.5 border-t border-[color:var(--pj-subtle)]">
                  <button
                    onClick={() => toggleFavorito(c)}
                    aria-label={fav ? "Remover dos favoritos" : "Guardar nos favoritos"}
                    aria-pressed={fav}
                    className="press pj-tap flex items-center justify-center rounded-lg"
                    style={{ width: 36, height: 32, color: fav ? "var(--pj-accent)" : "var(--pj-text-faint)" }}
                  >
                    <Star size={16} className={fav ? "fill-[color:var(--pj-accent)]" : ""} />
                  </button>
                  <button
                    onClick={() => navegarPara(c)}
                    className="press pj-tap flex items-center gap-1.5 rounded-lg text-[12px] font-semibold"
                    style={{ color: "var(--pj-brand-ink)", padding: "7px 10px" }}
                  >
                    <Navigation size={13} /> Navegar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <FonteBadge fonte={fonte || FONTES.dgeg.nome} atualizadoEm={atualizado} href={FONTES.dgeg.href} />
    </div>
  );
}

/* ═══ Postos EV ═══ */
// Agrupa carros por marca para o select
const MARCAS_EV = CARROS_EV.reduce((acc, c) => {
  (acc[c.marca] = acc[c.marca] || []).push(c);
  return acc;
}, {});

function SubPostosEV() {
  const [postos, setPostos]         = useState([]);
  const [loading, setLoading]       = useState(false);
  const [erro, setErro]             = useState(false);
  const [fonte, setFonte]           = useState("");
  const [atualizado, setAtualizado] = useState(null);
  const [raio, setRaio]             = useState(10);
  const [raioInput, setRaioInput]   = useState(10);
  const [filtroEstado, setFiltro]   = useState("todos");
  const [loc, setLoc]               = useState(null);
  const [locNome, setLocNome]       = useState(null);
  const [locDenied, setLocDenied]   = useState(false);
  // Simulador
  const [carroId, setCarroId]       = useState("");
  const [batDe, setBatDe]           = useState(20);
  const [batAte, setBatAte]         = useState(80);
  // Passos do simulador: 1 carro · 2 bateria · 3 como paga · "pronto"
  const [passoSim, setPassoSim]     = useState(1);
  const [vista, setVista]           = useState("lista");   // "lista" | "mapa"
  const carro = CARROS_EV.find(c => c.id === carroId) || null;
  // Custos (tarifas MOBI.E)
  const [ordemEV, setOrdemEV]       = useState("distancia"); // "distancia" | "preco"
  const [tarifasInfo, setTarifasInfo] = useState(null);
  // Como paga: um cartão, "manual" (escreve o preço) ou "sem" (paga no
  // posto/app). Sem valor por omissão — a pessoa escolhe no passo 3.
  const [cartaoEV, setCartaoEV]     = useState(null);
  const [energiaManual, setEnergiaManual] = useState(null);
  const cartaoValido = c => c === CARTAO_MANUAL || c === CARTAO_SEM || CARTOES_EV.some(x => x.id === c);
  // O que está a ser alterado na ficha já preenchida: "carro" | "pagamento".
  const [editar, setEditar]         = useState(null);
  // O carro fica guardado no aparelho: escolhe-se uma vez. A bateria e o
  // pagamento também, para quem volta ver logo os preços.
  useEffect(() => {
    try {
      const sim = JSON.parse(localStorage.getItem("poupeja_ev_sim") || "null");
      const guardado = localStorage.getItem("poupeja_ev_carro") || sim?.carro;
      const c = localStorage.getItem("poupeja_ev_cartao");
      const v = parseFloat(localStorage.getItem("poupeja_ev_energia"));
      if (Number.isFinite(v) && v >= 0 && v < 2) setEnergiaManual(v);
      if (sim && Number.isFinite(sim.de) && Number.isFinite(sim.ate) && sim.ate > sim.de) { setBatDe(sim.de); setBatAte(sim.ate); }
      if (guardado && CARROS_EV.some(x => x.id === guardado)) {
        setCarroId(guardado);
        if (cartaoValido(c)) { setCartaoEV(c); setPassoSim("pronto"); setOrdemEV("preco"); }
        else setPassoSim(2);
      }
    } catch {}
  }, []);
  useEffect(() => {
    if (!carroId) return;
    try { localStorage.setItem("poupeja_ev_sim", JSON.stringify({ carro: carroId, de: batDe, ate: batAte })); } catch {}
  }, [carroId, batDe, batAte]);
  function escolherCarro(id) {
    setCarroId(id);
    try { if (id) localStorage.setItem("poupeja_ev_carro", id); } catch {}
    if (!id) return;
    if (editar) setEditar(null);
    else setPassoSim(2);
  }
  function concluirPagamento() {
    if (editar) setEditar(null);
    else { setPassoSim("pronto"); setOrdemEV("preco"); }
  }
  function escolherCartao(id) {
    setCartaoEV(id);
    try { localStorage.setItem("poupeja_ev_cartao", id); } catch {}
    if (id !== CARTAO_MANUAL) concluirPagamento();
  }
  function mudarEnergia(texto) {
    const v = parseFloat(String(texto).replace(",", "."));
    if (!Number.isFinite(v) || v < 0 || v >= 2) return;
    setEnergiaManual(v);
    try { localStorage.setItem("poupeja_ev_energia", String(v)); } catch {}
  }
  // Calculado na hora da consulta: Galp e os cartões sem TAR mudam com o vazio.
  const simPronto = passoSim === "pronto" && !!carro;
  const energiaKwh = cartaoEV === CARTAO_SEM ? null : (energiaEscolhida(cartaoEV, energiaManual) ?? ENERGIA_CEME_PADRAO);
  // Alertas
  const [alertas, setAlertas]       = useState([]);
  useEffect(() => {
    try { const raw = localStorage.getItem("poupeja_alertas_ev"); if (raw) setAlertas(JSON.parse(raw)); } catch {}
  }, []);
  function toggleAlerta(posto) {
    const existe = alertas.some(a => a.id === posto.id);
    const nova = existe ? alertas.filter(a => a.id !== posto.id) : [...alertas, { id: posto.id, nome: posto.nome }];
    setAlertas(nova);
    try { localStorage.setItem("poupeja_alertas_ev", JSON.stringify(nova)); } catch {}
  }
  const alertasDisparados = alertas.filter(a => postos.find(p => p.id === a.id && p.estado === "disponível"));

  function obterLocalizacao() {
    if (!navigator.geolocation) { setLocDenied(true); return; }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        setLocDenied(false);
        setLoc({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        setLocNome("A tua localização");
      },
      () => { setLocDenied(true); setLoading(false); }
    );
  }

  function usarLisboa() {
    setLocDenied(false);
    setLoc({ lat: 38.7169, lon: -9.1395 });
    setLocNome("Lisboa");
  }

  function carregar(locArg) {
    const useLoc = locArg || loc;
    if (!useLoc) return;
    setLoading(true); setErro(false);
    fetch(`/api/ev?lat=${useLoc.lat}&lon=${useLoc.lon}&raio=${raio}`)
      .then(r => r.json())
      .then(json => {
        if (!json.success) { setErro(true); setLoading(false); return; }
        setPostos(json.postos || []);
        setTarifasInfo(json.tarifas || null);
        setFonte(json.fonte || "");
        setAtualizado(json.atualizadoEm);
        setLoading(false);
      })
      .catch(() => { setErro(true); setLoading(false); });
  }

  useEffect(() => { obterLocalizacao(); }, []);
  useEffect(() => { if (loc) carregar(loc); }, [loc?.lat, loc?.lon, raio]);

  /*
   * Tempo e custo estimado de um conector com o carro do simulador.
   * Custo = taxa do posto (MOBI.E) + energia do comercializador + IVA.
   */
  function estimarConector(c) {
    if (!simPronto) return null;
    const carMaxKw = c.corrente === "DC"
      ? (carro.conectorDC === c.tipo ? carro.maxDC : null)
      : carro.maxAC;
    if (!carMaxKw) return { incompativel: true };
    const mins = minutosCarregamento(carro.bateria, batDe, batAte, c.kw || 22, carMaxKw);
    const custo = custoCarregamento({
      kwh: kwhFornecidos(carro.bateria, batDe, batAte, c.corrente),
      minutos: mins,
      tarifa: c.tarifa,
      energiaKwh,
      taxaCartao: ativacaoDoCartao(cartaoEV),
    });
    return { mins, custo };
  }
  // O conector compatível mais barato decide o custo do posto.
  function custoDoPosto(p) {
    let melhor = null;
    for (const c of p.conectores || []) {
      const e = estimarConector(c);
      if (e?.custo && (!melhor || e.custo.total < melhor.total)) melhor = { ...e.custo, tipo: c.tipo, corrente: c.corrente, mins: e.mins };
    }
    return melhor;
  }
  const custos = new Map(simPronto ? postos.map(p => [p.id, custoDoPosto(p)]) : []);
  const temCustos = [...custos.values()].some(Boolean);
  const porPreco = ordemEV === "preco" && temCustos;
  const dist = p => parseFloat(p.distancia || 99);

  const filtrados = postos
    .filter(p => filtroEstado === "todos" || p.estado === filtroEstado)
    .sort((a, b) => {
      if (porPreco) {
        const ca = custos.get(a.id)?.total ?? Infinity;
        const cb = custos.get(b.id)?.total ?? Infinity;
        if (ca !== cb) return ca - cb;
      }
      return dist(a) - dist(b);
    });

  // O posto livre mais barato — e quanto poupa face ao mais caro com preço.
  const comCusto = postos.filter(p => custos.get(p.id));
  const livresComCusto = comCusto.filter(p => p.estado === "disponível");
  const maisBarato = livresComCusto.reduce(
    (m, p) => (!m || custos.get(p.id).total < custos.get(m.id).total ? p : m), null);
  const custoMaisCaro = comCusto.reduce((m, p) => Math.max(m, custos.get(p.id).total), 0);
  const poupancaMax = maisBarato && comCusto.length > 1
    ? custoMaisCaro - custos.get(maisBarato.id).total : 0;

  const counts = {
    disponível: postos.filter(p => p.estado === "disponível").length,
    ocupado:    postos.filter(p => p.estado === "ocupado").length,
    manutenção: postos.filter(p => p.estado === "manutenção").length,
  };

  return (
    <div>
      {/* Hero — card editorial */}
      <div className="mx-4 mb-4 card overflow-hidden">
        <div className="px-5 pt-4 pb-4">
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[color:var(--pj-subtle)] flex items-center justify-center">
                <Zap size={15} className="text-[color:var(--pj-brand-ink)]" />
              </div>
              <span className="text-[11px] font-semibold text-[color:var(--pj-text-faint)] uppercase tracking-[0.09em]">Postos de carregamento</span>
            </div>
            <button onClick={carregar} aria-label="Atualizar postos" className="press w-8 h-8 bg-[color:var(--pj-subtle)] rounded-xl flex items-center justify-center">
              <RefreshCw size={14} className={`text-[color:var(--pj-text-muted)] ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
          <p className="text-[12px] text-[color:var(--pj-text-muted)] flex items-center gap-1 mb-3 ml-0.5">
            <MapPin size={11} className="text-[color:var(--pj-text-faint)]" /> {locNome || "A obter localização…"}
          </p>

          {loading ? (
            <div className="flex items-center gap-2 py-1">
              <div className="w-5 h-5 rounded-full border-2 border-[color:var(--pj-border)] border-t-[color:var(--pj-brand)] animate-spin" />
              <span className="text-xs font-semibold text-[color:var(--pj-text-faint)]">A carregar postos…</span>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-0 divide-x divide-[#eeece4]">
              {[
                { label: "Disponíveis", value: counts.disponível, color: "text-[var(--pj-brand-ink)]" },
                { label: "Ocupados",    value: counts.ocupado,    color: "text-[color:var(--pj-danger)]" },
                { label: "Manutenção",  value: counts.manutenção, color: "text-[color:var(--pj-accent)]" },
              ].map(s => (
                <div key={s.label} className="py-1 text-center">
                  <p className={`font-display text-2xl font-semibold ${s.color}`}>{s.value}</p>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[color:var(--pj-text-faint)] mt-0.5">{s.label}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Simulador: a ficha do carro (uma vez) + a bateria (sempre) + como paga */}
      {(() => {
        const kwhCarga = carro ? ((batAte - batDe) / 100 * carro.bateria).toFixed(1) : "0";
        const cartaoAtual = CARTOES_EV.find(x => x.id === cartaoEV);
        const nomePagamento = cartaoEV === CARTAO_SEM ? "Pago no posto ou na app"
          : cartaoEV === CARTAO_MANUAL ? "Outro cartão" : (cartaoAtual?.nome || "—");
        const detalhePagamento = cartaoEV === CARTAO_SEM ? "Só os postos com preço final têm valor"
          : cartaoEV === CARTAO_MANUAL ? (energiaManual >= 0 ? `${eur(energiaManual, 3)} €/kWh sem IVA` : "Falta o preço")
          : cartaoAtual ? `${eur(energiaDoCartao(cartaoAtual), 3)} €/kWh agora, sem IVA` : "";

        const seletorCarro = (
          <select
            value={carroId}
            onChange={e => escolherCarro(e.target.value)}
            aria-label="Modelo do carro"
            className="w-full text-sm font-medium text-[color:var(--pj-text)] bg-[color:var(--pj-surface)] border border-[color:var(--pj-border)] rounded-xl px-3 py-3"
          >
            <option value="">Escolhe o modelo</option>
            {Object.keys(MARCAS_EV).sort().map(marca => (
              <optgroup key={marca} label={marca}>
                {MARCAS_EV[marca].map(c => (
                  <option key={c.id} value={c.id}>{c.modelo}</option>
                ))}
              </optgroup>
            ))}
          </select>
        );

        const controlosBateria = carro && (
          <>
            <BateriaVisual de={batDe} ate={batAte} kwh={kwhCarga.replace(".", ",")} />
            <div className="flex items-center gap-4 mt-3">
              <label className="flex-1">
                <span className="sr-only">Bateria que tens agora</span>
                <input
                  type="range" min={0} max={95} step={5} value={batDe}
                  onChange={e => { const v = parseInt(e.target.value); setBatDe(v); if (v >= batAte) setBatAte(Math.min(v + 5, 100)); }}
                  className="w-full" style={{ accentColor: "var(--pj-text-muted)" }}
                />
              </label>
              <label className="flex-1">
                <span className="sr-only">Bateria até onde queres carregar</span>
                <input
                  type="range" min={5} max={100} step={5} value={batAte}
                  onChange={e => { const v = parseInt(e.target.value); setBatAte(v); if (v <= batDe) setBatDe(Math.max(v - 5, 0)); }}
                  className="w-full" style={{ accentColor: "var(--pj-brand)" }}
                />
              </label>
            </div>
            {batAte > 80 && (
              <p className="text-[11px] text-[color:var(--pj-text-faint)] mt-1">Acima de 80% o carregamento abranda.</p>
            )}
          </>
        );

        const opcao = (ativa) => `press w-full text-left px-3.5 py-2.5 rounded-xl border ${ativa ? "border-[color:var(--pj-brand)] bg-[color:var(--pj-brand-wash)]" : "border-[color:var(--pj-border)] bg-[color:var(--pj-surface)]"}`;
        const opcoesPagamento = (
          <div className="flex flex-col gap-2">
            <select
              value={CARTOES_EV.some(c => c.id === cartaoEV) ? cartaoEV : ""}
              onChange={e => e.target.value && escolherCartao(e.target.value)}
              aria-label="O teu cartão ou app de carregamento"
              className={`w-full text-sm font-medium text-[color:var(--pj-text)] rounded-xl px-3 py-3 border ${CARTOES_EV.some(c => c.id === cartaoEV) ? "border-[color:var(--pj-brand)] bg-[color:var(--pj-brand-wash)]" : "border-[color:var(--pj-border)] bg-[color:var(--pj-surface)]"}`}
            >
              <option value="">Escolhe o teu cartão ou app ({CARTOES_EV.length})</option>
              {CARTOES_EV.map(c => (
                <option key={c.id} value={c.id}>{c.nome} — {eur(energiaDoCartao(c), 3)} €/kWh agora</option>
              ))}
            </select>
            <button onClick={() => escolherCartao(CARTAO_MANUAL)} className={opcao(cartaoEV === CARTAO_MANUAL)}>
              <span className="text-[13px] font-semibold text-[color:var(--pj-text)]">Outro cartão</span>
              <span className="block text-[11px] text-[color:var(--pj-text-muted)]">Escreves o preço do teu tarifário</span>
            </button>
            {cartaoEV === CARTAO_MANUAL && (
              <div className="px-1">
                <div className="flex items-center gap-2">
                  <input
                    type="number" inputMode="decimal" min={0} max={1.5} step={0.01}
                    defaultValue={energiaManual ?? ""}
                    placeholder={eur(energiaMedia() ?? ENERGIA_CEME_PADRAO, 3)}
                    onChange={e => mudarEnergia(e.target.value)}
                    aria-label="Preço da energia do teu cartão, em euros por kWh, sem IVA, com tarifas de acesso às redes"
                    className="w-28 text-sm font-semibold text-[color:var(--pj-text)] bg-[color:var(--pj-surface)] border border-[color:var(--pj-border)] rounded-xl px-3 py-2"
                  />
                  <span className="text-xs text-[color:var(--pj-text-muted)]">€/kWh sem IVA</span>
                </div>
                <button
                  onClick={concluirPagamento}
                  disabled={!(energiaManual >= 0)}
                  className="press w-full mt-2 py-2.5 rounded-xl bg-[color:var(--pj-brand)] text-white text-sm font-semibold disabled:opacity-40"
                >Guardar preço</button>
              </div>
            )}
            <button onClick={() => escolherCartao(CARTAO_SEM)} className={opcao(cartaoEV === CARTAO_SEM)}>
              <span className="text-[13px] font-semibold text-[color:var(--pj-text)]">Não tenho cartão</span>
              <span className="block text-[11px] text-[color:var(--pj-text-muted)]">Pago no posto ou na app do operador</span>
            </button>
          </div>
        );

        /* Linha da ficha: rótulo pequeno, valor, detalhe, e "Mudar". */
        const linhaFicha = ({ icone: Icone, rotulo, valor, detalhe, chave }) => (
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[color:var(--pj-subtle)] flex items-center justify-center flex-shrink-0">
              <Icone size={16} className="text-[color:var(--pj-brand-ink)]" aria-hidden="true" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-[color:var(--pj-text-faint)]">{rotulo}</p>
              <p className="text-[14px] font-semibold text-[color:var(--pj-text)] truncate">{valor}</p>
              {detalhe && <p className="text-[11px] text-[color:var(--pj-text-muted)] truncate pj-num">{detalhe}</p>}
            </div>
            <button
              onClick={() => setEditar(editar === chave ? null : chave)}
              aria-expanded={editar === chave}
              className="press flex-shrink-0 text-[12px] font-semibold text-[color:var(--pj-brand-ink)] px-3 py-2 rounded-lg bg-[color:var(--pj-brand-wash)]"
            >
              {editar === chave ? "Fechar" : "Mudar"}
            </button>
          </div>
        );

        if (simPronto) {
          return (
            <div className="mx-4 mb-4 card p-4">
              {linhaFicha({
                icone: Car, rotulo: "O meu carro", chave: "carro",
                valor: `${carro.marca} ${carro.modelo}`,
                detalhe: `${carro.conectorDC} até ${carro.maxDC} kW · AC até ${carro.maxAC} kW`,
              })}
              {editar === "carro" && (
                <div className="mt-3">
                  {seletorCarro}
                  <p className="text-[11px] text-[color:var(--pj-text-faint)] mt-1.5">Fica guardado neste aparelho.</p>
                </div>
              )}

              <div className="my-4 border-t border-[color:var(--pj-subtle)]" />
              <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-[color:var(--pj-text-faint)] mb-2">Esta carga</p>
              {controlosBateria}

              <div className="my-4 border-t border-[color:var(--pj-subtle)]" />
              {linhaFicha({ icone: CreditCard, rotulo: "Pagas com", chave: "pagamento", valor: nomePagamento, detalhe: detalhePagamento })}
              {editar === "pagamento" && <div className="mt-3">{opcoesPagamento}</div>}
            </div>
          );
        }

        // Primeira vez: três passos, um de cada vez.
        return (
          <div className="mx-4 mb-4 card px-4 pt-4 pb-4">
            <div className="flex items-center justify-between mb-1">
              <p className="font-display text-[17px] font-semibold text-[color:var(--pj-text)]">Quanto vou pagar?</p>
              <span className="text-[11px] font-semibold text-[color:var(--pj-text-faint)]">Passo {passoSim} de 3</span>
            </div>
            <div className="flex gap-1 mb-4" aria-hidden="true">
              {[1, 2, 3].map(n => (
                <div key={n} className={`flex-1 h-1 rounded-full ${n <= passoSim ? "bg-[color:var(--pj-brand)]" : "bg-[color:var(--pj-subtle)]"}`} />
              ))}
            </div>

            {passoSim === 1 && (
              <>
                <p className="text-[13px] font-semibold text-[color:var(--pj-text)] mb-2">Qual é o teu carro?</p>
                {seletorCarro}
                <p className="text-[11px] text-[color:var(--pj-text-faint)] mt-2">Fica guardado neste aparelho — da próxima vez já não perguntamos.</p>
              </>
            )}

            {passoSim === 2 && carro && (
              <>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-[13px] font-semibold text-[color:var(--pj-text)]">Quanto queres carregar?</p>
                  <button onClick={() => setPassoSim(1)} className="press text-[11px] font-semibold text-[color:var(--pj-brand-ink)]">
                    {carro.marca} {carro.modelo.split(" (")[0]} · mudar
                  </button>
                </div>
                {controlosBateria}
                <button onClick={() => setPassoSim(3)} className="press w-full mt-4 py-2.5 rounded-xl bg-[color:var(--pj-brand)] text-white text-sm font-semibold">Continuar</button>
              </>
            )}

            {passoSim === 3 && carro && (
              <>
                <p className="text-[13px] font-semibold text-[color:var(--pj-text)] mb-1">Como vais pagar?</p>
                <p className="text-[11px] text-[color:var(--pj-text-faint)] mb-3">Nos postos EDP, Repsol e semelhantes, a energia é paga ao teu cartão — muda o preço final.</p>
                {opcoesPagamento}
                <button onClick={() => setPassoSim(2)} className="press mt-3 px-4 py-2 rounded-xl bg-[color:var(--pj-subtle)] text-[color:var(--pj-text)] text-sm font-semibold">Voltar</button>
              </>
            )}
          </div>
        );
      })()}

      {/* Localização negada */}
      {locDenied && (
        <div className="mx-4 mb-4 card p-5 text-center">
          <MapPin size={28} className="text-[color:var(--pj-accent)] mx-auto mb-2" />
          <p className="font-display text-[17px] font-semibold text-[color:var(--pj-text)] mb-1">Localização não disponível</p>
          <p className="text-xs text-[color:var(--pj-text-muted)] mb-4">Ativa a localização no browser ou usa Lisboa como ponto de partida</p>
          <div className="flex gap-2">
            <button onClick={obterLocalizacao} className="press flex-1 py-2.5 rounded-xl text-xs font-semibold bg-[color:var(--pj-brand)] text-white flex items-center justify-center gap-1.5">
              <MapPin size={13} /> Tentar de novo
            </button>
            <button onClick={usarLisboa} className="press flex-1 py-2.5 rounded-xl text-xs font-semibold bg-[color:var(--pj-subtle)] text-[color:var(--pj-text)] flex items-center justify-center gap-1.5">
              Usar Lisboa
            </button>
          </div>
        </div>
      )}

      {/* Controlos */}
      {loc && <div className="mx-4 mb-4 card p-4">
        <div className="flex items-center justify-between mb-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[color:var(--pj-text-faint)] flex items-center gap-1.5">
            <MapPin size={13} className="text-[color:var(--pj-brand-ink)]" /> Raio de pesquisa
          </p>
          <span className="font-display text-lg font-semibold text-[color:var(--pj-text)]">{raioInput} km</span>
        </div>
        <input
          type="range" min="1" max="50" value={raioInput}
          onChange={e => setRaioInput(parseInt(e.target.value))}
          onMouseUp={e => setRaio(parseInt(e.target.value))}
          onTouchEnd={e => setRaio(parseInt(e.target.value))}
          className="w-full mb-3" style={{ accentColor: "var(--pj-brand)" }}
        />
        <div className="flex justify-between text-[11px] text-[color:var(--pj-text-faint)] mb-3">
          <span>1 km</span><span>25 km</span><span>50 km</span>
        </div>
        <button
          onClick={obterLocalizacao}
          className="press w-full py-2.5 rounded-xl bg-[color:var(--pj-subtle)] text-[color:var(--pj-text)] text-xs font-semibold flex items-center justify-center gap-1.5"
        >
          <MapPin size={13} className="text-[color:var(--pj-brand-ink)]" /> Usar a minha localização atual
        </button>
      </div>}

      {/* Alertas disparados */}
      {alertasDisparados.map(a => (
        <div key={a.id} className="mx-4 mb-3 rounded-2xl p-4 border border-[color:var(--pj-border)] bg-[color:var(--pj-subtle)] flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[color:var(--pj-brand)] flex items-center justify-center flex-shrink-0">
            <Bell size={16} className="text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-semibold text-[color:var(--pj-brand-ink)] uppercase tracking-[0.09em]">Alerta ativo</p>
            <p className="text-sm font-semibold text-[color:var(--pj-text)] truncate">{a.nome} está disponível!</p>
          </div>
          <button onClick={() => toggleAlerta(a)} className="press text-[10px] font-semibold text-[color:var(--pj-brand-ink)] bg-[color:var(--pj-card)] border border-[color:var(--pj-border)] px-2.5 py-1.5 rounded-lg">
            Dispensar
          </button>
        </div>
      ))}

      {/* Filtros de estado */}
      <div className="px-4 mb-3 flex gap-2 overflow-x-auto no-scrollbar">
        {[
          { id: "todos",      label: "Todos" },
          { id: "disponível", label: "Disponível" },
          { id: "ocupado",    label: "Ocupado" },
          { id: "manutenção", label: "Manutenção" },
        ].map(f => (
          <button
            key={f.id}
            onClick={() => setFiltro(f.id)}
            className={`press flex-shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              filtroEstado === f.id
                ? "bg-[color:var(--pj-brand)] text-white"
                : "bg-[color:var(--pj-subtle)] text-[color:var(--pj-text-muted)]"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Ordenar por distância / custo (só com carro e tarifas) */}
      {temCustos && (
        <div className="px-4 mb-3">
          <div className="flex gap-1 p-1 bg-[color:var(--pj-subtle)] rounded-xl">
            {[
              { id: "distancia", label: "Mais perto" },
              { id: "preco",     label: "Mais barato" },
            ].map(o => (
              <button
                key={o.id}
                onClick={() => setOrdemEV(o.id)}
                className={`press flex-1 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${ordemEV === o.id ? "bg-[color:var(--pj-brand)] text-white" : "text-[color:var(--pj-text-muted)]"}`}
              >{o.label}</button>
            ))}
          </div>
          {maisBarato && (
            <button
              onClick={() => setOrdemEV("preco")}
              className="press mt-2 w-full text-left card px-3.5 py-2.5 flex items-center gap-2.5"
            >
              <div className="w-8 h-8 rounded-lg bg-[color:var(--pj-brand-wash)] flex items-center justify-center flex-shrink-0">
                <TrendingDown size={15} className="text-[color:var(--pj-brand-ink)]" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[12px] font-semibold text-[color:var(--pj-text)] truncate">
                  Mais barato livre: {maisBarato.nome}
                </p>
                <p className="text-[11px] text-[color:var(--pj-text-muted)]">
                  ≈ <span className="pj-num font-semibold text-[color:var(--pj-brand-ink)]">{eur(custos.get(maisBarato.id).total, 2)} €</span>
                  {maisBarato.distancia ? <> · {km(maisBarato.distancia)}</> : null}
                  {poupancaMax >= 0.5 ? <> · até {eur(poupancaMax, 2)} € menos que o mais caro</> : null}
                </p>
              </div>
            </button>
          )}
        </div>
      )}

      <div className="px-4 mb-3 flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-[color:var(--pj-brand)] animate-pulse" />
        <p className="text-[11px] text-[color:var(--pj-text-faint)]">
          {loading ? "A procurar postos…" : `${filtrados.length} ${filtrados.length === 1 ? "posto" : "postos"}`} · {fonte || "Dados EV em tempo real"}
        </p>
      </div>

      {/* Seletor Lista / Mapa */}
      {!loading && !erro && postos.length > 0 && (
        <div className="px-4 mb-3 flex gap-1 p-1 bg-[color:var(--pj-subtle)] rounded-xl">
          <button
            onClick={() => setVista("lista")}
            className={`press flex-1 py-2 rounded-lg text-[12px] font-semibold flex items-center justify-center gap-1.5 transition-all ${vista === "lista" ? "bg-[color:var(--pj-brand)] text-white" : "text-[color:var(--pj-text-muted)]"}`}
          ><ListIcon size={14} /> Lista</button>
          <button
            onClick={() => setVista("mapa")}
            className={`press flex-1 py-2 rounded-lg text-[12px] font-semibold flex items-center justify-center gap-1.5 transition-all ${vista === "mapa" ? "bg-[color:var(--pj-brand)] text-white" : "text-[color:var(--pj-text-muted)]"}`}
          ><MapIcon size={14} /> Mapa</button>
        </div>
      )}

      {/* Mapa EV */}
      {!erro && vista === "mapa" && filtrados.length > 0 && (
        <div className="px-4 mb-4">
          <MapaPostos
            postos={filtrados}
            variante="ev"
            userLoc={loc}
            onNavegar={(lat, lon) => window.open(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`, "_blank", "noopener")}
          />
          <p className="text-[10px] text-[color:var(--pj-text-faint)] mt-1.5 text-center">
            <span className="text-[color:var(--pj-brand-ink)] font-bold">verde</span> = disponível ·{" "}
            <span className="text-[color:var(--pj-danger)] font-bold">vermelho</span> = ocupado ·{" "}
            <span className="text-[color:var(--pj-warn)] font-bold">laranja</span> = manutenção
          </p>
        </div>
      )}

      {/* Lista postos */}
      {vista === "mapa" ? null : erro ? <ErroCard onRetry={() => carregar()} /> : loading ? (
        <div className="px-4 flex flex-col gap-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="card p-4 animate-pulse">
              <div className="flex gap-3">
                <div className="w-11 h-11 rounded-xl bg-[color:var(--pj-subtle)]" />
                <div className="flex-1">
                  <div className="h-3 bg-[color:var(--pj-subtle)] rounded mb-2" />
                  <div className="h-2 bg-[color:var(--pj-subtle)] rounded w-2/3" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : filtrados.length === 0 ? (
        <div className="mx-4 card p-6 text-center">
          <Battery size={32} className="text-[color:var(--pj-text-faint)] mx-auto mb-2" />
          <p className="text-sm font-black text-[color:var(--pj-text-faint)]">Sem postos neste raio</p>
          <p className="text-xs text-[color:var(--pj-text-faint)] mt-0.5">Aumenta o raio de pesquisa</p>
        </div>
      ) : (
        <div className="px-4 flex flex-col gap-3">
          {filtrados.map((posto, i) => {
            const est    = EST[posto.estado] || EST["disponível"];
            const kwNum  = posto.potenciaNum || parseInt(posto.potencia) || 0;
            const kwCls  = kwNum >= 150 ? "text-[color:var(--pj-cat-ameixa)] bg-[color:var(--pj-subtle)] border-[color:var(--pj-border)]"
                         : kwNum >= 50  ? "text-[color:var(--pj-cat-azul)] bg-[color:var(--pj-subtle)] border-[color:var(--pj-border)]"
                         : "text-[color:var(--pj-brand-ink)] bg-[color:var(--pj-brand-wash)] border-[color:var(--pj-border)]";
            const kwLabel = kwNum >= 150 ? "Ultra-Rápido" : kwNum >= 50 ? "Rápido" : "Normal";

            const ultimaStr = (() => {
              if (!posto.ultimaAtualizacao) return null;
              const d = new Date(posto.ultimaAtualizacao);
              if (isNaN(d)) return null;
              const diff = Math.round((Date.now() - d) / 60000);
              if (diff < 1)  return "agora mesmo";
              if (diff < 60) return `há ${diff} min`;
              const h = Math.round(diff / 60);
              if (h < 24)   return `há ${h}h`;
              return `há ${Math.round(h / 24)}d`;
            })();

            return (
              <div key={posto.id || i} className={`card overflow-hidden border ${est.border}`}>
                {/* Header com status */}
                <div className={`px-4 py-2.5 flex items-center justify-between ${
                  posto.estado === "disponível" ? "bg-[color:var(--pj-brand-wash)]" :
                  posto.estado === "ocupado"    ? "bg-[color:var(--pj-danger-wash)]" : "bg-[color:var(--pj-warn-wash)]"
                }`}>
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${est.dot}${posto.estado === "disponível" ? " animate-pulse" : ""}`} />
                    <span className={`text-[11px] font-black ${est.txt}`}>{est.label}</span>
                    {posto.temTempoReal && (
                      <span className="text-[11px] text-[color:var(--pj-text-faint)] font-medium">· tempo real</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {ultimaStr && (
                      <span className="text-[11px] text-[color:var(--pj-text-faint)]">atualizado {ultimaStr}</span>
                    )}
                    {posto.distancia && (
                      <span className="text-[10px] text-[color:var(--pj-text-muted)] font-bold flex items-center gap-0.5">
                        <MapPin size={9} /> <span className="pj-num">{km(posto.distancia)}</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-4">
                  {/* Nome + operador + velocidade */}
                  <div className="flex items-start gap-3 mb-3">
                    <div className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center flex-shrink-0 border gap-0 ${kwCls}`}>
                      <Zap size={14} />
                      <span className="text-[10px] font-black leading-none">{kwLabel}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-black text-sm text-[color:var(--pj-text)] leading-tight">{posto.nome}</p>
                      {posto.morada && (
                        <p className="text-[10px] text-[color:var(--pj-text-faint)] mt-0.5 truncate">
                          {posto.morada}{posto.cidade ? `, ${posto.cidade}` : ""}
                        </p>
                      )}
                      <p className="text-[10px] text-[color:var(--pj-text-faint)]">{posto.operador}</p>
                      {custos.get(posto.id) && (
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          <span className="text-[13px] font-black text-[color:var(--pj-brand-ink)] pj-num">
                            ≈ {eur(custos.get(posto.id).total, 2)} €
                          </span>
                          <span className="text-[10px] text-[color:var(--pj-text-faint)]">
                            {custos.get(posto.id).completo ? "preço do posto" : "estimado"} · {custos.get(posto.id).tipo}{custos.get(posto.id).mins != null ? `, ${formatarTempo(custos.get(posto.id).mins)}` : ""}
                          </span>
                          {maisBarato?.id === posto.id && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[color:var(--pj-brand)] text-white">Mais barato livre</span>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="text-right flex-shrink-0">
                      <div className={`px-2 py-1 rounded-lg border text-center ${kwCls}`}>
                        <p className="text-sm font-black leading-none">{kwNum || "?"}</p>
                        <p className="text-[10px] font-bold leading-none mt-0.5">kW</p>
                      </div>
                    </div>
                  </div>

                  {/* Conectores por tipo */}
                  {posto.conectores?.length > 0 ? (
                    <div className="mb-3 flex flex-col gap-2">
                      {posto.conectores.map((c, ci) => {
                        const livre = c.livres > 0;
                        const statusCls = livre
                          ? "border-[color:var(--pj-border)] bg-[color:var(--pj-brand-wash)]"
                          : "border-[color:var(--pj-border)] bg-[color:var(--pj-subtle)]";
                        const icon = CONECTOR_ICONS[c.tipo];
                        // Tempo e custo estimados com o carro selecionado
                        const est = estimarConector(c);
                        const tempo = est?.mins != null ? formatarTempo(est.mins) : null;
                        const custoC = est?.custo || null;
                        return (
                          <div key={ci} className={`flex items-center gap-3 px-3 py-2 rounded-2xl border ${statusCls}`}>
                            {icon ? (
                              <div className="flex-shrink-0">{icon(34)}</div>
                            ) : (
                              <div className="w-9 h-9 rounded-xl bg-[color:var(--pj-subtle)] flex items-center justify-center flex-shrink-0">
                                <Zap size={16} className="text-[color:var(--pj-text-muted)]" />
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <p className="text-[12px] font-black text-[color:var(--pj-text)]">{c.tipo}</p>
                              <p className="text-[10px] text-[color:var(--pj-text-faint)]">{c.corrente}{c.kw > 0 ? ` · ${c.kw} kW` : ""}</p>
                              {c.tarifa ? (
                                <LinhaTarifa tarifa={c.tarifa} />
                              ) : tarifasInfo ? (
                                <p className="text-[10px] text-[color:var(--pj-text-faint)]">Tarifa não publicada</p>
                              ) : null}
                              {tempo && (
                                <div className="flex items-center gap-1 mt-0.5">
                                  <Clock size={9} className="text-[color:var(--pj-brand-ink)]" />
                                  <span className="text-[10px] font-black text-[color:var(--pj-brand-ink)]">{tempo}</span>
                                  {custoC && (
                                    <span className="text-[10px] font-black text-[color:var(--pj-brand-ink)] pj-num">· ≈ {eur(custoC.total, 2)} €</span>
                                  )}
                                </div>
                              )}
                              {custoC && custoC.tempo >= 1 && (
                                <p className="text-[10px] text-[color:var(--pj-text-muted)] pj-num">
                                  {eur(custoC.tempo, 2)} € é tempo ligado ({eur(c.tarifa.min, 2)} €/min)
                                </p>
                              )}
                              {simPronto && !custoC && c.tarifa && cartaoEV === CARTAO_SEM && !ePrecoCompleto(c.tarifa) && est?.mins != null && (
                                <p className="text-[10px] text-[color:var(--pj-text-faint)]">Preço só com cartão</p>
                              )}
                              {simPronto && c.corrente === "DC" && carro.conectorDC !== c.tipo && (
                                <p className="text-[11px] text-[color:var(--pj-danger)] font-bold mt-0.5">Incompatível</p>
                              )}
                            </div>
                            <div className="text-right flex-shrink-0">
                              {c.total > 0 ? (
                                <>
                                  <p className={`text-[13px] font-black ${livre ? "text-[color:var(--pj-brand-ink)]" : "text-[color:var(--pj-danger)]"}`}>
                                    {c.livres}/{c.total}
                                  </p>
                                  <p className="text-[11px] text-[color:var(--pj-text-faint)]">livres</p>
                                </>
                              ) : (
                                <span className={`text-[10px] font-black ${livre ? "text-[color:var(--pj-brand-ink)]" : "text-[color:var(--pj-text-faint)]"}`}>
                                  {livre ? "Disponível" : "—"}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : posto.tipo ? (
                    <div className="mb-3">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-[color:var(--pj-subtle)] text-[color:var(--pj-text-muted)]">
                        {posto.tipo}
                      </span>
                      {posto.tarifa && (
                        <LinhaTarifa tarifa={posto.tarifa} className="mt-1" />
                      )}
                    </div>
                  ) : null}

                  {/* Tomadas */}
                  <div className="mb-3">
                    <div className="flex justify-between text-[10px] text-[color:var(--pj-text-muted)] mb-1.5">
                      <span className="font-medium">Tomadas</span>
                      <span className={`font-black ${posto.livres > 0 ? "text-[color:var(--pj-brand-ink)]" : "text-[color:var(--pj-danger)]"}`}>
                        {posto.livres} livre{posto.livres !== 1 ? "s" : ""} de {posto.slots}
                      </span>
                    </div>
                    <div className="flex gap-1">
                      {Array.from({ length: Math.min(posto.slots, 12) }).map((_, si) => (
                        <div key={si} className={`flex-1 h-2.5 rounded-full ${
                          si < posto.livres
                            ? "bg-[color:var(--pj-brand)]"
                            : posto.estado === "manutenção"
                              ? "bg-[color:var(--pj-warn)]"
                              : "bg-[color:var(--pj-danger)]"
                        }`} />
                      ))}
                    </div>
                  </div>

                  {/* Ações */}
                  <div className="flex gap-2">
                    <button
                      onClick={() => window.open(`https://www.google.com/maps/dir/?api=1&destination=${posto.lat},${posto.lon}`, "_blank")}
                      className={`press flex-1 py-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1 ${
                      posto.estado === "disponível"
                        ? "bg-[color:var(--pj-brand-wash)] text-[color:var(--pj-brand-ink)] border-[color:var(--pj-border)]"
                        : "bg-[color:var(--pj-subtle)] text-[color:var(--pj-text-faint)] border-[color:var(--pj-border)]"
                    }`}>
                      <Navigation size={12} /> Navegar
                    </button>
                    {(() => {
                      const ativo = alertas.some(a => a.id === posto.id);
                      return (
                        <button
                          onClick={() => toggleAlerta(posto)}
                          className={`press flex-1 py-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1 transition-all ${
                            ativo
                              ? "bg-[color:var(--pj-brand)] text-white border-[color:var(--pj-brand)]"
                              : "bg-[color:var(--pj-subtle)] text-[color:var(--pj-cat-azul)] border-[color:var(--pj-border)]"
                          }`}
                        >
                          <Bell size={12} /> {ativo ? "Ativo ✓" : "Alertar"}
                        </button>
                      );
                    })()}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <FonteBadge fonte={fonte} atualizadoEm={atualizado} />
      {tarifasInfo && (
        <FonteBadge fonte={`Tarifas: ${FONTES.mobie.curto}`} atualizadoEm={tarifasInfo.obtidoEm} href={FONTES.mobie.href} />
      )}
    </div>
  );
}

/* ═══ Avisos ═══ */
function SubAvisos() {
  const [avisos, setAvisos]           = useState([]);
  const [tipo, setTipo]               = useState("combustivel");
  const [combTipo, setCombTipo]       = useState("Gasolina 95");
  const [precoAlvo, setPrecoAlvo]     = useState("1.65");
  const [distAlvo, setDistAlvo]       = useState("5");
  const [criar, setCriar]             = useState(false);
  const [disparados, setDisparados]   = useState([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("poupeja_avisos");
      if (raw) setAvisos(JSON.parse(raw));
    } catch (_) {}
  }, []);

  function guardar(lista) {
    setAvisos(lista);
    try { localStorage.setItem("poupeja_avisos", JSON.stringify(lista)); } catch (_) {}
  }

  function adicionar() {
    const novo = tipo === "combustivel"
      ? { id: Date.now(), tipo: "combustivel", combTipo, precoAlvo: parseFloat(precoAlvo) }
      : { id: Date.now(), tipo: "carregamento", distAlvo: parseInt(distAlvo) };
    guardar([novo, ...avisos]);
    setCriar(false);
  }

  useEffect(() => {
    if (!avisos.length) { setDisparados([]); return; }
    let ativo = true;
    Promise.all([
      fetch("/api/combustiveis").then(r => r.json()).catch(() => ({})),
      fetch("/api/ev?lat=38.7169&lon=-9.1395&raio=50").then(r => r.json()).catch(() => ({})),
    ]).then(([resComb, resEV]) => {
      if (!ativo) return;
      const comb   = resComb.dados  || [];
      const postos = resEV.postos   || [];
      const novos  = [];
      avisos.forEach(a => {
        if (a.tipo === "combustivel") {
          const best = comb.filter(c => c.tipo === a.combTipo).sort((x, y) => x.preco - y.preco)[0];
          if (best && best.preco <= a.precoAlvo)
            novos.push({ id: a.id, texto: `${a.combTipo} a ${eur(best.preco, 3)} € no ${best.posto}` });
        } else {
          const livres = postos.filter(p => p.estado === "disponível" && parseFloat(p.distancia || 99) <= a.distAlvo);
          if (livres.length)
            novos.push({ id: a.id, texto: `${livres.length} posto(s) livre(s) a menos de ${a.distAlvo} km` });
        }
      });
      setDisparados(novos);
    });
    return () => { ativo = false; };
  }, [avisos]);

  return (
    <div>
      {/* Cabeçalho — flat editorial */}
      <div className="mx-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "var(--pj-subtle)" }}>
            <Bell size={19} style={{ color: "var(--pj-text-strong)" }} />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.09em]" style={{ color: "var(--pj-text-faint)" }}>Os teus avisos</p>
            <p className="font-display text-lg font-semibold" style={{ color: "var(--pj-text)" }}>Avisa-me quando valer a pena</p>
          </div>
        </div>
        <div className="h-px mt-4" style={{ background: "var(--pj-border)" }} />
      </div>

      {/* Info */}
      <div className="mx-4 mb-4 rounded-xl p-3 flex gap-2" style={{ background: "var(--pj-subtle)" }}>
        <Info size={14} className="flex-shrink-0 mt-0.5" style={{ color: "var(--pj-text-faint)" }} />
        <p className="text-[11px] leading-relaxed" style={{ color: "var(--pj-text-muted)" }}>
          Os avisos são verificados ao abrir a app. Notificações automáticas chegam com a versão instalável (em breve).
        </p>
      </div>

      {/* Disparados */}
      {disparados.map(d => (
        <div key={d.id} className="mx-4 mb-3 rounded-2xl p-4 flex items-center gap-3" style={{ background: "var(--pj-card)", border: "1px solid var(--pj-brand-soft)" }}>
          <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "var(--pj-brand)" }}>
            <Check size={17} className="text-white" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.09em]" style={{ color: "var(--pj-brand-ink)" }}>Aviso ativado</p>
            <p className="text-sm font-semibold" style={{ color: "var(--pj-text)" }}>{d.texto}</p>
          </div>
        </div>
      ))}

      {/* CTA criar */}
      {!criar && (
        <div className="mx-4 mb-4">
          <button
            onClick={() => setCriar(true)}
            className="pj-tap press w-full py-3.5 rounded-2xl text-white font-semibold flex items-center justify-center gap-2"
            style={{ background: "var(--pj-brand)" }}
          >
            <Plus size={17} /> Criar novo aviso
          </button>
        </div>
      )}

      {/* Form criar */}
      {criar && (
        <div className="mx-4 mb-4 rounded-2xl p-4" style={{ background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}>
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm font-semibold" style={{ color: "var(--pj-text)" }}>Novo aviso</p>
            <button onClick={() => setCriar(false)} className="pj-tap press w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: "var(--pj-subtle)" }}>
              <X size={15} style={{ color: "var(--pj-text-muted)" }} />
            </button>
          </div>

          <div className="flex gap-2 mb-4">
            {[
              { id: "combustivel",  icon: Fuel,    label: "Combustível" },
              { id: "carregamento", icon: Battery, label: "Carregamento" },
            ].map(t => (
              <button
                key={t.id}
                onClick={() => setTipo(t.id)}
                className="pj-tap press flex-1 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all"
                style={tipo === t.id ? { background: "var(--pj-brand)", color: "#fff" } : { background: "var(--pj-subtle)", color: "var(--pj-text-muted)" }}
              >
                <t.icon size={13} /> {t.label}
              </button>
            ))}
          </div>

          {tipo === "combustivel" ? (
            <>
              <p className="text-[10px] font-semibold uppercase tracking-[0.09em] mb-2" style={{ color: "var(--pj-text-faint)" }}>Tipo</p>
              <div className="flex gap-2 mb-4 flex-wrap">
                {["Gasolina 95", "Gasóleo", "GPL Auto"].map(t => (
                  <button
                    key={t}
                    onClick={() => setCombTipo(t)}
                    className="pj-tap press px-3 py-1.5 rounded-xl text-xs font-semibold"
                    style={combTipo === t ? { background: "var(--pj-brand)", color: "#fff" } : { background: "var(--pj-subtle)", color: "var(--pj-text-muted)" }}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.09em] mb-1.5" style={{ color: "var(--pj-text-faint)" }}>Avisar abaixo de (€/litro)</p>
              <input
                type="number" step="0.001" value={precoAlvo}
                onChange={e => setPrecoAlvo(e.target.value)}
                className="font-display w-full px-4 py-3 rounded-xl text-lg font-medium focus:outline-none"
                style={{ background: "var(--pj-surface)", border: "1px solid var(--pj-border)", color: "var(--pj-text)" }}
                placeholder="1.650"
              />
            </>
          ) : (
            <>
              <p className="text-[10px] font-semibold uppercase tracking-[0.09em] mb-1.5" style={{ color: "var(--pj-text-faint)" }}>Avisar com posto livre até (km)</p>
              <input
                type="number" step="1" value={distAlvo}
                onChange={e => setDistAlvo(e.target.value)}
                className="font-display w-full px-4 py-3 rounded-xl text-lg font-medium focus:outline-none"
                style={{ background: "var(--pj-surface)", border: "1px solid var(--pj-border)", color: "var(--pj-text)" }}
                placeholder="5"
              />
            </>
          )}

          <button
            onClick={adicionar}
            className="pj-tap press w-full mt-4 py-3 rounded-xl text-white font-semibold"
            style={{ background: "var(--pj-brand)" }}
          >
            Guardar aviso
          </button>
        </div>
      )}

      {/* Lista avisos */}
      <div className="mx-4 flex flex-col gap-2.5">
        {avisos.length === 0 && !criar ? (
          <div className="rounded-2xl p-6 text-center" style={{ background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}>
            <Bell size={28} className="mx-auto mb-2" style={{ color: "var(--pj-text-faint)" }} />
            <p className="text-sm font-semibold" style={{ color: "var(--pj-text-faint)" }}>Ainda não tens avisos</p>
            <p className="text-xs mt-0.5" style={{ color: "var(--pj-text-muted)" }}>Cria um para saberes quando o preço baixa</p>
          </div>
        ) : avisos.map(a => {
          const ativo = disparados.some(d => d.id === a.id);
          const Icone = a.tipo === "combustivel" ? Fuel : Battery;
          return (
            <div
              key={a.id}
              className="rounded-2xl p-4 flex items-center gap-3"
              style={{ background: "var(--pj-card)", border: ativo ? "1px solid #0b6b4f33" : "1px solid #e4e2d8" }}
            >
              <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "var(--pj-subtle)" }}>
                <Icone size={19} style={{ color: "var(--pj-brand-ink)" }} />
              </div>
              <div className="flex-1 min-w-0">
                {a.tipo === "combustivel" ? (
                  <>
                    <p className="font-semibold text-sm" style={{ color: "var(--pj-text)" }}>{a.combTipo}</p>
                    <p className="text-xs" style={{ color: "var(--pj-text-faint)" }}>Avisar abaixo de {a.precoAlvo != null ? `${eur(a.precoAlvo, 3)} €` : "—"} por litro</p>
                  </>
                ) : (
                  <>
                    <p className="font-semibold text-sm" style={{ color: "var(--pj-text)" }}>Posto de carregamento</p>
                    <p className="text-xs" style={{ color: "var(--pj-text-faint)" }}>Posto livre até {a.distAlvo} km</p>
                  </>
                )}
                {ativo && (
                  <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "var(--pj-brand-wash)", color: "var(--pj-brand-ink)" }}>
                    <Check size={8} /> Condição cumprida agora
                  </span>
                )}
              </div>
              <button
                onClick={() => guardar(avisos.filter(x => x.id !== a.id))}
                className="pj-tap press w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: "var(--pj-subtle)" }}
              >
                <Trash2 size={15} style={{ color: "var(--pj-danger)" }} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ═══ Root ═══ */
export default function SecaoMobilidade() {
  const [sub, setSub] = useState("combustiveis");
  return (
    <div className="pb-28 pt-4">
      <TabBar
        value={sub}
        onChange={setSub}
        options={[
          { id: "combustiveis", icon: Fuel,    label: "Combustíveis" },
          { id: "ev",           icon: Battery, label: "Postos EV" },
          { id: "avisos",       icon: Bell,    label: "Avisos" },
        ]}
      />
      {sub === "combustiveis" && <SubCombustiveis />}
      {sub === "ev"           && <SubPostosEV />}
      {sub === "avisos"       && <SubAvisos />}
    </div>
  );
}
