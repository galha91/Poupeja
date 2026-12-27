/*
 * Uma lista escrita noutro lado (mensagem do WhatsApp, notas do telemóvel)
 * passa a artigos: { nome, qty, kg }. Só lê texto, nada sai do telemóvel.
 *
 * Tira o que o WhatsApp junta ao copiar várias mensagens (data, hora e nome),
 * marcadores, números de ordem e emojis. O ecrã mostra o resultado antes de
 * juntar, por isso uma linha mal lida tira-se ali.
 */
import { limitarQty, adicionar, semAcentos } from "./listaCompras.js";
import { limitarKg, QUANTIDADE_PADRAO } from "./quantidadeFresca.js";
import { tipoHabitual, eGenerico } from "./comparacao.js";

export const MAX_COLADOS = 60;
const MAX_TEXTO = 8000;
const MAX_NOME = 50;
const MAX_PALAVRAS = 7;

// «[27/12/26, 10:33:10] Ana: » e «27/12/26, 10:33 - Ana: »
const WHATSAPP = /^\[?\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4},?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?m\.?)?\]?\s*(?:[-–]\s*)?(?:[^:]{1,40}:\s*)?/i;
const SOLTAS = /^(ol[aá]|oi|bom dia|boa tarde|boa noite|obrigad[oa]|ok|lista|lista de compras|compras|falta|faltam|n[aã]o te esque[cç]as|<.*>|.*ficheiro n[aã]o revelado.*|.*mensagem (foi )?apagada.*)[\s!.,:]*$/i;
const EXTENSO = { um: 1, uma: 1, dois: 2, duas: 2, "três": 3, tres: 3, quatro: 4, cinco: 5, seis: 6 };
const NUM = "(\\d+(?:[.,]\\d+)?|um|uma|dois|duas|três|tres|quatro|cinco|seis)";
const EMB = "(?:pacotes?|embalagens|embalagem|emb\\.?|garraf(?:a|as|ão|ões)|latas?|frascos?|caixas?|sacos?|unidades?|un\\.?|litros?|lt?|packs?)";
const PESO = "(kg|kgs|quilos?|kilos?|gr?|gramas?)";
const numero = (t) => EXTENSO[String(t).toLowerCase()] ?? Number(String(t).replace(",", "."));
const emKg = (n, u) => limitarKg(/^g/i.test(u) ? n / 1000 : n);
const FIM = "(?![\\p{L}\\d])";
const re = (s) => new RegExp(s, "iu");

/* «2x leite», «500 g de carne», «ovos (12)» → { nome, qty, kg } */
export function lerArtigo(linha) {
  let t = String(linha || "").trim();
  let qty = 1, kg = null, m;
  if ((m = t.match(re(`^(?:(meia)|${NUM})\\s*d[uú]zias?\\s+(?:de\\s+)?(.+)$`)))) { t = m[3]; qty = m[1] ? 1 : numero(m[2]); }
  else if ((m = t.match(re(`^(meio)\\s+(?:quilo|kilo|kg)\\s+(?:de\\s+)?(.+)$`)))) { t = m[2]; kg = 0.5; }
  else if ((m = t.match(re(`^${NUM}\\s*${PESO}${FIM}\\.?\\s*(?:de\\s+)?(.+)$`)))) { kg = emKg(numero(m[1]), m[2]); t = m[3]; }
  else if ((m = t.match(re(`^(.+?)[\\s:(-]+${NUM}\\s*${PESO}\\)?$`)))) { t = m[1]; kg = emKg(numero(m[2]), m[3]); }
  else {
    if ((m = t.match(re(`^${NUM}\\s*(?:[x×*]\\s*|\\s)(?:${EMB}${FIM}\\s*)?(?:de\\s+)?(.+)$`)))) { qty = numero(m[1]); t = m[2]; }
    else if ((m = t.match(re(`^(.+?)\\s*(?:[x×]\\s*(\\d{1,3})|(\\d{1,3})\\s*[x×]|\\((\\d{1,3})\\)|[:–-]\\s*(\\d{1,3})|\\s(\\d{1,3})(?:\\s*${EMB})?)$`)))) { t = m[1]; qty = Number(m[2] || m[3] || m[4] || m[5] || m[6]); }
    // Os ovos contam-se à dúzia, como no catálogo.
    if (/^ovos?$/i.test(t.trim())) qty = Math.ceil(qty / 12);
  }
  const nome = t.replace(/^[\s:(-]+|[\s:;,.(-]+$/g, "").replace(/\s+/g, " ");
  return { nome: nome.charAt(0).toUpperCase() + nome.slice(1), qty: limitarQty(Math.round(qty)), kg };
}

/*
 * O texto todo → { artigos: [{ nome, qty, kg }], ignoradas: n }.
 * catalogo: (nome) => artigo do catálogo ou null (para o singular e o plural).
 */
export function lerListaColada(texto, catalogo = () => null) {
  const artigos = [];
  let ignoradas = 0;
  const conhecido = (n) => catalogo(n) || catalogo(`${n}s`) || catalogo(n.replace(/s$/i, "")) || null;
  for (const crua of String(texto || "").slice(0, MAX_TEXTO).replace(/[\u200e\u200f\u202a-\u202e]/g, "").split(/[\r\n;]+/)) {
    let linha = crua.trim().replace(WHATSAPP, "").trim();
    if (!linha) continue;
    // Já riscado, um link ou uma saudação: não são artigos.
    if (/^[-*•]?\s*\[x\]/i.test(linha) || /https?:\/\//i.test(linha) || SOLTAS.test(linha)) { ignoradas++; continue; }
    linha = linha.replace(/^lista(?: de compras)?\s*:\s*/i, "");
    linha = linha.replace(/[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\ufe0f\u200d]/gu, " ").replace(/^[\s\-–—*•·▪◦>✓✔☐□]+/, "").replace(/^\[\s?\]\s*/, "").replace(/^\d{1,2}[.)]\s+/, "").replace(/[*_~]+/g, "").trim();
    // «leite, pão e ovos»: a vírgula separa, menos em «1,5 kg».
    const partes = linha.split(/,(?!\d)|(?<!\d),/).map((p) => p.trim()).filter(Boolean);
    if (partes.length > 1) {
      const fim = partes[partes.length - 1];
      if (!conhecido(lerArtigo(fim).nome) && /\s+e\s+/i.test(fim)) partes.splice(-1, 1, ...fim.replace(/^e\s+/i, "").split(/\s+e\s+/i));
      else partes[partes.length - 1] = fim.replace(/^e\s+/i, "");
    }
    for (const p of partes) {
      const a = lerArtigo(p);
      const palavras = a.nome.split(" ").length;
      // Uma frase, um título («Talho:») ou só números: conversa, não artigo.
      if (!/\p{L}{2}/u.test(a.nome) || a.nome.length > MAX_NOME || palavras > MAX_PALAVRAS || /[:?!]$/.test(p)) { ignoradas++; continue; }
      if (artigos.length >= MAX_COLADOS) { ignoradas++; continue; }
      const c = conhecido(a.nome);
      const habitual = c ? null : tipoHabitual(a.nome);
      const nome = c?.nome || habitual || a.nome;
      const igual = artigos.find((x) => semAcentos(x.nome) === semAcentos(nome));
      if (igual) { igual.qty = limitarQty(igual.qty + a.qty); if (a.kg) igual.kg = limitarKg((igual.kg || 0) + a.kg); continue; }
      artigos.push({ nome, qty: a.qty, kg: a.kg, ...(habitual ? { palavra: a.nome } : {}), ...(!c && !habitual && eGenerico(a.nome) ? { geral: true } : {}) });
    }
  }
  return { artigos, ignoradas };
}

/* Junta os artigos lidos à lista, pela ordem em que foram escritos. */
export function juntarColados(itens, artigos, { doCatalogo = () => null } = {}) {
  let out = itens;
  for (const a of [...artigos].reverse()) {
    const existe = out.find((i) => !i.feito && semAcentos(i.nome) === semAcentos(a.nome));
    if (!existe) {
      const [novo, ...resto] = adicionar(out, a.nome, { doCatalogo });
      // Fruta ao kg sem peso escrito («3 bananas»): fica o peso habitual.
      const kg = a.kg || (novo.kg ? QUANTIDADE_PADRAO : null);
      out = [{ ...novo, qty: kg ? 1 : a.qty, ...(kg ? { kg } : {}) }, ...resto];
    } else {
      out = out.map((i) => (i !== existe ? i
        : existe.kg || a.kg ? { ...i, qty: 1, kg: limitarKg((existe.kg || 0) + (a.kg || QUANTIDADE_PADRAO)) }
        : { ...i, qty: limitarQty((i.qty || 1) + a.qty) }));
    }
  }
  return out;
}
