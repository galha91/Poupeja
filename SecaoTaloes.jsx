import { useState, useRef } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { comprimirImagem } from "./lib/imagem";
import { evento } from "./lib/analytics";
import { temConsentimentoIA } from "./lib/consentimentoIA";
import ConsentimentoIA from "./ConsentimentoIA";
import {
  Camera, Upload, Receipt, ShieldCheck, ShoppingCart,
  X, Check, Trash2, Image, Loader2,
} from "lucide-react";
import ValorVivo from "./ValorVivo";
import { NUMERO_GRANDE, BotaoPrincipal, Separadores } from "./UiSimples";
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
  const [leitura, setLeitura]         = useState(null); // null (sem IA) | "ok" | "falhou"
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
    setLeitura(ok ? "ok" : "falhou");
    setLendo(false);
    setFase("confirmar");
  }

  function lerComIA(dataUrl) {
    setLendo(true);
    setFase("lendo");
    lerValorTalao(dataUrl);
  }

  function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    comprimirImagem(file).then(dataUrl => {
      setPreview(dataUrl);
      setLeitura(null);
      // Sem autorização, a foto não sai do aparelho.
      if (temConsentimentoIA("talao")) lerComIA(dataUrl);
      else setFase("consentimento");
    }).catch(() => {});
    e.target.value = "";
  }

  function confirmar() {
    const valor = valorPoupado ? parseFloat(valorPoupado.replace(",", ".")) : null;
    onGuardar(preview, { nome: nome.trim(), dataCompra, valorPoupado: isNaN(valor) ? null : valor });
    onFechar();
  }

  const fecharSafe = (fase === "foto" || fase === "lendo") ? onFechar : undefined;

  // No body: dentro do ecrã, o topo verde tapava o título e o botão de fechar.
  return createPortal(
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
          <p className="font-display" style={{ fontSize: "24px", fontWeight: 600, color: "var(--pj-text)" }}>
            Guardar talão
          </p>
          <button onClick={onFechar} aria-label="Fechar" className="pj-tap w-11 h-11 rounded-xl flex items-center justify-center" style={{ background: "var(--pj-subtle)" }}>
            <X size={17} style={{ color: "var(--pj-text-muted)" }} />
          </button>
        </div>

        {/* ── fase: foto ── */}
        {fase === "foto" && !preview && (
          <>
            {modo === "compra" && (
              <div className="mb-5 rounded-2xl p-4 flex gap-2.5" style={{ background: "var(--pj-card)", border: "1px solid var(--pj-border)" }}>
                <Receipt size={15} className="flex-shrink-0 mt-0.5" style={{ color: "var(--pj-brand-ink)" }} />
                <p className="text-[15px] leading-relaxed" style={{ color: "var(--pj-text-muted)" }}>
                  Fotografa o <strong style={{ color: "var(--pj-text)" }}>talão inteiro</strong>, incluindo o final onde aparece o <strong style={{ color: "var(--pj-text)" }}>total poupado</strong>. Assim lemos o valor automaticamente.
                  {" "}Do Lidl, serve também a captura do talão digital da app Lidl Plus.
                </p>
              </div>
            )}
            <p className="mb-4 text-[14px] leading-relaxed" style={{ color: "var(--pj-text-faint)" }}>
              Se autorizares, a foto é lida por uma IA (Anthropic) só para ler o total e os artigos. Não fica guardada nos nossos servidores nem ligada à tua conta: fica apenas neste aparelho.{" "}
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
            <p className="text-[14px] text-center mt-4 leading-relaxed" style={{ color: "var(--pj-text-faint)" }}>
              A foto fica guardada só neste dispositivo e não é enviada para a tua
              conta. Se for lida pela IA, os preços dos artigos (loja, artigo, preço e data, sem a foto nem
              quem a tirou) entram na comparação de preços, para todos.
            </p>
          </>
        )}

        {/* ── fase: autorizar o envio à IA (só na primeira vez) ── */}
        {fase === "consentimento" && preview && (
          <ConsentimentoIA finalidade="talao" onPermitir={() => lerComIA(preview)} onRecusar={() => setFase("confirmar")} />
        )}

        {/* ── fase: lendo (OCR a decorrer) ── */}
        {fase === "lendo" && (
          <div className="flex flex-col items-center justify-center py-10 gap-4">
            {preview && <img src={preview} alt="talão" className="w-full rounded-2xl object-cover max-h-40 opacity-70" style={{ border: "1px solid var(--pj-border)" }} />}
            <div className="flex items-center gap-2.5" style={{ color: "var(--pj-text-muted)" }}>
              <Loader2 size={20} className="animate-spin" style={{ color: "var(--pj-brand-ink)" }} />
              <p className="text-[15px] font-semibold">A ler o talão…</p>
            </div>
          </div>
        )}

        {/* ── fase: confirmar compra ── */}
        {fase === "confirmar" && preview && (
          <div className="flex flex-col gap-4">
            <img src={preview} alt="talão" className="w-full rounded-2xl object-cover max-h-44" style={{ border: "1px solid var(--pj-border)" }} />

            <div>
              <p className="mb-2" style={{ fontSize: 15, fontWeight: 600, color: "var(--pj-text)" }}>
                Valor poupado (€)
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
              {leitura === "ok" && valorPoupado ? (
                <p className="text-[14px] font-semibold mt-1.5 flex items-center gap-1" style={{ color: "var(--pj-brand-ink)" }}>
                  <Check size={11} /> Valor lido automaticamente. Podes editar se necessário.
                </p>
              ) : (
                <p className="text-[14px] mt-1.5" style={{ color: "var(--pj-text-faint)" }}>{leitura === "falhou" ? "Não foi possível ler o valor. Insere manualmente (opcional)." : "Vem no fim do talão. É opcional."}</p>
              )}
            </div>

            <button onClick={confirmar} className="press pj-tap w-full py-4 rounded-2xl text-white font-semibold flex items-center justify-center gap-2" style={{ background: "var(--pj-brand)" }}>
              <Check size={19} /> Guardar talão
            </button>
            <button onClick={() => { setPreview(null); setValorPoupado(""); setFase("foto"); }} className="press pj-tap w-full py-3 rounded-xl text-[15px] font-semibold" style={{ background: "var(--pj-subtle)", color: "var(--pj-text-muted)" }}>
              Tirar outra foto
            </button>
          </div>
        )}

      </div>
    </div>,
    document.body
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
        aria-label="Apagar talão"
        className="pj-tap absolute top-2 right-2 z-10 w-11 h-11 rounded-xl flex items-center justify-center"
        style={{ background: "rgba(20,35,28,0.45)" }}
      >
        <Trash2 size={17} className="text-white" />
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
          <span className="text-[13px] text-center leading-tight" style={{ color: "var(--pj-text-faint)" }}>
            Foto no dispositivo onde foi tirada
          </span>
        </div>
      )}
      <div className="p-3" style={{ borderTop: "1px solid var(--pj-subtle)" }}>
        <p className="text-[16px] font-semibold leading-snug line-clamp-1" style={{ color: "var(--pj-text)" }}>{talao.nome || "Talão"}</p>
        <p className="text-[14px] mt-0.5" style={{ color: "var(--pj-text-faint)" }}>{talao.dataCompra ? new Date(talao.dataCompra).toLocaleDateString("pt-PT") : talao.data}</p>
        {talao.valorPoupado != null && (
          <div className="mt-2 px-2 py-1 rounded-lg inline-flex" style={{ background: "var(--pj-subtle)" }}>
            <p className="text-[14px] font-semibold" style={{ color: "var(--pj-brand-ink)" }}>Poupou {eur(talao.valorPoupado, 2)} €</p>
          </div>
        )}
        {label && (
          <div className="mt-1.5 px-2 py-1 rounded-lg inline-flex" style={{ background: bgCor }}>
            <p className="text-[14px] font-semibold" style={{ color: cor }}>{label}</p>
          </div>
        )}
      </div>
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
  const totalPoupado = compras.reduce((soma, t) => soma + (t.valorPoupado ?? 0), 0);

  return (
    <div className="pb-28">

      <Separadores valor={aba} onChange={setAba} opcoes={[
        { id: "compras", label: "Compras", icon: ShoppingCart },
        { id: "garantias", label: "Garantias", icon: ShieldCheck },
      ]} />

      {/* COMPRAS */}
      {aba === "compras" && (
        <div className="px-4">
          {compras.length === 0 ? (
            <>
              <p style={{ margin: "0 0 16px", fontSize: 17, lineHeight: 1.45, color: "var(--pj-text)" }}>Fotografa o talão inteiro. Lemos quanto poupaste, que vem escrito no fim.</p>
              <BotaoPrincipal onClick={() => setModal(true)}><Camera size={20} aria-hidden="true" /> Guardar um talão</BotaoPrincipal>
            </>
          ) : (
            <>
              <p style={{ margin: 0, fontSize: 16, color: "var(--pj-text-muted)" }}>{totalPoupado > 0 ? `Poupaste em ${compras.length} ${compras.length === 1 ? "talão" : "talões"}` : "Talões guardados"}</p>
              <p className="font-display pj-num" aria-live="polite" style={{ ...NUMERO_GRANDE, margin: "2px 0 16px", color: "var(--pj-text)" }}>{totalPoupado > 0 ? <><ValorVivo v={totalPoupado} ms={900} /> €</> : compras.length}</p>
              <BotaoPrincipal onClick={() => setModal(true)}><Camera size={20} aria-hidden="true" /> Guardar outro talão</BotaoPrincipal>
            </>
          )}

          {compras.length > 0 && <div className="grid grid-cols-2 lg:grid-cols-4" style={{ gap: 10, marginTop: 14 }}>{compras.map(t => <CardTalao key={t.id} talao={t} onApagar={apagarTalao} />)}</div>}

          {/* O Mercadona e o sortido fixo do Lidl não têm preços online: só os talões. */}
          <div style={{ marginTop: 26, paddingTop: 18, borderTop: "1px solid var(--pj-border)" }}>
            <p style={{ margin: 0, fontSize: 17, fontWeight: 700, color: "var(--pj-text)" }}>Compras no Mercadona ou no Lidl?</p>
            <p style={{ margin: "6px 0 0", fontSize: 15, color: "var(--pj-text-muted)", lineHeight: 1.5 }}>
              Não vendem tudo online, por isso os preços só existem no talão. Cada talão que lês põe esses preços na comparação de toda a gente,
              com a data do talão. Guardamos só os artigos e os preços: nunca o NIF, o cartão nem a morada da loja.
            </p>
          </div>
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
