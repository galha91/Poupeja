import { useState, useEffect } from "react";
import { CartaoEmentasInicio } from "./DestaqueEmentas";
import dynamic from "next/dynamic";
import {
  Store, Fuel, Bell, Receipt, ChevronRight, CalendarClock,
  Flame, ListChecks, Landmark, Calculator, Gift, User, PiggyBank,
} from "lucide-react";
import LogoLoja from "./LogoLoja";
import JantarInicio from "./JantarInicio";
import CartaoImportar from "./CartaoImportar";
import { TopoPrimeiraVisita, FalaramDeNos } from "./InicioTopo";
import { embutivel } from "./lib/folhetos-embed";
import Divisoria from "./Divisoria";
import { calcularEstado } from "./lib/desafios";
import { N_COMPARADAS } from "./lib/cobertura";
import { lerUltimoResumo } from "./lib/resumoLista";
import { proximaConta, quandoPagar } from "./lib/contasMes";
import { lerUsos, ordenarPorUso } from "./lib/usos";
import { TopoVolta, CombustivelVolta, AtalhosVolta, EmailCombustivel } from "./InicioVolta";
import { eur } from "./lib/formato";
import { lerRegistos, somarPeriodos } from "./lib/poupancaListas";
import { campanhaAtiva, hojeEmLisboa } from "./lib/campanhas";
import SubscreverFolhetos from "./SubscreverFolhetos";
import { mostrarIRS } from "./lib/atalhos";
import { evento } from "./lib/analytics";
import { slugify } from "./lib/slug";
import { lerDescontos, aplicarDescontos } from "./lib/descontosCombustivel";
import { lerTipoCombustivel } from "./lib/tipoCombustivel";

// O leitor de folhetos só faz falta ao abrir um: descarrega-se nessa altura.
const FolhetoViewer = dynamic(() => import("./FolhetoViewer"), { ssr: false });

/*
 * Combustível na 1.ª visita: uma linha com o preço mais baixo, por baixo do
 * jantar. Ao carregar fica o mesmo espaço, para a página não saltar.
 */
function LinhaCombustivel({ gasoleo, onAbrir }) {
  const { dados, falhou } = gasoleo;
  const onde = !dados || dados.nivel === "pais" ? "no país" : dados.nivel === "exata" ? "perto de ti" : dados.cidade ? `perto de ${dados.cidade}` : "perto de ti";
  return (
    <button onClick={onAbrir} className="pj-tap press w-full text-left flex items-center anim-up anim-up-2"
      style={{ gap: 12, marginTop: 22, padding: "18px 16px", minHeight: 80, borderRadius: 20, background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}>
      <Fuel size={26} strokeWidth={1.8} aria-hidden="true" style={{ color: "var(--pj-brand-ink)", flexShrink: 0 }} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 16, fontWeight: 600, color: "var(--pj-text)", lineHeight: 1.3 }}>Combustível perto de ti</span>
        <span className="truncate" style={{ display: "block", fontSize: 14, color: "var(--pj-text-muted)", marginTop: 2 }}>
          {dados ? `${dados.tipo || "Gasóleo"} ${onde}, DGEG` : falhou ? "Vê os postos mais baratos" : "A ver os preços de hoje…"}
        </span>
      </span>
      {dados
        ? <span className="font-display pj-num" style={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.03em", color: "var(--pj-brand-ink)", whiteSpace: "nowrap" }}>{eur(dados.preco, 3)} €</span>
        : <ChevronRight size={18} aria-hidden="true" style={{ color: "var(--pj-text-faint)", flexShrink: 0 }} />}
    </button>
  );
}

/*
 * Campanha da época (Black Friday, Ceia de Natal): um cartão pequeno por
 * baixo das ementas, para quem já usa a app. Quem o dispensa não o volta a
 * ver nessa campanha. Quem chega pela primeira vez não o vê: o primeiro
 * ecrã já tem demasiadas portas.
 */
function CartaoCampanha() {
  // Decidido no 1.º desenho (só se desenha no browser, depois de ler o
  // localStorage): aparecer um instante depois empurrava a lista para baixo.
  const [c, setC] = useState(() => {
    if (typeof window === "undefined") return null;
    const ativa = campanhaAtiva(hojeEmLisboa());
    if (!ativa) return null;
    try {
      if (localStorage.getItem(`poupeja_campanha_${ativa.id}`)) return null;
      // 02/12/2026: 1 663 vistas e 16 toques (1%) numa semana — e só 1 pessoa
      // o dispensou, por isso aparecia sempre às mesmas. Agora no máximo 3
      // vezes por pessoa (uma por dia); depois sai sozinho.
      const vistas = JSON.parse(localStorage.getItem(`poupeja_campanha_${ativa.id}_vistas`) || "[]");
      const hoje = hojeEmLisboa();
      if (vistas.length >= 3 && !vistas.includes(hoje)) return null;
    } catch {}
    return ativa;
  });
  useEffect(() => {
    if (!c) return;
    try {
      const k = `poupeja_campanha_${c.id}_vistas`, hoje = hojeEmLisboa();
      const vistas = JSON.parse(localStorage.getItem(k) || "[]");
      if (!vistas.includes(hoje)) localStorage.setItem(k, JSON.stringify([...vistas, hoje].slice(-3)));
    } catch {}
    evento("inicio_campanha", { id: c.id, acao: "visto" });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!c) return null;
  function dispensar() {
    try { localStorage.setItem(`poupeja_campanha_${c.id}`, "1"); } catch {}
    evento("inicio_campanha", { id: c.id, acao: "dispensado" });
    setC(null);
  }
  return (
    <div className="flex items-center anim-up" style={{ gap: 12, marginTop: 14, padding: "12px 12px 12px 14px", borderRadius: 14, background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}>
      <a href={c.href} onClick={() => evento("inicio_campanha", { id: c.id, acao: "aberto" })} className="flex items-center no-underline" style={{ gap: 12, flex: 1, minWidth: 0, color: "inherit" }}>
        <span aria-hidden="true" style={{ fontSize: 24, flexShrink: 0 }}>{c.emoji}</span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 16, fontWeight: 700, color: "var(--pj-text)" }}>{c.titulo}</span>
          <span style={{ display: "block", fontSize: 14, color: "var(--pj-text-muted)", marginTop: 1 }}>{c.texto}</span>
        </span>
      </a>
      <button onClick={dispensar} aria-label="Dispensar" className="pj-tap flex items-center justify-center" style={{ width: 44, height: 44, borderRadius: 12, background: "transparent", border: 0, color: "var(--pj-text-faint)", fontSize: 18, flexShrink: 0 }}>×</button>
    </div>
  );
}

function SubscreverInicio() {
  const [mostrar, setMostrar] = useState(false);
  useEffect(() => {
    try { setMostrar(!localStorage.getItem("poupeja_subscrito")); } catch { setMostrar(true); }
  }, []);
  return mostrar ? <SubscreverFolhetos origem="inicio" /> : null;
}

function calcStreak() {
  try {
    const raw = JSON.parse(localStorage.getItem("poupeja_visita_diaria") || "null");
    const hoje = new Date().toISOString().slice(0, 10);
    if (!raw) {
      localStorage.setItem("poupeja_visita_diaria", JSON.stringify({ data: hoje, streak: 1 }));
      return 1;
    }
    if (raw.data === hoje) return raw.streak;
    const ontem = new Date(); ontem.setDate(ontem.getDate() - 1);
    const streak = raw.data === ontem.toISOString().slice(0, 10) ? raw.streak + 1 : 1;
    localStorage.setItem("poupeja_visita_diaria", JSON.stringify({ data: hoje, streak }));
    return streak;
  } catch { return 1; }
}

/* ─── Home redesign: helpers ─── */
function saudacaoHora() {
  const h = new Date().getHours();
  return h < 12 ? "Bom dia" : h < 20 ? "Boa tarde" : "Boa noite";
}

/* ─── Gasóleo mais barato (dados reais DGEG) ─── */
// O combustível da pessoa (escolhido nos Combustíveis); gasóleo por omissão.
function escolherGasoleo(lista, campoTipo) {
  if (!lista?.length) return null;
  const tipo = (lerTipoCombustivel("Gasóleo") || "Gasóleo").toLowerCase();
  const g = lista.filter(x => (x[campoTipo] || "").toLowerCase() === tipo);
  return (g.length ? g : lista).slice().sort((a, b) => a.preco - b.preco)[0] || null;
}

// A rota chama-lhe atualizadoEm; lib/frescura chama-lhe obtidoEm. É a
// mesma coisa: quando fomos buscar os preços à DGEG.
function frescuraDe(j) {
  return { obtidoEm: j.atualizadoEm, dataPreco: j.dataPreco, stale: j.stale };
}

/*
 * Três níveis de "perto", do melhor para o pior. Um resultado só
 * substitui outro se for melhor — os pedidos correm em paralelo e o
 * nacional (que chega primeiro) não pode tapar o local.
 *
 *   exata      — GPS, com autorização dada (agora ou antes)
 *   aproximada — a cidade do IP (/api/onde-estou), sem pedir nada
 *   pais       — o mínimo nacional, para quem nem isso tem
 */
const NIVEL = { pais: 0, aproximada: 1, exata: 2 };

function useGasoleoHoje() {
  const [dados, setDados] = useState(null);      // { preco, marca, distancia?, nivel, cidade?, frescura }
  const [aLocalizar, setALocalizar] = useState(false);
  const [falhou, setFalhou] = useState(false);   // sem preço nacional: quem depende disto mostra outra coisa

  const melhor = (novo) => setDados(prev => (prev && NIVEL[prev.nivel] > NIVEL[novo.nivel]) ? prev : novo);

  function buscarPerto(lat, lon, nivel, cidade = null) {
    if (nivel === "exata") setALocalizar(true);
    return fetch(`/api/combustiveis?lat=${lat}&lon=${lon}&raio=15`)
      .then(r => r.json())
      .then(j => {
        if (!j.success) return;
        // O mesmo "o meu desconto" da Mobilidade: o herói mostra o que a pessoa paga.
        const best = escolherGasoleo(aplicarDescontos(j.estacoes, lerDescontos()), "tipoLabel");
        // O concelho do posto mais PERTO (não o do mais barato, que pode ser
        // o concelho vizinho): é o do email semanal que se oferece.
        const maisPerto = (j.estacoes || []).filter(e => e.municipio && e.distancia != null)
          .sort((a, b) => a.distancia - b.distancia)[0];
        const concelho = maisPerto ? { slug: slugify(maisPerto.municipio), nome: maisPerto.municipio } : null;
        if (best) melhor({ preco: best.preco, desconto: best.desconto, marca: best.marca || best.nome, distancia: best.distancia, nivel, cidade, concelho, frescura: frescuraDe(j),
          tipo: best.tipoLabel, lat: best.lat, lon: best.lon, nome: best.nome, municipio: best.municipio });
      })
      .catch(() => {})
      .finally(() => nivel === "exata" && setALocalizar(false));
  }

  useEffect(() => {
    let vivo = true;
    // Preço nacional mais barato — a rede de segurança, sem pedir nada
    fetch("/api/combustiveis")
      .then(r => r.json())
      .then(j => {
        if (!vivo) return;
        const best = j.success ? escolherGasoleo(aplicarDescontos(j.dados, lerDescontos(), "posto"), "tipo") : null;
        if (best) melhor({ preco: best.preco, desconto: best.desconto, marca: best.posto, nivel: "pais", frescura: frescuraDe(j), tipo: best.tipo });
        else setFalhou(true);
      })
      .catch(() => vivo && setFalhou(true));
    // A cidade pelo IP — "perto de Braga" logo à entrada, sem janela de permissão
    fetch("/api/onde-estou")
      .then(r => r.json())
      .then(j => { if (vivo && j.ok) buscarPerto(j.lat, j.lon, "aproximada", j.cidade); })
      .catch(() => {});
    // Se a localização já foi autorizada antes, usa logo a exata
    navigator.permissions?.query?.({ name: "geolocation" })
      .then(p => { if (vivo && p.state === "granted" && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(pos => vivo && buscarPerto(pos.coords.latitude, pos.coords.longitude, "exata"), () => {});
      }}).catch(() => {});
    return () => { vivo = false; };
  }, []);

  function pedirLocalizacao() {
    if (!navigator.geolocation) return;
    setALocalizar(true);
    navigator.geolocation.getCurrentPosition(
      pos => buscarPerto(pos.coords.latitude, pos.coords.longitude, "exata"),
      () => setALocalizar(false)
    );
  }

  return { dados, aLocalizar, falhou, pedirLocalizacao };
}


/* ─── Ecrã Início ─── */
export default function EcraInicio({ user, setTab, goGarantias, abrirEmentas, onAbrirAvisos, onAbrirDefinicoes, onCriarConta, onEntrar, retratoDisponivel = null, onAbrirRetrato, avisosCount = 0, garantiasCount = 0, cabaz = null, melhores = null, jantares = null, custos = null }) {
  const [convPendente] = useState(() => {
    try { return !!localStorage.getItem("poupeja_conversao_pendente"); } catch { return false; }
  });
  // Sem conta, o nome é o "Convidado" técnico — não se trata ninguém assim.
  const primeiroNome = user?.convidado ? "" : (user?.nome?.split(" ")[0] || "");
  const [folhetoAberto, setFolhetoAberto] = useState(null); // folheto aberto dentro da app

  const [totalMes, setTotalMes]       = useState(0);
  const [totalSempre, setTotalSempre] = useState(0);
  const [estadoDesafio, setEstadoDesafio] = useState(null);
  const [folhetos, setFolhetos]   = useState([]);
  const [streak, setStreak]       = useState(0);
  const [lista, setLista]         = useState({ n: 0, usou: false, resumo: null, nomes: [] });
  const [conta, setConta]         = useState(null); // a próxima a pagar
  const [usos, setUsos]           = useState({});
  const [irsUsado, setIrsUsado]   = useState(false);
  // Até ler o localStorage não se sabe quem é quem: escolher o herói antes
  // disso mostrava o de quem explora a toda a gente durante um instante.
  const [lido, setLido]           = useState(false);
  // Poupança das listas comparadas (escolher a loja mais barata), este mês.
  const [poupancaListasMes, setPoupancaListasMes] = useState(0);
  const gasoleo = useGasoleoHoje();
  useEffect(() => {
    try {
      const taloes = JSON.parse(localStorage.getItem("poupeja_taloes") || "[]");
      // As datas dos talões são locais ("2026-09-30"). Comparar com
      // toISOString() — que é UTC — punha um talão de 1 de outubro à
      // meia-noite e meia (hora de verão) a contar para setembro.
      const agora = new Date();
      const chave = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const mesAtual = chave(agora);
      const compras = taloes.filter(t => t.tipo === "compra" && t.valorPoupado > 0);
      const mesDe = t => (t.dataCompra || t.criadoEm || "").slice(0, 7);
      const doMes = compras.filter(t => mesDe(t) === mesAtual);
      const soma = lista => lista.reduce((s, t) => s + (t.valorPoupado || 0), 0);

      setTotalMes(soma(doMes));
      setTotalSempre(soma(compras));
    } catch {}
    try {
      const todos = JSON.parse(localStorage.getItem("poupeja_lista_compras") || "[]");
      const pendentes = todos.filter(i => !i.feito);
      // Já usou a lista (mesmo que tudo esteja comprado, partilhada ou guardada):
      // o cartão da lista não pode desaparecer do Início.
      const usou = todos.length > 0 || !!localStorage.getItem("poupeja_lista_partilhada_id")
        || JSON.parse(localStorage.getItem("poupeja_listas_guardadas") || "[]").length > 0;
      setLista({ n: pendentes.length, usou, resumo: lerUltimoResumo(pendentes), nomes: pendentes.map(i => i.nome) });
      setIrsUsado(!!localStorage.getItem("poupeja_irs"));
    } catch {}
    try {
      setConta(proximaConta(JSON.parse(localStorage.getItem("poupeja_contas") || "[]"), JSON.parse(localStorage.getItem("poupeja_contas_pago") || "{}")));
    } catch {}
    setUsos(lerUsos());
    try { setPoupancaListasMes(somarPeriodos(lerRegistos()).mes); } catch {}
    setEstadoDesafio(calcularEstado());
    setStreak(calcStreak());
    setLido(true);
    fetch("/api/folhetos").then(r => r.json()).then(d => setFolhetos(d.folhetos || [])).catch(() => {});
  }, []);

  // Pesquisa do topo: o ?q= é lido pelo SecaoComparar ao abrir (como nos alertas).
  const pesquisar = (q) => {
    try {
      const u = new URL(window.location.href);
      u.searchParams.set("q", q);
      window.history.replaceState(window.history.state, "", u.pathname + u.search);
    } catch {}
    setTab("mercados", "comparar");
  };

  const verEmentas = () => (abrirEmentas ? abrirEmentas() : setTab("receitas"));
  // Com plano feito, o cartão mostra o jantar da pessoa; sem plano, a sugestão do dia.
  const [temPlano] = useState(() => { try { return !!JSON.parse(localStorage.getItem("poupeja_ementas_plano") || "null")?.dias?.length; } catch { return false; } });

  // Dados derivados para o novo ecrã
  const mesNome   = new Date().toLocaleDateString("pt-PT", { month: "long" });

  // Abrir a lista já a comparar, quando o preço que mostramos não é de agora.
  const abrirLista = (comparar) => {
    if (comparar) try { sessionStorage.setItem("poupeja_arranque", "lista"); } catch {}
    setTab("lista");
  };

  // Quem ainda não fez nada (nem talão, nem lista) está a explorar: o
  // desafio do mês espera por uma primeira ação.
  const explorar = lido && totalSempre <= 0 && lista.n === 0 && !lista.usou && !retratoDisponivel;

  /*
   * O que NÃO está na barra de baixo.
   *
   * Havia aqui três blocos de navegação empilhados — quatro atalhos
   * redondos, nove fichas em "Explorar tudo" e a barra inferior — 13
   * destinos para 10 sítios. Folhetos, Combustíveis e Contas repetiam
   * separadores que já estão permanentemente na barra de baixo (e, nos
   * dois primeiros casos, também a secção que está logo acima nesta
   * página). Os atalhos repetiam mais três.
   *
   * Fica uma lista só, com o que não tem casa fixa. E as descrições —
   * que já existiam no código e nunca chegavam ao ecrã — passam a
   * aparecer: o rótulo diz o nome, a descrição diz para que serve.
   */
  /*
   * Revisto (lista otimizada): a Lista de compras saiu daqui para um
   * cartão próprio no topo; talões e garantias são o mesmo ecrã com
   * duas abas, e passam a uma linha; o IRS só aparece na época. Lojas e
   * Apoios ficam: no telemóvel não têm outra entrada (a barra lateral,
   * onde também estão, só existe no desktop — lá escondem-se daqui).
   */
  const MAIS = [
    { icon: Receipt,    label: "Talões e garantias", desc: garantiasCount > 0 ? `${garantiasCount} ${garantiasCount === 1 ? "garantia a acabar" : "garantias a acabar"}` : "Compras guardadas e prazos de garantia", ir: garantiasCount > 0 ? goGarantias : () => setTab("taloes") },
    { icon: Landmark,   label: "Apoios do Estado",   desc: "Benefícios e prazos (IRS, IMI, abono…)",   ir: () => setTab("apoios"), soMovel: true },
    { icon: Store,      label: "Lojas",              desc: "Moda, eletrónica e desporto",          ir: () => setTab("lojas"), soMovel: true },
    // A Poupança saiu da barra de baixo (deu lugar às Receitas): no telemóvel a entrada fixa é esta.
    { icon: PiggyBank,  label: "A tua poupança",     desc: "Quanto já poupaste, mês a mês",        ir: () => setTab("poupanca"), soMovel: true },
    ...(mostrarIRS(new Date(), irsUsado) ? [{ icon: Calculator, label: "Simulador de IRS", desc: "Estima o teu IRS antes da hora", ir: () => setTab("irs") }] : []),
  ];

  /*
   * Quem volta: o mesmo, em mosaicos e com o número da pessoa. Primeiro o
   * que pede atenção, depois o que tem número, depois o que ela mais abre.
   */
  const poupado = totalSempre > 0 ? (totalMes > 0 ? totalMes : totalSempre) : poupancaListasMes;
  const metaFalta = estadoDesafio && totalMes > 0 && !estadoDesafio.completo ? Math.max(0, estadoDesafio.desafio.meta - estadoDesafio.totalMes) : 0;
  const POR_ID = {
    contas: conta
      ? { icon: CalendarClock, nome: "Próxima conta", valor: `${eur(conta.conta.valor, 2)} €`, texto: `${conta.conta.nome} · ${quandoPagar(conta)}`, alerta: conta.atrasada || conta.dias <= 2 }
      : { icon: CalendarClock, nome: "Contas do mês", texto: "Quanto sai e quando" },
    poupanca: poupado > 0
      ? { icon: PiggyBank, nome: "Poupaste", valor: `${eur(poupado, 2)} €`, texto: metaFalta >= 0.01 ? `Faltam ${eur(metaFalta, 2)} € para a meta` : totalSempre > 0 && totalMes <= 0 ? "desde o início" : `em ${mesNome}` }
      : { icon: PiggyBank, nome: "A tua poupança", texto: "Mês a mês" },
    taloes: garantiasCount > 0
      ? { icon: Receipt, nome: "Garantias", valor: String(garantiasCount), texto: garantiasCount === 1 ? "a acabar em breve" : "a acabarem em breve", alerta: true, ir: goGarantias }
      : { icon: Receipt, nome: "Talões e garantias", texto: "Guarda e não perdes" },
    apoios: { icon: Landmark, nome: "Apoios do Estado", texto: "Vê se tens direito" },
    lojas: { icon: Store, nome: "Lojas", texto: "Moda e eletrónica" },
    lista: { icon: ListChecks, nome: "Lista de compras", texto: `${N_COMPARADAS} supermercados` },
    irs: { icon: Calculator, nome: "Simulador de IRS", texto: "Antes da hora" },
  };
  const ids = ["contas", "poupanca", "taloes", "apoios", "lojas", mostrarIRS(new Date(), irsUsado) ? "irs" : null, lista.n ? null : "lista"].filter(Boolean);
  const peso = (id) => (POR_ID[id].alerta ? 0 : POR_ID[id].valor ? 1 : 2);
  const ordem = ordenarPorUso(ids, usos).sort((x, y) => peso(x) - peso(y));
  // Número par: um mosaico sozinho na última linha ficava solto.
  const atalhos = ordem.slice(0, ordem.length - (ordem.length % 2)).map((id) => ({ id, ir: () => setTab(id), ...POR_ID[id] }));


  return (
    <div className="pj-inicio pb-28" style={{ minHeight: "100vh", background: "var(--pj-surface)", color: "var(--pj-text)" }}>
      {/* Topo verde: cabeçalho e a ação principal, o mesmo desenho para todos. */}
      <div className="pj-topo pj-topo-inicio">
        <svg aria-hidden="true" width="320" height="320" viewBox="0 0 320 320" style={{ position: "absolute", right: -92, top: 122 }}><circle cx="160" cy="160" r="160" fill="var(--pj-topo-relevo)" /></svg>
        <div style={{ position: "relative" }}>
        <div className="flex items-center justify-between anim-up">
          <h1 style={{ fontSize: 16, color: "var(--pj-text-muted)", fontWeight: 500, margin: 0 }}>
            {explorar || !lido ? <span className="font-display" style={{ fontSize: 23, fontWeight: 600, letterSpacing: "-0.01em", color: "var(--pj-text)" }}>PoupeJá</span> : saudacaoHora()}{lido && !explorar && primeiroNome && <>, <span className="capitalize" style={{ color: "var(--pj-text)", fontWeight: 600 }}>{primeiroNome}</span></>}
          </h1>
          <div className="flex items-center" style={{ gap: 16, color: "var(--pj-text)" }}>
            {!explorar && streak >= 2 && <span className="flex items-center" title="Dias seguidos a abrir o PoupeJá" style={{ gap: 4, fontSize: 14, fontWeight: 600, color: "#fff" }}><Flame size={16} aria-hidden="true" /> {streak} dias</span>}
            <button onClick={onAbrirAvisos} className="pj-tap pj-alvo relative flex" aria-label="Avisos">
              <Bell size={21} strokeWidth={1.7} />
              {avisosCount > 0 && <span className="absolute rounded-full" style={{ top: -1, right: -1, width: 7, height: 7, background: "var(--pj-danger)", border: "1.5px solid var(--pj-topo)" }} />}
            </button>
            <button onClick={onAbrirDefinicoes} className="pj-tap flex items-center justify-center" aria-label="Perfil"
              style={{ width: 40, height: 40, borderRadius: "50%", background: "rgba(255,255,255,0.16)", color: "#fff", fontSize: 15, fontWeight: 600 }}>
              {primeiroNome ? primeiroNome[0].toUpperCase() : <User size={17} strokeWidth={2} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {lido && (explorar
          ? <TopoPrimeiraVisita cabaz={cabaz} melhores={melhores} onComparar={(comArtigos) => {
              try { sessionStorage.setItem("poupeja_arranque", comArtigos ? "lista" : "1"); } catch {}
              setTab("lista");
            }} />
          : <TopoVolta lista={lista} onPesquisar={pesquisar} onLista={abrirLista} />)}
        </div>
      </div>

      <div style={{ padding: "0 24px 32px" }}>
        {/* Retrato do mês pronto */}
        {retratoDisponivel && (
          <button onClick={onAbrirRetrato} className="pj-tap w-full text-left flex items-center anim-up"
            style={{ gap: 12, marginTop: 18, padding: "13px 14px", borderRadius: 14, background: "var(--pj-brand)" }}>
            <Gift size={20} strokeWidth={1.8} style={{ color: "#fff", flexShrink: 0 }} />
            <span style={{ flex: 1 }}>
              <span style={{ display: "block", fontSize: 16, fontWeight: 700, color: "#fff" }}>O teu retrato de {retratoDisponivel.mes.nome} está pronto</span>
              <span style={{ display: "block", fontSize: 14, color: "#dcebe4", marginTop: 1 }}>{eur(retratoDisponivel.total, 2)} € poupados. Vê e partilha</span>
            </span>
            <ChevronRight size={16} style={{ color: "#a7cbbb", flexShrink: 0 }} />
          </button>
        )}

        {/* Convidado que já pediu a conta: o lembrete de confirmação fica
            no topo — já começou e falta-lhe um passo. O convite para criar
            conta vai para o fim da página, para quem o quiser. */}
        {user?.convidado && convPendente && (
          <div className="flex items-center anim-up" style={{ gap: 10, marginTop: 18, padding: "11px 14px", borderRadius: 14, background: "var(--pj-brand-wash)" }}>
            <Bell size={16} style={{ color: "var(--pj-brand-ink)", flexShrink: 0 }} />
            <p style={{ fontSize: 15, fontWeight: 600, color: "var(--pj-text)" }}>
              Confirma o teu email para concluíres a conta — enviámos-te um link.
            </p>
          </div>
        )}

        {/*
          * 02/12/2026 — estabilidade (CLS): ~20% das visitas ao Início tinham
          * a página a saltar. Antes de ler o localStorage o ecrã desenhava um
          * espaço de 190 px e, por baixo, já as ementas, a divisória, os
          * folhetos…; depois entrava a 1.ª visita (muito mais alta) e tudo
          * isso descia. Agora, até saber quem é, só o cabeçalho e um espaço
          * do tamanho do ecrã: o conteúdo entra uma vez e nada se mexe.
          */}
        {!lido ? <div aria-hidden="true" style={{ minHeight: "100vh" }} /> : (<>
        {explorar ? (
          <>
            <FalaramDeNos />
            <JantarInicio jantares={jantares} custos={custos} onPlanear={verEmentas} />
            <CartaoImportar onde="inicio" style={{ marginTop: 22 }} />
            <LinhaCombustivel gasoleo={gasoleo} onAbrir={() => { evento("inicio_porta", { acao: "combustivel" }); setTab("mobilidade"); }} />
          </>
        ) : (
          <>
            <CombustivelVolta gasoleo={gasoleo} onVerPostos={() => setTab("mobilidade")} />
            <AtalhosVolta atalhos={atalhos} />
            {/* Com plano, o jantar da pessoa; sem plano, a sugestão do dia. */}
            {temPlano
              ? <CartaoEmentasInicio onAbrir={verEmentas} />
              : <JantarInicio jantares={jantares} custos={custos} onPlanear={verEmentas} />}
            <CartaoImportar onde="inicio" compacto style={{ marginTop: 14 }} />
            <CartaoCampanha />
            <EmailCombustivel dados={gasoleo.dados} />
          </>
        )}

        <Divisoria />

        {/* Folhetos a acabar */}
        {folhetos.length > 0 && (
          <div className="anim-up anim-up-4">
            <div className="flex items-baseline justify-between" style={{ marginBottom: 12 }}>
              {/*
                Chamava-se "Folhetos a acabar" — e não havia lógica de fim
                nenhuma: é a lista do ficheiro, por ordem alfabética. Nada
                aqui sabe que folheto está a acabar, porque não temos as datas
                reais de nenhum deles. Saem todas as lojas, sem "Ver todos".
              */}
              <span className="font-display" style={{ fontSize: 22, fontWeight: 600, color: "var(--pj-text)", letterSpacing: "-0.01em" }}>Folhetos desta semana</span>
              <button onClick={() => setTab("mercados", "folhetos")} className="pj-tap pj-alvo" style={{ fontSize: 15, fontWeight: 600, color: "var(--pj-brand-ink)", background: "none", border: 0 }}>Ver todos</button>
            </div>
            {/* Fila de logótipos em vez de 9 linhas iguais: a lista ocupava
                um ecrã inteiro só com nomes. Desliza para o lado; quem quer
                ver todos tem "Ver todos" no título. */}
            <div className="flex overflow-x-auto" style={{ gap: 8, margin: "0 -24px", padding: "2px 24px 4px", scrollbarWidth: "none" }}>
              {folhetos.map((f, i) => (
                <button key={f.id || i} onClick={() => { evento("inicio_folheto", { loja: f.loja }); embutivel(f.loja) ? setFolhetoAberto(f) : f.url ? window.open(f.url, "_blank", "noopener") : setTab("mercados", "folhetos"); }}
                  className="pj-tap flex flex-col items-center flex-none" aria-label={`Folheto ${f.loja}`}
                  style={{ gap: 7, width: 84, padding: "10px 3px", borderRadius: 18, background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}>
                  <LogoLoja loja={f.loja} size={40} radius={11} bg="#eeece4" />
                  <span className="truncate" style={{ maxWidth: 74, fontSize: 13, fontWeight: 600, color: "var(--pj-text)" }}>{f.loja}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* O resto. Quem volta tem-no em cima, nos atalhos. */}
        {explorar && <div style={{ marginTop: 26, paddingTop: 26, borderTop: "1px solid var(--pj-border)" }}>
          <div className="font-display" style={{ fontSize: 22, fontWeight: 600, color: "var(--pj-text)", letterSpacing: "-0.01em", marginBottom: 6 }}>Mais no PoupeJá</div>
          <div className="flex flex-col">
            {MAIS.map((f, i) => (
              <div key={f.label} className={f.soMovel ? "lg:hidden" : undefined}>
                {i > 0 && <div style={{ height: 1, background: "var(--pj-subtle)" }} />}
                <button onClick={f.ir} className="pj-tap flex items-center w-full text-left" style={{ gap: 12, padding: "11px 0" }}>
                  <span className="flex items-center justify-center flex-none" style={{ width: 36, height: 36, borderRadius: 10, background: "var(--pj-subtle)", color: "var(--pj-text-strong)" }}>
                    <f.icon size={17} strokeWidth={1.8} />
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontSize: 14, fontWeight: 600, color: "var(--pj-text)" }}>{f.label}</span>
                    <span style={{ display: "block", fontSize: 12, color: "var(--pj-text-faint)", marginTop: 1 }}>{f.desc}</span>
                  </span>
                  <ChevronRight size={18} style={{ color: "var(--pj-text-faint)", flex: "none" }} />
                </button>
              </div>
            ))}
          </div>
        </div>}

        {/* Quem chega sem conta (muitas vezes por um artigo) leva o resumo
            semanal por email: é o que o faz voltar. Some depois de subscrever. */}
        {user?.convidado && <SubscreverInicio />}

        {/* Conta: opcional, no fim. Quem chega a explorar não precisa
            dela para nada; quem quiser guardar na cloud encontra-a aqui. */}
        {user?.convidado && !convPendente && (
          <p style={{ marginTop: 28, fontSize: 14, color: "var(--pj-text-muted)", textAlign: "center" }}>
            Queres guardar os teus dados noutros dispositivos?{" "}
            <button onClick={onCriarConta} className="pj-tap pj-alvo" style={{ fontWeight: 600, color: "var(--pj-brand-ink)", textDecoration: "underline", textUnderlineOffset: 2 }}>Criar conta</button>
            {" · "}
            <button onClick={onEntrar} className="pj-tap pj-alvo" style={{ fontWeight: 600, color: "var(--pj-brand-ink)", textDecoration: "underline", textUnderlineOffset: 2 }}>Entrar</button>
          </p>
        )}
        </>)}

      </div>
      {folhetoAberto && <FolhetoViewer folheto={folhetoAberto} onFechar={() => setFolhetoAberto(null)} />}
    </div>
  );
}

/* ─── Ecrã Poupança ─── */
