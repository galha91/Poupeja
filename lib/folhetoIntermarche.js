import { nomeBusca } from "./precosTalao.js"; // com .js: os testes correm em node sem bundler

/*
 * Promoções do folheto semanal do Intermarché — as contas, sem I/O.
 *
 * A loja online do Intermarché não aceita leitores automáticos, mas o
 * folheto em folhetos.intermarche.pt (iPaper) pode ser lido: o robots.txt
 * só fecha ficheiros técnicos (.js, .xml…). Cada página HTML do folheto
 * traz o texto de todas as páginas num campo "pageTexts". O texto vem
 * baralhado (o preço partido em pedaços), mas cada artigo embalado traz
 * uma linha certinha: "AZEITE … 0,75 L - 6,65€/L". Daí sai o preço:
 * 0,75 × 6,65 = 4,99, e só se aceita se os cêntimos aparecerem mesmo
 * impressos ao lado (",99 €"). Na dúvida, o artigo fica de fora: nunca
 * se inventa nem estima um preço.
 *
 * Ficam de fora os artigos ao peso sem embalagem (carne, fruta): o preço
 * ao kg vem demasiado partido para se ler com segurança.
 */

const MESES = { janeiro: 1, fevereiro: 2, marco: 3, "março": 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
const FATOR = { kg: 1, g: 0.001, l: 1, ml: 0.001, cl: 0.01 };
const pad = (n) => String(n).padStart(2, "0");

/* O texto de cada página do folheto, tirado do HTML do iPaper. */
export function textosDasPaginas(html) {
  const s = String(html || "");
  const i = s.indexOf('"pageTexts":');
  if (i < 0) return [];
  const inicio = s.indexOf("[", i);
  if (inicio < 0) return [];
  // Percorre o array JSON respeitando aspas e escapes.
  let nivel = 0, emTexto = false, escape = false;
  for (let j = inicio; j < s.length; j++) {
    const c = s[j];
    if (emTexto) {
      if (escape) escape = false;
      else if (c === "\\") escape = true;
      else if (c === '"') emTexto = false;
    } else if (c === '"') emTexto = true;
    else if (c === "[") nivel++;
    else if (c === "]" && --nivel === 0) {
      try {
        const arr = JSON.parse(s.slice(inicio, j + 1));
        return Array.isArray(arr) ? arr.map((t) => (typeof t === "string" ? t : "")) : [];
      } catch {
        return [];
      }
    }
  }
  return [];
}

/*
 * Validade a partir do endereço:
 * ".../2026/dezembro/semana-51/folheto-semanal-super-17-a-24-dezembro/"
 * → { de: "2026-12-17", ate: "2026-12-24" }. Também "28-dezembro-a-3-janeiro".
 */
export function validadeDoUrl(url) {
  const m = String(url || "").match(/\/(\d{4})\/[a-zç]+\/semana-\d+\/[a-z-]*?-(\d{1,2})(?:-([a-zç]+))?-a-(\d{1,2})-([a-zç]+)\/?$/i);
  if (!m) return null;
  const [, ano, d1, mes1, d2, mes2] = m;
  const m2 = MESES[mes2.toLowerCase()];
  const m1 = mes1 ? MESES[mes1.toLowerCase()] : m2;
  if (!m1 || !m2) return null;
  const a1 = Number(ano);
  const a2 = m2 < m1 ? a1 + 1 : a1;
  return { de: `${a1}-${pad(m1)}-${pad(d1)}`, ate: `${a2}-${pad(m2)}-${pad(d2)}` };
}

// "<NOME> [24 x ]0,75 L - [T.P. ]6,65€/L"
const LINHA = /([^€%*]{4,140}?)\s(?:(\d{1,2})\s?x\s?)?(\d+(?:,\d+)?)\s?(kg|g|L|ml|cl)\s?-\s?(?:T\.P\.\s?)?(\d+,\d{2})€\/(L|kg)\b/g;
const LIXO_INICIAL = /^(?:[\s*%/.,:;+-]|AQUI POUPA|PREÇO DE \d+ A \d+ DE [A-ZÇ]+|\/?Unid\.?|\/?Pack|€|\d+(?:[.,]\d+)?|FICA A|ESPECIAL|E\b)+/i;

function limparNome(bruto) {
  let n = String(bruto).replace(/\s+/g, " ").trim();
  // O nome começa na primeira palavra em maiúsculas com 3+ letras.
  const m = n.match(/[A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ’'&-]{2,}(?:\s|$)/);
  if (m) n = n.slice(m.index);
  n = n.replace(LIXO_INICIAL, "").replace(/\s*(Pack|Emb\.):?$/i, "").trim();
  return n;
}

/*
 * Artigos com preço lido com segurança numa página de texto do folheto.
 * Devolve [{ nome, nome_busca, preco, preco_unidade, unidade, quantidade }].
 */
export function promosDoTexto(texto) {
  const t = String(texto || "").replace(/\s+/g, " ");
  const out = [];
  for (const m of t.matchAll(LINHA)) {
    const [, brutoNome, mult, qtd, un, pu, base] = m;
    const nome = limparNome(brutoNome);
    if (nome.length < 4 || !/[A-ZÁÉÍÓÚÇ]{3}/.test(nome)) continue;
    const n = mult ? Number(mult) : 1;
    const quantidade = Number(qtd.replace(",", ".")) * FATOR[un.toLowerCase()] * n;
    const precoUnidade = Number(pu.replace(",", "."));
    if (!(quantidade > 0 && precoUnidade > 0)) continue;
    const calculado = quantidade * precoUnidade;
    if (!(calculado >= 0.2 && calculado < 300)) continue;

    // Os cêntimos têm de estar impressos antes da linha (",99 €").
    const antes = t.slice(Math.max(0, m.index - 180), m.index).replace(/\s+/g, "");
    const centimos = [...antes.matchAll(/,(\d{2})€/g)].map((x) => Number(x[1]));
    // 0,75 × 6,65 = 4,9875: o preço impresso é 4,99 (o €/L também foi arredondado).
    const base0 = Math.floor(calculado);
    const candidatos = centimos
      .flatMap((c) => [base0 - 1, base0, base0 + 1].map((i) => Math.round((i + c / 100) * 100) / 100))
      .filter((p) => p > 0 && Math.abs(p - calculado) <= 0.03);
    if (!candidatos.length) continue;
    const preco = candidatos.sort((a, b) => Math.abs(a - calculado) - Math.abs(b - calculado))[0];

    out.push({
      nome: nome.slice(0, 120),
      nome_busca: nomeBusca(nome).slice(0, 200),
      preco,
      preco_unidade: precoUnidade,
      unidade: base.toLowerCase() === "l" ? "l" : "kg",
      quantidade: `${n > 1 ? `${n} x ` : ""}${qtd} ${un}`,
    });
  }
  return out;
}

/* Todas as promoções de um folheto, sem repetidos (mesmo artigo e preço). */
export function promosDoFolheto(textos) {
  const vistos = new Set();
  const out = [];
  for (const pagina of textos || []) {
    for (const p of promosDoTexto(pagina)) {
      const k = `${p.nome_busca}|${p.preco}`;
      if (vistos.has(k)) continue;
      vistos.add(k);
      out.push(p);
    }
  }
  return out;
}
