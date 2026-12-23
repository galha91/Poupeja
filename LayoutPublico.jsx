import { useState, useEffect } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { instalado } from "./lib/plataforma";
import SubscreverFolhetos from "./SubscreverFolhetos";
import PartilharPagina from "./PartilharPagina";
import { SECOES_APP } from "./lib/secoesApp";
import { DestaqueEmentasPublico } from "./DestaqueEmentas";

/*
 * Estas páginas também abrem dentro da app Android e da PWA — e aí um
 * convite a "Instalar a app" é ruído. Só se sabe onde se está depois de
 * montar, por isso o servidor renderiza sempre o convite (o Google vê-o) e
 * o cliente esconde-o quando já está instalado.
 */
export function useInstalado() {
  const [sim, setSim] = useState(false);
  useEffect(() => { setSim(instalado()); }, []);
  return sim;
}

export function SoForaDaApp({ children }) {
  return useInstalado() ? null : children;
}

/*
 * Dentro da app instalada (PWA no iPhone, app Android) não há barra do
 * browser nem botão para recuar: quem chega aqui a partir da app (cartão
 * da campanha, ementas, um link) ficava preso na página. Volta ao ecrã
 * anterior quando veio do próprio site; senão, abre o início da app.
 */
export function voltarAtras() {
  try {
    const mesmoSite = document.referrer && new URL(document.referrer).origin === window.location.origin;
    if (mesmoSite && window.history.length > 1) { window.history.back(); return; }
  } catch { /* referrer inválido: segue para o início */ }
  window.location.href = "/";
}

function BotaoVoltar() {
  return (
    <button
      type="button"
      onClick={voltarAtras}
      aria-label="Voltar"
      className="pj-tap inline-flex items-center justify-center"
      style={{ width: 44, height: 44, marginLeft: -10, borderRadius: 12, background: "transparent", border: 0, color: "var(--pj-text)" }}
    >
      <ArrowLeft size={22} />
    </button>
  );
}

/*
 * Layout das páginas públicas de SEO (/combustiveis, /folhetos, /apoios).
 * Conteúdo server-rendered visível ao Google, com o estilo editorial da app
 * e um caminho claro para instalar/abrir o PoupeJá.
 */
export default function LayoutPublico({ children, destaqueEmentas = false, subscrever = null }) {
  const naApp = useInstalado();
  return (
    <div className="pj-publica" style={{ minHeight: "100vh", background: "var(--pj-surface)", color: "var(--pj-text)" }}>
      <header className="pj-topo">
        <div className="mx-auto flex items-center justify-between px-5 py-4" style={{ maxWidth: 720 }}>
        <div className="flex items-center gap-1">
          {naApp && <BotaoVoltar />}
          <a href="/" className="flex items-center gap-2.5 no-underline">
            <img src="/icon-192.png" alt="PoupeJá" width={34} height={34} style={{ borderRadius: 9 }} />
            <span className="font-display" style={{ fontSize: 21, fontWeight: 600, letterSpacing: "-0.01em", color: "var(--pj-text)" }}>PoupeJá</span>
          </a>
        </div>
        <a
          href="/"
          className="pj-tap inline-flex items-center gap-1.5 no-underline"
          style={{ background: "var(--pj-acao)", color: "var(--pj-acao-texto)", fontSize: 14, fontWeight: 700, padding: "0 16px", minHeight: 44, borderRadius: 14 }}
        >
          Abrir a app <ArrowRight size={15} />
        </a>
        </div>
      </header>

      <main className="mx-auto px-5 pb-16" style={{ maxWidth: 720 }}>
        {children}
        {/* As Ementas em destaque em todas as páginas públicas (menos nas de receitas, que já são). */}
        {destaqueEmentas && <DestaqueEmentasPublico />}
        <PartilharPagina />
        <SoForaDaApp><SubscreverFolhetos origem="paginas-publicas" {...(subscrever || {})} /></SoForaDaApp>
      </main>

      <footer className="mx-auto px-5 pb-12" style={{ maxWidth: 720 }}>
        <div style={{ height: 1, background: "var(--pj-border)", marginBottom: 20 }} />
        {/* Cada link com 12px por cima e por baixo: alvos de ~44px. Sem
            gap vertical, para as áreas de toque não se sobreporem. */}
        <nav className="pj-rodape flex flex-wrap gap-x-5" style={{ fontSize: 13, fontWeight: 500 }}>
          <a href="/" style={{ color: "var(--pj-brand-ink)" }}>Abrir o PoupeJá</a>
          <SoForaDaApp>
            <a href="/instalar" style={{ color: "var(--pj-text-muted)" }}>Instalar a app</a>
          </SoForaDaApp>
          <a href="/combustiveis" style={{ color: "var(--pj-text-muted)" }}>Combustíveis</a>
          <a href="/folhetos" style={{ color: "var(--pj-text-muted)" }}>Folhetos</a>
          <a href="/precos" style={{ color: "var(--pj-text-muted)" }}>Preços de supermercado</a>
          <a href="/comparar" style={{ color: "var(--pj-text-muted)" }}>Qual é mais barato?</a>
          <a href="/receitas" style={{ color: "var(--pj-brand-ink)", fontWeight: 700 }}>Ementas e receitas</a>
          <a href="/apoios" style={{ color: "var(--pj-text-muted)" }}>Apoios do Estado</a>
          <a href="/tarifa-social" style={{ color: "var(--pj-text-muted)" }}>Tarifa social</a>
          <a href="/prazos" style={{ color: "var(--pj-text-muted)" }}>Prazos do Estado</a>
          <a href="/euribor" style={{ color: "var(--pj-text-muted)" }}>Euribor hoje</a>
          <a href="/irs" style={{ color: "var(--pj-text-muted)" }}>Escalões de IRS</a>
          <a href="/salario-liquido" style={{ color: "var(--pj-text-muted)" }}>Salário líquido</a>
          <a href="/abono-de-familia" style={{ color: "var(--pj-text-muted)" }}>Abono de família</a>
          <a href="/ferramentas" style={{ color: "var(--pj-brand-ink)" }}>Todas as calculadoras</a>
          <a href="/poupar" style={{ color: "var(--pj-text-muted)" }}>Poupar por perfil</a>
          <a href="/garantias" style={{ color: "var(--pj-text-muted)" }}>Garantias</a>
          <a href="/devolucoes" style={{ color: "var(--pj-text-muted)" }}>Devoluções</a>
          <a href="/barometro" style={{ color: "var(--pj-text-muted)" }}>Barómetro do cabaz</a>
          <a href="/ceia-de-natal" style={{ color: "var(--pj-text-muted)" }}>Ceia de Natal mais barata</a>
          <a href="/fontes" style={{ color: "var(--pj-text-muted)" }}>Fontes oficiais</a>
          <a href="/imprensa" style={{ color: "var(--pj-text-muted)" }}>Imprensa</a>
          <a href="/privacidade" style={{ color: "var(--pj-text-muted)" }}>Privacidade</a>
        </nav>
        {/* A app inteira, por secção — sem conta. Quem chega por uma página
            de SEO tem aqui caminho para o resto (lista, talões, contas…). */}
        <p style={{ fontSize: 11, color: "var(--pj-text-faint)", fontWeight: 600, letterSpacing: "0.09em", textTransform: "uppercase", marginTop: 14 }}>
          Na app, grátis e sem conta
        </p>
        <nav className="pj-rodape flex flex-wrap gap-x-5" style={{ fontSize: 13, fontWeight: 500 }}>
          {SECOES_APP.map(s => (
            <a key={s.atalho} href={`/?atalho=${s.atalho}`} rel="nofollow" style={{ color: "var(--pj-text-muted)" }}>{s.curto}</a>
          ))}
        </nav>
        <p style={{ fontSize: 12, color: "var(--pj-text-faint)", marginTop: 14 }}>
          PoupeJá — folhetos, lista de compras e combustível mais barato. Grátis. Alguns links levam a lojas parceiras e podemos receber comissão; isso não altera os resultados.
        </p>
      </footer>
    </div>
  );
}

export function CtaApp({ texto = "Vê isto e muito mais na app — grátis", href = null }) {
  // Dentro da app, o mesmo botão leva ao ecrã principal em vez de à
  // página de instalação.
  const naApp = useInstalado();
  return (
    <a
      href={href || (naApp ? "/" : "/instalar")}
      className="pj-tap flex items-center justify-between no-underline mt-8 rounded-2xl px-5 py-4"
      style={{ background: "var(--pj-brand)", color: "#fff" }}
    >
      <span style={{ fontSize: 16, fontWeight: 700 }}>{texto}</span>
      <ArrowRight size={18} />
    </a>
  );
}
