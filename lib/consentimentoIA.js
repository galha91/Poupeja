/*
 * Autorização para enviar conteúdo a serviços de IA de terceiros. Pedida uma
 * vez por finalidade, ANTES do primeiro envio (RGPD e regra 5.1.2(i) da App
 * Store), e retirada em Definições → Privacidade. Fica só neste dispositivo.
 *
 * Mudou quem recebe os dados ou para quê? Atualizar FINALIDADES e subir a
 * VERSAO: a autorização antiga deixa de contar e volta-se a perguntar.
 */
const CHAVE = "poupeja_consentimento_ia";
export const VERSAO = 1;

export const FINALIDADES = {
  talao: {
    nome: "Ler talões com IA",
    titulo: "Ler este talão com IA?",
    envia: "A fotografia do talão, tal como está. Se tiver o teu nome ou NIF, também vão na imagem.",
    recebe: "Anthropic (empresa de IA).",
    para: "Preencher a loja, a data e o valor poupado. A loja, os artigos, os preços e a data entram na comparação de preços para todos, sem ligação a ti.",
    recusar: "Escrever à mão",
  },
  receita: {
    nome: "Importar receitas com IA",
    titulo: "Ler esta receita com IA?",
    envia: "O link e o conteúdo da publicação, o texto ou a fotografia que escolheres.",
    recebe: "Google (Gemini) e Anthropic. A fala de um vídeo pode ser transcrita pela Cloudflare.",
    para: "Tirar os ingredientes e as quantidades. A Google pode usar o que recebe para melhorar os seus modelos: não envies fotografias com dados pessoais.",
    recusar: "Agora não",
  },
};

function ler() {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE) || "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}

export function temConsentimentoIA(finalidade) {
  return Object.hasOwn(FINALIDADES, finalidade) && ler()[finalidade]?.versao === VERSAO;
}

export function definirConsentimentoIA(finalidade, aceita) {
  if (!Object.hasOwn(FINALIDADES, finalidade)) return;
  const atual = ler();
  if (aceita) atual[finalidade] = { versao: VERSAO, em: new Date().toISOString() };
  else delete atual[finalidade];
  try { localStorage.setItem(CHAVE, JSON.stringify(atual)); } catch {}
}
