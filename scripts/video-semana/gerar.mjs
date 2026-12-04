/*
 * Vídeo da semana (Reels / Stories / estado do WhatsApp), estilo "placard".
 * Lê dados.json e escreve compositions/*.html; depois: npx hyperframes@0.10.10 render.
 *
 * dados.json:
 * {
 *   "dia": "2026-12-04",                       // dia dos preços (aparece na nota)
 *   "artigos": ["Leite meio-gordo", ...],      // cabaz do Barómetro
 *   "lojas": [{ "nome": "Continente", "total": 8.55 }, ...],   // 3 lojas, qualquer ordem
 *   "empate": false,
 *   "gasoleo": [{ "dia": "2026-11-20", "media": 2.146 }, ...],  // 15 dias, o último = hoje
 *   "gasolina": [{ "dia": "...", "media": 1.875 }, ...]         // pelo menos 8 dias
 * }
 * Uso: node gerar.mjs dados.json
 */
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const CSS = `    .t { position: relative; display: inline-flex; align-items: center; justify-content: center; border-radius: 10px; background: #163126; color: #f6f5f0; font-family: "Oswald", sans-serif; font-weight: 600; box-shadow: 0 10px 24px rgba(22,49,38,.18); overflow: hidden; }
    .t::after { content: ""; position: absolute; left: 0; right: 0; top: 50%; height: 3px; margin-top: -1.5px; background: #0e2119; }
    .t b { display: block; font-weight: 600; line-height: 1; transform-origin: 50% 50%; }
    .sep { display: inline-block; font-family: "Oswald", sans-serif; font-weight: 600; color: #163126; text-align: center; }
    .fila { position: absolute; display: flex; align-items: flex-end; gap: 8px; }
`;
const FLAPS = `    // Split-flap: each tile steps through characters, then settles left to right.
    // Pure function of timeline time (seek-safe): the text comes from the tween's progress.
    function flaps(tl, ids, alvo, t0, dur, set, settle) {
      const els = ids.map((id) => document.querySelector("#" + id + " b"));
      const passos = 14;
      const semente = ids[0].split("").reduce((a, c) => a + c.charCodeAt(0), 0);
      function render(p) {
        els.forEach((el, i) => {
          const fim = settle === false ? 9 : 0.55 + 0.45 * (els.length > 1 ? i / (els.length - 1) : 1);
          if (p >= fim) { el.textContent = alvo[i]; el.style.transform = "scaleY(1)"; return; }
          const x = p * passos * (1 + i * 0.13);
          const k = Math.floor(x);
          el.textContent = set[(k * 7 + i * 5 + 3 + semente) % set.length];
          el.style.transform = "scaleY(" + (0.82 + 0.18 * Math.min(1, (x - k) * 3)).toFixed(3) + ")";
        });
      }
      const o = { p: 0 };
      tl.fromTo(o, { p: 0 }, { p: 1, duration: dur, ease: "none", onUpdate: () => render(o.p) }, t0);
      render(0);
    }

`;
const M = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
const diaCurto = (iso) => { const [, m, d] = iso.split("-").map(Number); return `${d} ${M[m - 1]}`; };
const ano = (iso) => iso.slice(0, 4);
const eur = (v, c = 2) => v.toFixed(c).replace(".", ",");
const minusc = (s) => s.charAt(0).toLowerCase() + s.slice(1);

export function validar(d) {
  const erros = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.dia || "")) erros.push("dia");
  if (!Array.isArray(d.lojas) || d.lojas.length !== 3 || !d.lojas.every((l) => l.nome && l.total > 0 && l.total < 100)) erros.push("lojas (3, total entre 0 e 100)");
  if (!Array.isArray(d.artigos) || d.artigos.length < 3) erros.push("artigos");
  for (const k of ["gasoleo", "gasolina"]) {
    const s = d[k];
    if (!Array.isArray(s) || s.length < 8 || !s.every((p) => p.media > 1 && p.media < 3.5)) erros.push(`${k} (8+ dias entre 1 e 3,5 €/L)`);
  }
  return erros;
}

/* Variação para ~7 dias antes (5 a 9 dias), em cêntimos. */
export function variacao(serie) {
  const ult = serie[serie.length - 1];
  const alvo = Date.parse(`${ult.dia}T12:00:00Z`) - 7 * 86400000;
  const antes = serie
    .map((p) => ({ p, d: Math.abs(Date.parse(`${p.dia}T12:00:00Z`) - alvo) }))
    .filter(({ d }) => d <= 2 * 86400000).sort((a, b) => a.d - b.d)[0]?.p;
  return antes ? Math.round((ult.media - antes.media) * 1000) / 10 : null;
}
export function textoVar(c, curto = false) {
  if (c == null) return "";
  if (Math.abs(c) < 0.5) return curto ? "Igual à semana passada" : "Igual à semana passada";
  const v = eur(Math.abs(c), 1).replace(/,0$/, "");
  return `${c < 0 ? "Desceu" : "Subiu"} ${v} cênt.${curto ? "" : " numa semana"}`;
}

function tiles(prefix, txt, cls = "t") {
  const ids = []; let html = "";
  [...txt].forEach((ch, i) => {
    if (ch === "," || ch === ".") html += `<span class="sep">${ch}</span>`;
    else { html += `<span id="${prefix}${i}" class="${cls}"><b>${ch}</b></span>`; ids.push(`${prefix}${i}`); }
  });
  return { html, ids, alvo: [...txt].filter((c) => c !== "," && c !== ".").join("") };
}

function cabaz(d) {
  const porNome = [...d.lojas].sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
  const rank = [...d.lojas].sort((a, b) => a.total - b.total);
  const tops = [530, 690, 850];
  const largo = d.lojas.some((l) => l.total >= 10);
  const ganha = rank[0], perde = rank[2];
  const dif = eur(Number(eur(perde.total).replace(",", ".")) - Number(eur(ganha.total).replace(",", ".")));
  let rows = "", calls = "", moves = "";
  porNome.forEach((l, i) => {
    const p = `l${i}`;
    const t = tiles(p, eur(l.total));
    rows += `      <div id="c-${p}" class="c-linha" style="top:${tops[i]}px"><div id="c-${p}-nome" class="c-nome">${l.nome}</div><div class="fila c-fila">${t.html}<span class="c-eur">€</span></div></div>\n`;
    calls += `    flaps(tl, ${JSON.stringify(t.ids)}, "${t.alvo}", 0.2, 1.5, "0123456789");\n`;
    const dy = tops[rank.indexOf(l)] - tops[i];
    if (dy) moves += `    tl.to("#c-${p}", { y: ${dy}, duration: 0.5, ease: "power3.inOut" }, 2.0);\n`;
  });
  const g = `l${porNome.indexOf(ganha)}`;
  const destaque = d.empate ? "" : `    tl.to("#c-${g} .t", { backgroundColor: "#0b6b4f", duration: 0.25, ease: "none", stagger: 0.04 }, 2.6);
    tl.to("#c-${g}-nome", { color: "#0b6b4f", duration: 0.25, ease: "none" }, 2.6);
    tl.fromTo("#c-${g}", { scale: 1, transformOrigin: "100% 50%" }, { scale: 1.03, duration: 0.18, ease: "power2.out", yoyo: true, repeat: 1 }, 2.6);
`;
  const nota = d.empate ? `Praticamente empatados: ${dif} € de diferença` : `${dif} € menos que no ${perde.nome}`;
  const tw = largo ? 72 : 88, fs = largo ? 80 : 96;
  const itens = d.artigos.map((a, i) => (i ? minusc(a) : a)).join(", ").replace(/, ([^,]*)$/, " e $1");
  return `<template>
  <style>
${CSS}    #root { position: absolute; inset: 0; overflow: hidden; background: #f6f5f0; color: #163126; font-family: "Inter", sans-serif; }
    #c-titulo { position: absolute; left: 120px; top: 316px; font-family: "Oswald", sans-serif; font-weight: 600; font-size: 96px; line-height: 1; letter-spacing: -0.01em; }
    #c-itens { position: absolute; left: 120px; top: 424px; width: 740px; font-size: 28px; line-height: 1.3; font-weight: 500; color: #5b6b63; }
    .c-linha { position: absolute; left: 120px; width: 660px; height: 130px; }
    .c-nome { position: absolute; left: 0; top: 38px; font-size: 46px; font-weight: 800; }
    .c-fila { right: 0; top: 0; }
    .c-fila .t { width: ${tw}px; height: 120px; font-size: ${fs}px; }
    .c-fila .sep { width: 26px; font-size: ${fs}px; line-height: 1; }
    .c-eur { font-family: "Oswald", sans-serif; font-weight: 600; font-size: 72px; line-height: 1; margin-left: 6px; }
    #c-nota { position: absolute; left: 120px; top: 1020px; width: 660px; font-size: 44px; font-weight: 800; color: #0b6b4f; }
    #c-fonte { position: absolute; left: 120px; top: 1120px; font-size: 28px; font-weight: 500; color: #5b6b63; }
  </style>
  <div id="root" data-composition-id="cabaz" data-width="1080" data-height="1920">
    <div id="c-titulo">Cabaz de ${d.artigos.length} básicos</div>
    <div id="c-itens">${itens}</div>
${rows}    <div id="c-nota">${nota}</div>
    <div id="c-fonte">Preços das lojas online a ${diaCurto(d.dia)} ${ano(d.dia)}</div>
  </div>
  <script>
${FLAPS}
    const tl = gsap.timeline({ paused: true });
    tl.fromTo(["#c-titulo", "#c-itens"], { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: "expo.out", stagger: 0.08 }, 0);
    tl.fromTo(".c-linha", { x: -80, opacity: 0 }, { x: 0, opacity: 1, duration: 0.4, ease: "expo.out", stagger: 0.08 }, 0.05);
    tl.fromTo("#c-fonte", { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "none" }, 0.4);
${calls}    // Ordena: o mais barato sobe para o topo.
${moves}${destaque}    tl.fromTo("#c-nota", { clipPath: "inset(0% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.5, ease: "expo.out" }, 3.0);
    window.__timelines["cabaz"] = tl;
  </script>
</template>
`;
}

function comb(d) {
  const serie = d.gasoleo.slice(-15);
  const W = 740, H = 240;
  const vals = serie.map((p) => p.media);
  const lo = Math.min(...vals) - 0.008, hi = Math.max(...vals) + 0.004;
  const pts = serie.map((p, i) => [Math.round((i * W) / (serie.length - 1) * 10) / 10, Math.round((H - ((p.media - lo) / (hi - lo)) * H) * 10) / 10]);
  const path = "M" + pts.map(([x, y]) => `${x},${y}`).join(" L");
  const [ex, ey] = pts[pts.length - 1];
  const gUlt = serie[serie.length - 1], bUlt = d.gasolina[d.gasolina.length - 1];
  const g = tiles("gs", eur(gUlt.media, 3)), b = tiles("gb", eur(bUlt.media, 3));
  return `<template>
  <style>
${CSS}    #root { position: absolute; inset: 0; overflow: hidden; background: #f6f5f0; color: #163126; font-family: "Inter", sans-serif; }
    #f-rot { position: absolute; left: 120px; top: 316px; font-size: 44px; font-weight: 800; }
    #f-fila { left: 120px; top: 384px; }
    #f-fila .t { width: 100px; height: 136px; font-size: 108px; }
    #f-fila .sep { width: 30px; font-size: 108px; line-height: 1; }
    .f-un { font-family: "Oswald", sans-serif; font-weight: 600; font-size: 64px; line-height: 1; margin-left: 10px; }
    #f-delta { position: absolute; left: 120px; top: 540px; font-size: 46px; font-weight: 800; color: #0b6b4f; }
    #f-graf { position: absolute; left: 120px; top: 620px; width: ${W}px; height: ${H + 20}px; overflow: visible; }
    .f-eixo { position: absolute; top: 880px; font-size: 28px; font-weight: 500; color: #5b6b63; }
    #f-gas { position: absolute; left: 120px; top: 960px; width: 660px; height: 120px; }
    #f-gas-nome { position: absolute; left: 0; top: 6px; font-size: 42px; font-weight: 800; }
    #f-gas-delta { position: absolute; left: 0; top: 64px; font-size: 32px; font-weight: 700; color: #0b6b4f; }
    #f-gas .fila { right: 0; top: 8px; gap: 6px; }
    #f-gas .t { width: 64px; height: 90px; font-size: 72px; }
    #f-gas .sep { width: 20px; font-size: 72px; line-height: 1; }
    #f-gas .f-un { font-size: 44px; margin-left: 6px; }
    #f-fonte { position: absolute; left: 120px; top: 1130px; font-size: 28px; font-weight: 500; color: #5b6b63; }
  </style>
  <div id="root" data-composition-id="comb" data-width="1080" data-height="1920">
    <div id="f-rot">Gasóleo, média no país</div>
    <div id="f-fila" class="fila">${g.html}<span class="f-un">€/L</span></div>
    <div id="f-delta">${textoVar(variacao(d.gasoleo)) || "Média de hoje"}</div>
    <svg id="f-graf" viewBox="0 -10 ${W} ${H + 20}" data-layout-allow-overflow>
      <path id="f-linha" d="${path}" fill="none" stroke="#0b6b4f" stroke-width="8" stroke-linecap="butt" stroke-linejoin="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" />
      <circle id="f-ponto" cx="${ex}" cy="${ey}" r="14" fill="#0b6b4f" />
    </svg>
    <div class="f-eixo" style="left:120px">${diaCurto(serie[0].dia)} · ${eur(serie[0].media, 3)} €</div>
    <div class="f-eixo" style="left:660px">${diaCurto(gUlt.dia)}</div>
    <div id="f-gas">
      <div id="f-gas-nome">Gasolina 95</div>
      <div id="f-gas-delta">${textoVar(variacao(d.gasolina), true)}</div>
      <div class="fila">${b.html}<span class="f-un">€/L</span></div>
    </div>
    <div id="f-fonte">Médias do país, dados oficiais da DGEG</div>
  </div>
  <script>
${FLAPS}
    const tl = gsap.timeline({ paused: true });
    tl.fromTo(["#f-rot", "#f-fila"], { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: "expo.out", stagger: 0.06 }, 0);
    flaps(tl, ${JSON.stringify(g.ids)}, "${g.alvo}", 0.2, 1.2, "0123456789");
    tl.fromTo("#f-delta", { clipPath: "inset(0% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.45, ease: "expo.out" }, 1.5);
    tl.fromTo("#f-linha", { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.1, ease: "power2.out" }, 1.6);
    tl.fromTo("#f-ponto", { scale: 0, transformOrigin: "50% 50%" }, { scale: 1, duration: 0.3, ease: "back.out(2)" }, 2.6);
    tl.fromTo(".f-eixo", { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "none" }, 1.7);
    tl.fromTo("#f-gas", { x: -80, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: "expo.out" }, 2.8);
    flaps(tl, ${JSON.stringify(b.ids)}, "${b.alvo}", 2.85, 0.75, "0123456789");
    tl.fromTo("#f-fonte", { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "none" }, 0.4);
    window.__timelines["comb"] = tl;
  </script>
</template>
`;
}

/* Legenda para o Instagram (o Ricardo publica). */
export function legenda(d) {
  const rank = [...d.lojas].sort((a, b) => a.total - b.total);
  const vg = variacao(d.gasoleo);
  const g = d.gasoleo[d.gasoleo.length - 1];
  const dd = d.dia.split("-").reverse().join("/");
  const comb = vg == null || Math.abs(vg) < 0.5 ? `o gasóleo está a ${eur(g.media, 3)} €/L` : `o gasóleo ${vg < 0 ? "desceu" : "subiu"} ${eur(Math.abs(vg), 1).replace(/,0$/, "")} cênt. (${eur(g.media, 3)} €/L)`;
  const cab = d.empate ? `Cabaz básico praticamente empatado entre ${rank[0].nome} e ${rank[1].nome}` : `Cabaz básico mais barato no ${rank[0].nome} (${eur(rank[0].total)} €)`;
  return [
    "Onde ficou mais barato esta semana? 🛒",
    `${cab} e ${comb}.`,
    `Dados de ${dd}. Os preços da tua loja/posto podem variar.`,
    "Envia a quem faz as compras lá em casa.",
    "Comenta LISTA e respondo-te com o link, ou vai ao link na bio (poupejá.com/ig).",
    "",
    "#poupança #supermercado #cabaz #combustível #custodevida",
  ].join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ficheiro = process.argv[2] || join(AQUI, "dados.json");
  const d = JSON.parse(readFileSync(ficheiro, "utf8"));
  const erros = validar(d);
  if (erros.length) { console.error("Dados inválidos:", erros.join("; ")); process.exit(1); }
  mkdirSync(join(AQUI, "compositions"), { recursive: true });
  copyFileSync(join(AQUI, "modelos/hook.html"), join(AQUI, "compositions/hook.html"));
  copyFileSync(join(AQUI, "modelos/fim.html"), join(AQUI, "compositions/fim.html"));
  writeFileSync(join(AQUI, "compositions/cabaz.html"), cabaz(d));
  writeFileSync(join(AQUI, "compositions/comb.html"), comb(d));
  writeFileSync(join(AQUI, "legenda.txt"), legenda(d) + "\n");
  console.log("ok: compositions/ e legenda.txt");
}
