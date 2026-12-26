/*
 * Só supermercados: as lojas de conveniência (My Auchan e outras) têm preços diferentes.
 * Lista dos supermercados das cadeias comparadas, com a posição, a partir do
 * OpenStreetMap (© colaboradores do OpenStreetMap, ODbL). Corre no GitHub
 * (.github/workflows/supermercados.yml) e grava data/supermercados.json, que
 * /api/lojas-perto lê: sem pedidos a serviços de fora por cada visita.
 */
import { writeFileSync } from "node:fs";
import { cadeiaDe } from "../../lib/rota.js";

const SERVIDORES = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
const PEDIDO = `[out:json][timeout:180];area["ISO3166-1"="PT"][admin_level=2]->.pt;
nwr(area.pt)[shop~"^(supermarket|department_store)$"][~"^(name|brand|operator)$"~"continente|pingo ?doce|auchan|lidl|aldi|apol[oó]nia|corte ingl",i];
out tags center;`;

async function pedir() {
  for (let volta = 0; volta < 3; volta++) {
    for (const s of SERVIDORES) {
      try {
        const r = await fetch(s, { method: "POST", body: new URLSearchParams({ data: PEDIDO }), headers: { "User-Agent": "PoupeJa/1.0 (https://xn--poupej-uta.com)" }, signal: AbortSignal.timeout(200000) });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const j = await r.json();
        if (j.elements?.length) return j.elements;
        throw new Error(`sem lojas ${j.remark || ""}`);
      } catch (e) { console.warn(s, e.message); }
    }
    await new Promise((r) => setTimeout(r, 30000));
  }
  throw new Error("Nenhum servidor respondeu.");
}

const lojas = (await pedir()).map((e) => {
  const t = e.tags || {}, lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon;
  const cadeia = cadeiaDe(t);
  if (!cadeia || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return [cadeia, t.name || t.brand, Math.round(lat * 1e4) / 1e4, Math.round(lon * 1e4) / 1e4];
}).filter(Boolean).sort((a, b) => a[0].localeCompare(b[0]) || a[2] - b[2] || a[3] - b[3]);

const conta = {};
for (const [c] of lojas) conta[c] = (conta[c] || 0) + 1;
console.log(lojas.length, conta);
// Uma resposta incompleta não substitui a lista boa.
const MINIMO = { continente: 150, "pingo-doce": 250, auchan: 15, lidl: 150, aldi: 60 };
for (const [c, n] of Object.entries(MINIMO)) if (!(conta[c] >= n)) throw new Error(`Poucas lojas ${c}: ${conta[c] || 0}`);
writeFileSync(new URL("../../data/supermercados.json", import.meta.url), `[\n${lojas.map((l) => JSON.stringify(l)).join(",\n")}\n]\n`);
