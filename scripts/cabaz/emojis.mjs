// Desenho de cada artigo no vídeo do cabaz. A primeira regra que bate com o
// nome ganha. `cor` é a cor dominante do desenho: o vídeo evita fundos iguais.
const PAPAIA = `<svg viewBox="22 4 156 192" width="1.1em" height="1.1em" style="display:block"><g transform="rotate(28 100 100)"><path d="M100 8C132 8 138 50 154 92C174 148 142 194 100 194C58 194 26 148 46 92C62 50 68 8 100 8Z" fill="#5f9e3a"/><path d="M100 20C125 20 130 56 144 96C161 144 134 183 100 183C66 183 39 144 56 96C70 56 75 20 100 20Z" fill="#ff9a3c"/><path d="M100 78C118 78 124 104 126 126C128 152 116 164 100 164C84 164 72 152 74 126C76 104 82 78 100 78Z" fill="#e8702a"/>${[[100, 94], [90, 108], [110, 108], [84, 124], [100, 120], [116, 124], [88, 140], [104, 137], [115, 143], [98, 153]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6.5" fill="#22211f"/><circle cx="${x - 2}" cy="${y - 2}" r="1.8" fill="#fff" opacity=".7"/>`).join("")}</g></svg>`;

const REGRAS = [
  [/papaia/, PAPAIA, "laranja"],
  [/polpa de tomate/, "🥫", "vermelho"], [/br[oó]colo/, "🥦", "verde"], [/cogumelo/, "🍄‍🟫", "castanho"],
  [/couve-flor/, "🥦", "branco", "grayscale(1) brightness(1.7)"], [/couve|alface/, "🥬", "verde"],
  [/pimento vermelho/, "🫑", "vermelho", "url(#vermelho)"], [/pimento/, "🫑", "verde"],
  [/morango/, "🍓", "vermelho"], [/melancia/, "🍉", "vermelho"], [/mel[aã]o/, "🍈", "verde"],
  [/salsa$|coentros|hortel/, "🌿", "verde"], [/sumo|n[eé]ctar/, "🧃", "laranja"],
  [/laranja|clementina/, "🍊", "laranja"], [/ma[cç][aã]/, "🍎", "vermelho"], [/pera/, "🍐", "verde"],
  [/banana/, "🍌", "amarelo"], [/cenoura/, "🥕", "laranja"], [/tomate/, "🍅", "vermelho"],
  [/cebola/, "🧅", "castanho"], [/alho franc[eê]s/, "🥬", "verde"], [/alho/, "🧄", "branco"],
  [/batata-doce/, "🍠", "roxo"], [/batata/, "🥔", "castanho"], [/pepino|curgete/, "🥒", "verde"],
  [/beringela/, "🍆", "roxo"], [/kiwi/, "🥝", "verde"], [/abacate/, "🥑", "verde"], [/beterraba/, "🫜", "roxo"],
  [/manga/, "🥭", "laranja"], [/azeitona/, "🫒", "verde"], [/azeite|[oó]leo/, "🫒", "verde"],
  [/leite de coco/, "🥥", "castanho"], [/leite condensado/, "🥫", "vermelho"], [/leite/, "🥛", "branco"],
  [/ovo/, "🥚", "branco"], [/manteiga/, "🧈", "amarelo"], [/caf[eé]/, "☕", "castanho"],
  [/p[aã]o de forma/, "🍞", "castanho"], [/p[aã]o|carca[cç]a/, "🥖", "castanho"], [/broa/, "🍞", "castanho"],
  [/queijo|requeij/, "🧀", "amarelo"], [/fiambre|entremeada|peito de peru/, "🥓", "vermelho"],
  [/iogurte/, "🥣", "branco"], [/granola|aveia/, "🥣", "branco"], [/a[cç][uú]car|farinha/, "🥄", "branco"],
  [/marmelada/, "🍯", "amarelo"], [/^mel$/, "🍯", "amarelo"], [/past[eé]is de nata/, "🥧", "amarelo"],
  [/arroz/, "🍚", "branco"], [/massa|esparguete|aletria/, "🍝", "vermelho"], [/milho/, "🌽", "amarelo"],
  [/feij|gr[aã]o|lentilha/, "🫘", "castanho"], [/atum|sardinha|cavala/, "🐟", "azul"],
  [/bacalhau|dourada|pescada|peixe|salm[aã]o|douradinho/, "🐟", "azul"], [/lula/, "🦑", "vermelho"],
  [/pur[eé]/, "🥔", "castanho"], [/asas|frango/, "🍗", "castanho"], [/hamb[uú]rguer/, "🍔", "castanho"],
  [/costeleta|lombo|entrecosto|carne/, "🥩", "vermelho"], [/pizza/, "🍕", "laranja"],
  [/papel higi|rolo de cozinha|guardanapo|toalhita/, "🧻", "branco"], [/detergente|lix[ií]via|gel|champ|desodor/, "🧴", "branco"],
  [/sacos do lixo/, "🗑️", "branco"], [/pel[ií]cula/, "🧻", "branco"], [/escova de dentes/, "🪥", "azul"],
  [/salsicha/, "🌭", "vermelho"], [/amendoim|amendoins/, "🥜", "castanho"], [/gelado/, "🍦", "branco"], [/[aá]gua/, "💧", "azul"],
];

export function desenhoArtigo(q) {
  const r = REGRAS.find(([re]) => re.test(String(q).toLowerCase()));
  return r ? { desenho: r[1], cor: r[2], filtro: r[3] || "" } : { desenho: "🛒", cor: "", filtro: "" };
}

const FUNDOS = [["#f0386b", "vermelho"], ["#6b3df5", "roxo"], ["#ff7a1a", "laranja"], ["#1f6bff", "azul"], ["#00a894", "verde"], ["#ffc531", "amarelo"]];
const PERTO = { vermelho: ["vermelho", "laranja"], laranja: ["laranja", "amarelo", "vermelho"], amarelo: ["amarelo", "laranja"], verde: ["verde"], roxo: ["roxo"], azul: ["azul"], castanho: ["laranja"], branco: ["amarelo"] };
// Um fundo por artigo: nunca igual ao anterior nem da cor do próprio desenho.
export function fundosArtigos(cores) {
  let i = -1;
  return cores.map((cor) => {
    const anterior = i;
    do { i = (i + 1) % FUNDOS.length; } while ((PERTO[cor] || []).includes(FUNDOS[i][1]) || i === anterior);
    return FUNDOS[i][0];
  });
}
