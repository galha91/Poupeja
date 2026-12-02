import { useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import localFont from 'next/font/local';
import { URL_SITE } from '../lib/site';
import { modoExecucao } from '../lib/plataforma';
import AvisoCookies from '../AvisoCookies';
import { metrica } from '../lib/analytics';
import { classificarOrigem, origemEtiqueta, campanhaValida } from '../lib/visitas';

/*
 * Fontes servidas pelo próprio site (next/font), em vez do Google Fonts.
 *
 * 02/12/2026: ~20% das visitas ao Início tinham a página a saltar (CLS).
 * Com o Google Fonts e display=swap, o texto aparecia em Times/Arial e
 * trocava para Fraunces/DM Sans quando a fonte chegava — títulos de 25 px e
 * números de 78 px mudavam de largura e altura e empurravam tudo. O
 * next/font gera uma fonte de recurso com as mesmas medidas (size-adjust),
 * e a troca deixa de mexer na página. Bónus: menos uma ligação externa ao
 * Google (mais rápido, e o IP do visitante deixa de ir para lá).
 */
const fonteTexto = localFont({
  src: [
    { path: '../node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-opsz-normal.woff2', style: 'normal', weight: '100 1000' },
    { path: '../node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-opsz-italic.woff2', style: 'italic', weight: '100 1000' },
  ],
  display: 'swap', fallback: ['system-ui', 'sans-serif'], adjustFontFallback: 'Arial', variable: '--font-texto',
});
const fonteTitulos = localFont({
  src: [{ path: '../node_modules/@fontsource-variable/fraunces/files/fraunces-latin-opsz-normal.woff2', style: 'normal', weight: '100 900' }],
  display: 'swap', fallback: ['Georgia', 'serif'], adjustFontFallback: 'Times New Roman', variable: '--font-titulos',
});

function temSessaoGuardada() {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      if (/^sb-.*-auth-token$/.test(localStorage.key(i) || '')) return true;
    }
  } catch (_) {}
  return false;
}
import '../styles/globals.css'

function MyApp({ Component, pageProps }) {
  const router = useRouter();

  // Contador de visitas sem cookies (ver pages/api/visita.js). Só o caminho e,
  // na primeira página da visita, o site de onde vieste.
  useEffect(() => {
    // Os dispositivos do dono ficam marcados e deixam de contar.
    let primeira = true;
    const contar = async (url) => {
      try {
        if (localStorage.getItem('poupeja_nao_contar') === '1') return;
      } catch (_) {}
      const ref = primeira ? document.referrer : 'interno';
      // Novo ou recorrente: só um bit, calculado neste aparelho (o primeiro dia
      // fica guardado aqui; o servidor nunca recebe a data).
      let rec = null;
      try {
        const hoje = new Date().toLocaleDateString('sv-SE');
        let primeiroDia = localStorage.getItem('poupeja_primeira_visita');
        if (!primeiroDia) { primeiroDia = hoje; localStorage.setItem('poupeja_primeira_visita', hoje); }
        rec = primeiroDia === hoje ? 'novo' : 'recorrente';
      } catch (_) {}
      const o = primeira ? new URLSearchParams(window.location.search).get('o') : null;
      // Primeiro toque deste aparelho (de onde veio da primeira vez): fica só
      // aqui; vai com o convidado quando ele entra na app (lib/convidado.js),
      // para o /admin medir a retenção por origem e por publicação.
      if (primeira) {
        try {
          if (!localStorage.getItem('poupeja_primeiro_toque')) {
            const origem = origemEtiqueta(o) || classificarOrigem(document.referrer, window.location.hostname);
            localStorage.setItem('poupeja_primeiro_toque', JSON.stringify({ origem: origem === 'interno' ? 'direto' : origem, campanha: campanhaValida(o) }));
          }
        } catch (_) {}
      }
      primeira = false;
      const headers = { 'Content-Type': 'application/json' };
      /*
       * O cliente do Supabase (~60 kB) vivia aqui, no _app — ou seja, em
       * TODAS as páginas, incluindo as públicas de SEO e a de quem nunca
       * criou conta. Só faz falta para mandar o token de quem tem sessão,
       * e uma sessão do Supabase deixa sempre uma chave "sb-…" no
       * localStorage. Sem essa chave, nem se descarrega.
       */
      try {
        if (temSessaoGuardada()) {
          const { supabase, supabaseConfigurado } = await import('../lib/supabase');
          if (supabaseConfigurado) {
            const { data } = await supabase.auth.getSession();
            if (data?.session?.access_token) headers.Authorization = `Bearer ${data.session.access_token}`;
          }
        }
      } catch (_) {}
      try {
        const r = await fetch('/api/visita', {
          method: 'POST',
          headers,
          body: JSON.stringify({ caminho: url.split(/[?#]/)[0], ref, o, modo: modoExecucao(), rec }),
          keepalive: true,
        });
        if (r.headers.get('X-Nao-Contar') === '1') localStorage.setItem('poupeja_nao_contar', '1');
      } catch (_) {}
    };
    contar(window.location.pathname);
    router.events.on('routeChangeComplete', contar);
    return () => router.events.off('routeChangeComplete', contar);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Tem de correr no primeiro carregamento: é o único momento em que o
  // referrer da app Android está disponível (ver lib/plataforma.js).
  // Aproveita-se para dizer ao GA de onde vem a sessão — sem isto, as
  // visitas da app e do site ficavam misturadas nos relatórios.
  useEffect(() => {
    const modo = modoExecucao();
    try { window.gtag?.('set', 'user_properties', { modo_app: modo }); } catch (_) {}
  }, []);

  useEffect(() => {
    // Firefox em navegação privada e algumas WebViews atiram "The operation
    // is insecure" (SecurityError) só de tocar em navigator.serviceWorker:
    // sem o try, o erro saía deste efeito e partia a página.
    try {
    if (!('serviceWorker' in navigator)) return;

    let recarregando = false;
    // Na primeira visita não há service worker a controlar a página; o
    // primeiro a assumir não traz versão nova, e recarregar aí apagava o
    // que a pessoa já tinha escrito (p. ex. numa calculadora).
    const tinhaControlador = !!navigator.serviceWorker.controller;

    // Quando um service worker novo assume o controlo, recarrega uma vez
    // para que o utilizador veja logo a versão mais recente.
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (recarregando || !tinhaControlador) return;
      recarregando = true;
      window.location.reload();
    });

    navigator.serviceWorker.register('/sw.js').then((reg) => {
      if (!reg) return; // alguns browsers embutidos resolvem sem registo
      const verificar = () => reg.update().catch(() => {});

      // Verifica se há atualização logo ao abrir
      verificar();

      // Se já houver um SW à espera, ativa-o imediatamente
      if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });

      // Quando encontra uma nova versão, ativa-a assim que estiver instalada
      reg.addEventListener('updatefound', () => {
        const novo = reg.installing;
        if (!novo) return;
        novo.addEventListener('statechange', () => {
          if (novo.state === 'installed' && navigator.serviceWorker.controller) {
            reg.waiting?.postMessage({ type: 'SKIP_WAITING' });
          }
        });
      });

      // Verifica sempre que a app volta a ficar visível — essencial para a
      // app instalada no ecrã principal, que muitas vezes é retomada (não
      // arrancada de novo) e não verificaria atualizações de outra forma.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') verificar();
      });
      window.addEventListener('focus', verificar);
      window.addEventListener('online', verificar);

      // Verificação periódica enquanto a app fica aberta (a cada 30 min)
      setInterval(verificar, 30 * 60 * 1000);
    }).catch(() => {});
    } catch {}
  }, []);

  // Erros no browser, contados por página (sem stack nem dados da pessoa):
  // mostram no /admin onde a app parte. No máximo 5 por carregamento.
  useEffect(() => {
    let n = 0;
    /*
     * 02/12/2026: dos 173 erros de "/" num mês, ~150 não eram da app: a
     * ponte Java das WebViews Android a fechar ("Java object is gone"),
     * carteiras cripto (ethereum, MetaMask), o leitor do Firefox iOS, o
     * Outlook/Bing a pré-visualizar links ("Object Not Found Matching Id")
     * e extensões (menus.update, runtime.sendMessage). Escondiam os reais.
     */
    const IGNORAR = /ResizeObserver loop|Script error\.|Load failed|NetworkError|Failed to fetch|AbortError|Java object is gone|ethereum|MetaMask|__firefox__|Object Not Found Matching Id|menus\.update|runtime\.sendMessage|M_ID/i;
    const registar = (msg, ficheiro) => {
      if (!msg || IGNORAR.test(msg) || /extension:\/\//.test(ficheiro || '')) return;
      // Depois de um deploy, a página aberta pede pedaços (chunks) que já não
      // existem e o ecrã fica partido. Recarrega uma vez (por 10 min) e
      // apanha a versão nova.
      if (/Loading chunk|ChunkLoadError|Loading CSS chunk/i.test(msg)) {
        try {
          const ultima = +sessionStorage.getItem('poupeja_recarga_chunk') || 0;
          if (Date.now() - ultima > 10 * 60 * 1000) {
            sessionStorage.setItem('poupeja_recarga_chunk', String(Date.now()));
            window.location.reload();
            return;
          }
        } catch {}
      }
      if (n >= 5) return;
      n++;
      metrica({ tipo: 'erro', chave: paginaAtual(), detalhe: String(msg) });
    };
    const aoErro = (e) => registar(e.message || e.error?.message, e.filename);
    const aoRejeitar = (e) => registar(e.reason?.message || (typeof e.reason === 'string' ? e.reason : ''));
    window.addEventListener('error', aoErro);
    window.addEventListener('unhandledrejection', aoRejeitar);
    return () => { window.removeEventListener('error', aoErro); window.removeEventListener('unhandledrejection', aoRejeitar); };
  }, []);

  // Aplica/atualiza o tema escuro quando a preferência muda noutra parte da app
  useEffect(() => {
    function aplicarTema() {
      try {
        const p = JSON.parse(localStorage.getItem('poupeja_prefs') || '{}');
        document.documentElement.classList.toggle('dark', p.temaEscuro === true);
      } catch (_) {}
    }
    aplicarTema();
    window.addEventListener('poupeja:tema', aplicarTema);
    return () => window.removeEventListener('poupeja:tema', aplicarTema);
  }, []);

  return (
    <>
      <Head>
        {/*
          Cartão de partilha por omissão. Cada `key` é um ponto de substituição:
          uma página que ponha <meta property="og:image" key="og:image" …/> no
          seu próprio <Head> APAGA esta — é assim que o /p e a /lista mostram o
          cartão personalizado sem o genérico vir atrás. Mexer numa key aqui
          obriga a mexer na mesma key nas páginas.
        */}
        {/* Título por omissão: a app (/) não tinha <title> — o separador do
            browser e os leitores de ecrã mostravam o endereço. As páginas
            públicas substituem-no com o seu (mesma key). */}
        <title key="title">PoupeJá — Folhetos, lista de compras e combustível mais barato</title>
        <meta name="description" content="Folhetos de 9 supermercados, uma lista de compras que diz onde fica mais barata e os postos de combustível mais baratos perto de ti. Grátis e sem registo." />
        <meta property="og:site_name" content="PoupeJá" key="og:site_name" />
        <meta property="og:title" content="PoupeJá — Folhetos, lista de compras e combustível mais barato" key="og:title" />
        <meta property="og:description" content="Folhetos de 9 supermercados, lista de compras mais barata e combustível mais barato perto de ti. Grátis e sem registo." key="og:description" />
        <meta property="og:type" content="website" key="og:type" />
        <meta property="og:url" content={URL_SITE} key="og:url" />
        <meta property="og:image" content={`${URL_SITE}/og.png?v=2`} key="og:image" />
        <meta property="og:image:width" content="1200" key="og:image:width" />
        <meta property="og:image:height" content="630" key="og:image:height" />
        <meta property="og:image:alt" content="PoupeJá — folhetos, lista de compras e combustível mais barato" key="og:image:alt" />
        <meta property="og:image:type" content="image/png" key="og:image:type" />
        <meta property="og:locale" content="pt_PT" key="og:locale" />

        <meta name="twitter:card" content="summary_large_image" key="twitter:card" />
        {/* Sem twitter:title/description/image: o X cai para og:*, que cada
            página já substitui. Duplicar aqui mostrava o cartão genérico. */}
      </Head>
      {/* As variáveis no :root, para o CSS global (body, .font-display) e o canvas. */}
      <style jsx global>{`
        :root { --font-texto: ${fonteTexto.style.fontFamily}; --font-titulos: ${fonteTitulos.style.fontFamily}; }
      `}</style>
      <AvisoCookies />
      <Component {...pageProps} />
    </>
  )
}

// Página como o Next a conhece ("/combustiveis/[distrito]"), para agrupar.
function paginaAtual() {
  try { return window.next?.router?.pathname || window.__NEXT_DATA__?.page || window.location.pathname; } catch (_) { return '/'; }
}

// Velocidade real das páginas (Core Web Vitals), medida no aparelho de quem
// as abre. O /admin mostra a média e a percentagem de visitas "boas".
export function reportWebVitals({ name, value }) {
  if (!['LCP', 'INP', 'CLS', 'FCP', 'TTFB'].includes(name)) return;
  metrica({ tipo: 'vital', chave: name, valor: value, detalhe: paginaAtual() });
}

export default MyApp
