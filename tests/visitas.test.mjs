import { test } from "node:test";
import assert from "node:assert/strict";
import { caminhoValido, eBot, classificarOrigem } from "../lib/visitas.js";

test("caminhos: tira query, barra final e maiúsculas", () => {
  assert.equal(caminhoValido("/Combustiveis/Braga/?x=1#a"), "/combustiveis/braga");
  assert.equal(caminhoValido("/"), "/");
});
test("caminhos: recusa admin, api e lixo", () => {
  assert.equal(caminhoValido("/admin"), null);
  assert.equal(caminhoValido("/api/x"), null);
  assert.equal(caminhoValido("//evil.com"), null);
  assert.equal(caminhoValido("/a b"), null);
  assert.equal(caminhoValido("/" + "a".repeat(100)), null);
  assert.equal(caminhoValido(5), null);
});
test("bots", () => {
  assert.equal(eBot("Googlebot/2.1"), true);
  assert.equal(eBot(""), true);
  assert.equal(eBot("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari"), false);
});
test("origens", () => {
  const eu = "xn--poupej-uta.com";
  assert.equal(classificarOrigem("", eu), "direto");
  assert.equal(classificarOrigem("interno", eu), "interno");
  assert.equal(classificarOrigem("https://www.google.com/", eu), "google");
  assert.equal(classificarOrigem("https://l.facebook.com/l.php?u=1", eu), "facebook");
  assert.equal(classificarOrigem("https://www.instagram.com/", eu), "instagram");
  assert.equal(classificarOrigem("https://xn--poupej-uta.com/x", eu), "interno");
  assert.equal(classificarOrigem("https://exemplo.pt/", eu), "outro");
  assert.equal(classificarOrigem("android-app://com.google.android.googlequicksearchbox", eu), "google");
});

test("etiquetas nos links", async () => {
  const { origemEtiqueta } = await import("../lib/visitas.js");
  assert.equal(origemEtiqueta("fb"), "facebook");
  assert.equal(origemEtiqueta("IG"), "instagram");
  assert.equal(origemEtiqueta("xpto"), null);
  assert.equal(origemEtiqueta(undefined), null);
});

import { regiaoDe, tipoDispositivo, modoValido, recorrenciaValida, origemEtiqueta } from "../lib/visitas.js";
test("região: distrito, estrangeiro, desconhecida", () => {
  assert.equal(regiaoDe("PT", "11"), "Lisboa");
  assert.equal(regiaoDe("PT", "PT-13"), "Porto");
  assert.equal(regiaoDe("PT", "99"), "Portugal (outra)");
  assert.equal(regiaoDe("ES", "M"), "Estrangeiro");
  assert.equal(regiaoDe(undefined, undefined), "Desconhecida");
});
test("aparelho", () => {
  assert.equal(tipoDispositivo("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari"), "telemóvel");
  assert.equal(tipoDispositivo("Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile Safari"), "telemóvel");
  assert.equal(tipoDispositivo("Mozilla/5.0 (Linux; Android 14; SM-X900) Safari"), "tablet");
  assert.equal(tipoDispositivo("Mozilla/5.0 (iPad; CPU OS 17_0) Safari"), "tablet");
  assert.equal(tipoDispositivo("Mozilla/5.0 (Windows NT 10.0) Chrome"), "computador");
});
test("modo e recorrência: só valores conhecidos", () => {
  assert.equal(modoValido("pwa"), "pwa");
  assert.equal(modoValido("x"), null);
  assert.equal(recorrenciaValida("novo"), "novo");
  assert.equal(recorrenciaValida("<script>"), null);
});

test("etiquetas por publicação: origem pelo prefixo e campanha válida", async () => {
  const { origemEtiqueta, campanhaValida } = await import("../lib/visitas.js");
  assert.equal(origemEtiqueta("ig"), "instagram");
  assert.equal(origemEtiqueta("ig-reel-azeite"), "instagram");
  assert.equal(origemEtiqueta("tt3"), "tiktok");
  assert.equal(origemEtiqueta("email-semanal"), "email");
  assert.equal(origemEtiqueta("igreja"), null);
  assert.equal(campanhaValida("IG-Reel-Azeite"), "ig-reel-azeite");
  assert.equal(campanhaValida("a b"), null);
  assert.equal(campanhaValida("x".repeat(50)), null);
});

test("origens da campanha: Reddit, Telegram, YouTube e LinkedIn", () => {
  assert.equal(classificarOrigem("https://www.reddit.com/r/literaciafinanceira/", "poupeja.com"), "reddit");
  assert.equal(classificarOrigem("https://t.me/poupeja", "poupeja.com"), "telegram");
  assert.equal(classificarOrigem("https://www.youtube.com/shorts/x", "poupeja.com"), "youtube");
  assert.equal(classificarOrigem("https://lnkd.in/abc", "poupeja.com"), "linkedin");
  assert.equal(classificarOrigem("https://internet.me/", "poupeja.com"), "outro");
  assert.equal(origemEtiqueta("rd-cabaz-s1"), "reddit");
  assert.equal(origemEtiqueta("tg"), "telegram");
  assert.equal(origemEtiqueta("yt-g1"), "youtube");
  assert.equal(origemEtiqueta("li-historia"), "linkedin");
  // Etiquetas que já existiam e não podem mudar de dono.
  assert.equal(origemEtiqueta("partilha-lista"), null);
  assert.equal(origemEtiqueta("lista"), null);
  assert.equal(origemEtiqueta("fb-pais-s1"), "facebook");
});

import { familiaNavegador } from "../lib/visitas.js";

test("familiaNavegador: browser e sistema, sem versão menor", () => {
  assert.equal(familiaNavegador("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.86 Safari/537.36"), "Chrome 131 · Windows");
  assert.equal(familiaNavegador("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.2903.70"), "Edge 131 · Windows");
  assert.equal(familiaNavegador("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15"), "Safari 18 · macOS");
  assert.equal(familiaNavegador("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1"), "Chrome 131 · iOS");
  assert.equal(familiaNavegador("Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0"), "Firefox 133 · Linux");
  assert.equal(familiaNavegador(""), "outro · outro");
});
