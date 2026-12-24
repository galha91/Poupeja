import { useState, useEffect, useRef, useMemo } from "react";
import { Search, ExternalLink, Plus, Check, RefreshCw, ChevronDown, Info, ScanBarcode, Share2, ShoppingCart, ChevronRight, Bell, BellRing } from "lucide-react";
import dynamic from "next/dynamic";
import { createPortal } from "react-dom";
import { lerResumo } from "./lib/resumoLista";
import { corrigir, alternativas } from "./lib/corrigirPesquisa";
import LogoLoja from "./LogoLoja";
import ValorVivo from "./ValorVivo";
import LogoMini from "./LogoMini";
import CorridaLojas from "./CorridaLojas";
import { Opcoes } from "./PecasSimulador";
import { eur } from "./lib/formato";
import { evento } from "./lib/analytics";
import { valorComparacao, melhoresPorLoja, termoDePesquisa, eGenerico, opcoesGenerico } from "./lib/comparacao";
import CompararLista from "./CompararLista";
import { LinhaHistorico, CriarAlerta, ListaAlertas, alertaDe, AvisarQuandoHouver } from "./AlertasPreco";
import { partilharComparacao } from "./lib/partilhar";
import { ITENS, CATEGORIAS as CATS_CATALOGO, itemPorNome } from "./data/catalogo-lista";
import { QUANTIDADES, QUANTIDADE_PADRAO, custoParaQuantidade, comparaPorQuantidade, detalheQuantidade, textoPeso } from "./lib/quantidadeFresca";

// Direto dos dados (sem a pesquisa tolerante da lista): é o que este ecrã precisa.
const NOME_CATEGORIA = Object.fromEntries(CATS_CATALOGO.map((c) => [c.id, c.nome]));
import { NotaCobertura } from "./Cobertura";
import { N_COMPARADAS } from "./lib/cobertura";

// A câmara e o leitor só se descarregam quando alguém toca no botão.
const LeitorCodigoBarras = dynamic(() => import("./LeitorCodigoBarras"), { ssr: false });

/*
 * "Onde está mais barato?" — escreve-se o artigo, a app pergunta aos
 * supermercados e mostra o mais barato por kg / L / unidade.
 *
 * A comparação é SEMPRE pelo preço por unidade: 3 kg a 2,97 € ganha a
 * 1 kg a 1,49 €, e é isso que interessa a quem vai comprar.
 */

const LS_RECENTES = "poupeja_pesquisas_precos";
const LS_LISTA = "poupeja_lista_compras";
const LS_QTD = "poupeja_qtd_fresca";
const SUGESTOES = ["laranjas", "leite meio gordo", "ovos", "arroz agulha", "azeite", "bananas", "frango", "café moído"];
// Os exemplos que abrem o Mercado a quem chega (um por dia, à vez): artigos
// que toda a gente compra e que existem nas cadeias comparadas.
const EXEMPLOS = ["leite meio gordo", "ovos", "azeite", "arroz agulha"];
// Nota ao lado do nome da loja, onde o preço não é o da loja online.
const NOTA_LOJA = { lidl: "só promoções em loja", aldi: "preço de loja", mercadona: "preço de talão" };
// Cadeias só com talões: sem preço para este artigo, não aparecem ("Não tem este artigo" seria falso).
const SO_TALAO = new Set(["mercadona"]);

const normalizar = (q) => String(q || "").toLowerCase().replace(/\s+/g, " ").trim().slice(0, 60);
const semAcentos = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Sugestões enquanto se escreve: o catálogo da lista de compras (~250
// artigos com nomes que as lojas reconhecem). Primeiro os que começam
// pelo que se escreveu, depois os que o contêm.
// O termo de pesquisa de cada artigo do catálogo (o que as lojas reconhecem).
const CATALOGO = [...new Set(ITENS.map((i) => i.q))].filter(Boolean);
function sugerir(texto) {
  const t = semAcentos(texto.trim());
  if (t.length < 2) return [];
  const comeca = CATALOGO.filter((n) => semAcentos(n).startsWith(t));
  const contem = CATALOGO.filter((n) => !semAcentos(n).startsWith(t) && semAcentos(n).includes(t));
  return [...comeca, ...contem].slice(0, 6);
}

function lerListaPendente() {
  try { return JSON.parse(localStorage.getItem(LS_LISTA) || "[]").filter((i) => !i.feito && i.nome); } catch { return []; }
}

function lerRecentes() {
  try { return JSON.parse(localStorage.getItem(LS_RECENTES) || "[]"); } catch { return []; }
}
function guardarRecente(q) {
  try {
    const l = [q, ...lerRecentes().filter((x) => x !== q)].slice(0, 6);
    localStorage.setItem(LS_RECENTES, JSON.stringify(l));
    return l;
  } catch { return []; }
}

/* A lista de compras vive no localStorage (ver SecaoListaCompras). */
/*
 * Com `produto`, o artigo fica com esse produto escolhido (loja + id) e
 * com o termo da pesquisa onde ele apareceu, para a comparação da lista o
 * voltar a encontrar.
 */
function juntarALista(nome, produto = null, q = null, kg = null) {
  try {
    const itens = JSON.parse(localStorage.getItem(LS_LISTA) || "[]");
    const escolha = produto?.id ? { escolha: { loja: produto.loja, id: String(produto.id), nome: produto.nome }, ...(q ? { q } : {}) } : {};
    const existe = itens.find((i) => i.nome.toLowerCase() === nome.toLowerCase() && !i.feito);
    const novos = existe
      ? itens.map((i) => (i === existe ? { ...i, ...(produto ? escolha : kg ? { kg } : { qty: (i.qty || 1) + 1 }) } : i))
      : [{ id: Date.now() + Math.random(), nome: itemPorNome(nome)?.nome || nome, emoji: "", categoria: NOME_CATEGORIA[itemPorNome(nome)?.cat] || "", qty: 1, feito: false, ...(itemPorNome(nome) ? { q: itemPorNome(nome).q } : {}), ...(kg ? { kg } : {}), ...escolha }, ...itens];
    localStorage.setItem(LS_LISTA, JSON.stringify(novos));
    return true;
  } catch { return false; }
}

/*
 * O número que interessa a quem compra, conforme o produto:
 * - ervas frescas (modo "embalagem"): o preço do molho, com o €/kg ao lado;
 * - vendido ao peso: o preço do kg — é o que está na etiqueta da loja;
 * - o resto: o preço por kg / L / ovo / rolo / lavagem, com o da embalagem ao lado.
 * A comparação usa sempre o mesmo número que aparece em grande.
 */

function comoMostrar(p, modo, kg = null) {
  const porUnid = `${eur(p.precoUnidade, 2)} €/${p.nomeUnidade || p.unidade}`;
  // Fruta e legumes: o que se paga pela quantidade escolhida (embalagens inteiras).
  if (kg && modo !== "embalagem" && p.unidade === "kg") {
    return { valor: custoParaQuantidade(p, kg).custo, sufixo: "", detalhe: `${detalheQuantidade(p, kg)} · ${eur(p.precoUnidade, 2)} €/kg` };
  }
  if (modo === "embalagem") {
    return { valor: p.preco, sufixo: "", detalhe: [p.quantidade, porUnid].filter(Boolean).join(" · ") };
  }
  if (p.aoPeso) {
    return { valor: p.precoUnidade, sufixo: "/kg", detalhe: p.precoPeca ? `Ao peso · ≈ ${eur(p.precoPeca, 2)} € cada` : "Vendido ao peso" };
  }
  const embalagem = p.precoUnidade !== p.preco ? `${eur(p.preco, 2)} €` : null;
  return { valor: p.precoUnidade, sufixo: `/${p.nomeUnidade || p.unidade}`, detalhe: [embalagem, p.quantidade].filter(Boolean).join(" · ") };
}

function textoPreco(p, modo, kg = null) {
  const m = comoMostrar(p, modo, kg);
  return `${eur(m.valor, 2)} €${m.sufixo}`;
}

function descontoPct(p) {
  if (!p.precoAntigo || p.precoAntigo <= p.preco) return null;
  return Math.round((1 - p.preco / p.precoAntigo) * 100);
}

function tempoDesde(iso) {
  if (!iso) return "";
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 2) return "agora mesmo";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  return `há ${h} h`;
}

/* ── Peças ── */

/* A foto vem do site da loja; se não carregar, fica o logótipo da loja. */
function Foto({ p, size, radius }) {
  const [falhou, setFalhou] = useState(false);
  if (!p.imagem || falhou) return <LogoLoja loja={p.lojaNome} size={size} radius={radius} />;
  return (
    <img src={p.imagem} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFalhou(true)}
      style={{ width: size, height: size, objectFit: "contain", borderRadius: radius, background: "#fff", flexShrink: 0 }} />
  );
}

function Etiqueta({ children, tom = "brand" }) {
  const cores = {
    brand: { bg: "var(--pj-brand-wash)", fg: "var(--pj-brand-ink)" },
    promo: { bg: "var(--pj-danger-wash)", fg: "var(--pj-danger-strong)" },
    loja: { bg: "var(--pj-warn-wash)", fg: "var(--pj-warn)" },
  }[tom];
  return (
    <span style={{ display: "inline-block", fontSize: 12.5, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: cores.bg, color: cores.fg, whiteSpace: "nowrap" }}>
      {children}
    </span>
  );
}

/*
 * Aviso de embalagem (lib/reduflacao): "encolheu" quando o mesmo produto
 * passou a trazer menos e se paga mais por kg; "familia" quando a
 * embalagem grande sai mais cara ao kg do que a pequena.
 */
function textoAvisoEmbalagem(aviso, unidade) {
  if (!aviso) return null;
  const u = unidade || "unidade";
  if (aviso.tipo === "encolheu") {
    return {
      rotulo: "Embalagem encolheu",
      texto: `Era ${aviso.antes.qtd}, agora ${aviso.agora.qtd}. Pagas +${aviso.pct}% por ${u}.`,
    };
  }
  return {
    rotulo: "Grande não compensa",
    texto: `Esta embalagem sai ${aviso.pct}% mais cara por ${u} do que a de ${aviso.alternativa.qtd}.`,
  };
}

function AvisoEmbalagem({ p, grande = false }) {
  const a = textoAvisoEmbalagem(p.aviso, p.nomeUnidade || p.unidade);
  if (!a) return null;
  return (
    <span role="note" style={{ display: "block", marginTop: grande ? 10 : 5, padding: grande ? "8px 10px" : "5px 8px", borderRadius: 10, background: "var(--pj-warn-wash)", color: "var(--pj-warn)", fontSize: grande ? 15 : 14, lineHeight: 1.35 }}>
      <strong style={{ fontWeight: 700 }}>{a.rotulo}.</strong> {a.texto}
    </span>
  );
}

function Vencedor({ p, segundo, empatados = [], modo, kg = null, valorDe, onLista, naLista, q, historico, abrirAlerta = false }) {
  const [alertaAberto, setAlertaAberto] = useState(abrirAlerta);
  const [alerta, setAlerta] = useState(() => alertaDe(q));
  const [avisoAlerta, setAvisoAlerta] = useState("");
  const [avisoPartilha, setAvisoPartilha] = useState("");
  const v = valorComparacao(p, modo);
  const v2 = segundo ? valorComparacao(segundo, modo) : null;
  // Com quantidade escolhida, compara-se o que se paga; senão, o €/kg.
  const c = valorDe ? valorDe(p) : v;
  const c2 = segundo ? (valorDe ? valorDe(segundo) : v2) : null;
  const poupanca = segundo && (modo === "embalagem" || segundo.unidade === p.unidade) && c2 > c
    ? Math.round((1 - c / c2) * 100)
    : null;
  const m = comoMostrar(p, modo, kg);
  const desc = descontoPct(p);
  async function partilhar() {
    const lojas = empatados.length > 1 ? empatados.map((e) => e.lojaNome).join(" e no ") : p.lojaNome;
    const r = await partilharComparacao({ q, loja: lojas, preco: m.valor, sufixo: kg ? ` por ${textoPeso(kg)}` : m.sufixo });
    if (r === "copiado") { setAvisoPartilha("Link copiado. Cola-o numa conversa."); setTimeout(() => setAvisoPartilha(""), 4000); }
  }
  const claro = { background: "rgba(255,255,255,0.13)", color: "#fff", border: 0, borderRadius: 14, minHeight: 50 };
  const extra = p.aviso || historico?.minimo || alertaAberto || avisoAlerta || avisoPartilha;
  return (
    <div className="anim-up">
      <div className="pj-claro" style={{ borderRadius: 24, background: "#084c39", color: "#fff", padding: 18 }}>
        <div className="flex items-center" style={{ gap: 10 }}>
          <LogoMini loja={p.lojaNome} px={36} />
          <p style={{ fontSize: 16, lineHeight: 1.3, color: "#e3efe9" }}>
            {/* Mesmo preço em várias lojas: dizer isso, não coroar a primeira. */}
            {empatados.length > 1
              ? <>Mesmo preço no <strong style={{ color: "#fff" }}>{empatados.map((e) => e.lojaNome).join(", ").replace(/, ([^,]*)$/, " e no $1")}</strong></>
              : <>Mais barato no <strong style={{ color: "#fff" }}>{p.lojaNome}</strong></>}
          </p>
        </div>
        <div className="flex items-center" style={{ gap: 14, marginTop: 14 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p className="font-display pj-num" style={{ fontSize: "clamp(38px, 12vw, 50px)", fontWeight: 600, lineHeight: 1.05, letterSpacing: "-0.03em", whiteSpace: "nowrap" }}>
              <span aria-hidden="true"><ValorVivo v={m.valor} /> €</span><span className="sr-only">{eur(m.valor, 2)} €</span>
              <span style={{ fontSize: 17, fontWeight: 500, letterSpacing: 0 }}>{m.sufixo}{kg ? ` por ${textoPeso(kg)}` : ""}</span>
            </p>
            {m.detalhe && <p style={{ fontSize: 14, color: "#cfe3d9", marginTop: 3 }}>{m.detalhe}</p>}
          </div>
          <span className="flex items-center justify-center" style={{ width: 92, height: 92, flex: "none", borderRadius: 18, background: "#fff" }}><Foto p={p} size={78} radius={10} /></span>
        </div>
        <p style={{ fontSize: 16, fontWeight: 600, lineHeight: 1.35, marginTop: 12 }}>{p.nome}{p.marca && !semAcentos(p.nome).includes(semAcentos(p.marca)) ? <span style={{ fontWeight: 400, color: "#cfe3d9" }}> · {p.marca}</span> : null}</p>
        <div className="flex flex-wrap items-center" style={{ gap: 8, marginTop: 10 }}>
          {poupanca >= 3 && empatados.length <= 1 && (
            <span style={{ padding: "4px 11px", borderRadius: 10, background: "var(--pj-acao)", color: "var(--pj-acao-texto)", fontSize: 15, fontWeight: 700 }}>Menos {poupanca}% que no {segundo.lojaNome}</span>
          )}
          {[desc ? `−${desc}%` : null, p.promo, p.onde === "loja" ? `Na loja${p.periodo ? ` · ${p.periodo}` : ""}` : p.vistoEm ? `Preço de ${dataDiaMes(p.vistoEm)}` : null].filter(Boolean).map((t) => (
            <span key={t} style={{ padding: "4px 11px", borderRadius: 10, background: "rgba(255,255,255,0.13)", fontSize: 14, fontWeight: 600 }}>{t}</span>
          ))}
        </div>
        <div className="flex" style={{ gap: 8, marginTop: 16 }}>
          <button onClick={onLista} disabled={naLista} className="pj-tap press flex items-center justify-center" style={{ ...claro, flex: 1, gap: 7, fontSize: 16, fontWeight: 700, ...(naLista ? { background: "#fff", color: "#0b6b4f" } : { background: "var(--pj-acao)", color: "var(--pj-acao-texto)" }) }}>
            {naLista ? <><Check size={18} strokeWidth={2.6} aria-hidden /> Na lista</> : <><Plus size={18} strokeWidth={2.6} aria-hidden /> Juntar à lista</>}
          </button>
          <button onClick={() => { setAlertaAberto((x) => !x); setAvisoAlerta(""); }} aria-expanded={alertaAberto} aria-label={alerta ? "Alerta de preço ativo" : "Criar alerta de preço"} className="pj-tap press flex items-center justify-center" style={{ ...claro, width: 50, ...(alerta || alertaAberto ? { background: "#fff", color: "#0b6b4f" } : {}) }}>
            {alerta ? <BellRing size={19} /> : <Bell size={19} />}
          </button>
          <button onClick={partilhar} aria-label="Partilhar esta comparação" className="pj-tap press flex items-center justify-center" style={{ ...claro, width: 50 }}><Share2 size={19} /></button>
        </div>
        {p.url && (
          <a href={p.url} target="_blank" rel="noopener noreferrer" onClick={() => evento("comparar_abrir_loja", { loja: p.loja })}
            className="pj-tap no-underline flex items-center justify-center" style={{ gap: 7, minHeight: 46, marginTop: 4, marginBottom: -8, color: "#fff", fontSize: 15, fontWeight: 600 }}>
            Ver no {p.lojaNome} <ExternalLink size={16} aria-hidden />
          </a>
        )}
      </div>

      {extra && <div style={{ marginTop: 10, padding: "4px 16px 16px", borderRadius: 20, background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}>
        <AvisoEmbalagem p={p} grande />
        <LinhaHistorico historico={historico} valorAtual={v} unidade={modo === "embalagem" ? "embalagem" : p.nomeUnidade || p.unidade} />
        {avisoPartilha && <p role="status" style={{ fontSize: 15, color: "var(--pj-brand-ink)", fontWeight: 600, marginTop: 12 }}>{avisoPartilha}</p>}

        {alertaAberto && (
          <CriarAlerta
            q={q}
            valorAtual={v}
            unidade={modo === "embalagem" ? "embalagem" : p.nomeUnidade || p.unidade}
            modo={modo}
            onFechar={() => setAlertaAberto(false)}
            onGuardado={(novo, estadoPush) => {
              setAlerta(novo);
              setAlertaAberto(false);
              setAvisoAlerta(!novo ? "Alerta apagado."
                : estadoPush === "email" ? `Alerta criado. Mandamos um email quando baixar de ${eur(novo.alvo, 2)} €.`
                : estadoPush === "ativo" ? `Alerta criado. Avisamos quando baixar de ${eur(novo.alvo, 2)} €.`
                : "Alerta guardado — ativa as notificações para receberes o aviso.");
            }}
          />
        )}
        {avisoAlerta && !alertaAberto && (
          <p role="status" style={{ fontSize: 15, fontWeight: 600, color: "var(--pj-brand-ink)", marginTop: 12 }}>{avisoAlerta}</p>
        )}
      </div>}
    </div>
  );
}

/* Uma linha por supermercado: o melhor que cada um tem. É a resposta
   directa a "em que loja compro isto?". */
function PorLoja({ lojas, melhores, modo, empate = false, kg = null, valorDe }) {
  const de = (p) => (valorDe ? valorDe(p) : valorComparacao(p, modo));
  const linhas = lojas.map((l) => {
    const p = melhores[l.id];
    return {
      id: l.id, nome: l.nome, href: p?.url || null, valor: p ? de(p) : null, sufixo: p ? comoMostrar(p, modo, kg).sufixo : "",
      sub: !l.ok ? "Não respondeu agora" : !p ? (l.guardada ? "Sem preço recente" : "Não tem este artigo") : [p.vistoEm ? `preço de ${dataDiaMes(p.vistoEm)}` : NOTA_LOJA[l.id], p.nome, kg ? detalheQuantidade(p, kg) : p.aoPeso ? "ao peso" : p.quantidade].filter(Boolean).join(" · "),
    };
  }).sort((a, b) => (a.valor ?? Infinity) - (b.valor ?? Infinity));
  return (
    <div style={{ background: "var(--pj-card)", border: "1px solid var(--pj-border)", borderRadius: 22, padding: "8px 6px 4px" }}>
      <CorridaLojas linhas={linhas} empate={empate} />
    </div>
  );
}

const hojeIso = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Lisbon" });
const dataDiaMes = (iso) => iso.slice(8, 10) + "/" + iso.slice(5, 7);

function LinhaProduto({ p, primeira, modo, kg = null, onLista, naLista }) {
  const desc = descontoPct(p);
  return (
    <div className="flex items-center" style={{ borderTop: primeira ? "none" : "1px solid var(--pj-subtle)" }}>
    <a href={p.url || undefined} target="_blank" rel="noopener noreferrer"
      className="pj-tap no-underline flex items-center gap-3 flex-1 min-w-0"
      style={{ padding: "10px 4px 10px 14px" }}>
      <Foto p={p} size={52} radius={10} />
      <span className="min-w-0 flex-1">
        <span style={{ fontSize: 15.5, fontWeight: 600, color: "var(--pj-text)", lineHeight: 1.3, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>
          {p.nome}
        </span>
        <span className="flex flex-wrap items-center gap-1.5" style={{ fontSize: 14, color: "var(--pj-text-muted)", marginTop: 3 }}>
          <span><strong style={{ fontWeight: 600 }}>{p.lojaNome}</strong>{[p.marca !== p.lojaNome && p.marca, p.aoPeso ? "ao peso" : p.quantidade].filter(Boolean).map((t) => ` · ${t}`).join("")}</span>
          {desc ? <Etiqueta tom="promo">−{desc}%</Etiqueta> : null}
          {p.onde === "loja" ? <Etiqueta tom="loja">Na loja</Etiqueta> : null}
          {p.vistoEm ? <Etiqueta tom="loja">Preço de {dataDiaMes(p.vistoEm)}</Etiqueta> : null}
          {/* Não entra em "mais barato": diz-se porquê (ver valeHoje). */}
          {p.soComCartao ? <Etiqueta tom="loja">Só com Lidl Plus</Etiqueta>
            : p.validoDe && p.validoDe > hojeIso() ? <Etiqueta tom="loja">A partir de {dataDiaMes(p.validoDe)}</Etiqueta> : null}
        </span>
        <AvisoEmbalagem p={p} />
      </span>
      <span className="text-right flex-none">
        <span className="pj-num" style={{ display: "block", fontSize: 16.5, fontWeight: 700, color: "var(--pj-text)" }}>{textoPreco(p, modo, kg)}</span>
        <span className="pj-num" style={{ display: "block", fontSize: 13.5, color: "var(--pj-text-muted)", marginTop: 2 }}>
          {kg && modo !== "embalagem" && p.unidade === "kg" ? `${eur(p.precoUnidade, 2)} €/kg`
            : modo === "embalagem"
            ? `${eur(p.precoUnidade, 2)} €/${p.nomeUnidade || p.unidade}`
            : p.aoPeso ? (p.precoPeca ? `≈ ${eur(p.precoPeca, 2)} € cada` : "")
            : p.precoUnidade !== p.preco ? `${eur(p.preco, 2)} €` : ""}
        </span>
      </span>
    </a>
    {onLista && p.id && (
      <button onClick={() => onLista(p)} disabled={naLista} aria-label={naLista ? `${p.nome} está na lista` : `Pôr ${p.nome} na lista`}
        className="pj-tap flex items-center justify-center flex-none"
        style={{ width: 44, height: 44, margin: "0 10px 0 6px", borderRadius: 13, border: 0, background: naLista ? "var(--pj-brand-wash)" : "var(--pj-subtle)", color: naLista ? "var(--pj-brand-ink)" : "var(--pj-text-muted)" }}>
        {naLista ? <Check size={19} /> : <Plus size={19} />}
      </button>
    )}
    </div>
  );
}

/* A pesquisa é fruta ou legume do catálogo vendido ao kg? («maçãs», «maçã», «clementinas») */
const FRESCOS = new Set(ITENS.filter((i) => i.cat === "frutas-legumes" && i.un === "kg")
  .flatMap((i) => [i.nome, i.q, ...i.sin]).map((t) => semAcentos(String(t))));
const eFrutaLegume = (q) => FRESCOS.has(semAcentos(String(q || "").trim()));

/* «Quanto queres levar?» — 250 g a 2 kg. */
function EscolherQuantidade({ kg, onEscolher }) {
  return (
    <div>
      <Opcoes fila rotulo="Quanto queres levar?" opcoes={QUANTIDADES.map((v) => [v, textoPeso(v)])} valor={kg} onChange={onEscolher} />
      <p style={{ fontSize: 14, color: "var(--pj-text-muted)", marginTop: 8, lineHeight: 1.4 }}>Em saco ou caixa, contamos as embalagens inteiras que tens de levar.</p>
    </div>
  );
}

/* O que se vê antes de pesquisar: o que hoje está mais barato, e onde.
   Já vem com a página (lib/melhoresArtigos): não faz pedidos. */
function Montra({ artigos, onVer }) {
  return (
    <section>
      <h2 className="font-display" style={{ fontSize: 24, fontWeight: 600, letterSpacing: "-0.02em", color: "var(--pj-text)", marginBottom: 12 }}>Hoje compensa aqui</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 132px), 1fr))", gap: 10 }}>
        {artigos.map((a) => (
          <button key={a.nome} type="button" onClick={() => onVer(a)} className="pj-tap press text-left" style={{ padding: 14, borderRadius: 20, background: "var(--pj-card)", border: "1px solid var(--pj-border)", color: "var(--pj-text)" }}>
            <span className="flex items-center justify-between" style={{ gap: 8 }}>
              <LogoMini loja={a.ofertas[0].loja} px={34} />
              <span style={{ padding: "3px 9px", borderRadius: 9, background: "var(--pj-acao)", color: "var(--pj-acao-texto, #14231c)", fontSize: 14, fontWeight: 700 }}>−{a.menos}%</span>
            </span>
            <span className="block" style={{ fontSize: 16, fontWeight: 600, marginTop: 12, lineHeight: 1.25 }}>{a.nome}</span>
            <span className="block font-display pj-num" style={{ fontSize: 25, fontWeight: 600, letterSpacing: "-0.02em", color: "var(--pj-brand-ink)", marginTop: 3, whiteSpace: "nowrap" }}>
              {eur(a.ofertas[0].valor, 2)} €{a.unidade && a.unidade !== "un" ? <span style={{ fontSize: 14, letterSpacing: 0 }}>/{a.unidade}</span> : null}
            </span>
            <span className="block" style={{ fontSize: 14, color: "var(--pj-text-muted)", marginTop: 4, lineHeight: 1.35 }}>{a.ofertas[0].loja}, que no {a.ofertas[a.ofertas.length - 1].loja} são {eur(a.ofertas[a.ofertas.length - 1].valor, 2)} €</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/* As lojas a responder, uma a uma: percebe-se do que se está à espera. */
function Esqueleto() {
  return (
    <div aria-hidden="true" style={{ marginTop: 14, padding: "8px 16px", borderRadius: 22, background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}>
      {["Continente", "Pingo Doce", "Auchan", "Lidl", "Aldi"].map((l, i) => (
        <div key={l} className="flex items-center pj-espera" style={{ gap: 12, height: 60, animationDelay: `${i * 160}ms` }}>
          <LogoMini loja={l} px={38} />
          <span style={{ height: 12, width: `${62 - i * 7}%`, borderRadius: 6, background: "var(--pj-subtle)" }} />
        </div>
      ))}
    </div>
  );
}

/* ── Ecrã ── */

export default function SecaoComparar({ melhores = null }) {
  const [texto, setTexto] = useState("");
  const [verMesmoAssim, setVerMesmoAssim] = useState(false);
  const [pesquisa, setPesquisa] = useState("");
  const [dados, setDados] = useState(null);
  const [estado, setEstado] = useState("inicio"); // inicio | a-carregar | pronto | erro
  const [erro, setErro] = useState("");
  const [recentes, setRecentes] = useState([]);
  const [filtro, setFiltro] = useState(null); // id da loja ou null
  const [marca, setMarca] = useState("todas"); // todas | propria | outras
  // Fruta e legumes: quanto se quer levar (kg). Fica guardado para a próxima.
  const [kg, setKg] = useState(QUANTIDADE_PADRAO);
  useEffect(() => {
    try { const v = Number(localStorage.getItem(LS_QTD)); if (QUANTIDADES.includes(v)) setKg(v); } catch {}
  }, []);
  function escolherKg(v) {
    setKg(v);
    try { localStorage.setItem(LS_QTD, String(v)); } catch {}
    evento("comparar_quantidade", { kg: v });
  }
  const [verOutros, setVerOutros] = useState(false);
  const [naLista, setNaLista] = useState(false);
  const [produtosNaLista, setProdutosNaLista] = useState(() => new Set());
  // "+" num resultado: este produto, mesmo que não seja o mais barato.
  function produtoParaLista(p) {
    const nome = pesquisa.charAt(0).toUpperCase() + pesquisa.slice(1);
    if (!juntarALista(nome, p, pesquisa, vista?.kg)) return;
    setProdutosNaLista((s) => new Set(s).add(`${p.loja}|${p.id}`));
    setNaLista(true);
    juntou();
    evento("comparar_produto_para_lista", { loja: p.loja });
  }
  /*
   * 02/12/2026: 1 828 pesquisas e só 193 listas no último mês. Quem punha
   * um artigo na lista não via a lista em lado nenhum: tinha de ir ao
   * Início, encontrar o cartão e abri-la. Depois de juntar o primeiro,
   * fica uma barra em baixo com a lista e a loja mais barata (quando já
   * comparada); um toque abre-a, e lá compara-se sozinha.
   */
  const [barraLista, setBarraLista] = useState(null); // { n, resumo }
  function juntou() {
    const l = lerListaPendente();
    setListaCompras(l);
    setBarraLista({ n: l.length, resumo: lerResumo(l) });
  }
  function abrirLista() {
    evento("comparar_barra_lista", { artigos: barraLista?.n || 0 });
    window.dispatchEvent(new CustomEvent("poupeja:nav", { detail: "lista" }));
  }
  const [troca, setTroca] = useState(null); // { de, para, vazia } — o que se pesquisou de facto
  const [exemplo, setExemplo] = useState(false); // o resultado à vista é o exemplo do dia
  const [temCamara, setTemCamara] = useState(false);
  const [lerCodigo, setLerCodigo] = useState(false);
  const [lido, setLido] = useState(null); // { nome, codigo } do último código lido
  useEffect(() => { setTemCamara(!!navigator.mediaDevices?.getUserMedia); }, []);
  const pedido = useRef(0);

  const [listaCompras, setListaCompras] = useState([]);
  const [focado, setFocado] = useState(false);
  /*
   * Quem abre o Mercado pela primeira vez via uma caixa de pesquisa e um
   * ecrã vazio. Sem pesquisas anteriores, sem lista para comparar e sem
   * vir de um alerta, mostra-se já uma comparação feita — o exemplo do
   * dia. É o mesmo para toda a gente nesse dia, por isso sai da cache da
   * CDN e não pesa nos supermercados. Não conta como pesquisa da pessoa
   * (nem fica nos recentes, nem no evento comparar_pesquisa).
   */
  useEffect(() => {
    const rec = lerRecentes();
    const lista = lerListaPendente();
    setRecentes(rec);
    setListaCompras(lista);
    let vemDeAlerta = false;
    try { vemDeAlerta = new URLSearchParams(window.location.search).has("q"); } catch {}
    // Com a montra (preços que já vieram na página) não é preciso o exemplo.
    if (!melhores?.artigos?.length && !rec.length && lista.length < 2 && !vemDeAlerta) {
      const dia = Math.floor(Date.now() / 86400000);
      procurar(EXEMPLOS[dia % EXEMPLOS.length], { exemplo: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Aberto por uma notificação de alerta (/?atalho=mercados&q=azeite):
  // mostra logo essa pesquisa e limpa o q do endereço. Com &alerta=1 (o
  // "Avisa-me quando baixar" das páginas de preços) abre também o alerta.
  const [alertaDoLink, setAlertaDoLink] = useState("");
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const q = params.get("q");
      if (!q) return;
      if (params.get("alerta") === "1") setAlertaDoLink(normalizar(q));
      params.delete("q");
      params.delete("alerta");
      const resto = params.toString();
      window.history.replaceState({}, "", window.location.pathname + (resto ? `?${resto}` : ""));
      procurar(q);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Só a primeira vez: o Vencedor já abriu o alerta ao aparecer.
  useEffect(() => { if (estado === "pronto" && alertaDoLink) setAlertaDoLink(""); }, [estado, alertaDoLink]);
  const sugestoes = focado && normalizar(texto) !== pesquisa ? sugerir(texto) : [];

  async function procurar(termo, { exemplo: eExemplo = false } = {}) {
    const original = normalizar(termo);
    if (original.length < 2) return;
    // Erros conhecidos corrigidos antes de pesquisar ("azeite galo" → "gallo").
    const q = eExemplo ? original : corrigir(original);
    setTroca(q !== original ? { de: original, para: q } : null);
    // O exemplo não escreve na caixa: fica vazia, a convidar a pesquisar.
    if (!eExemplo) setTexto(q);
    setExemplo(eExemplo);
    setPesquisa(q);
    setEstado("a-carregar");
    setErro("");
    setFiltro(null);
    setVerOutros(false);
    setVerMesmoAssim(false);
    setNaLista(false);
    setProdutosNaLista(new Set());
    const n = ++pedido.current;
    evento(eExemplo ? "comparar_exemplo" : "comparar_pesquisa", { q });
    try {
      const r = await fetch(`/api/precos-supermercado?q=${encodeURIComponent(q)}`);
      const j = await r.json();
      if (n !== pedido.current) return; // chegou uma pesquisa mais recente
      // Sem lista de produtos não há nada para mostrar (e o ecrã partia ao tentar).
      if (!Array.isArray(j.produtos)) throw new Error(j.erro || "Não foi possível pesquisar agora.");
      // O exemplo só aparece se tiver resultados: um "Não encontrámos" no
      // ecrã de quem nada pesquisou parecia um erro da app.
      if (eExemplo && !j.produtos.length) throw new Error("exemplo vazio");
      // Vazia: tenta versões mais simples (sem tamanhos nem adjetivos; no
      // máximo 2 pedidos a mais) e diz o que mostrou em vez de "nada".
      let final = j, mostrada = q;
      if (!eExemplo && !j.produtos.length) {
        for (const alt of alternativas(q)) {
          const ja = await fetch(`/api/precos-supermercado?q=${encodeURIComponent(alt)}`).then((x) => x.json()).catch(() => null);
          if (n !== pedido.current) return;
          if (Array.isArray(ja?.produtos) && ja.produtos.length) { final = ja; mostrada = alt; break; }
        }
        if (mostrada !== q) {
          setPesquisa(mostrada);
          setTroca({ de: original, para: mostrada, vazia: true });
          evento("comparar_recuperada", { de: original, para: mostrada });
        } else {
          evento("comparar_sem_resultados", { q: original });
        }
      } else if (q !== original) {
        evento("comparar_corrigida", { de: original, para: q });
      }
      setDados(final);
      setEstado("pronto");
      if (!eExemplo) setRecentes(guardarRecente(mostrada));
    } catch (e) {
      if (n !== pedido.current) return;
      // Um exemplo que falha não vira um erro no ecrã de quem nada pediu.
      if (eExemplo) { setExemplo(false); setEstado("inicio"); return; }
      setErro(e.message || "Não foi possível pesquisar agora.");
      setEstado("erro");
    }
  }

  const vista = useMemo(() => {
    if (!dados) return null;
    // Não se compara €/kg com €/un; ao molho (ervas) compara-se a embalagem.
    // O filtro de marca vale para tudo — o "mais barato" passa a ser o mais
    // barato de marca própria (ou de outras marcas).
    const produtos = marca === "todas" ? dados.produtos
      : dados.produtos.filter((p) => (marca === "propria" ? p.marcaPropria : !p.marcaPropria));
    // Estrito: um produto só «parecido» nunca é coroado vencedor.
    let r = melhoresPorLoja({ ...dados, produtos }, undefined, { estrito: true });
    // Fruta e legumes ao kg: ganha quem cobra menos pela quantidade que se
    // quer levar (embalagens inteiras), não quem tem o €/kg mais baixo.
    const porQtd = comparaPorQuantidade({ modo: r.modo, unidade: r.unidade, produtos: r.principais, frutaLegume: eFrutaLegume(pesquisa) });
    const valorDe = porQtd ? (p) => custoParaQuantidade(p, kg).custo : (p) => valorComparacao(p, r.modo);
    if (porQtd) r = melhoresPorLoja({ ...dados, produtos }, undefined, { estrito: true, valor: valorDe });
    const { modo, principais, melhores, ranking } = r;
    const lista = filtro ? produtos.filter((p) => p.loja === filtro) : produtos;
    const minimo = ranking[0] ? valorDe(ranking[0]) : null;
    return {
      parecidos: ranking[0] ? [] : produtos.slice(0, 12),
      vencedor: ranking[0] || null,
      empatados: ranking.filter((p) => Math.abs(valorDe(p) - minimo) < 0.005),
      segundo: ranking.find((p) => p.loja !== ranking[0]?.loja) || null,
      melhores,
      modo,
      kg: porQtd ? kg : null,
      valorDe,
      min: minimo,
      principais: lista.filter((p) => (principais.length ? p.relevancia === 2 : true)),
      outros: principais.length ? lista.filter((p) => p.relevancia !== 2) : [],
    };
  }, [dados, filtro, marca, kg, pesquisa]);

  return (
    <div className="pb-6" style={{ background: "var(--pj-surface)", ...(barraLista ? { paddingBottom: 96 } : {}) }}>
      {barraLista && typeof document !== "undefined" && createPortal(
        <div className="pj-acao-lista fixed z-30 inset-x-0 pointer-events-none">
          <div className="max-w-md mx-auto px-4 pointer-events-auto">
            <button onClick={abrirLista} className="pj-tap press w-full text-left flex items-center"
              style={{ gap: 12, minHeight: 60, padding: "10px 16px", borderRadius: 16, border: 0, background: "var(--pj-brand)", color: "#fff", boxShadow: "0 10px 28px -12px rgba(11,107,79,0.6)" }}>
              <ShoppingCart size={19} aria-hidden className="flex-none" />
              <span className="flex-1 min-w-0">
                <span className="truncate" style={{ display: "block", fontSize: 15, fontWeight: 600 }}>
                  {barraLista.resumo ? `Mais barata no ${barraLista.resumo.nome} · ${eur(barraLista.resumo.total, 2)} €` : `Lista: ${barraLista.n} ${barraLista.n === 1 ? "artigo" : "artigos"}`}
                </span>
                <span style={{ display: "block", fontSize: 14, opacity: 0.9, marginTop: 1 }}>
                  {barraLista.n >= 2 ? "Ver a lista e onde fica mais barata" : "Pesquisa mais um artigo ou abre a lista"}
                </span>
              </span>
              <ChevronRight size={20} aria-hidden className="flex-none" />
            </button>
          </div>
        </div>,
        document.body,
      )}
      {/* Pesquisa */}
      <div className="mx-4 pj-claro" style={{ padding: "18px 18px 16px", borderRadius: 24, background: "#084c39", color: "#fff" }}>
        <h2 className="font-display" style={{ fontSize: 27, fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1.12 }}>Onde está mais barato?</h2>

        <form onSubmit={(e) => { e.preventDefault(); procurar(texto); }} style={{ marginTop: 14 }}>
          <label className="flex items-center gap-2" style={{ minWidth: 0, background: "#fff", borderRadius: 16, padding: "0 8px 0 14px", minHeight: 54 }}>
            <Search size={19} style={{ color: "#5c6b62", flexShrink: 0 }} />
            <input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onFocus={() => setFocado(true)}
              // Atraso: deixa o toque numa sugestão chegar antes de a lista fechar.
              onBlur={() => setTimeout(() => setFocado(false), 150)}
              placeholder="Laranjas, leite, azeite…"
              enterKeyHint="search"
              autoComplete="off"
              aria-label="Produto a comparar"
              style={{ flex: 1, minWidth: 0, background: "transparent", border: 0, outline: "none", fontSize: 17, padding: "13px 0" }}
              className="pj-pesquisa"
            />
            {/* Na loja: ler o código de barras em vez de escrever */}
            {temCamara && (
              <button type="button" onClick={() => { setLerCodigo(true); evento("codigo_barras", { acao: "abrir" }); }}
                aria-label="Ler código de barras" className="pj-tap flex items-center justify-center flex-none rounded-lg"
                style={{ width: 44, height: 44, color: "#0b6b4f", background: "transparent", border: 0 }}>
                <ScanBarcode size={23} />
              </button>
            )}
          </label>
{normalizar(texto).length >= 2 && normalizar(texto) !== pesquisa && (
            <button type="submit" disabled={estado === "a-carregar"} className="pj-tap press w-full" style={{ marginTop: 8, minHeight: 50, border: 0, borderRadius: 16, background: "var(--pj-acao)", color: "var(--pj-acao-texto)", fontSize: 17, fontWeight: 700 }}>
              Comparar
            </button>
          )}
        </form>

        {lerCodigo && (
          <LeitorCodigoBarras
            onFechar={() => setLerCodigo(false)}
            onNome={(nome, codigo) => { setLerCodigo(false); setLido({ nome, codigo }); procurar(nome); }}
          />
        )}
        {lido && lido.nome === pesquisa && (
          <p className="mt-2" style={{ fontSize: 14, color: "#cfe3d9" }}>
            Código {lido.codigo} · a comparar «{lido.nome}». Se não for bem isto, escreve o nome.
          </p>
        )}

        {sugestoes.length > 0 && (
          <div className="mt-2" role="listbox" style={{ background: "#fff", borderRadius: 16, overflow: "hidden" }}>
            {sugestoes.map((s, i) => (
              <button key={s} role="option" onMouseDown={(e) => e.preventDefault()} onClick={() => { setFocado(false); procurar(s); }}
                className="pj-tap w-full text-left flex items-center gap-2"
                style={{ minHeight: 48, padding: "0 16px", fontSize: 16, color: "#14231c", background: "transparent", border: 0, borderTop: i ? "1px solid #eeece4" : "none" }}>
                <Search size={16} style={{ color: "#5c6b62" }} /> {s}
              </button>
            ))}
          </div>
        )}

        <div className="flex overflow-x-auto no-scrollbar" style={{ gap: 8, margin: "12px -18px 0", padding: "0 18px" }}>
          {(recentes.length ? recentes : SUGESTOES).map((s) => (
            <button key={s} onClick={() => procurar(s)} aria-pressed={s === pesquisa} className="pj-tap press flex-none"
              style={{ minHeight: 44, padding: "0 15px", borderRadius: 13, border: 0, fontSize: 15, fontWeight: 600, background: s === pesquisa ? "#fff" : "rgba(255,255,255,0.13)", color: s === pesquisa ? "#084c39" : "#fff", transition: "background-color 180ms ease, color 180ms ease" }}>
              {s}
            </button>
          ))}
        </div>
      </div>

      {estado === "inicio" && (
        <div className="px-4 flex flex-col" style={{ gap: 28, marginTop: 16 }}>
          {listaCompras.length >= 2 ? <CompararLista itens={listaCompras} nota={false} />
            : (
              <button type="button" onClick={abrirLista} className="pj-tap press w-full text-left flex items-center" style={{ gap: 14, minHeight: 72, padding: "12px 16px", borderRadius: 20, background: "var(--pj-card)", border: "1px solid var(--pj-border)", color: "var(--pj-text)" }}>
                <span aria-hidden className="flex items-center justify-center flex-none" style={{ width: 44, height: 44, borderRadius: 14, background: "var(--pj-brand-wash)", color: "var(--pj-brand-ink)" }}><ShoppingCart size={21} /></span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span className="block" style={{ fontSize: 17, fontWeight: 600 }}>{listaCompras.length ? "A tua lista: 1 artigo" : "Faz a tua lista"}</span>
                  <span className="block" style={{ fontSize: 14, color: "var(--pj-text-muted)", marginTop: 1 }}>{listaCompras.length ? "Junta mais um e comparamos o total" : "Dizemos-te em que loja fica mais barata"}</span>
                </span>
                <ChevronRight size={20} aria-hidden style={{ flex: "none", color: "var(--pj-text-muted)" }} />
              </button>
            )}
          {melhores?.artigos?.length > 0 && <Montra artigos={melhores.artigos} onVer={(a) => { evento("comparar_montra", { q: a.q }); procurar(a.q); window.scrollTo({ top: 0, behavior: "smooth" }); }} />}
          <div className="empty:hidden"><ListaAlertas onAbrir={(q) => procurar(q)} /></div>
          {/* Discreto: uma linha; o pormenor abre ao tocar (lib/cobertura). */}
          <NotaCobertura />
        </div>
      )}

      {estado === "a-carregar" && (
        <div className="px-4" style={{ marginTop: 18 }}>
          <p role="status" style={{ fontSize: 16, fontWeight: 600, color: "var(--pj-text)" }}>A ver o preço de «{pesquisa}» em {N_COMPARADAS} supermercados…</p>
          <Esqueleto />
        </div>
      )}

      {estado === "erro" && (
        <div className="px-4 mt-5">
          <div style={{ background: "var(--pj-danger-wash)", border: "1px solid var(--pj-danger-border)", borderRadius: 16, padding: 16 }}>
            <p style={{ fontSize: 17, fontWeight: 600, color: "var(--pj-danger-strong)" }}>{erro}</p>
            <button onClick={() => procurar(pesquisa)} className="pj-tap press mt-3 flex items-center gap-1.5"
              style={{ fontSize: 15, fontWeight: 600, color: "var(--pj-danger-strong)", background: "transparent", border: 0, padding: 0 }}>
              <RefreshCw size={14} /> Tentar outra vez
            </button>
          </div>
        </div>
      )}

      {exemplo && estado === "pronto" && (
        <p className="px-4 mt-4" style={{ fontSize: 15, color: "var(--pj-text-muted)" }}>
          Exemplo de hoje: <strong style={{ color: "var(--pj-text-muted)", fontWeight: 600 }}>{pesquisa}</strong>. Escreve outro produto acima.
        </p>
      )}

      {/* O que se pesquisou de facto, quando não foi o que se escreveu. */}
      {estado === "pronto" && troca && !exemplo && (
        <p className="px-4 mt-3" role="status" style={{ fontSize: 15, color: "var(--pj-text-muted)", lineHeight: 1.45 }}>
          {troca.vazia
            ? <>Não havia «{troca.de}». Mostramos <b style={{ color: "var(--pj-text)" }}>«{troca.para}»</b>.</>
            : <>A mostrar <b style={{ color: "var(--pj-text)" }}>«{troca.para}»</b>.</>}{" "}
          <button type="button" onClick={() => { setTroca(null); setTexto(troca.de); }} className="pj-tap"
            style={{ background: "none", border: 0, padding: 0, fontSize: 15, fontWeight: 600, color: "var(--pj-brand-ink)", textDecoration: "underline" }}>
            Editar
          </button>
        </p>
      )}
      {estado === "pronto" && vista && dados.produtos.some((p) => p.marcaPropria) && dados.produtos.some((p) => !p.marcaPropria) && (
        <div className="px-4 mt-4">
          {/* Marca própria (a "marca branca") vs. as outras — muda também o vencedor. */}
          <div className="flex gap-1 p-1 rounded-xl" role="radiogroup" aria-label="Marca" style={{ background: "var(--pj-subtle)" }}>
            {[["todas", "Todas"], ["propria", "Marca própria"], ["outras", "Outras marcas"]].map(([id, rotulo]) => (
              <button key={id} role="radio" aria-checked={marca === id} onClick={() => { setMarca(id); evento("comparar_marca", { marca: id }); }}
                className="pj-tap press flex-1" style={{ minHeight: 44, borderRadius: 11, border: 0, fontSize: 14.5, fontWeight: 600,
                  background: marca === id ? "var(--pj-card)" : "transparent", color: marca === id ? "var(--pj-text)" : "var(--pj-text-muted)",
                  boxShadow: marca === id ? "0 1px 3px rgba(20,35,28,0.08)" : "none" }}>
                {rotulo}
              </button>
            ))}
          </div>
        </div>
      )}

      {estado === "pronto" && vista && eGenerico(pesquisa) && opcoesGenerico(pesquisa).length > 0 && !verMesmoAssim && (
        // Palavra geral («pão», «leite»): coroar um produto qualquer enganava. Primeiro pergunta-se qual.
        <div className="px-4 mt-5">
          <div style={{ background: "var(--pj-card)", border: "1px solid var(--pj-border)", borderRadius: 18, padding: 16 }}>
            <p style={{ fontSize: 17, fontWeight: 600, color: "var(--pj-text)" }}>«{pesquisa}» é muito geral. Qual?</p>
            <p style={{ fontSize: 15, color: "var(--pj-text-muted)", marginTop: 6, lineHeight: 1.5 }}>
              Escolhe uma opção para compararmos o mesmo produto em todas as lojas.
            </p>
            <div className="flex gap-2 flex-wrap" style={{ marginTop: 12 }}>
              {opcoesGenerico(pesquisa).map((o) => (
                <button key={o} onClick={() => procurar(o)} className="pj-tap press"
                  style={{ minHeight: 46, padding: "0 16px", borderRadius: 14, border: 0, background: "var(--pj-subtle)", fontSize: 16, fontWeight: 600, color: "var(--pj-text)" }}>
                  {o}
                </button>
              ))}
            </div>
            <button onClick={() => setVerMesmoAssim(true)} className="pj-tap" style={{ marginTop: 12, background: "transparent", border: 0, padding: 0, fontSize: 15, fontWeight: 600, color: "var(--pj-brand-ink)" }}>
              Ver mesmo assim os resultados
            </button>
          </div>
        </div>
      )}

      {estado === "pronto" && vista && !(eGenerico(pesquisa) && opcoesGenerico(pesquisa).length > 0 && !verMesmoAssim) && (
        vista.vencedor ? (
          <div className="px-4 mt-4 flex flex-col gap-4">
            {vista.kg && <EscolherQuantidade kg={vista.kg} onEscolher={escolherKg} />}
            <Vencedor
              key={pesquisa}
              abrirAlerta={alertaDoLink === pesquisa}
              p={vista.vencedor}
              segundo={vista.segundo}
              empatados={vista.empatados}
              modo={vista.modo}
              kg={vista.kg}
              valorDe={vista.valorDe}
              q={pesquisa}
              historico={marca === "todas" ? dados.historico : null}
              naLista={naLista}
              onLista={() => { if (juntarALista(pesquisa.charAt(0).toUpperCase() + pesquisa.slice(1), null, null, vista.kg)) { setNaLista(true); juntou(); evento("comparar_para_lista"); } }}
            />

            <section>
              <h3 className="font-display" style={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.02em", color: "var(--pj-text)", margin: "10px 0 12px" }}>
                Em cada supermercado
              </h3>
              <PorLoja lojas={dados.lojas.filter((l) => !SO_TALAO.has(l.id) || vista.melhores[l.id])} melhores={vista.melhores} modo={vista.modo} empate={vista.empatados.length > 1} kg={vista.kg} valorDe={vista.valorDe} />
            </section>

            <section>
              <div className="flex items-center justify-between" style={{ margin: "0 2px 8px" }}>
                <h3 className="font-display" style={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.02em", color: "var(--pj-text)", margin: "10px 0 4px" }}>Todos os produtos</h3>
              </div>
              <div className="flex gap-1.5 mb-2 overflow-x-auto no-scrollbar">
                {[{ id: null, nome: "Todos" }, ...dados.lojas.filter((l) => l.ok && l.total)].map((l) => (
                  <button key={l.id ?? "todos"} onClick={() => setFiltro(l.id)} className="pj-tap press flex-none"
                    aria-pressed={filtro === l.id} style={{ minHeight: 44, fontSize: 15, fontWeight: 600, padding: "0 15px", borderRadius: 13, border: 0,
                      background: filtro === l.id ? "var(--pj-brand)" : "var(--pj-subtle)", color: filtro === l.id ? "#fff" : "var(--pj-text)" }}>
                    {l.nome}{l.id ? ` · ${l.total}` : ""}
                  </button>
                ))}
              </div>
              <div style={{ background: "var(--pj-card)", border: "1px solid var(--pj-border)", borderRadius: 18, overflow: "hidden" }}>
                {vista.principais.map((p, i) => <LinhaProduto key={`${p.loja}-${p.id}-${i}`} p={p} primeira={i === 0} modo={vista.modo} kg={vista.kg} onLista={produtoParaLista} naLista={produtosNaLista.has(`${p.loja}|${p.id}`)} />)}
                {!vista.principais.length && (
                  <p style={{ padding: 14, fontSize: 15, color: "var(--pj-text-faint)" }}>Sem resultados diretos nesta loja.</p>
                )}
              </div>

              {vista.outros.length > 0 && (
                <>
                  <button onClick={() => setVerOutros((v) => !v)} className="pj-tap press w-full flex items-center justify-center gap-1 mt-3"
                    style={{ fontSize: 15, fontWeight: 600, color: "var(--pj-text-muted)", background: "transparent", border: 0, padding: "6px 0" }}>
                    {verOutros ? "Esconder" : "Ver"} produtos relacionados ({vista.outros.length})
                    <ChevronDown size={15} style={{ transform: verOutros ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
                  </button>
                  {verOutros && (
                    <div className="mt-2" style={{ background: "var(--pj-card)", border: "1px solid var(--pj-border)", borderRadius: 18, overflow: "hidden" }}>
                      {vista.outros.map((p, i) => <LinhaProduto key={`o-${p.loja}-${p.id}-${i}`} p={p} primeira={i === 0} modo={vista.modo} kg={vista.kg} />)}
                    </div>
                  )}
                </>
              )}
            </section>

            <p className="flex gap-1.5" style={{ fontSize: 14, color: "var(--pj-text-muted)", lineHeight: 1.5, margin: "0 2px" }}>
              <Info size={13} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>
                Preços verificados {tempoDesde(dados.obtidoEm)}. Pingo Doce e Auchan: preços da loja online
                (na loja física podem ser diferentes). Continente: últimos preços conhecidos, com a data ao lado. Aldi e Lidl: preços de loja; no Lidl só aparecem as promoções desta semana e da próxima.
              </span>
            </p>
            <NotaCobertura style={{ padding: "0 2px" }} />
          </div>
        ) : (
          <div className="px-4 mt-5">
            <div style={{ background: "var(--pj-card)", border: "1px solid var(--pj-border)", borderRadius: 18, padding: 16 }}>
              {marca !== "todas" ? (
                <>
                  <p style={{ fontSize: 17, fontWeight: 600, color: "var(--pj-text)" }}>
                    Sem resultados de {marca === "propria" ? "marca própria" : "outras marcas"} para «{pesquisa}».
                  </p>
                  <button onClick={() => setMarca("todas")} className="pj-tap mt-2" style={{ background: "transparent", border: 0, padding: 0, fontSize: 15, fontWeight: 600, color: "var(--pj-brand-ink)" }}>
                    Ver todas as marcas
                  </button>
                </>
              ) : <>
              <p style={{ fontSize: 17, fontWeight: 600, color: "var(--pj-text)" }}>
                {vista.parecidos.length ? `Nenhum produto é mesmo «${pesquisa}».` : `Não encontrámos «${pesquisa}».`}
              </p>
              <p style={{ fontSize: 15, color: "var(--pj-text-muted)", marginTop: 6, lineHeight: 1.5 }}>
                {vista.parecidos.length
                  ? "Não comparamos preços de produtos diferentes. Estes são parecidos; experimenta um nome mais simples."
                  : "Experimenta uma palavra mais simples, como «arroz» em vez de «arroz agulha extra longo»."}
              </p>
              <AvisarQuandoHouver q={pesquisa} />
              </>}
            </div>
            {marca === "todas" && vista.parecidos.length > 0 && (
              <div className="mt-3" style={{ background: "var(--pj-card)", border: "1px solid var(--pj-border)", borderRadius: 18, overflow: "hidden" }}>
                {vista.parecidos.map((p, i) => <LinhaProduto key={`s-${p.loja}-${p.id}-${i}`} p={p} primeira={i === 0} modo={vista.modo} />)}
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}
