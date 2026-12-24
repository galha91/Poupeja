#!/usr/bin/env node
/*
 * Peças do Instagram (@poupeja.oficial) no estilo do site: verde, Fraunces,
 * mealheiro e moeda. Ver LEIA-ME.md.
 *
 *   node gerar.mjs spec.json saida.mp4     formato "reel" ou "jantar" (9:16) ou "story" (16:9)
 *   node gerar.mjs spec.json pasta/        formato "slides" (01.jpg, 02.jpg…)
 *
 * Precisa de Chrome, ffmpeg e do registo npm (hyperframes e gsap). O spec é o
 * mesmo do gerador antigo (reel.py/gen.py), para este ter sempre recurso.
 */
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const FOTOS = join(AQUI, "../../public/receitas/fotos");
/* O símbolo da app, tal e qual o ícone do site. */
const ICONE = readFileSync(join(AQUI, "../../public/icon.svg"), "utf8").replace(/<!--.*?-->/g, "");
const CHROME = process.env.HYPERFRAMES_BROWSER_PATH || "/usr/bin/google-chrome";
const HF = "hyperframes@0.10.68";

const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
/* "1,42 €" nunca parte ao meio. */
const junta = (t) => esc(t).replace(/(\d) (€|%|kg|km|L\b)/g, "$1&nbsp;$2");
const palavras = (t, cl = "") => String(t).split(/\s+/).filter(Boolean).map((p) => `<span class="w"><span class="${cl}">${esc(p)}</span></span>`).join(" ");
const falha = (m) => { console.error("ERRO: " + m); process.exit(1); };

const CSS = `
@font-face{font-family:Fr;src:url(assets/fr.woff2);font-weight:100 900}
@font-face{font-family:Dm;src:url(assets/dm.woff2);font-weight:100 1000}
*{margin:0;padding:0;box-sizing:border-box}
body{overflow:hidden;background:#0b6b4f}
#root{position:relative;overflow:hidden;background:#0b6b4f;font-family:Dm,sans-serif;color:#fff}
.abs{position:absolute}.num{font-variant-numeric:tabular-nums;white-space:nowrap}
.fr{font-family:Fr,serif;font-weight:600;font-optical-sizing:none;font-variation-settings:"opsz" 60;letter-spacing:-.035em;line-height:1.04}
.am{color:#ffd36b}
.w{display:inline-block;overflow:hidden;vertical-align:top;padding:.04em .05em .2em 0;margin-bottom:-.2em}.w>span{display:inline-block}
.icone{display:block;flex:none;border-radius:23%;box-shadow:0 0 0 3px rgba(255,255,255,.28)}.icone svg{display:block;width:100%;height:100%}
.relevo{border-radius:50%;background:#0a5f46}
.barra{overflow:hidden;background:#0a5a42}
.barra .c{display:flex;align-items:center;justify-content:space-between;height:100%;background:#084c39;font-weight:700;white-space:nowrap;gap:20px}
.barra.g{background:#ffd36b}.barra.g .c{background:#fff;color:#0b6b4f}
`;

const PORCO = (id, moeda) => `<svg id="${id}" class="abs" style="overflow:visible" viewBox="76 60 366 366">
<path d="M112 260Q80 240 90 210Q100 180 120 200" stroke="#fff" stroke-width="11" fill="none" stroke-linecap="round"/><rect x="165" y="372" width="34" height="54" rx="10" fill="#cfe3d9"/><rect x="292" y="372" width="34" height="54" rx="10" fill="#cfe3d9"/><rect x="200" y="378" width="34" height="48" rx="10" fill="#fff"/><rect x="326" y="368" width="34" height="58" rx="10" fill="#fff"/><ellipse cx="256" cy="280" rx="148" ry="122" fill="#fff"/><circle cx="370" cy="220" r="66" fill="#fff"/><path d="M330 178Q334 138 368 146Q374 166 358 178Z" fill="#8fc4ae"/><circle cx="386" cy="206" r="8" fill="#14231c"/><ellipse cx="415" cy="236" rx="19" ry="16" fill="#8fc4ae"/><circle cx="410" cy="235" r="3.5" fill="#14231c"/><circle cx="421" cy="235" r="3.5" fill="#14231c"/>
${moeda ? `<defs><clipPath id="corte"><rect x="100" y="-1200" width="300" height="1372"/></clipPath></defs><g clip-path="url(#corte)"><g id="moeda"><circle cx="246" cy="122" r="44" fill="#ffd36b"/><circle cx="246" cy="122" r="33" fill="none" stroke="#b97a14" stroke-width="4"/><path d="M260 109a17 17 0 1 0 0 26M224 117h24M224 127h22" stroke="#8a5616" stroke-width="5.5" fill="none" stroke-linecap="round"/></g></g>` : ""}
<rect x="206" y="166" width="80" height="11" rx="5.5" fill="#084c39"/></svg>`;

/* As barras. A mais barata é branca e o amarelo é o que se poupa: à escala. */
function barras(spec, x, base, larg, altMax) {
  const rows = spec.rows;
  const gap = 14, alt = Math.min(altMax, 150 - (rows.length - 2) * 17);
  const max = Math.max(...rows.map((r) => r[2]));
  const escala = spec.hi !== "max" && Math.min(...rows.map((r) => r[2])) / max >= 0.55;
  const topo = base - rows.length * alt - (rows.length - 1) * gap;
  const letra = Math.round(alt * 0.37);
  const html = rows.map(([nome, texto, v, marcada], i) => {
    const ganha = spec.hi === "none" ? marcada === true : i === 0;
    const pct = escala ? (v / max) * 100 : 100;
    return `<div id="b${i}" class="abs barra ${ganha ? "g" : ""}" style="left:${x}px;top:${topo + i * (alt + gap)}px;width:${larg}px;height:${alt}px;border-radius:${Math.round(alt * 0.27)}px"><div class="c" data-w="${pct.toFixed(2)}" style="width:${pct.toFixed(2)}%;padding:0 ${Math.round(alt * 0.24)}px 0 ${Math.round(alt * 0.3)}px;font-size:${letra}px"><span>${esc(nome)}</span><b class="num" style="font-size:${Math.round(letra * 1.2)}px" data-v="${esc(texto)}">${esc(texto)}</b></div></div>`;
  }).join("\n");
  return { html, topo, n: rows.length };
}

const CORRIDA = 0.8;
/* Só quando a 1.ª é a mais barata e as etiquetas não dizem já o lugar ("1º Lidl"). */
const temCorrida = (s) => s.hi === "min" && !s.rows.some((r) => /^\d/.test(r[0]));
/* Partilhado pelos dois vídeos: contar números, encolher o que não cabe. */
const JS = `
window.__timelines = window.__timelines || {};
const tl = gsap.timeline({ paused: true }), E = "power4.out", V = "back.out(1.5)";
const contar = (el, t, d) => { const m = el.dataset.v.match(/^([^\\d]*)([\\d.]*\\d(?:,\\d+)?)(.*)$/); if (!m) return; const alvo = parseFloat(m[2].replace(/\\./g, "").replace(",", ".")), casas = (m[2].split(",")[1] || "").length, o = { v: 0 }; tl.fromTo(o, { v: 0 }, { v: alvo, duration: d, ease: "power2.out", onUpdate: () => { el.textContent = o.v >= alvo - 1e-9 ? el.dataset.v : m[1] + o.v.toFixed(casas).replace(".", ",") + m[3]; } }, t); };
const encolher = () => document.querySelectorAll("[data-cabe]").forEach((el) => { const [w, h] = el.dataset.cabe.split("x").map(Number); let s = parseFloat(getComputedStyle(el).fontSize); while (s > 24 && (el.scrollWidth > w + 1 || el.scrollHeight > h + 1)) { s -= 2; el.style.fontSize = s + "px"; } });
encolher(); document.fonts.ready.then(encolher);
Promise.all(["600 90px Fr", "500 40px Dm", "700 40px Dm"].map((f) => document.fonts.load(f))).then(encolher);
/* Barras a entrar, mealheiro a cair em cima da 1.ª e moeda lá para dentro. Devolve quando a moeda entra. */
/* Com "corrida", as lojas entram pela ordem errada e a mais barata sobe ao 1.º lugar antes de o mealheiro cair (CORRIDA segundos a mais). */
const cena = (n, t0, dx, queda, corrida) => {
  const t = t0 + (corrida ? ${CORRIDA} : 0);
  if (corrida) { const passo = document.querySelector("#b1").offsetTop - document.querySelector("#b0").offsetTop;
    for (let i = 0; i < n; i++) tl.fromTo("#b" + i, { y: (n - 1 - 2 * i) * passo }, { y: 0, duration: .7, ease: "back.inOut(1.3)" }, t0 + 1.05);
    tl.set("#b0", { zIndex: 2 }, 0).fromTo("#b0 .c", { backgroundColor: "#084c39", color: "#ffffff" }, { backgroundColor: "#ffffff", color: "#0b6b4f", duration: .25, ease: "none" }, t0 + 1.4); }
  for (let i = n - 1, k = 0; i >= 0; i--, k++) { const b = "#b" + i; tl.fromTo(b, { x: dx }, { x: 0, duration: .55, ease: E }, t0 + k * .13); const c = document.querySelector(b + " .c"); if (c.dataset.w !== "100.00") tl.fromTo(c, { width: "100%" }, { width: c.dataset.w + "%", duration: .6, ease: "power3.inOut" }, t + 2.15); contar(document.querySelector(b + " b"), t0 + .1 + k * .13, corrida ? .85 : 1); }
  const p = t + .75 + n * .05;
  tl.fromTo("#porco", { y: -queda }, { y: 0, duration: .5, ease: "power2.in" }, p)
    .to("#porco", { scaleY: .86, scaleX: 1.08, transformOrigin: "50% 100%", duration: .1 }, p + .5)
    .to("#porco", { scaleY: 1, scaleX: 1, duration: .45, ease: "elastic.out(1,.5)" }, p + .6)
    .fromTo("#moeda", { y: -1150 }, { y: 0, duration: .5, ease: "power2.in" }, t + 1.85)
    .to("#moeda", { y: 110, duration: .26, ease: "power1.in" }, t + 2.42)
    .to("#porco", { scaleY: 1.05, scaleX: .97, duration: .12 }, t + 2.6)
    .to("#porco", { scaleY: 1, scaleX: 1, duration: .5, ease: "elastic.out(1,.5)" }, t + 2.72);
};
`;

const pagina = (w, h, dur, corpo, script) => `<!doctype html><html lang="pt-PT"><head><meta charset="UTF-8"/><meta name="viewport" content="width=${w}, height=${h}"/><script src="assets/gsap.min.js"></script><style>${CSS}html,body,#root{width:${w}px;height:${h}px}</style></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="${dur}" data-width="${w}" data-height="${h}">
${corpo}
</div><script>${JS}${script}
window.__timelines["main"] = tl; tl.seek(0);</script></body></html>`;

/* ─── Partes comuns aos reels ─── */
const chamada = (s) => String(s.cta1 || "Comenta LISTA").trim().split(/\s+/).pop().toUpperCase();
const visto = `<i><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></i>`;
const CARTOES = `<style>.art{display:flex;align-items:center;gap:20px;min-height:108px;padding:12px 28px;border-radius:32px;background:#fff;color:#14231c;font-size:42px;font-weight:600;line-height:1.1}.art i{display:flex;flex:none;width:52px;height:52px;border-radius:18px;background:#0b6b4f;align-items:center;justify-content:center}</style>`;
/* Símbolo e nome no topo, do primeiro ao último segundo antes do fecho. */
const marca = (extra = "") => `<div id="marca" class="abs" style="left:72px;top:164px;display:flex;align-items:center;gap:20px;${extra}"><span class="icone" style="width:78px;height:78px">${ICONE}</span><span class="fr" style="font-size:54px;letter-spacing:-.02em">PoupeJá</span></div>`;
/* Moedas a saltar do mealheiro. Sempre iguais: o render tem de ser repetível. */
const N_FESTA = 16;
const festa = (x, y) => Array.from({ length: N_FESTA }, (_, i) => { const d = 26 + (i * 37) % 30; return `<div class="abs cf" style="left:${x - d / 2}px;top:${y}px;width:${d}px;height:${d}px;border-radius:50%;background:${i % 4 === 3 ? "#fff" : "#ffd36b"};${i % 4 === 3 ? "" : `border:${Math.round(d / 9)}px solid #e0a63a;`}opacity:0"></div>`; }).join("");
const animaFesta = (t) => `
document.querySelectorAll(".cf").forEach((el, i) => { const dx = -330 + ((i * 263) % 560), alto = 330 + ((i * 149) % 330), q = ${t} + (i % 5) * .035;
  tl.set(el, { opacity: 1 }, q).fromTo(el, { x: 0 }, { x: dx, duration: 1.25, ease: "none" }, q).fromTo(el, { y: 0 }, { y: -alto, duration: .5, ease: "power2.out" }, q).to(el, { y: 520, duration: .75, ease: "power2.in" }, q + .5).to(el, { opacity: 0, duration: .15 }, q + 1.1); });`;
const SITE = "poupejá.com";
const fecho = (palavra) => `<div id="fim" class="abs" style="left:0;top:0;width:1080px;height:2000px;background:#0b6b4f;border-radius:90px 90px 0 0;text-align:center;overflow:hidden;z-index:5">
  <div id="aro" class="abs relevo" style="left:140px;top:-40px;width:800px;height:800px"></div>
  <div id="simbolo" class="abs icone" style="left:410px;top:230px;width:260px;height:260px">${ICONE}</div>
  <div class="abs fr" style="left:0;top:540px;width:1080px;font-size:132px">${palavras("Comenta", "f")}</div>
  <div id="palavra" class="abs fr" style="left:130px;top:712px;width:820px;height:230px;border-radius:74px;background:#ffd36b;color:#14231c;display:flex;align-items:center;justify-content:center;letter-spacing:-.02em"><span data-cabe="730x230" style="font-size:180px;line-height:1.2">${esc(palavra)}</span></div>
  <div class="abs" style="left:0;top:980px;width:1080px;font-size:54px;font-weight:500">${palavras("e respondemos com o link.", "f")}</div>
  <div id="barra-site" class="abs" style="left:130px;top:1130px;width:820px;height:150px;border-radius:75px;background:#fff;color:#14231c;display:flex;align-items:center;gap:28px;padding:0 48px;text-align:left"><svg width="54" height="54" viewBox="0 0 24 24" fill="none" stroke="#0b6b4f" stroke-width="2.4" stroke-linecap="round" style="flex:none"><circle cx="11" cy="11" r="7.5"/><path d="m21 21-4.6-4.6"/></svg><span class="fr" style="font-size:84px;white-space:nowrap;letter-spacing:-.02em">${[...SITE].map((c) => `<span class="tec">${c}</span>`).join("")}<span id="cursor" style="display:inline-block;width:6px;height:78px;background:#0b6b4f;vertical-align:-12px;margin-left:6px"></span></span></div>
  <div id="site" class="abs" style="left:0;top:1318px;width:1080px;font-size:42px;color:#e3efe9">Grátis e sem conta</div>
</div>`;
const animaFecho = (FIM) => `tl.fromTo("#fim", { y: 2000 }, { y: 0, duration: .6, ease: "power4.inOut" }, ${FIM}).to("#fim", { borderRadius: "0px", duration: .2 }, ${FIM + 0.5})
  .fromTo("#aro", { scale: .2 }, { scale: 1, duration: 1, ease: E }, ${FIM + 0.4})
  .fromTo("#simbolo", { scale: 0, rotation: -25 }, { scale: 1, rotation: 0, duration: .7, ease: "elastic.out(1,.6)" }, ${FIM + 0.45})
  .fromTo(".f", { yPercent: 125 }, { yPercent: 0, duration: .45, stagger: .06, ease: E }, ${FIM + 0.6})
  .fromTo("#palavra", { scale: 0, rotation: -8 }, { scale: 1, rotation: 0, duration: .55, ease: "back.out(1.8)" }, ${FIM + 0.75})
  .fromTo("#barra-site", { y: 140, opacity: 0 }, { y: 0, opacity: 1, duration: .45, ease: E }, ${FIM + 1.15})
  .fromTo(".tec", { display: "none" }, { display: "inline", duration: .01, stagger: .06, ease: "none" }, ${FIM + 1.45})
  .fromTo("#cursor", { opacity: 1 }, { opacity: 0, duration: .01, repeat: 5, yoyo: true, repeatDelay: .28 }, ${FIM + 2.2})
  .fromTo("#site", { opacity: 0 }, { opacity: 1, duration: .4 }, ${FIM + 2})
  .to("#palavra", { scale: 1.05, duration: .25, yoyo: true, repeat: 3, ease: "sine.inOut" }, ${FIM + 2.1});`;

/* ─── Reel do jantar 9:16: um prato, o preço e o site a funcionar ─── */
/* A página da receita, com as medidas e os textos do site (pages/receitas/[id].js).
   Largura 390, como num telemóvel; o vídeo aumenta-a. */
function paginaReceita(j) {
  const R = j.receita, n = R.ingredientes.length, compra = R.ingredientes.filter((i) => !i.despensa).length;
  const lista = 610, botao = lista + n * 42 + 24;
  const html = `
  <div class="abs" style="left:0;top:0;width:390px;height:220px;background:#0b6b4f;color:#fff;border-radius:0 0 32px 32px;overflow:hidden">
    <div class="abs relevo" style="left:160px;top:118px;width:330px;height:330px"></div>
    <div class="abs" style="left:20px;top:22px;display:flex;align-items:center;gap:10px"><span style="width:34px;height:34px;border-radius:9px;overflow:hidden">${ICONE}</span><span class="fr" style="font-size:21px;letter-spacing:-.01em">PoupeJá</span></div>
    <div class="abs" style="right:20px;top:16px;height:44px;padding:0 16px;border-radius:15px;background:#ffd36b;color:#14231c;font-size:14.5px;font-weight:600;line-height:44px">Abrir a app →</div>
    <div class="abs" style="left:20px;top:87px;font-size:11px;letter-spacing:.09em;font-weight:500">RECEITAS BARATAS</div>
    <div class="abs fr" data-cabe="350x40" style="left:20px;top:120px;width:350px;font-size:31px;white-space:nowrap;letter-spacing:-.02em">${esc(R.nome)}</div>
    <div class="abs" style="left:20px;top:168px;font-size:15px;white-space:nowrap">${esc(j.tempo)} <span style="opacity:.6">·</span> ${R.porcoes} ${esc(R.un)} <span style="opacity:.6">·</span> <b>≈ ${junta(j.preco)} por ${R.un === "pessoas" ? "pessoa" : "porção"}</b></div>
  </div>
  <div class="abs" style="left:20px;top:246px;width:350px;height:262px;border-radius:20px;overflow:hidden"><img src="assets/prato.webp" style="width:350px;height:262px;object-fit:cover;display:block"><span class="abs" style="left:12px;bottom:12px;padding:7px 12px;border-radius:11px;background:#084c39;color:#fff;font-size:14px;font-weight:600">${junta(j.preco)} por pessoa</span></div>
  <div class="abs" style="left:20px;top:513px;font-size:11.5px;color:#6b7a71">Imagem ilustrativa, criada com IA.</div>
  <div class="abs fr" style="left:20px;top:566px;font-size:24px;letter-spacing:-.02em">Ingredientes</div>
  <div class="abs" style="left:20px;top:${lista}px;width:350px;border-radius:16px;background:#fff;border:1px solid #e4e6df;overflow:hidden">${R.ingredientes.map((i, k) => `<div style="height:42px;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 16px;white-space:nowrap;${k ? "border-top:1px solid #eef0ea" : ""}"><span style="font-size:14px;font-weight:${i.despensa ? 500 : 600};${i.despensa ? "color:#7b877f" : ""}">${i.emoji} ${esc(i.nome)}${i.despensa ? " · da despensa" : ""}</span><span class="num" style="font-size:13px;color:#5c6b62">${junta(i.qtd)}</span></div>`).join("")}</div>
  <div id="por" class="abs" style="left:20px;top:${botao}px;width:350px;height:50px;border-radius:16px;background:#0b6b4f;color:#fff;font-size:15px;font-weight:600;line-height:50px;text-align:center"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;margin-right:8px"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2 2h2l2.7 12.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L22 7H5.1"/></svg>Adicionar à lista de compras</div>
  <div id="posto" class="abs" style="left:20px;top:${botao}px;width:350px;height:50px;border-radius:16px;background:#dcebe2;border:1px solid #c5dccf;color:#0b5a42;font-size:14px;font-weight:600;line-height:48px;padding:0 14px;display:flex;justify-content:space-between;white-space:nowrap;opacity:0"><span>✓ ${compra} artigos na tua lista</span><span style="font-size:12.5px">Onde fica mais barato →</span></div>
  <div class="abs" style="left:20px;top:${botao + 88}px;width:350px"><div class="fr" style="font-size:24px;letter-spacing:-.02em">Preparação</div>${R.passos.slice(0, 5).map((p, k) => `<div style="display:flex;gap:12px;margin-top:13px;font-size:15px;line-height:1.55;color:#33413a"><b style="flex:none;width:24px;height:24px;border-radius:50%;background:#0b6b4f;color:#fff;font-size:12px;line-height:24px;text-align:center">${k + 1}</b><span>${esc(p)}</span></div>`).join("")}</div>`;
  return { html, botao, altura: botao + 700 };
}
function jantar(s) {
  const j = s.jantar, R = j.receita, P = paginaReceita(j), Z = 1.95, FIM = 9.9, dur = +(FIM + 3.7).toFixed(2);
  const vista = 318, desce = Math.max(0, P.botao - vista); /* onde fica o botão, dentro do ecrã */
  const corpo = `
<div id="relevo" class="abs relevo" style="left:380px;top:-200px;width:1000px;height:1000px"></div>
${festa(815, 740)}
<div id="foto" class="abs" style="left:0;top:690px;width:1080px;height:1310px;border-radius:90px 90px 0 0;overflow:hidden;background:#084c39"><img id="prato" src="assets/prato.webp" style="width:1080px;height:1230px;object-fit:cover;display:block">
  <span class="abs" style="left:48px;top:48px;padding:14px 26px;border-radius:99px;background:#084c39;color:#fff;font-size:30px;font-weight:600">Imagem criada com IA</span></div>
<div id="etiqueta" class="abs" style="left:640px;top:600px;width:360px;height:210px;border-radius:44px;background:#ffd36b;color:#14231c;transform:rotate(6deg)"><span class="abs" style="left:26px;top:88px;width:34px;height:34px;border-radius:50%;background:#0b6b4f"></span><div class="fr" style="padding:28px 0 0 84px;font-size:148px;line-height:1;white-space:nowrap">? €</div></div>
<div id="gancho" class="abs fr" data-cabe="936x330" style="left:72px;top:280px;width:936px;font-size:150px">${palavras(s.hook, "g")}</div>
<div id="resp" class="abs" style="left:72px;top:275px;width:936px">
  <div class="fr" data-cabe="936x100" style="font-size:84px;white-space:nowrap"><span class="w"><span class="r">${esc(R.nome)}</span></span></div>
  <div class="fr am num" data-cabe="936x280" style="font-size:270px;line-height:1"><span class="w"><span class="r" id="val" data-v="${esc(j.preco)}">${esc(j.preco)}</span></span></div>
</div>
<div id="sub" class="abs" style="left:72px;top:740px;width:520px"><b style="font-size:66px">por pessoa</b><p style="font-size:38px;line-height:1.35;margin-top:16px;color:#e3efe9">${junta(`Cerca de ${j.total} para ${R.porcoes}, com os preços de hoje.`)}</p></div>
<div id="caixa" class="abs" style="left:630px;top:${1010 - 376}px;width:380px;height:380px">${PORCO("porco", true).replace('style="', 'style="left:0;top:0;width:100%;height:100%;')}</div>
<div id="titulo2" class="abs fr" data-cabe="936x270" style="left:72px;top:280px;width:936px;font-size:124px">${palavras("A lista faz-se num toque.", "l")}</div>
<div id="tel" class="abs" style="left:${(1080 - 390 * Z - 36) / 2}px;top:572px;width:${390 * Z + 36}px;height:1500px;border-radius:96px;background:#14231c;padding:18px;box-shadow:0 40px 90px rgba(0,0,0,.35)">
  <div class="abs" style="left:18px;top:18px;width:${390 * Z}px;height:1460px;border-radius:78px;overflow:hidden;background:#f6f5f0;color:#14231c">
    <div id="scroll" class="abs" style="left:0;top:${Math.round(112 / Z)}px;width:390px;height:${P.altura}px;zoom:${Z}">${P.html}</div>
    <div class="abs" style="left:0;top:0;width:100%;height:112px;background:#084c39"><div class="abs" style="left:110px;right:110px;top:24px;height:66px;border-radius:33px;background:#0b6b4f;color:#fff;display:flex;align-items:center;justify-content:center;gap:14px;font-size:36px;font-weight:600"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"><rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>${SITE}</div></div>
  </div>
</div>
<div id="dedo" class="abs" style="left:480px;top:${646 + (vista + 25) * Z}px;width:120px;height:120px;border-radius:50%;background:rgba(255,211,107,.55);border:7px solid #ffd36b"></div>
<div id="onda" class="abs" style="left:480px;top:${646 + (vista + 25) * Z}px;width:120px;height:120px;border-radius:50%;border:8px solid #ffd36b;opacity:0"></div>
${marca()}
${fecho(chamada(s))}`;
  const script = `
tl.fromTo("#relevo", { scale: .7 }, { scale: 1.05, duration: 10, ease: "none" }, 0)
  .fromTo("#marca", { y: -140, opacity: 0 }, { y: 0, opacity: 1, duration: .5, ease: E }, .1)
  .fromTo("#foto", { y: 1300 }, { y: 0, duration: .7, ease: E }, 0).fromTo("#prato", { scale: 1.5 }, { scale: 1.02, duration: 5.6, ease: "power2.out" }, 0)
  .fromTo(".g", { yPercent: 125 }, { yPercent: 0, duration: .45, stagger: .06, ease: E }, .1)
  .fromTo("#etiqueta", { scale: 0, rotation: -30, transformOrigin: "15% 50%" }, { scale: 1, rotation: 6, duration: .7, ease: "elastic.out(1,.5)" }, .75)
  .to("#etiqueta", { rotation: -5, duration: .16, yoyo: true, repeat: 3, ease: "sine.inOut" }, 1.5)
  .to("#etiqueta", { scale: 0, rotation: 40, duration: .3, ease: "back.in(1.6)" }, 2.25)
  .to(".g", { yPercent: -125, duration: .3, stagger: .03, ease: "power3.in" }, 2.1).set("#gancho", { autoAlpha: 0 }, 2.6)
  .to("#foto", { y: 320, duration: .6, ease: "power4.inOut" }, 2.15)
  .fromTo("#porco", { y: -1500 }, { y: 0, duration: .45, ease: "power2.in" }, 2.35)
  .to("#porco", { scaleY: .84, scaleX: 1.1, transformOrigin: "50% 100%", duration: .1 }, 2.8)
  .to("#porco", { scaleY: 1, scaleX: 1, duration: .45, ease: "elastic.out(1,.5)" }, 2.9)
  .fromTo(".r", { yPercent: 125 }, { yPercent: 0, duration: .5, stagger: .08, ease: E }, 2.6)
  .fromTo("#sub", { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: .45, ease: E }, 3.1)
  .fromTo("#moeda", { y: -1150 }, { y: 0, duration: .45, ease: "power2.in" }, 2.95)
  .to("#moeda", { y: 110, duration: .22, ease: "power1.in" }, 3.45)
  .to("#porco", { scaleY: 1.08, scaleX: .95, duration: .12 }, 3.6).to("#porco", { scaleY: 1, scaleX: 1, duration: .5, ease: "elastic.out(1,.5)" }, 3.72)
  .to(["#resp", "#sub"], { x: -1080, duration: .45, ease: "power3.in" }, 5.3).to("#caixa", { x: 700, duration: .45, ease: "power3.in" }, 5.3).to("#foto", { y: 1400, duration: .5, ease: "power3.in" }, 5.3)
  .fromTo("#tel", { y: 1700, rotation: 9 }, { y: 0, rotation: 0, duration: .85, ease: E }, 5.65)
  .fromTo(".l", { yPercent: 125 }, { yPercent: 0, duration: .5, stagger: .06, ease: E }, 5.85)
  .fromTo("#scroll", { y: 0 }, { y: ${-desce}, duration: 1.15, ease: "power2.inOut" }, 6.85)
  .fromTo("#dedo", { opacity: 0, scale: 1.8, x: 160, y: 260 }, { opacity: 1, scale: 1, x: 0, y: 0, duration: .45, ease: "power3.out" }, 7.75)
  .to("#dedo", { scale: .72, duration: .1 }, 8.25).to("#dedo", { scale: 1, duration: .15 }, 8.37).to("#dedo", { opacity: 0, duration: .25 }, 8.6)
  .fromTo("#onda", { scale: .7, opacity: 0 }, { scale: .7, opacity: 1, duration: .02, immediateRender: false }, 8.33).to("#onda", { scale: 3.2, opacity: 0, duration: .55, ease: "power2.out" }, 8.36)
  .to("#por", { scale: .95, duration: .1 }, 8.25).set("#por", { opacity: 0 }, 8.4)
  .fromTo("#posto", { opacity: 0, scale: .9 }, { opacity: 1, scale: 1, duration: .4, ease: V }, 8.4)
  .to("#tel", { scale: 1.02, duration: .15, yoyo: true, repeat: 1 }, 8.4)
  .set(["#tel", "#titulo2", "#marca", "#foto"], { autoAlpha: 0 }, ${FIM + 0.65});
contar(document.getElementById("val"), 2.7, .7);
${animaFesta(3.62)}
${animaFecho(FIM)}`;
  return { w: 1080, h: 1920, dur, html: pagina(1080, 1920, dur, corpo, script), moeda: 3.55, fotos: [1.5, 4.8, 6.7, 9.2, dur - 0.3], capa: 1.9 };
}

/* ─── Reel de preços 9:16 ─── */
function reel(s) {
  const B = barras(s, 72, 1440, 936, 150);
  const porco = B.n >= 5 ? 300 : 380;
  const itens = (s.itens?.length ? s.itens : s.rows.map((r) => r[0]).sort((a, b) => a.localeCompare(b, "pt"))).slice(0, 6) /* por ordem alfabética, para não dar já a resposta */;
  const D = temCorrida(s) ? CORRIDA : 0, t = (x) => +(x + D).toFixed(2), FIM = t(9.1), dur = +(FIM + 3.6).toFixed(2);
  const palavra = chamada(s);
  const corpo = `
${CARTOES}
<div id="relevo" class="abs relevo" style="left:380px;top:520px;width:1000px;height:1000px"></div>
${festa(1000 - porco / 2, B.topo - porco + 90)}
${marca()}
<div id="gancho" class="abs" style="left:72px;top:310px;width:936px">
  <div class="fr" data-cabe="936x640" style="font-size:158px">${palavras(s.hook, "g")}</div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:70px">${itens.map((t) => `<div class="art">${visto}<span>${esc(t)}</span></div>`).join("")}</div>
</div>
<div id="perg" class="abs fr" data-cabe="936x${B.topo - porco - 260}" style="left:72px;top:272px;width:936px;font-size:124px">${palavras(s.title, "p")}</div>
<div id="resp" class="abs" style="left:72px;top:262px;width:936px">
  <div class="fr" data-cabe="936x130" style="font-size:104px;white-space:nowrap"><span class="w"><span class="r">${esc(s.key_pre)}</span></span></div>
  <div class="fr am num" data-cabe="936x240" style="font-size:190px;line-height:1"><span class="w"><span class="r" id="val" data-v="${esc(s.key_val)}">${esc(s.key_val)}</span></span></div>
</div>
<p id="sub" class="abs" data-cabe="${900 - porco}x${porco - 60}" style="left:72px;top:${B.topo - porco + 50}px;width:${900 - porco}px;font-size:46px;font-weight:600;line-height:1.25">${junta(s.key_sub)}</p>
<div id="caixa" class="abs" style="left:${1000 - porco}px;top:${B.topo - porco + 1}px;width:${porco}px;height:${porco}px">${PORCO("porco", true).replace('style="', 'style="left:0;top:0;width:100%;height:100%;')}</div>
${B.html}
<p id="nota" class="abs" data-cabe="936x130" style="left:72px;top:1466px;width:936px;font-size:35px;line-height:1.35;color:#e3efe9">${junta(s.note)}<br>${esc(String(s.foot || "").split("·")[0].trim())}</p>
${fecho(palavra)}`;
  const script = `
tl.fromTo("#relevo", { scale: .7 }, { scale: 1.05, duration: 9, ease: "none" }, 0)
  .fromTo(".g", { yPercent: 125 }, { yPercent: 0, duration: .5, stagger: .07, ease: E }, .05)
  .fromTo(".art", { y: 90, opacity: 0, scale: .9 }, { y: 0, opacity: 1, scale: 1, duration: .45, stagger: .11, ease: V }, .6)
  .fromTo(".art i", { scale: 0 }, { scale: 1, duration: .3, stagger: .11, ease: V }, .9)
  .to("#gancho", { y: -260, opacity: 0, duration: .4, ease: "power3.in" }, 2.75).set("#gancho", { autoAlpha: 0 }, 3.2)
  .fromTo(".p", { yPercent: 125 }, { yPercent: 0, duration: .5, stagger: .06, ease: E }, 3.1)
  .fromTo("#nota", { opacity: 0 }, { opacity: 1, duration: .4 }, 4.1);
cena(${B.n}, 3.35, -1080, 1500, ${D > 0});
tl.to(".p", { yPercent: -125, duration: .3, stagger: .03, ease: "power3.in" }, ${t(5.45)}).set("#perg", { autoAlpha: 0 }, ${t(5.95)})
  .fromTo(".r", { yPercent: 125 }, { yPercent: 0, duration: .55, stagger: .1, ease: E }, ${t(5.95)})
  .fromTo("#sub", { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: .45, ease: E }, ${t(6.3)});
contar(document.getElementById("val"), ${t(6.05)}, .7);
${animaFesta(t(6.2))}
tl.set(["#marca", "#caixa", "#nota", "#resp", "#sub", ".barra"], { autoAlpha: 0 }, ${FIM + 0.65});
${animaFecho(FIM)}`;
  return { w: 1080, h: 1920, dur, html: pagina(1080, 1920, dur, corpo, script), moeda: t(5.95), fotos: [2, 4.3, t(5.3), t(7.9), dur - 0.4] };
}

/* ─── Story 16:9, 10 s ─── */
function story(s) {
  const B = barras(s, 770, 940, 1040, 118), porco = B.n >= 5 ? 280 : 330, dur = 10, D = temCorrida(s) ? CORRIDA : 0;
  const corpo = `
<div id="relevo" class="abs relevo" style="left:900px;top:-60px;width:1100px;height:1100px"></div>
<div class="abs fr" data-cabe="600x430" style="left:110px;top:110px;width:600px;font-size:112px">${palavras(s.title, "p")}</div>
<p id="nota" class="abs" data-cabe="560x130" style="left:112px;top:560px;width:560px;font-size:38px;line-height:1.35;color:#e3efe9">${junta(s.note)}</p>
<div id="chave" class="abs" style="left:110px;top:700px;width:590px"><div class="fr am" data-cabe="590x150" style="font-size:80px">${junta(s.badge)}</div><p data-cabe="590x100" style="margin-top:16px;font-size:36px;font-weight:500;line-height:1.3">${junta(s.badge_sub)}</p></div>
<div id="caixa" class="abs" style="left:${1770 - porco}px;top:${B.topo - porco + 1}px;width:${porco}px;height:${porco}px">${PORCO("porco", true).replace('style="', 'style="left:0;top:0;width:100%;height:100%;')}</div>
${B.html}
<div id="pe" class="abs num" style="left:112px;right:110px;bottom:50px;display:flex;justify-content:space-between;font-size:32px;color:#e3efe9"><span>${esc(String(s.foot || "").split("·")[0].trim())}</span><b style="color:#fff;display:flex;align-items:center;gap:16px"><span class="icone" style="width:48px;height:48px">${ICONE}</span>poupejá.com</b></div>`;
  const script = `
tl.fromTo("#relevo", { scale: .75 }, { scale: 1.05, duration: 10, ease: "none" }, 0)
  .fromTo(".p", { yPercent: 125 }, { yPercent: 0, duration: .5, stagger: .07, ease: E }, .1)
  .fromTo("#nota", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: .4, ease: E }, .6).fromTo("#pe", { opacity: 0 }, { opacity: 1, duration: .5 }, .8);
cena(${B.n}, .9, 1200, 1100, ${D > 0});
tl.fromTo("#chave", { opacity: 0, y: 60 }, { opacity: 1, y: 0, duration: .55, ease: V }, ${3.65 + D})
  .to("#porco", { y: -34, duration: .22, yoyo: true, repeat: 3, ease: "power1.out" }, 6.6);`;
  return { w: 1920, h: 1080, dur, html: pagina(1920, 1080, dur, corpo, script), moeda: 3.45 + D, fotos: [3, 8.8], capa: 8.8 };
}

/* ─── Imagens (carrossel 4:5 ou story 9:16) ─── */
function slide(sl, i, s, W, H) {
  const linhas = (l) => (l || []).map(junta).join("<br>");
  const pe = `<div class="abs" style="left:72px;right:72px;bottom:64px;display:flex;justify-content:space-between;align-items:flex-end;gap:30px;font-size:30px;color:#e3efe9"><span>${junta(s.foot)}</span>${s.numbered ? `<b class="num" style="color:#fff">${i + 1}/${s.slides.length}</b>` : ""}</div>`;
  const porco = (x, y, t) => `<div class="abs" style="left:${x}px;top:${y}px;width:${t}px;height:${t}px">${PORCO("porco", false).replace('style="', 'style="left:0;top:0;width:100%;height:100%;')}</div>`;
  const meio = (H - 1350) / 2;
  let c = "";
  if (sl.kind === "cover") c = `<div class="abs fr" data-cabe="936x560" style="left:72px;top:${130 + meio}px;width:936px;font-size:158px">${linhas(sl.lines)}</div><p class="abs" style="left:72px;top:${760 + meio}px;width:500px;font-size:41px;line-height:1.3;font-weight:600">${linhas(sl.sub)}</p><div class="abs am" style="left:72px;top:${1010 + meio}px;font-size:52px;font-weight:700">${esc(sl.cta || "")}</div>${porco(560, 720 + meio, 440)}`;
  else if (sl.kind === "bars") {
    const B = barras({ rows: sl.rows, hi: sl.hi }, 72, 930 + meio, 936, 130);
    c = `<div class="abs fr" data-cabe="640x${B.topo - 225 - meio}" style="left:72px;top:${100 + meio}px;width:640px;font-size:104px">${junta(sl.title)}</div>${porco(728, B.topo - 279, 280)}<p class="abs" data-cabe="600x100" style="left:72px;top:${B.topo - 110}px;width:600px;font-size:36px;line-height:1.3;color:#e3efe9">${junta(sl.note)}</p>${B.html}<div class="abs fr am" data-cabe="936x100" style="left:72px;top:${990 + meio}px;width:936px;font-size:80px;white-space:nowrap">${junta(sl.badge)}</div><p class="abs" style="left:72px;top:${1100 + meio}px;width:936px;font-size:42px;font-weight:500">${junta(sl.badge_sub)}</p>`;
  } else if (sl.kind === "big") c = `<p class="abs" style="left:72px;top:${150 + meio}px;width:936px;font-size:50px;font-weight:700">${esc(sl.kicker)}</p><div class="abs fr am num" data-cabe="936x330" style="left:72px;top:${230 + meio}px;width:936px;font-size:300px">${junta(sl.number)}</div><p class="abs fr" data-cabe="936x260" style="left:72px;top:${600 + meio}px;width:936px;font-size:80px;line-height:1.12">${linhas(sl.lines)}</p><p class="abs" style="left:72px;top:${950 + meio}px;width:470px;font-size:42px;line-height:1.35;font-weight:500">${junta(sl.small)}</p>${porco(620, 830 + meio, 380)}`;
  else if (sl.kind === "cta") c = `<div class="abs fr" data-cabe="936x560" style="left:72px;top:${120 + meio}px;width:936px;font-size:132px">${linhas(sl.lines)}</div><div class="abs" style="left:72px;top:${740 + meio}px;width:560px"><div class="fr am" data-cabe="560x90" style="font-size:66px;white-space:nowrap">${esc(sl.btn1)}</div><div style="font-size:42px;font-weight:700;margin-top:14px">${esc(sl.btn2)}</div><p style="font-size:34px;line-height:1.4;color:#e3efe9;margin-top:34px">${junta(sl.small)}</p></div>${porco(650, 720 + meio, 360)}`;
  else falha(`tipo de slide desconhecido: ${sl.kind}`);
  return `<!doctype html><html lang="pt-PT"><head><meta charset="UTF-8"/><style>${CSS}html,body,#root{width:${W}px;height:${H}px}</style></head><body><div id="root"><div class="abs relevo" style="left:420px;top:${460 + meio}px;width:1000px;height:1000px"></div>${c}${pe}</div><script>const gsap={timeline:()=>({})};${JS}</script></body></html>`;
}

/* Música original: quatro acordes em cordas dedilhadas, baixo e um toque quando a moeda entra. */
function musica(dur, moeda, destino) {
  const R = 44100, N = Math.round(dur * R), x = new Float32Array(N), bat = 60 / 104;
  const nota = (t, f, v, q, brilho = 0.35) => { const a = Math.round(t * R); for (let i = 0; i < q * R * 4 && a + i < N; i++) { const s = i / R, e = Math.min(1, s * 250) * Math.exp(-s / q); x[a + i] += v * e * (Math.sin(6.28318 * f * s) + brilho * Math.sin(12.56637 * f * s) * Math.exp(-s * 9) + 0.12 * Math.sin(25.1327 * f * s) * Math.exp(-s * 20)); } };
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  const ac = [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 67]], des = [0, 2, 1, 3, 2, 1, 3, 2];
  for (let k = 0; k * bat / 2 < dur; k++) { const c = ac[Math.floor(k / 8) % 4], t = k * bat / 2; nota(t, hz(c[des[k % 8]] + 12), k % 2 ? 0.1 : 0.15, 0.28); if (k % 8 === 0) c.forEach((m) => nota(t, hz(m), 0.05, 0.9, 0.1)); if (k % 4 === 0) nota(t, hz(c[0] - 24), 0.26, 0.4, 0.2); }
  for (let t = bat; t < dur; t += bat * 2) { const a = Math.round(t * R); let r = 7; for (let i = 0; i < 0.09 * R && a + i < N; i++) { r = (r * 16807) % 2147483647; x[a + i] += 0.05 * (r / 1073741823 - 1) * Math.exp(-i / R / 0.02); } }
  [[0, 88], [0.07, 93]].forEach(([d, m]) => nota(moeda + d, hz(m), 0.24, 0.3, 0.5));
  const b = Buffer.alloc(44 + N * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + N * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(R, 24); b.writeUInt32LE(R * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(N * 2, 40);
  for (let i = 0; i < N; i++) { const s = i / R, e = Math.min(1, s / 0.05, (dur - s) / 0.8); b.writeInt16LE(Math.round(32000 * Math.tanh(x[i] * 1.1) * Math.max(0, e)), 44 + i * 2); }
  writeFileSync(destino, b);
}

/* ─── Arranque ─── */
const [ficheiro, saida] = process.argv.slice(2);
if (!ficheiro || !saida) falha("uso: node gerar.mjs spec.json saida.mp4|pasta");
const s = JSON.parse(readFileSync(ficheiro, "utf8"));
const formato = s.formato || (s.slides ? "slides" : "reel");
const pasta = mkdtempSync(join(tmpdir(), "poupeja-"));
const corre = (c, a, o = {}) => execFileSync(c, a, { stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28, env: { ...process.env, HYPERFRAMES_BROWSER_PATH: CHROME }, ...o }).toString();
mkdirSync(join(pasta, "assets"));
for (const f of ["fr", "dm"]) cpSync(join(AQUI, "letras", `${f}.woff2`), join(pasta, "assets", `${f}.woff2`));

if (formato === "slides") {
  const [W, H] = s.story ? [1080, 1920] : [1080, 1350];
  if (!s.slides?.length) falha("faltam slides");
  mkdirSync(saida, { recursive: true });
  s.slides.forEach((sl, i) => {
    const n = String(i + 1).padStart(2, "0");
    writeFileSync(join(pasta, `${n}.html`), slide(sl, i, s, W, H));
    /* O Chrome sem interface come altura à janela: pede-se mais e corta-se. */
    corre(CHROME, ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--force-device-scale-factor=1", "--virtual-time-budget=3000", `--window-size=${W},${H + 200}`, `--screenshot=${join(pasta, n + ".png")}`, `file://${join(pasta, n + ".html")}`]);
    corre("ffmpeg", ["-y", "-loglevel", "error", "-i", join(pasta, n + ".png"), "-vf", `crop=${W}:${H}:0:0`, "-q:v", "2", join(saida, n + ".jpg")]);
  });
  console.log(`OK ${s.slides.length} imagens em ${resolve(saida)}`);
} else {
  if (formato !== "jantar") {
  if (!(s.rows?.length >= 2 && s.rows.length <= 5)) falha("rows: entre 2 e 5 linhas");
  for (const r of s.rows) if (!(typeof r[0] === "string" && typeof r[1] === "string" && r[2] > 0)) falha(`linha inválida: ${JSON.stringify(r)}`);
  for (const c of formato === "reel" ? ["hook", "title", "note", "key_pre", "key_val", "key_sub", "cta1", "foot"] : ["title", "note", "badge", "badge_sub", "foot"]) if (!s[c]) falha(`falta "${c}" no spec`);
  } else {
    const j = s.jantar || {}, preco = /^\d+,\d\d €$/;
    if (!s.hook || !preco.test(j.preco || "") || !preco.test(j.total || "") || !/^[a-z0-9-]+$/.test(j.foto || "")) falha("jantar: faltam hook ou jantar {foto, preco, total}");
    const motor = await import("../../lib/receitas/motor.js");
    j.receita = motor.receitaPorId(j.foto);
    if (!j.receita) falha(`receita desconhecida: ${j.foto}`);
    for (const i of j.receita.ingredientes) i.emoji = motor.emojiIngrediente(i.nome);
    j.tempo = motor.formatarTempo(j.receita.tempoMin);
    const n = (t) => parseFloat(t.replace(",", "."));
    if (Math.abs(n(j.total) / j.receita.porcoes - n(j.preco)) > 0.011) falha("jantar: o total não bate certo com o preço por pessoa");
    const foto = join(FOTOS, `${j.foto}-1200.webp`);
    if (!existsSync(foto)) falha(`sem fotografia "${j.foto}"`);
    cpSync(foto, join(pasta, "assets/prato.webp"));
  }
  const v = formato === "story" ? story(s) : formato === "jantar" ? jantar(s) : reel(s);
  corre("npm", ["pack", "--silent", "gsap@3.15.0"], { cwd: pasta });
  corre("tar", ["xzf", "gsap-3.15.0.tgz"], { cwd: pasta });
  cpSync(join(pasta, "package/dist/gsap.min.js"), join(pasta, "assets/gsap.min.js"));
  writeFileSync(join(pasta, "hyperframes.json"), JSON.stringify({ paths: { blocks: "compositions", components: "compositions/components", assets: "assets" } }));
  writeFileSync(join(pasta, "index.html"), v.html);
  try { corre("npx", ["--yes", HF, "render", "-o", "mudo.mp4"], { cwd: pasta }); }
  catch (e) { falha("render: " + String(e.stderr || e.stdout || e).slice(-1500)); }
  musica(v.dur, v.moeda, join(pasta, "musica.wav"));
  mkdirSync(dirname(resolve(saida)), { recursive: true });
  corre("ffmpeg", ["-y", "-loglevel", "error", "-i", join(pasta, "mudo.mp4"), "-i", join(pasta, "musica.wav"), "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", resolve(saida)]);
  if (statSync(saida).size < 100000) falha("vídeo demasiado pequeno");
  /* Folha com um fotograma de cada cena, para ver antes de publicar. */
  const folha = resolve(saida).replace(/\.mp4$/, "-ver.jpg");
  v.fotos.forEach((t, i) => corre("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(t), "-i", resolve(saida), "-frames:v", "1", "-vf", "scale=iw/2:-1", join(pasta, `v${i}.png`)]));
  corre("ffmpeg", ["-y", "-loglevel", "error", ...v.fotos.flatMap((_, i) => ["-i", join(pasta, `v${i}.png`)]), "-filter_complex", `hstack=inputs=${v.fotos.length}`, "-q:v", "3", folha]);
  console.log(`OK ${resolve(saida)} (${v.w}x${v.h}, ${v.dur} s, capa sugerida ${Math.round((v.capa || v.fotos.at(-2)) * 1000)} ms)\nVER ${folha}`);
}
rmSync(pasta, { recursive: true, force: true });
