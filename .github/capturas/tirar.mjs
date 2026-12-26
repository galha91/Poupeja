// Capturas para a Play Store, tiradas do site em produção (1080x2160).
import { chromium } from "playwright";
import fs from "node:fs";
const B = "https://xn--poupej-uta.com";
const OUT = ".github/capturas/out";
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 360, height: 720 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  locale: "pt-PT", timezoneId: "Europe/Lisbon", colorScheme: "light",
  geolocation: { latitude: 38.7369, longitude: -9.1427 }, permissions: ["geolocation"],
});
await ctx.addInitScript(() => {
  try {
    localStorage.setItem("poupeja_nao_contar", "1");
    localStorage.setItem("poupeja_cookies", "nao");
    if (!localStorage.getItem("poupeja_lista_compras"))
      localStorage.setItem("poupeja_lista_compras", JSON.stringify(
        ["leite meio-gordo", "azeite", "arroz agulha", "ovos", "massa esparguete"].map((nome, i) => ({ id: 1000 + i, nome, qtd: 1, feito: false }))));
  } catch {}
});
const log = [];
async function ecra(nome, caminho, passos) {
  const p = await ctx.newPage();
  try {
    await p.goto(B + caminho, { waitUntil: "load", timeout: 60000 });
    await p.waitForTimeout(6000);
    if (passos) await passos(p);
  } catch (e) { log.push(`${nome}: ${String(e).slice(0, 300)}`); }
  await p.screenshot({ path: `${OUT}/${nome}.png` }).catch((e) => log.push(String(e)));
  fs.writeFileSync(`${OUT}/${nome}.txt`, (await p.locator("body").innerText().catch(() => "")).slice(0, 5000));
  await p.close();
}
await ecra("1-inicio", "/");
await ecra("2-combustivel", "/?atalho=mobilidade");
await ecra("3-comparar", "/?atalho=mercados", async (p) => {
  const i = p.locator("input:visible").first();
  await i.fill("azeite"); await i.press("Enter"); await p.waitForTimeout(12000);
});
await ecra("4-lista", "/?atalho=lista", async (p) => {
  await p.locator("button:visible").filter({ hasText: /compar|mais barat|onde/i }).first().click({ timeout: 5000 });
  await p.waitForTimeout(20000);
});
await ecra("5-folhetos", "/?atalho=folhetos");
await ecra("6-taloes", "/?atalho=taloes");
await ecra("7-receitas", "/?atalho=receitas");
fs.writeFileSync(`${OUT}/log.txt`, log.join("\n") || "ok");
await browser.close();
