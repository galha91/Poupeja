/*
 * Junta as rotas de pages/api num ficheiro só para a Edge Function "api".
 *   node cloudflare/pacote-api.mjs [saida.js]
 */
import { build } from "esbuild";
import { builtinModules } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const saida = path.resolve(process.argv[2] || path.join(raiz, "supabase/functions/api/pacote.js"));

// Correm no GitHub (lib/cronsGithub) ou noutro sítio: não entram no pacote.
const FORA = new Set(["og", "cron-historico-precos", "cron-historico-precos-2", "cron-historico-precos-3", "cron-paginas-marca", "cron-catalogo-eci", "cron-precos"]);
export const ROTAS_API = fs.readdirSync(path.join(raiz, "pages/api")).filter((f) => f.endsWith(".js")).map((f) => f.slice(0, -3)).filter((n) => !FORA.has(n));

const NODE = new Set(builtinModules);
const publico = (n) => { if (!process.env[n]) throw new Error(`Falta ${n}`); return JSON.stringify(process.env[n]); };

const r = await build({
  stdin: { contents: `
    import { atender } from "./cloudflare/api-entrada.mjs";
    export { atender };
    if (globalThis.Deno && !globalThis.__PJ_TESTE) Deno.serve((r) => atender(r));`, resolveDir: raiz, loader: "js" },
  bundle: true, format: "esm", platform: "node", target: "es2022", outfile: saida, minify: true, keepNames: true,
  legalComments: "none", metafile: true, logLevel: "warning",
  loader: { ".js": "jsx" }, jsx: "automatic",
  banner: { js: 'import { createRequire as __cr } from "node:module"; import __proc from "node:process"; import { Buffer as __buf } from "node:buffer"; globalThis.process ??= __proc; globalThis.Buffer ??= __buf; const require = __cr("file:///pacote.js");' },
  define: {
    "process.env.NODE_ENV": '"production"',
    "process.env.VERCEL_ENV": '"production"',
    "process.env.CRON_SECRET": "globalThis.__PJ_CRON_SECRET",
    // O contacto das notificações é público; a chave privada (VAPID_PRIVATE_KEY)
    // é um segredo da Edge Function.
    "process.env.VAPID_EMAIL": '"mailto:poupeja.portugal@gmail.com"',
    "process.env.NEXT_PUBLIC_SUPABASE_URL": publico("NEXT_PUBLIC_SUPABASE_URL"),
    "process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY": publico("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  },
  plugins: [{
    name: "poupeja",
    setup(b) {
      b.onResolve({ filter: /^virtual:rotas$/ }, () => ({ path: "rotas", namespace: "v" }));
      b.onLoad({ filter: /.*/, namespace: "v" }, () => ({ resolveDir: raiz, loader: "js", contents: [
        // Cada rota só arranca quando é chamada: uma chave em falta (ou um erro)
        // numa não deita as outras abaixo.
        `export const ROTAS = {${ROTAS_API.map((n) => `${JSON.stringify(n)}: () => import("./pages/api/${n}.js")`).join(",")}};`,
        'export const LISTA = () => import("./pages/api/lista-partilhada/[id].js");',
      ].join("\n") }));
      // O Deno só reconhece os módulos do Node com o prefixo.
      b.onResolve({ filter: /^[a-z_/]+$/ }, (a) => NODE.has(a.path) ? { path: `node:${a.path}`, external: true } : undefined);
      // Não há disco na Edge Function: os folhetos vão dentro do pacote.
      b.onLoad({ filter: /lib[\\/]emailFolhetos\.js$/ }, (a) => {
        const antes = fs.readFileSync(a.path, "utf8");
        const depois = antes.replace(/const filePath = path\.join\(process\.cwd\(\), "public", "folhetos\.json"\);\s*const raw = fs\.readFileSync\(filePath, "utf-8"\);\s*return JSON\.parse\(raw\)\.folhetos/, "return __folhetos.folhetos");
        if (depois === antes) throw new Error("lib/emailFolhetos.js mudou: rever cloudflare/pacote-api.mjs");
        return { loader: "js", contents: 'import __folhetos from "../public/folhetos.json";\n' + depois };
      });
    },
  }],
});
const kb = fs.statSync(saida).size / 1024;
console.log(`${ROTAS_API.length + 1} rotas, ${Math.round(kb)} KB`);
if (process.env.PESO) {
  const t = {};
  for (const [f, v] of Object.entries(Object.values(r.metafile.outputs)[0].inputs)) { const m = f.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/); const k = m ? m[1] : f; t[k] = (t[k] || 0) + v.bytesInOutput; }
  for (const [k, v] of Object.entries(t).sort((a, b) => b[1] - a[1]).slice(0, 14)) console.log(Math.round(v / 1024), "KB", k);
}
