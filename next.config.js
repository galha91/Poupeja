const withPWA = require("next-pwa")({
  dest: "public",
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === "development",
  // O leitor de códigos de barras (1 MB de WebAssembly) não vai para a
  // cache de toda a gente: só se descarrega quando alguém o usa.
  // Nem as fotografias (36 MB): guardam-se à medida que se veem.
  publicExcludes: ["!noprecache/**", "!zxing/**", "!receitas/**", "!imprensa/**", "!screenshots/**"],
  // O Next lista este ficheiro mas não o serve. Um só 404 na lista faz falhar
  // a instalação toda: sem app offline e sem notificações (dezembro de 2026).
  buildExcludes: [/dynamic-css-manifest\.json$/],
});

/*
 * Content-Security-Policy — a defesa contra XSS. APLICADA (já não é
 * Report-Only): o browser bloqueia o que não estiver aqui.
 *
 * Antes de mudar alguma coisa: abre o site com a consola aberta, percorre
 * Início, Mercado, Lista, Mobilidade (mapa), Lojas e Poupança, e vê se
 * aparece "Refused to …" de CSP.
 *
 * Cada linha existe por causa de algo concreto que o site carrega mesmo:
 */
const csp = [
  "default-src 'self'",
  // GA e Awin. O 'unsafe-inline' é preciso porque o Next injeta scripts
  // inline para a hidratação e o gtag é configurado inline no _document.
  // Mesmo assim, um script vindo de qualquer outro domínio é recusado.
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://www.googletagmanager.com https://www.dwin1.com https://www.awin1.com",
  // A app inteira usa style={{…}} e o Leaflet injeta estilos próprios.
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  // Imagens de qualquer sítio em HTTPS: as fotos dos produtos vêm dos CDNs
  // de cada supermercado (mudam sem aviso), os logótipos da Clearbit e da
  // Google, os tiles do mapa do OpenStreetMap. Uma imagem não corre código,
  // por isso abrir aqui não abre uma porta a XSS.
  "img-src 'self' data: blob: https:",
  // Supabase (dados, auth e tempo real), GA4 e o Awin.
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://*.awin1.com https://*.dwin1.com https://world.openfoodfacts.org https://www.tiktok.com",
  // Folhetos que se abrem dentro da app (ver lib/folhetos-embed).
  "frame-src https://folhetos.aldi.pt https://folhetos.pingodoce.pt https://folhetos.intermarche.pt",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options",    value: "nosniff" },
  { key: "X-Frame-Options",           value: "SAMEORIGIN" },
  { key: "X-XSS-Protection",          value: "1; mode=block" },
  { key: "Referrer-Policy",           value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy",        value: "camera=self, geolocation=self, microphone=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

/*
 * Bots de treino de IA e de SEO (data/bots-bloqueados.json) recebem o
 * public/bloqueado.txt, servido pela CDN: a página pedida nunca chega a
 * ser gerada, por isso não gastam CPU (plano Hobby: 4 h por mês). O
 * robots.txt fica de fora, para eles lerem que não são bem-vindos.
 */
const { bots: BOTS_BLOQUEADOS, paises: PAISES_BLOQUEADOS, pesquisaSempre: PESQUISA } = require("./data/bots-bloqueados.json");
const UA_BLOQUEADO = `.*(${BOTS_BLOQUEADOS.join("|")}).*`;
/*
 * Robôs que se fazem passar por browsers não se apanham pelo user-agent:
 * apanham-se pelo país (x-vercel-ip-country, posto pela Vercel). Os
 * motores de pesquisa e os bots de pesquisa das IAs ficam sempre de fora
 * do bloqueio (o `missing`), venham de onde vierem.
 */
const PAIS_BLOQUEADO = `^(${PAISES_BLOQUEADOS.join("|")})$`;
const UA_PESQUISA = `.*(${PESQUISA.join("|")}).*`;

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  /*
   * Links curtos para as redes. Já levam a etiqueta (?o=), por isso é
   * impossível publicar um link sem origem — foi o que aconteceu: nas
   * primeiras 36 h, 29 convidados chegaram como "direto" e nenhum com
   * campanha. /ig, /tt, /fb, /wa para a bio; /ig/azeite, /tt/azeite…
   * abrem a comparação desse artigo e ficam etiquetados ig-azeite, tt-azeite.
   * (Redirecionamento temporário: o destino pode mudar.)
   */
  async redirects() {
    const redes = ["ig", "tt", "fb", "wa"];
    return [
      ...redes.map((r) => ({ source: `/${r}`, destination: `/?o=${r}-bio`, permanent: false })),
      ...redes.map((r) => ({ source: `/${r}/:tema([a-z0-9]{2,30})`, destination: `/?atalho=mercados&q=:tema&o=${r}-:tema`, permanent: false })),
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/:caminho((?!robots\\.txt$|bloqueado\\.txt$).*)",
          has: [{ type: "header", key: "user-agent", value: UA_BLOQUEADO }],
          destination: "/bloqueado.txt",
        },
        {
          source: "/:caminho((?!robots\\.txt$|bloqueado\\.txt$).*)",
          has: [{ type: "header", key: "x-vercel-ip-country", value: PAIS_BLOQUEADO }],
          missing: [{ type: "header", key: "user-agent", value: UA_PESQUISA }],
          destination: "/bloqueado.txt",
        },
      ],
    };
  },
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      /*
       * Fotografias das receitas: o nome não muda (uma fotografia nova
       * leva outro id ou um deploy), por isso o browser guarda-as um mês.
       * Cada pedido que não chega à CDN conta para o limite do plano Hobby.
       */
      { source: "/receitas/fotos/:ficheiro*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=604800" }] },
      /*
       * A CSP fica fora do service worker (sw.js, workbox-*, worker-*). Lá,
       * cada fetch conta como connect-src: com a lista acima, o SW deixava
       * de ir buscar as fotos dos produtos às lojas e as imagens partiam.
       */
      { source: "/((?!sw\\.js|workbox-|worker-).*)", headers: [{ key: "Content-Security-Policy", value: csp }] },
    ];
  },
};

module.exports = withPWA(nextConfig);
