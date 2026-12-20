/*
 * Corre só a leitura do folheto do Intermarché (lib/promosFolhetoGerar),
 * para testar à mão sem correr o cron-paginas-marca inteiro:
 *   node --import ./scripts/cron/carregador.mjs scripts/cron/promos-intermarche.mjs
 */
const { gerarPromosIntermarche } = await import("../../lib/promosFolhetoGerar.js");
const r = await gerarPromosIntermarche();
console.log(JSON.stringify(r, null, 1));
if (!r.ok) process.exit(1);
