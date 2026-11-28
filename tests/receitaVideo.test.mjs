import { test } from "node:test";
import assert from "node:assert/strict";
import { primeiroLink, fonteDoLink, linkTikTok, limparReceita, jsonDaResposta, dadosOembed, comCustos, promptReceita } from "../lib/receitaVideo.js";
import { resumosDosPrecos } from "../lib/receitasCusto.js";
import { custoReceita } from "../lib/seoPrecos.js";

test("importar receita: o link de um texto partilhado", () => {
  assert.equal(primeiroLink("Vê este vídeo! https://vm.tiktok.com/ZMabc12/ #receita"), "https://vm.tiktok.com/ZMabc12/");
  assert.equal(primeiroLink("sem link nenhum"), null);
  assert.equal(primeiroLink("(https://www.tiktok.com/@a/video/1)."), "https://www.tiktok.com/@a/video/1");
});

test("importar receita: só se abrem links do TikTok, e sem rastreio", () => {
  assert.equal(fonteDoLink("https://www.instagram.com/reel/abc/"), "instagram");
  assert.equal(fonteDoLink("https://youtu.be/x"), "youtube");
  assert.equal(fonteDoLink("https://blog.pt/receita"), "outro");
  assert.equal(fonteDoLink("javascript:alert(1)"), null);
  assert.equal(linkTikTok("https://www.tiktok.com/@chef/video/123?is_from_webapp=1&sender=x"), "https://www.tiktok.com/@chef/video/123");
  assert.equal(linkTikTok("https://tiktok.com.malicioso.pt/@a/video/1"), null);
  assert.equal(linkTikTok("https://169.254.169.254/latest"), null);
});

test("importar receita: ingredientes ligados ao dicionário, o resto pelo nome", () => {
  const r = limparReceita({
    receita: true, titulo: "Salmão no forno <script>", porcoes: 2, tempoMin: 35,
    ingredientes: [
      { key: "salmao", q: 400 }, { key: "salmao", q: 100 }, { key: "batata", q: 500 },
      { key: null, nome: "Molho de soja", q: 2, u: "c. sopa" }, { key: "inventado", nome: "", q: 1 },
      { key: null, nome: "Sésamo", q: 1, u: "punhado" },
    ],
    passos: ["Corta as batatas.", "", "Leva ao forno (30 min)."],
    trocas: [{ de: "salmao", para: "pescada" }, { de: "batata", para: "salmao" }, { de: "x", para: "y" }],
  });
  assert.equal(r.titulo, "Salmão no forno script");
  assert.equal(r.porcoes, 2);
  assert.deepEqual(r.ingredientes.map((i) => i.key), ["salmao", "batata", "livre:molho de soja", "livre:sésamo"]);
  assert.equal(r.ingredientes[0].compra, "Salmão");
  assert.equal(r.ingredientes[3].u, "q.b."); // unidade desconhecida
  assert.equal(r.passos.length, 2);
  assert.deepEqual(r.trocas.map((t) => `${t.de}>${t.para}`), ["salmao>pescada"]);
});

test("importar receita: sem receita não há nada", () => {
  assert.equal(limparReceita({ receita: false }), null);
  assert.equal(limparReceita({ receita: true, ingredientes: [] }), null);
  assert.equal(limparReceita(null), null);
  assert.deepEqual(jsonDaResposta('Aqui está: {"receita":false} fim'), { receita: false });
  assert.equal(jsonDaResposta("nada"), null);
});

test("importar receita: do oEmbed só a legenda e o autor do TikTok", () => {
  assert.deepEqual(dadosOembed({ title: "Bitoque 🥩 ingredientes…", author_name: "chef", author_url: "https://www.tiktok.com/@chef", html: "<script>" }),
    { legenda: "Bitoque 🥩 ingredientes…", autor: "chef", autorUrl: "https://www.tiktok.com/@chef" });
  assert.equal(dadosOembed({ title: "x", author_url: "https://mau.pt" }).autorUrl, null);
  assert.equal(dadosOembed({}), null);
});

test("importar receita: o prompt leva o dicionário e o texto (ou só o pedido da foto)", () => {
  const p = promptReceita("2 ovos e batata");
  assert.match(p, /salmao \| Salmão \| g/);
  assert.match(p, /2 ovos e batata/);
  assert.doesNotMatch(promptReceita(), /TEXTO:/);
});

test("importar receita: custo e trocas com os preços guardados", () => {
  const agora = Date.now();
  const resumos = resumosDosPrecos({ geradoEm: new Date(agora).toISOString(), precos: {
    salmao: { u: "kg", v: 15, l: "Continente" }, pescada: { u: "kg", v: 6, l: "Lidl" }, batatas: { u: "kg", v: 1, l: "Auchan" }, "mau slug": { u: "kg", v: 1 },
  } }, agora);
  assert.equal(resumos.size, 3);
  const r = limparReceita({ receita: true, porcoes: 4, ingredientes: [{ key: "salmao", q: 600 }, { key: "batata", q: 1000 }], trocas: [{ de: "salmao", para: "pescada" }] });
  const c = comCustos(r, resumos, custoReceita);
  assert.equal(c.custo.total, 10); // 0,6 × 15 + 1 × 1
  assert.equal(c.trocas[0].poupa, 5.4); // 0,6 × (15 − 6)
  // Sem preços: nem custo nem trocas (não se promete poupança que não se sabe).
  assert.deepEqual(comCustos(r, null, custoReceita).trocas, []);
  // Mapa velho não serve.
  assert.equal(resumosDosPrecos({ geradoEm: "2020-01-01T00:00:00Z", precos: { salmao: { u: "kg", v: 1 } } }), null);
});

test("importar receita: id do vídeo e legenda da página do TikTok", async () => {
  const { idVideoTikTok, dadosPaginaTikTok } = await import("../lib/receitaVideo.js");
  assert.equal(idVideoTikTok("https://www.tiktok.com/@chef/video/7301234567890123456"), "7301234567890123456");
  assert.equal(idVideoTikTok("https://m.tiktok.com/v/7301234567890123456.html"), "7301234567890123456");
  assert.equal(idVideoTikTok("https://vm.tiktok.com/ZN8HPryTA/"), null);
  assert.equal(idVideoTikTok("https://www.tiktok.com/@chef/photo/7301234567890123456"), "7301234567890123456");
  const html = '<script>{"itemInfo":{"itemStruct":{"desc":"Frango no forno 🍗\\n1 kg de frango, 2 cebolas \\"top\\"","author":{"uniqueId":"chef.pt"}}}}</script>';
  assert.deepEqual(dadosPaginaTikTok(html), { legenda: 'Frango no forno 🍗\n1 kg de frango, 2 cebolas "top"', autor: "chef.pt", autorUrl: "https://www.tiktok.com/@chef.pt" });
  assert.equal(dadosPaginaTikTok('<meta property="og:description" content="Massa com atum e tomate, 20 min">').legenda, "Massa com atum e tomate, 20 min");
  assert.equal(dadosPaginaTikTok("<html></html>"), null);
});

test("importar receita: legenda do TikTok lida no browser, verificada", async () => {
  const { tiktokDoCliente, dadosPaginaTikTok } = await import("../lib/receitaVideo.js");
  assert.deepEqual(tiktokDoCliente({ link: "https://www.tiktok.com/@d/video/7687980430162758944?x=1", legenda: "Receita: 1 wrap, 3 ovos", autor: "d", autorUrl: "https://www.tiktok.com/@d" }),
    { legenda: "Receita: 1 wrap, 3 ovos", autor: "d", autorUrl: "https://www.tiktok.com/@d", link: "https://www.tiktok.com/@d/video/7687980430162758944" });
  assert.equal(tiktokDoCliente({ link: "https://mau.pt/x", legenda: "Receita: 1 wrap, 3 ovos" }), null);
  assert.equal(tiktokDoCliente({ link: "https://www.tiktok.com/@d/video/1234567890", legenda: "curta" }), null);
  assert.equal(tiktokDoCliente({ link: "https://www.tiktok.com/@d/video/1234567890", legenda: "Receita boa aqui", autorUrl: "https://mau.pt" }).autorUrl, null);
  // Página com várias "desc": vale a que vem depois do id do vídeo.
  const html = '{"desc":"Música original de alguém aqui"}...{"id":"7687980430162758944","desc":"Receita com 3 ovos e 1 wrap"}';
  assert.equal(dadosPaginaTikTok(html, "7687980430162758944").legenda, "Receita com 3 ovos e 1 wrap");
});

test("importar receita: legendas automáticas do TikTok (o que é dito)", async () => {
  const { legendasDaPagina, textoDeVtt, textoComFala } = await import("../lib/receitaVideo.js");
  const html = '{"id":"123456789012","video":{"subtitleInfos":[{"LanguageID":"2","LanguageCodeName":"eng-US","Url":"https:\\u002F\\u002Fv16-webapp.tiktok.com\\u002Fsub\\u002Fen.vtt","Format":"webvtt","Source":"MT"},{"LanguageID":"9","LanguageCodeName":"por-PT","Url":"https://v16-webapp.tiktok.com/sub/pt.vtt","Format":"webvtt","Source":"ASR"},{"LanguageCodeName":"por-PT","Url":"https://mau.pt/x.vtt","Format":"webvtt"}]}}';
  const l = legendasDaPagina(html, "123456789012");
  assert.deepEqual(l.map((x) => x.url), ["https://v16-webapp.tiktok.com/sub/pt.vtt", "https://v16-webapp.tiktok.com/sub/en.vtt"]);
  const vtt = "WEBVTT\n\n1\n00:00:00.000 --> 00:00:02.000\nBatemos três ovos\n\n2\n00:00:02.000 --> 00:00:04.000\n<c>Batemos três ovos</c>\n\n3\n00:00:04.000 --> 00:00:06.000\ne juntamos fiambre.";
  assert.equal(textoDeVtt(vtt), "Batemos três ovos e juntamos fiambre.");
  assert.match(textoComFala("Wrap fit", "três ovos"), /Wrap fit\n\nO QUE É DITO NO VÍDEO.*\ntrês ovos/);
  assert.equal(textoComFala("só legenda", ""), "só legenda");
});

test("importar receita: link do vídeo na página do TikTok (para o áudio)", async () => {
  const { videoDaPagina } = await import("../lib/receitaVideo.js");
  const html = '{"id":"999","video":{"playAddr":"https://outro.tiktok.com/a.mp4"}}{"id":"123456789012","video":{"playAddr":"https:\\u002F\\u002Fv16-webapp-prime.tiktok.com\\u002Fvideo\\u002Ftos\\u002Fx.mp4?a=1","downloadAddr":"https://mau.pt/v.mp4"}}';
  assert.equal(videoDaPagina(html, "123456789012"), "https://v16-webapp-prime.tiktok.com/video/tos/x.mp4?a=1");
  assert.equal(videoDaPagina('{"id":"1","video":{"playAddr":"https://mau.pt/x.mp4"}}', "1"), null);
});
