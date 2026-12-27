import { useState, useEffect, useMemo } from "react";
import { RefreshCw, Bell, BellRing, Check, Share2 } from "lucide-react";
import LogoLoja from "./LogoLoja";
import ConviteInstalar from "./ConviteInstalar";
import { useDeslocacao, BotaoCombustivel } from "./DeslocacaoLista";
import LogoMini from "./LogoMini";
import SeloPreco from "./SeloPreco";
import { seloDaLinha } from "./lib/seloLista";
import ValorVivo from "./ValorVivo";
import CorridaLojas from "./CorridaLojas";
import { NotaCobertura } from "./Cobertura";
import { eur } from "./lib/formato";
import { detalheQuantidade } from "./lib/quantidadeFresca";
import { evento } from "./lib/analytics";
import { registarMarcoConvidado } from "./lib/convidado";
import { melhoresPorLoja, custoPorLoja, alternativas, exemplosGenerico, textoReferencia, emPromocao } from "./lib/comparacao";
import { otimizarCabaz, custoForaDaComparacao } from "./lib/cabaz";
import { NA_CONTA, nomeCadeia, juntarNomes, TEXTO_COBERTURA } from "./lib/cobertura";
import { resumoAtual, avaliarVigia } from "./lib/alertas";
import { registarEscolha, chaveLista, lerRegistos, somarPeriodos } from "./lib/poupancaListas";
import { lerAlertas, vigiar, deixarDeVigiar, criarAlertaEmail, juntarEmailAoAlerta, lerEmail, criarAlertasPush } from "./AlertasPreco";
import { estadoPush, ativarPush, temConta } from "./lib/push";
import { partilharResultadoLista } from "./lib/partilhar";

/*
 * Resultado da lista otimizada — carregado só quando se compara.
 *
 * As contas são de lib/cabaz: a loja única mais barata, a melhor divisão
 * por 2 lojas, o que não tem preço. Escolher onde comprar regista a
 * poupança estimada (lib/poupancaListas); o sino vigia o preço do artigo.
 */

// As comparadas e as que só têm talões (o Mercadona entra quando há talão recente).
const LOJAS = NA_CONTA.map((c) => c.id);
// Com sortido completo: faltar numa destas é notícia; faltar no Lidl (só promoções) não.
const MAX_ARTIGOS = 25;
const EM_PARALELO = 3;

const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const quando = (iso) => {
  try { return new Date(iso).toLocaleString("pt-PT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); } catch { return ""; }
};

/* O melhor de hoje para um artigo, no formato dos alertas. */
function atualDe(dados) {
  if (!dados?.produtos?.length) return null;
  const { modo, ranking } = melhoresPorLoja(dados);
  const p = ranking[0];
  if (!p) return null;
  return { ...resumoAtual(p, modo), modo, unidade: modo === "embalagem" ? "embalagem" : p.nomeUnidade || p.unidade };
}

export default function ResultadoLista({ linhas: linhasOrig, nota = true, onAtualizar, onResumo, onEscolher, onCriarConta = null, moldura = true, depoisDaAcao = null }) {
  // Produto escolhido à mão por artigo (id do artigo → { loja, id, nome }).
  // Começa no que vem guardado na lista e muda aqui sem voltar a pesquisar.
  const [escolhas, setEscolhas] = useState(() => Object.fromEntries(
    linhasOrig.filter((l) => l.item.escolha).map((l) => [String(l.item.id), l.item.escolha])));
  const [aEscolher, setAEscolher] = useState(null);
  useEffect(() => {
    setEscolhas(Object.fromEntries(linhasOrig.filter((l) => l.item.escolha).map((l) => [String(l.item.id), l.item.escolha])));
  }, [linhasOrig]);
  const linhas = useMemo(() => linhasOrig.map((l) => {
    const esc = escolhas[String(l.item.id)] || null;
    if (!l.dados || (esc || null) === (l.item.escolha || null)) return l;
    return { ...l, ...custoPorLoja(l.dados, l.item.qty || 1, esc, { kg: l.item.kg }), item: { ...l.item, escolha: esc || undefined } };
  }), [linhasOrig, escolhas]);
  function escolherProduto(l, p) {
    const esc = p ? { loja: p.loja, id: String(p.id), nome: p.nome } : null;
    setEscolhas((e) => { const n = { ...e }; if (esc) n[String(l.item.id)] = esc; else delete n[String(l.item.id)]; return n; });
    setAEscolher(null);
    onEscolher?.(l.item.id, esc);
    evento("lista_escolher_produto", { loja: p?.loja || "mais-barato" });
  }
  const [escolha, setEscolha] = useState(null);
  const [partilhado, setPartilhado] = useState("");
  const [alertas, setAlertas] = useState([]);
  const [avisoVigiar, setAvisoVigiar] = useState("");
  const [pedirContaVigia, setPedirContaVigia] = useState(false);
  // Vigiar sem notificações: oferece o aviso por email (sem conta).
  const [convidadoVigia, setConvidadoVigia] = useState(false); // sem conta: oferecer o aviso no telemóvel
  const [vigiaEmail, setVigiaEmail] = useState(null); // { q, valor, unidade, modo, promo, nome }
  useEffect(() => { setAlertas(lerAlertas()); }, []);
  // Ao atualizar chegam linhas novas: a escolha anterior deixa de valer.
  useEffect(() => { setEscolha(null); }, [linhas]);

  const r = useMemo(() => otimizarCabaz(
    linhas.map((l) => ({
      id: String(l.item.id),
      nome: l.item.nome,
      custos: Object.fromEntries(Object.entries(l.custos).map(([loja, v]) => [loja, v.custo])),
    })),
    LOJAS,
  ), [linhas]);

  // ── Resultado ──
  const { unica, porLoja, divisao, comparaveis } = r;
  // Quantos artigos da lista têm preço em cada loja (os sem preço em lado nenhum também contam na lista).
  const comPrecoEm = (loja) => linhas.filter((l) => l.custos[loja]).length;

  // O resumo vai para o bloco de baixo da lista e para o cartão do Início.
  useEffect(() => {
    onResumo?.(unica ? {
      loja: unica.loja, nome: nomeCadeia(unica.loja), total: Math.round((unica.total + custoForaDaComparacao(linhas, comparaveis, unica.loja)) * 100) / 100,
      poupanca: r.poupancaSegunda, artigos: comparaveis.length, com: comPrecoEm(unica.loja), de: linhas.length,
    } : null);
  }, [r]);
  const total = linhas.length;
  const guardados = linhas.filter((l) => l.guardado);
  const maisAntigo = guardados.map((l) => l.dados?.obtidoEm).filter(Boolean).sort()[0];
  const mostrarDivisao = divisao && divisao.poupancaExtra >= 0.1;
  // Lojas que não responderam a nenhum artigo (e não por falta de rede).
  const caladas = LOJAS.filter((s) => linhas.some((l) => l.dados?.lojas) &&
    linhas.every((l) => !l.dados?.lojas || l.dados.lojas.some((x) => x.id === s && !x.ok)));

  // Aviso dentro da app: artigos vigiados que desceram ou entraram em promoção.
  const desceram = linhas.filter((l) => {
    const a = alertas.find((x) => x.q === l.q && x.tipo === "vigiar");
    const atual = a && atualDe(l.dados);
    return atual && atual.unidade === a.unidade && avaliarVigia(a, atual).motivo;
  });

  function escolher(plano, loja = unica.loja, divisaoFeita = null) {
    // O mesmo número que está no ecrã: na mais barata, face à segunda; a dividir,
    // face a tudo na mais barata. Numa loja mais cara não se poupa nada.
    const valor = divisaoFeita || loja === maisBarata ? Math.max(0, Math.round(poupanca * 100) / 100) : 0;
    const lojasEscolha = divisaoFeita ? divisaoFeita.lojas : plano === "divisao" ? divisao.lojas : [loja];
    registarEscolha({ plano, lojas: lojasEscolha, valor, artigos: comparaveis.length, lista: chaveLista(linhas.map((l) => l.item.nome)) });
    registarMarcoConvidado("escolheu");
    evento("lista_escolha", { plano, lojas: lojasEscolha.join("+"), poupanca: valor });
    setEscolha({ plano, valor, semana: somarPeriodos(lerRegistos()).semana });
  }

  // Partilhar o resultado (WhatsApp, Mensagens…): a loja mais barata e a diferença.
  async function partilharResultado() {
    const r2 = await partilharResultadoLista({
      artigos: comparaveis.length, loja: nomeCadeia(unica.loja), total: unica.total,
      poupanca: r.poupancaSegunda, outraLoja: r.segunda ? nomeCadeia(r.segunda.loja) : "",
    });
    if (r2 === "copiado") { setPartilhado("Copiado ✓"); setTimeout(() => setPartilhado(""), 2500); }
  }

  async function alternarVigia(l) {
    const ativo = alertas.find((a) => a.q === l.q);
    if (ativo) {
      deixarDeVigiar(l.q);
      setAvisoVigiar("");
      setVigiaEmail(null);
      setPedirContaVigia(false);
    } else {
      const atual = atualDe(l.dados);
      if (!atual) return;
      registarMarcoConvidado("alerta");
      const novo = vigiar({ q: l.q, valor: atual.valor, unidade: atual.unidade, modo: atual.modo, promo: atual.promo });
      if (!novo) { setAvisoVigiar("Já tens 20 artigos a vigiar. Deixa de vigiar algum para juntar este."); return; }
      // Notificações só com conta (o aviso é personalizado). Pede-se a
      // autorização aqui, no momento em que faz sentido — nunca à entrada.
      let push = "sem-conta";
      if (await temConta()) {
        push = await estadoPush();
        if (push === "inativo") push = await ativarPush().catch(() => "inativo");
      }
      setPedirContaVigia(push === "sem-conta" && !!onCriarConta);
    setConvidadoVigia(push === "sem-conta");
      setVigiaEmail(push !== "ativo" ? { q: l.q, valor: atual.valor, unidade: atual.unidade, modo: atual.modo, promo: atual.promo, nome: l.item.nome } : null);
      setAvisoVigiar(push === "ativo"
        ? `A vigiar «${l.item.nome}». Mandamos uma notificação quando descer ou entrar em promoção.`
        : push === "sem-conta"
          ? `A vigiar «${l.item.nome}». Mostramos aqui quando descer; com conta, também te avisamos por notificação.`
          : `A vigiar «${l.item.nome}». Sem notificações ativas, mostramos aqui quando o preço descer.`);
    }
    setAlertas(lerAlertas());
  }

  /*
   * Vigiar a lista toda num toque. Entre convidados, quem liga o sino volta
   * ao fim de 7 dias muito mais vezes (30% contra 4%, out–dez 2026), mas
   * quase ninguém o encontrava artigo a artigo. Aqui fica ao lado da ação.
   */
  const vigiaveis = linhas.filter((l) => !alertas.some((a) => a.q === l.q) && atualDe(l.dados));
  async function vigiarTudo() {
    const feitos = [];
    for (const l of vigiaveis) {
      const atual = atualDe(l.dados);
      if (!vigiar({ q: l.q, valor: atual.valor, unidade: atual.unidade, modo: atual.modo, promo: atual.promo })) break;
      feitos.push({ q: l.q, valor: atual.valor, unidade: atual.unidade, modo: atual.modo, promo: atual.promo, nome: l.item.nome });
    }
    setAlertas(lerAlertas());
    if (!feitos.length) { setAvisoVigiar("Já tens 20 artigos a vigiar. Deixa de vigiar algum para juntar outros."); return; }
    registarMarcoConvidado("alerta");
    evento("lista_vigiar_tudo", { artigos: feitos.length });
    let push = "sem-conta";
    if (await temConta()) {
      push = await estadoPush();
      if (push === "inativo") push = await ativarPush().catch(() => "inativo");
    }
    const n = feitos.length === 1 ? `«${feitos[0].nome}»` : `${feitos.length} artigos`;
    setPedirContaVigia(push === "sem-conta" && !!onCriarConta);
    setConvidadoVigia(push === "sem-conta");
    setVigiaEmail(push !== "ativo" ? feitos.slice(0, MAX_EMAIL_LOTE) : null);
    setAvisoVigiar(push === "ativo"
      ? `A vigiar ${n}. Mandamos uma notificação quando algum descer ou entrar em promoção.`
      : `A vigiar ${n}. Queres que te avisemos quando algum descer?`);
  }

  const pequeno = { fontSize: 11.5, color: "var(--pj-text-faint)", lineHeight: 1.5 };
  const comparaveisLoja = porLoja.filter((t) => !t.emFalta.length);

  /*
   * Dividir à medida: cada artigo numa loja. Começa na melhor divisão (ou,
   * sem ela, no mais barato de cada artigo) e um toque muda um artigo de
   * loja. Compara-se com levar tudo na loja mais barata (o que lá faltar
   * conta pelo preço da divisão, para a conta ser justa).
   */
  const [atribManual, setAtribManual] = useState({});
  useEffect(() => { setAtribManual({}); }, [linhasOrig]);
  const dv = useMemo(() => {
    if (!unica || porLoja.length < 2) return null;
    const atrib = {};
    for (const l of linhas) {
      const id = String(l.item.id);
      const lojasCom = Object.keys(l.custos);
      if (!lojasCom.length) continue;
      const manual = atribManual[id];
      const auto = null;
      // Em empate (ou quase), fica na loja principal: não vale ir a outra por nada.
      const barata = lojasCom.sort((a, b) => (Math.abs(l.custos[a].custo - l.custos[b].custo) < 0.005
        ? (a === unica.loja ? -1 : b === unica.loja ? 1 : 0)
        : l.custos[a].custo - l.custos[b].custo))[0];
      atrib[id] = [manual, auto, barata].find((s) => s && l.custos[s]);
    }
    // Uma loja extra só vale a viagem se poupar pelo menos 0,50 € face à
    // principal; senão, os artigos dela (não escolhidos à mão) voltam.
    const ganho = {};
    for (const l of linhas) {
      const id = String(l.item.id), s = atrib[id];
      if (!s || s === unica.loja || atribManual[id] || !l.custos[unica.loja]) continue;
      ganho[s] = (ganho[s] || 0) + l.custos[unica.loja].custo - l.custos[s].custo;
    }
    for (const l of linhas) {
      const id = String(l.item.id), s = atrib[id];
      if (s && s !== unica.loja && !atribManual[id] && l.custos[unica.loja] && (ganho[s] || 0) < 0.5) atrib[id] = unica.loja;
    }
    // Todas as lojas onde ficou algum artigo, incluindo as que não têm a
    // lista toda (o Pingo Doce sem maracujá também conta para dividir).
    const usadas = new Set(Object.values(atrib));
    const ordem = [...porLoja.map((t) => t.loja), ...LOJAS.filter((s) => !porLoja.some((t) => t.loja === s))];
    const lojas = ordem.filter((s) => usadas.has(s));
    const cent = (n) => Math.round(n * 100);
    let total = 0, ref = 0;
    for (const l of linhas) {
      const s = atrib[String(l.item.id)];
      if (!s) continue;
      total += cent(l.custos[s].custo);
      ref += cent((l.custos[unica.loja] || l.custos[s]).custo);
    }
    // Quanto se pouparia levando cada artigo à loja mais barata dele (sem regra dos 0,50 €).
    let maximo = 0;
    for (const l of linhas) {
      const v = Object.values(l.custos).map((c) => c.custo);
      if (v.length && l.custos[unica.loja]) maximo += cent(l.custos[unica.loja].custo) - cent(Math.min(...v));
    }
    return { atrib, lojas, total: total / 100, ref: ref / 100, poupanca: (ref - total) / 100, maximo: maximo / 100 };
  }, [linhas, atribManual, unica, porLoja, mostrarDivisao, divisao]);
  const dividido = dv && dv.lojas.length > 1;

  const d = useDeslocacao({
    unica: dv ? { loja: unica.loja, total: dv.ref } : unica,
    divisao: dividido ? { lojas: dv.lojas, total: dv.total } : null,
    porLoja: comparaveisLoja,
  });

  // Com o combustível ligado, a ordem e o mais barato passam a ser os do total com carro.
  const lojasVistas = d.ligado
    ? [...porLoja].sort((a, b) => (d.porCadeia[a.loja]?.total ?? Infinity) - (d.porCadeia[b.loja]?.total ?? Infinity))
    : porLoja;
  const totalDe = (loja) => {
    const t = porLoja.find((x) => x.loja === loja);
    if (!t) return null;
    return d.ligado && d.porCadeia[loja] ? d.porCadeia[loja].total : t.total;
  };
  // Os totais por loja só somam os artigos que todas têm (regra de lib/cabaz).
  // O que se paga mesmo numa loja leva também os outros que ela tem.
  const aMaisDe = (loja) => custoForaDaComparacao(linhas, comparaveis, loja);
  const parcial = lojasVistas.some((t) => t.emFalta?.length) || linhas.some((l) => Object.keys(l.custos).length && !comparaveis.includes(String(l.item.id)));
  const maisBarata = lojasVistas[0]?.loja;
  const segundaVista = lojasVistas[1]?.loja;

  // O plano à vista: uma loja (a mais barata, por omissão) ou "divisao".
  // Tocar noutra loja mostra a lista nessa loja — a mais perto, a do costume.
  const [plano, setPlano] = useState(null);
  useEffect(() => { setPlano(null); }, [linhasOrig]);
  const atual = plano && (plano === "divisao" ? !!dv : porLoja.some((t) => t.loja === plano)) ? plano : maisBarata;
  const eDivisao = atual === "divisao";
  const carroDivisao = d.divisaoCarro && !d.divisaoCarro.faltam ? d.divisaoCarro : null;
  const totalAtual = eDivisao
    ? dv.total + (d.ligado ? (carroDivisao ? carroDivisao.combustivelExtra + (d.porCadeia[unica.loja]?.combustivel || 0) : (d.porCadeia[dv.lojas[0]]?.combustivel || 0)) : 0)
    : atual ? totalDe(atual) + aMaisDe(atual) : null;
  const totalMaisBarata = maisBarata ? totalDe(maisBarata) : null;
  // Na divisão, a poupança conta-se face a tudo na loja mais barata (com carro, se ligado).
  const poupanca = eDivisao
    ? (carroDivisao ? carroDivisao.saldo : dv.poupanca)
    : segundaVista && atual === maisBarata ? Math.max(0, totalDe(segundaVista) - totalDe(atual)) : 0;
  const aMais = !eDivisao && atual && totalMaisBarata != null ? totalDe(atual) - totalMaisBarata : 0;

  // A lista de compras do plano: em cada loja, o produto e o preço a pegar.
  const daDivisao = (l) => dv?.atrib[String(l.item.id)];
  const naoHa = eDivisao ? linhas.filter((l) => !daDivisao(l)) : linhas.filter((l) => !l.custos[atual]);
  // O que falta no plano à vista, para nunca parecer que o total é da lista inteira.
  const comPreco = total - naoHa.length;
  // Na caixa: as embalagens inteiras (a comparação é à mesma quantidade).
  const doPlano = linhas.map((l) => l.custos[eDivisao ? daDivisao(l) : atual]).filter(Boolean);
  const caixa = doPlano.reduce((t, c) => t + (c.caixa ?? c.custo), 0);
  const caixaDifere = Math.abs(caixa - doPlano.reduce((t, c) => t + c.custo, 0)) >= 0.05;
  // Lojas com algum preço, mas com artigos a menos para entrar na comparação.
  const deFora = LOJAS.filter((s) => comPrecoEm(s) > 0 && !porLoja.some((t) => t.loja === s));
  // Promoções na lista: os artigos que, no plano à vista, se levam em promoção.
  const emPromo = linhas.filter((l) => {
    const s = eDivisao ? daDivisao(l) : atual;
    return s && l.custos[s] && emPromocao(l.custos[s].produto);
  }).length;
  const porLojaDivisao = eDivisao ? dv.lojas.map((s) => {
    const its = linhas.filter((l) => daDivisao(l) === s);
    return { loja: s, n: its.length, total: its.reduce((a, l) => a + l.custos[s].custo, 0) };
  }) : [];

  const notas = [
    guardados.length > 0 && `${guardados.length === total ? "preços" : `${guardados.length} preços`} guardados${maisAntigo ? ` de ${quando(maisAntigo)}` : ""}`,
    linhas.some((l) => Object.values(l.custos).some((c) => c.produto?.vistoEm)) && "Continente: últimos preços conhecidos",
    caladas.length > 0 && `${juntarNomes(caladas)} não ${caladas.length > 1 ? "responderam" : "respondeu"}`,
  ].filter(Boolean);

  function LinhaArtigo({ l, loja }) {
    const c = l.custos[loja];
    const alerta = alertas.find((a) => a.q === l.q);
    const atualV = alerta?.tipo === "vigiar" ? atualDe(l.dados) : null;
    const aviso = atualV && atualV.unidade === alerta.unidade ? avaliarVigia(alerta, atualV) : null;
    const desceu = aviso && (aviso.motivo === "desceu" || aviso.motivo === "promo");
    const aberto = aEscolher === `${l.item.id}|${loja}`;
    const selo = seloDaLinha(l, loja);
    return (
      <div style={{ padding: "10px 0", borderTop: "1px solid var(--pj-subtle)" }}>
        <div className="flex items-center gap-2">
          <span className="flex-1 min-w-0">
            <span style={{ display: "block", fontSize: 16, fontWeight: 600, color: "var(--pj-text)" }}>
              {l.item.nome}{l.porPeso ? null : l.item.qty > 1 ? <span style={{ color: "var(--pj-text-faint)", fontWeight: 500 }}> ×{l.item.qty}</span> : null}
              {c?.escolhido && <span style={etiqueta}>a tua escolha</span>}
              {desceu ? <span style={etiqueta}>{aviso.motivo === "desceu" ? "desceu" : "promoção"}</span>
                : emPromocao(c.produto) && <span style={etiqueta}>promoção</span>}
            </span>
            <span style={{ display: "block", fontSize: 14, color: "var(--pj-text-muted)", marginTop: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {l.habitual && !c.escolhido ? `Contado como ${l.habitual.toLowerCase()} · ` : ""}{c.produto.vistoEm ? `Preço de ${c.produto.vistoEm.slice(8, 10)}/${c.produto.vistoEm.slice(5, 7)} · ` : ""}{c.produto.nome}{l.porPeso ? ` · ${detalheQuantidade(c.produto, l.referencia.qtd)}` : c.produto.quantidade && !c.produto.aoPeso ? ` · ${c.produto.quantidade}` : c.produto.aoPeso ? " · ao peso" : ""}
            </span>
            {selo && (
              <span style={{ display: "block", marginTop: 4, fontSize: 14, color: "var(--pj-text-muted)", lineHeight: 1.5 }}>
                <SeloPreco selo={selo} /> <span className="pj-num">30 dias: {eur(selo.min, 2)} a {eur(selo.max, 2)} €{selo.unidade ? `/${selo.unidade}` : ""}</span>
              </span>
            )}
          </span>
          <span style={{ textAlign: "right" }}>
            <span className="pj-num" style={{ display: "block", fontSize: 16, fontWeight: 700, color: "var(--pj-text)" }}>{eur(c.custo, 2)} €</span>
            {l.referencia && textoReferencia(l.referencia, l.porPeso ? 1 : l.item.qty || 1) && (
              <span style={{ display: "block", fontSize: 15, color: "var(--pj-text-muted)" }}>por {textoReferencia(l.referencia, l.porPeso ? 1 : l.item.qty || 1)}</span>
            )}
          </span>
          {l.dados && (
            <button onClick={() => setAEscolher(aberto ? null : `${l.item.id}|${loja}`)} aria-expanded={aberto} aria-label={`Trocar ${l.item.nome} por outro produto do ${nomeCadeia(loja)}`}
              className="pj-tap flex items-center justify-center flex-none"
              style={{ height: 44, padding: "0 12px", borderRadius: 13, border: 0, fontSize: 14, fontWeight: 600, background: aberto ? "var(--pj-text)" : "var(--pj-subtle)", color: aberto ? "var(--pj-card)" : "var(--pj-text)" }}>
              Trocar
            </button>
          )}
          {l.dados && !eDivisao && (
            <button onClick={() => alternarVigia(l)} aria-pressed={!!alerta} aria-label={alerta ? `Deixar de vigiar ${l.item.nome}` : `Avisar quando ${l.item.nome} descer de preço`}
              className="pj-tap flex items-center justify-center flex-none"
              style={{ width: 40, height: 44, borderRadius: 13, border: 0, background: alerta ? "var(--pj-brand-wash)" : "transparent", color: alerta ? "var(--pj-brand-ink)" : "var(--pj-text-faint)" }}>
              {alerta ? <BellRing size={19} /> : <Bell size={19} />}
            </button>
          )}
        </div>
        {eDivisao && Object.keys(l.custos).length > 1 && (
          // Em que loja comprar este artigo: um toque muda-o de lado.
          <div className="flex gap-1.5 flex-wrap" style={{ marginTop: 6 }} role="radiogroup" aria-label={`Onde comprar ${l.item.nome}`}>
            {[...porLoja.map((t) => t.loja), ...LOJAS.filter((s) => !porLoja.some((t) => t.loja === s))].filter((s) => l.custos[s]).map((s) => {
              const sel = s === loja;
              return (
                <button key={s} role="radio" aria-checked={sel} onClick={() => setAtribManual((m) => ({ ...m, [String(l.item.id)]: s }))}
                  className="pj-tap flex items-center gap-1.5"
                  style={{ minHeight: 44, padding: "0 12px 0 6px", borderRadius: 13, fontSize: 14, fontWeight: sel ? 700 : 500,
                    border: sel ? "1.5px solid var(--pj-brand)" : "1px solid var(--pj-border)", background: sel ? "var(--pj-brand-wash)" : "var(--pj-card)",
                    color: sel ? "var(--pj-brand-ink)" : "var(--pj-text-muted)" }}>
                  <LogoLoja loja={nomeCadeia(s)} size={28} radius={8} />
                  <span className="pj-num">{eur(l.custos[s].custo, 2)} €</span>
                </button>
              );
            })}
          </div>
        )}
        {aberto && <EscolherProduto dados={l.dados} loja={loja} atualId={c.produto.id} onEscolher={(p) => escolherProduto(l, p)} />}
      </div>
    );
  }

  return (
    <div style={moldura ? { borderRadius: 18, background: "var(--pj-card)", border: "1px solid var(--pj-border)", overflow: "hidden" } : { background: "var(--pj-card)" }}>
      {unica && maisBarata ? (
        <>
          {/* 1. A resposta: onde, quanto, quanto se poupa, e a ação. */}
          <div className="pj-claro" style={{ margin: 14, padding: 18, borderRadius: 24, background: "#084c39", color: "#fff" }}>
            <div className="flex items-center" style={{ gap: 10 }}>
              {(eDivisao && dividido ? dv.lojas.slice(0, 3) : [eDivisao ? unica.loja : atual]).map((s) => <LogoMini key={s} loja={nomeCadeia(s)} px={36} />)}
              <p style={{ fontSize: 16, lineHeight: 1.3, color: "#e3efe9" }}>
                {eDivisao ? (dividido ? "A dividir por " : "Divide à tua medida") : aMais > 0.005 ? "Tudo no " : "Mais barato no "}
                {(!eDivisao || dividido) && <strong style={{ color: "#fff" }}>{eDivisao ? juntarNomes(dv.lojas) : nomeCadeia(atual)}</strong>}
              </p>
            </div>
            <p className="font-display pj-num" style={{ fontSize: "clamp(42px, 13vw, 54px)", fontWeight: 600, lineHeight: 1.05, letterSpacing: "-0.03em", marginTop: 8, whiteSpace: "nowrap" }}>
              <span aria-hidden="true"><ValorVivo v={totalAtual} /> €</span><span className="sr-only" aria-live="polite">{eur(totalAtual, 2)} €</span>
            </p>
            <p style={{ fontSize: 15, lineHeight: 1.4, marginTop: 8, color: "#e3efe9" }}>
              {eDivisao
                ? (!dividido ? (dv.maximo >= 0.01
                    ? `Dividir só poupava ${eur(dv.maximo, 2)} €, por isso fica tudo no ${nomeCadeia(unica.loja)}. Toca noutra loja para mudar um artigo.`
                    : `Fica tudo mais barato no ${nomeCadeia(unica.loja)}. Toca noutra loja para mudar um artigo.`)
                  : poupanca >= 0.01 ? <><Poupa v={poupanca} /> face a tudo no {nomeCadeia(unica.loja)}{carroDivisao ? ", já com o carro" : ""}</>
                  : `Fica ${eur(-poupanca, 2)} € mais caro que tudo no ${nomeCadeia(unica.loja)}`)
                : aMais > 0.005 ? `+${eur(aMais, 2)} € que no ${nomeCadeia(maisBarata)}`
                : poupanca >= 0.01 ? <><Poupa v={poupanca} /> face ao {nomeCadeia(segundaVista)}{d.ligado ? ", já com o carro" : ""}</>
                : segundaVista ? `O mesmo preço no ${nomeCadeia(segundaVista)}` : "A única loja com estes preços"}
            </p>
            {comPreco < total && (
              <p style={{ fontSize: 15, lineHeight: 1.4, marginTop: 6, color: "#fff", fontWeight: 600 }}>
                {comPreco} de {total} artigos. Sem preço{eDivisao || naoHa.every((l) => !Object.keys(l.custos).length) ? "" : ` no ${nomeCadeia(atual)}`}: {naoHa.slice(0, 3).map((l) => l.item.nome).join(", ")}{naoHa.length > 3 ? ` e mais ${naoHa.length - 3}` : ""}.
              </p>
            )}
            {caixaDifere && (
              <p className="pj-num" style={{ fontSize: 15, lineHeight: 1.4, marginTop: 6, color: "#e3efe9" }}>
                Na caixa pagas cerca de {eur(caixa, 2)} €, com embalagens inteiras.
              </p>
            )}
            {!escolha ? (
              <button onClick={() => (eDivisao && dividido ? escolher("divisao", null, dv) : escolher("unica", eDivisao ? unica.loja : atual))} className="pj-tap press w-full"
                style={{ minHeight: 52, marginTop: 16, background: "var(--pj-acao)", color: "var(--pj-acao-texto)", border: 0, borderRadius: 16, padding: "8px 14px", fontSize: 17, fontWeight: 700, lineHeight: 1.25 }}>
                {eDivisao ? (dividido ? `Vou dividir por ${juntarNomes(dv.lojas)}` : `Vou comprar tudo no ${nomeCadeia(unica.loja)}`) : `Vou comprar no ${nomeCadeia(atual)}`}
              </button>
            ) : (
              <p role="status" className="flex items-start gap-2" style={{ fontSize: 15, marginTop: 14, lineHeight: 1.5 }}>
                <Check size={19} strokeWidth={2.6} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{escolha.valor >= 0.01 ? <>Poupança de <strong className="pj-num">{eur(escolha.valor, 2)} €</strong> registada.</> : "Escolha registada."} Esta semana: <strong className="pj-num">{eur(escolha.semana, 2)} €</strong>.</span>
              </p>
            )}
          </div>

          {escolha && <div style={{ padding: "0 14px 14px" }}>
            {escolha.valor >= 0.01 && onCriarConta && (
              // O momento certo: acabou de poupar. Guardar isto é o que a conta dá.
              <div style={{ marginTop: 12, padding: "12px 14px", borderRadius: 14, background: "var(--pj-brand-wash)" }}>
                <p style={{ fontSize: 15, fontWeight: 700, color: "var(--pj-text)", lineHeight: 1.35 }}>
                  Não percas esta poupança
                </p>
                <p style={{ fontSize: 15, color: "var(--pj-text-muted)", lineHeight: 1.4, marginTop: 2 }}>
                  Com conta guardamos a tua lista, o histórico do que poupas e avisamos-te no telemóvel quando algo baixar de preço. Grátis, sem cartão.
                </p>
                <button onClick={() => { evento("pedir_conta", { onde: "poupanca", valor: escolha.valor }); registarMarcoConvidado("pediu_conta"); onCriarConta(); }} className="pj-tap press"
                  style={{ marginTop: 10, padding: "10px 16px", borderRadius: 12, border: 0, background: "var(--pj-brand)", color: "#fff", fontSize: 15, fontWeight: 700 }}>
                  Criar conta grátis
                </button>
              </div>
            )}
            {/* Também no momento certo, mas no máximo 1x por semana e nunca por cima do pedido de conta (lib/conviteInstalar). */}
            {escolha && <ConviteInstalar valor={escolha.valor} convidado={!!onCriarConta} />}
          </div>}

          {/* 2. As lojas por ordem. Tocar numa mostra a lista lá. */}
          <div style={{ padding: "0 8px" }}>
            <CorridaLojas visiveis={4} soDiferenca={parcial} rotulo="Onde comprar" linhas={lojasVistas.map((t) => ({
              id: t.loja, nome: nomeCadeia(t.loja), valor: totalDe(t.loja), sufixo: "", ativo: atual === t.loja, onClick: () => setPlano(t.loja),
              sub: comPrecoEm(t.loja) < total ? `Tem ${comPrecoEm(t.loja)} de ${total} artigos` : "Tem a lista toda",
            }))} />
            {parcial && <p style={{ fontSize: 14, lineHeight: 1.45, color: "var(--pj-text-muted)", padding: "4px 10px 8px" }}>Diferença nos {comparaveis.length} artigos que todas têm.</p>}
            {deFora.length > 0 && (
              <p style={{ fontSize: 14, lineHeight: 1.45, color: "var(--pj-text-muted)", padding: "4px 10px 8px" }}>
                Fora da comparação, por terem poucos artigos da lista: {deFora.map((s) => `${nomeCadeia(s)} (${comPrecoEm(s)} de ${total})`).join(", ")}.
              </p>
            )}
            {dv && (
              <button type="button" aria-pressed={eDivisao} onClick={() => setPlano("divisao")} className="pj-tap press flex items-center w-full text-left" style={{ gap: 12, minHeight: 60, marginTop: 4, padding: "0 10px", border: 0, borderRadius: 16, background: eDivisao ? "var(--pj-brand-wash)" : "var(--pj-subtle)", color: "var(--pj-text)" }}>
                <span className="flex" style={{ width: 40, flex: "none" }}>{(dividido ? dv.lojas : porLoja.slice(0, 2).map((t) => t.loja)).slice(0, 2).map((s, i) => <span key={s} style={{ marginLeft: i ? -14 : 0 }}><LogoMini loja={nomeCadeia(s)} px={27} /></span>)}</span>
                <span style={{ flex: 1, fontSize: 16, fontWeight: 600 }}>Dividir por lojas</span>
                <span className="pj-num" style={{ fontSize: 15, fontWeight: 700, color: dividido && (carroDivisao ? carroDivisao.compensa : dv.poupanca >= 0.01) ? "var(--pj-brand-ink)" : "var(--pj-text-muted)" }}>
                  {!dividido ? "à tua medida"
                    : carroDivisao ? (carroDivisao.compensa ? `−${eur(carroDivisao.saldo, 2)} €` : "não compensa")
                    : dv.poupanca >= 0.01 ? `−${eur(dv.poupanca, 2)} €` : "à tua medida"}
                </span>
              </button>
            )}
          </div>

          {comparaveisLoja.length > 0 && <BotaoCombustivel d={d} />}

          <div style={{ padding: "10px 16px 0" }}>
            {d.ligado && !eDivisao && d.porCadeia[atual] && (
              <p className="pj-num" style={{ fontSize: 14, color: "var(--pj-text-faint)", marginTop: 2 }}>
                {eur(totalAtual - d.porCadeia[atual].combustivel, 2)} € de compras + {eur(d.porCadeia[atual].combustivel, 2)} € de carro ({eur(d.porCadeia[atual].km, 1)} km)
              </p>
            )}
            {eDivisao && dividido && (
              <p className="pj-num" style={{ fontSize: 14, color: "var(--pj-text-muted)", marginTop: 4 }}>
                {porLojaDivisao.map((g) => `${nomeCadeia(g.loja)}: ${g.n}\u00a0${g.n === 1 ? "artigo" : "artigos"} ·\u00a0${eur(g.total, 2)}\u00a0€`).join("  ·  ")}
              </p>
            )}
            {eDivisao && carroDivisao && (
              <p className="pj-num" style={{ fontSize: 14, color: "var(--pj-text-faint)", marginTop: 2 }}>
                {carroDivisao.compensa
                  ? `Com o carro: +${eur(carroDivisao.kmExtra, 1)} km e cerca de ${carroDivisao.minutosExtra} min a mais`
                  : `O carro gasta ${eur(carroDivisao.combustivelExtra, 2)} € a mais do que poupas`}
              </p>
            )}

            {avisoVigiar && (
              <div role="status" style={{ marginTop: 8, fontSize: 15, fontWeight: 600, color: "var(--pj-brand-ink)" }}>
                {avisoVigiar}
                {vigiaEmail && convidadoVigia && <VigiarNoTelemovel dados={vigiaEmail} onFeito={(txt) => { setVigiaEmail(null); setPedirContaVigia(false); setAvisoVigiar(txt); setAlertas(lerAlertas()); }} />}
                {vigiaEmail && <VigiarPorEmail dados={vigiaEmail} onFeito={(txt) => { setVigiaEmail(null); setPedirContaVigia(false); setAvisoVigiar(txt); setAlertas(lerAlertas()); }} />}
                {pedirContaVigia && !vigiaEmail && (
                  <button onClick={() => { evento("pedir_conta", { onde: "sino" }); registarMarcoConvidado("pediu_conta"); onCriarConta(); }} className="pj-tap press"
                    style={{ display: "block", marginTop: 6, padding: "7px 14px", borderRadius: 999, border: 0, background: "var(--pj-brand)", color: "#fff", fontSize: 15, fontWeight: 700 }}>
                    Criar conta grátis · 10 segundos
                  </button>
                )}
              </div>
            )}
            {desceram.length > 0 && (
              <p style={{ marginTop: 8, fontSize: 15, fontWeight: 600, color: "var(--pj-brand-ink)" }}>
                {desceram.length === 1 ? `«${desceram[0].item.nome}» desceu de preço ou está em promoção.` : `${desceram.length} artigos que vigias desceram ou estão em promoção.`}
              </p>
            )}

            {emPromo > 0 && (
              <p style={{ marginTop: 8, fontSize: 15, color: "var(--pj-text-muted)" }}>
                <strong style={{ color: "var(--pj-brand-ink)" }}>{emPromo === 1 ? "1 artigo" : `${emPromo} artigos`} em promoção</strong> {eDivisao ? "nesta divisão" : `no ${nomeCadeia(atual)}`}, já {emPromo === 1 ? "contado" : "contados"} no total.
              </p>
            )}

            <div style={{ marginTop: 10 }}>
              {eDivisao
                ? linhas.filter(daDivisao).map((l) => <LinhaArtigo key={l.item.id} l={l} loja={daDivisao(l)} />)
                : linhas.filter((l) => l.custos[atual]).map((l) => <LinhaArtigo key={l.item.id} l={l} loja={atual} />)}
              {/* Há noutra loja, não nesta */}
              {naoHa.some((l) => Object.keys(l.custos).length) && (
                <p style={{ fontSize: 14, color: "var(--pj-text-faint)", padding: "10px 0", borderTop: "1px solid var(--pj-subtle)" }}>
                  Não há {eDivisao ? "aqui" : `no ${nomeCadeia(atual)}`}: {naoHa.filter((l) => Object.keys(l.custos).length).map((l) => l.item.nome).join(", ")}
                </p>
              )}
              {/* Não entram na conta: gerais demais, ou sem produto que seja mesmo o artigo */}
              {linhas.some((l) => !Object.keys(l.custos).length) && (
                <div style={{ marginTop: 8, padding: "10px 12px", borderRadius: 12, background: "var(--pj-subtle)" }}>
                  <p style={{ fontSize: 15, fontWeight: 600, color: "var(--pj-text)" }}>Fora da conta</p>
                  {linhas.filter((l) => l.generico).map((l) => (
                    <p key={l.item.id} style={{ fontSize: 15, color: "var(--pj-text-muted)", lineHeight: 1.45, marginTop: 4 }}>
                      «{l.item.nome}» é muito geral. Escreve qual: {exemplosGenerico(l.item.nome)}.
                    </p>
                  ))}
                  {linhas.filter((l) => l.erro && !l.generico).length > 0 && (
                    <p style={{ fontSize: 15, color: "var(--pj-text-muted)", lineHeight: 1.45, marginTop: 4 }}>
                      Não consegui ver os preços de {linhas.filter((l) => l.erro && !l.generico).map((l) => `«${l.item.nome}»`).join(", ")}. Toca em atualizar (↻) para tentar de novo.
                    </p>
                  )}
                  {linhas.filter((l) => !l.generico && !l.erro && !Object.keys(l.custos).length).length > 0 && (
                    <p style={{ fontSize: 15, color: "var(--pj-text-muted)", lineHeight: 1.45, marginTop: 4 }}>
                      Sem produto que seja mesmo {linhas.filter((l) => !l.generico && !l.erro && !Object.keys(l.custos).length).map((l) => `«${l.item.nome}»`).join(", ")}. Experimenta um nome mais simples (ex.: «arroz», «leite»).
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 3. A ação. */}
          <div style={{ padding: "12px 16px 14px" }}>
            {vigiaveis.length >= 2 && (
              <button onClick={vigiarTudo} className="pj-tap press w-full flex items-center justify-center gap-2"
                style={{ marginTop: 8, background: "var(--pj-brand-wash)", color: "var(--pj-brand-ink)", border: 0, borderRadius: 12, padding: "11px 0", fontSize: 15, fontWeight: 600 }}>
                <Bell size={15} aria-hidden /> Avisar-me quando algum destes baixar
              </button>
            )}
            {/* Mostrar a alguém: é assim que a app chega a mais gente. */}
            <button onClick={partilharResultado} className="pj-tap press w-full flex items-center justify-center gap-2"
              style={{ marginTop: 8, background: "var(--pj-subtle)", color: "var(--pj-text)", border: 0, borderRadius: 12, padding: "11px 0", fontSize: 15, fontWeight: 600 }}>
              <Share2 size={15} aria-hidden /> {partilhado || "Partilhar este resultado"}
            </button>
            {depoisDaAcao}
          </div>
        </>
      ) : (
        <p style={{ padding: 16, fontSize: 15, color: "var(--pj-text-muted)", lineHeight: 1.5 }}>
          Não encontrámos preços para estes artigos. Experimenta nomes mais simples (ex.: «arroz», «leite»).
        </p>
      )}

      <div className="flex items-center justify-between gap-2" style={{ padding: "0 16px", borderTop: "1px solid var(--pj-subtle)" }}>
        <span style={{ ...pequeno, padding: "10px 0" }}>
          Preços para a mesma quantidade em todas as lojas{notas.length ? ` · ${notas.join(" · ")}` : ""}
        </span>
        <button onClick={onAtualizar} aria-label="Atualizar preços" className="pj-tap flex items-center justify-center flex-none"
          style={{ width: 36, height: 36, color: "var(--pj-brand-ink)", background: "transparent", border: 0 }}>
          <RefreshCw size={15} />
        </button>
      </div>
      {nota && <div style={{ padding: "0 16px 10px" }}><NotaCobertura /></div>}
      {/* O Mercadona só entra com talões: pede um a quem lá compra. */}
      {!linhas.some((l) => l.custos?.mercadona) && (
        <p style={{ padding: "0 16px 12px", fontSize: 14, color: "var(--pj-text-faint)", lineHeight: 1.5 }}>
          Compras no Mercadona? Não vende online: os preços entram com os talões que as pessoas leem.{" "}
          <a href="/?atalho=taloes" onClick={() => evento("talao_pedido", { onde: "resultado_lista", loja: "mercadona" })} style={{ color: "var(--pj-brand-ink)", fontWeight: 600 }}>Ler um talão</a>
        </p>
      )}
    </div>
  );
}

const Poupa = ({ v }) => <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: 9, background: "var(--pj-acao)", color: "var(--pj-acao-texto)", fontWeight: 700, whiteSpace: "nowrap" }}>Poupas <ValorVivo v={v} /> €</span>;

const etiqueta = { marginLeft: 6, padding: "1px 6px", borderRadius: 999, background: "var(--pj-brand-wash)", color: "var(--pj-brand-ink)", fontSize: 15, fontWeight: 700, verticalAlign: "1px" };

/*
 * Lista de produtos para um artigo: os que são mesmo o artigo, ordenados
 * pelo preço ao kg / L / unidade. Tocar num fixa-o para essa loja.
 */
function EscolherProduto({ dados, loja, atualId, onEscolher }) {
  const modo = dados.modo || "unidade";
  const valor = (p) => (modo === "embalagem" ? p.preco : p.precoUnidade);
  const lista = alternativas(dados).filter((p) => !loja || p.loja === loja).sort((a, b) => valor(a) - valor(b));
  if (lista.length < 2) return <p style={{ fontSize: 14, color: "var(--pj-text-faint)", padding: "8px 0 0" }}>Não há outro produto destes no {nomeCadeia(loja)}.</p>;
  return (
    <div style={{ marginTop: 8, borderRadius: 12, border: "1px solid var(--pj-border)", overflow: "hidden", maxHeight: 300, overflowY: "auto" }}>
      {lista.map((p, i) => {
        const ativo = String(p.id) === String(atualId);
        return (
          // O primeiro é o mais barato: escolhê-lo é voltar ao normal.
          <button key={`${p.loja}-${p.id}`} onClick={() => onEscolher(i === 0 ? null : p)} aria-pressed={ativo} className="pj-tap w-full text-left flex items-center gap-2"
            style={{ padding: "9px 12px", borderTop: i ? "1px solid var(--pj-subtle)" : 0, borderLeft: 0, borderRight: 0, borderBottom: 0, background: ativo ? "var(--pj-brand-wash)" : "transparent" }}>
            <span className="flex items-center justify-center flex-none" style={{ width: 16, color: "var(--pj-brand-ink)" }}>{ativo ? <Check size={15} /> : null}</span>
            <span className="flex-1 min-w-0">
              <span style={{ display: "block", fontSize: 15, fontWeight: ativo ? 700 : 500, color: "var(--pj-text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.nome}</span>
              <span style={{ display: "block", fontSize: 14, color: "var(--pj-text-faint)" }}>
                {[i === 0 ? "o mais barato" : null, p.marca, p.aoPeso ? "ao peso" : p.quantidade].filter(Boolean).join(" · ")}
              </span>
            </span>
            <span className="pj-num text-right flex-none" style={{ fontSize: 15, fontWeight: 600, color: "var(--pj-text)" }}>
              {modo === "embalagem" ? `${eur(p.preco, 2)} €` : `${eur(p.precoUnidade, 2)} €/${p.nomeUnidade || p.unidade}`}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/*
 * Avisar por email quando um artigo vigiado descer (sem conta). Com o email
 * já usado neste aparelho, basta um toque; senão, email + consentimento.
 */
const MAX_EMAIL_LOTE = 8; // a API aceita 10 pedidos por 10 min e 20 alertas por email

/*
 * Aviso no telemóvel sem conta (/api/alerta-push). Só aparece se o browser
 * deixar receber notificações; num iPhone isso exige o PoupeJá instalado no
 * ecrã principal, por isso no Safari normal fica só o email.
 */
function VigiarNoTelemovel({ dados, onFeito }) {
  const lote = Array.isArray(dados) ? dados : [dados];
  const [pode, setPode] = useState(false);
  const [estado, setEstado] = useState("");
  useEffect(() => { estadoPush().then((e) => setPode(e === "inativo" || e === "ativo")).catch(() => {}); }, []);
  if (!pode) return null;
  async function ativar() {
    setEstado("a-guardar");
    try {
      const n = await criarAlertasPush(lote);
      evento("alerta_push_criado", { origem: "lista", artigos: n });
      const quais = n === 1 ? `«${lote[0].nome}»` : `${n} artigos`;
      onFeito(`A vigiar ${quais}. Mandamos uma notificação para este telemóvel quando ${n === 1 ? "descer" : "algum descer"} ou entrar em promoção.`);
    } catch (err) {
      setEstado(err.message);
    }
  }
  return (
    <div style={{ marginTop: 8 }}>
      <button onClick={ativar} disabled={estado === "a-guardar"} className="pj-tap press"
        style={{ padding: "8px 14px", borderRadius: 999, border: 0, background: "var(--pj-brand)", color: "#fff", fontSize: 12.5, fontWeight: 700 }}>
        {estado === "a-guardar" ? "A ativar…" : "Avisar neste telemóvel"}
      </button>
      <span style={{ display: "block", marginTop: 4, fontSize: 11.5, fontWeight: 500, color: "var(--pj-text-faint)" }}>Sem conta e sem email. Ou, se preferires, por email:</span>
      {estado && estado !== "a-guardar" && <span role="alert" style={{ display: "block", marginTop: 4, fontSize: 12, color: "var(--pj-danger)" }}>{estado}</span>}
    </div>
  );
}

function VigiarPorEmail({ dados, onFeito }) {
  const lote = Array.isArray(dados) ? dados : [dados];
  const conhecido = lerEmail();
  const [email, setEmail] = useState(conhecido);
  const [aceito, setAceito] = useState(false);
  const [estado, setEstado] = useState("");
  async function guardar(e) {
    e?.preventDefault();
    if (!conhecido && !aceito) return setEstado("Marca a caixa para receberes o aviso por email.");
    setEstado("a-guardar");
    try {
      let viaEmail = null, feitos = 0;
      for (const d of lote) {
        try {
          viaEmail = await criarAlertaEmail({ email, q: d.q, tipo: "vigiar", unidade: d.unidade, modo: d.modo, valorAtual: d.valor, promo: d.promo });
        } catch (err) {
          if (!feitos) throw err;
          break; // os que já ficaram valem; não perder tudo por um
        }
        juntarEmailAoAlerta(d.q, viaEmail);
        feitos++;
      }
      evento("alerta_email_criado", { origem: "lista", artigos: feitos });
      const quais = feitos === 1 ? `«${lote[0].nome}»` : `${feitos} artigos`;
      onFeito(`A vigiar ${quais}. Mandamos um email para ${viaEmail.email} quando ${feitos === 1 ? "descer" : "algum descer"} ou entrar em promoção.`);
    } catch (err) {
      setEstado(err.message);
    }
  }
  const botao = { padding: "8px 14px", borderRadius: 999, border: 0, background: "var(--pj-brand)", color: "#fff", fontSize: 12.5, fontWeight: 700 };
  if (conhecido) {
    return (
      <span style={{ display: "block", marginTop: 6 }}>
        <button onClick={guardar} disabled={estado === "a-guardar"} className="pj-tap press" style={botao}>
          {estado === "a-guardar" ? "…" : `Avisar também por email (${conhecido})`}
        </button>
        {estado && estado !== "a-guardar" && <span role="alert" style={{ display: "block", marginTop: 4, color: "var(--pj-danger)", fontWeight: 600 }}>{estado}</span>}
      </span>
    );
  }
  return (
    <form onSubmit={guardar} style={{ display: "block", marginTop: 8, fontWeight: 400 }}>
      <span style={{ display: "flex", gap: 6 }}>
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Avisar por email: o.teu@email.pt" aria-label="Email para o aviso"
          style={{ flex: 1, minWidth: 0, padding: "8px 11px", borderRadius: 10, border: "1px solid var(--pj-border)", background: "var(--pj-card)", fontSize: 13, color: "var(--pj-text)" }} />
        <button type="submit" disabled={estado === "a-guardar"} className="pj-tap press" style={botao}>{estado === "a-guardar" ? "…" : "Avisar"}</button>
      </span>
      <label style={{ display: "flex", gap: 6, alignItems: "flex-start", marginTop: 6, fontSize: 11.5, color: "var(--pj-text-muted)", lineHeight: 1.45 }}>
        <input type="checkbox" checked={aceito} onChange={(e) => setAceito(e.target.checked)} style={{ marginTop: 2 }} />
        <span>Aceito receber por email os avisos {lote.length === 1 ? "deste artigo" : "destes artigos"}. Cancelo num toque em cada email.</span>
      </label>
      {estado && estado !== "a-guardar" && <span role="alert" style={{ display: "block", marginTop: 4, color: "var(--pj-danger)", fontWeight: 600, fontSize: 12 }}>{estado}</span>}
    </form>
  );
}
