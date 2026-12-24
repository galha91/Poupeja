import { useMemo, useState } from "react";
import { Dumbbell, ExternalLink, Heart, Search, Shirt, Smartphone, Store, Tag } from "lucide-react";
import { Chip } from "./UiSimples";
import { getUrlLoja } from "./afiliados";
import { PROMOCOES } from "./lib/lojas-data";

const FAV_KEY = "poupeja_favoritos_lojas";
function lerFavs() { try { return new Set(JSON.parse(localStorage.getItem(FAV_KEY) || "[]")); } catch { return new Set(); } }
function guardarFavs(s) { try { localStorage.setItem(FAV_KEY, JSON.stringify([...s])); } catch {} }

const LOJAS = {
  moda: [
    { nome: "Benetton",      dominio: "benetton.com",       cor: "#00a04a", url: "https://pt.benetton.com/" },
    { nome: "Bershka",       dominio: "bershka.com",        cor: "#000000", url: "https://www.bershka.com/pt/" },
    { nome: "C&A",           dominio: "c-and-a.com",        cor: "#003a78", url: "https://www.c-and-a.com/eu/en/shop" },
    { nome: "Calvin Klein",  dominio: "calvinklein.pt",     cor: "#000000", url: "https://www.calvinklein.pt/" },
    { nome: "Calzedonia",    dominio: "calzedonia.com",     cor: "#c8102e", url: "https://www.calzedonia.com/pt/" },
    { nome: "H&M",           dominio: "hm.com",             cor: "#e50010", url: "https://www2.hm.com/pt_pt/index.html" },
    { nome: "Lanidor",       dominio: "lanidor.com",        cor: "#b8312f", url: "https://www.lanidor.com/" },
    { nome: "Lefties",       dominio: "lefties.com",        cor: "#000000", url: "https://www.lefties.com/pt/" },
    { nome: "Levi's",        dominio: "levi.com",           cor: "#d6001c", url: "https://levi.pt/" },
    { nome: "Mango",         dominio: "mango.com",          cor: "#000000", url: "https://shop.mango.com/pt/pt" },
    { nome: "Massimo Dutti", dominio: "massimodutti.com",   cor: "#7a6a55", url: "https://www.massimodutti.com/pt/" },
    { nome: "MO",            dominio: "mo-online.com",      cor: "#e2001a", url: "https://www.mo-online.com/pt/" },
    { nome: "Parfois",       dominio: "parfois.com",        cor: "#d4a05a", url: "https://www.parfois.com/pt/pt/home/" },
    { nome: "Primark",       dominio: "primark.com",        cor: "#0066b3", url: "https://www.primark.com/pt-pt" },
    { nome: "Pull&Bear",     dominio: "pullandbear.com",    cor: "#000000", url: "https://www.pullandbear.com/pt/" },
    { nome: "Quebramar",     dominio: "quebramar.com",      cor: "#00427a", url: "https://www.quebramar.com/" },
    { nome: "Sacoor",        dominio: "sacoorbrothers.com", cor: "#16243f", url: "https://pt.sacoorbrothers.com/" },
    { nome: "Salsa",         dominio: "salsajeans.com",     cor: "#003da5", url: "https://www.salsajeans.com/pt" },
    { nome: "Springfield",   dominio: "myspringfield.com",  cor: "#1d4f3f", url: "https://www.myspringfield.com/pt/" },
    { nome: "Stradivarius",  dominio: "stradivarius.com",   cor: "#e84b7c", url: "https://www.stradivarius.com/pt/" },
    { nome: "Tiffosi",       dominio: "tiffosi.com",        cor: "#1a3c8c", url: "https://www.tiffosi.com/pt/" },
    { nome: "Tommy Hilfiger",dominio: "pt.tommy.com",       cor: "#002d72", url: "https://pt.tommy.com/" },
    { nome: "Women'secret",  dominio: "womensecret.com",    cor: "#e6447f", url: "https://womensecret.com/pt/pt" },
    { nome: "Zara",          dominio: "zara.com",           cor: "#000000", url: "https://www.zara.com/pt/" },
    { nome: "Zippy",         dominio: "zippyonline.com",    cor: "#ffb200", url: "https://www.zippyonline.com/pt/" },
  ],
  eletronica: [
    { nome: "Amazon",         dominio: "amazon.es",         cor: "#ff9900", url: "https://www.amazon.es/" },
    { nome: "Apple",          dominio: "apple.com",         cor: "#555555", url: "https://www.apple.com/pt/shop" },
    { nome: "Auchan",         dominio: "auchan.pt",         cor: "#e2001a", url: "https://www.auchan.pt/" },
    { nome: "Darty",          dominio: "darty.pt",          cor: "#e2001a", url: "https://www.darty.pt/" },
    { nome: "El Corte Inglés",dominio: "elcorteingles.pt",  cor: "#00803e", url: "https://www.elcorteingles.pt/" },
    { nome: "Fnac",           dominio: "fnac.pt",           cor: "#e1a300", url: "https://www.fnac.pt/" },
    { nome: "Globaldata",     dominio: "globaldata.pt",     cor: "#0a4ea2", url: "https://www.globaldata.pt/" },
    { nome: "PC Diga",        dominio: "pcdiga.com",        cor: "#0066b3", url: "https://www.pcdiga.com/" },
    { nome: "PCComponentes",  dominio: "pccomponentes.pt",  cor: "#ff6000", url: "https://www.pccomponentes.pt/" },
    { nome: "Radio Popular",  dominio: "radiopopular.pt",   cor: "#e2001a", url: "https://www.radiopopular.pt/" },
    { nome: "Samsung",        dominio: "samsung.com",       cor: "#1428a0", url: "https://www.samsung.com/pt/" },
    { nome: "Techinn",        dominio: "tradeinn.com",      cor: "#3b7dc4", url: "https://www.tradeinn.com/techinn/pt" },
    { nome: "Worten",         dominio: "worten.pt",         cor: "#e30613", url: "https://www.worten.pt/" },
    { nome: "Xiaomi",         dominio: "mi.com",            cor: "#ff6700", url: "https://www.xiaomistore.pt/" },
  ],
  desporto: [
    { nome: "Adidas",       dominio: "adidas.pt",       cor: "#000000", url: "https://www.adidas.pt/" },
    { nome: "Decathlon",    dominio: "decathlon.pt",    cor: "#0082c3", url: "https://www.decathlon.pt/" },
    { nome: "Foot Locker",  dominio: "footlocker.pt",   cor: "#000000", url: "https://www.footlocker.pt/" },
    { nome: "JD Sports",    dominio: "jdsports.pt",     cor: "#000000", url: "https://www.jdsports.pt/" },
    { nome: "New Balance",  dominio: "newbalance.pt",   cor: "#cf0a2c", url: "https://www.newbalance.pt/" },
    { nome: "Nike",         dominio: "nike.com",        cor: "#000000", url: "https://www.nike.com/pt/" },
    { nome: "Puma",         dominio: "puma.com",        cor: "#000000", url: "https://eu.puma.com/pt/en" },
    { nome: "Reebok",       dominio: "reebok.com",      cor: "#e21836", url: "https://www.reebok.eu/" },
    { nome: "Sport Zone",   dominio: "sprintersports.com", cor: "#e2001a", url: "https://www.sprintersports.com/pt" },
    { nome: "Sportsdirect", dominio: "sportsdirect.com",cor: "#003f87", url: "https://www.sportsdirect.pt/" },
    { nome: "Tradeinn",     dominio: "tradeinn.com",    cor: "#3b7dc4", url: "https://www.tradeinn.com/" },
  ],
};

const CATS = [["moda", "Moda", Shirt], ["eletronica", "Eletrónica", Smartphone], ["desporto", "Desporto", Dumbbell]];
/* Uma loja, um cartão: a que tem página de saldos traz esse link também. */
const SALDOS = new Map(PROMOCOES.map((p) => [p.nome, p]));
const TODAS = (() => {
  const m = new Map();
  for (const [cat] of CATS) for (const l of LOJAS[cat]) m.set(l.nome, m.has(l.nome) ? { ...m.get(l.nome), cats: [...m.get(l.nome).cats, cat] } : { ...l, cats: [cat] });
  for (const p of PROMOCOES) if (!m.has(p.nome)) m.set(p.nome, { ...p, cats: [] });
  return [...m.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
})();
const simples = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/* O ícone do site da própria loja; sem ele, uma montra. Nunca iniciais. */
function Icone({ dominio }) {
  const [falhou, setFalhou] = useState(false);
  return (
    <span aria-hidden="true" className="flex items-center justify-center" style={{ width: 48, height: 48, flex: "none", overflow: "hidden", borderRadius: 14, background: "#fff", border: "1px solid var(--pj-border)", color: "#0b6b4f" }}>
      {falhou ? <Store size={24} strokeWidth={1.8} /> : <img ref={(i) => { if (i?.complete && !i.naturalWidth) setFalhou(true); }} src={`https://www.google.com/s2/favicons?domain=${dominio}&sz=128`} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFalhou(true)} style={{ width: 32, height: 32, objectFit: "contain" }} />}
    </span>
  );
}

function Loja({ loja, fav, onFav }) {
  const saldos = SALDOS.get(loja.nome);
  const abrir = (l) => window.open(getUrlLoja(l), "_blank", "noopener,noreferrer");
  return (
    <li className="flex items-center" style={{ minHeight: 72, borderTop: "1px solid var(--pj-border)" }}>
      <button type="button" onClick={() => abrir(loja)} className="pj-tap flex items-center text-left" style={{ flex: 1, minWidth: 0, gap: 13, minHeight: 64, padding: 0, border: 0, background: "none", color: "var(--pj-text)" }}>
        <Icone dominio={loja.dominio} />
        <span className="truncate" style={{ fontSize: 17, fontWeight: 600 }}>{loja.nome}</span>
      </button>
      {saldos && <button type="button" onClick={() => abrir(saldos)} aria-label={`Promoções da ${loja.nome}`} className="pj-tap press flex items-center" style={{ flex: "none", gap: 6, minHeight: 44, padding: "0 13px", border: 0, borderRadius: 14, background: "var(--pj-brand-wash)", color: "var(--pj-brand-ink)", fontSize: 15, fontWeight: 700 }}><Tag size={15} aria-hidden="true" /> Saldos</button>}
      <button type="button" aria-pressed={fav} aria-label={fav ? `Tirar ${loja.nome} das favoritas` : `Guardar ${loja.nome} nas favoritas`} onClick={() => onFav(loja.nome)} className="pj-tap press flex items-center justify-center" style={{ width: 48, height: 48, flex: "none", border: 0, background: "none", color: fav ? "var(--pj-danger)" : "var(--pj-text-faint)" }}>
        <Heart key={fav ? "s" : "n"} className={fav ? "pj-visto" : ""} size={21} fill={fav ? "currentColor" : "none"} aria-hidden="true" />
      </button>
    </li>
  );
}

export default function SecaoLojas() {
  const [filtro, setFiltro] = useState("todas");
  const [texto, setTexto] = useState("");
  const [favs, setFavs] = useState(() => lerFavs());

  function toggleFav(nome) {
    const nova = new Set(favs);
    nova.has(nome) ? nova.delete(nome) : nova.add(nome);
    setFavs(nova);
    guardarFavs(nova);
  }
  const q = simples(texto.trim());
  const lista = useMemo(() => {
    const l = q ? TODAS.filter((x) => simples(x.nome).includes(q)) : TODAS.filter((x) => filtro === "todas" || (filtro === "saldos" ? SALDOS.has(x.nome) : x.cats.includes(filtro)));
    // As favoritas vêm primeiro: é por elas que se volta.
    return [...l.filter((x) => favs.has(x.nome)), ...l.filter((x) => !favs.has(x.nome))];
  }, [q, filtro, favs]);

  return (
    <div className="pb-28">
      <div className="pj-topo" style={{ margin: "16px 16px 0", padding: 20, borderRadius: 24, background: "#084c39" }}>
        <h2 className="font-display" style={{ margin: 0, fontSize: 28, fontWeight: 600, lineHeight: 1.1, letterSpacing: "-0.025em", color: "#fff" }}>Vai direto à loja, ou aos saldos.</h2>
        <label className="pj-claro flex items-center" style={{ gap: 10, minHeight: 56, marginTop: 16, padding: "0 16px", borderRadius: 16, background: "#fff" }}>
          <Search size={19} aria-hidden="true" style={{ flex: "none", color: "#0b6b4f" }} />
          <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={`Procurar em ${TODAS.length} lojas`} aria-label="Procurar uma loja" style={{ flex: 1, minWidth: 0, border: 0, outline: "none", background: "transparent", fontSize: 17, color: "#14231c" }} />
        </label>
      </div>
      <div className="flex overflow-x-auto no-scrollbar" role="group" aria-label="Tipo de loja" style={{ gap: 8, padding: "14px 16px 8px" }}>
        {[["todas", "Todas"], ["saldos", "Com saldos"], ...CATS.map(([id, nome]) => [id, nome])].map(([id, nome]) => (
          <span key={id} className="flex-none" style={{ whiteSpace: "nowrap" }}><Chip ativo={!q && filtro === id} onClick={() => { setTexto(""); setFiltro(id); }}>{nome}</Chip></span>
        ))}
      </div>
      <ul className="mx-4 lg:grid lg:grid-cols-2 lg:gap-x-8" style={{ listStyle: "none", margin: "4px 16px 0", padding: 0 }}>{lista.map((l) => <Loja key={l.nome} loja={l} fav={favs.has(l.nome)} onFav={toggleFav} />)}</ul>
      {lista.length === 0 && <p style={{ padding: "20px 24px", fontSize: 16, textAlign: "center", color: "var(--pj-text-muted)" }}>Não temos essa loja.</p>}
      <p className="flex items-center justify-center" style={{ gap: 6, margin: "20px 16px 0", fontSize: 14, color: "var(--pj-text-muted)" }}><ExternalLink size={15} aria-hidden="true" /> Abrem no site oficial de cada loja</p>
    </div>
  );
}
