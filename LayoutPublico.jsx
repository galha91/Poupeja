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

/* Todos os links do rodapé, por assunto (o Google chega por aqui às páginas). */
const RODAPE = [
  { nome: "Compras", links: [["/precos", "Preços de supermercado"], ["/comparar", "Qual é mais barato?"], ["/barometro", "Barómetro do cabaz"], ["/ceia-de-natal", "Ceia de Natal"], ["/folhetos", "Folhetos"], ["/combustiveis", "Combustíveis"]] },
  { nome: "Receitas", links: [["/receitas", "Ementas e receitas"], ["/receitas/importar", "Receitas do TikTok"], ["/ementa-semanal-economica", "Ementa da semana"]] },
  { nome: "Dinheiro e casa", links: [["/salario-liquido", "Salário líquido"], ["/irs", "Escalões de IRS"], ["/euribor", "Euribor hoje"], ["/garantias", "Garantias"], ["/devolucoes", "Devoluções"], ["/ferramentas", "Todas as calculadoras"]] },
  { nome: "Estado", links: [["/apoios", "Apoios do Estado"], ["/tarifa-social", "Tarifa social"], ["/abono-de-familia", "Abono de família"], ["/prazos", "Prazos do Estado"], ["/poupar", "Poupar por perfil"]] },
];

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

      <main className="mx-auto px-5 pb-12" style={{ maxWidth: 720 }}>
        {children}
        {/* As Ementas em destaque em todas as páginas públicas (menos nas de receitas, que já são). */}
        {destaqueEmentas && <DestaqueEmentasPublico />}
        <SoForaDaApp><SubscreverFolhetos origem="paginas-publicas" {...(subscrever || {})} /></SoForaDaApp>
        <PartilharPagina />
      </main>

      <footer className="pj-topo" style={{ background: "var(--pj-topo-fundo)", borderRadius: "32px 32px 0 0" }}>
        <div className="mx-auto px-5" style={{ maxWidth: 720, paddingTop: 30, paddingBottom: 40 }}>
          <p className="font-display" style={{ fontSize: 24, fontWeight: 600, lineHeight: 1.15, letterSpacing: "-0.02em" }}>
            Gasta menos no que compras todas as semanas.
          </p>
          <div className="pj-rodape" style={{ marginTop: 22 }}>
            {RODAPE.map((g) => (
              <nav key={g.nome} aria-label={g.nome}>
                <p style={{ fontSize: 14, fontWeight: 700, color: "var(--pj-acao)", marginBottom: 4 }}>{g.nome}</p>
                {g.links.map(([href, texto]) => <a key={href} href={href}>{texto}</a>)}
              </nav>
            ))}
            {/* A app inteira, por secção — sem conta. Quem chega por uma página
                de SEO tem aqui caminho para o resto (lista, talões, contas…). */}
            <nav aria-label="Na app, sem conta">
              <p style={{ fontSize: 14, fontWeight: 700, color: "var(--pj-acao)", marginBottom: 4 }}>Na app, sem conta</p>
              {SECOES_APP.map(s => <a key={s.atalho} href={`/?atalho=${s.atalho}`} rel="nofollow">{s.curto}</a>)}
            </nav>
            <nav aria-label="PoupeJá">
              <p style={{ fontSize: 14, fontWeight: 700, color: "var(--pj-acao)", marginBottom: 4 }}>PoupeJá</p>
              <a href="/">Abrir o PoupeJá</a>
              <SoForaDaApp><a href="/instalar">Instalar a app</a></SoForaDaApp>
              <a href="/fontes">Fontes oficiais</a>
              <a href="/imprensa">Imprensa</a>
              <a href="/privacidade">Privacidade</a>
              <a href="/termos">Termos de utilização</a>
              <a href="mailto:poupeja.portugal@gmail.com">Contacto</a>
            </nav>
          </div>
          <p style={{ fontSize: 13, color: "var(--pj-text-faint)", marginTop: 26, lineHeight: 1.55 }}>
            Grátis e independente. Alguns links levam a lojas parceiras e podemos receber comissão; isso não altera os resultados.
          </p>
        </div>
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
      className="pj-tap press flex items-center justify-between no-underline mt-8 px-5 py-4"
      style={{ gap: 14, minHeight: 60, borderRadius: 18, background: "var(--pj-brand)", color: "#fff" }}
    >
      <span style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.3, textWrap: "balance" }}>{texto}</span>
      <ArrowRight size={20} style={{ flex: "none" }} />
    </a>
  );
}
