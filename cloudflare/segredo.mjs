// Lê do Supabase o segredo interno e escreve-o em JSON para o `wrangler deploy --secrets-file`.
const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/segredo_interno`, {
  method: "POST", headers: { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`, "content-type": "application/json" }, body: "{}",
});
const s = r.ok ? await r.json() : null;
if (typeof s !== "string" || s.length < 32) { console.error(`segredo_interno: HTTP ${r.status}`); process.exit(1); }
if (process.env.GITHUB_ACTIONS) console.error(`::add-mask::${s}`);
process.stdout.write(JSON.stringify({ API_SEGREDO: s }));
