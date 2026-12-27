import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import CARROS_EV from "./data/carrosEV";
import { Preco } from "./Preco";
import LogoPosto from "./LogoPosto";
import ValorVivo from "./ValorVivo";
import useTrocarLugar from "./useTrocarLugar";
import { Deslizar, Opcoes, paraNumero } from "./PecasSimulador";
import { NUMERO_GRANDE, BotaoPrincipal, Separadores } from "./UiSimples";
import { eur } from "./lib/formato";
import { FONTES } from "./lib/fontes";
import EscolherTerra from "./EscolherTerra";
import { concelhoPorNome, LS_TERRA } from "./lib/concelhos";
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
  LocateFixed, Fuel, Battery, Zap, MapPin, Navigation, RefreshCw,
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
      <div className="flex justify-between mt-1.5 text-[14px] pj-num">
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
    <p className={`text-[14px] text-[color:var(--pj-text-muted)] ${className}`}>
      {completo ? "Preço final: " : "Taxa do posto: "}{descreverTarifa(tarifa)}
      <span className="text-[color:var(--pj-text-faint)]">{completo ? " (c/ IVA)" : " + energia"}</span>
    </p>
  );
}

/* ─── inline SVG logos para marcas sem logo no Clearbit ─── */
const EST = {
  "disponível": { dot: "bg-[color:var(--pj-brand)]", txt: "text-[color:var(--pj-brand-ink)]", label: "Disponível", border: "border-[color:var(--pj-border)]" },
  "ocupado":    { dot: "bg-[color:var(--pj-danger)]",     txt: "text-[color:var(--pj-danger)]",     label: "Ocupado",    border: "border-[color:var(--pj-danger-border)]" },
  "manutenção": { dot: "bg-[color:var(--pj-warn)]",  txt: "text-[color:var(--pj-warn)]",  label: "Manutenção", border: "border-[color:var(--pj-warn-border)]" },
};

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
  const [terra, setTerra]           = useState(null);      // concelho escrito à mão, em vez do GPS
  const [mudarTerra, setMudarTerra] = useState(false);
  const terraRef = useRef(null);                            // o GPS pode responder depois da escolha
  const pedidoRef = useRef(0);                              // só conta a resposta do último pedido
  const [raio, setRaio]             = useState(10);
  const [verRaio, setVerRaio]       = useState(false); // slider do raio: escondido por omissão
  const [historico, setHistorico]   = useState({});
  const [ordenar, setOrdenar]       = useState("preco");   // "preco" | "distancia"
  const [favoritos, setFavoritos]   = useState([]);
  const [soFavoritos, setSoFavoritos] = useState(false);
  const [descontos, setDescontos]   = useState({});        // "o meu desconto", por marca (lib/descontosCombustivel)
  useEffect(() => { setDescontos(lerDescontos()); }, []);
  const [litros, setLitros]         = useState("50");      // o depósito desta pessoa, guardado
  useEffect(() => { try { const l = localStorage.getItem("poupeja_litros"); if (l) setLitros(l); } catch {} }, []);
  const mudarLitros = (v) => { setLitros(v); try { localStorage.setItem("poupeja_litros", v); } catch {} };
  const nLitros = paraNumero(litros);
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
        if (terraRef.current) return;
        setLoc({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        setLocNome("A tua localização");
      },
      () => { setLocNome("Localização negada"); }
    );
  }

  function escolherTerra(c) {
    terraRef.current = c;
    setTerra(c); setLoc({ lat: c.lat, lon: c.lon }); setLocNome(c.nome); setMudarTerra(false);
    try { localStorage.setItem(LS_TERRA, c.nome); } catch {}
  }
  function usarGps() {
    terraRef.current = null;
    setTerra(null); setLoc(null); setLocNome(null); setMudarTerra(false);
    try { localStorage.removeItem(LS_TERRA); } catch {}
    carregar(0, 0);
    obterLocalizacao();
  }

  function carregar(latArg, lonArg, raioArg) {
    const useLat  = latArg  ?? loc?.lat;
    const useLon  = lonArg  ?? loc?.lon;
    const useRaio = raioArg ?? raio;
    setLoading(true); setErro(null);
    const pedido = ++pedidoRef.current;
    const url = useLat && useLon
      ? `/api/combustiveis?lat=${useLat}&lon=${useLon}&raio=${useRaio}`
      : "/api/combustiveis";
    fetch(url)
      .then(r => r.json())
      .then(json => {
        if (pedido !== pedidoRef.current) return;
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
      .catch(e => { if (pedido !== pedidoRef.current) return; setErro(e.message); setLoading(false); });
  }

  useEffect(() => {
    let nome = null;
    try { nome = localStorage.getItem(LS_TERRA); } catch {}
    const c = concelhoPorNome(nome);
    if (c) escolherTerra(c); else obterLocalizacao();
  }, []);
  useEffect(() => {
    if (loc) carregar(loc.lat, loc.lon, raio);
  }, [loc]);
  useEffect(() => {
    if (!loc && !locPedido && !terraRef.current) carregar();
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
    if (Math.abs(a.preco - b.preco) > 0.0005) return a.preco - b.preco;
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
  const idPosto     = (e, i) => e.id || `${e.nome || e.posto}-${e.municipio || ""}-${e.distancia ?? i}`;
  const listaRef    = useTrocarLugar(`${ordenar}|${tipoAtivo}|${filtrados.length}|${filtrados.slice(0, 12).map(idPosto).join()}`);

  return (
    <div>
      {/* Hero — card editorial. Com a DGEG em baixo e sem preço guardado
          ficava um cartão só com o título; o aviso de erro mais abaixo chega. */}
      {!(erro && !loading && tiposDisponiveis.length === 0) && (
      <div className="mx-4 mb-4 pj-claro" style={{ borderRadius: 24, background: "#084c39", color: "#fff", overflow: "hidden" }}>
        <div className="px-5 pt-4 pb-5">
          <div className="flex items-center justify-between" style={{ gap: 10 }}>
            <p style={{ fontSize: 15, color: "#cfe3d9" }}>{terra ? `Melhor preço · ${terra.nome}, até ${raio} km` : locNome && loc ? `Melhor preço a ${raio} km` : "Melhor preço do país"}</p>
            <button onClick={() => carregar()} aria-label="Atualizar preços" className="press pj-tap flex items-center justify-center" style={{ width: 44, height: 44, margin: "-6px -10px -6px 0", border: 0, background: "none", color: "#cfe3d9" }}>
              <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
            </button>
          </div>
          {loading && !melhor ? (
            <p style={{ fontSize: 16, padding: "14px 0" }}>A obter preços…</p>
          ) : melhor ? (
            <>
              <p className="font-display pj-num" style={{ fontSize: "clamp(40px, 13vw, 52px)", fontWeight: 600, letterSpacing: "-0.03em", lineHeight: 1.05, marginTop: 2, whiteSpace: "nowrap" }}>
                <ValorVivo v={melhor.preco} casas={3} /> €<span style={{ fontSize: 17, letterSpacing: 0, fontWeight: 500 }}> /litro</span>
              </p>
              <div className="flex items-center" style={{ gap: 11, marginTop: 12 }}>
                <LogoPosto posto={melhor.marca || melhor.posto || melhor.nome} size={42} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  {/* Sem localização isto é uma marca, não um posto: nada de morada. */}
                  <p className="truncate" style={{ fontSize: 16, fontWeight: 600 }}>{melhor.nome || melhor.posto}</p>
                  <p className="pj-num" style={{ fontSize: 14, color: "#cfe3d9" }}>
                    {melhor.desconto ? `Já com ${String(melhor.desconto).replace(".", ",")} cênt. de desconto` : melhor.distancia && !terra ? `a ${km(melhor.distancia)}` : terra && melhor.municipio ? melhor.municipio : tipoAtivo}
                  </p>
                </div>
                {/* Um toque até ao posto: antes era descer à lista e procurá-lo. */}
                {loc && melhor.lat && melhor.lon && (
                  <button onClick={() => navegarPara(melhor)} className="pj-tap press inline-flex items-center" style={{ gap: 7, minHeight: 46, padding: "0 16px", borderRadius: 14, border: 0, background: "var(--pj-acao)", color: "var(--pj-acao-texto)", fontSize: 15, fontWeight: 700 }}>
                    <Navigation size={16} /> Ir
                  </button>
                )}
              </div>
            </>
          ) : erro ? null : (
            <p style={{ fontSize: 16, padding: "14px 0" }}>Sem preços para mostrar de momento.</p>
          )}
        </div>
        {tiposDisponiveis.length > 0 && (
          <div className="flex overflow-x-auto no-scrollbar" style={{ gap: 8, padding: "0 20px 18px" }}>
            {tiposDisponiveis.map(t => (
              <button key={t} onClick={() => setTipo(t)} aria-pressed={tipoAtivo === t} className="press pj-tap" style={{ flex: "none", minHeight: 44, padding: "0 15px", borderRadius: 13, border: 0, fontSize: 15, fontWeight: 600, background: tipoAtivo === t ? "#fff" : "rgba(255,255,255,0.13)", color: tipoAtivo === t ? "#084c39" : "#fff", transition: "background-color 180ms ease, color 180ms ease" }}>{t}</button>
            ))}
          </div>
        )}
      </div>
      )}

      {/* Quanto custa encher, e quanto se poupa a escolher bem */}
      {melhor && !erro && (
        <div className="mx-4 mb-4 card" style={{ padding: "18px 18px 14px" }}>
          <Deslizar rotulo="Quantos litros?" valor={litros} onChange={mudarLitros} min={5} max={90} sufixo="L" />
          <p style={{ fontSize: 16, lineHeight: 1.45, color: "var(--pj-text)", marginTop: 2 }}>
            Pagas <strong className="pj-num"><ValorVivo v={melhor.preco * nLitros} /> €</strong>
            {(max - min) * nLitros >= 0.05 && <>, menos <strong className="pj-num" style={{ color: "var(--pj-brand-ink)" }}><ValorVivo v={(max - min) * nLitros} /> €</strong> do que no mais caro {loc && !terra ? "à tua volta" : "da lista"}</>}.
          </p>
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
              <span>Postos a menos de <strong style={{ color: "var(--pj-text)" }}>{raio} km</strong>{terra ? ` do centro de ${terra.nome}` : ""}</span>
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
                  onClick={terra ? usarGps : obterLocalizacao}
                  className="press flex-1 py-2.5 rounded-xl bg-[color:var(--pj-subtle)] text-[color:var(--pj-text)] text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <MapPin size={13} className="text-[color:var(--pj-accent)]" /> {terra ? "Usar a minha localização" : "Atualizar localização"}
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
            onClick={usarGps}
            className="press w-full py-3 rounded-2xl bg-[color:var(--pj-brand)] text-white text-sm font-semibold flex items-center justify-center gap-2"
          >
            <MapPin size={15} /> Usar a minha localização
          </button>
        </div>
      )}

      {/* Sem GPS, ou para ver outra zona: escreve-se o concelho. */}
      {(!loc ? !loading : true) && (
        <div className="mx-4 mb-4">
          {!loc || mudarTerra
            ? <EscolherTerra onEscolher={escolherTerra} foco={mudarTerra} />
            : (
              <button type="button" onClick={() => setMudarTerra(true)} className="pj-tap press inline-flex items-center" style={{ gap: 7, minHeight: 44, padding: 0, border: 0, background: "none", fontSize: 15, fontWeight: 600, color: "var(--pj-brand-ink)" }}>
                <MapPin size={16} aria-hidden="true" /> Procurar noutro concelho
              </button>
            )}
        </div>
      )}

      {/* Ordenar + favoritos */}
      {/* Seletor Lista / Mapa */}
      {!loading && !erro && doTipo.length > 0 && (
        <div className="mx-4 mb-3 flex gap-1 p-1 bg-[color:var(--pj-subtle)] rounded-xl">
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
          <MapaPostos postos={doTipo} userLoc={terra ? null : loc} min={min} onNavegar={(lat, lon) => navegarPara({ lat, lon })} />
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
            >{terra ? "Perto do centro" : "Mais perto"}</button>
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
        <div ref={listaRef} className="px-4 flex flex-col gap-2.5">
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
              <div key={idPosto(c, i)} data-id={idPosto(c, i)}
                className={`card p-4 ${isBest ? "border-[color:var(--pj-accent)]" : ""}`}
              >
                <div className="flex items-center" style={{ gap: 12 }}>
                  <LogoPosto posto={marca} size={44} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p className="truncate" style={{ fontSize: 16, fontWeight: 600, color: "var(--pj-text)" }}>{nome}</p>
                    <p className="truncate pj-num" style={{ fontSize: 14, color: "var(--pj-text-muted)", marginTop: 1 }}>
                      {[c.municipio, c.distancia ? `a ${km(c.distancia)}${terra ? " do centro" : ""}` : null].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <div className="text-right" style={{ flex: "none" }}>
                    <Preco valor={c.preco} casas={3} tamanho={23} cor={isBest ? "var(--pj-brand-ink)" : "var(--pj-text)"} />
                    {c.desconto ? <p className="pj-num" style={{ fontSize: 13, color: "var(--pj-text-muted)", marginTop: 1 }}>afixado {eur(c.precoAfixado, 3)} €</p> : null}
                  </div>
                </div>
                {/* A barra é o que custa a mais do que o mais barato; vazia = é este. */}
                <div className="flex items-center" style={{ gap: 10, marginTop: 6, marginBottom: -8 }}>
                  <span aria-hidden="true" style={{ flex: 1, height: 6, borderRadius: 3, background: "var(--pj-subtle)" }}><span className="pj-barra-cheia" style={{ display: "block", height: 6, borderRadius: 3, width: `${pct}%`, background: "#a9cbbd" }} /></span>
                  <span className="pj-num" style={{ fontSize: 14, fontWeight: 600, whiteSpace: "nowrap", color: isBest ? "var(--pj-brand-ink)" : "var(--pj-text-muted)" }}>
                    {isBest ? "Mais barato" : !terra && `${c.nome}__${c.distancia}` === keyMaisProximo ? "Mais perto" : null}
                    {!isBest && nLitros > 0 && (c.preco - min) * nLitros >= 0.05 ? `${!terra && `${c.nome}__${c.distancia}` === keyMaisProximo ? " · " : ""}+${eur((c.preco - min) * nLitros, 2)} €` : null}
                  </span>
                  <button onClick={() => toggleFavorito(c)} aria-label={fav ? "Remover dos favoritos" : "Guardar nos favoritos"} aria-pressed={fav}
                    className="press pj-tap flex items-center justify-center" style={{ width: 44, height: 44, marginRight: -10, border: 0, background: "none", color: fav ? "var(--pj-accent)" : "var(--pj-text-muted)" }}>
                    <Star size={20} className={fav ? "fill-[color:var(--pj-accent)]" : ""} />
                  </button>
                  <button onClick={() => navegarPara(c)} aria-label={`Navegar até ${nome}`}
                    className="press pj-tap flex items-center justify-center" style={{ width: 44, height: 44, marginRight: -8, border: 0, background: "none", color: "var(--pj-brand-ink)" }}>
                    <Navigation size={20} />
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
  const [raioInput, setRaioInput]   = useState("10");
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
  const [simAberto, setSimAberto]   = useState(false); // a 1.ª vez: três perguntas, só a quem as quer
  const [detalhe, setDetalhe]       = useState(null);  // posto aberto na lista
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
  const raioN = Math.min(50, Math.max(1, Math.round(paraNumero(raioInput) || 10)));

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

  const sugerido = maisBarato || postos.filter(p => p.estado === "disponível").sort((a, b) => dist(a) - dist(b))[0] || null;
  const irPara = (p) => window.open(`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}`, "_blank", "noopener");
  const counts = {
    disponível: postos.filter(p => p.estado === "disponível").length,
    ocupado:    postos.filter(p => p.estado === "ocupado").length,
    manutenção: postos.filter(p => p.estado === "manutenção").length,
  };

  return (
    <div>
      {/* A resposta: quantos há livres e o melhor para ir já. */}
      <div className="mx-4" style={{ marginBottom: 20 }}>
        <div className="flex items-center" style={{ gap: 8, minHeight: 44, margin: "-8px -12px 0 0" }}>
          <p className="truncate" style={{ flex: 1, minWidth: 0, margin: 0, fontSize: 16, color: "var(--pj-text-muted)" }}>{locNome === "Lisboa" ? "Carregadores em Lisboa" : "Carregadores perto de ti"}</p>
          {loc && <button type="button" onClick={() => carregar()} aria-label="Atualizar" className="pj-tap press flex items-center justify-center" style={{ width: 44, height: 44, flex: "none", border: 0, background: "none", color: "var(--pj-text)" }}><RefreshCw size={19} className={loading ? "animate-spin" : ""} /></button>}
        </div>
        {locDenied && !loc ? (
          <>
            <p className="font-display" style={{ margin: "4px 0 18px", color: "var(--pj-text)", fontSize: 22, fontWeight: 600, lineHeight: 1.12, letterSpacing: "-0.025em" }}>Precisamos de saber onde estás.</p>
            <BotaoPrincipal onClick={obterLocalizacao}><LocateFixed size={19} aria-hidden="true" /> Usar a minha localização</BotaoPrincipal>
            <button type="button" onClick={usarLisboa} className="pj-tap press w-full" style={{ minHeight: 48, marginTop: 6, border: 0, background: "none", color: "var(--pj-text)", fontSize: 16, fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 3 }}>Ver em Lisboa</button>
          </>
        ) : loading || !loc ? (
          <p className="font-display pj-espera" style={{ margin: "4px 0 6px", color: "var(--pj-text)", fontSize: 22, fontWeight: 600, lineHeight: 1.15, letterSpacing: "-0.025em" }}>{loc ? "A ver quais estão livres…" : "A ver onde estás…"}</p>
        ) : erro ? (
          <p className="font-display" style={{ margin: "4px 0 6px", color: "var(--pj-text)", fontSize: 22, fontWeight: 600, lineHeight: 1.15, letterSpacing: "-0.025em" }}>Sem dados neste momento.</p>
        ) : (
          <>
            <p className="font-display pj-num" aria-live="polite" style={{ ...NUMERO_GRANDE, margin: 0, color: "var(--pj-text)" }}><ValorVivo v={counts.disponível} casas={0} /> <span style={{ fontSize: "0.5em", letterSpacing: "-0.01em" }}>{counts.disponível === 1 ? "livre" : "livres"}</span></p>
            <p style={{ margin: "6px 0 0", fontSize: 15, color: "var(--pj-text-muted)" }}>de {postos.length} {postos.length === 1 ? "posto" : "postos"} até {raio} km</p>
            {sugerido && (
              <>
                <div className="flex items-center" style={{ gap: 12, marginTop: 18, paddingTop: 16, borderTop: "1px solid var(--pj-border)" }}>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontSize: 14, color: "var(--pj-text-muted)" }}>{maisBarato ? "O mais barato livre" : "O livre mais perto"}</span>
                    <span className="truncate" style={{ display: "block", fontSize: 18, fontWeight: 700, color: "var(--pj-text)" }}>{sugerido.nome}</span>
                    <span style={{ display: "block", fontSize: 14, color: "var(--pj-text-muted)" }}>{[sugerido.distancia && km(sugerido.distancia), sugerido.potenciaNum ? `${sugerido.potenciaNum} kW` : null, maisBarato && poupancaMax >= 0.5 ? `até ${eur(poupancaMax, 2)} € menos` : null].filter(Boolean).join(" · ")}</span>
                  </span>
                  {maisBarato && <span className="font-display pj-num" style={{ fontSize: 28, fontWeight: 600, letterSpacing: "-0.03em", color: "var(--pj-brand-ink)", whiteSpace: "nowrap" }}>≈ <ValorVivo v={custos.get(maisBarato.id).total} /> €</span>}
                </div>
                <BotaoPrincipal onClick={() => irPara(sugerido)} style={{ marginTop: 16 }}><Navigation size={19} aria-hidden="true" /> Ir para lá</BotaoPrincipal>
              </>
            )}
          </>
        )}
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
            className="w-full text-[16px] font-medium text-[color:var(--pj-text)] bg-[color:var(--pj-surface)] border border-[color:var(--pj-border)] rounded-xl px-3 py-3"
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
              <p className="text-[14px] text-[color:var(--pj-text-faint)] mt-1">Acima de 80% o carregamento abranda.</p>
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
              className={`w-full text-[16px] font-medium text-[color:var(--pj-text)] rounded-xl px-3 py-3 border ${CARTOES_EV.some(c => c.id === cartaoEV) ? "border-[color:var(--pj-brand)] bg-[color:var(--pj-brand-wash)]" : "border-[color:var(--pj-border)] bg-[color:var(--pj-surface)]"}`}
            >
              <option value="">Escolhe o teu cartão ou app ({CARTOES_EV.length})</option>
              {CARTOES_EV.map(c => (
                <option key={c.id} value={c.id}>{c.nome} — {eur(energiaDoCartao(c), 3)} €/kWh agora</option>
              ))}
            </select>
            <button onClick={() => escolherCartao(CARTAO_MANUAL)} className={opcao(cartaoEV === CARTAO_MANUAL)}>
              <span className="text-[16px] font-semibold text-[color:var(--pj-text)]">Outro cartão</span>
              <span className="block text-[14px] text-[color:var(--pj-text-muted)]">Escreves o preço do teu tarifário</span>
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
                    className="w-28 text-[16px] font-semibold text-[color:var(--pj-text)] bg-[color:var(--pj-surface)] border border-[color:var(--pj-border)] rounded-xl px-3 py-2"
                  />
                  <span className="text-[15px] text-[color:var(--pj-text-muted)]">€/kWh sem IVA</span>
                </div>
                <button
                  onClick={concluirPagamento}
                  disabled={!(energiaManual >= 0)}
                  className="press w-full mt-2 py-2.5 rounded-xl bg-[color:var(--pj-brand)] text-white text-[16px] font-semibold disabled:opacity-40"
                >Guardar preço</button>
              </div>
            )}
            <button onClick={() => escolherCartao(CARTAO_SEM)} className={opcao(cartaoEV === CARTAO_SEM)}>
              <span className="text-[16px] font-semibold text-[color:var(--pj-text)]">Não tenho cartão</span>
              <span className="block text-[14px] text-[color:var(--pj-text-muted)]">Pago no posto ou na app do operador</span>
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
              <p className="text-[15px] font-semibold text-[color:var(--pj-text-faint)]">{rotulo}</p>
              <p className="text-[14px] font-semibold text-[color:var(--pj-text)] truncate">{valor}</p>
              {detalhe && <p className="text-[14px] text-[color:var(--pj-text-muted)] truncate pj-num">{detalhe}</p>}
            </div>
            <button
              onClick={() => setEditar(editar === chave ? null : chave)}
              aria-expanded={editar === chave}
              className="press flex-shrink-0 text-[15px] font-semibold text-[color:var(--pj-brand-ink)] px-3 py-2 rounded-lg bg-[color:var(--pj-brand-wash)]"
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
                  <p className="text-[14px] text-[color:var(--pj-text-faint)] mt-1.5">Fica guardado neste aparelho.</p>
                </div>
              )}

              <div className="my-4 border-t border-[color:var(--pj-subtle)]" />
              <p className="text-[15px] font-semibold text-[color:var(--pj-text-faint)] mb-2">Esta carga</p>
              {controlosBateria}

              <div className="my-4 border-t border-[color:var(--pj-subtle)]" />
              {linhaFicha({ icone: CreditCard, rotulo: "Pagas com", chave: "pagamento", valor: nomePagamento, detalhe: detalhePagamento })}
              {editar === "pagamento" && <div className="mt-3">{opcoesPagamento}</div>}
            </div>
          );
        }

        // Primeira vez: o convite; depois três passos, um de cada vez.
        if (!simAberto && !carro) return (
          <button type="button" onClick={() => setSimAberto(true)} className="pj-tap press flex items-center text-left mb-4 mx-4" style={{ width: "calc(100% - 32px)", gap: 14, padding: 16, borderRadius: 20, background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}>
            <Car size={26} strokeWidth={1.8} aria-hidden="true" style={{ flex: "none", color: "var(--pj-brand-ink)" }} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontSize: 17, fontWeight: 700, color: "var(--pj-text)" }}>Quanto vou pagar?</span>
              <span style={{ display: "block", fontSize: 14, lineHeight: 1.4, color: "var(--pj-text-muted)" }}>Diz o teu carro e vês o preço em cada posto</span>
            </span>
            <ChevronDown size={20} aria-hidden="true" style={{ flex: "none", color: "var(--pj-brand-ink)", transform: "rotate(-90deg)" }} />
          </button>
        );
        return (
          <div className="mx-4 mb-4 card px-4 pt-4 pb-4">
            <div className="flex items-center justify-between mb-1">
              <p className="font-display text-[17px] font-semibold text-[color:var(--pj-text)]">Quanto vou pagar?</p>
              <span className="text-[14px] font-semibold text-[color:var(--pj-text-faint)]">Passo {passoSim} de 3</span>
            </div>
            <div className="flex gap-1 mb-4" aria-hidden="true">
              {[1, 2, 3].map(n => (
                <div key={n} className={`flex-1 h-1 rounded-full ${n <= passoSim ? "bg-[color:var(--pj-brand)]" : "bg-[color:var(--pj-subtle)]"}`} />
              ))}
            </div>

            {passoSim === 1 && (
              <>
                <p className="text-[16px] font-semibold text-[color:var(--pj-text)] mb-2">Qual é o teu carro?</p>
                {seletorCarro}
                <p className="text-[14px] text-[color:var(--pj-text-faint)] mt-2">Fica guardado neste aparelho — da próxima vez já não perguntamos.</p>
              </>
            )}

            {passoSim === 2 && carro && (
              <>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-[16px] font-semibold text-[color:var(--pj-text)]">Quanto queres carregar?</p>
                  <button onClick={() => setPassoSim(1)} className="press text-[14px] font-semibold text-[color:var(--pj-brand-ink)]">
                    {carro.marca} {carro.modelo.split(" (")[0]} · mudar
                  </button>
                </div>
                {controlosBateria}
                <button onClick={() => setPassoSim(3)} className="press w-full mt-4 py-2.5 rounded-xl bg-[color:var(--pj-brand)] text-white text-[16px] font-semibold">Continuar</button>
              </>
            )}

            {passoSim === 3 && carro && (
              <>
                <p className="text-[16px] font-semibold text-[color:var(--pj-text)] mb-1">Como vais pagar?</p>
                <p className="text-[14px] text-[color:var(--pj-text-faint)] mb-3">Nos postos EDP, Repsol e semelhantes, a energia é paga ao teu cartão — muda o preço final.</p>
                {opcoesPagamento}
                <button onClick={() => setPassoSim(2)} className="press mt-3 px-4 py-2 rounded-xl bg-[color:var(--pj-subtle)] text-[color:var(--pj-text)] text-[16px] font-semibold">Voltar</button>
              </>
            )}
          </div>
        );
      })()}

      {/* Alertas disparados */}
      {alertasDisparados.map(a => (
        <div key={a.id} className="mx-4 mb-3 rounded-2xl p-4 border border-[color:var(--pj-border)] bg-[color:var(--pj-subtle)] flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[color:var(--pj-brand)] flex items-center justify-center flex-shrink-0">
            <Bell size={16} className="text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[14px] font-semibold text-[color:var(--pj-brand-ink)] uppercase tracking-[0.09em]">Alerta ativo</p>
            <p className="text-[16px] font-semibold text-[color:var(--pj-text)] truncate">{a.nome} está disponível!</p>
          </div>
          <button onClick={() => toggleAlerta(a)} className="press text-[14px] font-semibold text-[color:var(--pj-brand-ink)] bg-[color:var(--pj-card)] border border-[color:var(--pj-border)] px-2.5 py-1.5 rounded-lg">
            Dispensar
          </button>
        </div>
      ))}

      {/* Mexer aqui reordena a lista, que está logo por baixo. */}
      {loc && !erro && (
        <div className="mx-4 mb-4 flex flex-col" style={{ gap: 14 }}>
          <div onPointerUp={() => setRaio(raioN)} onKeyUp={() => setRaio(raioN)} onBlur={() => setRaio(raioN)}>
            <Deslizar rotulo="Até que distância?" valor={raioInput} onChange={setRaioInput} min={1} max={50} sufixo="km" />
          </div>
          <div className="flex overflow-x-auto no-scrollbar" style={{ gap: 8, margin: "0 -16px", padding: "0 16px" }}>
            {[
              temCustos && ["Mais barato", porPreco, () => setOrdemEV(porPreco ? "distancia" : "preco")],
              ["Só livres", filtroEstado === "disponível", () => setFiltro(filtroEstado === "disponível" ? "todos" : "disponível")],
              postos.length > 0 && ["Ver no mapa", vista === "mapa", () => setVista(vista === "mapa" ? "lista" : "mapa")],
              locNome === "Lisboa" && ["Perto de mim", false, obterLocalizacao],
            ].filter(Boolean).map(([t, sim, fn]) => (
              <button key={t} type="button" aria-pressed={sim} onClick={fn} className="pj-tap press flex-none" style={{ minHeight: 46, padding: "0 16px", border: 0, borderRadius: 14, fontSize: 15, fontWeight: 600, background: sim ? "var(--pj-brand)" : "var(--pj-subtle)", color: sim ? "#fff" : "var(--pj-text)", transition: "background-color 180ms ease, color 180ms ease" }}>{t}</button>
            ))}
          </div>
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
          <p className="text-[14px] text-[color:var(--pj-text-faint)] mt-1.5 text-center">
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
          <p className="text-[16px] font-bold text-[color:var(--pj-text-faint)]">Sem postos neste raio</p>
          <p className="text-[15px] text-[color:var(--pj-text-faint)] mt-0.5">Aumenta o raio de pesquisa</p>
        </div>
      ) : (
        <div className="px-4 flex flex-col" style={{ gap: 10 }}>
          {filtrados.map((posto, i) => {
            const id = posto.id || i;
            const aberto = detalhe === id;
            const custo = custos.get(posto.id);
            const kwNum = posto.potenciaNum || parseInt(posto.potencia) || 0;
            const cor = posto.estado === "disponível" ? "var(--pj-brand-ink)" : posto.estado === "ocupado" ? "var(--pj-danger)" : "var(--pj-warn)";
            const estado = posto.slots > 0 && posto.estado !== "manutenção" ? `${posto.livres} de ${posto.slots} ${posto.livres === 1 ? "livre" : "livres"}` : (EST[posto.estado] || EST["disponível"]).label;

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
              <div key={id} style={{ borderRadius: 20, background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}>
                <button type="button" onClick={() => setDetalhe(aberto ? null : id)} aria-expanded={aberto} className="pj-tap flex items-center w-full text-left" style={{ gap: 12, padding: "14px 14px 12px", border: 0, background: "none" }}>
                  <span className="flex flex-col items-center justify-center" style={{ width: 50, height: 50, flex: "none", borderRadius: 15, background: "var(--pj-subtle)", color: "var(--pj-text)" }}>
                    <span className="font-display pj-num" style={{ fontSize: 19, fontWeight: 600, lineHeight: 1 }}>{kwNum || "?"}</span><span style={{ fontSize: 13, lineHeight: 1.1, color: "var(--pj-text-muted)" }}>kW</span>
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span className="truncate" style={{ display: "block", fontSize: 16, fontWeight: 700, color: "var(--pj-text)" }}>{posto.nome}</span>
                    <span className="truncate" style={{ display: "block", fontSize: 14, color: "var(--pj-text-muted)" }}><b style={{ color: cor }}>{estado}</b>{posto.distancia ? ` · ${km(posto.distancia)}` : ""}</span>
                    {custo && <span className="truncate" style={{ display: "block", fontSize: 14, color: "var(--pj-text-muted)" }}>{custo.tipo}{custo.mins != null ? `, ${formatarTempo(custo.mins)}` : ""}{custo.completo ? "" : " · estimado"}</span>}
                  </span>
                  {custo && <span className="font-display pj-num" style={{ flex: "none", fontSize: 21, fontWeight: 600, letterSpacing: "-0.02em", color: maisBarato?.id === posto.id ? "var(--pj-brand-ink)" : "var(--pj-text)" }}>{eur(custo.total, 2)} €</span>}
                  <ChevronDown size={18} aria-hidden="true" style={{ flex: "none", color: "var(--pj-text-faint)", transform: aberto ? "rotate(180deg)" : "none", transition: "transform 200ms ease" }} />
                </button>
                {posto.slots > 0 && (
                  <div aria-hidden="true" className="flex" style={{ gap: 4, padding: "0 14px 14px" }}>
                    {Array.from({ length: Math.min(posto.slots, 12) }).map((_, k) => <span key={k} style={{ flex: 1, height: 8, borderRadius: 4, background: k < posto.livres ? "var(--pj-brand)" : posto.estado === "manutenção" ? "var(--pj-warn)" : "var(--pj-border)" }} />)}
                  </div>
                )}

                {aberto && <div className="anim-up" style={{ padding: "0 14px 14px" }}>
                  <p style={{ margin: "0 0 12px", fontSize: 14, lineHeight: 1.45, color: "var(--pj-text-muted)" }}>
                    {[posto.morada && `${posto.morada}${posto.cidade ? `, ${posto.cidade}` : ""}`, posto.operador, ultimaStr && `visto ${ultimaStr}`].filter(Boolean).join(" · ")}
                  </p>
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
                              <p className="text-[15px] font-bold text-[color:var(--pj-text)]">{c.tipo}</p>
                              <p className="text-[14px] text-[color:var(--pj-text-faint)]">{c.corrente}{c.kw > 0 ? ` · ${c.kw} kW` : ""}</p>
                              {c.tarifa ? (
                                <LinhaTarifa tarifa={c.tarifa} />
                              ) : tarifasInfo ? (
                                <p className="text-[14px] text-[color:var(--pj-text-faint)]">Tarifa não publicada</p>
                              ) : null}
                              {tempo && (
                                <div className="flex items-center gap-1 mt-0.5">
                                  <Clock size={9} className="text-[color:var(--pj-brand-ink)]" />
                                  <span className="text-[14px] font-bold text-[color:var(--pj-brand-ink)]">{tempo}</span>
                                  {custoC && (
                                    <span className="text-[14px] font-bold text-[color:var(--pj-brand-ink)] pj-num">· ≈ {eur(custoC.total, 2)} €</span>
                                  )}
                                </div>
                              )}
                              {custoC && custoC.tempo >= 1 && (
                                <p className="text-[14px] text-[color:var(--pj-text-muted)] pj-num">
                                  {eur(custoC.tempo, 2)} € é tempo ligado ({eur(c.tarifa.min, 2)} €/min)
                                </p>
                              )}
                              {simPronto && !custoC && c.tarifa && cartaoEV === CARTAO_SEM && !ePrecoCompleto(c.tarifa) && est?.mins != null && (
                                <p className="text-[14px] text-[color:var(--pj-text-faint)]">Preço só com cartão</p>
                              )}
                              {simPronto && c.corrente === "DC" && carro.conectorDC !== c.tipo && (
                                <p className="text-[14px] text-[color:var(--pj-danger)] font-bold mt-0.5">Incompatível</p>
                              )}
                            </div>
                            <div className="text-right flex-shrink-0">
                              {c.total > 0 ? (
                                <>
                                  <p className={`text-[16px] font-bold ${livre ? "text-[color:var(--pj-brand-ink)]" : "text-[color:var(--pj-danger)]"}`}>
                                    {c.livres}/{c.total}
                                  </p>
                                  <p className="text-[14px] text-[color:var(--pj-text-faint)]">livres</p>
                                </>
                              ) : (
                                <span className={`text-[14px] font-bold ${livre ? "text-[color:var(--pj-brand-ink)]" : "text-[color:var(--pj-text-faint)]"}`}>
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
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[14px] font-bold bg-[color:var(--pj-subtle)] text-[color:var(--pj-text-muted)]">
                        {posto.tipo}
                      </span>
                      {posto.tarifa && (
                        <LinhaTarifa tarifa={posto.tarifa} className="mt-1" />
                      )}
                    </div>
                  ) : null}

                  <div className="flex" style={{ gap: 8 }}>
                    <button type="button" onClick={() => irPara(posto)} className="pj-tap press flex items-center justify-center" style={{ flex: 1, gap: 7, minHeight: 48, border: 0, borderRadius: 14, background: "var(--pj-brand)", color: "#fff", fontSize: 15, fontWeight: 700 }}><Navigation size={17} aria-hidden="true" /> Ir para lá</button>
                    <button type="button" aria-pressed={alertas.some(a => a.id === posto.id)} onClick={() => toggleAlerta(posto)} className="pj-tap press flex items-center justify-center" style={{ flex: 1, gap: 7, minHeight: 48, border: 0, borderRadius: 14, background: alertas.some(a => a.id === posto.id) ? "var(--pj-brand-wash)" : "var(--pj-subtle)", color: alertas.some(a => a.id === posto.id) ? "var(--pj-brand-ink)" : "var(--pj-text)", fontSize: 15, fontWeight: 700 }}><Bell size={17} aria-hidden="true" /> {alertas.some(a => a.id === posto.id) ? "A vigiar" : "Vigiar"}</button>
                  </div>
                </div>}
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
const TIPOS_AVISO = ["Gasóleo", "Gasolina 95", "GPL Auto"];
function SubAvisos() {
  const [avisos, setAvisos]         = useState([]);
  const [lido, setLido]             = useState(false);
  const [tipo, setTipo]             = useState("combustivel");
  const [combTipo, setCombTipo]     = useState("Gasóleo");
  const [precoAlvo, setPrecoAlvo]   = useState("");
  const [distAlvo, setDistAlvo]     = useState("5");
  const [criar, setCriar]           = useState(false);
  const [comb, setComb]             = useState(null); // preços de hoje, para o alvo não ser às cegas
  const [ev, setEv]                 = useState(null); // carregadores perto da pessoa (só com localização dada)

  useEffect(() => {
    let vivo = true;
    let guardados = [];
    try { guardados = JSON.parse(localStorage.getItem("poupeja_avisos") || "[]") || []; } catch (_) {}
    setAvisos(guardados);
    setCriar(!guardados.length);
    const t = lerTipoCombustivel("Gasóleo");
    if (TIPOS_AVISO.includes(t)) setCombTipo(t);
    setLido(true);
    fetch("/api/combustiveis").then(r => r.json()).then(j => vivo && setComb(j.dados || [])).catch(() => vivo && setComb([]));
    return () => { vivo = false; };
  }, []);

  // "Perto" é perto da pessoa. Sem localização não há resposta, e di-lo.
  const temEv = avisos.some(a => a.tipo !== "combustivel");
  function verCarregadores() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(p =>
      fetch(`/api/ev?lat=${p.coords.latitude}&lon=${p.coords.longitude}&raio=50`).then(r => r.json()).then(j => setEv(j.success ? j.postos || [] : [])).catch(() => setEv([])), () => {});
  }
  useEffect(() => {
    if (!temEv || ev) return;
    navigator.permissions?.query?.({ name: "geolocation" }).then(p => { if (p.state === "granted") verCarregadores(); }).catch(() => {});
  }, [temEv]); // eslint-disable-line react-hooks/exhaustive-deps

  const maisBaixo = (t) => (comb || []).filter(c => c.tipo === t).sort((x, y) => x.preco - y.preco)[0] || null;
  const hoje = maisBaixo(combTipo);
  const alvo = paraNumero(precoAlvo) || (hoje ? Math.max(0.3, Math.floor(hoje.preco * 100 - 2) / 100) : 0);

  function guardar(lista) {
    setAvisos(lista);
    try { localStorage.setItem("poupeja_avisos", JSON.stringify(lista)); } catch (_) {}
  }
  function adicionar() {
    const novo = tipo === "combustivel"
      ? { id: Date.now(), tipo: "combustivel", combTipo, precoAlvo: Math.round(alvo * 1000) / 1000 }
      : { id: Date.now(), tipo: "carregamento", distAlvo: Math.min(50, Math.max(1, Math.round(paraNumero(distAlvo) || 5))) };
    guardar([novo, ...avisos]);
    setCriar(false);
    if (novo.tipo !== "combustivel" && !ev) verCarregadores();
  }

  /* { feito, texto, falta } — quanto falta para o preço que a pessoa pediu. */
  function estadoDe(a) {
    if (a.tipo === "combustivel") {
      const m = maisBaixo(a.combTipo);
      if (!m || a.precoAlvo == null) return { feito: false, texto: comb ? "Sem preços agora" : "A ver o preço de hoje…" };
      const falta = m.preco - a.precoAlvo;
      return falta <= 0.0005 ? { feito: true, texto: `${eur(m.preco, 3)} € no ${m.posto}` } : { feito: false, texto: `Hoje a ${eur(m.preco, 3)} €. Faltam ${eur(falta * 100, 1)} cêntimos` };
    }
    if (!ev) return { feito: false, texto: "Falta a tua localização", pedir: true };
    const n = ev.filter(p => p.estado === "disponível" && parseFloat(p.distancia || 99) <= a.distAlvo).length;
    return n ? { feito: true, texto: `${n} ${n === 1 ? "posto livre" : "postos livres"} agora` } : { feito: false, texto: "Nenhum livre neste momento" };
  }
  const estados = avisos.map(a => ({ a, e: estadoDe(a) }));

  return (
    <div className="mx-4">
      {lido && !avisos.length && <p style={{ margin: "0 0 4px", fontSize: 17, lineHeight: 1.45, color: "var(--pj-text)" }}>Escolhe um preço. Vemos se já lá chegou sempre que abres o PoupeJá.</p>}
      {/* pages/api/cron-avisos.js: só combustível, e só a quem tem conta e push ligado. */}
      {lido && <p style={{ margin: avisos.length ? 0 : "8px 0 0", fontSize: 15, lineHeight: 1.45, color: "var(--pj-text-muted)" }}>Com conta e notificações ligadas, o do combustível também te chega ao telemóvel. O dos carregadores vê-se só aqui.</p>}

      {avisos.length > 0 && (
        <ul style={{ listStyle: "none", margin: "14px 0 0", padding: 0 }}>
          {estados.map(({ a, e }) => {
            const Icone = a.tipo === "combustivel" ? Fuel : Battery;
            return (
              <li key={a.id} className="flex items-center" style={{ gap: 12, minHeight: 80, padding: "10px 6px 10px 14px", marginBottom: 10, borderRadius: 20, background: e.feito ? "var(--pj-brand-wash)" : "var(--pj-card)", border: `1px solid ${e.feito ? "transparent" : "var(--pj-border)"}` }}>
                {e.feito
                  ? <span className="pj-visto flex items-center justify-center" style={{ width: 40, height: 40, flex: "none", borderRadius: 20, background: "var(--pj-brand)", color: "#fff" }}><Check size={22} strokeWidth={3} aria-hidden="true" /></span>
                  : <span className="flex items-center justify-center" style={{ width: 40, height: 40, flex: "none", color: "var(--pj-brand-ink)" }}><Icone size={25} strokeWidth={1.8} aria-hidden="true" /></span>}
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 17, fontWeight: 700, lineHeight: 1.25, color: "var(--pj-text)" }}>{a.tipo === "combustivel" ? `${a.combTipo} até ${a.precoAlvo != null ? eur(a.precoAlvo, 3) : "—"} €` : `Carregador livre até ${a.distAlvo} km`}</span>
                  <span style={{ display: "block", marginTop: 2, fontSize: 14, lineHeight: 1.35, color: e.feito ? "var(--pj-brand-ink)" : "var(--pj-text-muted)", fontWeight: e.feito ? 700 : 400 }}>{e.texto}</span>
                  {e.pedir && <button type="button" onClick={verCarregadores} className="pj-tap" style={{ minHeight: 44, padding: 0, border: 0, background: "none", fontSize: 15, fontWeight: 700, color: "var(--pj-brand-ink)" }}>Usar a minha localização</button>}
                </span>
                <button type="button" aria-label="Apagar aviso" onClick={() => guardar(avisos.filter(x => x.id !== a.id))} className="pj-tap press flex items-center justify-center" style={{ width: 44, height: 44, flex: "none", border: 0, background: "none", color: "var(--pj-text-muted)" }}><Trash2 size={18} /></button>
              </li>
            );
          })}
        </ul>
      )}

      {lido && !criar && <BotaoPrincipal onClick={() => setCriar(true)} style={{ marginTop: 6 }}><Plus size={19} aria-hidden="true" /> Novo aviso</BotaoPrincipal>}

      {criar && (
        <div className="anim-up flex flex-col" style={{ gap: 22, marginTop: 20 }}>
          <Opcoes rotulo="O que queres vigiar?" opcoes={[["combustivel", "Preço do combustível"], ["carregamento", "Carregador livre"]]} valor={tipo} onChange={setTipo} />
          {tipo === "combustivel" ? (
            <>
              <Opcoes rotulo="Qual?" opcoes={TIPOS_AVISO.map(t => [t, t])} valor={combTipo} onChange={(t) => { setCombTipo(t); setPrecoAlvo(""); }} />
              {comb && !hoje ? <p style={{ margin: 0, fontSize: 15, color: "var(--pj-text-muted)" }}>Sem preços de {combTipo} neste momento. Tenta mais tarde.</p> : (
                <Deslizar rotulo="Avisa-me quando baixar para" valor={precoAlvo || (alvo ? alvo.toFixed(2).replace(".", ",") : "")} onChange={setPrecoAlvo} min={hoje ? Math.max(0.2, Math.floor(hoje.preco * 100 - 25) / 100) : 1} max={hoje ? Math.ceil(hoje.preco * 100 + 10) / 100 : 2} passo={0.01}
                  ajuda={hoje ? `Hoje o mais barato do país está a ${eur(hoje.preco, 3)} €, no ${hoje.posto}.` : "A ver o preço de hoje…"} />
              )}
            </>
          ) : <Deslizar rotulo="Até que distância de ti?" valor={distAlvo} onChange={setDistAlvo} min={1} max={50} sufixo="km" />}
          <div className="flex flex-col" style={{ gap: 6 }}>
            <BotaoPrincipal onClick={adicionar} disabled={tipo === "combustivel" && !(alvo > 0)}>Criar aviso</BotaoPrincipal>
            {avisos.length > 0 && <button type="button" onClick={() => setCriar(false)} className="pj-tap" style={{ minHeight: 46, border: 0, background: "none", fontSize: 16, fontWeight: 600, color: "var(--pj-text-muted)" }}>Cancelar</button>}
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══ Root ═══ */
export default function SecaoMobilidade() {
  const [sub, setSub] = useState("combustiveis");
  return (
    <div className="pb-28 pt-4">
      <Separadores
        valor={sub}
        onChange={setSub}
        style={{ marginTop: 0 }}
        opcoes={[
          { id: "combustiveis", icon: Fuel,    label: "Combustíveis" },
          { id: "ev",           icon: Battery, label: "Elétrico" },
          { id: "avisos",       icon: Bell,    label: "Avisos" },
        ]}
      />
      {sub === "combustiveis" && <SubCombustiveis />}
      {sub === "ev"           && <SubPostosEV />}
      {sub === "avisos"       && <SubAvisos />}
    </div>
  );
}
