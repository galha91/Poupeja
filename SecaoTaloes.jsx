import { useState, useRef } from "react";
import dynamic from "next/dynamic";
import { comprimirImagem } from "./lib/imagem";
import { evento } from "./lib/analytics";
import {
  Camera, Upload, Receipt, ShieldCheck, ShoppingCart,
  X, TrendingUp, Package, Check, Trash2, Image, ChevronRight, Loader2, Euro,
} from "lucide-react";
import { eur } from "./lib/formato";

// Garantias: ecrã próprio (dados e fotos só no dispositivo), carregado ao abrir a aba
const GarantiasLista = dynamic(() => import("./GarantiasLista"), {
  loading: () => <div className="mx-4 h-40 rounded-2xl animate-pulse" style={{ background: "var(--pj-subtle)" }} />,
});

const STORAGE_KEY = "poupeja_taloes";

function lerTaloes() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { return []; }
}
function guardarTaloes(lista) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(lista)); } catch {}
}

function diasRestantes(dataExpiracao) {
  if (!dataExpiracao) return null;
  return Math.ceil((new Date(dataExpiracao) - new Date()) / 86400000);
}


/* ── Modal guardar ── */
function ModalGuardar({ onFechar, onGuardar, modo }) {
  const cameraRef  = useRef(null);
  const galeriaRef = useRef(null);
  const [fase, setFase]               = useState("foto");
  const [preview, setPreview]         = useState(null);
  const [valorPoupado, setValorPoupado] = useState("");
  const [lendo, setLendo]             = useState(false);
  const [nome, setNome]               = useState("");
  const [dataCompra, setDataCompra]   = useState(new Date().toISOString().split("T")[0]);

  async function lerValorTalao(base64) {
    let ok = false;
    try {
      const res = await fetch("/api/ler-talao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imagem: base64 }),
      });
      const data = await res.json();
      // suporta resposta nova {poupanca} e antiga {valor}
      const v = data.poupanca ?? data.valor ?? null;
      if (v !== null && !isNaN(parseFloat(v))) {
        setValorPoupado(parseFloat(v).toFixed(2));
        ok = true;
      }
      if (data.loja && !nome) setNome(data.loja);
      if (data.data) setDataCompra(data.data);
    } catch {}
    evento("receipt_scanned", { ok });
    setLendo(false);
    setFase("confirmar");
  }

  function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    comprimirImagem(file).then(dataUrl => {
      setPreview(dataUrl);
      setLendo(true);
      setFase("lendo");
      lerValorTalao(dataUrl);
    }).catch(() => {});
    e.target.value = "";
  }

  function confirmar() {
    const valor = valorPoupado ? parseFloat(valorPoupado.replace(",", ".")) : null;
    onGuardar(preview, { nome: nome.trim(), dataCompra, valorPoupado: isNaN(valor) ? null : valor });
    onFechar();
  }

  const fecharSafe = (fase === "foto" || fase === "lendo") ? onFechar : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      style={{ background: "rgba(20,35,28,0.45)", backdropFilter: "blur(4px)" }}
      onClick={fecharSafe}
    >
      <div
        className="w-full max-w-md rounded-t-3xl p-6 pb-10 max-h-[90vh] overflow-y-auto no-scrollbar"
        style={{ background: "var(--pj-surface)" }}
        onClick={e => e.stopPropagation()}
      >
        <input ref={cameraRef}  type="file" accept="image/*" capture="environment" style={{ display: "none" }} onChange={handleFile} />
        <input ref={galeriaRef} type="file" accept="image/*"                        style={{ display: "none" }} onChange={handleFile} />

        <div className="flex items-center justify-between mb-6">
          <p className="font-display" style={{ fontSize: "19px", fontWeight: 600, color: "var(--pj-text)" }}>
            Guardar talão
          </p>
          <button onClick={onFechar} className="pj-tap w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: "var(--pj-subtle)" }}>
            <X size={17} style={{ color: "var(--pj-text-muted)" }} />
          </button>
        </div>

        {/* ── fase: foto ── */}
        {fase === "foto" && !preview && (
          <>
            {modo === "compra" && (
              <div className="mb-5 rounded-2xl p-4 flex gap-2.5" style={{ background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}>
                <Receipt size={15} className="flex-shrink-0 mt-0.5" style={{ color: "var(--pj-brand-ink)" }} />
                <p className="text-[12px] leading-relaxed" style={{ color: "var(--pj-text-muted)" }}>
                  Fotografa o <strong style={{ color: "var(--pj-text)" }}>talão inteiro</strong>, incluindo o final onde aparece o <strong style={{ color: "var(--pj-text)" }}>total poupado</strong>. Assim lemos o valor automaticamente.
                  {" "}Do Lidl, serve também a captura do talão digital da app Lidl Plus.
                </p>
              </div>
            )}
            <p className="mb-4 text-[11px] leading-relaxed" style={{ color: "var(--pj-text-faint)" }}>
              A foto é lida por uma IA (Anthropic) só para ler o total e os artigos. Não fica guardada nos nossos servidores nem ligada à tua conta: fica apenas neste aparelho.{" "}
              <a href="/privacidade#resumo" target="_blank" rel="noopener" className="underline">Saber mais</a>
            </p>
            <div className="flex flex-col gap-3">
              <button
                onClick={() => cameraRef.current?.click()}
                className="press pj-tap w-full py-4 rounded-2xl text-white font-semibold flex items-center justify-center gap-2.5"
                style={{ background: "var(--pj-brand)" }}
              >
                <Camera size={20} /> Tirar foto ao talão
              </button>
              <button
                onClick={() => galeriaRef.current?.click()}
                className="press pj-tap w-full py-4 rounded-2xl font-semibold flex items-center justify-center gap-2.5"
                style={{ background: "var(--pj-card)", border: "1px solid var(--pj-border)", color: "var(--pj-text)" }}
              >
                <Upload size={20} style={{ color: "var(--pj-text-muted)" }} /> Escolher da galeria
              </button>
            </div>
            {/*
              Dizia só "A foto fica guardada em segurança no teu
              dispositivo." Era verdade quanto ao sítio onde a foto fica,
              mas quem lia concluía que ela não saía do telemóvel — e sai:
              passa uma vez por um serviço que lê os valores. Dizer as
              duas coisas custa uma linha e evita prometer o que não se
              cumpre.
            */}
            <p className="text-[11px] text-center mt-4 leading-relaxed" style={{ color: "var(--pj-text-faint)" }}>
              A foto é lida uma vez para tirar os valores e depois fica guardada
              só neste dispositivo — não é enviada para a tua conta.
              Os preços dos artigos (loja, artigo, preço e data, sem a foto nem
              quem a tirou) entram na comparação de preços, para todos.
            </p>
          </>
        )}

        {/* ── fase: lendo (OCR a decorrer) ── */}
        {fase === "lendo" && (
          <div className="flex flex-col items-center justify-center py-10 gap-4">
            {preview && <img src={preview} alt="talão" className="w-full rounded-2xl object-cover max-h-40 opacity-70" style={{ border: "1px solid var(--pj-border)" }} />}
            <div className="flex items-center gap-2.5" style={{ color: "var(--pj-text-muted)" }}>
              <Loader2 size={20} className="animate-spin" style={{ color: "var(--pj-brand-ink)" }} />
              <p className="text-sm font-semibold">A ler o talão…</p>
            </div>
          </div>
        )}

        {/* ── fase: confirmar compra ── */}
        {fase === "confirmar" && preview && (
          <div className="flex flex-col gap-4">
            <img src={preview} alt="talão" className="w-full rounded-2xl object-cover max-h-44" style={{ border: "1px solid var(--pj-border)" }} />

            <div>
              <p className="uppercase mb-2 flex items-center gap-1" style={{ fontSize: "11px", fontWeight: 600, letterSpacing: "0.09em", color: "var(--pj-text-faint)" }}>
                <Euro size={11} /> Valor poupado (€)
              </p>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={valorPoupado}
                onChange={e => setValorPoupado(e.target.value)}
                placeholder="Insere manualmente"
                className="w-full px-4 py-3.5 rounded-xl font-semibold text-base focus:outline-none transition-all"
                style={{ background: "var(--pj-card)", border: "1px solid var(--pj-border)", color: "var(--pj-text)" }}
              />
              {valorPoupado ? (
                <p className="text-[11px] font-semibold mt-1.5 flex items-center gap-1" style={{ color: "var(--pj-brand-ink)" }}>
                  <Check size={11} /> Valor lido automaticamente — podes editar se necessário.
                </p>
              ) : (
                <p className="text-[11px] mt-1.5" style={{ color: "var(--pj-text-faint)" }}>Não foi possível ler o valor. Insere manualmente (opcional).</p>
              )}
            </div>

            <button onClick={confirmar} className="press pj-tap w-full py-4 rounded-2xl text-white font-semibold flex items-center justify-center gap-2" style={{ background: "var(--pj-brand)" }}>
              <Check size={19} /> Guardar talão
            </button>
            <button onClick={() => { setPreview(null); setValorPoupado(""); setFase("foto"); }} className="press pj-tap w-full py-3 rounded-xl text-sm font-semibold" style={{ background: "var(--pj-subtle)", color: "var(--pj-text-muted)" }}>
              Tirar outra foto
            </button>
          </div>
        )}

      </div>
    </div>
  );
}

/* ── Card talão/garantia ── */
function CardTalao({ talao, onApagar }) {
  const dias = diasRestantes(talao.dataExpiracao);
  const cor   = dias === null ? null : dias > 60 ? "var(--pj-brand-ink)" : dias > 14 ? "var(--pj-text-faint)" : dias >= 0 ? "var(--pj-danger)" : "var(--pj-text-faint)";
  const bgCor = dias === null ? null : "#eeece4";
  const label = dias === null ? null : dias < 0 ? "Expirada" : dias === 0 ? "Expira hoje" : `${dias}d restantes`;

  return (
    <div className="overflow-hidden relative rounded-2xl" style={{ background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}>
      <button
        onClick={() => onApagar(talao.id)}
        className="pj-tap absolute top-2 right-2 z-10 w-7 h-7 rounded-lg flex items-center justify-center"
        style={{ background: "rgba(20,35,28,0.45)" }}
      >
        <Trash2 size={12} className="text-white" />
      </button>
      {/*
        Sem imagem quer dizer, quase sempre, que este talão foi criado
        noutro dispositivo: a fotografia não é sincronizada, fica onde foi
        tirada. Sem uma palavra a explicar, o marcador de posição lê-se
        como uma foto que se perdeu.
      */}
      {talao.imagem ? (
        <img src={talao.imagem} alt="talão" className="w-full h-28 object-cover" />
      ) : (
        <div className="w-full h-28 flex flex-col gap-1 items-center justify-center px-2" style={{ background: "var(--pj-subtle)" }}>
          <Image size={24} style={{ color: "var(--pj-text-faint)" }} />
          <span className="text-[10px] text-center leading-tight" style={{ color: "var(--pj-text-faint)" }}>
            Foto no dispositivo onde foi tirada
          </span>
        </div>
      )}
      <div className="p-3" style={{ borderTop: "1px solid var(--pj-subtle)" }}>
        <p className="text-[13px] font-semibold leading-snug line-clamp-1" style={{ color: "var(--pj-text)" }}>{talao.nome || "Talão"}</p>
        <p className="text-[11px] mt-0.5" style={{ color: "var(--pj-text-faint)" }}>{talao.dataCompra ? new Date(talao.dataCompra).toLocaleDateString("pt-PT") : talao.data}</p>
        {talao.valorPoupado != null && (
          <div className="mt-2 px-2 py-1 rounded-lg inline-flex" style={{ background: "var(--pj-subtle)" }}>
            <p className="text-[11px] font-semibold" style={{ color: "var(--pj-brand-ink)" }}>Poupou {eur(talao.valorPoupado, 2)} €</p>
          </div>
        )}
        {label && (
          <div className="mt-1.5 px-2 py-1 rounded-lg inline-flex" style={{ background: bgCor }}>
            <p className="text-[11px] font-semibold" style={{ color: cor }}>{label}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function EstadoVazio({ icon: Icon, titulo, descricao, corFundo, corIcone }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-8 text-center">
      <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4" style={{ background: corFundo }}>
        <Icon size={28} style={{ color: corIcone }} />
      </div>
      <p className="font-display text-base mb-1.5" style={{ fontWeight: 600, color: "var(--pj-text)" }}>{titulo}</p>
      <p className="text-[13px] leading-relaxed" style={{ color: "var(--pj-text-faint)" }}>{descricao}</p>
    </div>
  );
}

export default function SecaoTaloes({ inicioAba = "compras" }) {
  const [aba, setAba]       = useState(inicioAba);
  const [modal, setModal]   = useState(false);
  const [taloes, setTaloes] = useState(() => lerTaloes());

  function adicionarTalao(imagem, meta = {}) {
    const novo = {
      id: Date.now(),
      tipo: "compra",
      imagem,
      nome: meta.nome || "Talão",
      dataCompra: meta.dataCompra || null,
      duracao: meta.duracao || null,
      dataExpiracao: meta.dataExpiracao || null,
      valorPoupado: meta.valorPoupado ?? null,
      data: new Date().toLocaleDateString("pt-PT"),
      criadoEm: new Date().toISOString(),
    };
    const atualizado = [novo, ...taloes];
    setTaloes(atualizado);
    guardarTaloes(atualizado);
  }

  function apagarTalao(id) {
    const atualizado = taloes.filter(t => t.id !== id);
    setTaloes(atualizado);
    guardarTaloes(atualizado);
  }

  const compras   = taloes.filter(t => t.tipo === "compra");

  return (
    <div className="pb-28">

      {/* Tab switcher */}
      <div className="flex gap-1 p-1 rounded-2xl mx-4 mb-5" style={{ background: "var(--pj-subtle)" }}>
        {[
          { id: "compras",   label: "Compras",   icon: ShoppingCart },
          { id: "garantias", label: "Garantias", icon: ShieldCheck },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setAba(t.id)}
            className="pj-tap flex-1 py-2.5 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5"
            style={aba === t.id ? { background: "var(--pj-surface)", color: "var(--pj-text)" } : { color: "var(--pj-text-faint)" }}
          >
            <t.icon size={13} /> {t.label}
          </button>
        ))}
      </div>

      {/* COMPRAS */}
      {aba === "compras" && (
        <div className="anim-up">
          <div className="mx-4 mb-5 pb-5" style={{ borderBottom: "1px solid var(--pj-border)" }}>
            <p className="uppercase flex items-center gap-1.5" style={{ fontSize: "11px", fontWeight: 600, letterSpacing: "0.09em", color: "var(--pj-text-faint)" }}>
              <TrendingUp size={11} /> Talões guardados
            </p>
            <p className="font-display mt-1" style={{ fontSize: "40px", fontWeight: 600, color: "var(--pj-text)", lineHeight: 1.05 }}>{compras.length}</p>
            <p className="text-xs mt-1" style={{ color: "var(--pj-text-muted)" }}>{compras.length === 1 ? "talão" : "talões"} no histórico</p>
            {(() => {
              const totalPoupado = compras.reduce((acc, t) => acc + (t.valorPoupado ?? 0), 0);
              return totalPoupado > 0 ? (
                <div className="mt-4 pt-4" style={{ borderTop: "1px solid var(--pj-subtle)" }}>
                  <p className="uppercase" style={{ fontSize: "11px", fontWeight: 600, letterSpacing: "0.09em", color: "var(--pj-text-faint)" }}>Total poupado</p>
                  <p className="font-display mt-1" style={{ fontSize: "22px", fontWeight: 600, color: "var(--pj-brand-ink)" }}>{eur(totalPoupado, 2)} €</p>
                </div>
              ) : null;
            })()}
          </div>

          {/* O Mercadona e o sortido fixo do Lidl não têm preços online: só os talões. */}
          <div className="mx-4 mb-4 rounded-2xl p-4" style={{ background: "var(--pj-brand-wash)" }}>
            <p style={{ fontSize: 14, fontWeight: 600, color: "var(--pj-text)" }}>Compras no Mercadona ou no Lidl?</p>
            <p className="mt-1" style={{ fontSize: 12.5, color: "var(--pj-text-muted)", lineHeight: 1.5 }}>
              Não vendem tudo online, por isso os preços só existem no talão. Cada talão que lês põe esses preços na comparação de toda a gente,
              com a data do talão. Guardamos só os artigos e os preços: nunca o NIF, o cartão nem a morada da loja.
            </p>
          </div>

          <button onClick={() => setModal(true)}
            className="press pj-tap mx-4 mb-5 w-[calc(100%-2rem)] py-3.5 rounded-2xl text-white font-semibold flex items-center justify-center gap-2"
            style={{ background: "var(--pj-brand)" }}>
            <Camera size={17} /> Guardar novo talão
          </button>

          {compras.length === 0 ? (
            <div className="mx-4 rounded-2xl" style={{ background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}>
              <EstadoVazio icon={Receipt} titulo="Ainda não tens talões guardados"
                descricao="Tira foto ao próximo talão e começa a controlar as tuas compras."
                corFundo="#eeece4" corIcone="#0b6b4f" />
            </div>
          ) : (
            <div className="px-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
              {compras.map(t => <CardTalao key={t.id} talao={t} onApagar={apagarTalao} />)}
            </div>
          )}
        </div>
      )}

      {/* GARANTIAS */}
      {aba === "garantias" && <GarantiasLista />}

      {modal && (
        <ModalGuardar
          onFechar={() => setModal(false)}
          onGuardar={adicionarTalao}
          modo="compra"
        />
      )}
    </div>
  );
}
