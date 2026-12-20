/*
 * Regras do ecrã de entrar (EcraAuth.jsx), num só sítio e sem React, para
 * se poderem testar em `tests/login.test.mjs`.
 */

/* "  Rui@Mail.PT " → "rui@mail.pt". O Supabase guarda os emails em
   minúsculas; um espaço colado no fim dava "conta não encontrada". */
export function normalizarEmail(email) {
  return String(email || "").trim().toLowerCase();
}

/* Só apanha o engano óbvio (falta o @, o domínio ou o ponto). Quem decide
   se o email existe é o servidor, e a resposta é igual para todos. */
export function emailValido(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizarEmail(email));
}

/* O código que chega por email: aceita colar "123 456" ou "123-456". */
export function limparCodigo(texto) {
  return String(texto || "").replace(/\D/g, "").slice(0, 10);
}

/* O nome de uma conta nova sai do email, como já fazia a folha de criar
   conta. Muda-se depois nas Definições. */
export function nomeDoEmail(email) {
  return normalizarEmail(email).split("@")[0].slice(0, 40) || "Utilizador";
}

/* Mensagens do Supabase em português simples. Nenhuma diz se o email tem
   conta: "credenciais inválidas" serve para os dois casos. */
export function traduzErro(erro) {
  const m = String(erro?.message || erro || "").toLowerCase();
  if (m.includes("failed to fetch") || m.includes("network") || m.includes("load failed"))
    return "Sem ligação à internet. Tenta outra vez quando tiveres rede.";
  if (m.includes("invalid login credentials")) return "O email ou a password não estão certos.";
  if (m.includes("email not confirmed")) return "Falta confirmar o email. Pede antes um código: entra na mesma.";
  if (m.includes("token has expired") || m.includes("otp") || m.includes("invalid token") || m.includes("expired"))
    return "Esse código não está certo ou já passou do prazo. Pede outro.";
  if (m.includes("rate limit") || m.includes("for security purposes") || m.includes("too many"))
    return "Foram pedidos muitos emails seguidos. Espera um minuto e tenta outra vez.";
  if (m.includes("password should be")) return "A password precisa de ter pelo menos 6 caracteres.";
  return "Não foi possível agora. Tenta outra vez daqui a pouco.";
}

/*
 * Fotografia do ecrã de entrar. Ainda não há: fica a cor lisa.
 * Quando houver, pôr o ficheiro em public/login/ e preencher, por exemplo:
 *   { src: "/login/foto.webp", largura: 1290, altura: 1400,
 *     foco: "50% 35%",       // o ponto da fotografia que nunca é cortado
 *     fundo: "#0f1311" }     // o tom escuro da parte de baixo da fotografia
 */
export const IMAGEM_LOGIN = null;

/*
 * Ligações legais por baixo dos botões. Uma página que ainda não existe
 * fica a null e a ligação não aparece: nada de texto legal inventado.
 * Os termos de serviço estão por escrever (ver LOGIN.md).
 */
export const LEGAL = {
  privacidade: { texto: "Política de privacidade", href: "/privacidade" },
  termos: null, // { texto: "Termos de serviço", href: "/termos" }
};

/*
 * Etiqueta "Última vez": o método da última entrada COM SUCESSO, guardado
 * só neste dispositivo (fora da sincronização, ver CHAVES_SYNC em
 * lib/sync.js). Guarda só "google", "email" ou "apple": nunca o email nem
 * o nome. Sobrevive a terminar sessão; desaparece com os dados da app.
 *
 * A Google sai da app para entrar, por isso a escolha fica "pendente" até a
 * sessão chegar. Se a pessoa cancelar, não chega sessão e a etiqueta não
 * muda.
 */
export const METODOS = ["apple", "google", "email"];
const CHAVE_ULTIMO = "poupeja_ultimo_metodo";
const CHAVE_PENDENTE = "poupeja_login_pendente";
const VALIDADE_PENDENTE = 30 * 60 * 1000; // 30 minutos para voltar da Google ou abrir o email

function armazem(a) {
  if (a) return a;
  try { return typeof localStorage !== "undefined" ? localStorage : null; } catch { return null; }
}

export function lerUltimoMetodo(a) {
  try {
    const m = armazem(a)?.getItem(CHAVE_ULTIMO);
    return METODOS.includes(m) ? m : null;
  } catch { return null; }
}

export function guardarUltimoMetodo(metodo, a) {
  if (!METODOS.includes(metodo)) return;
  try {
    const s = armazem(a);
    s?.setItem(CHAVE_ULTIMO, metodo);
    s?.removeItem(CHAVE_PENDENTE);
  } catch {}
}

export function marcarMetodoPendente(metodo, a, agora = Date.now()) {
  if (!METODOS.includes(metodo)) return;
  try { armazem(a)?.setItem(CHAVE_PENDENTE, JSON.stringify({ m: metodo, t: agora })); } catch {}
}

/* Chamada quando a app sabe se há sessão. Com sessão, e se o método pendente
   é mesmo um dos da conta, passa a ser o "último". Sem sessão (cancelou ou
   falhou), o pendente é deitado fora e o último fica como estava. */
export function confirmarMetodoPendente(session, a, agora = Date.now()) {
  const s = armazem(a);
  if (!s) return null;
  let p = null;
  try { p = JSON.parse(s.getItem(CHAVE_PENDENTE) || "null"); } catch {}
  if (!p) return null;
  try { s.removeItem(CHAVE_PENDENTE); } catch {}
  if (!session?.user || !METODOS.includes(p.m) || !(agora - p.t <= VALIDADE_PENDENTE)) return null;
  const doUtilizador = (session.user.identities || []).map(i => i.provider);
  const fornecedores = session.user.app_metadata?.providers || [];
  if (p.m !== "email" && !doUtilizador.includes(p.m) && !fornecedores.includes(p.m)) return null;
  guardarUltimoMetodo(p.m, s);
  return p.m;
}
