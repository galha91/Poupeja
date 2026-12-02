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

test("emojis: todos os ingredientes do dicionário têm um, e os nomes parecidos não se trocam", async () => {
  const { emojiIngrediente } = await import("../lib/receitas/motor.js");
  const { INGREDIENTES } = await import("../lib/receitas/ingredientes.js");
  const sem = Object.values(INGREDIENTES).filter((i) => emojiIngrediente(i.nome) === "🛒").map((i) => i.nome);
  assert.deepEqual(sem, []);
  const casos = { "Alho-francês": "🥬", Alho: "🧄", Cogumelos: "🍄", Mel: "🍯", "Broa de milho": "🍞", "Milho doce": "🌽", Salada: "🥗", Sal: "🧂",
    "Chocolate de culinária": "🍫", Chocos: "🦑", "Esparguete à bolonhesa": "🍝", "Bolo de iogurte": "🍰", "Couve-flor": "🥦", Camarão: "🦐", Salmão: "🐟", Salsichas: "🌭" };
  for (const [n, e] of Object.entries(casos)) assert.equal(emojiIngrediente(n), e, n);
});

test("importar receita: quantidades estimadas ficam marcadas", async () => {
  const { limparReceita, promptReceita } = await import("../lib/receitaVideo.js");
  const r = limparReceita({ receita: true, ingredientes: [{ key: "ovo", q: 8, est: true }, { key: "batata", q: 500 }, { key: "sal", q: 0, est: true }] });
  assert.equal(r.ingredientes[0].estimado, true);
  assert.equal(r.ingredientes[1].estimado, undefined);
  assert.equal(r.ingredientes[2].estimado, undefined); // q.b. nunca é "estimado"
  assert.match(promptReceita("x", "video"), /texto que aparece no ecrã/);
  assert.match(promptReceita("x", "video"), /DESCRIÇÃO DA PUBLICAÇÃO/);
  assert.match(promptReceita("x"), /"est":true/);
});

test("importar receita: YouTube, Instagram, sites e SSRF", async () => {
  const { idYouTube, codigoInstagram, dadosEmbedInstagram, receitaJsonLd, textoDaPagina, ipPrivado, imagensDaPagina } = await import("../lib/receitaVideo.js");
  assert.equal(idYouTube("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1"), "dQw4w9WgXcQ");
  assert.equal(idYouTube("https://youtu.be/dQw4w9WgXcQ?si=x"), "dQw4w9WgXcQ");
  assert.equal(idYouTube("https://youtube.com/shorts/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(idYouTube("https://m.youtube.com/watch?v=dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(idYouTube("https://www.youtube.com/@canal"), null);
  assert.equal(codigoInstagram("https://www.instagram.com/reel/C1a2B3c4D5e/?igsh=x"), "C1a2B3c4D5e");
  assert.equal(codigoInstagram("https://instagram.com/p/C1a2B3c4D5e/"), "C1a2B3c4D5e");
  assert.equal(codigoInstagram("https://www.instagram.com/chef/"), null);
  const ig = dadosEmbedInstagram('<div class="Caption"><a class="CaptionUsername" href="#">chef.pt</a> Bolo de cenoura<br>3 ovos &amp; 200 g de açúcar<div class="CaptionComments"></div></div> "video_url":"https:\\/\\/scontent.cdninstagram.com\\/v\\/x.mp4"');
  assert.equal(ig.autor, "chef.pt");
  assert.equal(ig.legenda, "Bolo de cenoura\n3 ovos & 200 g de açúcar");
  assert.equal(ig.video, "https://scontent.cdninstagram.com/v/x.mp4");
  assert.equal(dadosEmbedInstagram('"video_url":"https://mau.pt/x.mp4"'), null);
  const html = '<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage"},{"@type":"Recipe","name":"Arroz de pato","recipeYield":"4","author":{"name":"Tia Rosa"},"recipeIngredient":["500 g de arroz","1 pato"],"recipeInstructions":[{"@type":"HowToStep","text":"Coze o pato."}]}]}</script>';
  const j = receitaJsonLd(html);
  assert.equal(j.autor, "Tia Rosa");
  assert.match(j.texto, /Receita: Arroz de pato[\s\S]*- 500 g de arroz[\s\S]*1\. Coze o pato\./);
  assert.equal(receitaJsonLd("<p>sem receita</p>"), null);
  assert.match(textoDaPagina("<nav>menu</nav><article><h1>Sopa</h1><p>2 cenouras</p></article><footer>x</footer>"), /Sopa\n2 cenouras/);
  for (const ip of ["127.0.0.1", "10.1.2.3", "192.168.1.1", "172.20.0.1", "169.254.169.254", "0.0.0.0", "::1", "fd00::1", "::ffff:127.0.0.1", "100.64.0.1"]) assert.equal(ipPrivado(ip), true, ip);
  for (const ip of ["8.8.8.8", "151.101.1.1", "2606:4700::1111"]) assert.equal(ipPrivado(ip), false, ip);
  const post = '{"id":"123456789012","imagePost":{"images":[{"imageURL":{"urlList":["https:\\u002F\\u002Fp16-sign.tiktokcdn-eu.com\\u002Fa.jpeg"]}},{"imageURL":{"urlList":["https://mau.pt/b.jpeg"]}}],"cover":{}}}';
  assert.deepEqual(imagensDaPagina(post, "123456789012"), ["https://p16-sign.tiktokcdn-eu.com/a.jpeg"]);
});

test("importar receita: Instagram pelo JSON do embed e pelas meta tags", async () => {
  const { dadosEmbedInstagram, dadosMetaInstagram } = await import("../lib/receitaVideo.js");
  const dupla = JSON.stringify(JSON.stringify({ shortcode_media: { owner: { id: "1", username: "chef.pt" }, edge_media_to_caption: { edges: [{ node: { text: "Bolo de cenoura\n3 ovos" } }] }, video_url: "https://scontent.cdninstagram.com/v/x.mp4" } }));
  const d = dadosEmbedInstagram(`<script>x({"contextJSON":${dupla}})</script>`);
  assert.equal(d.legenda, "Bolo de cenoura\n3 ovos");
  assert.equal(d.autor, "chef.pt");
  assert.equal(d.video, "https://scontent.cdninstagram.com/v/x.mp4");
  const m = dadosMetaInstagram('<meta property="og:description" content="1,234 likes, 56 comments - chef.pt on November 3, 2026: &quot;Bolo de cenoura com 3 ovos e 200 g de açúcar&quot;." /><meta property="og:video" content="https://scontent.cdninstagram.com/v/y.mp4" />');
  assert.equal(m.legenda, "Bolo de cenoura com 3 ovos e 200 g de açúcar");
  assert.equal(m.autor, "chef.pt");
  assert.equal(m.video, "https://scontent.cdninstagram.com/v/y.mp4");
  assert.equal(dadosMetaInstagram("<html></html>"), null);
});

test("importar receita: JSON com frações e intervalos ainda se lê", async () => {
  const { jsonDaResposta } = await import("../lib/receitaVideo.js");
  const j = jsonDaResposta('Aqui: {"receita":true,"ingredientes":[{"key":"acucar","q":1/4},{"key":null,"nome":"Dióspiros","q":3-4,"u":"un"},{"key":"arroz","q":1 1/2},{"key":"leite","q":2,5},],}');
  assert.deepEqual(j.ingredientes.map((i) => i.q), [0.25, 4, 1.5, 2.5]);
});

test("importar receita: preço dos ingredientes fora do dicionário pela pesquisa", async () => {
  const { custoPesquisa, totalReceita, precisaPesquisa } = await import("../lib/receitaPrecosPesquisa.js");
  const prod = (loja, precoUnidade, unidade, preco = precoUnidade) => ({ loja, lojaNome: loja, relevancia: 2, unidade, precoUnidade, preco });
  const kg = { modo: "unidade", produtos: [prod("Auchan", 2.38, "kg"), prod("Continente", 2.99, "kg")] };
  assert.equal(custoPesquisa({ q: 500, u: "g" }, kg).valor, 1.19);
  assert.equal(custoPesquisa({ q: 500, u: "g" }, kg).loja, "Auchan");
  assert.equal(custoPesquisa({ q: 2, u: "c. sopa" }, kg).valor, 0.07);
  const lata = { modo: "embalagem", produtos: [prod("Pingo Doce", 0, "un", 1.49), prod("Lidl", 0, "un", 1.19)] };
  assert.equal(custoPesquisa({ q: 1, u: "lata" }, lata).valor, 1.19);
  assert.equal(custoPesquisa({ q: 1, u: "q.b." }, kg), null);
  assert.equal(custoPesquisa({ q: 2, u: "un" }, kg).valor, 0.95); // 2 un ≈ 400 g ao preço do kg
  const ings = [{ key: "a", q: 1, u: "un", custo: 2 }, { key: "b", q: 500, u: "g" }, { key: "c", q: 0, u: "q.b." }, { key: "d", q: 1, u: "un", despensa: true }];
  assert.deepEqual(ings.filter(precisaPesquisa).map((i) => i.key), ["b"]);
  assert.deepEqual(totalReceita(ings, { b: { valor: 1.19 } }), { total: 3.19, comPreco: 2, contados: 2 });
});

test("termoPesquisa: o nome da prateleira, sem quantidade nem estado", async () => {
  const { termoPesquisa, custoPesquisa } = await import("../lib/receitaPrecosPesquisa.js");
  assert.equal(termoPesquisa("Dióspiro maduro"), "dióspiro");
  assert.equal(termoPesquisa("400 ml leite de coco"), "leite de coco");
  assert.equal(termoPesquisa("Arroz glutinoso"), "arroz glutinoso");
  assert.equal(termoPesquisa("Cebola picada"), "cebola");
  assert.equal(termoPesquisa("Dióspiro mole"), "dióspiro");
  assert.equal(termoPesquisa("Molho de tomate"), "molho de tomate");
  assert.equal(termoPesquisa("Amido de milho, para engrossar"), "amido de milho");
  const dados = { modo: "unidade", produtos: [{ loja: "aldi", lojaNome: "Aldi", nome: "Diospiro", relevancia: 2, unidade: "kg", precoUnidade: 1.99, preco: 1.99 }] };
  const c = custoPesquisa({ q: 4, u: "un" }, dados);
  assert.equal(c.produto, "Diospiro");
  assert.equal(c.loja, "Aldi");
  assert.equal(c.valor, 1.59);
});

test("relevância: a farinha de arroz glutinoso não é arroz glutinoso", async () => {
  const { relevancia, palavras } = await import("../lib/supermercados/relevancia.js");
  const t = palavras("arroz glutinoso");
  assert.equal(relevancia("Farinha de arroz farmer glutinoso 400g", t, "alimentação/sabores-do-mundo/cozinha-asiática/arroz-farinha-e-massas"), 1);
  assert.equal(relevancia("Arroz Glutinoso Erawan 1kg", t, "alimentação/arroz"), 2);
  assert.equal(relevancia("Farinha de Arroz 500g", palavras("farinha de arroz"), ""), 2);
});

test("termoPesquisa: o nome que a loja usa", async () => {
  const { termoPesquisa, custoPesquisa } = await import("../lib/receitaPrecosPesquisa.js");
  assert.equal(termoPesquisa("Fermento químico para bolo"), "fermento em pó");
  assert.equal(termoPesquisa("Essência de baunilha"), "aroma de baunilha");
  assert.equal(termoPesquisa("Bicarbonato de sódio"), "bicarbonato de sódio");
  const dados = { modo: "unidade", produtos: [
    { loja: "pd", lojaNome: "Pingo Doce", nome: "Bicarbonato de Sódio", categoria: "Aditivos e Acessórios para Roupa", relevancia: 2, unidade: "kg", precoUnidade: 1.65, preco: 1.65 },
    { loja: "auchan", lojaNome: "Auchan", nome: "Bicarbonato de sódio auchan 300g", categoria: "alimentação/mercearia", relevancia: 2, unidade: "kg", precoUnidade: 3.13, preco: 0.94 },
  ] };
  assert.equal(custoPesquisa({ q: 5, u: "g" }, dados).loja, "Auchan");
});

test("importar receitas: taxa de sucesso por origem e aviso", async () => {
  const { resumirImportacoes, origensEmFalha, resultadoDe } = await import("../lib/receitasImportacoes.js");
  assert.equal(resultadoDe(200, { receita: {} }), "ok");
  assert.equal(resultadoDe(200, { erro: "x" }), "sem_receita");
  assert.equal(resultadoDe(500, { erro: "x" }), "falhou");
  const r = resumirImportacoes([
    { fonte: "tiktok", resultado: "ok", total: 3, ms_total: 15000 },
    { fonte: "tiktok", resultado: "sem_receita", total: 9, ms_total: 0 },
    { fonte: "foto", resultado: "ok", total: 2, ms_total: 8000 },
  ]);
  assert.equal(r[0].fonte, "tiktok");
  assert.equal(r[0].taxa, 0.25);
  assert.equal(r[0].msMedio, 5000);
  assert.deepEqual(origensEmFalha(r).map((f) => f.fonte), ["tiktok"]);
});

test("compactarPesquisa: o melhor de cada loja, só comida, ~1 KB", async () => {
  const { compactarPesquisa, custoPesquisa } = await import("../lib/receitaPrecosPesquisa.js");
  const p = (loja, nome, pu, cat = "mercearia") => ({ loja, lojaNome: loja, nome, categoria: cat, relevancia: 2, unidade: "kg", precoUnidade: pu, preco: pu, imagem: "x".repeat(200) });
  const c = compactarPesquisa({ modo: "unidade", produtos: [p("A", "Bicarbonato de sódio", 3.13), p("A", "Bicarbonato de sódio 1kg", 4.4), p("B", "Bicarbonato de Sódio", 1.65, "Limpeza/Roupa")] }, "2026-12-01");
  assert.equal(c.produtos.length, 1);
  assert.equal(c.produtos[0].imagem, undefined);
  assert.ok(JSON.stringify(c).length < 400);
  assert.equal(custoPesquisa({ q: 100, u: "g" }, c, "2026-12-01").valor, 0.31);
});

test("instagram: a capa do reel quando o vídeo não vem", async () => {
  const { dadosEmbedInstagram, dadosMetaInstagram } = await import("../lib/receitaVideo.js");
  const embed = '<div class="Caption"><a class="CaptionUsername">cozinharcomestilo_</a> SOBREMESA COM 2 INGREDIENTES<div class="CaptionComments"></div></div><img class="EmbeddedMediaImage" alt="" src="https://scontent-lis1-1.cdninstagram.com/v/t51/123.jpg?a=1&amp;b=2" />';
  const d = dadosEmbedInstagram(embed);
  assert.equal(d.video, null);
  assert.equal(d.capa, "https://scontent-lis1-1.cdninstagram.com/v/t51/123.jpg?a=1&b=2");
  const m = dadosMetaInstagram('<meta property="og:image" content="https://evil.example.com/x.jpg" /><meta property="og:description" content="5 likes - x on October 20, 2026: &quot;Receita&quot;" />');
  assert.equal(m?.capa ?? null, null);
});
