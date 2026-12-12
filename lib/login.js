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
