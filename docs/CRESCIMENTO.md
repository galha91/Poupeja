# Crescimento do PoupeJá: mapa, regras e registo

Este ficheiro é a memória do motor de crescimento. Uma tarefa agendada
("PoupeJá: motor de crescimento") abre-o todas as semanas, mede, escolhe
uma experiência, executa-a e escreve aqui o que fez e o que aprendeu. Quem
trabalhar no crescimento (pessoa ou agente) começa por ler isto.

## Objetivo

Mais pessoas a usar o PoupeJá **e a voltar**. O número que manda é o de
**visitantes recorrentes por semana** (tabela `visitas_perfil`, dimensão
`recorrencia`). Visitas novas sem regresso não contam como progresso.

Números de apoio, por esta ordem:

1. Canais de regresso ativos: lembretes de compras, alertas por email,
   subscritores de folhetos e de combustível, subscrições push.
2. Ativação: `comparar_lista`, `comparar_pesquisa`, `lista_escolha`.
3. Aquisição: visitantes únicos por dia e origem (`visitas_dia`).
4. Partilhas: `share`, `lista_partilhada_aberta`.

## Ponto de partida (13 nov 2026, 14 dias)

| Medida | Valor |
|---|---|
| Visitantes únicos por dia | 60 a 100 |
| Visitas de primeira vez | 92% |
| Convidados que voltam noutro dia | 3 a 6% |
| Entradas por origem | direto 1460, Google 724, Facebook 14, Instagram 10 |
| Listas comparadas | 144 |
| Lembretes de compras | 0 |
| Alertas por email | 0 |
| Subscritores (folhetos / combustível) | 1 / 1 |
| Subscrições push | 30 |
| Partilhas | 2 |

Leitura: o Google é o único canal que traz gente a sério. O Instagram
publica todos os dias (reel, 2 stories, carrosséis) e trouxe 10 visitas em
14 dias. O produto ativa (144 listas comparadas) mas não retém.

## Mapa de canais

| Canal | Estado | Quem opera |
|---|---|---|
| Google (páginas `/precos`, `/marca`, `/produto`, `/comparar`, `/combustiveis`, calculadoras) | A funcionar, principal | Motor (código) |
| Bing, DuckDuckGo, pesquisa das IAs (IndexNow, `cron-indexnow`) | Ligado, pouco tráfego | Motor (código) |
| Instagram @poupeja.oficial | Automático, quase sem visitas | Tarefas "PoupeJá IG" |
| Email (folhetos à quinta, combustível à segunda, lembrete de compras, alertas) | Montado, quase sem subscritores | Motor (captação no site) |
| Notificações push | 30 subscrições | Motor (convite na app) |
| Partilha entre pessoas (listas, resultado, cartão de poupança) | Quase nula | Motor (código) |
| App Android (TWA) | Guia em `TWA_PLAY_STORE.md`, por publicar | Ricardo |
| TikTok, grupos de Facebook, imprensa local | Por abrir | Ricardo (o motor prepara o material) |

## Ciclo semanal do motor

1. **Medir.** Os números acima, última semana completa contra a anterior.
   Ler também as pesquisas sem resultado (`metricas_dia`, tipo
   `pesquisa_vazia`) e as páginas mais vistas por origem Google.
   Ler ainda o Google Search Console (Windsor, conector `searchconsole`,
   conta `https://xn--poupej-uta.com/`, `mcp__Windsor_ai__get_data` com os
   campos `query`, `clicks`, `impressions`, `position`, últimos 28 dias):
   pesquisas com muitas impressões e poucos cliques são páginas a melhorar
   ou a criar.
2. **Avaliar a experiência anterior.** Resultado no registo abaixo:
   funcionou, não funcionou ou ainda sem dados.
3. **Escolher duas experiências.** As duas primeiras da fila (decisão do
   Ricardo a 14 nov 2026: duas por semana). Pequenas, com medida definida
   antes de escrever código. Vão no mesmo PR e no mesmo deploy de
   produção. Se uma correr mal nos testes, segue só a outra.
4. **Executar.** Código, testes, PR, merge, confirmar o deploy.
5. **Registar.** Uma entrada no registo, com a medida e a data de revisão.
6. **Resumir ao Ricardo.** Três linhas: o que mudou nos números, o que foi
   feito, o que só ele pode fazer.

## Limites (o motor decide sozinho dentro disto)

Pode, sem perguntar:

- Alterar código do site e da app, abrir PR, juntar à `main` e deixar a
  Vercel publicar, com os testes todos a passar.
- Criar páginas públicas novas com dados que já existem.
- Mexer em textos, posição e desenho dos convites (email, push, instalar,
  partilhar).
- Criar tabelas ou colunas pequenas no Supabase quando a experiência
  precisa (migração no repositório).

Não pode, nunca:

- Gastar dinheiro, criar contas, mudar de plano ou depender do Pro.
- Quebrar as regras do `CLAUDE.md`: nada pesado por pedido, trabalho
  pesado no GitHub, ISR longo, **no máximo um deploy de produção por
  semana** vindo do motor.
- Tirar ou esconder o consentimento explícito dos emails, enviar email a
  quem não pediu, ou mexer na página de privacidade sem o Ricardo.
- Publicar um preço que não venha dos dados do dia, ou comparar artigos
  que não sejam equivalentes.
- Bloquear motores de pesquisa ou bots de pesquisa das IAs.
- Apagar dados, tocar em segredos, ou escrever a terceiros (imprensa,
  parceiros, outras contas) em nome do Ricardo.
- Alterar as tarefas do Instagram: só propõe ajustes no resumo.

Se uma experiência precisar de algo desta lista, o motor prepara tudo o
que puder e deixa o pedido no resumo.

## Prioridade do Ricardo (14 nov 2026): subir de posição no Google

O objetivo principal é subir as páginas de preços dos lugares 7 a 10 para
o top 3. Os cliques vêm depois. As experiências que mexem na posição passam
à frente das que só mexem no texto do resultado.

O que faz subir, por esta ordem:

1. **Responder exatamente à pesquisa.** A pesquisa é "artigo + loja". A
   página do artigo tem de ter uma secção por cadeia, com título próprio
   ("Bacalhau no Continente"), o preço de hoje, o produto, o preço por kg
   e o histórico dessa cadeia. Dados reais, nunca texto de enchimento.
2. **Perguntas frequentes reais** no fim de cada página ("Onde está o
   bacalhau mais barato hoje?", "Quanto custa o kg de bacalhau no
   Continente?"), com a resposta tirada dos dados do dia e marcadas com
   `FAQPage` só se o Google ainda as mostrar para este tipo de site.
3. **Ligações internas.** Cada loja, categoria e receita liga às páginas de
   artigo com o texto da pesquisa ("preço do bacalhau no Continente").
4. **Frescura visível.** Data dos preços no topo, `dateModified` no JSON-LD,
   `lastmod` real no sitemap.
5. **Velocidade.** Core Web Vitals das páginas de preços no verde
   (`metricas_dia`, tipo `vital`).
6. **Ligações de fora (backlinks).** É o que mais pesa e não é automático:
   o motor prepara material (dados do cabaz, comparações) e pede ao
   Ricardo que o envie a jornalistas, blogs de poupança e fóruns.

Expectativa: semanas a meses. A página da própria loja (continente.pt)
fica quase sempre em 1.º para "artigo + loja"; o alvo realista é o top 3.
Medir a posição média por pesquisa no Search Console, semana a semana.

## Leque de pesquisa: aparecer em pesquisas mais gerais (14 nov 2026)

O Ricardo quer que o site apareça também em pesquisas gerais
(supermercado, compras, poupança, combustível), não só em "artigo + loja".

Palavras soltas como "poupança", "compras" ou "supermercado" são dominadas
por bancos, pelas próprias cadeias, pela DECO e por jornais. Não são alvo
realista a meses. O caminho é ganhar as perguntas gerais que as pessoas
fazem, uma página forte por pergunta, e com isso ganhar autoridade no
tema inteiro.

Onde já aparecemos sem página feita para isso (Search Console, 28 dias):

| Pesquisa | Página que aparece | Posição |
|---|---|---|
| supermercado mais barato (e "... 2023") | `/precos` | 13 a 14 |
| qual o supermercado mais barato | `/`, `/comparar` | 11 a 12 |
| comparar preços supermercado | `/comparar`, `/precos` | 58 a 72 |
| comparador de preços supermercado | `/comparar` | 97 |
| combustível / gasolina mais barato perto de mim | `/combustiveis/distrito/braga` | 9 a 12 |
| combustiveis | `/combustiveis/distrito/braga` | 9,8 |
| perguntas longas tipo IA ("qual destes supermercados tem as melhores promoções, Pingo Doce, Lidl ou Continente?") | `/comparar`, `/precos` | 4 a 8 |

Grupos a construir, um por experiência, por esta ordem:

1. **"Supermercado mais barato".** Página própria (ex. `/supermercado-mais-barato`)
   com o ranking das cadeias pelo cabaz de hoje e do mês, calculado no
   GitHub (regra 1 do `CLAUDE.md`), metodologia explicada, histórico mês a
   mês e respostas às perguntas reais acima. Título com "Portugal" e o mês.
   Ligada do início, de `/precos` e de `/comparar`.
2. **"Comparador de preços de supermercados".** `/comparar` passa a ser a
   página dessa pesquisa: título, H1 e texto dizem exatamente isso, com a
   tabela das comparações entre cadeias.
3. **"Combustível mais barato perto de mim".** Hoje é a página de Braga
   que aparece; `/combustiveis` tem de ser a página forte (texto, ligações
   aos distritos, dados do dia). Verificar porque é Braga.
4. **Guias de poupança com dados próprios.** "Como poupar no
   supermercado", "lista de compras barata para uma semana", "cabaz básico
   preço", "quanto custa um cabaz por mês". Cada guia usa números reais do
   site (é o que os distingue de blogues e o que faz outros sites ligarem
   para cá).
5. **Respostas para as pesquisas das IAs.** As perguntas longas acima vêm
   do modo IA do Google e de assistentes. Cada página de grupo tem uma
   secção de perguntas e respostas curtas, com números do dia e data.

Medir: posição média de cada pesquisa da tabela, e o número de pesquisas
diferentes em que o site aparece por semana (Search Console). O alvo é
esse número subir todas as semanas.

## Fila de experiências

Por ordem. O motor pode reordenar com base nos dados, e acrescenta ideias
novas no fim.

0. **Secção por cadeia nas páginas de artigo (para subir de posição).**
   Ver "Prioridade do Ricardo" acima, pontos 1 a 3. Inclui a descrição com
   o preço de cada cadeia (0c). Medir a posição média de "preço do
   bacalhau no continente", "castanhas preço kg pingo doce", "castanhas
   aldi", "preço banana continente" antes e 2 e 4 semanas depois.
0a. **Preço de um artigo numa loja.** O Google mostra o PoupeJá em
   pesquisas como "preço do bacalhau no continente" (250 impressões, 2
   cliques, posição 9,8), "castanhas preço kg pingo doce" (131, 3, 9,6),
   "preço banana continente", "ovos aldi preço", "óleo fula pingo doce
   preço": sempre artigo mais loja, sempre no fundo da primeira página. As
   páginas `/precos/<artigo>` respondem ao artigo, não à loja. Testar
   primeiro o mais barato: título, descrição e um subtítulo por loja nas
   páginas que já existem ("Bacalhau no Continente: x,xx €/kg"). Só depois,
   se resultar, páginas próprias artigo e loja, pré-calculadas no GitHub.
0b. **Carrossel de receitas do Google.** As receitas aparecem no carrossel
   de receitas (`RECIPE_FEATURE`) em 1.º lugar: 888 impressões em 28 dias e
   2 cliques. Ex.: "bifanas" (165 impressões, posição 1,06, 1 clique),
   "receitas com bifanas de porco" (58, posição 1, 0 cliques). No cartão
   aparecem imagem, título, tempo e estrelas. A nossa imagem é um cartão de
   texto gerado (`/api/og`) e não há avaliações. Testar: título do cartão
   mais apelativo (o `name` do JSON-LD Recipe) e uma imagem do prato.
   Nunca inventar avaliações (`aggregateRating`) sem avaliações reais de
   utilizadores. Imagem gerada por IA só com o acordo do Ricardo.
0c. **Descrição com todas as lojas.** Nas páginas de preços a descrição
   só nomeia a loja mais barata; a pesquisa é quase sempre "artigo + loja"
   (Continente, Pingo Doce, Aldi). Pôr o preço de cada cadeia na descrição
   ("Continente 2,49 € · Pingo Doce 2,29 € · Aldi 1,99 €") para o resultado
   responder à loja que a pessoa escreveu.
1. Alerta de preço por email também em `/produto/<slug>` e `/marca/<slug>`
   (o mesmo componente de `/precos/<artigo>`).
2. Páginas de preços sazonais antes da procura: Natal (bacalhau, bolo-rei,
   peru, polvo, frutos secos). `/precos/castanhas` foi a página mais vista
   em novembro.
3. Artigos novos em `ARTIGOS_SEO` a partir das pesquisas mais feitas e das
   pesquisas sem resultado.
4. Início para quem volta: "desde a tua última visita" (preços da lista
   que mudaram, folhetos novos).
5. Lembrete de compras com o total da lista por loja, pré-calculado no
   GitHub (hoje só leva os nomes dos artigos).
6. Página `/lista/<id>` partilhada com imagem de pré-visualização própria
   (total e loja mais barata).
7. Convite às notificações: só 8 em 104 ativam. Testar o momento (depois
   de "Vou comprar no…") e o texto.
8. Captação de email nas páginas de combustível por cidade e nos folhetos,
   mais perto do topo.
9. `llms.txt` e dados estruturados revistos, para as pesquisas das IAs.
10. Página de entrada própria para o Instagram (`/ig`) com o cabaz do dia
    e um só botão.
11. Guias com dados medidos, como os da concorrência (ver secção abaixo):
    "como poupar no supermercado" (por ordem de impacto, com o barómetro e a
    reduflação), "marmitas para a semana", "porções por pessoa" e "como
    aproveitar sobras". Cada guia liga às coleções de receitas e à app.
12. Imagem de pré-visualização própria no link "Partilhar a semana" (os
    pratos e o custo da semana), como a do resultado da lista.

## Google Search Console (28 dias até 13 nov 2026)

33 078 impressões, 566 cliques (1,7%).

| Secção | Cliques | Impressões | Posição média |
|---|---|---|---|
| `/precos` | 313 | 13 193 | 7,1 |
| `/produto` | 114 | 10 882 | 9,0 |
| `/marca` | 68 | 3 636 | 10,0 |
| `/comparar` | 20 | 1 226 | 6,0 |
| `/receitas` | 12 | 1 762 | 6,5 |
| `/abono-de-familia` | 0 | 811 | 11,2 |
| `/combustiveis` | 0 | 244 | 18,1 |

Por tipo de resultado: fichas de produto (`PRODUCT_SNIPPETS`) 17 650
impressões, 350 cliques, posição 8,7; carrossel de receitas
(`RECIPE_FEATURE`) 888 impressões, 2 cliques, posição 1,4; receitas em
resultado normal (`RECIPE_RICH_SNIPPET`) 837 impressões, 9 cliques,
posição 12,1.

O site aparece muito e é pouco clicado: está quase sempre entre a 7.ª e a
10.ª posição. Subir duas ou três posições nas páginas de preços vale mais
do que qualquer canal novo.

## TikTok

Conta ligada a 13 nov 2026 (Higgsfield). Cada publicação tem de ser
confirmada pelo Ricardo num formulário (privacidade, comentários,
declaração de conteúdo promocional): não dá para publicar sem ele. O
vídeo tem de estar alojado no Higgsfield (`media_import_url` a partir do
`media_url` do reel no Instagram, lido pelo Windsor).

## O que a concorrência faz para chegar a tanta gente (5 dez 2026)

Decisão do Ricardo (6 dez 2026): **nenhuma referência a concorrentes no
site** (nem páginas de comparação, nem "alternativa a", nem nomes). Aprende-se
com eles; não se fala deles.

App portuguesa lançada a 8 set 2026; a 14 nov dizia 25 000 utilizadores e
n.º 1 em Gastronomia na App Store. Lido no site, nas lojas e na imprensa.

1. **Imprensa em cadeia.** 10 peças em 6 semanas (TEK, 4gnews, PCGuia, JN,
   Sábado, CNN). O gancho que pegou: "app portuguesa ultrapassa o ChatGPT"
   (o top das lojas). Kit de imprensa com números datados, fundadores com
   fotografia, ecrãs e vídeos verticais. Respondem a todas as avaliações.
2. **Lojas de apps.** Estar na App Store e no Google Play deu-lhes o top
   e a notícia. É o canal que o PoupeJá não tem.
3. **SEO de conteúdo.** Guias com contas medidas e datadas (ementa
   económica com custo por dose, supermercado mais barato, como poupar,
   marmitas, porções), páginas de receitas por ingrediente, folhetos por
   cadeia, "melhores apps" e "alternativas a" (Albo, Ementário, planeador
   do Continente), página de opiniões, equipa e metodologia editorial.
4. **Partilha.** Importar receitas do TikTok e do Instagram (quem segue
   criadoras traz a receita), enviar a lista a quem vai às compras,
   partilhar semanas e receitas, receitas da comunidade com página pública.
5. **Convite pago.** Convidar outra casa dá um mês de Plus aos dois.
6. **Regresso.** Rotina semanal (a semana seguinte chega pronta), lembretes
   do jantar e das compras, widgets.

Feito a 5 dez 2026 a partir disto: `/ementa-semanal-economica`,
e "Partilhar a semana" (ver registo). Fila: 11 e 12.

## O que só o Ricardo pode fazer

- Publicar a app Android na Play Store (`TWA_PLAY_STORE.md`).
- Bing Webmaster Tools: confirmar o domínio e enviar o sitemap.
- Marcar os eventos-chave no GA4 (`docs/GA4-FUNIL.md`).
- Grupos de Facebook de poupança e de cada concelho: partilhar a página de
  combustíveis da cidade ou o cabaz da semana.
- TikTok: confirmar no formulário cada vídeo que o motor preparar.
- **Publicar na Play Store** é o que mais aproxima o PoupeJá da estratégia
  da concorrência: o top das lojas é a notícia que a imprensa conta.
- Imprensa: enviar a `/imprensa` aos jornalistas que já escrevem sobre apps
  de poupança (TEK Notícias, 4gnews, PCGuia, JN, Sábado, CNN Portugal), com
  o ângulo "grátis e sem conta: compara a lista em 6 supermercados".

## Registo

### 21 dez 2026: famílias do polvo e do cabrito

- **O quê:** `FAMILIAS` ganha o polvo (fresco, congelado, cozido) e o cabrito
  (fresco, assado). Arroz de polvo, peluches, molas, pratos em lata e salame
  ficam de fora. A palavra sozinha pergunta o tipo, como o bacalhau.
- **Porquê:** `/precos/polvo` e `/precos/cabrito` estão entre as páginas mais
  procuradas no Google nesta época. O polvo fresco (8 a 18 €/kg), o cozido
  (30 a 40 €/kg) e o cabrito cru (16,99 €/kg) contra o assado com batatas
  (18 a 26 €/kg) não se comparam.
- **Limite:** o catálogo está nos 250 artigos que o teste permite, por isso os
  novos tipos não têm página `/precos/` própria (comparam-se na app).
  Decisão a tomar: subir o limite em `tests/catalogo.test.mjs` ou trocar
  artigos pouco procurados.
- **Medida:** cadeias e diferença em `/precos/polvo` e `/precos/cabrito`.
- **Resultado:** por medir.

### 21 dez 2026: aviso por email logo a seguir à tabela de preços

- **O quê:** em `/precos/<artigo>`, o "Avisa-me quando baixar" e o botão
  "Comparar na app" passam para logo a seguir à tabela, antes do gráfico.
- **Porquê:** em 14 dias, 665 vistas de pesquisa em `/precos` e nenhum
  subscritor vindo daí (os 9 subscritores de folhetos vieram todos do
  início). No telemóvel o aviso ficava a cerca de 1 300 px do topo.
- **Medida:** `alertas_email` criados com origem `seo` por semana (hoje 3 em
  14 dias, todos do modo `vigiar` na app) e `comparar_pesquisa` vindo de
  `/precos`.
- **Rever em:** 4 jan 2027 (duas semanas).
- **Resultado:** por medir.

### 21 dez 2026: sem resumo semanal do admin por email

- **O quê:** o `cron-resumo-admin` deixa de mandar o resumo de segunda-feira.
  Mantém os avisos de "coisa partida" (visitas, métricas, erros, tráfego do
  Supabase, importação de receitas), que só saem se houver algo a avisar.
- **Porquê:** o Ricardo não o usava. Às segundas de manhã saíam 3 envios
  seguidos (semanal 07:00, combustível e admin 08:00) e o Resend recusava os
  últimos por `daily_quota_exceeded`.
- **Medida:** menos 1 envio por segunda. O email do combustível ainda pode
  falhar na mesma: a medida a ver é `cron-email-combustiveis` sem
  `daily_quota_exceeded` nas segundas.
- **Resultado:** não chegou. A 28 dez falharam 5 dos 22 emails de combustível
  por `daily_quota_exceeded` (o resumo semanal enviou 243). O email do
  combustível passou para terça às 08:00 UTC.

### 20 dez 2026: robôs de Singapura fora das contas

- **O quê:** pedidos vindos de Singapura recebem o `bloqueado.txt` pela
  CDN (exceto motores de pesquisa e bots de pesquisa das IAs).
- **Porquê:** desde 3 dez, 300 a 750 "visitas" por dia de Singapura (Chrome
  148-160 em Windows e macOS), mais do que as pessoas reais de Portugal (84 a
  180 por dia). Engordavam as visitas, baixavam a taxa de recorrentes e
  gastavam CPU e invocações da Vercel.
- **Medida:** `metricas_dia` tipo `visita_estrangeiro` com `SG ·` a cair para
  perto de zero; `visitas_perfil` regiao Estrangeiro abaixo de 50 por dia.
  As contas de crescimento de dezembro devem ler-se só com Portugal.
- **Resultado:** por medir.

### 20 dez 2026: famílias do ananás e da vitela

- **O quê:** `FAMILIAS` ganha o ananás (inteiro, dos Açores, cortado, em
  calda) e a vitela (para estufar, bifes, carne picada); 5 artigos novos no
  catálogo, cada um com página `/precos/`.
- **Porquê:** `/precos/ananas` punha o abacaxi a 0,99 €/kg contra o ananás
  dos Açores a 9,99 €/kg; `/precos/vitela` a meia mão de vitelão contra o
  bife da alcatra.
- **Medida:** cadeias e diferença em `/precos/ananas` e `/precos/vitela`.
- **Resultado:** por medir.

### 5 dez 2026: o que dá para usar da estratégia da concorrência

- `/ementa-semanal-economica`: sete refeições para 4 pessoas com o custo
  por dose de cada prato, aos preços do dia (lê só o mapa de custos das
  receitas, uma linha de `paginas_marca`). Alvo: "ementa semanal barata",
  "ementa económica 4 pessoas".
- "Partilhar a semana" no menu do plano: o link leva os jantares
  (`?semana=a.b.c`) e quem abre pode usá-los como o seu plano.
- **Medir a 19 dez 2026:** impressões e posição da página no Search
  Console; eventos `ementas_plano` com `acao` = `partilhar`,
  `semana_recebida` e `semana_usada`.

### 22 nov 2026 (2): retenção, custo por pessoa na lista e receitas que compram

- **O quê:** a barra e a janela "Instala a app" só aparecem no Início. O
  custo por pessoa de cada receita é calculado no `cron-paginas-marca`
  (`lib/receitasCusto*.js`, linha `inicio/receitas-custo`) e aparece na lista
  de receitas da app e em `/receitas` no lugar de "€€". Nas páginas
  `/receitas/[id]`: porções ajustáveis e "Adicionar à lista de compras"
  logo a seguir aos ingredientes (a lista é a mesma da app). No Início, quem
  compara listas sem guardar talões vê "Já poupaste X € em <mês>". O email
  semanal passa de quinta para segunda-feira às 07:00 UTC (8 h em Lisboa
  no verão) e leva o "Jantar da semana" (a sugestão da app, que muda à
  segunda). O email do combustível continua à segunda às 08:00 UTC.
- **Medida:** eventos `receita_lista` (onde: pagina) e `inicio_poupanca`;
  entradas `?o=email-receita`; instalações (antes e depois).
- **Rever em:** 13 dez 2026.
- **Resultado:** por medir.

### 22 nov 2026: Receitas na barra, ceia de Natal e custo por pessoa

- **O quê:** barra de baixo passa a Início · Compras · Receitas · Contas ·
  Combustível ("Mercado" e "Mobilidade" mudam de nome; as Receitas saem de
  Mercado → Ementas; a Poupança passa para a lista "Mais" do Início e a
  barra lateral). Página `/ceia-de-natal` com a consoada por cadeia,
  calculada no `cron-paginas-marca` de novembro ao Dia de Reis
  (`lib/natal.js`, `lib/natalGerar.js`). Nas receitas, o custo por pessoa
  com os preços de hoje vai para o topo, a descrição do Google e a imagem
  de partilha (só com 75% ou mais dos ingredientes com preço).
- **Porquê:** as ementas estavam no terceiro nível e passavam
  despercebidas; o Natal é a maior época de pesquisas de preços de
  supermercado; um preço por pessoa partilha-se melhor do que "€€".
- **Medida:** `ecra` = `receitas` contra o `mercados`/`ementas` de antes;
  visitas a `/ceia-de-natal` e entradas `wa-natal-*` e `email-natal-*`;
  cliques no Google das páginas `/receitas/*` (Search Console).
- **Rever em:** 13 dez 2026.
- **Resultado:** por medir.

### 16 nov 2026: comparações equivalentes e início para quem chega de novo

- **O quê:** famílias de produtos (`FAMILIAS` em
  `lib/supermercados/relevancia.js`): bacalhau, pescada, salmão, camarão e
  amêijoas perguntam o tipo (seco, postas, lombos, desfiado…) e cada tipo
  apanha todos os seus produtos, mesmo sem a palavra no nome; regras novas
  para óleo, cebola, maçã e gel de banho; as páginas de preços deixam de
  mostrar linhas já guardadas de outro produto. A tabela de preços deixa de
  sair do ecrã a 360 px. Na primeira visita, o início mostra a marca, uma
  frase e o cabaz com "Comparar a minha lista" antes do combustível.
- **Porquê:** `/precos/bacalhau` dava postas do Auchan como 6,90 €/kg mais
  baratas do que o bacalhau seco do Continente. Só 1 em 10 convidados
  comparava, e são esses que voltam (25% contra 4%).
- **Medida:** convidados que comparam (`convidados_site.comparou_em`) acima
  de 10%; `inicio_cabaz` com `acao: trocar`; cadeias em `/precos/bacalhau`.
- **Rever em:** 30 nov 2026.
- **Resultado:** por medir.

### 14 nov 2026: arranque da campanha de 16 nov a 13 dez

- **O quê:** página `/barometro` (custo do cabaz básico por cadeia, semana
  a semana, guardado pelo `cron-paginas-marca`) e `/imprensa`; entradas do
  Reddit, Telegram, YouTube e LinkedIn passam a ser contadas (`?o=rd-…`);
  kit com os textos e as etiquetas em `docs/CAMPANHA.md`.
- **Porquê:** dos cinco primeiros passos do plano, a partilha no WhatsApp
  e as páginas de combustível por concelho já existiam. Faltava o número
  que outros podem citar e o material para os canais que só o Ricardo
  opera.
- **Medida:** entradas por etiqueta (`metricas_dia`, tipo `campanha`),
  recorrentes acima de 8,9% (7 a 13 nov), visitas a `/barometro`.
- **Rever em:** todos os domingos até 13 dez 2026.
- **Resultado:** por medir.

### 13 nov 2026: captação nos momentos de valor (PR #219)

- **O quê:** alerta de preço por email em `/precos/<artigo>`; botão
  "Partilhar este resultado" na lista comparada; lembrete do dia das
  compras logo abaixo de "Vou comprar no…".
- **Porquê:** 144 listas comparadas, 0 lembretes, 0 alertas, 2 partilhas.
- **Medida:** `alerta_email_criado` (origem `seo`), `share`
  (`resultado_lista`), `lembrete_compras_abrir`, `lembrete_compras_criado`.
- **Rever em:** 27 nov 2026.
- **Resultado:** por medir.
