// Gera o vídeo vertical (1080x1920, 30 fps, com música original) de um cabaz.
// Uso: node scripts/cabaz/video.mjs <cabaz.json> <saida.mp4> [--so=1.2,5,...]
// Cada fotograma é um screenshot determinístico de desenhar(t). Com --so grava
// só esses instantes em PNG (<saida>-<t>.png), para conferir o desenho.
import fs from "node:fs";
import os from "node:os";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { desenhoArtigo, fundosArtigos } from "./emojis.mjs";
import { roteiro } from "./roteiro.mjs";
import { musica } from "./musica.mjs";
// require (não import): o Playwright resolve-se pelo NODE_PATH, que o import ESM ignora.
const { chromium } = createRequire(import.meta.url)("playwright");

const FPS = 30, L = 1080, A = 1920, BAT = 0.4; // 150 batidas por minuto: os cortes caem na batida
const [entrada, saida, so] = process.argv.slice(2);
const c = JSON.parse(fs.readFileSync(entrada));
const r = roteiro(c), vira = r.tipo === "reviravolta", N = r.itens.length;
const desenhos = r.itens.map((i) => desenhoArtigo(i.q));
const fundos = fundosArtigos(desenhos.map((d) => d.cor));
// Tempos: gancho, artigos, suspense + viragem (se houver), resultado, fecho.
const TG = BAT * 6, TI = BAT * 2, nAntes = vira ? N - 1 : N;
const tS = TG + nAntes * TI, tV = tS + (vira ? BAT * 4 : 0), tR = tV + (vira ? BAT * 4 : 0), tF = tR + BAT * 9, dur = tF + BAT * 8;
const entradas = r.itens.map((_, k) => (vira && k === N - 1 ? tV : TG + k * TI));

const letra = (f) => fs.readFileSync(new URL(`../../docs/instagram/letras/${f}.woff2`, import.meta.url)).toString("base64");
const esc = (s) => String(s).replace(/[&<>"]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[x]);
const PORCO = `<svg viewBox="76 60 366 366" style="width:100%;height:100%;overflow:visible;display:block"><path d="M112 260Q80 240 90 210Q100 180 120 200" stroke="#fff" stroke-width="11" fill="none" stroke-linecap="round"/><rect x="165" y="372" width="34" height="54" rx="10" fill="#cfe3d9"/><rect x="292" y="372" width="34" height="54" rx="10" fill="#cfe3d9"/><rect x="200" y="378" width="34" height="48" rx="10" fill="#fff"/><rect x="326" y="368" width="34" height="58" rx="10" fill="#fff"/><ellipse cx="256" cy="280" rx="148" ry="122" fill="#fff"/><circle cx="370" cy="220" r="66" fill="#fff"/><path d="M330 178Q334 138 368 146Q374 166 358 178Z" fill="#8fc4ae"/><circle cx="386" cy="206" r="8" fill="#14231c"/><ellipse cx="415" cy="236" rx="19" ry="16" fill="#8fc4ae"/><circle cx="410" cy="235" r="3.5" fill="#14231c"/><circle cx="421" cy="235" r="3.5" fill="#14231c"/><rect x="206" y="166" width="80" height="11" rx="5.5" fill="#084c39"/></svg>`;

const eur = (n) => n.toFixed(2).replace(".", ",") + " €";
const g = (l) => (c.generoLojas?.[l] === "a" ? "a" : "o"), nome = (l) => c.nomesLojas[l];
const min = c.totais[c.maisBarata], perto = c.lojas.filter((l) => c.totais[l] <= min * 1.05).length;
const fecho = vira
  ? { t: "Virou tudo!", v: c.totais[c.maisBarata], a: `${g(c.maisBarata).toUpperCase()} ${nome(c.maisBarata)} passou para 1.º`, b: `Sem este artigo, ganhava ${g(r.liderSem)} ${nome(r.liderSem)}.` }
  : r.tipo === "vencedor"
    ? { t: `Ganhou ${g(c.maisBarata)} ${nome(c.maisBarata)}!`, v: c.poupanca, a: "de diferença no mesmo cabaz", b: `face ${g(c.maisCara) === "a" ? "à" : "ao"} ${nome(c.maisCara)}` }
    : { t: perto >= 2 ? "Quase empate!" : "Sem vencedor claro!", v: c.poupanca, a: `a mais n${g(c.maisCara)} ${nome(c.maisCara)}`, b: "pelo mesmo cabaz" };
const dados = { lojas: c.lojas, nomes: c.nomesLojas, totais: c.totais, itens: r.itens, fundos, vira, TG, TI, tS, tV, tR, tF, dur, entradas, fecho, maisCara: c.maisCara };
const data = String(c.dia).split("-").reverse().join("/");

const ALT = c.lojas.length > 4 ? 88 : 106, PASSO = ALT + 14, TOPO = 1000;
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Fr;src:url(data:font/woff2;base64,${letra("fr")});font-weight:100 900}
@font-face{font-family:Dm;src:url(data:font/woff2;base64,${letra("dm")});font-weight:100 1000}
*{box-sizing:border-box;margin:0}
body{width:${L}px;height:${A}px;overflow:hidden;position:relative;font-family:Dm,sans-serif;color:#fff;background:#0b6b4f}
.abs,.cena{position:absolute}.cena{inset:0;overflow:hidden}.fr{font-family:Fr,serif;font-weight:700;letter-spacing:-.02em}
.em{position:absolute;line-height:1;font-family:"Noto Color Emoji";transform-origin:50% 50%}
.raios{position:absolute;left:-760px;top:-560px;width:2600px;height:2600px;border-radius:50%;background:repeating-conic-gradient(rgba(255,255,255,.17) 0 10deg,transparent 10deg 20deg)}
.centro{left:0;width:${L}px;text-align:center}
#marca{left:60px;top:128px;display:flex;align-items:center;gap:18px;font-size:46px}#marca i{width:72px;height:72px;border-radius:19px;background:#084c39;padding:11px;display:block}
#conta{right:60px;top:134px;font-size:40px;font-weight:800;background:rgba(0,0,0,.28);padding:8px 28px;border-radius:40px}
#prog{left:60px;top:226px;width:960px;display:flex;gap:10px}#prog i{flex:1;height:12px;border-radius:6px;background:rgba(0,0,0,.2);overflow:hidden}#prog b{display:block;height:100%;background:#fff;border-radius:6px}
.linha{left:60px;width:850px;height:${ALT}px;border-radius:30px;background:#073d2e;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,.22)}
.linha .c{position:absolute;inset:0 auto 0 0;border-radius:30px}.linha .n{position:absolute;left:34px;top:0;line-height:${ALT}px;font-size:46px;font-weight:700;display:flex;gap:14px}
.linha .v{position:absolute;right:32px;top:0;line-height:${ALT}px;font-size:54px;font-weight:800;font-variant-numeric:tabular-nums}
.linha .m{position:absolute;right:262px;top:${(ALT - 54) / 2}px;line-height:54px;padding:0 18px;font-size:34px;font-weight:800;background:#fff;color:#14231c;border-radius:27px}
.coroa{font-size:34px;font-weight:900;line-height:54px;height:54px;margin-top:${(ALT - 54) / 2}px;padding:0 18px;border-radius:27px;background:#14231c;color:#ffc531}
#foot{left:60px;top:${TOPO + c.lojas.length * PASSO + 6}px;font-size:30px;font-weight:600;opacity:.95}
.pil{display:inline-block;background:#14231c;color:#fff;border-radius:50px;padding:10px 38px;font-size:50px;font-weight:800}
.conf{position:absolute;border-radius:5px}
</style></head><body>
<svg width="0" height="0" style="position:absolute"><filter id="vermelho" color-interpolation-filters="sRGB"><feColorMatrix values="0 1.25 0 0 .08  .25 0 0 0 0  .2 0 0 0 .03  0 0 0 1 0"/></filter></svg>
<div id="c1" class="cena" style="background:#ffc531;color:#14231c"><div class="raios" style="background:repeating-conic-gradient(rgba(255,255,255,.38) 0 10deg,transparent 10deg 20deg)"></div><div id="chuva"></div>
<div class="abs centro fr" id="h1" style="top:430px;font-size:150px;line-height:1">O mesmo<br>cabaz.</div>
<div class="abs centro" id="h2" style="top:775px"><span class="fr" style="display:inline-block;background:#0b6b4f;color:#fff;font-size:104px;line-height:1;padding:30px 52px 40px;border-radius:40px">${c.lojas.length} supermercados</span></div>
<div class="abs centro fr" id="h3" style="top:1000px;font-size:172px;line-height:1;color:#e0234f">Quem ganha?</div></div>
<div id="c2" class="cena"><div id="fundoA" class="cena"></div><div id="fundoB" class="cena"></div><div class="raios" id="raios"></div>
<div id="artigos">${r.itens.map((i, k) => `<div class="art cena" style="color:${fundos[k] === "#ffc531" ? "#14231c" : "#fff"}"><div class="abs centro fr nomeA" style="top:272px;font-size:132px;line-height:1.1;white-space:nowrap">${esc(i.nome)}</div><div class="abs centro qt" style="top:432px"><span class="pil">${esc(i.rotulo)}</span></div><div class="em" style="left:${(L - 400) / 2}px;top:546px;font-size:400px;width:400px;height:400px;display:grid;place-items:center"><span style="display:block;filter:${desenhos[k].filtro || "none"}">${desenhos[k].desenho}</span></div></div>`).join("")}</div>
<div id="susp" class="cena" style="background:#14103a"><div class="raios" style="opacity:.45"></div><div class="abs centro fr" id="s1" style="top:330px;font-size:150px;line-height:1.02">Falta<br>1 artigo…</div><div class="abs centro" id="s2" style="top:700px;font-size:60px;font-weight:700">${vira ? `${g(r.liderSem).toUpperCase()} <span style="color:#ffc531;font-weight:900">${esc(nome(r.liderSem))}</span> vai à frente` : ""}</div><div class="em" id="s3" style="left:470px;top:810px;font-size:140px">👀</div></div>
<div id="res" class="cena" style="background:#0b6b4f"><div class="raios" style="opacity:.6"></div><div class="abs centro fr" id="r1" style="top:282px;font-size:150px;line-height:1.05;white-space:nowrap">${esc(fecho.t)}</div><div class="abs centro fr" id="r2" style="top:452px;font-size:250px;line-height:1.05;color:#ffc531;font-variant-numeric:lining-nums;white-space:nowrap"></div><div class="abs centro" id="r3" style="top:736px;font-size:58px;font-weight:800">${esc(fecho.a)}</div><div class="abs centro" id="r4" style="top:832px"><span style="display:inline-block;background:#e0234f;border-radius:36px;padding:16px 38px;font-size:46px;font-weight:800">${vira ? `<span style="font-family:'Noto Color Emoji'">${desenhos[N - 1].desenho}</span> ` : ""}${esc(fecho.b)}</span></div></div>
<div id="tabela">${c.lojas.map((l) => `<div class="abs linha" data-l="${l}"><div class="c"></div><div class="n"><span>${esc(nome(l))}</span><span class="coroa">1.º</span></div><div class="m"></div><div class="v"></div></div>`).join("")}<div id="foot" class="abs">Preços online de ${data}</div></div>
<div id="conf"></div>
<div id="topo"><div id="marca" class="abs fr"><i>${PORCO}</i>PoupeJá</div><div id="conta" class="abs"></div><div id="prog" class="abs">${r.itens.map(() => "<i><b></b></i>").join("")}</div></div></div>
<div id="c3" class="cena" style="background:#0b6b4f"><div class="raios" style="opacity:.55"></div><div id="chuva3"></div><div class="abs" id="p3" style="left:350px;top:240px;width:380px;height:380px">${PORCO}</div>
<div class="abs centro fr" id="f1" style="top:690px;font-size:136px;line-height:1.02">E a tua lista,<br>onde fica<br><span style="color:#ffc531">mais barata?</span></div>
<div class="abs" id="f2" style="left:110px;top:1180px;width:860px;height:160px;border-radius:80px;background:#fff;color:#14231c;font-size:82px;line-height:150px;padding-left:62px;box-shadow:0 18px 50px rgba(0,0,0,.3)"><span class="fr" id="url"></span></div>
<div class="abs centro" id="f3" style="top:1380px;font-size:52px;font-weight:800">Compara grátis e sem conta</div></div>
<div id="clarao" class="cena" style="background:#fff;opacity:0"></div>
<script>
const D=${JSON.stringify(dados).replace(/</g, "\\u003c")},EM=${JSON.stringify(desenhos.filter((d) => !d.desenho.startsWith("<")).map((d) => ({ d: d.desenho, f: d.filtro }))).replace(/</g, "\\u003c")};
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],N=D.itens.length;
const lim=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),sai=x=>1-Math.pow(1-lim(x),3),salta=x=>{x=lim(x);return x===0?0:1+2.7*Math.pow(x-1,3)+1.7*Math.pow(x-1,2)};
const eur=n=>n.toFixed(2).replace(".",",")+" €",alea=k=>{const v=Math.sin(k*127.1+3.7)*43758.5453;return v-Math.floor(v)};
const est=(e,o)=>Object.assign(e.style,o),ver=(e,v)=>{e.style.display=v?"block":"none"};
// Desenhos a flutuar no gancho e no fecho, à volta do texto.
const sitios=[[40,250,170],[330,170,150],[640,210,180],[880,300,150],[30,620,130],[905,640,140],[60,1240,190],[330,1330,170],[600,1260,190],[850,1180,160]];
$("#chuva").innerHTML=sitios.map((s,k)=>{const e=EM[k%EM.length];return '<div class="em" style="left:'+s[0]+'px;top:'+s[1]+'px;font-size:'+s[2]+'px"><span style="display:block;filter:'+(e.f||"none")+'">'+e.d+'</span></div>'}).join("");
const sit3=[[50,240,150],[850,250,150],[60,500,140],[870,500,140]];
$("#chuva3").innerHTML=sit3.map((s,k)=>{const e=EM[(k*2+1)%EM.length];return '<div class="em" style="left:'+s[0]+'px;top:'+s[1]+'px;font-size:'+s[2]+'px"><span style="display:block;filter:'+(e.f||"none")+'">'+e.d+'</span></div>'}).join("");
const CORES=["#ffc531","#fff","#f0386b","#4fd1ff","#ff7a1a","#a98bff"];
$("#conf").innerHTML=Array.from({length:90},(_,k)=>'<div class="conf" style="width:'+(14+alea(k)*18)+'px;height:'+(14+alea(k+99)*24)+'px;background:'+CORES[k%6]+(k%3?'':';border-radius:50%')+'"></div>').join("");
const largura=e=>{const a=document.createRange();a.selectNodeContents(e);return a.getBoundingClientRect().width};
const caber=()=>$$(".nomeA,#r1,#r2").forEach(e=>{const pais=[];for(let x=e.parentElement;x&&x!==document.body;x=x.parentElement){pais.push([x,x.style.display]);x.style.display="block"}let s=parseFloat(getComputedStyle(e).fontSize);while(largura(e)>960&&s>40){s-=4;e.style.fontSize=s+"px"}pais.forEach(([x,d])=>x.style.display=d)});
// Totais acumulados e ordem das lojas depois de cada artigo.
const acum=[Object.fromEntries(D.lojas.map(l=>[l,0]))];D.itens.forEach((i,k)=>acum.push(Object.fromEntries(D.lojas.map(l=>[l,acum[k][l]+i.custos[l]]))));
acum[N]={...D.totais};
const ordens=acum.map((a,k)=>k?[...D.lojas].sort((x,y)=>Math.round(a[x]*100)-Math.round(a[y]*100)||D.lojas.indexOf(x)-D.lojas.indexOf(y)):[...D.lojas]);
// 1.º lugar só para quem está sozinho à frente.
const so1=(a,l)=>D.lojas.every(x=>x===l||Math.round(a[x]*100)>Math.round(a[l]*100));
const MAX=Math.max(...Object.values(D.totais));
function desenhar(t){
  const em2=t>=D.TG&&t<D.tF;ver($("#c1"),t<D.TG+.3);ver($("#c2"),t>=D.TG&&t<D.tF+.35);ver($("#c3"),t>=D.tF);
  // 1. Gancho: já cheio no primeiro fotograma (é a capa).
  if(t<D.TG+.3){$("#c1 .raios").style.transform="rotate("+t*22+"deg)";
    const bate=1+.035*Math.exp(-((t%.8)/.12));$("#h1").style.transform="scale("+bate+") rotate("+(-2+Math.sin(t*3)*.8)+"deg)";
    const p2=t<.1?1:salta((t-.4)/.35),p3=salta((t-1.0)/.4);
    $("#h2").style.transform="scale("+(t<.1?1:p2)+") rotate(2deg)";$("#h3").style.transform="scale("+(t<.1?1:p3*(t>1.4?1+.05*Math.sin((t-1.4)*15):1))+")";
    $$("#chuva .em").forEach((e,k)=>{const a=salta((t+.55-k*.05)/.4);e.style.transform="translateY("+(Math.sin(t*4+k*1.7)*28)+"px) rotate("+(Math.sin(t*3+k)*16)+"deg) scale("+a+")"})}
  // 2. Artigos.
  let k=-1;D.entradas.forEach((e,i)=>{if(t>=e)k=i});
  const emS=D.vira&&t>=D.tS&&t<D.tV,emR=t>=D.tR;
  if(t>=D.TG){const tk=t-D.entradas[Math.max(0,k)],ult=D.vira&&k===N-1,durK=ult?D.tR-D.tV:D.TI;
    $("#fundoA").style.background=k>0?D.fundos[k-1]:"#ffc531";$("#fundoB").style.background=D.fundos[k];
    const rc=sai(tk/.34);$("#fundoB").style.clipPath="circle("+rc*1400+"px at 540px 746px)";$("#raios").style.transform="rotate("+t*26+"deg)";
    $$(".art").forEach((e,i)=>{const on=i===k&&!emS&&!emR;ver(e,on);if(!on)return;
      const ent=salta(tk/.3),sx=(ult||emR)?0:sai((tk-(durK-.17))/.17),des=e.querySelector(".em");
      des.style.transform="translateY("+(sx*330)+"px) scale("+ent*(1-.8*sx)*(ult?1.05+.07*Math.sin(tk*13):1)+") rotate("+((1-ent)*-50+Math.sin(tk*9)*7)+"deg)";
      const nm=e.querySelector(".nomeA"),lado=i%2?1:-1;nm.style.transform="translateX("+(1-sai(tk/.24))*lado*1000+"px) rotate("+(1-sai(tk/.3))*lado*8+"deg)";
      e.querySelector(".qt").style.transform="scale("+salta((tk-.12)/.25)+")"});
    ver($("#susp"),emS);if(emS){const s=t-D.tS;$("#susp").style.clipPath="circle("+sai(s/.3)*1400+"px at 540px 900px)";$("#susp .raios").style.transform="rotate("+-t*40+"deg)";
      $("#s1").style.transform="scale("+salta(s/.32)*(1+.02*Math.sin(s*24)*s)+")";$("#s2").style.transform="scale("+salta((s-.4)/.3)+")";$("#s3").style.transform="translateX("+Math.sin(s*9)*40+"px) scale("+salta((s-.6)/.3)+")"}
    ver($("#res"),emR);if(emR){const s=t-D.tR;$("#res").style.clipPath="circle("+sai(s/.35)*1500+"px at 540px 700px)";$("#res .raios").style.transform="rotate("+t*24+"deg)";
      $("#r1").style.transform="scale("+salta(s/.35)+") rotate(-2deg)";$("#r2").textContent=eur(D.fecho.v*sai((s-.15)/.7));$("#r2").style.transform="scale("+salta((s-.15)/.35)*(1+.03*Math.exp(-Math.max(0,s-.85)*4)*Math.sin(s*30))+")";
      $("#r3").style.transform="translateY("+(1-sai((s-.7)/.3))*60+"px)";$("#r3").style.opacity=sai((s-.7)/.3);$("#r4").style.transform="scale("+salta((s-1.2)/.35)+")"}
    // 3. Tabela: soma, troca de lugares e coroa.
    const som=D.vira&&k===N-1?.25:.2,p=sai((tk-som)/.36),pos=sai((tk-som-.06)/(D.vira&&k===N-1?.5:.34)),A0=acum[k],A1=acum[k+1],O0=ordens[k],O1=ordens[k+1],ent=sai((t-D.TG)/.4);
    const fimT=t>=D.entradas[N-1]+.8;
    $$(".linha").forEach(e=>{const l=e.dataset.l,v=A0[l]+(A1[l]-A0[l])*p,i0=O0.indexOf(l),i1=O1.indexOf(l),y=i0+(i1-i0)*pos,pri=pos>.5?so1(A1,l):k>0&&so1(A0,l),sobe=i1<i0?Math.sin(Math.PI*pos):0;
      est(e,{top:${TOPO}+y*${PASSO}+"px",transform:"translateX("+(1-ent)*-1000+"px) scale("+(1+sobe*.05)+")",zIndex:pri||sobe?3:1});
      const cara=fimT&&l===D.maisCara;est(e.querySelector(".c"),{width:lim(v/MAX,.06)*100+"%",background:pri?"#ffc531":cara?"#e0234f":"#15876a"});
      e.style.background=pri?"#fff0c2":"#073d2e";e.querySelector(".n").style.color=pri?"#14231c":"#fff";
      e.querySelector(".v").style.color=pri?"#14231c":"#fff";e.querySelector(".v").textContent=eur(v);
      const co=e.querySelector(".coroa");co.style.display=pri?"block":"none";co.style.transform="scale("+(1+.07*Math.sin(t*12))+")";
      const m=e.querySelector(".m"),pm=salta((tk-.08)/.2)*(1-sai((tk-(durK-.14))/.14));m.textContent="+"+eur(D.itens[k].custos[l]);m.style.transform="scale("+(emS||emR?0:pm)+")"});
    $("#foot").style.opacity=ent*.95;$("#foot").style.color=!emS&&!emR&&D.fundos[k]==="#ffc531"?"#14231c":"#fff";
    const esc_=!emS&&!emR&&D.fundos[k]==="#ffc531"&&rc>.5;$("#marca").style.color=esc_?"#14231c":"#fff";
    ver($("#conta"),!emR);$("#conta").textContent=(emS?N-1:k+1)+"/"+N;$$("#prog b").forEach((b,i)=>{b.style.width=(i<k?1:i===k?(emS?1:lim(tk/.3)):0)*100+"%"});
    // Confetes: chuva no resultado.
    const sc=t-D.tR;$$(".conf").forEach((e,i)=>{ver(e,sc>0);if(sc<=0)return;const a=alea(i*3)*6.283,f=500+alea(i*5)*900,x=540+Math.cos(a)*f*sai(sc/1.1),y=560+Math.sin(a)*f*.7*sai(sc/1.1)+420*sc*sc*(.35+alea(i));
      est(e,{left:x+"px",top:y+"px",transform:"rotate("+(sc*400*(alea(i)-.5)+i*40)+"deg)",opacity:1-lim((sc-2.2)/.8)})});
    // Abanão na viragem.
    const ab=D.vira&&t>=D.tV?Math.exp(-(t-D.tV)*7)*26:0;$("#c2").style.transform="translate("+Math.sin(t*95)*ab+"px,"+Math.cos(t*83)*ab+"px)"}
  $("#clarao").style.opacity=D.vira&&t>=D.tV?Math.max(0,.9-(t-D.tV)*5):0;
  // 4. Fecho.
  if(t>=D.tF){const s=t-D.tF;$("#c3").style.clipPath="circle("+sai(s/.4)*1500+"px at 540px 1100px)";$("#c3 .raios").style.transform="rotate("+t*20+"deg)";
    $("#p3").style.transform="translateY("+(-(1-salta(s/.45))*700+Math.abs(Math.sin(s*5))*-26)+"px) rotate("+Math.sin(s*5)*5+"deg)";$("#f1").style.transform="scale("+salta((s-.2)/.35)+")";
    $("#f2").style.transform="scale("+salta((s-.55)/.35)*(s>1.9?1+.035*Math.sin((s-1.9)*9):1)+")";const u="poupejá.com",n=Math.round(lim((s-.85)/.8)*u.length);$("#url").textContent=u.slice(0,n)+(s%.5<.28?"|":"");
    $("#f3").style.transform="scale("+salta((s-1.5)/.3)+")";$$("#chuva3 .em").forEach((e,i)=>{e.style.transform="translateY("+Math.sin(s*4+i*2)*26+"px) rotate("+Math.sin(s*3+i)*16+"deg) scale("+salta((s-.3-i*.1)/.35)+")"})}
}
window.preparar=async()=>{$("#r2").textContent=eur(D.fecho.v);await Promise.all([document.fonts.load("700 90px Fr"),document.fonts.load("700 40px Dm"),document.fonts.load("90px 'Noto Color Emoji'","🍓")]);caber()};
</script></body></html>`;

const browser = await chromium.launch();
const abrir = async () => { const p = await browser.newPage({ viewport: { width: L, height: A }, deviceScaleFactor: 1 }); await p.setContent(html); await p.evaluate(() => window.preparar()); return p; };
if (so?.startsWith("--so=")) {
  const p = await abrir();
  for (const t of so.slice(5).split(",")) { await p.evaluate((x) => desenhar(x), Number(t)); await p.screenshot({ path: saida.replace(/\.mp4$/, `-${t}.png`) }); }
  await browser.close();
  console.log({ tS, tV, tR, tF, dur });
} else {
  const frames = Math.round(dur * FPS), wav = musica({ dur, bat: BAT, entradas, suspense: vira ? tS : tR - BAT * 2, viragem: vira ? tV : tR, revela: tR, fim: tF });
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "pipe:0", "-i", "pipe:3", "-vf", "scale=out_color_matrix=bt709:out_range=tv",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-crf", "19", "-preset", "medium", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", saida], { stdio: ["pipe", "inherit", "inherit", "pipe"] });
  const acabou = new Promise((ok, mal) => ff.on("close", (x) => (x === 0 ? ok() : mal(new Error("ffmpeg " + x)))));
  ff.stdio[3].on("error", () => {}); ff.stdio[3].end(wav);
  // Várias páginas desenham ao mesmo tempo; os fotogramas seguem por ordem.
  const prontos = new Map(); let prox = 0, escrito = 0;
  const escoar = async () => { while (prontos.has(escrito)) { const b = prontos.get(escrito); prontos.delete(escrito++); if (!ff.stdin.write(b)) await new Promise((ok) => ff.stdin.once("drain", ok)); } };
  let fila = Promise.resolve();
  await Promise.all(Array.from({ length: Math.min(4, os.cpus().length) }, async () => {
    const p = await abrir();
    while (prox < frames) { const f = prox++; await p.evaluate((x) => desenhar(x), f / FPS); prontos.set(f, await p.screenshot({ type: "jpeg", quality: 94 })); await (fila = fila.then(escoar)); }
  }));
  await browser.close();
  ff.stdin.end();
  await acabou;
  console.log(`${saida}: ${dur.toFixed(1)} s, ${frames} fotogramas, ${r.tipo}`);
}
