// Teste único: as páginas de produto do Continente (permitidas pelo robots.txt)
// respondem ao robô identificado do PoupeJá? Não escreve em lado nenhum.
// Para à primeira recusa.
const UA = "PoupeJaBot/1.0 (+https://xn--poupej-uta.com/fontes)";
const P = [
  ["6.72", "leite-meio-gordo-sem-lactose-agros-8163556"],
  ["14.99", "arroz-basmati-extra-longo-daawat-8984719"],
  ["21.99", "azeite-virgem-extra-dop-porca-de-murca-7749224"],
  ["10.99", "detergente-maquina-roupa-liquido-crystal-water-gama-8802465"],
  ["31.99", "capsulas-de-cafe-qalidus-int-10-delta-q-8082167"],
];
let ok = 0;
for (const [antes, slug] of P) {
  const t = Date.now();
  let r, h;
  try {
    r = await fetch(`https://www.continente.pt/produto/${slug}.html`, { headers: { "User-Agent": UA, "Accept-Language": "pt-PT,pt;q=0.9", Accept: "text/html" }, signal: AbortSignal.timeout(20000) });
    h = await r.text();
  } catch (e) { console.log(`${slug}: ERRO ${e.message} ${e.cause?.code || ""}`); break; }
  console.log(`\n${slug}: HTTP ${r.status} ${h.length} bytes ${Date.now() - t} ms server=${r.headers.get("server")} final=${r.url}`);
  if (!r.ok) { console.log(h.replace(/\s+/g, " ").slice(0, 600)); break; }
  const ld = [...h.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1].replace(/\s+/g, " ").trim());
  console.log(`preço a 22/12: ${antes}`);
  ld.forEach((x) => console.log("LD", x.slice(0, 1200)));
  for (const re of [/data-product-(?:detail|tile)-impression="[^"]{0,700}/, /pwc-tile--price-secondary[\s\S]{0,300}/, /ct-pdp--unit[\s\S]{0,200}/, /ct-price-formatted[\s\S]{0,100}/]) console.log("HTML", (h.match(re)?.[0] || `sem ${re}`).replace(/\s+/g, " "));
  if (ld.some((x) => /"price"/.test(x)) || /ct-price-formatted/.test(h)) ok++;
  await new Promise((f) => setTimeout(f, 3000));
}
console.log(`\nRESULTADO: ${ok} de ${P.length} páginas com preço`);
process.exit(ok === P.length ? 0 : 1);
