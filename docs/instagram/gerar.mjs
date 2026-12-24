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

/* Partilhado pelos dois vídeos: contar números, encolher o que não cabe. */
const JS = `
window.__timelines = window.__timelines || {};
const tl = gsap.timeline({ paused: true }), E = "power4.out", V = "back.out(1.5)";
const contar = (el, t, d) => { const m = el.dataset.v.match(/^([^\\d]*)([\\d.]*\\d(?:,\\d+)?)(.*)$/); if (!m) return; const alvo = parseFloat(m[2].replace(/\\./g, "").replace(",", ".")), casas = (m[2].split(",")[1] || "").length, o = { v: 0 }; tl.fromTo(o, { v: 0 }, { v: alvo, duration: d, ease: "power2.out", onUpdate: () => { el.textContent = o.v >= alvo - 1e-9 ? el.dataset.v : m[1] + o.v.toFixed(casas).replace(".", ",") + m[3]; } }, t); };
const encolher = () => document.querySelectorAll("[data-cabe]").forEach((el) => { const [w, h] = el.dataset.cabe.split("x").map(Number); let s = parseFloat(getComputedStyle(el).fontSize); while (s > 24 && (el.scrollWidth > w + 1 || el.scrollHeight > h + 1)) { s -= 2; el.style.fontSize = s + "px"; } });
encolher(); document.fonts.ready.then(encolher);
Promise.all(["600 90px Fr", "500 40px Dm", "700 40px Dm"].map((f) => document.fonts.load(f))).then(encolher);
/* Barras a entrar, mealheiro a cair em cima da 1.ª e moeda lá para dentro. Devolve quando a moeda entra. */
const cena = (n, t, dx, queda) => {
  for (let i = n - 1, k = 0; i >= 0; i--, k++) { const b = "#b" + i; tl.fromTo(b, { x: dx }, { x: 0, duration: .55, ease: E }, t + k * .13); const c = document.querySelector(b + " .c"); if (c.dataset.w !== "100.00") tl.fromTo(c, { width: "100%" }, { width: c.dataset.w + "%", duration: .6, ease: "power3.inOut" }, t + 2.15); contar(document.querySelector(b + " b"), t + .1 + k * .13, 1); }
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
const fecho = (palavra) => `<div id="fim" class="abs" style="left:0;top:0;width:1080px;height:2000px;background:#0b6b4f;border-radius:90px 90px 0 0;text-align:center">
  <div class="abs fr" style="left:0;top:320px;width:1080px;font-size:160px">${palavras("Comenta", "f")}</div>
  <div id="palavra" class="abs fr" style="left:110px;top:530px;width:860px;height:260px;border-radius:80px;background:#ffd36b;color:#14231c;display:flex;align-items:center;justify-content:center;letter-spacing:-.02em"><span data-cabe="760x260" style="font-size:200px;line-height:1.2">${esc(palavra)}</span></div>
  <div class="abs" style="left:0;top:850px;width:1080px;font-size:60px;font-weight:500">${palavras("e respondemos com o link.", "f")}</div>
  <div class="abs" style="left:350px;top:1000px;width:380px;height:380px">${PORCO("porco2", false).replace('style="', 'style="left:0;top:0;width:100%;height:100%;')}</div>
  <div id="site" class="abs" style="left:0;top:1420px;width:1080px"><div class="fr" style="font-size:92px">poupejá.com</div><div style="font-size:42px;color:#e3efe9;margin-top:16px">Grátis e sem conta</div></div>
</div>`;
const animaFecho = (FIM) => `tl.fromTo("#fim", { y: 2000 }, { y: 0, duration: .6, ease: "power4.inOut" }, ${FIM}).to("#fim", { borderRadius: "0px", duration: .2 }, ${FIM + 0.5})
  .fromTo(".f", { yPercent: 125 }, { yPercent: 0, duration: .45, stagger: .07, ease: E }, ${FIM + 0.45})
  .fromTo("#palavra", { scale: 0, rotation: -8 }, { scale: 1, rotation: 0, duration: .55, ease: "back.out(1.8)" }, ${FIM + 0.6})
  .fromTo("#porco2", { y: 900 }, { y: 0, duration: .6, ease: "back.out(1.2)" }, ${FIM + 0.9})
  .fromTo("#site", { y: 80, opacity: 0 }, { y: 0, opacity: 1, duration: .45, ease: E }, ${FIM + 1.2})
  .to("#palavra", { scale: 1.05, duration: .25, yoyo: true, repeat: 3, ease: "sine.inOut" }, ${FIM + 1.95});`;

/* ─── Reel do jantar 9:16: um prato, um preço ─── */
function jantar(s) {
  const j = s.jantar, itens = s.itens.slice(0, 6), FIM = 8.6, dur = +(FIM + 3.6).toFixed(2);
  const corpo = `
${CARTOES}
<div id="relevo" class="abs relevo" style="left:380px;top:-200px;width:1000px;height:1000px"></div>
<div id="gancho" class="abs fr" data-cabe="936x420" style="left:72px;top:260px;width:936px;font-size:168px">${palavras(s.hook, "g")}</div>
<div id="nome" class="abs" style="left:72px;top:250px;width:936px">
  <div class="fr" data-cabe="936x270" style="font-size:132px">${palavras(j.nome, "n")}</div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:46px">${itens.map((t) => `<div class="art">${visto}<span>${esc(t)}</span></div>`).join("")}</div>
</div>
<div id="resp" class="abs" style="left:72px;top:250px;width:936px">
  <div class="fr" style="font-size:104px"><span class="w"><span class="r">Fica a</span></span></div>
  <div class="fr am num" data-cabe="936x280" style="font-size:250px;line-height:1"><span class="w"><span class="r" id="val" data-v="${esc(j.preco)}">${esc(j.preco)}</span></span></div>
</div>
<div id="sub" class="abs" style="left:72px;top:700px;width:500px"><b style="font-size:64px">por pessoa</b><p style="font-size:35px;line-height:1.35;margin-top:18px;color:#e3efe9">${junta(s.note)}</p></div>
<div id="caixa" class="abs" style="left:640px;top:613px;width:380px;height:380px">${PORCO("porco", true).replace('style="', 'style="left:0;top:0;width:100%;height:100%;')}</div>
<div id="foto" class="abs" style="left:0;top:700px;width:1080px;height:1300px;border-radius:90px 90px 0 0;overflow:hidden;background:#084c39"><img id="prato" src="assets/prato.webp" style="width:1080px;height:1220px;object-fit:cover;display:block">
  <span class="abs" style="left:48px;top:48px;padding:14px 26px;border-radius:99px;background:#084c39;color:#fff;font-size:30px;font-weight:600">Imagem criada com IA</span></div>
${fecho(chamada(s))}`;
  const script = `
tl.fromTo("#relevo", { scale: .7 }, { scale: 1.05, duration: 9, ease: "none" }, 0)
  .fromTo("#foto", { y: 1300 }, { y: 0, duration: .8, ease: E }, 0).fromTo("#prato", { scale: 1.35 }, { scale: 1.02, duration: 8.6, ease: "power1.out" }, 0)
  .fromTo(".g", { yPercent: 125 }, { yPercent: 0, duration: .5, stagger: .07, ease: E }, .15)
  .to(".g", { yPercent: -125, duration: .3, stagger: .03, ease: "power3.in" }, 2).set("#gancho", { autoAlpha: 0 }, 2.55)
  .to("#foto", { y: ${itens.length > 4 ? 290 : 230}, duration: .7, ease: "power4.inOut" }, 2.1)
  .fromTo(".n", { yPercent: 125 }, { yPercent: 0, duration: .5, stagger: .07, ease: E }, 2.6)
  .fromTo(".art", { y: 90, opacity: 0, scale: .9 }, { y: 0, opacity: 1, scale: 1, duration: .45, stagger: .11, ease: V }, 2.95)
  .fromTo(".art i", { scale: 0 }, { scale: 1, duration: .3, stagger: .11, ease: V }, 3.2)
  .to("#nome", { y: -260, opacity: 0, duration: .4, ease: "power3.in" }, 5).set("#nome", { autoAlpha: 0 }, 5.45)
  .to("#foto", { y: 290, duration: .4, ease: "power2.inOut" }, 5)
  .fromTo("#porco", { y: -1500 }, { y: 0, duration: .5, ease: "power2.in" }, 5.15)
  .to("#porco", { scaleY: .86, scaleX: 1.08, transformOrigin: "50% 100%", duration: .1 }, 5.65)
  .to("#porco", { scaleY: 1, scaleX: 1, duration: .45, ease: "elastic.out(1,.5)" }, 5.75)
  .fromTo(".r", { yPercent: 125 }, { yPercent: 0, duration: .55, stagger: .1, ease: E }, 5.5)
  .fromTo("#sub", { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: .45, ease: E }, 6)
  .fromTo("#moeda", { y: -1150 }, { y: 0, duration: .5, ease: "power2.in" }, 6)
  .to("#moeda", { y: 110, duration: .26, ease: "power1.in" }, 6.57)
  .to("#porco", { scaleY: 1.05, scaleX: .97, duration: .12 }, 6.75).to("#porco", { scaleY: 1, scaleX: 1, duration: .5, ease: "elastic.out(1,.5)" }, 6.87)
  .set(["#caixa", "#resp", "#sub", "#foto"], { autoAlpha: 0 }, ${FIM + 0.65});
contar(document.getElementById("val"), 5.6, .8);
${animaFecho(FIM)}`;
  return { w: 1080, h: 1920, dur, html: pagina(1080, 1920, dur, corpo, script), moeda: 6.6, fotos: [1.6, 4.7, 7.9, dur - 0.4] };
}

/* ─── Reel de preços 9:16 ─── */
function reel(s) {
  const B = barras(s, 72, 1440, 936, 150);
  const porco = B.n >= 5 ? 300 : 380;
  const itens = (s.itens?.length ? s.itens : s.rows.map((r) => r[0]).sort((a, b) => a.localeCompare(b, "pt"))).slice(0, 6) /* por ordem alfabética, para não dar já a resposta */;
  const FIM = 9.1, dur = +(FIM + 3.6).toFixed(2);
  const palavra = chamada(s);
  const corpo = `
${CARTOES}
<div id="relevo" class="abs relevo" style="left:380px;top:520px;width:1000px;height:1000px"></div>
<div id="gancho" class="abs" style="left:72px;top:290px;width:936px">
  <div class="fr" data-cabe="936x640" style="font-size:158px">${palavras(s.hook, "g")}</div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:70px">${itens.map((t) => `<div class="art">${visto}<span>${esc(t)}</span></div>`).join("")}</div>
</div>
<div id="perg" class="abs fr" data-cabe="936x${B.topo - porco - 260}" style="left:72px;top:250px;width:936px;font-size:124px">${palavras(s.title, "p")}</div>
<div id="resp" class="abs" style="left:72px;top:235px;width:936px">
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
cena(${B.n}, 3.35, -1080, 1500);
tl.to(".p", { yPercent: -125, duration: .3, stagger: .03, ease: "power3.in" }, 5.45).set("#perg", { autoAlpha: 0 }, 5.95)
  .fromTo(".r", { yPercent: 125 }, { yPercent: 0, duration: .55, stagger: .1, ease: E }, 5.95)
  .fromTo("#sub", { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: .45, ease: E }, 6.3);
contar(document.getElementById("val"), 6.05, .7);
tl.set(["#caixa", "#nota", "#resp", "#sub", ".barra"], { autoAlpha: 0 }, ${FIM + 0.65});
${animaFecho(FIM)}`;
  return { w: 1080, h: 1920, dur, html: pagina(1080, 1920, dur, corpo, script), moeda: 5.95, fotos: [2, 5.3, 7.9, dur - 0.4] };
}

/* ─── Story 16:9, 10 s ─── */
function story(s) {
  const B = barras(s, 770, 940, 1040, 118), porco = B.n >= 5 ? 280 : 330, dur = 10;
  const corpo = `
<div id="relevo" class="abs relevo" style="left:900px;top:-60px;width:1100px;height:1100px"></div>
<div class="abs fr" data-cabe="600x430" style="left:110px;top:110px;width:600px;font-size:112px">${palavras(s.title, "p")}</div>
<p id="nota" class="abs" data-cabe="560x130" style="left:112px;top:560px;width:560px;font-size:38px;line-height:1.35;color:#e3efe9">${junta(s.note)}</p>
<div id="chave" class="abs" style="left:110px;top:700px;width:590px"><div class="fr am" data-cabe="590x150" style="font-size:80px">${junta(s.badge)}</div><p data-cabe="590x100" style="margin-top:16px;font-size:36px;font-weight:500;line-height:1.3">${junta(s.badge_sub)}</p></div>
<div id="caixa" class="abs" style="left:${1770 - porco}px;top:${B.topo - porco + 1}px;width:${porco}px;height:${porco}px">${PORCO("porco", true).replace('style="', 'style="left:0;top:0;width:100%;height:100%;')}</div>
${B.html}
<div id="pe" class="abs num" style="left:112px;right:110px;bottom:50px;display:flex;justify-content:space-between;font-size:32px;color:#e3efe9"><span>${esc(String(s.foot || "").split("·")[0].trim())}</span><b style="color:#fff">poupejá.com</b></div>`;
  const script = `
tl.fromTo("#relevo", { scale: .75 }, { scale: 1.05, duration: 10, ease: "none" }, 0)
  .fromTo(".p", { yPercent: 125 }, { yPercent: 0, duration: .5, stagger: .07, ease: E }, .1)
  .fromTo("#nota", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: .4, ease: E }, .6).fromTo("#pe", { opacity: 0 }, { opacity: 1, duration: .5 }, .8);
cena(${B.n}, .9, 1200, 1100);
tl.fromTo("#chave", { opacity: 0, y: 60 }, { opacity: 1, y: 0, duration: .55, ease: V }, 3.65)
  .to("#porco", { y: -34, duration: .22, yoyo: true, repeat: 3, ease: "power1.out" }, 6.6);`;
  return { w: 1920, h: 1080, dur, html: pagina(1920, 1080, dur, corpo, script), moeda: 3.45, fotos: [2.4, 8.8] };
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
    const j = s.jantar || {};
    if (!s.hook || !s.note || !j.nome || !/\d,\d\d €$/.test(j.preco || "") || !/^[a-z0-9-]+$/.test(j.foto || "") || !(s.itens?.length >= 3)) falha("jantar: faltam hook, note, itens (3 a 6) ou jantar {nome, preco, foto}");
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
  console.log(`OK ${resolve(saida)} (${v.w}x${v.h}, ${v.dur} s, capa sugerida ${Math.round(v.fotos.at(-2) * 1000)} ms)\nVER ${folha}`);
}
rmSync(pasta, { recursive: true, force: true });
