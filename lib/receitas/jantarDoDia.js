import { receitas, receitaPorId, compativel, PREFS_PADRAO } from "./motor.js";
import { temFoto } from "./fotos.js";
import { diaLisboa } from "./jantarInicio.js";

/*
 * O jantar do Início: uma sugestão nova todos os dias.
 *
 * Percorre todos os pratos que servem a quase toda a gente (equipamento
 * normal, com fotografia, jantar a sério) antes de repetir. Depende só da
 * data: toda a gente vê o mesmo no mesmo dia, e o "amanhã" de hoje é o
 * "hoje" de amanhã. Sem base de dados e sem cron.
 *
 * Só para o servidor (getStaticProps) e os testes: importa o motor.
 */
const INICIO = Date.UTC(2026, 11, 1);
const DIA_MS = 86400000;
export const DESCANSO = 21; // dias que um prato espera até poder voltar

/* Dias com prato próprio, "mês-dia". Os outros saem da rotação. */
export const DATAS_FIXAS = {
  "12-24": "bacalhau-broa",      // Consoada
  "12-25": "lombo-assado",       // Natal
  "12-31": "salmao-forno",       // Passagem de ano
  "01-01": "frango-forno",       // Ano Novo
  "06-12": "sardinhas-assadas",  // véspera de Santo António
  "06-23": "carapaus-forno",     // véspera de São João
};
const SEXTA_SANTA = "bacalhau-gomes-sa";

/* Domingo de Páscoa (algoritmo de Meeus), em dias UTC. */
function pascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return Date.UTC(ano, Math.floor(n / 31) - 1, (n % 31) + 1);
}

const numero = (dia) => Math.max(0, Math.round((Date.parse(`${dia}T00:00:00Z`) - INICIO) / DIA_MS));
const diaDe = (n) => new Date(INICIO + n * DIA_MS).toISOString().slice(0, 10);

export const candidatos = () => receitas()
  .filter((r) => r.tipo === "prato" && r.tempoMin >= 20 && temFoto(r.id) && compativel(r, PREFS_PADRAO))
  .map((r) => r.id).sort();

/** O prato fixo de um dia, ou null. */
export function fixoDe(dia, ids = candidatos()) {
  const sexta = new Date(pascoa(Number(dia.slice(0, 4))) - 2 * DIA_MS).toISOString().slice(0, 10);
  const id = dia === sexta ? SEXTA_SANTA : DATAS_FIXAS[dia.slice(5)];
  return id && ids.includes(id) ? id : null;
}

function aleatorio(semente) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sequencia(ate, ids) {
  const seq = [];
  const fixos = Array.from({ length: ate + DESCANSO + 1 }, (_, n) => fixoDe(diaDe(n), ids));
  let baralho = [];
  let volta = 0;
  const baralhar = () => {
    const rnd = aleatorio(7919 * ++volta);
    return ids.map((id) => [rnd(), id]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  };
  for (let n = 0; n < ate; n++) {
    let id = fixos[n];
    if (id) baralho = baralho.filter((x) => x !== id);
    else {
      const ocupados = new Set([...seq.slice(-DESCANSO), ...fixos.slice(n + 1, n + 1 + DESCANSO)].filter(Boolean));
      if (!baralho.some((x) => !ocupados.has(x))) {
        const novo = baralhar();
        baralho = [...baralho, ...novo.filter((x) => !baralho.includes(x))];
      }
      const ontem = receitaPorId(seq[n - 1]);
      const livres = baralho.filter((x) => !ocupados.has(x));
      const amanha = receitaPorId(fixos[n + 1]); // só se amanhã for um dia especial
      const difere = (campo) => (x) => [ontem, amanha].every((r) => !r || receitaPorId(x)[campo] !== r[campo]);
      id = livres.find((x) => difere("proteina")(x) && difere("base")(x)) || livres.find(difere("proteina")) || livres[0] || baralho[0];
      baralho = baralho.filter((x) => x !== id);
    }
    seq.push(id);
  }
  return seq;
}

/** Os jantares de `quantos` dias a partir de `dia`: [{ dia, id, nome, tempo }]. */
export function proximosJantares({ dia = diaLisboa(), quantos = 14 } = {}) {
  const ids = candidatos();
  if (!ids.length) return [];
  const de = numero(dia);
  return sequencia(de + quantos, ids).slice(de).map((id, i) => {
    const r = receitaPorId(id);
    return { dia: diaDe(de + i), id, nome: r.nome, tempo: r.tempoMin };
  });
}
