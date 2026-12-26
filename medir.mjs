import { build } from "esbuild";
import inspector from "node:inspector/promises";
await build({ stdin:{contents:'export {pesquisarTudo,LOJAS} from "./lib/supermercados/index.js"; export {default as comb} from "./pages/api/combustiveis.js"; export {default as precos} from "./pages/api/precos-supermercado.js";',resolveDir:process.cwd()}, bundle:true,format:"esm",platform:"node",outfile:"/tmp/m.mjs",keepNames:true,loader:{".js":"jsx"},banner:{js:'import {createRequire as __c} from "node:module";const require=__c(import.meta.url);'}});
const m = await import("/tmp/m.mjs");
const s = new inspector.Session(); s.connect();
async function medir(nome, f, perfil) {
  if (perfil) { await s.post("Profiler.enable"); await s.post("Profiler.start"); }
  const a = process.cpuUsage(), t = Date.now(); let r; try { r = await f(); } catch (e) { r = e.message; }
  const c = process.cpuUsage(a);
  console.log("MED", nome, "cpu", Math.round((c.user+c.system)/1000), "ms, relogio", Date.now()-t, r ?? "");
  if (perfil) { const { profile:p } = await s.post("Profiler.stop"); const d=new Map(); const dt=p.timeDeltas; const byId=new Map(p.nodes.map(n=>[n.id,n])); p.samples.forEach((id,i)=>{const n=byId.get(id).callFrame;const k=`${n.functionName||"(anon)"}:${n.lineNumber+1} ${n.url.split("/").pop()}`;d.set(k,(d.get(k)||0)+dt[i]);}); for (const [k,v] of [...d].sort((a,b)=>b[1]-a[1]).slice(0,14)) console.log("PERF  ",Math.round(v/1000),"ms",k); }
}
const res=()=>{const o={h:{},setHeader(){},status(){return o},json(j){o.n=JSON.stringify(j).length;return o}};return o};
const rota=(h,q)=>async()=>{const r=res();await h({method:"GET",query:q,headers:{"x-forwarded-for":"1.1.1.1"},socket:{}},r);return r.n};
await medir("precos arroz (frio)", rota(m.precos,{q:"arroz"}), true);
for (const q of ["azeite","leite","bacalhau","iogurte","detergente roupa"]) await medir("precos "+q, rota(m.precos,{q}), q==="leite"||q==="bacalhau");
for (const l of m.LOJAS) await medir("loja "+l.id, async()=>(await l.pesquisar("queijo")).length);
await medir("combustiveis nacional", rota(m.comb,{}), true);
await medir("combustiveis perto", rota(m.comb,{lat:"38.7",lon:"-9.1",raio:"15"}));
process.exit(0);
