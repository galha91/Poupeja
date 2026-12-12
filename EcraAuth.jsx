import { useState, useEffect, useRef, useCallback } from "react";
import { ArrowLeft, Eye, EyeOff, X } from "lucide-react";
import { supabase } from "./lib/supabase";
import { evento } from "./lib/analytics";
import { normalizarEmail, emailValido, limparCodigo, nomeDoEmail, traduzErro, IMAGEM_LOGIN, LEGAL,
  lerUltimoMetodo, guardarUltimoMetodo, marcarMetodoPendente } from "./lib/login";

const origem = () => (typeof window !== "undefined" ? window.location.origin : undefined);
const refConvite = () => { try { return localStorage.getItem("poupeja_ref") || undefined; } catch { return undefined; } };

/* Logótipo oficial do Google, para o botão "Continuar com a Google" */
export function IconGoogle({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20.4H24v7.2h11.3c-1.6 4.6-6 7.9-11.3 7.9-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.1-5.1C33.4 6 28.9 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20c11 0 19.1-7.7 19.1-19.1 0-1.3-.1-2.3-.3-3.4z"/>
      <path fill="#FF3D00" d="M6.3 14.7l6 4.4C13.9 15.2 18.6 12 24 12c3 0 5.8 1.1 7.9 3l5.1-5.1C33.4 6 28.9 4 24 4c-7.5 0-14 4.2-17.7 10.7z"/>
      <path fill="#4CAF50" d="M24 44c4.8 0 9.2-1.8 12.5-4.9l-5.8-4.7C28.9 36 26.6 36.8 24 36.8c-5.3 0-9.7-3.4-11.3-8l-6 4.6C9.9 39.6 16.4 44 24 44z"/>
      <path fill="#1976D2" d="M43.6 20.5H42V20.4H24v7.2h11.3c-.8 2.3-2.2 4.2-4.1 5.6l5.8 4.7C40.5 35 44 30.1 44 24c0-1.3-.1-2.3-.4-3.5z"/>
    </svg>
  );
}

/* Entrar (ou criar conta) com a Google. Se a conta é nova, a Google cria-a;
   se já existe, entra nela. O browser sai para a Google e volta à app.
   Devolve uma mensagem de erro, ou null se a navegação começou. */
export async function entrarComGoogle({ ligarAConta = false } = {}) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return "Sem ligação à internet. Tenta outra vez quando tiveres rede.";
  }
  evento("login", { method: "google_attempt" });
  marcarMetodoPendente("google"); // só passa a "última vez" quando a sessão chegar
  const options = { redirectTo: origem() };
  try {
    /* Convidado com sessão anónima: liga a Google à MESMA conta. */
    const { error } = ligarAConta
      ? await supabase.auth.linkIdentity({ provider: "google", options })
      : await supabase.auth.signInWithOAuth({ provider: "google", options });
    if (error) return traduzErro(error);
    return null;
  } catch (e) {
    return traduzErro(e);
  }
}

/* Quem volta da Google com o botão "atrás" do telemóvel recebe a página da
   memória do browser (bfcache), ainda com o botão em "A abrir…". */
function useRepoeAoVoltar(repor) {
  useEffect(() => {
    const f = e => { if (e.persisted) repor(); };
    window.addEventListener("pageshow", f);
    return () => window.removeEventListener("pageshow", f);
  }, [repor]);
}

/* Botão de um método: ícone e texto centrados em conjunto, cápsula de 50 pt
   que cresce com a letra do sistema. Mostra que está a trabalhar. */
function BotaoMetodo({ icone, texto, textoOcupado, aOcupar, desativado, onClick, estilo, ultimaVez = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={desativado || aOcupar}
      aria-busy={aOcupar || undefined}
      /* O leitor de ecrã ouve "Continuar com a Google, usado da última vez";
         a cápsula é só para os olhos. */
      aria-label={ultimaVez && !aOcupar ? `${texto}, usado da última vez` : undefined}
      className="pj-login-botao press pj-tap"
      style={estilo}
    >
      {aOcupar ? <span className="pj-login-roda" aria-hidden="true" /> : icone}
      <span className="pj-login-botao-texto">{aOcupar ? textoOcupado : texto}</span>
      {ultimaVez && <span className="pj-login-etiqueta" aria-hidden="true">Última vez</span>}
    </button>
  );
}

/* Campo com <label> a sério (o leitor de ecrã liga-o ao input) e o erro
   por baixo, ligado por aria-describedby. */
function Campo({ id, label, erro, acao, ...props }) {
  return (
    <div>
      <label htmlFor={id} className="block text-[13px] font-semibold mb-1.5" style={{ color: "var(--pj-text-muted)" }}>{label}</label>
      <div className="relative">
        <input
          id={id}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? `${id}-erro` : undefined}
          className="w-full px-4 rounded-2xl border font-medium text-[16px] focus:outline-none focus:border-[color:var(--pj-brand)] focus:shadow-[0_0_0_3px_rgba(11,107,79,0.18)]"
          style={{ height: 52, background: "var(--pj-card)", borderColor: erro ? "var(--pj-danger)" : "var(--pj-border)", color: "var(--pj-text)", paddingRight: acao ? 52 : undefined }}
          {...props}
        />
        {acao}
      </div>
      {erro && <p id={`${id}-erro`} role="alert" className="text-[13px] font-semibold mt-1.5" style={{ color: "var(--pj-danger)" }}>{erro}</p>}
    </div>
  );
}

function BotaoPrincipal({ children, aOcupar, ...props }) {
  return (
    <button
      type="submit"
      disabled={aOcupar}
      aria-busy={aOcupar || undefined}
      className="press pj-tap w-full rounded-full text-white font-semibold text-[17px] flex items-center justify-center gap-2"
      style={{ minHeight: 50, background: "var(--pj-brand)", opacity: aOcupar ? 0.7 : 1 }}
      {...props}
    >
      {children}
    </button>
  );
}

function LigacaoTexto({ children, ...props }) {
  return (
    <button type="button" className="pj-tap w-full font-semibold text-[15px]" style={{ minHeight: 44, color: "var(--pj-brand-ink)" }} {...props}>
      {children}
    </button>
  );
}

function Voltar({ onClick, texto = "Voltar" }) {
  return (
    <button type="button" onClick={onClick} className="press pj-tap flex items-center gap-1.5 text-[15px] font-semibold -ml-2 px-2" style={{ minHeight: 44, color: "var(--pj-text-muted)" }}>
      <ArrowLeft size={18} aria-hidden="true" /> {texto}
    </button>
  );
}

/* ── Passo do email: um campo, um botão. O servidor decide o resto. ── */
function PassoEmail({ email, setEmail, onCodigoEnviado, onPassword, onVoltar, desativado = false }) {
  const [erro, setErro] = useState("");
  const [aOcupar, setAOcupar] = useState(false);

  async function submeter(e) {
    e.preventDefault();
    if (!emailValido(email)) return setErro("Esse email não parece completo. Falta alguma coisa depois do @?");
    setErro("");
    setAOcupar(true);
    const limpo = normalizarEmail(email);
    /* Conta nova ou antiga, a resposta é a mesma: um código por email.
       Assim ninguém fica a saber, por este ecrã, se um email tem conta. */
    const { error } = await supabase.auth.signInWithOtp({
      email: limpo,
      options: { shouldCreateUser: true, emailRedirectTo: origem(), data: { nome: nomeDoEmail(limpo), ref: refConvite() } },
    });
    setAOcupar(false);
    if (error) return setErro(traduzErro(error));
    setEmail(limpo);
    marcarMetodoPendente("email"); // para quem entrar pela ligação do email
    evento("login", { method: "email_codigo_pedido" });
    onCodigoEnviado();
  }

  return (
    <form onSubmit={submeter} noValidate className="flex flex-col gap-4">
      {onVoltar && <Voltar onClick={onVoltar} />}
      <Campo
        id="login-email" label="Email" type="email" name="email" inputMode="email"
        autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false}
        enterKeyHint="go" autoFocus value={email} erro={erro}
        onChange={e => { setEmail(e.target.value); if (erro) setErro(""); }}
      />
      <BotaoPrincipal aOcupar={aOcupar} disabled={aOcupar || desativado}>{aOcupar ? "A enviar o código…" : "Continuar"}</BotaoPrincipal>
      <LigacaoTexto onClick={() => { if (!emailValido(email)) return setErro("Escreve primeiro o teu email."); setEmail(normalizarEmail(email)); onPassword(); }}>
        Entrar com password
      </LigacaoTexto>
    </form>
  );
}

/* ── Passo do código: aceita colar, a sugestão do teclado e a ligação do email ── */
function PassoCodigo({ email, onAuth, onPassword, onOutroEmail }) {
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState("");
  const [aOcupar, setAOcupar] = useState(false);
  const [espera, setEspera] = useState(60);
  const aVerificar = useRef(false);

  useEffect(() => {
    if (espera <= 0) return;
    const t = setTimeout(() => setEspera(s => s - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  async function verificar(token) {
    if (aVerificar.current) return;
    if (token.length < 6) return setErro("O código tem 6 algarismos.");
    aVerificar.current = true;
    setErro("");
    setAOcupar(true);
    const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
    aVerificar.current = false;
    setAOcupar(false);
    if (error) return setErro(traduzErro(error));
    evento("login", { method: "email_codigo" });
    onAuth?.(data?.user, "email");
  }

  async function reenviar() {
    setErro("");
    setEspera(60);
    const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: origem() } });
    if (error) setErro(traduzErro(error));
  }

  return (
    <form onSubmit={e => { e.preventDefault(); verificar(codigo); }} noValidate className="flex flex-col gap-4">
      <Voltar onClick={onOutroEmail} texto="Usar outro email" />
      <p className="text-[15px] leading-relaxed" style={{ color: "var(--pj-text-muted)" }}>
        Enviámos um email para <strong style={{ color: "var(--pj-text)" }}>{email}</strong>. Escreve o código que lá vem, ou toca na ligação do email.
      </p>
      <Campo
        id="login-codigo" label="Código" type="text" name="code" inputMode="numeric" pattern="[0-9]*"
        autoComplete="one-time-code" enterKeyHint="go" autoFocus value={codigo} erro={erro}
        style={{ height: 52, letterSpacing: "0.3em", fontSize: 20, background: "var(--pj-card)", borderColor: erro ? "var(--pj-danger)" : "var(--pj-border)", color: "var(--pj-text)" }}
        onChange={e => {
          const c = limparCodigo(e.target.value);
          setCodigo(c);
          if (erro) setErro("");
          if (c.length === 6) verificar(c); // colar ou a sugestão do teclado entram logo
        }}
      />
      <BotaoPrincipal aOcupar={aOcupar}>{aOcupar ? "A entrar…" : "Entrar"}</BotaoPrincipal>
      <LigacaoTexto onClick={reenviar} disabled={espera > 0} style={{ minHeight: 44, color: espera > 0 ? "var(--pj-text-faint)" : "var(--pj-brand-ink)" }}>
        {espera > 0 ? `Reenviar o código (${espera} s)` : "Reenviar o código"}
      </LigacaoTexto>
      <LigacaoTexto onClick={onPassword}>Entrar com password</LigacaoTexto>
    </form>
  );
}

/* ── Passo da password (para quem a criou) ── */
function PassoPassword({ email, onAuth, onCodigo, onEsqueceu, onOutroEmail }) {
  const [pass, setPass] = useState("");
  const [ver, setVer] = useState(false);
  const [erro, setErro] = useState("");
  const [aOcupar, setAOcupar] = useState(false);

  async function submeter(e) {
    e.preventDefault();
    if (!pass) return setErro("Escreve a tua password.");
    setErro("");
    setAOcupar(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password: pass });
    setAOcupar(false);
    if (error) return setErro(traduzErro(error));
    evento("login", { method: "email" });
    onAuth?.(data?.user, "email");
  }

  return (
    <form onSubmit={submeter} noValidate className="flex flex-col gap-4">
      <Voltar onClick={onOutroEmail} texto="Usar outro email" />
      {/* O gestor de passwords precisa de ver o email junto da password */}
      <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
      <p className="text-[15px]" style={{ color: "var(--pj-text-muted)" }}>A entrar como <strong style={{ color: "var(--pj-text)" }}>{email}</strong></p>
      <Campo
        id="login-password" label="Password" type={ver ? "text" : "password"} name="password"
        autoComplete="current-password" enterKeyHint="go" autoFocus value={pass} erro={erro}
        onChange={e => { setPass(e.target.value); if (erro) setErro(""); }}
        acao={
          <button type="button" onClick={() => setVer(v => !v)} aria-label={ver ? "Esconder a password" : "Mostrar a password"} aria-pressed={ver}
            className="pj-tap absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center" style={{ width: 44, height: 44, color: "var(--pj-text-muted)" }}>
            {ver ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        }
      />
      <BotaoPrincipal aOcupar={aOcupar}>{aOcupar ? "A entrar…" : "Entrar"}</BotaoPrincipal>
      <LigacaoTexto onClick={onEsqueceu}>Esqueci-me da password</LigacaoTexto>
      <LigacaoTexto onClick={onCodigo}>Enviar-me antes um código</LigacaoTexto>
    </form>
  );
}

/* ── Recuperar password: a resposta não diz se o email tem conta ── */
function PassoRecuperar({ email, onVoltar }) {
  const [enviado, setEnviado] = useState(false);
  const [erro, setErro] = useState("");
  const [aOcupar, setAOcupar] = useState(false);

  async function submeter(e) {
    e.preventDefault();
    setErro("");
    setAOcupar(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: origem() });
    setAOcupar(false);
    if (error) return setErro(traduzErro(error));
    setEnviado(true);
  }

  return (
    <form onSubmit={submeter} noValidate className="flex flex-col gap-4">
      <Voltar onClick={onVoltar} />
      {enviado ? (
        <p role="status" className="text-[15px] leading-relaxed" style={{ color: "var(--pj-text-muted)" }}>
          Se houver uma conta com <strong style={{ color: "var(--pj-text)" }}>{email}</strong>, enviámos-lhe uma ligação para definir uma password nova. Vê também o spam.
        </p>
      ) : (
        <>
          <p className="text-[15px] leading-relaxed" style={{ color: "var(--pj-text-muted)" }}>
            Enviamos uma ligação para <strong style={{ color: "var(--pj-text)" }}>{email}</strong> para definires uma password nova.
          </p>
          {erro && <p role="alert" className="text-[13px] font-semibold" style={{ color: "var(--pj-danger)" }}>{erro}</p>}
          <BotaoPrincipal aOcupar={aOcupar}>{aOcupar ? "A enviar…" : "Enviar a ligação"}</BotaoPrincipal>
        </>
      )}
    </form>
  );
}

/* ── Ecrã Definir Nova Password (após clicar no link de recuperação) ── */
export function DefinirNovaPass({ onConcluido }) {
  const [novaPass, setNovaPass] = useState("");
  const [ver, setVer] = useState(false);
  const [erro, setErro] = useState("");
  const [aOcupar, setAOcupar] = useState(false);

  async function submeter(e) {
    e.preventDefault();
    if (novaPass.length < 6) return setErro("A password precisa de ter pelo menos 6 caracteres.");
    setErro("");
    setAOcupar(true);
    const { error } = await supabase.auth.updateUser({ password: novaPass });
    setAOcupar(false);
    if (error) return setErro(traduzErro(error));
    onConcluido();
  }

  return (
    <div className="min-h-dvh flex flex-col px-6 pt-12" style={{ background: "var(--pj-surface)" }}>
      <h1 className="font-display text-2xl mb-6" style={{ color: "var(--pj-text)", fontWeight: 600 }}>Password nova</h1>
      <form onSubmit={submeter} noValidate className="flex flex-col gap-4">
        <Campo
          id="nova-password" label="Password nova (mínimo 6 caracteres)" type={ver ? "text" : "password"} name="new-password"
          autoComplete="new-password" autoFocus value={novaPass} erro={erro}
          onChange={e => { setNovaPass(e.target.value); if (erro) setErro(""); }}
          acao={
            <button type="button" onClick={() => setVer(v => !v)} aria-label={ver ? "Esconder a password" : "Mostrar a password"} aria-pressed={ver}
              className="pj-tap absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center" style={{ width: 44, height: 44, color: "var(--pj-text-muted)" }}>
              {ver ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          }
        />
        <BotaoPrincipal aOcupar={aOcupar}>{aOcupar ? "A guardar…" : "Guardar a password"}</BotaoPrincipal>
      </form>
    </div>
  );
}

/* Quando o teclado abre, o browser encolhe a área visível: o botão do
   passo tem de continuar à vista sem a pessoa ter de o procurar. */
function mostrarBotaoAcimaDoTeclado(e) {
  if (e.target?.tagName !== "INPUT") return;
  const botao = e.currentTarget.querySelector('button[type="submit"]');
  if (!botao) return;
  setTimeout(() => botao.scrollIntoView({ block: "nearest" }), 300); // depois do teclado abrir
}

/* A fotografia carrega por cima da cor lisa e aparece sem salto. */
function ImagemLogin({ imagem }) {
  const [pronta, setPronta] = useState(false);
  if (!imagem) return null;
  return (
    <div className="pj-login-imagem" aria-hidden="true">
      <img
        src={imagem.src} alt="" width={imagem.largura} height={imagem.altura}
        decoding="async" fetchpriority="high"
        style={{ objectPosition: imagem.foco || "50% 50%" }}
        className={pronta ? "pronta" : undefined}
        onLoad={() => setPronta(true)}
      />
    </div>
  );
}

/* A barra do sistema (Android, PWA) acompanha o fundo escuro enquanto o
   ecrã de entrar está aberto, e volta ao verde da marca à saída. */
function useCorDaBarra(cor) {
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    const antes = meta.getAttribute("content");
    meta.setAttribute("content", cor);
    return () => meta.setAttribute("content", antes);
  }, [cor]);
}

/* Página legal numa folha dentro da app (não atira a pessoa para fora e não
   perde o ecrã de entrar). A ligação continua a ser uma ligação a sério:
   o leitor de ecrã lê-a como tal e abrir num separador novo funciona. */
function FolhaLegal({ pagina, onFechar }) {
  const fechar = useRef(null);
  useEffect(() => {
    fechar.current?.focus();
    const tecla = e => { if (e.key === "Escape") onFechar(); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [onFechar]);
  return (
    <div className="pj-login-folha" role="dialog" aria-modal="true" aria-label={pagina.texto}>
      <div className="pj-login-folha-topo">
        <button ref={fechar} type="button" onClick={onFechar} className="pj-tap" aria-label={`Fechar: ${pagina.texto}`}>
          <X size={22} aria-hidden="true" />
        </button>
        <p>{pagina.texto}</p>
      </div>
      <iframe src={pagina.href} title={pagina.texto} />
    </div>
  );
}

function LigacoesLegais({ onAbrir }) {
  const paginas = [LEGAL.privacidade, LEGAL.termos].filter(Boolean);
  if (!paginas.length) return null;
  return (
    <nav className="pj-login-legal" aria-label="Informação legal">
      {paginas.map(p => (
        <a key={p.href} href={p.href}
          onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); onAbrir(p); }}>
          {p.texto}
        </a>
      ))}
    </nav>
  );
}

/* ── Export principal: um caminho só, sem "Entrar" contra "Criar conta" ── */
export default function EcraAuth({ onAuth, onCancelar, ecraInicial }) {
  const [passo, setPasso] = useState(ecraInicial === "email" ? "email" : "inicio");
  const [email, setEmail] = useState("");
  const [ocupado, setOcupado] = useState(null); // "google" enquanto a Google abre
  const [erroMetodo, setErroMetodo] = useState("");
  const [legal, setLegal] = useState(null); // página legal aberta na folha
  const [ultimo] = useState(() => lerUltimoMetodo()); // "google" | "email" | null
  const fecharLegal = useCallback(() => setLegal(null), []);
  useRepoeAoVoltar(useCallback(() => setOcupado(null), []));
  const fundo = IMAGEM_LOGIN?.fundo || "#101512";
  useCorDaBarra(fundo);

  async function google() {
    setErroMetodo("");
    setOcupado("google");
    const erro = await entrarComGoogle();
    if (erro) { setOcupado(null); setErroMetodo(erro); }
  }

  function entrou(u) {
    if (!u) return;
    guardarUltimoMetodo("email"); // código ou password: entrou mesmo
    onAuth(sessionParaUser({ user: u }));
  }

  let conteudo;
  if (passo === "codigo") {
    conteudo = <PassoCodigo email={email} onAuth={entrou} onPassword={() => setPasso("password")} onOutroEmail={() => setPasso("email")} />;
  } else if (passo === "password") {
    conteudo = <PassoPassword email={email} onAuth={entrou} onCodigo={() => setPasso("email")} onEsqueceu={() => setPasso("recuperar")} onOutroEmail={() => setPasso("email")} />;
  } else if (passo === "recuperar") {
    conteudo = <PassoRecuperar email={email} onVoltar={() => setPasso("password")} />;
  } else if (passo === "email") {
    conteudo = <PassoEmail email={email} setEmail={setEmail} onCodigoEnviado={() => setPasso("codigo")} onPassword={() => setPasso("password")} onVoltar={() => (ecraInicial === "email" ? onCancelar?.() : setPasso("inicio"))} />;
  } else {
    conteudo = (
      <div className="pj-login-metodos">
        <BotaoMetodo
          icone={<IconGoogle size={20} />} texto="Continuar com a Google" textoOcupado="A abrir a Google…"
          aOcupar={ocupado === "google"} onClick={google} ultimaVez={ultimo === "google"}
          estilo={{ background: "#fff", color: "#1f1f1f", border: "1px solid #dadce0" }}
        />
        {/* O email é o mais discreto dos métodos de propósito: abre o passo
            seguinte, com um campo só. */}
        <BotaoMetodo
          texto="Continuar com email" desativado={!!ocupado} ultimaVez={ultimo === "email"}
          onClick={() => setPasso("email")}
          estilo={{ background: "var(--pj-login-email)", color: "#fff" }}
        />
        {erroMetodo && <p role="alert" className="text-[13px] font-semibold text-center" style={{ color: "var(--pj-danger)" }}>{erroMetodo}</p>}
      </div>
    );
  }

  if (passo !== "inicio") {
    /* Passos do email: sem título, a começar logo no topo, para o botão
       caber acima do teclado mesmo num ecrã de 320 × 568. */
    return (
      <main className="pj-login-passo" onFocus={mostrarBotaoAcimaDoTeclado} style={IMAGEM_LOGIN?.fundo ? { "--pj-login-fundo": IMAGEM_LOGIN.fundo } : undefined}>
        {conteudo}
      </main>
    );
  }

  return (
    <>
    <main className="pj-login" style={IMAGEM_LOGIN?.fundo ? { "--pj-login-fundo": IMAGEM_LOGIN.fundo } : undefined}>
      <ImagemLogin imagem={IMAGEM_LOGIN} />
      {/* O convidado tem de poder sair: a app abre em modo convidado e este
          ecrã é só para quem quer guardar os dados numa conta. */}
      {onCancelar && (
        <button type="button" onClick={onCancelar} className="pj-login-fechar pj-tap" aria-label="Fechar e continuar sem conta">
          <X size={22} aria-hidden="true" />
        </button>
      )}
      {/* Marca: o símbolo da app (o mesmo do ícone instalado) e o nome. Sem
          título, sem frase de boas-vindas. */}
      <div className="pj-login-esp-topo" aria-hidden="true" />
      <div className="pj-login-marca">
        <img src="/icon.svg" alt="" width={40} height={40} />
        <h1>PoupeJá</h1>
      </div>
      <div className="pj-login-esp-marca" aria-hidden="true" />
      {conteudo}
      <div className="pj-login-esp-fundo" aria-hidden="true" />
      <LigacoesLegais onAbrir={setLegal} />
    </main>
    {/* Fora do <main> (que tem z-index 50) para ficar acima da faixa dos cookies */}
    {legal && <FolhaLegal pagina={legal} onFechar={fecharLegal} />}
    </>
  );
}

/* ── Helpers de sessão Supabase ── */
export function sessionParaUser(session) {
  if (!session?.user) return null;
  const u = session.user;
  return {
    id: u.id,
    nome: u.is_anonymous ? "Convidado" : (u.user_metadata?.nome || (u.email ? u.email.split("@")[0] : "Utilizador")),
    email: u.email,
    criado: u.created_at,
    convidado: !!u.is_anonymous,
  };
}
