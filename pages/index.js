import { useState, useEffect, useRef } from "react";
import { jaViuEmentas } from "../DestaqueEmentas";
import dynamic from "next/dynamic";
import Router from "next/router";
import { ID_PARTILHA_RE } from "../lib/listaCompras";

// Cada separador só descarrega o seu código quando é aberto (code-splitting).
// Reduz fortemente o JavaScript inicial da home.
const carregandoSeccao = () => (
  <div className="px-4 py-16 flex flex-col items-center gap-3 text-slate-300">
    <div className="w-8 h-8 rounded-full border-2 border-slate-200 border-t-emerald-500 animate-spin" />
    <span className="text-xs font-bold">A carregar…</span>
  </div>
);
const SecaoComparar    = dynamic(() => import("../SecaoComparar"), { loading: carregandoSeccao });
const SecaoFolhetos    = dynamic(() => import("../SecaoFolhetos"), { loading: carregandoSeccao });
const SecaoEmentas     = dynamic(() => import("../SecaoEmentas"), { loading: carregandoSeccao });
const SecaoLojas       = dynamic(() => import("../SecaoLojas"), { loading: carregandoSeccao });
const SecaoMobilidade  = dynamic(() => import("../SecaoMobilidade"), { loading: carregandoSeccao });
const SecaoTaloes      = dynamic(() => import("../SecaoTaloes"), { loading: carregandoSeccao });
const SecaoListaCompras= dynamic(() => import("../SecaoListaCompras"), { loading: carregandoSeccao });
const SecaoDefinicoes  = dynamic(() => import("../SecaoDefinicoes"), { loading: carregandoSeccao });
const SecaoApoios      = dynamic(() => import("../SecaoApoios"), { loading: carregandoSeccao });
const SecaoContas      = dynamic(() => import("../SecaoContas"), { loading: carregandoSeccao });
const SecaoIRS         = dynamic(() => import("../SecaoIRS"), { loading: carregandoSeccao });
const SecaoPoupanca    = dynamic(() => import("../SecaoPoupanca"), { loading: carregandoSeccao });
import { registarUso } from "../lib/usos";
import EcraInicio from "../EcraInicio";
import LimiteErro from "../LimiteErro";
import ModalCriarConta from "../ModalCriarConta";
import PedirNotificacoes from "../PedirNotificacoes";
import { ativarPush, guardarSubscricao } from "../lib/push";
import { podeMostrar, adiar, lerEstado, guardarEstado, jaTemMotivo, lerMotivo } from "../lib/pushSoft";
import { ModalInstalar, useInstallDetect, BarraInstalacao } from "../InstalarApp";
import { registarModo, EVENTO_PEDIR_INSTALAR } from "../lib/conviteInstalar";
import PainelAvisos from "../PainelAvisos";
import RetratoMes from "../RetratoMes";
import { retratoPorVer, calcularRetrato } from "../lib/retrato";
import EcraAuth, { DefinirNovaPass, sessionParaUser } from "../EcraAuth";
import ConteudoPublicoInicio, { HeadInicio } from "../ConteudoPublicoInicio";
import { supabase } from "../lib/supabase";
import { iniciarSync, pararSync } from "../lib/sync";
import {
  Home, ShoppingCart, Store, Fuel, PiggyBank, Bell, Users, ChefHat,
  Tag, ArrowLeft, Landmark, CalendarClock, Scale,
} from "lucide-react";
import { evento, ecra } from "../lib/analytics";
import { modoExecucao } from "../lib/plataforma";
import { registarAberturaConvidado, registarConversaoConvidado } from "../lib/convidado";

/* Convidado local: sem conta, sem rede. Os dados vivem no localStorage e
   sobem para a conta quando a pessoa se registar (pull() do lib/sync). */
function convidadoLocalNovo() {
  try { localStorage.setItem("poupeja_convidado_local", "1"); } catch {}
  return { id: null, nome: "Convidado", email: null, criado: new Date().toISOString(), convidado: true, local: true };
}

/* ─── nav config ─── */
/* A barra de baixo leva 5 separadores. Com 7 sobravam ~55px cada num
   telemóvel normal, o que obrigava a etiquetas de 8px — ilegíveis.
   As etiquetas dizem o que a pessoa vem fazer, em palavras do dia a dia:
   "Compras" e não "Mercado" (soava a bolsa ou a mercado municipal),
   "Combustível" e não "Mobilidade". As Receitas saíram de um terceiro
   nível (Mercado → Ementas) para a barra: é o que se usa todos os dias
   ("o que faço para o jantar?") e o caminho natural para a lista e os
   preços. A Poupança é um painel de resultados: fica no Início (o
   desafio do mês e a lista "Mais") e na barra lateral do desktop. */
const NAV = [
  { id: "inicio",     label: "Início",      icon: Home },
  { id: "mercados",   label: "Compras",     icon: ShoppingCart },
  { id: "receitas",   label: "Receitas",    icon: ChefHat },
  { id: "contas",     label: "Contas",      icon: CalendarClock },
  { id: "mobilidade", label: "Combustível", icon: Fuel },
];

/* Usados menos vezes. Saem da barra de baixo, mas continuam a um toque
   na lista "Mais" do Início — e a barra lateral do desktop, que tem
   espaço vertical de sobra, mostra-os na mesma. */
const NAV_SECUNDARIO = [
  { id: "poupanca",   label: "Poupança",   icon: PiggyBank },
  { id: "apoios",     label: "Apoios",     icon: Landmark },
  { id: "lojas",      label: "Lojas",      icon: Store },
];
/* Atalhos para dentro de um separador (vêm das notificações dos lembretes). */
const ATALHOS_SUB = {
  garantias:  ["taloes", "garantias"],
  renovacoes: ["contas", "renovacoes"],
  prazos:     ["apoios", "prazos"],
};
/* Atalhos antigos que hoje abrem outro separador (links já publicados,
   emails, notificações e o manifest continuam a funcionar). */
const ATALHOS_ALIAS = { ementas: "receitas" };
function subDoAtalho(tab) {
  if (typeof window === "undefined") return null;
  try {
    const par = ATALHOS_SUB[new URLSearchParams(window.location.search).get("atalho")];
    return par && par[0] === tab ? par[1] : null;
  } catch { return null; }
}
const NAV_IDS = ["inicio","mercados","receitas","contas","mobilidade","poupanca","apoios","lojas","irs","taloes","lista"];

const TITULOS = {
  inicio:     { t: "Olá! Bem-vindo de volta",          s: "Vamos poupar nas compras de hoje?" },
  mercados:   { t: "Compras",                           s: "Preços e folhetos da semana" },
  receitas:   { t: "Receitas",                          s: "O jantar e quanto custa" },
  lojas:      { t: "Lojas",                             s: "Moda, eletrónica e desporto" },
  mobilidade: { t: "Combustível",                       s: "Postos e carregadores" },
  poupanca:   { t: "A tua poupança",                    s: "Quanto já poupaste este mês" },
  apoios:     { t: "Apoios do Estado",                  s: "Benefícios e prazos a não perder" },
  contas:     { t: "Contas",                            s: "Despesas fixas, renovações e crédito" },
  irs:        { t: "Simulador de IRS",                   s: "Estima o teu IRS antes da hora" },
  taloes:     { t: "Os meus talões",                    s: "Compras e garantias num só sítio" },
  lista:      { t: "Lista de compras",                  s: "Os artigos que precisas de comprar" },
};



/*
 * O telemóvel deita fora a página quando se vai ao mapa ou ao banco e se
 * volta; recarregar abria sempre o Início. Numa recarga (ou ao voltar atrás
 * no browser) até 30 minutos depois, abre o ecrã onde se estava. Uma visita
 * nova continua a começar no Início.
 */
const SS_ECRA = "poupeja_ecra";
function ondeFicou() {
  if (window.location.search) return null;
  const tipo = performance.getEntriesByType?.("navigation")?.[0]?.type;
  if (tipo !== "reload" && tipo !== "back_forward" && !document.wasDiscarded) return null;
  const { tab, em } = JSON.parse(sessionStorage.getItem(SS_ECRA) || "null") || {};
  return NAV_IDS.includes(tab) && Date.now() - em < 30 * 60000 ? tab : null;
}

/* ─── Wrapper Mercados ─── */
function SecaoMercados({ inicioAba = "comparar", melhores = null }) {
  const [sub, setSub] = useState(inicioAba === "folhetos" ? "folhetos" : "comparar");
  return (
    <div className="pb-28 pt-4">
      <div className="flex gap-1 p-1 rounded-2xl mx-4 mb-4" style={{ background: "var(--pj-subtle)" }}>
        {[
          { id: "comparar", icon: Scale, label: "Preços" },
          { id: "folhetos", icon: Tag, label: "Folhetos" },
        ].map(o => (
          <button
            key={o.id}
            onClick={() => setSub(o.id)}
            aria-pressed={sub === o.id}
            className={`pj-tap press flex-1 rounded-xl font-semibold transition-all flex items-center justify-center ${sub === o.id ? "shadow-sm" : ""}`}
            style={{ gap: 7, minHeight: 44, fontSize: 15, border: 0, ...(sub === o.id ? { background: "var(--pj-card)", color: "var(--pj-text)" } : { background: "none", color: "var(--pj-text-muted)" }) }}
          >
            <o.icon size={16} aria-hidden /> {o.label}
          </button>
        ))}
      </div>
      {sub === "comparar" && <SecaoComparar melhores={melhores} />}
      {sub === "folhetos" && <SecaoFolhetos />}
    </div>
  );
}

/* ─── Root App ─── */
export default function Pagina({ cabaz = null, melhores = null, custosReceitas = null, jantares = null }) {
  return <><HeadInicio /><PoupeJa cabaz={cabaz} melhores={melhores} custosReceitas={custosReceitas} jantares={jantares} /></>;
}

/*
 * O cabaz básico do Início vem já calculado (lib/cabazInicio: uma linha
 * da tabela paginas_marca, gerada uma vez por dia no GitHub). Chega com o
 * HTML, por isso quem abre a app pela primeira vez vê o preço sem esperar
 * por nenhum pedido. ISR de 6 h: 4 escritas por dia. Sem a linha (ou com
 * mais de 2 dias), o Início mostra a porta "comparar" de sempre.
 */
export async function getStaticProps() {
  const [{ lerCabazInicio }, { lerCustosReceitas }, { proximosJantares }, { cabazCompleto, lerMelhoresArtigos }] = await Promise.all([import("../lib/cabazInicio"), import("../lib/receitasCusto"), import("../lib/receitas/jantarDoDia"), import("../lib/melhoresArtigos")]);
  // Duas linhas pequenas de paginas_marca: o cabaz e o custo por pessoa
  // das receitas (~3 KB), lidas 4 vezes por dia.
  const [lido, custosReceitas] = await Promise.all([lerCabazInicio(), lerCustosReceitas()]);
  // Com menos de 3 cadeias o cabaz não vale como comparação: a corrida do
  // Início fica só com os artigos, um a um (lib/melhoresArtigos).
  const cabaz = cabazCompleto(lido) ? lido : null;
  const melhores = await lerMelhoresArtigos();
  // Os jantares dos próximos 14 dias, só com contas (sem base de dados). O
  // browser escolhe o de hoje, por isso a página em cache não fica no de ontem.
  return { props: { cabaz, melhores, custosReceitas, jantares: proximosJantares() }, revalidate: cabaz ? 6 * 3600 : 3600 };
}

function PoupeJa({ cabaz, melhores, custosReceitas, jantares }) {
  const [user, setUser]           = useState(null);
  const [hydrated, setHydrated]   = useState(false);
  const [recovery, setRecovery]   = useState(false);
  const [tab, setTabRaw]          = useState(() => {
    // Atalhos do manifest (?atalho=taloes|mobilidade|mercados): ler já no
    // inicializador — sobrevive a qualquer remontagem/corrida no boot.
    if (typeof window !== "undefined") {
      try {
        // ?lista=<id>: link de uma lista partilhada (vem de /lista/<id>).
        // O ecrã da lista trata do convite e tira o parâmetro depois.
        const convite = new URLSearchParams(window.location.search).get("lista");
        if (convite && ID_PARTILHA_RE.test(convite)) { import("../SecaoListaCompras"); return "lista"; }
        const a = new URLSearchParams(window.location.search).get("atalho");
        // A lista abre direto pelo atalho: o código dela começa a descarregar
        // já, em paralelo com o arranque, e não só quando o separador desenha.
        if (a === "lista") import("../SecaoListaCompras");
        if (a && NAV_IDS.includes(a)) return a;
        if (a && ATALHOS_ALIAS[a]) return ATALHOS_ALIAS[a];
        if (a && ATALHOS_SUB[a]) return ATALHOS_SUB[a][0];
        const ficou = ondeFicou();
        if (ficou) return ficou;
      } catch {}
    }
    return "inicio";
  });
  const [dir, setDir]             = useState("right");
  // Selo "Novo" nas Receitas da barra até serem abertas pela primeira vez.
  const [receitasNovas, setReceitasNovas] = useState(false);
  useEffect(() => { setReceitasNovas(tab !== "receitas" && !jaViuEmentas()); }, [tab]);
  const [bounce, setBounce]       = useState(null);
  const [verAvisos, setVerAvisos]       = useState(false);
  const [verDefs, setVerDefs]           = useState(false);
  const [subTabTaloes, setSubTabTaloes] = useState(() => subDoAtalho("taloes") || "compras");
  const [subTabMercados, setSubTabMercados] = useState(() => subDoAtalho("mercados") || "comparar");
  const [subTabContas, setSubTabContas]     = useState(() => subDoAtalho("contas") || "contas");
  const [subTabApoios, setSubTabApoios]     = useState(() => subDoAtalho("apoios") || "apoios");
  const [garantiasAviso, setGarantiasAviso] = useState([]);
  const [syncTick, setSyncTick]         = useState(0);
  const [modalInstalarAberto, setModalInstalarAberto] = useState(false);
  const [pedirPush, setPedirPush] = useState(false);
  const [modalConta, setModalConta] = useState(false);
  const [ecraEntrar, setEcraEntrar] = useState(false);
  // "/?entrar=1" (botão do /admin, por exemplo) abre logo o ecrã de entrar.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("entrar") !== "1") return;
    setEcraEntrar(true);
    params.delete("entrar");
    const resto = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (resto ? `?${resto}` : ""));
  }, []);
  const [retrato, setRetrato] = useState(null);          // retrato do mês anterior, se houver dados
  const [bannerRetrato, setBannerRetrato] = useState(null); // só dias 1-7 e ainda não visto
  const [retratoAberto, setRetratoAberto] = useState(false);
  const { modo: installModo, prompt: installPrompt } = useInstallDetect();
  // O cartão "instala a app" (ConviteInstalar, depois de uma poupança) vive
  // muitos níveis abaixo: lê o modo daqui e pede o modal por evento.
  useEffect(() => {
    registarModo(installModo);
    if (!installModo || installModo === "instalado") return;
    const abrir = () => setModalInstalarAberto(true);
    window.addEventListener(EVENTO_PEDIR_INSTALAR, abrir);
    return () => window.removeEventListener(EVENTO_PEDIR_INSTALAR, abrir);
  }, [installModo]);

  /* Avisos do sino: garantias, contas que renovam e prazos do Estado.
     O módulo (com os prazos) só descarrega depois do arranque — não pesa
     no JavaScript inicial. */
  function calcGarantiasAviso() {
    import("../lib/dadosLocais")
      .then(m => {
        const lista = m.avisosLocais();
        setGarantiasAviso(lista);
        m.notificarAvisosNovos(lista);
        m.atualizarLembretesForaDaApp();
      })
      .catch(() => {});
  }

  /* Garantias antigas → registo novo, e o sino. Só com alguém dentro da
     app (o ecrã de entrar não precisa disto). A migração arranca logo e a
     sincronização espera por ela; o sino é calculado quando o browser
     estiver livre — não compete com a primeira pintura. */
  const migracao = useRef(null);
  useEffect(() => {
    if (!user || migracao.current) return;
    migracao.current = import("../lib/dadosLocais")
      .then(m => m.migrarGarantiasAntigas())
      .catch(() => {});
    const sino = () => migracao.current.finally(calcGarantiasAviso);
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(sino, { timeout: 2500 });
    else setTimeout(sino, 1200);
  }, [user]);

  /* Convidado local que passou a ter sessão: conta como conversão */
  function largarConvidadoLocal() {
    let era = false;
    try {
      era = !!localStorage.getItem("poupeja_convidado_local");
      localStorage.removeItem("poupeja_convidado_local");
    } catch {}
    if (era) registarConversaoConvidado();
  }

  /* Lê a sessão Supabase e fica a ouvir alterações (login, logout, recuperação) */
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        largarConvidadoLocal();
        setUser(sessionParaUser(session));
      } else {
        /* Sem sessão: entra como convidado local, sem ecrã de registo. A
           conta só é pedida quando alguém quer guardar ou sincronizar. */
        setUser(convidadoLocalNovo());
      }
      setHydrated(true);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      if (session) {
        largarConvidadoLocal();
        setUser(sessionParaUser(session));
      } else if (event === "SIGNED_OUT") {
        setUser(convidadoLocalNovo());
      }
      // sem sessão e sem SIGNED_OUT explícito → não mexe (preserva convidado local)
    });
    return () => subscription.unsubscribe();
  }, []);

  /* Conta quem abre o site em modo convidado (estatísticas do /admin) */
  useEffect(() => {
    if (user?.convidado) registarAberturaConvidado();
  }, [user?.convidado]);

  /* Sincroniza dados locais com a conta (talões, lista, prefs…) */
  useEffect(() => {
    // Depois da migração das garantias (ver acima): o primeiro pull não
    // pode escrever por cima dos talões antes de elas saírem de lá.
    if (user?.id) (migracao.current || Promise.resolve()).finally(() => iniciarSync(user.id));
  }, [user?.id]);

  /* Regista plataforma e estado de instalação PWA no Supabase */
  useEffect(() => {
    if (!user?.id) return;
    try {
      // `pwa` mantém o significado de "instalado" para não partir o painel
      // de admin; `modo` separa a app da Play Store da PWA.
      const modo = modoExecucao();
      const isPwa = modo !== "browser";
      const ua = navigator.userAgent;
      const platform = /iphone|ipad|ipod/i.test(ua) ? "ios"
                     : /android/i.test(ua)           ? "android"
                     : "desktop";
      supabase.from("dados_utilizador").upsert({
        user_id: user.id,
        chave: "poupeja_dispositivo",
        valor: { pwa: isPwa, modo, platform, atualizado: new Date().toISOString() },
        atualizado_em: new Date().toISOString(),
      }, { onConflict: "user_id,chave" }).then(() => {});
    } catch {}
  }, [user?.id]);

  async function ativarAvisos() {
    evento("push_soft", { passo: "ativar" });
    let r = "bloqueado";
    try { r = await ativarPush(); } catch {}
    evento("push_soft", { passo: "resultado", resultado: r });
    if (r === "ativo") evento("push_subscribed");
    else guardarEstado(adiar(lerEstado()));
    setPedirPush(false);
  }
  function adiarAvisos() {
    evento("push_soft", { passo: "agora_nao" });
    guardarEstado(adiar(lerEstado()));
    setPedirPush(false);
  }

  /* Avisos: se já autorizou, subscreve em silêncio; senão, convite com motivo (ver PedirNotificacoes) */
  useEffect(() => {
    // Convidados também: recebem os avisos gerais (combustível à sexta, folhetos à quinta).
    if (!user?.id && !user?.convidado) return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
    const VAPID_PUBLIC = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!VAPID_PUBLIC) return;

    // Se já tem permissão concedida, subscreve sem pedir de novo (VAPID podem ter sido adicionadas depois).
    // Uma subscrição que já existe volta a ser enviada: assim, quem era convidado e
    // entrou numa conta passa a subscrição para a conta (o servidor tira a de convidado).
    if (Notification.permission === "granted") {
      navigator.serviceWorker.ready.then(async reg => {
        function urlBase64ToUint8Array(b) {
          const pad = "=".repeat((4 - (b.length % 4)) % 4);
          const base64 = (b + pad).replace(/-/g, "+").replace(/_/g, "/");
          const raw = atob(base64);
          return Uint8Array.from([...raw].map(c => c.charCodeAt(0)));
        }
        try {
          const sub = (await reg.pushManager.getSubscription())
            || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC) }));
          await guardarSubscricao(sub);
        } catch {}
      });
      return;
    }

    if (Notification.permission !== "default") return;

    // Sem pedido nativo à pressa: mostra-se primeiro o convite com o motivo
    // (PedirNotificacoes) e só o toque em "Ativar avisos" abre o pedido do navegador.
    let cancelado = false;
    const timer = setTimeout(async () => {
      try {
        if (!podeMostrar(lerEstado())) return;
        // Na primeira visita não se pede nada: só a quem volta ou já usou a lista.
        if (!jaTemMotivo(lerMotivo(!user?.convidado))) return;
        const reg = await navigator.serviceWorker.ready;
        if (await reg.pushManager.getSubscription().catch(() => null)) return;
        if (!cancelado) { setPedirPush(true); evento("push_soft", { passo: "mostrado" }); }
      } catch {}
    }, 8000);
    return () => { cancelado = true; clearTimeout(timer); };
  }, [user?.id, user?.convidado]);

  const tabAtual = useRef(tab);
  tabAtual.current = tab;
  /* Convite a instalar: na 2ª visita (a 1ª é para ver o que a app faz), depois na 5ª e a cada 5 */
  useEffect(() => {
    if (!hydrated || !installModo || installModo === "instalado") return;
    if (sessionStorage.getItem("poupeja_modal_ja_aberto")) return;
    const ndispensas = parseInt(localStorage.getItem("poupeja_ndispensas") || "0");
    if (ndispensas >= 3) return; // já dispensou 3+ vezes, não forçar mais
    const visitas = parseInt(localStorage.getItem("poupeja_visitas") || "0") + 1;
    localStorage.setItem("poupeja_visitas", String(visitas));
    if (visitas === 2 || (visitas >= 5 && visitas % 5 === 0)) {
      // Só no Início: quem abre uma receita ou uma comparação veio fazer
      // isso, e uma janela por cima interrompe-o.
      setTimeout(() => {
        if (tabAtual.current !== "inicio") return;
        sessionStorage.setItem("poupeja_modal_ja_aberto", "1");
        setModalInstalarAberto(true);
      }, 2500);
    }
  }, [hydrated, installModo]);

  /* Retrato do mês: banner nos primeiros 7 dias; acessível sempre via Poupança */
  useEffect(() => {
    if (!user) return;
    try {
      setRetrato(calcularRetrato());
      setBannerRetrato(retratoPorVer());
    } catch {}
  }, [user?.id, syncTick]);

  /* Referral: capturar ?ref= de quem convidou + guardar o uid próprio p/ partilhas */
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const ref = params.get("ref");
      // ?atalho= é tratado no initializer do useState do tab e fica no URL
      // de propósito: o reload do service worker na 1ª visita recarrega a
      // página, e o parâmetro tem de sobreviver. Na PWA instalada (único
      // sítio onde os atalhos existem) a barra de endereço nem é visível.
      if (ref && !localStorage.getItem("poupeja_ref")) {
        localStorage.setItem("poupeja_ref", ref.slice(0, 16));
        evento("referral_visit", { ref: ref.slice(0, 16) });
        params.delete("ref");
        const q = params.toString();
        window.history.replaceState({}, "", window.location.pathname + (q ? `?${q}` : ""));
      }
    } catch {}
  }, []);
  useEffect(() => {
    if (!user?.id) return;
    try { localStorage.setItem("poupeja_uid", user.id.slice(0, 8)); } catch {}
  }, [user?.id]);

  /* Instalação da PWA confirmada → evento de analytics */
  useEffect(() => {
    const onInstalled = () => evento("app_installed", { platform: installModo || "desconhecido" });
    window.addEventListener("appinstalled", onInstalled);
    return () => window.removeEventListener("appinstalled", onInstalled);
  }, [installModo]);

  /* Dados chegaram de outro dispositivo → re-renderiza o ecrã atual */
  useEffect(() => {
    function onSync() {
      setSyncTick(t => t + 1);
      calcGarantiasAviso();
    }
    window.addEventListener("poupeja:sync-updated", onSync);
    return () => window.removeEventListener("poupeja:sync-updated", onSync);
  }, []);

  /* Um ecrã mudou garantias, renovações ou lembretes → recalcula o sino */
  useEffect(() => {
    window.addEventListener("poupeja:avisos", calcGarantiasAviso);
    return () => window.removeEventListener("poupeja:avisos", calcGarantiasAviso);
  }, []);

  useEffect(() => {
    function onNav(e) { go(e.detail); }
    window.addEventListener("poupeja:nav", onNav);
    return () => window.removeEventListener("poupeja:nav", onNav);
  }, [tab]);

  function handleAuth(u) {
    setUser(u);
  }

  async function handleLogout() {
    if (user?.convidado && typeof window !== "undefined" &&
        !window.confirm("Estás em modo convidado. Se saíres, não consegues voltar a esta conta nem aos dados dela. Sair mesmo?")) {
      return;
    }
    pararSync();
    try { localStorage.removeItem("poupeja_convidado_local"); } catch {}
    try { await supabase.auth.signOut(); } catch {}
    setUser(convidadoLocalNovo());
    setTabRaw("inicio");
    setVerDefs(false);
  }

  // A conta e os dados locais já foram apagados (lib/apagarConta); falta
  // parar a sincronização e voltar ao ecrã de entrar.
  function handleContaApagada() {
    pararSync();
    setUser(convidadoLocalNovo());
    setTabRaw("inicio");
    setVerDefs(false);
  }

  async function instalarAndroid() {
    if (!installPrompt) return;
    setModalInstalarAberto(false);
    installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === "accepted") {
      localStorage.setItem("poupeja_ndispensas", "99"); // evita mostrar de novo
    }
  }

  /*
   * Voltar: ao ecrã de onde se veio e ao mesmo sítio da página, não sempre
   * ao topo do Início. Os da barra de baixo são pontos de partida: abri-los
   * esquece o caminho. Um ecrã novo abre sempre no topo.
   */
  const caminho = useRef([]);
  const posicoes = useRef({});
  const aRepor = useRef(0);
  function sairDe(novo) {
    caminho.current = NAV.some(n => n.id === novo) ? [] : [...caminho.current.filter(t => t !== novo && t !== tabAtual.current), tabAtual.current];
  }
  function voltarAtras() {
    const destino = caminho.current.pop() || "inicio";
    aRepor.current = destino === tabAtual.current ? 0 : posicoes.current[destino] || 0;
    setDir("left");
    setTabRaw(destino);
    return destino;
  }
  const primeiroEcra = useRef(true);
  useEffect(() => {
    try { sessionStorage.setItem(SS_ECRA, JSON.stringify({ tab, em: Date.now() })); } catch {}
    if (primeiroEcra.current) { primeiroEcra.current = false; return; }
    const y = aRepor.current;
    aRepor.current = 0;
    window.scrollTo(0, y);
    if (!y) return;
    // O ecrã pode ainda estar a ganhar altura: tenta até lá chegar.
    let id, n = 0;
    const tenta = () => { if (Math.abs(window.scrollY - y) > 2 && n++ < 40) { window.scrollTo(0, y); id = requestAnimationFrame(tenta); } };
    id = requestAnimationFrame(tenta);
    const largar = () => cancelAnimationFrame(id); // a pessoa mexeu: manda ela
    window.addEventListener("touchstart", largar, { once: true, passive: true });
    return () => { cancelAnimationFrame(id); window.removeEventListener("touchstart", largar); };
  }, [tab]);
  useEffect(() => {
    const guarda = () => { posicoes.current[tabAtual.current] = window.scrollY; };
    window.addEventListener("scroll", guarda, { passive: true });
    return () => window.removeEventListener("scroll", guarda);
  }, []);

  // `sub` escolhe o separador interno do Mercado (o Início abre os
  // folhetos directamente; por defeito o Mercado abre na comparação).
  function go(newTab, sub) {
    if (newTab === tab) return;
    registarUso(newTab);
    if (newTab === "taloes") setSubTabTaloes("compras");
    // Quem ainda chama go("mercados", "ementas") vai para as Receitas.
    if (newTab === "mercados" && sub === "ementas") return go("receitas");
    if (newTab === "mercados") setSubTabMercados(sub || "comparar");
    if (newTab === "contas") setSubTabContas(sub || "contas");
    if (newTab === "apoios") setSubTabApoios(sub || "apoios");
    if (tab === "taloes") calcGarantiasAviso();
    sairDe(newTab);
    const pi = NAV_IDS.indexOf(tab);
    const ni = NAV_IDS.indexOf(newTab);
    const d = ni === -1 ? "up" : pi === -1 ? "fade" : ni > pi ? "right" : "left";
    setDir(d);
    setTabRaw(newTab);
    ecra(newTab);
  }

  /*
   * Botão "voltar" do Android.
   *
   * Os separadores são estado React, não URLs — o histórico do browser não
   * sabia que existiam. Dentro da app Android, "voltar" num separador
   * qualquer fechava a app de uma vez. Na PWA e no browser, saía do site.
   *
   * Agora, sair do Início empilha UMA entrada. "Voltar" consome-a e regressa
   * ao Início (fechando Definições ou Avisos se estiverem abertos); o
   * "voltar" seguinte sai, como em qualquer app Android. Uma só entrada, e
   * não uma por separador: dez toques na barra de baixo não podem obrigar a
   * dez "voltar" para sair.
   *
   * O Next ignora esta entrada (não tem a marca __N dele); o beforePopState
   * garante que também não reage ao regressar à entrada dele na mesma página.
   */
  const naPilha = useRef(false);
  const porCima = useRef(false); // Avisos abertos por cima de um ecrã
  porCima.current = verAvisos;
  const foraDoInicio = tab !== "inicio" || verDefs || verAvisos;

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (foraDoInicio && !naPilha.current) {
      window.history.pushState({ pj: "nav" }, "");
      naPilha.current = true;
    } else if (!foraDoInicio && naPilha.current) {
      // Voltou ao Início por um toque, não pelo "voltar": gasta a entrada,
      // senão o próximo "voltar" não fazia nada visível.
      naPilha.current = false;
      if (window.history.state?.pj === "nav") window.history.back();
    }
  }, [foraDoInicio]);

  useEffect(() => {
    const aoVoltar = () => {
      if (!naPilha.current) return; // o back() acima, já tratado
      // Ainda na entrada da app: o "voltar" fechou algo por cima (a folha
      // do resultado da lista), não o separador.
      if (window.history.state?.pj === "nav") return;
      naPilha.current = false;
      setVerDefs(false);
      setVerAvisos(false);
      const ficaAqui = porCima.current && tabAtual.current !== "inicio";
      if (ficaAqui || voltarAtras() !== "inicio") {
        // Ainda não está no Início: repõe a entrada para o próximo "voltar".
        window.history.pushState({ pj: "nav" }, "");
        naPilha.current = true;
      }
    };
    window.addEventListener("popstate", aoVoltar);
    Router.beforePopState((estado) => estado?.as !== Router.asPath);
    return () => {
      window.removeEventListener("popstate", aoVoltar);
      Router.beforePopState(() => true);
    };
  }, []);

  function goGarantias() {
    setSubTabTaloes("garantias");
    registarUso("taloes");
    sairDe("taloes");
    setDir("up");
    setTabRaw("taloes");
  }

  /* Tocar num aviso do sino abre o ecrã de onde ele vem */
  function abrirAviso(a) {
    setVerAvisos(false);
    setVerDefs(false);
    setDir("up");
    if (a?.tipo === "prazo") sairDe("apoios");
    if (a?.tipo === "conta")      { setSubTabContas("renovacoes"); setTabRaw("contas"); }
    else if (a?.tipo === "prazo") { setSubTabApoios("prazos"); setTabRaw("apoios"); }
    else goGarantias();
  }

  // "Ementas económicas" no Início abria os Supermercados em Folhetos —
  // o separador certo só se alcançava com mais um toque, às cegas.
  function goEmentas() {
    registarUso("receitas");
    sairDe("receitas");
    setDir("up");
    setTabRaw("receitas");
    ecra("receitas");
  }

  function navClick(id) {
    if (id === tab) return;
    registarUso(id);
    setBounce(id);
    setTimeout(() => setBounce(null), 400);
    go(id);
  }

  /* Antes de hidratar mostra o conteúdo público (é o que o Google e quem
     tem JS lento vê); depois a app abre sempre — com conta ou como convidado. */
  if (!hydrated) return <ConteudoPublicoInicio cabaz={cabaz} />;

  /* Veio do link de recuperação → definir nova password */
  if (recovery) {
    return <DefinirNovaPass onConcluido={() => setRecovery(false)} />;
  }

  /* Quem já tem conta toca em "Já tenho conta" no convite a registar. */
  if (ecraEntrar || !user) {
    return <EcraAuth onAuth={u => { setEcraEntrar(false); handleAuth(u); }} ecraInicial="login" onCancelar={() => setEcraEntrar(false)} />;
  }

  const info = TITULOS[tab] || TITULOS.inicio;
  const tituloPersonalizado = tab === "inicio"
    ? { t: user.convidado ? "Olá!" : `Olá, ${user.nome.split(" ")[0]}!`, s: "Vamos poupar nas compras de hoje?" }
    : info;

  return (
    <>
      <div className="min-h-screen bg-slate-50 mx-auto max-w-md lg:max-w-none lg:mx-0 relative select-none overflow-x-clip">

        {/* Sidebar (apenas desktop) */}
        <aside className="hidden lg:flex flex-col fixed inset-y-0 left-0 w-60 bg-white border-r border-slate-100 z-40 px-4 py-6">
          <div className="flex items-center gap-2 px-2 mb-8">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: "linear-gradient(135deg,var(--pj-brand),var(--pj-cat-verde))" }}>
              <PiggyBank size={19} color="white" />
            </div>
            <span className="text-xl font-black tracking-tight text-slate-900">
              Poupe<span className="text-emerald-600">Já</span>
            </span>
            <span className="text-[9px] font-black text-white px-1.5 py-0.5 rounded-md leading-none" style={{ background: "var(--pj-brand)" }}>PT</span>
          </div>
          <div className="flex flex-col gap-1">
            {[...NAV, ...NAV_SECUNDARIO].map(it => {
              const active = !verDefs && tab === it.id;
              return (
                <button
                  key={it.id}
                  onClick={() => { setVerDefs(false); navClick(it.id); }}
                  className={`press flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${active ? "bg-emerald-50 text-emerald-700" : "text-slate-500 hover:bg-slate-50"}`}
                >
                  <it.icon size={18} strokeWidth={active ? 2.5 : 1.8} />
                  <span className="text-[13px] font-black">{it.label}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-auto flex flex-col gap-1 border-t border-slate-100 pt-4">
            <button
              onClick={() => { calcGarantiasAviso(); setVerAvisos(true); }}
              className="press flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-slate-500 hover:bg-slate-50"
            >
              <span className="relative">
                <Bell size={18} strokeWidth={1.8} />
                {garantiasAviso.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-red-500 flex items-center justify-center text-[8px] font-black text-white">
                    {garantiasAviso.length}
                  </span>
                )}
              </span>
              <span className="text-[13px] font-black">Avisos</span>
            </button>
            <button
              onClick={() => { setDir("up"); setVerDefs(true); setTabRaw("inicio"); }}
              className={`press flex items-center gap-3 px-3 py-2.5 rounded-xl text-left ${verDefs ? "bg-emerald-50 text-emerald-700" : "text-slate-500 hover:bg-slate-50"}`}
            >
              <Users size={18} strokeWidth={1.8} />
              <span className="text-[13px] font-black">A minha conta</span>
            </button>
          </div>
        </aside>

        {/* Coluna de conteúdo (desloca-se para a direita da sidebar em desktop) */}
        <div className="lg:pl-60">
        <div className="lg:max-w-5xl lg:mx-auto">

        {verDefs ? (
          <SecaoDefinicoes
            user={user}
            onVoltar={() => { setDir("fade"); setTabRaw("inicio"); setVerDefs(false); }}
            onLogout={handleLogout}
            onCriarConta={() => setModalConta(true)}
            onEntrar={() => setEcraEntrar(true)}
            onContaApagada={handleContaApagada}
          />
        ) : (
          <>
            {/* Header — escondido no Início (que tem cabeçalho próprio no ecrã) */}
            {tab !== "inicio" && (<header className="pj-topo px-5 pb-4 sticky top-0 z-30 lg:px-8 lg:pb-5"
              style={{ paddingTop: "calc(env(safe-area-inset-top) + 12px)", borderRadius: "0 0 24px 24px" }}
            >
              <div className="flex items-center justify-between" style={{ gap: 12 }}>
                {/* Voltar só onde a barra de baixo não chega (Lista, Apoios, Lojas, IRS,
                    Talões, Poupança). Aqui no topo, que fica sempre à vista. */}
                {!NAV.some(n => n.id === tab) && (
                  <button type="button" onClick={voltarAtras} aria-label="Voltar" className="pj-tap press flex items-center justify-center" style={{ width: 44, height: 44, flex: "none", marginLeft: -8, border: 0, borderRadius: 22, background: "var(--pj-subtle)", color: "#fff" }}>
                    <ArrowLeft size={21} strokeWidth={2.2} aria-hidden="true" />
                  </button>
                )}
                <div key={tab} className="header-title min-w-0" style={{ flex: 1 }}>
                  <h1 className="font-display truncate" style={{ fontSize: 25, fontWeight: 600, lineHeight: 1.15, letterSpacing: "-0.02em", color: "var(--pj-text)" }}>{tituloPersonalizado.t}</h1>
                  <p className="truncate" style={{ fontSize: 14, color: "var(--pj-text-muted)", marginTop: 2 }}>{tituloPersonalizado.s}</p>
                </div>
                <div className="flex gap-2 lg:hidden">
                  <button
                    onClick={() => { calcGarantiasAviso(); setVerAvisos(true); }}
                    aria-label="Avisos"
                    className="press rounded-full flex items-center justify-center relative" style={{ width: 40, height: 40, background: "var(--pj-subtle)" }}
                  >
                    <Bell size={18} style={{ color: "#fff" }} />
                    {garantiasAviso.length > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-black" style={{ background: "var(--pj-acao)", color: "var(--pj-acao-texto)" }}>
                        {garantiasAviso.length}
                      </span>
                    )}
                  </button>
                  {/* Com o voltar no topo não cabe tudo: a conta fica nos ecrãs da barra. */}
                  {NAV.some(n => n.id === tab) && <button
                    onClick={() => { setDir("up"); setVerDefs(true); setTabRaw("inicio"); }}
                    aria-label="A minha conta"
                    className="press rounded-full flex items-center justify-center" style={{ width: 40, height: 40, background: "var(--pj-subtle)" }}
                  >
                    <Users size={18} style={{ color: "#fff" }} />
                  </button>}
                </div>
              </div>
            </header>)}

            {/* Barra de instalação — só no Início. Nos outros separadores
                empurrava para baixo o que a pessoa veio ver. */}
            {installModo !== "instalado" && tab === "inicio" && (
              <BarraInstalacao
                modo={installModo}
                onAbrir={() => setModalInstalarAberto(true)}
                onInstalarDireto={installModo === "android" ? instalarAndroid : null}
              />
            )}

            {/* Conteúdo */}
            <main className="pj-main">
              <div key={`${tab}-${syncTick}`} data-dir={dir}>
                <LimiteErro pagina="/" chave={tab}>
                {tab === "inicio"     && <EcraInicio cabaz={cabaz} melhores={melhores} jantares={jantares} custos={custosReceitas} user={user} setTab={go} goGarantias={goGarantias} abrirEmentas={goEmentas} onAbrirAvisos={() => { calcGarantiasAviso(); setVerAvisos(true); }} onAbrirDefinicoes={() => { setDir("up"); setVerDefs(true); setTabRaw("inicio"); }} onCriarConta={() => setModalConta(true)} onEntrar={() => setEcraEntrar(true)} retratoDisponivel={bannerRetrato} onAbrirRetrato={() => setRetratoAberto(true)} avisosCount={garantiasAviso.length} garantiasCount={garantiasAviso.filter(a => a.tipo === "garantia").length} />}
                {tab === "mercados"   && <SecaoMercados inicioAba={subTabMercados} melhores={melhores} />}
                {tab === "receitas"   && <div className="pb-28 pt-4"><SecaoEmentas setTab={go} custos={custosReceitas} /></div>}
                {tab === "lojas"      && <SecaoLojas />}
                {tab === "mobilidade" && <SecaoMobilidade />}
                {tab === "poupanca"   && <SecaoPoupanca setTab={go} retrato={retrato} onAbrirRetrato={() => setRetratoAberto(true)} />}
                {tab === "apoios"     && <SecaoApoios key={subTabApoios} inicioAba={subTabApoios} />}
                {tab === "contas"     && <SecaoContas key={subTabContas} inicioAba={subTabContas} />}
                {tab === "irs"        && <SecaoIRS />}
                {tab === "taloes"     && <SecaoTaloes inicioAba={subTabTaloes} />}
                {tab === "lista" && (
                  <div className="pt-2">
                    <SecaoListaCompras onCriarConta={user?.convidado ? () => setModalConta(true) : null} />
                  </div>
                )}
                </LimiteErro>
              </div>
            </main>

            {/* Bottom Nav */}
            <nav
              className="lg:hidden fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md backdrop-blur-md border-t z-40"
              style={{ background: "var(--pj-nav)", borderColor: "var(--pj-border)", boxShadow: "0 -4px 24px rgba(20,35,28,0.07)", paddingBottom: "env(safe-area-inset-bottom)" }}
            >
              <div className="flex items-center justify-between px-1 py-1.5">
                {NAV.map(it => {
                  const active = tab === it.id;
                  return (
                    <button
                      key={it.id}
                      onClick={() => navClick(it.id)}
                      className="flex flex-col items-center gap-0.5 px-1 py-1.5 rounded-xl transition-colors duration-150"
                      style={{ background: active ? "var(--pj-brand-wash)" : "transparent" }}
                    >
                      <it.icon
                        size={18}
                        className={`transition-colors duration-150 ${bounce === it.id ? "nav-icon-active" : ""}`}
                        style={{ color: active ? "var(--pj-brand-ink)" : "var(--pj-text-muted)" }}
                        strokeWidth={active ? 2.5 : 1.8}
                      />
                      <span className="text-[11.5px] font-semibold transition-colors duration-150"
                        style={{ position: "relative", color: active ? "var(--pj-brand-ink)" : "var(--pj-text-muted)" }}>
                        {it.label}
                        {it.id === "receitas" && receitasNovas && (
                          <span aria-label="novo" style={{ position: "absolute", top: -2, right: -8, width: 6, height: 6, borderRadius: 3, background: "#e3b341" }} />
                        )}
                      </span>
                      <span
                        className="w-1 h-1 rounded-full transition-all duration-200"
                        style={{ background: "var(--pj-brand-ink)", opacity: active ? 1 : 0, transform: active ? "scale(1)" : "scale(0)" }}
                      />
                    </button>
                  );
                })}
              </div>
            </nav>
          </>
        )}

        </div>
        </div>

        {verAvisos && (
          <PainelAvisos
            avisos={garantiasAviso}
            onFechar={() => setVerAvisos(false)}
            onAbrir={abrirAviso}
          />
        )}

        {/* Modal de instalação */}
        {retratoAberto && retrato && (
          <RetratoMes retrato={retrato} onFechar={() => { setRetratoAberto(false); setBannerRetrato(null); }} />
        )}

        {modalConta && user?.convidado && (
          <ModalCriarConta
            local={!!user?.local}
            onFechar={() => setModalConta(false)}
            onEntrar={() => { setModalConta(false); setEcraEntrar(true); }}
            onConvertido={(nome, email) => setUser(u => ({ ...u, nome, email }))}
          />
        )}

        {pedirPush && !modalConta && !modalInstalarAberto && (
          <PedirNotificacoes convidado={!!user?.convidado} onAtivar={ativarAvisos} onAdiar={adiarAvisos} />
        )}

        {modalInstalarAberto && installModo && installModo !== "instalado" && (
          <ModalInstalar
            modo={installModo}
            onFechar={() => setModalInstalarAberto(false)}
            onInstalarAndroid={installModo === "android" ? instalarAndroid : null}
          />
        )}

      </div>
    </>
  );
}
