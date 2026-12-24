import { useState, useMemo } from "react";
import dynamic from "next/dynamic";
import { Landmark, ExternalLink, ChevronDown, Zap, Bus, Home, Users, GraduationCap, Heart, Briefcase, Search, CalendarClock, Calculator, ChevronRight } from "lucide-react";
import ValorVivo from "./ValorVivo";
import { Painel, NUMERO_PAINEL, Separadores } from "./UiSimples";
import dadosRaw from "./public/apoios.json";
import FonteOficial from "./FonteOficial";
import { dominioDe } from "./lib/fontes";

// Prazos do Estado (IRS, IMI, abono…) — carregado só quando o separador abre
const PrazosEstado = dynamic(() => import("./PrazosEstado"), {
  loading: () => <div className="mx-4 mt-4 h-40 rounded-2xl animate-pulse" style={{ background: "var(--pj-subtle)" }} />,
});

const ICONES_CAT = {
  energia:     Zap,
  transportes: Bus,
  habitacao:   Home,
  familia:     Users,
  jovens:      GraduationCap,
  saude:       Heart,
  emprego:     Briefcase,
};

/*
 * "Como é a tua vida?": em vez de percorrer 18 apoios, a pessoa toca no que
 * é o caso dela e fica com os que lhe podem servir. É uma triagem, não uma
 * decisão: as regras completas estão em cada apoio e no site oficial. Um id
 * que saia do ficheiro deixa só de aparecer (tests/apoiosSituacoes).
 */
const LS_SITUACOES = "poupeja_apoios_situacoes";
export const SITUACOES = [
  { id: "ate35",    nome: "Tenho até 35 anos",     apoios: ["irs-jovem", "imt-isenção-jovem", "porta-65-jovem", "passe-sub23"] },
  { id: "estudar",  nome: "Estou a estudar",       apoios: ["bolsa-acao-social", "passe-sub23"] },
  { id: "filhos",   nome: "Tenho filhos",          apoios: ["abono-familia", "passe-sub23", "isencao-taxas-moderadoras"] },
  { id: "mais65",   nome: "Tenho 65 anos ou mais", apoios: ["passe-senior", "csi"] },
  { id: "pouco",    nome: "Ganho pouco",           apoios: ["tarifa-social-eletricidade", "tarifa-social-gas", "rsi", "prestacao-social-unica", "isencao-taxas-moderadoras", "apoio-carro-eletrico"] },
  { id: "semtrab",  nome: "Fiquei sem trabalho",   apoios: ["subsidio-desemprego", "tarifa-social-eletricidade", "tarifa-social-gas"] },
  { id: "doente",   nome: "Estou de baixa",        apoios: ["subsidio-doenca"] },
  { id: "transp",   nome: "Ando de transportes",   apoios: ["passe-intermodal", "passe-sub23", "passe-senior"] },
  { id: "obras",    nome: "Obras ou carro elétrico", apoios: ["apoios-eficiencia-energetica", "apoio-carro-eletrico"] },
];
/* "20€/mês" no ficheiro, "20 €/mês" no ecrã. */
const comEspaco = (t) => String(t).replace(/(\d)€/g, "$1 €");

function Apoio({ apoio, aberto, onAbrir }) {
  const Ico = ICONES_CAT[apoio.categoria] || Landmark;
  const TIT = { margin: "18px 0 8px", fontSize: 16, fontWeight: 700, color: "var(--pj-text)" };
  return (
    <li style={{ marginBottom: 10, borderRadius: 20, background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}>
      <button type="button" aria-expanded={aberto} onClick={onAbrir} className="pj-tap flex items-start w-full text-left" style={{ gap: 13, padding: 16, border: 0, background: "none" }}>
        <Ico size={24} strokeWidth={1.8} aria-hidden="true" style={{ flex: "none", marginTop: 1, color: "var(--pj-brand-ink)" }} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 17, fontWeight: 700, lineHeight: 1.25, color: "var(--pj-text)" }}>{comEspaco(apoio.titulo)}</span>
          <span style={{ display: "block", marginTop: 4, fontSize: 15, fontWeight: 600, lineHeight: 1.35, color: "var(--pj-brand-ink)" }}>{comEspaco(apoio.valor)}</span>
        </span>
        <ChevronDown size={20} aria-hidden="true" style={{ flex: "none", marginTop: 2, color: "var(--pj-text-faint)", transform: aberto ? "rotate(180deg)" : "none", transition: "transform 200ms ease" }} />
      </button>
      {aberto && (
        <div className="anim-up" style={{ padding: "0 16px 18px", fontSize: 16, lineHeight: 1.5, color: "var(--pj-text-muted)" }}>
          <p style={{ margin: 0 }}>{comEspaco(apoio.descricao)}</p>
          <p style={TIT}>Quem pode pedir</p>
          <ul style={{ margin: 0, paddingLeft: 20, listStyle: "disc" }}>{apoio.quemPode.map((r, i) => <li key={i} style={{ marginBottom: 5 }}>{comEspaco(r)}</li>)}</ul>
          <p style={TIT}>Como se pede</p>
          <p style={{ margin: 0 }}>{comEspaco(apoio.comoRequerer)}</p>
          <a href={apoio.link} target="_blank" rel="noopener noreferrer" className="pj-tap press flex items-center justify-center no-underline" style={{ gap: 8, minHeight: 52, marginTop: 18, borderRadius: 16, background: "var(--pj-brand)", color: "#fff", fontSize: 16, fontWeight: 700 }}>Ver no site oficial <ExternalLink size={17} aria-hidden="true" /></a>
        </div>
      )}
      {/* A fonte fica sempre à vista, não só quando o cartão abre. */}
      {apoio.link && <FonteOficial fontes={{ curto: dominioDe(apoio.link), href: apoio.link }} className="pb-3" style={{ marginTop: aberto ? 0 : -8, paddingLeft: 53, paddingRight: 16 }} />}
    </li>
  );
}

function ApoiosLista() {
  const apoios = dadosRaw.apoios;
  const [situacoes, setSituacoes] = useState(() => {
    try { const g = JSON.parse(localStorage.getItem(LS_SITUACOES) || "[]"); return Array.isArray(g) ? g.filter((x) => SITUACOES.some((s) => s.id === x)) : []; } catch { return []; }
  });
  const [pesquisa, setPesquisa] = useState("");
  const [aberto, setAberto] = useState(null);

  function alternar(id) {
    const nova = situacoes.includes(id) ? situacoes.filter((x) => x !== id) : [...situacoes, id];
    setSituacoes(nova);
    setAberto(null);
    try { localStorage.setItem(LS_SITUACOES, JSON.stringify(nova)); } catch {}
  }

  const filtrados = useMemo(() => {
    const q = pesquisa.trim().toLowerCase();
    if (q) return apoios.filter((a) => [a.titulo, a.descricao, ...a.quemPode].some((t) => t.toLowerCase().includes(q)));
    if (!situacoes.length) return apoios;
    const ids = new Set(SITUACOES.filter((s) => situacoes.includes(s.id)).flatMap((s) => s.apoios));
    return apoios.filter((a) => ids.has(a.id));
  }, [situacoes, pesquisa, apoios]);
  const escolheu = situacoes.length > 0;

  return (
    <div className="pb-28 px-4">
      <Painel>
        <p className="font-display" style={{ margin: 0, fontSize: 28, fontWeight: 600, lineHeight: 1.1, letterSpacing: "-0.025em" }}>A que apoios podes ter direito?</p>
        <div className="flex flex-wrap" role="group" aria-label="A tua situação" style={{ gap: 8, marginTop: 16 }}>
          {SITUACOES.map((s) => {
            const sim = situacoes.includes(s.id);
            return <button key={s.id} type="button" aria-pressed={sim} onClick={() => alternar(s.id)} className="pj-tap press" style={{ minHeight: 46, padding: "0 14px", borderRadius: 23, border: `1.5px solid ${sim ? "#fff" : "rgba(255,255,255,0.42)"}`, background: sim ? "#fff" : "transparent", color: sim ? "#084c39" : "#fff", fontSize: 15, fontWeight: 600, transition: "background-color 180ms ease, color 180ms ease" }}>{s.nome}</button>;
          })}
        </div>
        <p aria-live="polite" className="flex items-baseline" style={{ gap: 10, margin: "20px 0 0" }}>
          <span className="font-display pj-num" style={{ ...NUMERO_PAINEL, color: escolheu && !pesquisa.trim() ? "var(--pj-acao)" : "#fff" }}><ValorVivo v={filtrados.length} casas={0} /></span>
          <span style={{ fontSize: 16, lineHeight: 1.3, color: "#dcebe4" }}>{pesquisa.trim() ? "com o que escreveste" : escolheu ? (filtrados.length === 1 ? "pode servir-te" : "podem servir-te") : "apoios oficiais. Toca no que é o teu caso."}</span>
        </p>
      </Painel>

      <label className="flex items-center" style={{ gap: 10, minHeight: 54, margin: "14px 0", padding: "0 16px", borderRadius: 16, background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}>
        <Search size={19} aria-hidden="true" style={{ flex: "none", color: "var(--pj-text-muted)" }} />
        <input type="search" value={pesquisa} onChange={(e) => { setPesquisa(e.target.value); setAberto(null); }} placeholder="Procurar um apoio" aria-label="Procurar um apoio" className="pj-limpo" style={{ flex: 1, minWidth: 0, border: 0, outline: "none", background: "transparent", fontSize: 17, color: "var(--pj-text)" }} />
      </label>

      {filtrados.length === 0
        ? <p style={{ padding: "18px 8px", fontSize: 16, textAlign: "center", color: "var(--pj-text-muted)" }}>Não encontrámos esse apoio. Tenta outra palavra.</p>
        : <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>{filtrados.map((a) => <Apoio key={a.id} apoio={a} aberto={aberto === a.id} onAbrir={() => setAberto(aberto === a.id ? null : a.id)} />)}</ul>}

      {/* Uma entrada só para as páginas de /ferramentas. */}
      <a href="/ferramentas" className="pj-tap press flex items-center no-underline" style={{ gap: 14, minHeight: 74, marginTop: 18, padding: "12px 16px", borderRadius: 20, background: "var(--pj-brand-wash)", color: "var(--pj-text)" }}>
        <Calculator size={25} strokeWidth={1.8} aria-hidden="true" style={{ flex: "none", color: "var(--pj-brand-ink)" }} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 17, fontWeight: 700 }}>Faz as contas</span>
          <span style={{ display: "block", fontSize: 14, lineHeight: 1.4, color: "var(--pj-text-muted)" }}>Salário líquido, abono, desemprego, tarifa social</span>
        </span>
        <ChevronRight size={20} aria-hidden="true" style={{ flex: "none", color: "var(--pj-brand-ink)" }} />
      </a>

      <div style={{ marginTop: 24 }}>
        <FonteOficial fontes={["gov", "segsocial", "erse"]} prefixo="Informação baseada em fontes oficiais" className="text-center" />
        <p style={{ margin: "6px 0 0", fontSize: 14, lineHeight: 1.5, textAlign: "center", color: "var(--pj-text-muted)" }}>
          O PoupeJá é independente e não é um serviço do Estado. Confirma sempre no site oficial. Atualizado a {dadosRaw.atualizado.split("-").reverse().join("/")}.{" "}
          <a href="/fontes" style={{ color: "var(--pj-brand-ink)", fontWeight: 600, textDecoration: "underline" }}>Todas as fontes</a>
        </p>
      </div>
    </div>
  );
}

/* ═══ Apoios + Prazos, no mesmo separador ═══ */
export default function SecaoApoios({ inicioAba = "apoios" }) {
  const [sub, setSub] = useState(inicioAba);
  return (
    <div>
      <Separadores valor={sub} onChange={setSub} opcoes={[
        { id: "apoios", icon: Landmark, label: "Apoios" },
        { id: "prazos", icon: CalendarClock, label: "Prazos" },
      ]} />
      {sub === "apoios" && <ApoiosLista />}
      {sub === "prazos" && <PrazosEstado />}
    </div>
  );
}
