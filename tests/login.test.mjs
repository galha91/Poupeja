import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizarEmail, emailValido, limparCodigo, nomeDoEmail, traduzErro } from "../lib/login.js";

test("email: maiúsculas e espaços no fim dão o mesmo email", () => {
  assert.equal(normalizarEmail("  Rui.Silva@Mail.PT "), "rui.silva@mail.pt");
  assert.equal(normalizarEmail(undefined), "");
});

test("email: apanha o engano óbvio e deixa passar o resto", () => {
  assert.ok(emailValido("ana@sapo.pt"));
  assert.ok(emailValido(" Ana@Sapo.PT "));
  assert.ok(!emailValido("ana@sapo"));
  assert.ok(!emailValido("ana sapo.pt"));
  assert.ok(!emailValido("@sapo.pt"));
  assert.ok(!emailValido(""));
});

test("código: aceita colar com espaços ou hífen", () => {
  assert.equal(limparCodigo("123 456"), "123456");
  assert.equal(limparCodigo("123-456\n"), "123456");
  assert.equal(limparCodigo("O teu código é 987654"), "987654");
});

test("nome de uma conta nova sai do email", () => {
  assert.equal(nomeDoEmail("Maria.Joao@gmail.com"), "maria.joao");
  assert.equal(nomeDoEmail(""), "Utilizador");
});

test("erros: português e sem dizer se o email tem conta", () => {
  const credenciais = traduzErro({ message: "Invalid login credentials" });
  assert.match(credenciais, /email ou a password/);
  assert.doesNotMatch(credenciais, /não existe|não encontr|já existe|registad/i);
  assert.match(traduzErro(new TypeError("Failed to fetch")), /Sem ligação/);
  assert.match(traduzErro({ message: "Token has expired or is invalid" }), /código/);
  assert.match(traduzErro({ message: "For security purposes, you can only request this after 42 seconds" }), /Espera/);
  // Nunca a mensagem crua em inglês
  assert.doesNotMatch(traduzErro({ message: "Something odd" }), /[Ss]omething/);
});

test("ligações legais: só aparecem páginas que existem", async () => {
  const { LEGAL } = await import("../lib/login.js");
  const { existsSync } = await import("node:fs");
  for (const p of Object.values(LEGAL).filter(Boolean)) {
    const ficheiro = `pages${p.href}`;
    assert.ok(existsSync(`${ficheiro}.jsx`) || existsSync(`${ficheiro}.js`), `falta a página ${p.href}`);
  }
});

test("CSP: a política de privacidade pode abrir dentro da app", async () => {
  const { readFileSync } = await import("node:fs");
  const config = readFileSync("next.config.js", "utf8");
  assert.match(config, /"frame-src 'self' /);
  assert.match(config, /"frame-ancestors 'self'"/); // e só o próprio site a pode emoldurar
});

function armazemFalso() {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m };
}
const sessaoGoogle = { user: { identities: [{ provider: "google" }], app_metadata: { providers: ["google"] }, email: "a@b.pt" } };

test("última vez: nada na primeira visita", async () => {
  const { lerUltimoMetodo } = await import("../lib/login.js");
  assert.equal(lerUltimoMetodo(armazemFalso()), null);
});

test("última vez: a Google só conta quando a sessão chega", async () => {
  const L = await import("../lib/login.js");
  const a = armazemFalso();
  L.marcarMetodoPendente("google", a, 1000);
  assert.equal(L.lerUltimoMetodo(a), null, "antes de voltar da Google não muda");
  assert.equal(L.confirmarMetodoPendente(sessaoGoogle, a, 2000), "google");
  assert.equal(L.lerUltimoMetodo(a), "google");
});

test("última vez: cancelar ou falhar não muda a etiqueta", async () => {
  const L = await import("../lib/login.js");
  const a = armazemFalso();
  L.guardarUltimoMetodo("email", a);
  L.marcarMetodoPendente("google", a, 1000);
  assert.equal(L.confirmarMetodoPendente(null, a, 2000), null, "voltou sem sessão (cancelou)");
  assert.equal(L.lerUltimoMetodo(a), "email");
  L.marcarMetodoPendente("google", a, 1000);
  assert.equal(L.confirmarMetodoPendente(sessaoGoogle, a, 1000 + 31 * 60 * 1000), null, "pendente velho");
  assert.equal(L.lerUltimoMetodo(a), "email");
  L.marcarMetodoPendente("google", a, 1000);
  const soEmail = { user: { identities: [{ provider: "email" }], app_metadata: { providers: ["email"] } } };
  assert.equal(L.confirmarMetodoPendente(soEmail, a, 2000), null, "a sessão não é da Google");
  assert.equal(L.lerUltimoMetodo(a), "email");
});

test("última vez: guarda só o método, nunca o email ou o nome", async () => {
  const L = await import("../lib/login.js");
  const a = armazemFalso();
  L.marcarMetodoPendente("google", a, 1);
  L.confirmarMetodoPendente(sessaoGoogle, a, 2);
  for (const v of a.m.values()) assert.doesNotMatch(v, /@|a@b/);
  L.guardarUltimoMetodo("rui@mail.pt", a);
  assert.equal(L.lerUltimoMetodo(a), "google", "valores estranhos são recusados");
});
