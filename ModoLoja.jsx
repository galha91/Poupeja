import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Check, ScanBarcode, WifiOff, X } from "lucide-react";
import LogoMini from "./LogoMini";
import SeloPreco from "./SeloPreco";
import { compararArtigos } from "./CompararLista";
import { agruparPorCategoria, MAX_ARTIGOS } from "./lib/listaCompras";
import { custoPorLoja, textoReferencia } from "./lib/comparacao";
import { pesquisarComRecurso } from "./lib/precosLocais";
import { seloDaLinha } from "./lib/seloLista";
import { textoPeso } from "./lib/quantidadeFresca";
import { NA_CONTA, nomeCadeia } from "./lib/cobertura";
import { eur } from "./lib/formato";
import { evento } from "./lib/analytics";

const LeitorCodigoBarras = dynamic(() => import("./LeitorCodigoBarras"), { ssr: false });
const LS_LOJA = "poupeja_modo_loja";
const LOJAS = NA_CONTA.map((c) => c.id);
const dia = (iso) => new Date(iso).toLocaleDateString("pt-PT", { day: "numeric", month: "long" });

/*
 * Modo loja: a lista em letra grande, para riscar com uma mão no corredor.
 *
 * Não depende da rede: os preços são os da última comparação ou os guardados
 * no telemóvel (lib/precosLocais), com a data à vista. Só o código de barras
 * precisa de internet. O ecrã fica ligado enquanto está aberto.
 */
export default function ModoLoja({ itens, aSair, linhas: jaComparadas, lojaSugerida, onMarcar }) {
  const [linhas, setLinhas] = useState(jaComparadas || []);
  const [loja, setLoja] = useState(null);
  const [semRede, setSemRede] = useState(false);
  const [ler, setLer] = useState(false);
  const [lido, setLido] = useState(null); // { nome, estado, custos, referencia }

  useEffect(() => {
    evento("modo_loja", { artigos: itens.length });
    let vivo = true;
    // Sem comparação de agora: os preços guardados no telemóvel, sem pedir nada à rede.
    if (!jaComparadas) compararArtigos(itens.filter((i) => !i.feito).slice(0, MAX_ARTIGOS), undefined, { auto: true, soGuardados: true }).then((l) => vivo && setLinhas(l)).catch(() => {});
    const rede = () => setSemRede(navigator.onLine === false);
    rede();
    window.addEventListener("online", rede);
    window.addEventListener("offline", rede);
    // O ecrã não se apaga a meio do corredor (onde o browser deixa).
    let trinco = null;
    const prender = async () => {
      if (document.visibilityState !== "visible") return;
      try { trinco = await navigator.wakeLock?.request("screen"); if (!vivo) trinco?.release(); } catch {}
    };
    prender();
    document.addEventListener("visibilitychange", prender);
    return () => {
      vivo = false;
      window.removeEventListener("online", rede);
      window.removeEventListener("offline", rede);
      document.removeEventListener("visibilitychange", prender);
      try { trinco?.release(); } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const porId = useMemo(() => new Map(linhas.map((l) => [String(l.item.id), l])), [linhas]);
  const comPreco = LOJAS.map((s) => ({ s, n: linhas.filter((l) => l.custos?.[s]).length })).filter((x) => x.n).sort((a, b) => b.n - a.n).map((x) => x.s);
  // A última loja usada fica guardada; senão, a mais barata da comparação.
  const guardada = useMemo(() => { try { return localStorage.getItem(LS_LOJA); } catch { return null; } }, []);
  const atual = [loja, guardada, lojaSugerida, comPreco[0]].find((s) => s && comPreco.includes(s)) || null;
  const escolher = (s) => { setLoja(s); try { localStorage.setItem(LS_LOJA, s); } catch {} };

  const preco = (it) => { const c = porId.get(String(it.id))?.custos?.[atual]; return c ? c.caixa ?? c.custo : null; };
  const pendentes = itens.filter((i) => !i.feito);
  const feitos = itens.filter((i) => i.feito);
  const soma = feitos.reduce((a, i) => a + (preco(i) || 0), 0);
  const antigos = linhas.filter((l) => l.guardado && l.dados?.obtidoEm).map((l) => l.dados.obtidoEm).sort();

  async function procurar(nome) {
    setLer(false);
    setLido({ nome, estado: "a-ver" });
    try {
      const { dados } = await pesquisarComRecurso(nome);
      setLido({ nome, estado: "pronto", ...custoPorLoja(dados, 1) });
    } catch { setLido({ nome, estado: "erro" }); }
  }
  const lojasLido = lido?.custos ? Object.entries(lido.custos).sort((a, b) => a[1].custo - b[1].custo) : [];
  const aqui = lido?.custos?.[atual];
  const aMais = aqui && lojasLido[0] ? Math.round((aqui.custo - lojasLido[0][1].custo) * 100) / 100 : 0;

  const linha = (it, primeira) => {
    const feito = it.feito || aSair.has(it.id);
    const v = atual ? preco(it) : null;
    const selo = feito ? null : seloDaLinha(porId.get(String(it.id)), atual);
    return (
      <li key={it.id} style={{ listStyle: "none", borderTop: primeira ? "none" : "1px solid var(--pj-subtle)" }}>
        <button type="button" onClick={() => onMarcar(it.id)} aria-pressed={feito} className="pj-tap flex items-center w-full text-left" style={{ gap: 14, minHeight: 68, padding: "8px 0", border: 0, background: "transparent" }}>
          <span aria-hidden className="flex items-center justify-center flex-none" style={{ width: 34, height: 34, borderRadius: 11, border: `2px solid ${feito ? "var(--pj-brand)" : "var(--pj-text-faint)"}`, background: feito ? "var(--pj-brand)" : "transparent" }}>
            {feito && <Check size={22} strokeWidth={3} color="#fff" />}
          </span>
          <span className="flex-1 min-w-0">
            <span className="block" style={{ fontSize: 21, fontWeight: 600, lineHeight: 1.25, color: feito ? "var(--pj-text-faint)" : "var(--pj-text)", textDecoration: feito ? "line-through" : "none" }}>
              {it.nome}{it.kg ? <span className="pj-num"> · {textoPeso(it.kg)}</span> : (it.qty || 1) > 1 ? <span className="pj-num"> · {it.qty}×</span> : null}
            </span>
            <SeloPreco selo={selo} style={{ marginTop: 3 }} />
          </span>
          {v != null && <span className="pj-num flex-none" style={{ fontSize: 18, fontWeight: 600, color: feito ? "var(--pj-text-faint)" : "var(--pj-text)" }}>{eur(v, 2)} €</span>}
        </button>
      </li>
    );
  };

  return (
    <div style={{ paddingBottom: 96 }}>
      <div style={{ padding: "14px 16px", background: "#084c39", color: "#fff" }}>
        <p role="status" className="pj-num" style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.2 }}>{pendentes.length ? `Faltam ${pendentes.length} de ${itens.length}` : "Tudo no carrinho"}</p>
        {soma > 0 && <p className="pj-num" style={{ fontSize: 16, color: "#e3efe9", marginTop: 3 }}>No carrinho: cerca de {eur(soma, 2)} €</p>}
        {semRede && <p className="flex items-center" style={{ gap: 7, fontSize: 15, color: "#e3efe9", marginTop: 6 }}><WifiOff size={16} aria-hidden /> Sem internet. A lista funciona na mesma.</p>}
        {antigos[0] && <p style={{ fontSize: 15, color: "#e3efe9", marginTop: 4 }}>Preços guardados de {dia(antigos[0])}.</p>}
      </div>

      {comPreco.length > 0 && (
        <div className="flex overflow-x-auto no-scrollbar" role="radiogroup" aria-label="Em que loja estás?" style={{ gap: 8, padding: "12px 16px 4px" }}>
          {comPreco.map((s) => (
            <button key={s} type="button" role="radio" aria-checked={s === atual} onClick={() => escolher(s)} className="pj-tap flex items-center flex-none"
              style={{ gap: 8, minHeight: 46, padding: "0 14px 0 8px", borderRadius: 14, fontSize: 16, fontWeight: 600, border: `2px solid ${s === atual ? "var(--pj-brand)" : "var(--pj-border)"}`, background: s === atual ? "var(--pj-brand-wash)" : "var(--pj-card)", color: "var(--pj-text)" }}>
              <LogoMini loja={nomeCadeia(s)} px={28} /> {nomeCadeia(s)}
            </button>
          ))}
        </div>
      )}

      {lido && (
        <div role="status" style={{ margin: "12px 16px 0", padding: 14, borderRadius: 18, border: "1px solid var(--pj-border)", background: "var(--pj-surface)" }}>
          <div className="flex items-start" style={{ gap: 8 }}>
            <p className="flex-1" style={{ fontSize: 18, fontWeight: 700, color: "var(--pj-text)", lineHeight: 1.3 }}>{lido.nome.charAt(0).toUpperCase() + lido.nome.slice(1)}</p>
            <button type="button" onClick={() => setLido(null)} aria-label="Fechar o preço" className="pj-tap flex items-center justify-center flex-none" style={{ width: 44, height: 44, margin: "-8px -8px 0 0", border: 0, background: "transparent", color: "var(--pj-text-muted)" }}><X size={20} /></button>
          </div>
          {lido.estado === "a-ver" && <p style={{ fontSize: 16, color: "var(--pj-text-muted)" }}>A ver os preços…</p>}
          {lido.estado === "erro" && <p style={{ fontSize: 16, color: "var(--pj-text-muted)" }}>Sem ligação para ver os preços.</p>}
          {lido.estado === "pronto" && !lojasLido.length && <p style={{ fontSize: 16, color: "var(--pj-text-muted)" }}>Não encontrámos preços deste artigo.</p>}
          {lojasLido.length > 0 && (
            <>
              {aqui && <p style={{ fontSize: 17, fontWeight: 600, color: "var(--pj-text)", lineHeight: 1.4 }}>
                {aMais >= 0.01 ? `No ${nomeCadeia(atual)} está ${eur(aMais, 2)} € mais caro do que no ${nomeCadeia(lojasLido[0][0])}.` : `O ${nomeCadeia(atual)} tem o preço mais baixo.`}
              </p>}
              <ul style={{ marginTop: 6 }}>
                {lojasLido.slice(0, 4).map(([s, c]) => (
                  <li key={s} className="flex items-center" style={{ listStyle: "none", gap: 10, minHeight: 42, fontSize: 16, color: "var(--pj-text)", fontWeight: s === atual ? 700 : 500 }}>
                    <LogoMini loja={nomeCadeia(s)} px={26} /> <span className="flex-1">{nomeCadeia(s)}</span> <span className="pj-num">{eur(c.custo, 2)} €</span>
                  </li>
                ))}
              </ul>
              <p style={{ fontSize: 14, color: "var(--pj-text-muted)", lineHeight: 1.45, marginTop: 4 }}>
                {lido.referencia ? `Preço por ${textoReferencia(lido.referencia)}, do` : "Do"} mais barato deste tipo nos sites das lojas. Pode não ser esta marca: confirma na prateleira.
              </p>
            </>
          )}
        </div>
      )}

      {agruparPorCategoria(pendentes).map((g) => (
        <section key={g.categoria || "todos"} aria-label={g.categoria || "Por comprar"} style={{ padding: "10px 16px 0" }}>
          {g.categoria && <h3 style={{ fontSize: 16, fontWeight: 700, color: "var(--pj-brand-ink)" }}>{g.categoria}</h3>}
          <ul>{g.itens.map((it, i) => linha(it, !i))}</ul>
        </section>
      ))}
      {feitos.length > 0 && (
        <section aria-label="No carrinho" style={{ padding: "18px 16px 0" }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: "var(--pj-text-muted)" }}>No carrinho</h3>
          <ul>{feitos.map((it, i) => linha(it, !i))}</ul>
        </section>
      )}

      <div className="fixed inset-x-0 bottom-0" style={{ padding: "10px 16px calc(env(safe-area-inset-bottom) + 12px)", background: "var(--pj-card)", borderTop: "1px solid var(--pj-subtle)" }}>
        <button type="button" onClick={() => setLer(true)} disabled={semRede} className="pj-tap press w-full max-w-md mx-auto flex items-center justify-center"
          style={{ gap: 9, minHeight: 54, borderRadius: 16, border: 0, fontSize: 17, fontWeight: 700, background: semRede ? "var(--pj-subtle)" : "var(--pj-brand)", color: semRede ? "var(--pj-text-muted)" : "#fff" }}>
          <ScanBarcode size={21} aria-hidden /> {semRede ? "Código de barras: precisa de internet" : "Ler código de barras"}
        </button>
      </div>
      {ler && <LeitorCodigoBarras onNome={procurar} onFechar={() => setLer(false)} />}
    </div>
  );
}
