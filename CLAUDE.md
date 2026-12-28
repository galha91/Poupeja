# PoupeJá: regras para não rebentar os planos grátis

O site corre na Vercel (plano Hobby) e no Supabase (plano grátis). Em
novembro de 2026 rebentou os dois: a conta Vercel foi pausada (402) e o
Supabase passou dos 30 GB de tráfego num mês. Estas regras existem para isso
não voltar a acontecer. Lê-as antes de mexer em páginas, APIs ou crons.

## Alojamento (desde dezembro de 2026)

A Vercel parou o site a 26 de dezembro (fatura do Pro). O site passou para
planos grátis e **deixou de correr código para mostrar páginas**:

- **Páginas:** geradas todas no GitHub (`cloudflare/gerar.mjs`, workflow
  `publicar.yml`: em cada mudança no `main` e uma vez por dia) e entregues
  como ficheiros pela Cloudflare. Não gastam CPU nem pedidos. Se faltarem
  dados ou páginas importantes, o workflow falha e fica no ar a versão
  anterior. O `revalidate` das páginas já não faz nada: os dados mudam
  quando o site se publica. Produtos e marcas vêm de uma cópia da tabela
  `paginas_marca` guardada na cache do GitHub (`cloudflare/paginasLocais.mjs`):
  cada publicação só pede ao Supabase as linhas que mudaram. Sem isso eram
  ~35 MB por publicação; mesmo assim, juntar os merges.
- **`/api`:** o worker (`cloudflare/worker.mjs`, 10 ms de CPU por pedido)
  só encaminha para a Edge Function `api` do Supabase (2 s de CPU), que
  corre as rotas de `pages/api` sem alterações (`cloudflare/api-entrada.mjs`
  + `cloudflare/pacote-api.mjs`). A função só atende quem traz o segredo
  interno do Vault (`segredo_interno`). **Mudar `pages/api` ou `lib` obriga
  a publicar a função:** `cloudflare/publicar-pacote.sh` guarda o pacote no
  ramo `pacote-api` e a função aponta para esse commit.
- **CPU da API:** os 2 s são da instância, não do pedido. As pesquisas de
  preços correm 3 de cada vez por instância (`api-entrada.mjs`), repartidas
  por zonas, e o worker repete noutra zona as leituras que falhem (546).
- **Supermercados perto:** `data/supermercados.json`, gerado do OpenStreetMap
  pelo workflow `supermercados.yml` (correr à mão de vez em quando).
- **Tarefas:** `lib/cronsSupabase.js` (pg_cron) e `lib/cronsGithub.js`.
- **Se o Supabase parar:** o worker mostra a última resposta boa (até 24 h)
  das leituras públicas em `COM_RESERVA`. Só entram rotas sem dados de
  pessoas e que não mudem ao minuto.
- **Erros num ecrã:** `LimiteErro.jsx` prende-os a esse ecrã (o menu continua).
  Chave nova em `localStorage` com lista ou objeto: juntar a forma dela a
  `lib/repararGuardados.js`.
- **Página nova com `getServerSideProps`:** só funciona se não depender do
  endereço nem de quem pede. As que dependem são modelos preenchidos pelo
  worker (`/p` e `/lista`).
- **Limites:** 20 000 ficheiros por versão, 100 mil pedidos por dia ao
  worker, 500 mil chamadas por mês à função, 5,5 GB de tráfego do Supabase.

As regras e orçamentos da Vercel, abaixo, contam só se se voltar para lá; as
do Supabase continuam todas a valer.

## Orçamentos (por mês, com margem)

| Recurso | Limite grátis | Orçamento diário |
|---|---|---|
| Vercel Fluid Active CPU | 4 h | ≤ 5 min (limite ≈ 8 min) |
| Vercel ISR Writes | 200 mil | ≤ 5 mil |
| Vercel Function Invocations | 1 milhão | ≤ 25 mil |
| Vercel CDN Requests | 1 milhão | ≤ 25 mil |
| Vercel Deployment Storage | 10 GB | retenção de 1 semana (preview) |
| Supabase egress (tráfego de saída) | 5,5 GB | ≤ 150 MB |
| Supabase base de dados | 500 MB | — |

O Hobby da Vercel é só para uso não comercial; o site tem links de
afiliados. Se começar a dar rendimento a sério, o Pro é o plano certo.

## Regras

1. **Nada pesado por pedido.** Nenhuma página (`getStaticProps`,
   `getServerSideProps`) ou rota `/api` lê tabelas grandes ou agrega o
   catálogo. Se uma página precisa de dados derivados de muitas linhas,
   esses dados são **pré-calculados no GitHub** e guardados prontos numa
   tabela; a página lê só a sua linha. Padrão: `lib/paginasMarca.js`
   (leitura) + `lib/paginasMarcaGerar.js` (geração) + tabela
   `paginas_marca`.
2. **Trabalho pesado corre no GitHub Actions, não na Vercel.** Scraping,
   agregações, geração de páginas: uma rota em `pages/api/cron-*.js`
   protegida pelo `CRON_SECRET`, corrida pelo `scripts/cron/correr.mjs`, e
   registada em `lib/cronsGithub.js` (o workflow
   `.github/workflows/historico-precos.yml` acorda de hora a hora e faz a
   tarefa em falta). Num repositório público os minutos são grátis.
   O agendador do GitHub não é fiável (chegou a parar 15 h): quem acorda o
   workflow de hora a hora é o pg_cron do Supabase
   (`chamar_planeador_github`, token no Vault como `github_dispatch`).
3. **ISR longo.** Páginas com dados que mudam uma vez por dia: `revalidate`
   de 6 h a 24 h. Páginas no servidor (`getServerSideProps`): cache na CDN
   (`s-maxage`), ver `lib/cacheCombustivel.js`.
4. **Memória por instância.** Leituras repetidas do mesmo dado (snapshot
   dos combustíveis, resumos de preços) ficam em memória horas, não
   minutos.
5. **Poucos deploys.** Cada deploy de produção apaga a cache ISR e todas as
   páginas regeneram na visita seguinte (pico de CPU). Junta as alterações.
   O `ignoreCommand` do `vercel.json` salta o build quando só mudam
   `.github`, `*.md`, `docs`, `tests`, `scripts/cron` ou `supabase`.
6. **Bots.** Os de treino de IA e de SEO estão bloqueados em
   `data/bots-bloqueados.json` (usado no `next.config.js` e no
   `public/robots.txt`). **Nunca** bloquear motores de pesquisa (Google,
   Bing, Apple…) nem os bots de pesquisa das IAs (OAI-SearchBot,
   ChatGPT-User, PerplexityBot, Claude-SearchBot, Claude-User): os testes em
   `tests/robots.test.mjs` garantem isso. Robôs que se fazem passar por
   browsers apanham-se pelo país (`paises` no mesmo ficheiro; desde dezembro
   de 2026, Singapura). Os bots de pesquisa (`pesquisaSempre`) passam sempre
   e Portugal nunca entra na lista.
7. **Não depender do Pro.** Nada que só exista no plano pago (funções acima
   de 300 s, mais regras de firewall, etc.).
8. **Imagens já no tamanho certo.** Nunca usar a otimização de imagens da
   Vercel (`next/image` com `loader` por omissão): no Hobby é limitada. As
   fotografias das receitas são geradas e comprimidas fora da Vercel
   (`scripts/fotos-receitas/`, GitHub Actions + Cloudflare Workers AI
   grátis), servidas como ficheiros estáticos de `public/receitas/fotos`,
   com um mês de cache no browser (`next.config.js`) e `loading="lazy"`
   nas listas. Orçamento verificado em `tests/fotosReceitas.test.mjs`:
   ≤ 140 KB a maior, ≤ 35 KB a miniatura, ≤ 60 MB no total. Cada pedido de
   imagem conta para os CDN Requests: nada de imagens grandes em listas
   longas, nem imagens decorativas a mais.

## Layout (topo verde)

Todas as páginas têm o mesmo topo. Nas públicas: `LayoutPublico` e
`<TopoPagina>` à volta das migalhas, do `<h1>` e da introdução. Com desenho
próprio: a classe `.pj-topo`. O amarelo (`--pj-acao`) é só para a poupança e
para a ação principal dentro do verde. `tests/layoutVerde.test.mjs` falha se
uma página ficar de fora.

A resposta vai dentro do topo, antes do texto: `PecasTopo.jsx`
(`VencedorTopo` nos preços de um artigo, `RankingLojas` nos cabazes,
`PrecosTopo` nos combustíveis, `DueloTopo` em X vs Y). Receitas mostram-se
pela fotografia (`ReceitasFotos.jsx`). O € vem sempre depois do número. O
TikTok (`CartaoImportar.jsx`) está no Início, nas Receitas e nas páginas de
receitas.

**Início:** `CorridaPrecos.jsx` passa de artigo em artigo com as cadeias a
trocarem de lugar (dados de `lib/melhoresArtigos.js`); o cabaz só entra com 3
ou mais cadeias.

**Quem volta:** o Início de quem já usou a app retoma num toque
(`InicioVolta.jsx`): a lista por comprar com a loja, o total e a hora do preço;
o posto mais barato com o caminho; e mosaicos com o número da pessoa, por
ordem do que pede atenção e do que ela mais abre (`lib/usos.js`, só no
dispositivo). Um preço guardado diz sempre de quando é. "Voltar" vai ao ecrã de
onde se veio e ao mesmo sítio da página (`caminho`/`posicoes` em
`pages/index.js`); um ecrã novo abre no topo; uma recarga até 30 minutos depois
abre onde se estava.

**Ecrãs da app sem caixa:** Contas, Poupança, Talões, Apoios, Elétrico,
Avisos e Lojas abrem logo no que se usa, sem bloco escuro por baixo do topo
nem frase de anúncio. O número principal está na página (`NUMERO_GRANDE`), a
cor fica para o que informa (barras, estados, vistos). Sem contadores a zero.
Blocos verdes só no Início, em Compras e nos simuladores. Os separadores são
`Separadores`.

**Compras:** a pesquisa e o resultado são blocos verdes; as lojas aparecem em
`CorridaLojas.jsx` (trocam de lugar quando os preços mudam). Antes de
pesquisar, a montra usa `melhores`, que já vem no `getStaticProps`: não faz
pedidos. Entre lojas só se comparam artigos que todas têm; o total em grande é
o que se paga mesmo (`custoForaDaComparacao`).

Na lista, a poupança é sempre face à segunda loja mais barata (nunca à mais
cara) e o total diz quantos artigos da lista tem ("2 de 3 artigos").
"Leite", "pão" e outras palavras soltas contam como o tipo habitual
(`tipoHabitual` em `lib/comparacao.js`), dito à vista e com troca num toque.
Cada artigo diz "bom preço" ou "acima do habitual" (`lib/seloLista.js`, com o
histórico que já vem na resposta); o habitual não se diz. **Modo loja**
(`ModoLoja.jsx`): letra grande, só com os preços já guardados no telemóvel, sem
pedidos; só o código de barras usa a rede. **Colar lista** (`lib/colarLista.js`)
lê o texto no telemóvel e mostra o que percebeu antes de juntar.

**Símbolos de lojas e postos:** `LogoMini`, `LogoLoja` e `LogoPosto` usam o
ícone do site da própria marca, com um ícone neutro quando falha. Nunca
iniciais nem logótipos desenhados por nós.

**Simuladores:** todos usam `PecasSimulador.jsx`: resultado verde preso no
topo do ecrã, já com um exemplo preenchido, réguas (`Deslizar`), escolhas à
vista (`Opcoes`) e a conta por baixo (`Contas`). As contas ficam em `lib/`.
Nos combustíveis é o `Atestar.jsx` (litros, vezes por mês, lista que se
reordena). Movimento só como resposta ao toque ou para mostrar uma mudança, e
sempre desligado com `prefers-reduced-motion`. Um pai com `overflow: hidden`
parte o `.pj-preso`; usar `clip`.

## Onde ver o consumo

- **Supabase:** tabela `consumo_supabase` (bytes por tabela e por dia, contados
  por `lib/consumoSupabase.js` no cliente admin). O `cron-resumo-admin`
  manda email quando um dia passa de 150 MB ou o mês se aproxima dos 5 GB.
- **Tarefas automáticas:** `/admin` → Qualidade → Tarefas automáticas
  (tabela `cron_execucoes`).
- **Vercel:** painel → Usage (Fluid Active CPU, ISR Writes) e, no Pro,
  Observability → Functions (invocações e CPU por rota).

## Segurança

Revisto em dezembro de 2026 (14 verificações: rotas, IDs, chaves, uploads,
IA, XSS, RLS…). Regras para manter:

1. **Admin só no servidor.** Toda a rota `/api/admin-*` começa por
   `exigirAdmin` (`lib/adminAuth.js`): sessão válida e email de
   administração. Nunca decidir permissões por campos que o utilizador
   edita (`user_metadata`, `dados_utilizador`).
2. **Crons e envios em massa** exigem `CRON_SECRET` com `bearerValido`
   (`lib/seguranca.js`), comparação em tempo constante.
3. **Links sem conta** (cancelar, alertas, lembretes) levam um token HMAC
   (`lib/subscritoresToken.js`). IDs públicos (listas partilhadas) são
   aleatórios e com limite de pedidos.
4. **Segredos nunca na app.** Só `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` e a chave pública das notificações
   (`lib/vapidPublica.js`) vão para o browser; a privada está só no Vault
   (`vapid_privada`, `lib/vapidServidor.js`). Se um segredo chegar ao Git, revogar e criar outro — apagar
   do código não chega (o repositório é público).
5. **RLS em todas as tabelas.** Tabela nova = `enable row level security`
   sem políticas (só o servidor lê/escreve com a service role), ou com
   políticas por `auth.uid() = user_id`. Funções `security definer`: `set
   search_path = ''`, `revoke` de `public, anon, authenticated` e `grant`
   só a `service_role`. Views com `security_invoker = on`.
6. **Endpoints públicos:** `origemValida` (só os nossos domínios e previews
   da nossa conta Vercel) + `excedeuLimite` por IP; validar e cortar tudo o
   que vem no corpo (tamanho, tipo, listas fechadas).
7. **Uploads:** lista fechada de tipos (`image/jpeg|png|webp|gif`), tamanho
   máximo no `bodyParser` e no código; nunca passar o tipo em cru à API.
8. **IA:** sem ferramentas nem acesso a dados; a resposta é JSON validado
   no servidor. Dados vindos de utilizadores que outros veem (preços dos
   talões) têm teto por origem na BD (`precos_talao.fonte`, HMAC do IP) e
   filtro de valores fora da curva (`artigosDeTalao`).
9. **HTML de emails:** tudo o que vem de fora (utilizador ou dados de
   terceiros) passa por `escaparHtml` (`lib/escapar.js`). Na app, nada de
   `dangerouslySetInnerHTML` exceto JSON-LD com `jsonLdSeguro`.
10. **URLs pedidos pelo servidor** (receitas, vídeos): resolver o DNS e
    recusar redes internas antes de cada pedido e de cada redirect.
