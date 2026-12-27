import { useEffect, useState } from "react";
import { ArrowRight, ChevronRight, LocateFixed, Mail, Navigation, Search } from "lucide-react";
import LogoMini from "./LogoMini";
import LogoPosto from "./LogoPosto";
import FonteOficial from "./FonteOficial";
import SubscreverCombustivel from "./SubscreverCombustivel";
import { eur } from "./lib/formato";
import { evento } from "./lib/analytics";
import { N_COMPARADAS } from "./lib/cobertura";
import { descreverFrescura } from "./lib/frescura";
import { lerTipoCombustivel, maisBaratoDe, urlNavegar } from "./lib/tipoCombustivel";

/*
 * O Início de quem já cá esteve: retomar num toque o que ficou a meio.
 *
 *   TopoVolta          a lista por comprar (loja, total, quanto poupa) e a pesquisa
 *   CombustivelVolta   o posto mais barato, com o caminho a um toque
 *   AtalhosVolta       o resto, com o número da pessoa quando o há
 *   EmailCombustivel   o convite para o email semanal
 *
 * Só dados reais deste dispositivo. Um preço que já não é de agora diz de
 * quando é e o botão pede os novos.
 */
const TITULO = { fontWeight: 600, fontSize: "clamp(29px, 8.6vw, 36px)", lineHeight: 1.08, letterSpacing: "-0.028em", color: "#fff", margin: 0 };

function quandoFoi(em, agora = new Date()) {
  const d = new Date(em);
  const dias = Math.round((new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
  const hora = d.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });
  return dias === 0 ? `das ${hora}` : dias === 1 ? `de ontem às ${hora}` : `de ${d.toLocaleDateString("pt-PT", { weekday: "long" })}`;
}

function AMinhaLista({ lista, onAbrir }) {
  const { n, resumo, nomes } = lista;
  const artigos = `${n} ${n === 1 ? "artigo" : "artigos"}`;
  const botao = resumo ? (resumo.fresco ? "Abrir a lista" : "Ver preços de agora") : n >= 2 ? "Ver onde são mais baratos" : "Continuar a lista";
  const abrir = () => {
    evento("inicio_retomar", { artigos: n, estado: !resumo ? "sem_preco" : resumo.fresco ? "fresco" : "antigo" });
    onAbrir(n >= 2 && !resumo?.fresco);
  };
  return (
    <section aria-label="A tua lista" className="anim-up" style={{ marginTop: 22 }}>
      <p className="truncate" style={{ fontSize: 15, color: "#e3efe9", margin: "0 0 6px" }}>A tua lista · {nomes.slice(0, 3).join(", ")}{n > 3 ? ` e mais ${n - 3}` : ""}</p>
      {resumo ? (
        <>
          <p className="font-display" style={TITULO}>{resumo.fresco ? "Mais barata no" : "Estava mais barata no"} {resumo.nome}</p>
          <div className="flex items-center" style={{ gap: 14, marginTop: 16 }}>
            <LogoMini loja={resumo.nome} px={52} />
            <span style={{ minWidth: 0 }}>
              <span className="font-display pj-num" style={{ display: "block", fontSize: 38, fontWeight: 600, lineHeight: 1, letterSpacing: "-0.03em", color: "#fff", whiteSpace: "nowrap" }}>{eur(resumo.total, 2)} €</span>
              <span className="pj-num" style={{ display: "block", marginTop: 6, fontSize: 15, color: "#e3efe9" }}>
                {resumo.com < resumo.de ? `${resumo.com} de ${resumo.de} artigos · ` : ""}{resumo.poupanca >= 0.01 ? <b style={{ color: "var(--pj-acao)" }}>{resumo.fresco ? "poupas" : "poupavas"} {eur(resumo.poupanca, 2)} €</b> : resumo.com < resumo.de ? null : artigos}{resumo.poupanca >= 0.01 || !(resumo.com < resumo.de) ? " · " : ""}preços {quandoFoi(resumo.em)}
              </span>
            </span>
          </div>
        </>
      ) : (
        <p className="font-display" style={TITULO}>{n >= 2 ? `${artigos} à tua espera.` : "Já começaste a tua lista."}</p>
      )}
      <button type="button" onClick={abrir} className="pj-tap press flex items-center justify-center w-full"
        style={{ gap: 9, minHeight: 56, marginTop: 18, border: 0, borderRadius: 16, background: "var(--pj-acao)", color: "var(--pj-acao-texto)", fontSize: 18, fontWeight: 700 }}>
        {botao} <ArrowRight size={19} aria-hidden="true" />
      </button>
    </section>
  );
}

const POPULARES = ["azeite", "leite", "ovos", "café", "frango"];

function Pesquisa({ secundaria, onPesquisar }) {
  const [texto, setTexto] = useState("");
  // Lido no 1.º desenho (este ecrã só existe no browser): as últimas da pessoa.
  const [chips] = useState(() => {
    try {
      const rec = JSON.parse(localStorage.getItem("poupeja_pesquisas_precos") || "[]");
      return [...new Set([...(Array.isArray(rec) ? rec : []), ...POPULARES])].slice(0, 5);
    } catch { return POPULARES; }
  });
  const pronto = texto.trim().length >= 2;
  const ir = (q, origem) => {
    const t = String(q || "").trim();
    if (t.length < 2) return;
    evento("inicio_pesquisa", { origem });
    onPesquisar(t);
  };
  return (
    <div className="anim-up" style={{ marginTop: 22 }}>
      {!secundaria && <p className="font-display" style={{ ...TITULO, marginBottom: 14 }}>Onde está mais barato hoje?</p>}
      <form role="search" onSubmit={(e) => { e.preventDefault(); ir(texto, "caixa"); }}
        className="pj-claro flex items-center" style={{ gap: 10, padding: "0 7px 0 16px", minHeight: 58, borderRadius: 18, background: "#fff" }}>
        <Search size={19} strokeWidth={1.9} aria-hidden="true" style={{ color: "var(--pj-brand-ink)", flexShrink: 0 }} />
        <input type="search" enterKeyHint="search" value={texto} onChange={(e) => setTexto(e.target.value)}
          placeholder={secundaria ? "Ver o preço de…" : "O que vais comprar?"} aria-label="Pesquisar preços nos supermercados"
          style={{ flex: 1, minWidth: 0, border: 0, outline: "none", background: "transparent", fontSize: 17, color: "#14231c" }} />
        {/* Com a lista por cima, o amarelo é dela: aqui o botão é verde. */}
        <button type="submit" className="pj-tap press" disabled={!pronto}
          style={{ minHeight: 44, padding: "0 16px", border: 0, borderRadius: 13, background: secundaria ? "#0b6b4f" : "var(--pj-acao)", color: secundaria ? "#fff" : "var(--pj-acao-texto)", fontSize: 15, fontWeight: 700, opacity: pronto ? 1 : 0.6 }}>
          Comparar
        </button>
      </form>
      <div className="flex overflow-x-auto" aria-label="Pesquisas rápidas" style={{ gap: 8, margin: "10px -24px 0", padding: "0 24px 2px", scrollbarWidth: "none" }}>
        {chips.map((c) => (
          <button key={c} type="button" onClick={() => ir(c, "chip")} className="pj-tap flex-none"
            style={{ minHeight: 44, padding: "0 15px", borderRadius: 22, background: "transparent", border: "1.5px solid rgba(255,255,255,0.42)", color: "#fff", fontSize: 15, fontWeight: 600 }}>{c}</button>
        ))}
      </div>
    </div>
  );
}

export function TopoVolta({ lista, onLista, onPesquisar }) {
  const temLista = lista.n > 0;
  return (
    <>
      {temLista && <AMinhaLista lista={lista} onAbrir={onLista} />}
      <Pesquisa secundaria={temLista} onPesquisar={onPesquisar} />
    </>
  );
}

/*
 * O posto mais barato num cartão. A altura é a mesma a carregar e pronto.
 * O rótulo diz de onde vem o "perto": pelo IP diz o nome da cidade, para a
 * pessoa ver logo se está errada e corrigir com um toque.
 */
const BOTAO = { flex: "1 1 0", minWidth: 0, gap: 7, minHeight: 48, padding: "0 10px", borderRadius: 14, fontSize: 15, fontWeight: 700, whiteSpace: "nowrap" };
export function CombustivelVolta({ gasoleo, onVerPostos }) {
  const { dados, aLocalizar, falhou, pedirLocalizacao } = gasoleo;
  const exata = dados?.nivel === "exata";
  const tipo = dados?.tipo || lerTipoCombustivel("Gasóleo");
  const onde = !dados || dados.nivel === "pais" ? "no país" : exata ? "perto de ti" : dados.cidade ? `perto de ${dados.cidade}` : "perto de ti (aprox.)";
  const idade = dados ? descreverFrescura(dados.frescura) : null;
  const ev = (acao) => evento("inicio_combustivel", { acao, nivel: dados?.nivel || "nenhum" });
  return (
    <section aria-label="Combustível" className="anim-up anim-up-1" style={{ marginTop: 22, padding: 16, borderRadius: 24, background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}>
      <p className="truncate" style={{ margin: 0, fontSize: 15, color: "var(--pj-text-muted)" }}>{maisBaratoDe(tipo)} {onde}</p>
      <div className="flex items-center" style={{ gap: 12, marginTop: 10, minHeight: 48 }}>
        <LogoPosto posto={dados?.marca} size={46} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="truncate" style={{ display: "block", fontSize: 17, fontWeight: 700, color: "var(--pj-text)" }}>{dados ? dados.marca || "Posto" : falhou ? "Sem preços agora" : "A ver os preços…"}</span>
          <span className="truncate" style={{ display: "block", fontSize: 14, color: "var(--pj-text-muted)" }}>{exata && dados.distancia ? `a ${String(dados.distancia).replace(".", ",")} km` : "por litro"}{dados?.desconto ? " · com o teu desconto" : ""}</span>
        </span>
        <span className="font-display pj-num" style={{ fontSize: 30, fontWeight: 600, letterSpacing: "-0.03em", color: "var(--pj-brand-ink)", whiteSpace: "nowrap" }}>{dados ? `${eur(dados.preco, 3)} €` : ""}</span>
      </div>
      <div className="flex" style={{ gap: 8, marginTop: 14 }}>
        {exata && dados.lat && dados.lon
          ? <a href={urlNavegar(dados)} target="_blank" rel="noopener" onClick={() => ev("navegar")} className="pj-tap press flex items-center justify-center no-underline" style={{ ...BOTAO, background: "var(--pj-brand)", color: "#fff" }}><Navigation size={17} aria-hidden="true" /> Ir para lá</a>
          : <button type="button" disabled={aLocalizar} onClick={() => { ev("localizar"); pedirLocalizacao(); }} className="pj-tap press flex items-center justify-center" style={{ ...BOTAO, border: 0, background: "var(--pj-brand)", color: "#fff" }}><LocateFixed size={17} aria-hidden="true" /> {aLocalizar ? "A localizar…" : "Perto de mim"}</button>}
        <button type="button" onClick={() => { ev("ver_postos"); onVerPostos(); }} className="pj-tap press flex items-center justify-center" style={{ ...BOTAO, border: 0, background: "var(--pj-subtle)", color: "var(--pj-text)" }}>Outros postos</button>
      </div>
      <div className="flex flex-wrap items-baseline" style={{ columnGap: 6, minHeight: 20, marginTop: 10, fontSize: 13, color: "var(--pj-text-faint)" }}>
        {idade?.iso && <><span>{idade.rotulo.replace(/^Preços DGEG · c/, "C")} ·</span><FonteOficial fontes="dgeg" /></>}
      </div>
    </section>
  );
}

/* atalhos: [{ id, icon, nome, valor?, texto, ir, alerta?, soMovel? }], já por ordem. */
export function AtalhosVolta({ atalhos }) {
  return (
    <section aria-label="Os teus atalhos" className="anim-up anim-up-2" style={{ marginTop: 14 }}>
      <div className="grid grid-cols-2" style={{ gap: 10 }}>
        {atalhos.map((a) => (
          <button key={a.id} type="button" onClick={() => { evento("inicio_atalho", { id: a.id, com_valor: !!a.valor }); a.ir(); }} className={`pj-tap press flex flex-col text-left ${a.soMovel ? "lg:hidden" : ""}`}
            style={{ minWidth: 0, minHeight: 118, padding: "14px 14px 13px", borderRadius: 20, background: "var(--pj-card)", border: `1px solid ${a.alerta ? "var(--pj-warn)" : "var(--pj-border)"}` }}>
            <span className="flex items-center w-full" style={{ gap: 8, color: "var(--pj-brand-ink)" }}>
              <a.icon size={20} strokeWidth={1.9} aria-hidden="true" style={{ flex: "none" }} />
              {a.valor && <span className="truncate" style={{ fontSize: 14, fontWeight: 600, color: "var(--pj-text-muted)" }}>{a.nome}</span>}
            </span>
            <span className={a.valor ? "font-display pj-num" : ""} style={{ marginTop: "auto", paddingTop: 10, fontSize: a.valor ? 25 : 16, fontWeight: a.valor ? 600 : 700, lineHeight: 1.15, letterSpacing: a.valor ? "-0.025em" : 0, color: "var(--pj-text)" }}>{a.valor || a.nome}</span>
            <span style={{ marginTop: 3, fontSize: 14, lineHeight: 1.3, color: a.alerta ? "var(--pj-warn)" : "var(--pj-text-muted)", fontWeight: a.alerta ? 600 : 400 }}>{a.texto}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/* Só depois de haver um "perto", e uma vez por concelho. */
const LS_EMAIL_COMB = "poupeja_email_combustivel";
export function EmailCombustivel({ dados }) {
  const [aberto, setAberto] = useState(false);
  const [subscrito, setSubscrito] = useState(null);
  useEffect(() => { try { setSubscrito(localStorage.getItem(LS_EMAIL_COMB)); } catch {} }, []);
  if (!dados?.concelho || dados.nivel === "pais" || subscrito === dados.concelho.slug) return null;
  if (aberto) return <SubscreverCombustivel concelho={dados.concelho.slug} nome={dados.concelho.nome} destaqueAlerta onFeito={() => { try { localStorage.setItem(LS_EMAIL_COMB, dados.concelho.slug); } catch {} }} />;
  return (
    <button type="button" onClick={() => { evento("inicio_combustivel", { acao: "email_abrir", nivel: dados.nivel }); setAberto(true); }} className="pj-tap press flex items-center w-full text-left"
      style={{ gap: 14, marginTop: 14, padding: 16, borderRadius: 20, border: 0, background: "var(--pj-brand-wash)" }}>
      <Mail size={24} aria-hidden="true" style={{ color: "var(--pj-brand-ink)", flex: "none" }} />
      <span className="flex-1 min-w-0">
        <span style={{ display: "block", fontSize: 16, fontWeight: 700, color: "var(--pj-text)" }}>Sabe antes de o combustível subir</span>
        <span style={{ display: "block", fontSize: 14, color: "var(--pj-text-muted)", lineHeight: 1.4, marginTop: 2 }}>Email à sexta quando vai subir, e à segunda os postos mais baratos de {dados.concelho.nome}.</span>
      </span>
      <ChevronRight size={18} aria-hidden="true" style={{ color: "var(--pj-brand-ink)", flex: "none" }} />
    </button>
  );
}
