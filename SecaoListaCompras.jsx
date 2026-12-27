import { useState, useEffect, useRef, useMemo } from "react";
import dynamic from "next/dynamic";
import { createPortal } from "react-dom";
import { Bookmark, ShoppingBasket, BookmarkCheck, BookmarkPlus, Check, ChevronDown, ChevronRight, ClipboardPaste, Minus, Plus, Share2, ShoppingCart, Trash2, X } from "lucide-react";
import { N_COMPARADAS } from "./lib/cobertura";
import { eGenerico, opcoesGenerico, perguntaComCatalogo, tipoHabitual } from "./lib/comparacao";
import { eur } from "./lib/formato";
import { evento } from "./lib/analytics";
import { textoPeso } from "./lib/quantidadeFresca";
import { agruparPorCategoria, adicionar, alterarQty, alterarKg, definirQty, limitarQty, retirar, repor, semAcentos, sugestoesIniciais, juntarPartilhada, ID_PARTILHA_RE, MAX_ARTIGOS } from "./lib/listaCompras";
import { lerResumo, guardarResumo } from "./lib/resumoLista";
import SeloPreco from "./SeloPreco";
import { seloDaLinha } from "./lib/seloLista";
import LembreteCompras from "./LembreteCompras";
import FoiUtil from "./FoiUtil";
import { LS_LISTAS_GUARDADAS, LISTA_ARRANQUE, completarPronta, marcarUsada, nArtigos, prontasPorGuardar, quando, usarLista, validarListas, mesmaLista } from "./lib/listasGuardadas";

// A folha "As minhas listas" só se descarrega quando se abre.
const ModoLoja = dynamic(() => import("./ModoLoja"), { ssr: false, loading: () => null });
const ColarLista = dynamic(() => import("./ColarLista"), { ssr: false, loading: () => null });
const ListasGuardadas = dynamic(() => import("./ListasGuardadas"), { ssr: false, loading: () => null });

/*
 * Lista de compras.
 *
 * Uma lista de papel bem feita: caixa à esquerda, nome, quantidade à
 * direita. Sem ícones por artigo — eram metade emoji, metade inicial num
 * círculo, e tudo o que vinha do Comparar levava 🛒.
 *
 * Por ordem de importância:
 *   1. o campo "Adicionar artigo…", sempre no topo (sem mudar de ecrã);
 *   2. a lista, por categoria quando há 2 ou mais;
 *   3. a ação principal, em baixo: onde fica mais barata (lista otimizada).
 * Partilhar fica no cabeçalho, como ação secundária, e ao lado "Listas":
 * as listas guardadas (semanal, mensal…), para não fazer a de base de
 * cada vez (ver ListasGuardadas). Com a lista vazia aparecem logo à
 * vista; com artigos, há "Guardar esta lista" no fim da lista.
 *
 * Nada depende de hover: toca-se na linha para marcar, na quantidade
 * para a mudar, e na cruz ao fim da linha para remover. Remover e limpar
 * têm "Anular" durante uns segundos.
 *
 * O link de uma lista partilhada (/lista/<id>) chega aqui como ?lista=<id>:
 * mostra-se um convite («Abrir no PoupeJá») e, ao aceitar, a lista fica
 * ligada a esta app (os artigos que a pessoa já tinha juntam-se, não se perdem).
 *
 * O resultado da comparação (ResultadoLista) só se descarrega ao comparar.
 */

const ResultadoLista = dynamic(() => import("./ResultadoLista"), { ssr: false, loading: () => null });

const LS_KEY = "poupeja_lista_compras";
const ANULAR_MS = 5000;

function lerItens() {
  try { return JSON.parse(localStorage.getItem(LS_KEY) || "[]"); } catch { return []; }
}
function guardarItens(itens) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(itens)); } catch {}
}

function lerGuardadas() {
  try { return validarListas(JSON.parse(localStorage.getItem(LS_LISTAS_GUARDADAS) || "[]")); } catch { return []; }
}
function escreverGuardadas(listas) {
  try { localStorage.setItem(LS_LISTAS_GUARDADAS, JSON.stringify(listas)); } catch {}
}

const LS_SHARE_KEY = "poupeja_lista_partilhada_id";

/*
 * O ID é a ÚNICA barreira desta lista: quem o tiver lê e escreve, sem conta.
 *
 * Era Math.random().toString(36).slice(2, 10) — e o Math.random não é
 * criptográfico. É um gerador previsível: quem observe alguns resultados
 * consegue, em princípio, reconstruir o estado interno e prever os
 * seguintes. Para um ID que é a única chave de uma lista, isso chega para
 * ser má ideia.
 *
 * (O comprimento, esse, era estável: em 20 000 amostras deu sempre 8
 * caracteres. O problema era mesmo a previsibilidade, não o tamanho.)
 *
 * Agora vem do gerador criptográfico do browser, com 12 caracteres. O
 * espaço de procura passa de 36^8 ≈ 2,8×10¹² para 36^12 ≈ 4,7×10¹⁸, e
 * deixa de haver padrão a explorar. Os IDs de 8 caracteres já emitidos
 * continuam a funcionar — o servidor aceita de 6 a 32.
 */
function gerarShareId() {
  const alfabeto = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  // % 36 sobre 256 tem um enviesamento residual (256 não é múltiplo de 36),
  // irrelevante aqui: o que interessa é não ser previsível, e não é.
  return Array.from(bytes, b => alfabeto[b % alfabeto.length]).join("");
}

const botaoLista = { gap: 8, minHeight: 46, padding: "0 10px", borderRadius: 14, border: "1px solid var(--pj-border)", background: "var(--pj-card)", fontSize: 15.5, fontWeight: 600, color: "var(--pj-brand-ink)" };
const rotulo = { fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.09em", color: "var(--pj-text-faint)" };

/* ── Uma linha da lista ─────────────────────────────────────────── */
function Linha({ item, selo = null, aSair = false, primeira, editando, onMarcar, onEditar, onQty, onDefinirQty, onRemover }) {
  const feito = item.feito || aSair;
  const qty = item.qty || 1;
  // Fruta e legumes ao kg: o peso que se quer levar, em vez de unidades.
  const kg = item.kg || null;
  // Rascunho do campo: deixa apagar tudo e escrever "130" sem saltar para 1 a meio.
  const [rascunho, setRascunho] = useState(null);
  const confirmar = () => {
    if (rascunho !== null) onDefinirQty(limitarQty(rascunho));
    setRascunho(null);
  };
  return (
    <li className="flex items-center" style={{ listStyle: "none", minHeight: 56, borderTop: primeira ? "none" : "1px solid var(--pj-subtle)" }}>
      <button onClick={editando ? onEditar : onMarcar} className="pj-tap flex items-center flex-1 min-w-0 text-left"
        style={{ gap: 13, minHeight: 56, padding: "0 4px 0 0", background: "transparent", border: 0 }}
        aria-pressed={feito} aria-label={`${item.nome}${kg ? `, ${textoPeso(kg)}` : qty > 1 ? `, ${qty}` : ""}${feito ? ", comprado" : ""}`}>
        <span aria-hidden className="flex items-center justify-center flex-none"
          style={{ width: 28, height: 28, borderRadius: 9, border: `2px solid ${feito ? "var(--pj-brand)" : "var(--pj-text-faint)"}`, background: feito ? "var(--pj-brand)" : "transparent", transition: "background-color .18s ease, border-color .18s ease" }}>
          {feito && <Check className="pj-visto" size={18} strokeWidth={3} color="#fff" />}
        </span>
        <span className="truncate" style={{ fontSize: 17, fontWeight: 500, color: feito ? "var(--pj-text-faint)" : "var(--pj-text)", textDecoration: feito ? "line-through" : "none", transition: "color .15s ease" }}>
          {item.nome}
          {selo && !feito && <span className="block" style={{ marginTop: 2 }}><SeloPreco selo={selo} /></span>}
        </span>
      </button>

      {!feito && kg && (editando ? (
        <div className="flex items-center flex-none" style={{ gap: 2 }}>
          <button onClick={() => onQty(-1)} disabled={kg <= 0.25} aria-label={`Menos ${item.nome}`} className="pj-tap flex items-center justify-center"
            style={{ width: 44, height: 44, borderRadius: 12, background: "var(--pj-subtle)", border: 0, color: "var(--pj-text)", opacity: kg <= 0.25 ? 0.4 : 1 }}>
            <Minus size={16} />
          </button>
          <span className="pj-num text-center" aria-live="polite" style={{ minWidth: 62, fontSize: 15, fontWeight: 600, color: "var(--pj-text)" }}>{textoPeso(kg)}</span>
          <button onClick={() => onQty(1)} disabled={kg >= 5} aria-label={`Mais ${item.nome}`} className="pj-tap flex items-center justify-center"
            style={{ width: 44, height: 44, borderRadius: 12, background: "var(--pj-subtle)", border: 0, color: "var(--pj-text)", opacity: kg >= 5 ? 0.4 : 1 }}>
            <Plus size={16} />
          </button>
        </div>
      ) : (
        <button onClick={onEditar} aria-label={`Peso de ${item.nome}: ${textoPeso(kg)}. Alterar`} className="pj-tap pj-num flex items-center justify-end flex-none"
          style={{ minWidth: 40, height: 44, padding: "0 2px 0 8px", background: "transparent", border: 0, fontSize: 14, fontWeight: 600, color: "var(--pj-text)" }}>
          {textoPeso(kg)}
        </button>
      ))}

      {!feito && !kg && (editando ? (
        <div className="flex items-center flex-none" style={{ gap: 2 }}>
          <button onClick={() => onQty(-1)} disabled={qty <= 1} aria-label={`Menos ${item.nome}`} className="pj-tap flex items-center justify-center"
            style={{ width: 44, height: 44, borderRadius: 12, background: "var(--pj-subtle)", border: 0, color: "var(--pj-text)", opacity: qty <= 1 ? 0.4 : 1 }}>
            <Minus size={16} />
          </button>
          <input type="text" inputMode="numeric" pattern="[0-9]*" maxLength={3} enterKeyHint="done"
            value={rascunho ?? String(qty)} aria-label={`Quantidade de ${item.nome}`}
            onFocus={e => e.target.select()}
            onChange={e => setRascunho(e.target.value.replace(/\D/g, "").slice(0, 3))}
            onBlur={confirmar}
            onKeyDown={e => { if (e.key === "Enter") { confirmar(); e.currentTarget.blur(); } }}
            className="pj-num text-center"
            style={{ width: 48, height: 40, fontSize: 16, fontWeight: 600, color: "var(--pj-text)", background: "transparent", border: "1.5px solid var(--pj-subtle)", borderRadius: 10, padding: 0 }} />
          <button onClick={() => onQty(1)} aria-label={`Mais ${item.nome}`} className="pj-tap flex items-center justify-center"
            style={{ width: 44, height: 44, borderRadius: 12, background: "var(--pj-subtle)", border: 0, color: "var(--pj-text)" }}>
            <Plus size={16} />
          </button>
        </div>
      ) : (
        <button onClick={onEditar} aria-label={`Quantidade de ${item.nome}: ${qty}. Alterar`} className="pj-tap pj-num flex items-center justify-end flex-none"
          style={{ minWidth: 40, height: 44, padding: "0 2px 0 8px", background: "transparent", border: 0, fontSize: 14, fontWeight: qty > 1 ? 600 : 500, color: qty > 1 ? "var(--pj-text)" : "var(--pj-text-faint)" }}>
          {qty > 1 ? `${qty}×` : "1"}
        </button>
      ))}

      {/* Remover: uma cruz discreta, sempre no mesmo sítio, com "Anular" a seguir. */}
      <button onClick={onRemover} aria-label={`Remover ${item.nome}`} className="pj-tap flex items-center justify-center flex-none"
        style={{ width: 44, height: 44, marginRight: -10, background: "transparent", border: 0, color: "var(--pj-text-faint)" }}>
        <X size={18} />
      </button>
    </li>
  );
}

/* ── O ecrã ─────────────────────────────────────────────────────── */
export default function SecaoListaCompras({ onCriarConta = null }) {
  const [itens, setItens]       = useState(lerItens);
  const [texto, setTexto]       = useState("");
  const [habitual, setHabitual] = useState(null);        // "leite" entrou como meio-gordo: { palavra, nome, antes, depois }
  const [perguntou, setPerguntou] = useState(false);   // tentou juntar uma palavra geral: as opções ficam à vista
  const [focado, setFocado]     = useState(false);
  const [editando, setEditando] = useState(null);
  const [verComprados, setVerComprados] = useState(false);
  const [anular, setAnular]     = useState(null);   // { texto, removidos } ou { texto, antes }
  const [listaId, setListaId]   = useState(() => {
    try { return localStorage.getItem(LS_SHARE_KEY) || null; } catch { return null; }
  });
  const [verPartilha, setVerPartilha] = useState(false);
  // Convite: lista partilhada por outra pessoa (?lista=<id>). estado: a-ver | pronto | erro
  const [convite, setConvite]   = useState(null);
  const [copiado, setCopiado]   = useState(false);
  const [criandoLink, setCriandoLink] = useState(false);
  const [topo, setTopo]         = useState(null); // null = campo não fica preso
  // Comparação: estado do bloco de baixo e do resultado.
  const [comparacao, setComparacao] = useState({ estado: "inicio", feitos: 0, linhas: null });
  const [resumo, setResumo]     = useState(null);
  const [verResultado, setVerResultado] = useState(false);
  const compararAoJuntar = useRef(false);   // cabaz de arranque: compara logo que os artigos entram
  const inputRef       = useRef(null);
  const ultimoPull     = useRef(null);   // JSON do último estado vindo do servidor
  const primeiraRender = useRef(true);
  const pushTimer      = useRef(null);
  const anularTimer    = useRef(null);
  const acaoRef        = useRef(null);   // o foco volta aqui ao fechar o resultado
  const catalogoRef    = useRef(null);   // o "+": volta aqui ao fechar "Todos os artigos"
  const [verCatalogo, setVerCatalogo] = useState(false);
  const [catAtiva, setCatAtiva] = useState(null);
  const [outro, setOutro]       = useState("");     // "Outro…" escrito na folha de todos os artigos
  // Listas guardadas (semanal, mensal…).
  const [guardadas, setGuardadas] = useState(lerGuardadas);
  const [verGuardadas, setVerGuardadas] = useState(null);  // null, ou { modo: "guardar" } / { detalhe: id } / {}
  const [colar, setColar] = useState(null);         // null, ou o texto com que a folha "Colar lista" abre
  const [verLoja, setVerLoja] = useState(null);     // modo loja: null, ou { linhas, loja } da comparação de quando abriu
  const guardadasRef   = useRef(null);   // o foco volta aqui ao fechar "As minhas listas"

  function push(novosItens, id) {
    if (!id) return;
    clearTimeout(pushTimer.current);
    pushTimer.current = setTimeout(async () => {
      try {
        await fetch(`/api/lista-partilhada/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ itens: novosItens }),
        });
      } catch {}
    }, 800);
  }

  async function pull(id) {
    if (!id) return;
    try {
      const r = await fetch(`/api/lista-partilhada/${id}`);
      if (!r.ok) return;
      const data = await r.json();
      if (Array.isArray(data.itens)) {
        ultimoPull.current = JSON.stringify(data.itens);
        setItens(data.itens);
      }
    } catch {}
  }

  // Pull inicial quando há lista partilhada
  useEffect(() => { if (listaId) pull(listaId); }, []);

  // Link de uma lista partilhada: vê o que tem e pergunta antes de ligar.
  // (O parâmetro fica no URL até haver resposta: o 1.º arranque da PWA recarrega a página.)
  useEffect(() => {
    let id = null;
    try { id = new URLSearchParams(window.location.search).get("lista"); } catch {}
    if (!id || !ID_PARTILHA_RE.test(id)) return;
    if (id === listaId) { limparConvite(); return; }   // já é a minha: nada a perguntar
    setConvite({ id, estado: "a-ver", itens: [] });
    fetch(`/api/lista-partilhada/${id}`).then(async r => {
      if (!r.ok) return setConvite({ id, estado: "erro", itens: [] });
      const data = await r.json();
      setConvite({ id, estado: "pronto", itens: Array.isArray(data.itens) ? data.itens : [] });
    }).catch(() => setConvite({ id, estado: "erro", itens: [] }));
  }, []);

  function limparConvite() {
    const tirar = () => {
      try {
        const q = new URLSearchParams(window.location.search);
        if (!q.has("lista")) return;
        q.delete("lista");
        const resto = q.toString();
        window.history.replaceState(window.history.state, "", window.location.pathname + (resto ? `?${resto}` : ""));
      } catch {}
    };
    tirar();
    setConvite(null);
    setTimeout(tirar, 150);   // a folha, ao fechar, volta uma entrada atrás: o URL dessa ainda traz o parâmetro
  }

  function aceitarConvite() {
    if (!convite || convite.estado !== "pronto") return;
    // Já ligado a outra lista partilhada: os artigos locais são dessa, não se misturam.
    const juntar = !listaId || listaId === convite.id;
    const r = juntar ? juntarPartilhada(convite.itens, itens) : { itens: convite.itens, extras: 0 };
    ultimoPull.current = JSON.stringify(convite.itens);   // o que já está no servidor; se há extras, vão por push
    try { localStorage.setItem(LS_SHARE_KEY, convite.id); } catch {}
    setItens(r.itens);
    setListaId(convite.id);
    evento("lista_partilhada_aberta", { artigos: convite.itens.length, extras: r.extras });
    limparConvite();
  }

  // Poll a cada 15s para apanhar mudanças de outros membros
  useEffect(() => {
    if (!listaId) return;
    const t = setInterval(() => pull(listaId), 15000);
    return () => clearInterval(t);
  }, [listaId]);

  useEffect(() => {
    guardarItens(itens);
    // Não enviar no primeiro render (evita sobrepor o servidor com o estado
    // local antigo antes do pull inicial). Depois, só envia se for uma edição
    // real — ou seja, se o estado diferir do último recebido do servidor.
    if (primeiraRender.current) { primeiraRender.current = false; return; }
    if (listaId && JSON.stringify(itens) !== ultimoPull.current) push(itens, listaId);
  }, [itens]);

  // O campo fica preso logo abaixo do cabeçalho da app. Precisa de
  // overflow-x: clip no <main> (ver .pj-main); sem ele, fica no sítio.
  const [noBrowser, setNoBrowser] = useState(false);
  useEffect(() => {
    setNoBrowser(true);
    if (!window.CSS?.supports?.("overflow-x", "clip")) return;
    const h = document.querySelector("header");
    setTopo(h && getComputedStyle(h).position === "sticky" ? h.offsetHeight : 0);
  }, []);

  // Catálogo (autocomplete, nomes e categorias): à parte, só quando se
  // começa a escrever ou se junta um artigo. Não pesa na abertura da lista.
  // (Os artigos vindos do Comparar já trazem a categoria.)
  const [catalogo, setCatalogo] = useState(null);
  const pedidoCatalogo = useRef(null);
  function carregarCatalogo() {
    if (!pedidoCatalogo.current) {
      pedidoCatalogo.current = import("./lib/catalogoLista").then(m => {
        setCatalogo(m);
        setItens(prev => m.preencherCategorias(prev));
        return m;
      }).catch(() => { pedidoCatalogo.current = null; return null; });
    }
    return pedidoCatalogo.current;
  }
  // Fruta e legumes de listas antigas (ou partilhadas) sem peso: o catálogo
  // diz quais se compram ao kg, e passam a 1 kg.
  const faltaPeso = itens.some(i => !i.feito && i.kg == null && i.categoria === "Frutas e legumes");
  useEffect(() => {
    if (faltaPeso) carregarCatalogo().then(m => { if (m) setItens(prev => m.preencherCategorias(prev)); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [faltaPeso]);
  // Lista vazia: o campo já vem focado.
  useEffect(() => { if (!itens.length) inputRef.current?.focus(); }, []);

  useEffect(() => () => { clearTimeout(anularTimer.current); clearTimeout(pushTimer.current); }, []);

  // Abre o menu de partilha nativo do telemóvel (WhatsApp, Mensagens…).
  // Se não houver partilha nativa (ex: desktop), copia o link.
  async function abrirPartilha(url) {
    // O url é passado em separado; não o repetir no texto (senão aparece duplicado).
    const texto = "A nossa lista de compras no PoupeJá — abre e edita comigo:";
    if (navigator.share) {
      try {
        await navigator.share({ title: "Lista de compras — PoupeJá", text: texto, url });
        evento("share", { content_type: "lista" });
        return;
      } catch (e) {
        if (e?.name === "AbortError") return; // utilizador fechou o menu
      }
    }
    try { await navigator.clipboard.writeText(url); } catch {}
    setCopiado(true);
    setTimeout(() => setCopiado(false), 3000);
  }

  async function partilhar() {
    setCriandoLink(true);
    const id = listaId || gerarShareId();
    try {
      const r = await fetch(`/api/lista-partilhada/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itens }),
      });
      if (!r.ok) throw new Error();
      localStorage.setItem(LS_SHARE_KEY, id);
      setListaId(id);
      await abrirPartilha(`${window.location.origin}/lista/${id}`);
    } catch { alert("Não foi possível criar o link. Tenta outra vez."); }
    finally { setCriandoLink(false); }
  }

  function pararPartilha() {
    localStorage.removeItem(LS_SHARE_KEY);
    setListaId(null);
    setVerPartilha(false);
  }

  const pendentes = itens.filter(i => !i.feito);
  const feitos    = itens.filter(i => i.feito);
  const grupos    = useMemo(() => agruparPorCategoria(pendentes), [itens]);

  // Produtos já comparados no "Comparar preços" — os nomes que as lojas reconhecem.
  const [comparados] = useState(() => {
    try { return JSON.parse(localStorage.getItem("poupeja_pesquisas_precos") || "[]"); } catch { return []; }
  });
  // Com a lista vazia, o "Já comparaste" aparece por baixo, à vista (não em menu).
  // O menu só aparece enquanto se escreve: com o campo vazio não tapa a lista.
  // Palavra geral ("pão"): as opções vêm logo à frente, antes de se acabar de escrever.
  const geral = focado && texto.trim() && eGenerico(texto) && (!catalogo?.doCatalogo(texto) || perguntaComCatalogo(texto)) ? opcoesGenerico(texto) : [];
  const opcoes = geral.map(nome => ({ nome, origem: "opcao" }));
  const sugestoes = focado && texto.trim()
    ? [...opcoes, ...(catalogo ? catalogo.sugerir(texto, { comparados }).filter(s => !geral.some(o => semAcentos(o) === semAcentos(s.nome))) : [])]
    : [];
  const iniciais = !itens.length && !texto.trim() ? sugestoesIniciais(comparados) : [];

  // ── Ações ──
  async function juntar(nome, { foco = true, categoria = "", forcar = false } = {}) {
    if (!String(nome || "").trim()) return;
    // O nome e a categoria certos vêm do catálogo (já carregado, quase sempre).
    const doCatalogo = (catalogo || await carregarCatalogo())?.doCatalogo;
    // "Leite", "pão", "queijo": entra o tipo habitual, com os outros a um toque.
    const tipo = !forcar && !doCatalogo?.(nome) ? tipoHabitual(nome) : null;
    if (tipo) {
      const depois = adicionar(itens, tipo, { doCatalogo, categoria });
      setPerguntou(false);
      setTexto("");
      if (foco) inputRef.current?.focus();
      if (!pendentes.length) evento("lista_criada", { origem: "catalogo" });
      setItens(depois);
      setHabitual({ palavra: String(nome).trim(), nome: tipo, antes: itens, depois });
      return;
    }
    setHabitual(null);
    // Palavra geral demais ("carne", "fruta", "vinho"): não entra às cegas, pede-se
    // o artigo ali mesmo, com as opções por baixo do campo. (O catálogo manda: "Esponjas" entra.)
    if (!forcar && !doCatalogo?.(nome) && eGenerico(nome) && opcoesGenerico(nome).length) {
      setPerguntou(true);
      inputRef.current?.focus();
      evento("lista_pediu_artigo", { palavra: String(nome).trim().toLowerCase().slice(0, 30) });
      return;
    }
    setPerguntou(false);
    setTexto("");
    if (foco) inputRef.current?.focus();
    // Primeiro artigo de uma lista vazia = lista criada (GA4).
    if (!pendentes.length) evento("lista_criada", { origem: doCatalogo?.(nome) ? "catalogo" : "texto" });
    setItens(prev => adicionar(prev, nome, { doCatalogo, categoria }));
  }

  // Trocar o tipo habitual por outro: volta à lista de antes e junta o escolhido.
  async function trocarHabitual(nome) {
    const doCatalogo = (catalogo || await carregarCatalogo())?.doCatalogo;
    const depois = adicionar(habitual.antes, nome, { doCatalogo });
    setItens(depois);
    setHabitual({ ...habitual, nome, depois });
  }

  // Ao marcar, vê-se o visto e o risco antes de o artigo passar aos comprados.
  const [aSair, setASair] = useState(() => new Set());
  function marcar(id) {
    setEditando(null);
    if (aSair.has(id)) return;
    const trocar = () => setItens(prev => prev.map(i => i.id === id ? { ...i, feito: !i.feito } : i));
    if (itens.find(i => i.id === id)?.feito) return trocar();
    setASair(s => new Set(s).add(id));
    setTimeout(() => { trocar(); setASair(s => { const n = new Set(s); n.delete(id); return n; }); }, 380);
  }

  function tirar(ids, frase) {
    setEditando(null);
    const r = retirar(itens, ids);
    setItens(r.itens);
    avisarAnular({ texto: frase, removidos: r.removidos });
  }

  function avisarAnular(aviso) {
    clearTimeout(anularTimer.current);
    setAnular(aviso);
    anularTimer.current = setTimeout(() => setAnular(null), ANULAR_MS);
  }

  function desfazer() {
    if (!anular) return;
    clearTimeout(anularTimer.current);
    const { removidos, antes } = anular;
    setItens(prev => antes || repor(prev, removidos));
    setAnular(null);
  }

  // ── Listas guardadas ──
  function abrirGuardadas(inicio = {}) {
    import("./ListasGuardadas");
    setGuardadas(lerGuardadas());   // pode ter chegado outra da conta (sync)
    setVerGuardadas(inicio);
  }
  function fecharGuardadas() {
    setVerGuardadas(null);
    requestAnimationFrame(() => guardadasRef.current?.focus());
  }
  function mudarGuardadas(novas) {
    setGuardadas(novas);
    escreverGuardadas(novas);
  }
  async function usarGuardada(lista, modo = "juntar") {
    setEditando(null);
    // Lista pronta: categorias e termos de pesquisa vêm do catálogo.
    if (lista.pronta) lista = completarPronta(lista, (catalogo || await carregarCatalogo())?.doCatalogo);
    const antes = itens;
    const r = usarLista(itens, lista, { modo });
    setItens(r.itens);
    mudarGuardadas(marcarUsada(guardadas, lista.id));
    evento("lista_guardada_usada", { modo, artigos: lista.itens.length, ...(lista.pronta ? { pronta: lista.id } : {}) });
    if (verGuardadas) fecharGuardadas();
    const texto = modo === "substituir" ? `Lista trocada por «${lista.nome}»`
      : r.novos ? `«${lista.nome}»: ${r.novos === 1 ? "1 artigo juntado" : `${r.novos} artigos juntados`}`
      : `«${lista.nome}» já estava toda na lista`;
    avisarAnular({ texto, antes });
  }


  // ── Colar uma lista do WhatsApp ou das notas ──
  function abrirColar(texto = "") {
    carregarCatalogo();
    setColar(texto);
  }
  async function juntarColada(artigos) {
    const [doCatalogo, { juntarColados }] = [(catalogo || await carregarCatalogo())?.doCatalogo, await import("./lib/colarLista")];
    const antes = itens;
    if (!pendentes.length) evento("lista_criada", { origem: "colada" });
    evento("lista_colada", { artigos: artigos.length });
    setItens(juntarColados(itens, artigos, { doCatalogo }));
    setHabitual(null);
    setColar(null);
    avisarAnular({ texto: artigos.length === 1 ? "1 artigo juntado" : `${artigos.length} artigos juntados`, antes });
  }

  // ── Comparar (lista otimizada) ──
  // O último resultado (desta lista, de hoje) — `resumo` só serve para redesenhar.
  const resumoAtual = useMemo(() => lerResumo(pendentes), [itens, resumo]);
  // Os artigos mudaram desde a última comparação: o resultado em memória já não vale.
  const chaveAtual = JSON.stringify(pendentes.map(i => [i.nome, i.qty || 1, i.kg || 0]));
  const linhasValidas = comparacao.linhas && comparacao.chave === chaveAtual;
  // "bom preço" / "acima do habitual" em cada artigo, na loja mais barata da lista.
  const selos = useMemo(() => {
    const loja = resumoAtual?.loja;
    return new Map(loja && comparacao.linhas ? comparacao.linhas.map(l => [String(l.item.id), seloDaLinha(l, loja)]) : []);
  }, [comparacao.linhas, resumoAtual?.loja]);

  /*
   * 02/12/2026: a lista compara-se sozinha. Antes era juntar artigos,
   * tocar em "Onde fica mais barata?", esperar e abrir uma folha — e cada
   * artigo novo apagava o resultado e obrigava a tocar outra vez. Agora,
   * 1,5 s depois da última mudança, compara em fundo (só o artigo novo vai
   * ao servidor: os outros estão em memória, ver lib/precosLocais) e o
   * botão de baixo mostra já "Mais barata no X · total". Tocar abre o
   * detalhe, sem espera. `auto` não abre a folha nem conta como evento.
   */
  const abrirAoAcabar = useRef(false);
  async function comparar(forcar = false, { auto = false } = {}) {
    if (linhasValidas && !forcar) {
      if (auto) return;
      if (comparacao.auto) {
        evento("comparar_lista", { artigos: comparacao.linhas.length, auto: true });
        setComparacao(c => ({ ...c, auto: false }));
      }
      setVerResultado(true);
      return;
    }
    // A meio de uma comparação automática: abre quando acabar.
    if (comparacao.estado === "a-carregar") { if (!auto) abrirAoAcabar.current = true; return; }
    // As pesquisas e o resultado só se descarregam aqui, ao comparar.
    import("./ResultadoLista");
    if (!auto) setVerResultado(false);
    const artigos = pendentes.slice(0, MAX_ARTIGOS);
    const chave = chaveAtual;
    setComparacao(c => ({ estado: "a-carregar", feitos: 0, linhas: auto ? c.linhas : null, chave: c.chave }));
    const [{ compararArtigos }, { resumoDeLinhas }] = await Promise.all([import("./CompararLista"), import("./lib/resumoDeLinhas")]);
    const linhas = await compararArtigos(artigos, () => setComparacao(c => ({ ...c, feitos: c.feitos + 1 })), { auto, fresco: forcar });
    const abrir = !auto || abrirAoAcabar.current;
    if (auto && abrirAoAcabar.current) evento("comparar_lista", { artigos: artigos.length, auto: true });
    abrirAoAcabar.current = false;
    setComparacao({ estado: "pronto", feitos: artigos.length, linhas, chave, auto: !abrir });
    // O resumo vai já para o botão de baixo (e para o Início), sem abrir nada.
    try { setResumo(guardarResumo(pendentes, resumoDeLinhas(linhas))); } catch {}
    if (abrir) setVerResultado(true);
  }

  /*
   * Cabaz de arranque: quem chega com a lista vazia vê, num toque, onde
   * fica mais barata uma compra de 6 básicos — sem ter de escrever nada.
   * Vem do botão da lista vazia ou do cartão do Início (sessionStorage).
   */
  async function arrancar(origem) {
    evento("arranque_cabaz", { origem });
    compararAoJuntar.current = true;
    await usarGuardada(LISTA_ARRANQUE);
  }
  useEffect(() => {
    if (!compararAoJuntar.current || !pendentes.length) return;
    compararAoJuntar.current = false;
    comparar();
  }, [itens]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let pedido = null;
    try { pedido = sessionStorage.getItem("poupeja_arranque"); sessionStorage.removeItem("poupeja_arranque"); } catch {}
    if (pedido === "lista" && pendentes.length) comparar(); // artigos escolhidos no Início
    else if (pedido && !itens.length) arrancar("inicio");
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function aoResumo(r) {
    setResumo(guardarResumo(pendentes, r));
  }

  const nPend = pendentes.length;
  const aComparar = comparacao.estado === "a-carregar";
  // Comparação automática: 1,5 s depois da última mudança, com 2+ artigos e rede.
  useEffect(() => {
    if (nPend < 2 || aComparar || linhasValidas || convite) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    const t = setTimeout(() => comparar(false, { auto: true }), 1500);
    return () => clearTimeout(t);
  }, [chaveAtual, aComparar]); // eslint-disable-line react-hooks/exhaustive-deps
  const temAcao = nPend >= 2;

  return (
    <div className="pj-lista" style={{ paddingBottom: temAcao ? 176 : 112 }}>

      {/* Listas guardadas e partilhar (o voltar está no topo da app) */}
      <div className="flex items-center justify-end px-2" style={{ minHeight: itens.length || guardadas.length ? 48 : 12 }}>
        <div className="flex items-center">
        {(itens.length > 0 || guardadas.length > 0) && (
          <button ref={guardadasRef} onClick={() => abrirGuardadas()} aria-haspopup="dialog"
            className="pj-tap flex items-center" style={{ gap: 7, minHeight: 44, padding: "0 12px", background: "transparent", border: 0, fontSize: 14, fontWeight: 600, color: "var(--pj-brand-ink)" }}>
            <Bookmark size={16} /> Listas
          </button>
        )}
        {itens.length > 0 && (
          <button onClick={listaId ? () => setVerPartilha(v => !v) : partilhar} disabled={criandoLink} aria-expanded={listaId ? verPartilha : undefined}
            className="pj-tap flex items-center" style={{ gap: 7, minHeight: 44, padding: "0 12px", background: "transparent", border: 0, fontSize: 14, fontWeight: 600, color: "var(--pj-brand-ink)" }}>
            {listaId
              ? <><span aria-hidden className="rounded-full" style={{ width: 7, height: 7, background: "var(--pj-brand-ink)" }} /> Partilhada</>
              : <><Share2 size={16} /> {criandoLink ? "A criar link…" : "Partilhar"}</>}
          </button>
        )}
        </div>
      </div>
      {listaId && verPartilha && (
        <div className="mx-4 mb-2 flex items-center justify-between" style={{ gap: 8, padding: "6px 6px 6px 14px", borderRadius: 12, background: "var(--pj-brand-wash)" }}>
          <p style={{ fontSize: 13, color: "var(--pj-text)", lineHeight: 1.4 }}>Quem tiver o link vê e edita esta lista.</p>
          <div className="flex flex-none">
            <button onClick={() => abrirPartilha(`${window.location.origin}/lista/${listaId}`)} className="pj-tap" style={{ minHeight: 44, padding: "0 10px", background: "transparent", border: 0, fontSize: 13, fontWeight: 600, color: "var(--pj-brand-ink)" }}>
              {copiado ? "Copiado" : "Enviar link"}
            </button>
            <button onClick={pararPartilha} className="pj-tap" style={{ minHeight: 44, padding: "0 10px", background: "transparent", border: 0, fontSize: 13, fontWeight: 600, color: "var(--pj-text-muted)" }}>
              Parar
            </button>
          </div>
        </div>
      )}

      {/* Adicionar — sempre no topo */}
      <div className={`${topo === null ? "relative" : "sticky"} z-20 px-4`} style={{ top: topo ?? undefined, paddingTop: 6, paddingBottom: 10, background: "var(--pj-surface)" }}>
        <form onSubmit={e => { e.preventDefault(); juntar(texto); }} className="relative" role="search">
          <label htmlFor="pj-lista-adicionar" className="sr-only">Adicionar artigo</label>
          {/* O "+": com texto junta o artigo; vazio, abre todos os artigos por categoria. */}
          <button ref={catalogoRef} type="button" onMouseDown={e => e.preventDefault()}
            onClick={() => { if (texto.trim()) juntar(texto); else { carregarCatalogo(); setVerCatalogo(true); } }}
            aria-label={texto.trim() ? "Adicionar artigo" : "Ver todos os artigos"} aria-haspopup={texto.trim() ? undefined : "dialog"}
            className="pj-tap absolute flex items-center justify-center"
            style={{ left: 2, top: 2, width: 44, height: 44, background: "transparent", border: 0, color: "var(--pj-brand-ink)" }}>
            <Plus size={20} aria-hidden />
          </button>
          <input
            id="pj-lista-adicionar"
            ref={inputRef}
            type="text"
            value={texto}
            onChange={e => { setTexto(e.target.value); setPerguntou(false); carregarCatalogo(); }}
            onPaste={e => {
              // Várias linhas coladas no campo: é uma lista, não um artigo.
              const t = e.clipboardData?.getData("text") || "";
              if (/\S[\r\n]+\s*\S/.test(t)) { e.preventDefault(); abrirColar(t); }
            }}
            onFocus={() => { setFocado(true); setEditando(null); }}
            onBlur={() => setFocado(false)}
            onKeyDown={e => e.key === "Escape" && (setTexto(""), e.currentTarget.blur())}
            placeholder="Adicionar artigo…"
            autoComplete="off"
            enterKeyHint="done"
            role="combobox"
            aria-expanded={sugestoes.length > 0}
            aria-controls="pj-lista-sugestoes"
            className="w-full focus:outline-none"
            style={{ height: 48, padding: "0 44px 0 42px", borderRadius: 14, fontSize: 16, color: "var(--pj-text)", background: "var(--pj-card)", border: `1px solid ${focado ? "var(--pj-brand-ink)" : "var(--pj-border)"}`, boxShadow: focado ? "0 0 0 1px var(--pj-brand-ink)" : "none", transition: "border-color .15s ease, box-shadow .15s ease" }}
          />
          {texto && (
            <button type="button" onMouseDown={e => e.preventDefault()} onClick={() => setTexto("")} aria-label="Limpar texto" className="pj-tap absolute flex items-center justify-center"
              style={{ right: 2, top: 2, width: 44, height: 44, background: "transparent", border: 0, color: "var(--pj-text-faint)" }}>
              <X size={16} />
            </button>
          )}
        </form>

        {sugestoes.length > 0 && (
          <ul id="pj-lista-sugestoes" role="listbox" aria-label="Sugestões" className="absolute left-4 right-4"
            style={{ marginTop: 6, padding: "4px 0", borderRadius: 14, background: "var(--pj-card)", border: "1px solid var(--pj-border)", boxShadow: "0 12px 32px -12px rgba(20,35,28,0.28)" }}>
            {opcoes.length > 0 && (
              <li role="presentation" style={{ padding: "8px 14px 4px", fontSize: 13, fontWeight: 600, color: perguntou ? "var(--pj-brand-ink)" : "var(--pj-text-muted)" }}>
                {perguntou ? `«${texto.trim()}» é muito geral. Qual?` : "Qual? Escolhe uma opção"}
              </li>
            )}
            {sugestoes.map(s => {
              const na = pendentes.find(i => semAcentos(i.nome) === semAcentos(s.nome));
              return (
                <li key={s.nome} role="option" aria-selected={false}>
                  {/* onMouseDown: o campo não perde o foco (o teclado fica aberto) */}
                  <button type="button" onMouseDown={e => e.preventDefault()} onClick={() => juntar(s.nome)}
                    className="pj-tap w-full flex items-center justify-between text-left" style={{ minHeight: 44, padding: "0 14px", background: "transparent", border: 0, gap: 12 }}>
                    <span className="truncate" style={{ fontSize: 15, color: "var(--pj-text)" }}>{s.nome}</span>
                    <span className="flex-none" style={{ fontSize: 12.5, color: "var(--pj-text-faint)" }}>
                      {na ? `Na lista${(na.qty || 1) > 1 ? ` · ${na.qty}×` : ""}` : s.origem === "comparados" ? "Já comparaste" : s.origem === "epoca" ? "Da época" : ""}
                    </span>
                  </button>
                </li>
              );
            })}
            {perguntou && opcoes.length > 0 && (
              <li role="option" aria-selected={false} style={{ borderTop: "1px solid var(--pj-subtle)", marginTop: 4 }}>
                <button type="button" onMouseDown={e => e.preventDefault()} onClick={() => juntar(texto, { forcar: true })}
                  className="pj-tap w-full text-left" style={{ minHeight: 44, padding: "0 14px", background: "transparent", border: 0, fontSize: 13.5, color: "var(--pj-text-muted)" }}>
                  Juntar «{texto.trim()}» mesmo assim
                </button>
              </li>
            )}
          </ul>
        )}
      </div>

      {/* "Leite" entrou como meio-gordo: diz-se, e muda-se num toque. */}
      {habitual && habitual.depois === itens && !texto && (
        <div className="px-4" role="status" style={{ paddingBottom: 12 }}>
          <p style={{ fontSize: 15, color: "var(--pj-text-muted)", lineHeight: 1.45 }}>«{habitual.palavra}» entrou como <strong style={{ color: "var(--pj-text)" }}>{habitual.nome}</strong>. Era outro?</p>
          <div className="flex flex-wrap" style={{ gap: 8, marginTop: 6 }}>
            {[...new Set([tipoHabitual(habitual.palavra), ...opcoesGenerico(habitual.palavra)])].filter(o => semAcentos(o) !== semAcentos(habitual.nome)).slice(0, 4).map(o => (
              <button key={o} type="button" onClick={() => trocarHabitual(o)} className="pj-tap press" style={{ minHeight: 44, padding: "0 14px", borderRadius: 13, border: "1px solid var(--pj-border)", background: "var(--pj-card)", fontSize: 15, fontWeight: 600, color: "var(--pj-brand-ink)" }}>{o}</button>
            ))}
          </div>
        </div>
      )}

      {/* Lista vazia */}
      {!itens.length && (
        <div className="px-4">
          {/* Primeiro minuto: ver o resultado antes de escrever o que quer que seja. */}
          <div className="pj-claro" style={{ marginTop: 12, padding: 18, borderRadius: 24, background: "#084c39", color: "#fff" }}>
            <p className="font-display" style={{ fontSize: 25, fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1.15 }}>Experimenta com 6 básicos</p>
            <p style={{ fontSize: 15, color: "#e3efe9", marginTop: 6, lineHeight: 1.45 }}>
              {LISTA_ARRANQUE.itens.map(a => a.nome).join(", ").replace(/, (.)/g, (_, c) => `, ${c.toLowerCase()}`)}. Vês em segundos onde fica mais barato, em {N_COMPARADAS} supermercados.
            </p>
            <button onClick={() => arrancar("lista")} className="pj-tap press w-full flex items-center justify-center"
              style={{ gap: 6, marginTop: 14, minHeight: 52, borderRadius: 16, border: 0, background: "var(--pj-acao)", color: "var(--pj-acao-texto)", fontSize: 17, fontWeight: 700 }}>
              Comparar já <ChevronRight size={19} aria-hidden />
            </button>
          </div>
          <p className="px-1" style={{ marginTop: 14, fontSize: 14.5, color: "var(--pj-text-muted)", lineHeight: 1.5 }}>
            Ou escreve os teus artigos acima.
          </p>
          <button onClick={() => abrirColar()} className="pj-tap press w-full flex items-center justify-center" style={{ ...botaoLista, marginTop: 10 }}>
            <ClipboardPaste size={18} aria-hidden /> Colar lista do WhatsApp
          </button>
          {/* As minhas listas e, por baixo, as listas prontas recomendadas */}
          {(() => {
            // As minhas primeiro; a recomendada fica sempre por baixo (até ser copiada).
            const deVazia = [...guardadas, ...prontasPorGuardar(guardadas)];
            return deVazia.length > 0 && (
            <>
              <div className="flex items-center justify-between" style={{ padding: "16px 0 0 4px" }}>
                <h3 style={rotulo}>Começar com uma lista</h3>
                <button onClick={() => abrirGuardadas()} className="pj-tap" style={{ minHeight: 40, padding: "0 4px 0 12px", background: "transparent", border: 0, fontSize: 13.5, fontWeight: 600, color: "var(--pj-text-muted)" }}>
                  Gerir
                </button>
              </div>
              <ul>
                {deVazia.map((l, i) => (
                  <li key={l.id} style={{ listStyle: "none", borderTop: i ? "1px solid var(--pj-subtle)" : "none" }}>
                    <button onMouseDown={e => e.preventDefault()} onClick={() => usarGuardada(l)} disabled={!l.itens.length} className="pj-tap w-full flex items-center text-left"
                      aria-label={`Usar a lista ${l.nome}, ${nArtigos(l.itens.length)}`}
                      style={{ gap: 12, minHeight: 56, padding: "6px 4px", background: "transparent", border: 0 }}>
                      <span aria-hidden className="flex items-center justify-center flex-none" style={{ width: 34, height: 34, borderRadius: 10, background: "var(--pj-brand-wash)", color: "var(--pj-brand-ink)" }}>
                        {l.pronta ? <ShoppingBasket size={16} /> : <Bookmark size={16} />}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="truncate" style={{ display: "block", fontSize: 15, fontWeight: 600, color: "var(--pj-text)" }}>{l.nome}</span>
                        <span className="truncate" style={{ display: "block", fontSize: 12.5, color: "var(--pj-text-faint)", marginTop: 1 }}>
                          {l.pronta ? `Recomendada · ${nArtigos(l.itens.length)}` : `${nArtigos(l.itens.length)} · ${quando(l)}`}
                        </span>
                      </span>
                      <span className="flex-none" style={{ fontSize: 14, fontWeight: 600, color: "var(--pj-brand-ink)" }}>Usar</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
            );
          })()}
          {iniciais.length > 0 && (
            <>
              <h3 style={{ ...rotulo, padding: "22px 4px 4px" }}>{iniciais.some(s => s.origem !== "comparados") ? "Sugestões" : "Já comparaste"}</h3>
              <ul>
                {iniciais.map((s, i) => (
                  <li key={s.nome} style={{ listStyle: "none", borderTop: i ? "1px solid var(--pj-subtle)" : "none" }}>
                    <button onMouseDown={e => e.preventDefault()} onClick={() => juntar(s.nome)} className="pj-tap w-full flex items-center text-left"
                      style={{ gap: 12, minHeight: 48, padding: "0 4px", background: "transparent", border: 0, fontSize: 15, color: "var(--pj-text)" }}>
                      <Plus size={16} aria-hidden style={{ color: "var(--pj-brand-ink)" }} />
                      <span className="flex-1">{s.nome}</span>
                      {s.origem === "epoca" && <span style={{ fontSize: 12.5, color: "var(--pj-text-faint)" }}>Da época</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      {itens.length > 0 && !nPend && (
        <p className="px-5" style={{ marginTop: 18, fontSize: 14.5, color: "var(--pj-text-muted)", lineHeight: 1.5 }}>
          Tudo comprado.
        </p>
      )}

      {/* Resumo e "Limpar lista": tira tudo de uma vez (com Anular) */}
      {itens.length > 0 && (
        <div className="px-4" style={{ marginTop: 4 }}>
          <div role="progressbar" aria-label="Artigos já comprados" aria-valuemin={0} aria-valuemax={itens.length} aria-valuenow={feitos.length} style={{ height: 8, borderRadius: 4, overflow: "hidden", background: "var(--pj-subtle)" }}>
            <div className="pj-barra-cheia" style={{ height: 8, borderRadius: 4, width: `${(feitos.length / itens.length) * 100}%`, background: "var(--pj-brand)" }} />
          </div>
        </div>
      )}
      {itens.length > 0 && (
        <div className="px-4 flex items-center justify-between" style={{ marginTop: 2 }}>
          <span className="pj-num" style={{ fontSize: 15, color: "var(--pj-text-muted)", paddingLeft: 2 }}>
            {feitos.length ? <><strong style={{ color: "var(--pj-text)" }}>{feitos.length} de {itens.length}</strong> no carrinho</> : nPend === 1 ? "1 por comprar" : `${nPend} por comprar`}
          </span>
          <button onClick={() => tirar(itens.map(i => i.id), itens.length === 1 ? "Lista limpa (1 artigo)" : `Lista limpa (${itens.length} artigos)`)}
            className="pj-tap flex items-center" style={{ gap: 6, minHeight: 44, padding: "0 2px 0 12px", background: "transparent", border: 0, fontSize: 14, fontWeight: 600, color: "var(--pj-text-muted)" }}>
            <Trash2 size={16} aria-hidden /> Limpar lista
          </button>
        </div>
      )}

      {nPend > 0 && (
        <div className="px-4 flex" style={{ gap: 8, marginTop: 4 }}>
          <button onClick={() => setVerLoja({ linhas: linhasValidas ? comparacao.linhas : null, loja: resumoAtual?.loja || null })} aria-haspopup="dialog" className="pj-tap press flex-1 flex items-center justify-center" style={botaoLista}>
            <ShoppingCart size={18} aria-hidden /> Modo loja
          </button>
          <button onClick={() => abrirColar()} aria-haspopup="dialog" className="pj-tap press flex-1 flex items-center justify-center" style={botaoLista}>
            <ClipboardPaste size={18} aria-hidden /> Colar lista
          </button>
        </div>
      )}

      {/* Por comprar */}
      {grupos.map(g => (
        <section key={g.categoria || "todos"} className="px-4" style={{ marginTop: g.categoria ? 14 : 4 }} aria-label={g.categoria || "Por comprar"}>
          {g.categoria && <h3 style={{ ...rotulo, padding: "6px 0 2px" }}>{g.categoria}</h3>}
          <ul>
            {g.itens.map((it, i) => (
              <Linha key={it.id} item={it} selo={selos.get(String(it.id))} aSair={aSair.has(it.id)} primeira={!i} editando={editando === it.id}
                onMarcar={() => marcar(it.id)}
                onEditar={() => setEditando(e => e === it.id ? null : it.id)}
                onQty={d => setItens(prev => (it.kg ? alterarKg : alterarQty)(prev, it.id, d))}
                onDefinirQty={n => setItens(prev => definirQty(prev, it.id, n))}
                onRemover={() => tirar([it.id], `«${it.nome}» removido`)} />
            ))}
          </ul>
        </section>
      ))}

      {/* Guardar esta lista (ou: já está guardada) */}
      {nPend > 0 && (() => {
        const igual = guardadas.find(l => mesmaLista(l, itens));
        return (
          <div className="px-4" style={{ marginTop: 14 }}>
            {/* 02/12/2026: o lembrete só aparecia dentro da folha do resultado
                — 0 lembretes desde sempre, e com a comparação automática a
                folha abre-se ainda menos. Fica aqui, depois da lista, quando
                já há onde comparar. */}
            {nPend >= 2 && <div style={{ marginBottom: 8 }}><LembreteCompras itens={pendentes} resumo={resumoAtual} compacto /></div>}
            <button onClick={() => abrirGuardadas(igual ? { detalhe: igual.id } : { modo: "guardar" })} className="pj-tap flex items-center"
              style={{ gap: 8, minHeight: 44, padding: "0 2px", background: "transparent", border: 0, fontSize: 14, fontWeight: 600, color: igual ? "var(--pj-text-muted)" : "var(--pj-brand-ink)" }}>
              {igual
                ? <><BookmarkCheck size={17} aria-hidden /> <span className="truncate">Guardada como «{igual.nome}»</span></>
                : <><BookmarkPlus size={17} aria-hidden /> Guardar esta lista para a próxima</>}
            </button>
          </div>
        );
      })()}

      {/* Comprados — recolhidos */}
      {feitos.length > 0 && (
        <section className="px-4" style={{ marginTop: 22 }}>
          <div className="flex items-center justify-between" style={{ borderTop: "1px solid var(--pj-border)" }}>
            <button onClick={() => setVerComprados(v => !v)} aria-expanded={verComprados} className="pj-tap flex items-center"
              style={{ gap: 6, minHeight: 48, background: "transparent", border: 0, fontSize: 14, fontWeight: 600, color: "var(--pj-text-muted)" }}>
              Comprados ({feitos.length})
              <ChevronDown size={16} style={{ transform: verComprados ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
            </button>
            <button onClick={() => tirar(feitos.map(i => i.id), feitos.length === 1 ? "1 artigo limpo" : `${feitos.length} artigos limpos`)} className="pj-tap"
              style={{ minHeight: 44, padding: "0 4px 0 12px", background: "transparent", border: 0, fontSize: 14, fontWeight: 600, color: "var(--pj-text-muted)" }}>
              Limpar
            </button>
          </div>
          {verComprados && (
            <ul>
              {feitos.map((it, i) => (
                <Linha key={it.id} item={it} primeira={!i} editando={false} onMarcar={() => marcar(it.id)} onEditar={() => {}} onQty={() => {}} onDefinirQty={() => {}}
                  onRemover={() => tirar([it.id], `«${it.nome}» removido`)} />
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Em baixo: "Anular" e a ação principal. Vão para o <body>: o separador
          anima com transform, e um position: fixed lá dentro ficava preso a ele. */}
      {noBrowser && (temAcao || anular) && createPortal(
        <div className="pj-acao-lista fixed z-30 inset-x-0 pointer-events-none">
          <div className="max-w-md mx-auto px-4 flex flex-col pointer-events-auto" style={{ gap: 8 }}>
            {anular && (
              <div role="status" className="flex items-center justify-between" style={{ gap: 8, padding: "4px 4px 4px 16px", borderRadius: 14, background: "var(--pj-text)", color: "var(--pj-surface)" }}>
                <span className="truncate" style={{ fontSize: 14 }}>{anular.texto}</span>
                <button onClick={desfazer} className="pj-tap flex-none" style={{ minHeight: 44, padding: "0 14px", background: "transparent", border: 0, fontSize: 14, fontWeight: 700, color: "var(--pj-surface)" }}>
                  Anular
                </button>
              </div>
            )}
            {temAcao && (
              <button ref={acaoRef} onClick={() => comparar()} className="pj-tap press w-full text-left flex items-center relative overflow-hidden"
                style={{ gap: 12, minHeight: 64, padding: "12px 16px", borderRadius: 16, border: 0, background: "var(--pj-brand)", color: "#fff", boxShadow: "0 10px 28px -12px rgba(11,107,79,0.6)" }}>
                <span className="flex-1 min-w-0">
                  {aComparar ? (
                    <span role="status" style={{ display: "block", fontSize: 15, fontWeight: 600 }}>A ver os preços… {comparacao.feitos} de {Math.min(nPend, MAX_ARTIGOS)}</span>
                  ) : resumoAtual ? (
                    <>
                      <span className="truncate" style={{ display: "block", fontSize: 15, fontWeight: 600 }}>
                        Mais barata no {resumoAtual.nome} · <span className="pj-num">{eur(resumoAtual.total, 2)} €</span>
                      </span>
                      <span style={{ display: "block", fontSize: 13, opacity: 0.85, marginTop: 2 }}>
                        {resumoAtual.com < resumoAtual.de ? `${resumoAtual.com} de ${resumoAtual.de} artigos · ` : ""}{resumoAtual.poupanca >= 0.01 ? <>Poupas <span className="pj-num">{eur(resumoAtual.poupanca, 2)} €</span> · ver detalhe</> : resumoAtual.com < resumoAtual.de ? "ver detalhe" : "Ver detalhe"}
                      </span>
                    </>
                  ) : (
                    <>
                      <span style={{ display: "block", fontSize: 15, fontWeight: 600 }}>Onde fica mais barata?</span>
                      <span style={{ display: "block", fontSize: 13, opacity: 0.85, marginTop: 2 }}>
                        Comparar {Math.min(nPend, MAX_ARTIGOS)} artigos em {N_COMPARADAS} supermercados
                      </span>
                    </>
                  )}
                </span>
                {!aComparar && <ChevronRight size={20} aria-hidden className="flex-none" />}
                {aComparar && (
                  <span aria-hidden className="absolute left-0 bottom-0" style={{ height: 3, background: "rgba(255,255,255,0.75)", transition: "width .3s", width: `${Math.round((comparacao.feitos / Math.max(1, Math.min(nPend, MAX_ARTIGOS))) * 100)}%` }} />
                )}
              </button>
            )}
          </div>
        </div>
      , document.body)}

      {/* Resultado — folha por cima da lista */}
      {verResultado && comparacao.linhas && createPortal(
        <Folha titulo="Onde fica mais barata" onFechar={() => { setVerResultado(false); requestAnimationFrame(() => acaoRef.current?.focus()); }}>
          <ResultadoLista linhas={comparacao.linhas} moldura={false} onResumo={aoResumo} onCriarConta={onCriarConta ? () => { setVerResultado(false); onCriarConta(); } : null}
            onEscolher={(id, escolha) => setItens(prev => prev.map(x => x.id === id ? (escolha ? { ...x, escolha } : (({ escolha: _, ...resto }) => resto)(x)) : x))}
            onAtualizar={() => comparar(true)}
            depoisDaAcao={<LembreteCompras itens={pendentes} compacto />} />
          <FoiUtil contexto="lista" />
        </Folha>,
        document.body,
      )}

      {colar !== null && createPortal(
        <Folha titulo="Colar lista" onFechar={() => setColar(null)}>
          <ColarLista inicial={colar} catalogo={catalogo} onJuntar={juntarColada} />
        </Folha>,
        document.body,
      )}

      {verLoja && createPortal(
        <Folha titulo="Modo loja" cheia onFechar={() => setVerLoja(null)}>
          <ModoLoja itens={itens} aSair={aSair} linhas={verLoja.linhas} lojaSugerida={verLoja.loja} onMarcar={marcar} />
        </Folha>,
        document.body,
      )}

      {/* As minhas listas — guardar a atual, usar, editar ou apagar */}
      {verGuardadas && createPortal(
        <Folha titulo="As minhas listas" alta={guardadas.length > 2} onFechar={fecharGuardadas}>
          <ListasGuardadas listas={guardadas} itens={itens} inicio={verGuardadas} onMudar={mudarGuardadas}
            onUsar={usarGuardada} carregarCatalogo={carregarCatalogo} />
        </Folha>,
        document.body,
      )}

      {/* Convite: alguém partilhou uma lista */}
      {convite && createPortal(
        <Folha titulo="Lista partilhada" onFechar={limparConvite}>
          <div style={{ padding: "16px 16px 20px" }}>
            {convite.estado === "a-ver" && <p role="status" style={{ fontSize: 14, color: "var(--pj-text-muted)", padding: "8px 0 16px" }}>A abrir a lista…</p>}
            {convite.estado === "erro" && (
              <>
                <h3 style={{ fontSize: 17, fontWeight: 600, color: "var(--pj-text)" }}>Lista não encontrada</h3>
                <p style={{ fontSize: 14, color: "var(--pj-text-muted)", lineHeight: 1.5, marginTop: 6 }}>O link pode estar errado ou a lista já não existe. Pede a quem a partilhou para enviar o link outra vez.</p>
                <button onClick={limparConvite} className="pj-tap w-full" style={{ marginTop: 18, minHeight: 50, borderRadius: 14, border: 0, fontSize: 15, fontWeight: 600, background: "var(--pj-brand)", color: "#fff" }}>Continuar</button>
              </>
            )}
            {convite.estado === "pronto" && (() => {
              const novaLigacao = listaId && listaId !== convite.id;
              const extras = !novaLigacao ? juntarPartilhada(convite.itens, itens).extras : 0;
              const pend = convite.itens.filter(i => !i.feito);
              return (
                <>
                  <h3 style={{ fontSize: 18, fontWeight: 700, color: "var(--pj-text)" }}>Alguém partilhou uma lista contigo</h3>
                  <p style={{ fontSize: 14, color: "var(--pj-text-muted)", lineHeight: 1.5, marginTop: 6 }}>
                    {convite.itens.length
                      ? <>{pend.length === 1 ? "1 artigo por comprar" : `${pend.length} artigos por comprar`}: {pend.slice(0, 5).map(i => i.nome).join(", ")}{pend.length > 5 ? "…" : ""}.</>
                      : "A lista ainda está vazia."}
                  </p>
                  <p style={{ fontSize: 13.5, color: "var(--pj-text-muted)", lineHeight: 1.5, marginTop: 10, padding: "10px 12px", borderRadius: 12, background: "var(--pj-brand-wash)" }}>
                    {novaLigacao
                      ? "Vais passar a ver e editar esta lista, em vez da que tinhas partilhada. A outra continua a funcionar para quem a tem."
                      : extras > 0
                        ? `${extras === 1 ? "O artigo que já tinhas fica junto" : `Os ${extras} artigos que já tinhas ficam juntos`} a esta lista. Quem tem o link vê e edita, em tempo real.`
                        : "Quem tem o link vê e edita a lista, em tempo real. Os artigos que marcares ficam marcados para todos."}
                  </p>
                  <button onClick={aceitarConvite} className="pj-tap w-full" style={{ marginTop: 18, minHeight: 50, borderRadius: 14, border: 0, fontSize: 15, fontWeight: 600, background: "var(--pj-brand)", color: "#fff" }}>
                    Abrir no PoupeJá
                  </button>
                  <button onClick={limparConvite} className="pj-tap w-full" style={{ marginTop: 6, minHeight: 46, background: "transparent", border: 0, fontSize: 14, fontWeight: 600, color: "var(--pj-text-muted)" }}>
                    Agora não
                  </button>
                </>
              );
            })()}
          </div>
        </Folha>,
        document.body,
      )}

      {/* Todos os artigos — folha com as categorias do catálogo */}
      {verCatalogo && createPortal(
        <Folha titulo="Todos os artigos" alta onFechar={() => { setVerCatalogo(false); requestAnimationFrame(() => catalogoRef.current?.focus()); }}>
          {!catalogo ? (
            <p role="status" style={{ padding: 16, fontSize: 14, color: "var(--pj-text-muted)" }}>A carregar…</p>
          ) : (() => {
            const cat = catAtiva || catalogo.CATEGORIAS[0];
            return (
              <>
                <div className="sticky z-10 flex overflow-x-auto no-scrollbar" role="tablist" aria-label="Categorias"
                  style={{ top: 57, gap: 8, padding: "10px 16px", background: "var(--pj-card)", borderBottom: "1px solid var(--pj-subtle)" }}>
                  {catalogo.CATEGORIAS.map(c => (
                    <button key={c} role="tab" aria-selected={c === cat} onClick={e => {
                        setCatAtiva(c);
                        // Categoria nova começa no topo; a pastilha escolhida fica à vista.
                        const painel = e.currentTarget.closest(".pj-folha-painel");
                        if (painel) painel.scrollTop = 0;
                        e.currentTarget.scrollIntoView({ inline: "center", block: "nearest" });
                      }} className="pj-tap flex-none"
                      style={{ minHeight: 40, padding: "0 14px", borderRadius: 999, fontSize: 13.5, fontWeight: 600, whiteSpace: "nowrap",
                        border: c === cat ? "1px solid var(--pj-brand)" : "1px solid var(--pj-border)",
                        background: c === cat ? "var(--pj-brand)" : "transparent", color: c === cat ? "#fff" : "var(--pj-text-muted)" }}>
                      {c}
                    </button>
                  ))}
                </div>
                <div role="tabpanel" aria-label={cat}>
                <ul style={{ padding: "0 16px 16px" }}>
                  {catalogo.CATS[cat].items.map((it, i) => {
                    const na = pendentes.find(x => semAcentos(x.nome) === semAcentos(it.nome));
                    return (
                      <li key={it.nome} style={{ listStyle: "none", borderTop: i ? "1px solid var(--pj-subtle)" : "none" }}>
                        <button onClick={() => juntar(it.nome, { foco: false })} className="pj-tap w-full flex items-center justify-between text-left"
                          aria-label={na ? `${it.nome}, na lista (${na.qty || 1}). Juntar mais um` : `Juntar ${it.nome}`}
                          style={{ gap: 12, minHeight: 48, padding: "0 4px", background: "transparent", border: 0 }}>
                          <span style={{ fontSize: 15.5, color: "var(--pj-text)" }}>{it.nome}</span>
                          {na ? (
                            <span className="pj-num flex items-center flex-none" style={{ gap: 6, fontSize: 13.5, fontWeight: 600, color: "var(--pj-brand-ink)" }}>
                              <Check size={16} aria-hidden /> {(na.qty || 1) > 1 ? `${na.qty}×` : "Na lista"}
                            </span>
                          ) : (
                            <Plus size={18} aria-hidden className="flex-none" style={{ color: "var(--pj-text-faint)" }} />
                          )}
                        </button>
                      </li>
                    );
                  })}
                  {/* Não está no catálogo? Escreve-se aqui e fica nesta categoria. */}
                  <li style={{ listStyle: "none", borderTop: "1px solid var(--pj-subtle)", paddingTop: 12 }}>
                    <label htmlFor="pj-lista-outro" style={{ display: "block", fontSize: 14, fontWeight: 600, color: "var(--pj-text)", marginBottom: 8 }}>
                      Outro <span style={{ fontWeight: 500, color: "var(--pj-text-muted)" }}>· não está na lista? Escreve-o</span>
                    </label>
                    <form className="flex items-center" style={{ gap: 8 }}
                      onSubmit={e => { e.preventDefault(); if (outro.trim()) { juntar(outro, { foco: false, categoria: cat }); setOutro(""); } }}>
                      <input id="pj-lista-outro" value={outro} onChange={e => setOutro(e.target.value)} placeholder={catalogo.EXEMPLO_OUTRO?.[cat] ? `Ex.: ${catalogo.EXEMPLO_OUTRO[cat]}…` : "Escreve o nome do artigo"}
                        autoComplete="off" enterKeyHint="done" className="flex-1 min-w-0 focus:outline-none"
                        style={{ height: 46, padding: "0 14px", borderRadius: 12, fontSize: 16, color: "var(--pj-text)", background: "var(--pj-surface)", border: "1px solid var(--pj-border)" }} />
                      <button type="submit" disabled={!outro.trim()} aria-label={`Juntar outro artigo em ${cat}`} className="pj-tap flex items-center justify-center flex-none"
                        style={{ width: 46, height: 46, borderRadius: 12, border: 0, background: outro.trim() ? "var(--pj-brand)" : "var(--pj-subtle)", color: outro.trim() ? "#fff" : "var(--pj-text-faint)" }}>
                        <Plus size={18} />
                      </button>
                    </form>
                  </li>
                </ul>
                </div>
              </>
            );
          })()}
        </Folha>,
        document.body,
      )}
    </div>
  );

}

/*
 * Folha de baixo (resultado, todos os artigos): fecha com o X, o fundo, Esc ou o
 * "voltar" do Android (empilha uma entrada no histórico enquanto está
 * aberta — senão o "voltar" saía da lista com a folha por cima).
 */
function Folha({ titulo, alta = false, cheia = false, onFechar, children }) {
  const fecharRef = useRef(null);
  const fechar = () => {
    if (window.history.state?.pj === "folha") window.history.back(); // o popstate fecha
    else onFechar();
  };
  useEffect(() => {
    fecharRef.current?.focus();
    window.history.pushState({ pj: "folha" }, "");
    const aoVoltar = () => onFechar();
    const tecla = (e) => e.key === "Escape" && fechar();
    window.addEventListener("popstate", aoVoltar);
    window.addEventListener("keydown", tecla);
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("popstate", aoVoltar);
      window.removeEventListener("keydown", tecla);
      document.body.style.overflow = antes;
      // Fechou sem ser pelo "voltar" (ex.: Atualizar): tira a entrada que pôs.
      if (window.history.state?.pj === "folha") window.history.back();
    };
  }, []);
  return (
    <div className="pj-folha fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="pj-folha-fundo absolute inset-0" onClick={fechar} style={{ background: "rgba(20,35,28,0.45)" }} />
      <div className="pj-folha-painel relative w-full max-w-md overflow-y-auto" style={{ maxHeight: cheia ? "100dvh" : "88vh", height: cheia ? "100dvh" : alta ? "88vh" : undefined, borderRadius: cheia ? 0 : "20px 20px 0 0", background: "var(--pj-card)", paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="sticky top-0 z-10 flex items-center justify-between" style={{ padding: "6px 6px 6px 16px", background: "var(--pj-card)", borderBottom: "1px solid var(--pj-subtle)" }}>
          <h2 style={{ fontSize: 15, fontWeight: 600, color: "var(--pj-text)" }}>{titulo}</h2>
          <button ref={fecharRef} onClick={fechar} aria-label="Fechar" className="pj-tap flex items-center justify-center"
            style={{ width: 44, height: 44, background: "transparent", border: 0, color: "var(--pj-text-muted)" }}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
