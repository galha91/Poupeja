import { useState } from "react";
import dynamic from "next/dynamic";
import LogoMini from "./LogoMini";
import { termoDePesquisa, custoPorLoja, eGenerico, tipoHabitual } from "./lib/comparacao";
import { pesquisarComRecurso } from "./lib/precosLocais";
import { eFrescoAoKg, QUANTIDADE_PADRAO } from "./lib/quantidadeFresca";
import { evento } from "./lib/analytics";
import { registarMarcoConvidado } from "./lib/convidado";

/*
 * "Onde fica mais barata a minha lista?"
 *
 * Pesquisa cada artigo (as mesmas pesquisas do "Comparar preços", quase
 * sempre servidas da cache) e entrega as contas ao ResultadoLista. Sem
 * rede, usa os últimos preços guardados no dispositivo.
 *
 * Este ficheiro fica leve de propósito: aparece sempre que a lista tem 2
 * artigos, mas o resultado (contas, alertas, cobertura) só é carregado
 * quando alguém toca em comparar.
 */

const ResultadoLista = dynamic(() => import("./ResultadoLista"), { ssr: false, loading: () => null });
import { MAX_ARTIGOS } from "./lib/listaCompras";
export { MAX_ARTIGOS };
const EM_PARALELO = 3;
const LOJAS_VISTA = ["Continente", "Pingo Doce", "Auchan", "Lidl"];

/*
 * Pesquisa os artigos e devolve as linhas que o ResultadoLista soma.
 * Também usado pelo bloco "Onde fica mais barata?" do ecrã da lista.
 */
// `auto`: a lista a comparar-se sozinha (não conta como comparação da
// pessoa: o evento e o marco saem quando ela abre o resultado).
// `fresco`: o "Atualizar" — ignora os preços em memória.
export async function compararArtigos(itens, aoAvancar = () => {}, { auto = false, fresco = false, soGuardados = false } = {}) {
  const artigos = itens.slice(0, MAX_ARTIGOS);
  if (!auto) {
    evento("comparar_lista", { artigos: artigos.length });
    registarMarcoConvidado("comparou");
  }
  // Catálogo: o termo de pesquisa certo de cada artigo. Pergunta-se sempre
  // às lojas, mesmo pelos que a última verificação deu "sem preço": os
  // preços e o sortido mudam, e o que conta é o de hoje.
  const catalogo = await import("./lib/catalogoLista").catch(() => null);
  const resultado = new Array(artigos.length);
  let proximo = 0;
  // Poucas de cada vez: o servidor limita pesquisas por minuto.
  await Promise.all(Array.from({ length: EM_PARALELO }, async () => {
    while (proximo < artigos.length) {
      const i = proximo++;
      const it = artigos[i];
      // "Leite" (listas antigas ou partilhadas): conta como o tipo habitual, e o resultado di-lo.
      const direto = catalogo?.doCatalogo(it.nome);
      const habitual = !direto && !it.escolha ? tipoHabitual(it.nome) : null;
      const doCat = direto || (habitual && catalogo?.doCatalogo(habitual)) || null;
      const q = habitual ? doCat?.q || termoDePesquisa(habitual) : it.q || doCat?.q || termoDePesquisa(it.nome);
      // "Fruta", "Carne": geral demais para escolher um produto. Não se pesquisa.
      if (!doCat && !habitual && !it.escolha && eGenerico(it.nome)) {
        resultado[i] = { item: it, q, custos: {}, generico: true };
        aoAvancar();
        continue;
      }
      try {
        const { dados, guardado } = await pesquisarComRecurso(q, { fresco, soGuardados });
        // Fruta e legumes: o peso escolhido na lista (1 kg nas listas antigas).
        const kg = it.kg || (eFrescoAoKg(doCat) ? QUANTIDADE_PADRAO : null);
        const item = kg && !it.kg ? { ...it, kg } : it;
        resultado[i] = { item, q, dados, guardado, habitual, ...custoPorLoja(dados, it.qty || 1, it.escolha, { kg }) };
      } catch {
        resultado[i] = { item: it, q, custos: {}, erro: true };
      }
      aoAvancar();
    }
  }));
  return resultado;
}

export default function CompararLista({ itens, nota = true, onResumo }) {
  const [estado, setEstado] = useState("inicio"); // inicio | a-carregar | pronto
  const [feitos, setFeitos] = useState(0);
  const [linhas, setLinhas] = useState([]);

  const artigos = itens.slice(0, MAX_ARTIGOS);

  // Começa a carregar o código do resultado em paralelo com as pesquisas.
  async function comparar() {
    import("./ResultadoLista");
    setEstado("a-carregar");
    setFeitos(0);
    setLinhas(await compararArtigos(artigos, () => setFeitos((n) => n + 1)));
    setEstado("pronto");
  }

  if (!artigos.length) return null;

  if (estado === "inicio") {
    return (
      <button onClick={comparar} className="pj-tap press w-full text-left" style={{ display: "block", padding: 16, borderRadius: 22, background: "var(--pj-card)", border: "1px solid var(--pj-border)", color: "var(--pj-text)" }}>
        <span className="flex items-center" style={{ gap: 12 }}>
          <span className="flex-1 min-w-0">
            <span className="block font-display" style={{ fontSize: 21, fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1.2 }}>Onde fica mais barata a tua lista?</span>
            <span className="block truncate" style={{ fontSize: 15, color: "var(--pj-text-muted)", marginTop: 4 }}>{artigos.map((a) => a.nome).join(", ")}</span>
          </span>
        </span>
        <span className="flex items-center justify-between" style={{ gap: 10, marginTop: 14, minHeight: 50, padding: "0 16px", borderRadius: 15, background: "var(--pj-brand)", color: "#fff", fontSize: 16, fontWeight: 600 }}>
          Comparar {artigos.length} artigos
          <span aria-hidden className="flex">{LOJAS_VISTA.map((l, i) => <span key={l} style={{ marginLeft: i ? -8 : 0 }}><LogoMini loja={l} px={28} /></span>)}</span>
        </span>
      </button>
    );
  }

  if (estado === "a-carregar") {
    return (
      <div role="status" style={{ padding: 18, borderRadius: 22, background: "#084c39", color: "#fff" }}>
        <p style={{ fontSize: 17, fontWeight: 600 }}>A ver os preços… {feitos} de {artigos.length}</p>
        <p className="truncate" style={{ fontSize: 15, color: "#cfe3d9", marginTop: 2 }}>{artigos[Math.min(feitos, artigos.length - 1)]?.nome}</p>
        <div className="flex" aria-hidden style={{ gap: 4, marginTop: 12 }}>
          {artigos.map((a, i) => <span key={a.id ?? i} style={{ flex: 1, height: 8, borderRadius: 4, background: i < feitos ? "#fff" : "rgba(255,255,255,0.22)", transition: "background-color 250ms ease" }} />)}
        </div>
      </div>
    );
  }

  return <ResultadoLista linhas={linhas} nota={nota} onAtualizar={comparar} onResumo={onResumo} />;
}
