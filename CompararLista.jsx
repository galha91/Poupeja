import { useState } from "react";
import dynamic from "next/dynamic";
import { Scale } from "lucide-react";
import { termoDePesquisa, custoPorLoja, eGenerico } from "./lib/comparacao";
import { N_COMPARADAS } from "./lib/cobertura";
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

/*
 * Pesquisa os artigos e devolve as linhas que o ResultadoLista soma.
 * Também usado pelo bloco "Onde fica mais barata?" do ecrã da lista.
 */
// `auto`: a lista a comparar-se sozinha (não conta como comparação da
// pessoa: o evento e o marco saem quando ela abre o resultado).
// `fresco`: o "Atualizar" — ignora os preços em memória.
export async function compararArtigos(itens, aoAvancar = () => {}, { auto = false, fresco = false } = {}) {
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
      const doCat = catalogo?.doCatalogo(it.nome);
      const q = it.q || doCat?.q || termoDePesquisa(it.nome);
      // "Fruta", "Carne": geral demais para escolher um produto. Não se pesquisa.
      if (!doCat && !it.escolha && eGenerico(it.nome)) {
        resultado[i] = { item: it, q, custos: {}, generico: true };
        aoAvancar();
        continue;
      }
      try {
        const { dados, guardado } = await pesquisarComRecurso(q, { fresco });
        // Fruta e legumes: o peso escolhido na lista (1 kg nas listas antigas).
        const kg = it.kg || (eFrescoAoKg(doCat) ? QUANTIDADE_PADRAO : null);
        const item = kg && !it.kg ? { ...it, kg } : it;
        resultado[i] = { item, q, dados, guardado, ...custoPorLoja(dados, it.qty || 1, it.escolha, { kg }) };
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
      <button onClick={comparar} className="pj-tap press w-full text-left flex items-center gap-3"
        style={{ padding: "14px 16px", borderRadius: 16, background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}>
        <span className="flex items-center justify-center flex-none" style={{ width: 38, height: 38, borderRadius: 11, background: "var(--pj-brand-wash)" }}>
          <Scale size={18} style={{ color: "var(--pj-brand-ink)" }} />
        </span>
        <span className="flex-1 min-w-0">
          <span style={{ display: "block", fontSize: 14.5, fontWeight: 600, color: "var(--pj-text)" }}>Onde fica mais barata esta lista?</span>
          <span style={{ display: "block", fontSize: 12, color: "var(--pj-text-muted)", marginTop: 1 }}>
            Comparamos os {artigos.length} artigos em {N_COMPARADAS} supermercados
          </span>
        </span>
      </button>
    );
  }

  if (estado === "a-carregar") {
    const pct = Math.round((feitos / artigos.length) * 100);
    return (
      <div role="status" style={{ padding: 16, borderRadius: 16, background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}>
        <p style={{ fontSize: 13.5, fontWeight: 600, color: "var(--pj-text)" }}>A ver os preços… {feitos} de {artigos.length}</p>
        <div className="mt-2" style={{ height: 5, borderRadius: 999, background: "var(--pj-subtle)", overflow: "hidden" }}>
          <div style={{ width: `${pct}%`, height: "100%", background: "var(--pj-brand)", transition: "width .3s" }} />
        </div>
      </div>
    );
  }

  return <ResultadoLista linhas={linhas} nota={nota} onAtualizar={comparar} onResumo={onResumo} />;
}
