# Ecrã de entrar do PoupeJá: redesenho

Documento de trabalho do redesenho do ecrã de entrar. Atualizado no fim de
cada mudança. Estado atual: **as mudanças estão a ser feitas, por ordem**.

---

## Fase 0 · Conhecer o login

### As três linhas (preenchidas a partir do código, a confirmar)

- **A minha app:** o PoupeJá compara preços de supermercados e combustíveis
  e guarda talões, garantias e listas de compras, para famílias em Portugal
  que querem gastar menos.
- **A imagem:** não encontrei nenhuma fotografia para este ecrã no projeto
  (`public/` só tem ícones, o `og.png` e as fotografias das receitas). Fica
  "não tenho" até indicares outra.
- **Métodos de login:** assumo "Apple, Google e email", que é o que o ecrã
  pedido descreve.

### A stack em 4 linhas

1. **Plataforma:** web (Next.js 14, Pages Router, React 18) em
   xn--poupej-uta.com, também instalável como PWA. A app Android é um TWA ou
   um invólucro Capacitor que carrega o mesmo site (`capacitor.config.json`
   → `server.url`). Não há pasta `ios/`: **ainda não existe app iOS**.
2. **Estilos:** Tailwind 3 mais variáveis CSS próprias (`--pj-*`) em
   `styles/globals.css`, com tema claro e escuro (a classe `.dark` no
   `<html>`). Letras: DM Sans (texto) e Fraunces (`font-display`). Ícones:
   `lucide-react`.
3. **Autenticação:** Supabase Auth (`lib/supabase.js`), no cliente. Email e
   password (`signUp`, `signInWithPassword`, `resetPasswordForEmail`),
   Google (`signInWithOAuth`, `linkIdentity`) e conta anónima
   (`signInAnonymously`, só como recurso).
4. **Modo convidado:** quem não tem sessão entra sozinho como **convidado
   local** (`convidadoLocalNovo()` em `pages/index.js:51`). Os dados ficam no
   `localStorage` e sobem para a conta no primeiro login (`pull()` de
   `lib/sync.js`). A conversão é contada por `registarConversaoConvidado()`
   (`lib/convidado.js`).

### O que a pessoa vê hoje (é diferente do que o pedido descreve)

O pedido fala de um cartão com "Welcome back", separadores e ícones sociais.
**O PoupeJá não tem esse ecrã.** O que existe:

- O `EcraAuth.jsx` tem 4 ecrãs internos: `Landing`, `Registo`, `Login` e
  `RecuperarPass`. Mas o `pages/index.js:629` abre-o **sempre** com
  `ecraInicial="login"`, e o "Voltar" do Login chama `onCancelar`. Por isso
  **a `Landing` e o `Registo` nunca aparecem a ninguém**: são código morto.
  O `!user` da mesma linha também nunca acontece, porque sem sessão a app
  cria logo um convidado local.
- Para "criar conta" existe outro sítio: a folha `ModalCriarConta.jsx`
  (Google ou email e password), aberta a partir de vários ecrãs.
- No Início, o convidado vê a ligação "Criar conta · Entrar"
  (`EcraInicio.jsx:1024-1026`).

**Problema mais grave:** quem tem conta Google (136 das 214 contas) e toca em
"Entrar" encontra só email e password. O Google só aparece na folha de
**criar** conta. Funciona (o OAuth entra na conta que já existe), mas a
pessoa tem de adivinhar que "Criar conta" é o caminho para entrar.

### Inventário do ecrã atual, de cima para baixo

**Ecrã "Entrar" (`Login`, `EcraAuth.jsx:470-560`), o único que se vê:**

| # | Elemento | Decisão | Porquê |
|---|---|---|---|
| 1 | "← Voltar" | **Muda** para um "Fechar" (X) de 44 pt, no canto superior esquerdo, por cima da imagem | O convidado tem de poder sair sem entrar. O spec não tem nenhuma saída, e sem ela o convidado fica preso |
| 2 | "BEM-VINDO DE VOLTA" (sobretítulo) | **Sai** | Não diz nada, e é falso para quem ainda não tem conta |
| 3 | "Entrar na conta" (título) | **Sai** | Fica no lugar dele o símbolo e o nome da app |
| 4 | "Usa as credenciais que criaste." | **Sai** | Supõe que a pessoa já tem password, o que não é verdade para as contas Google |
| 5 | Rótulo "EMAIL" + campo | **Muda** para o 2.º passo do botão "Continuar com email" | O primeiro ecrã é uma escolha, não um formulário |
| 6 | Rótulo "PASSWORD" + campo + olho | **Muda** para o 3.º passo, só se a pessoa usar password | Ver a decisão 2 no fim |
| 7 | Caixa de erro vermelha | **Muda** para texto por baixo do campo, com `role="alert"` | O erro fica junto do campo que o causou |
| 8 | Botão "Entrar →" | **Muda** para "Continuar" no passo do email | Um caminho só, sem "entrar" contra "criar" |
| 9 | "Esqueceu a palavra-passe?" | **Muda de sítio** para o passo da password | Só faz sentido a quem tem password |

**Ecrã `Landing` (código morto, `EcraAuth.jsx:86-170`):** porquinho num
quadrado verde, "A tua carteira digital portuguesa", "PoupeJá", 4 cartões de
funcionalidades, "Grátis · Sem cartão…", botão Google, botão de convidado com
legenda, "Preferes email? Criar conta · Já tenho conta" e o banner de
instalar. **Sai tudo.** O porquinho e o nome passam para a marca do ecrã novo.
O convidado não precisa de botão, porque a app já abre em modo convidado.

**Ecrã `Registo` (código morto):** nome, email, password, caixa de
privacidade, aceitação da política. **Sai.** A aceitação passa a ser as
ligações legais do ecrã principal. O nome continua a sair do email, como já
acontece na `ModalCriarConta`, e muda-se nas Definições.

**Fora do ecrã, mas ligados a ele:** a `ModalCriarConta` (folha de criar
conta do convidado) e "Criar conta · Entrar" no Início. Ver a decisão 4.

### Métodos de login: o que há de verdade

Contagem tirada do Supabase (`auth.users` + `auth.identities`) a 12/12/2026:

| Método | Configurado | Contas | Ativas nos últimos 30 dias | O que falta |
|---|---|---|---|---|
| **Google** | Sim, a funcionar | 136 | 106 | Só aparecer no ecrã de entrar |
| **Email + password** | Sim, a funcionar | 78 | 30 | Passar a ser um botão; decidir código ou password |
| **Apple** | **Não.** Não há código, não há nenhuma identidade Apple | 0 | 0 | Apple Developer (99 $/ano), Services ID, chave .p8, ligar no Supabase. Fica escondido atrás de uma opção desligada |
| **Anónimo (Supabase)** | Há código (`signInAnonymously`), mas não existe nenhuma conta anónima | 0 | 0 | Nada. Na prática o convidado é **local** |
| GitHub / Facebook | Não existem | 0 | 0 | Nada a retirar |

- **2 contas** têm dois métodos ligados (Google + email) e **nenhum email
  aparece em mais do que uma conta**. Ou seja, hoje não há contas duplicadas.
- Não consegui ler a configuração de fornecedores do Supabase (o endpoint
  `/auth/v1/settings` está bloqueado pela rede desta sessão). O estado da
  Apple e do anónimo foi deduzido dos dados e do código.

### Fluxos que dependem deste ecrã e não podem partir

1. **Entrar com email e password:** `signInWithPassword` → `onAuth` →
   `setEcraEntrar(false)`. A pessoa volta ao separador onde estava, porque o
   estado do `index.js` não se perde.
2. **Entrar ou criar conta com Google:** `signInWithOAuth`, `redirectTo` =
   origem → `onAuthStateChange` → `largarConvidadoLocal()` +
   `sessionParaUser`. **Volta sempre ao Início**, não ao ecrã onde estava
   (falha que já existe hoje).
3. **Criar conta por email (convidado local):** `signUp` com
   `emailRedirectTo` → email de confirmação → o link abre a origem → sessão.
   O `/confirmar` é uma rota antiga que redireciona para `/`.
4. **Convidado anónimo → conta:** `updateUser` / `linkIdentity` mantêm o
   mesmo `user_id`. Hoje não tem utilizadores, mas o código fica.
5. **Recuperar password:** `resetPasswordForEmail` → link → evento
   `PASSWORD_RECOVERY` → `DefinirNovaPass` (`index.js:623`).
6. **Dados do convidado → conta:** o `pull()` do `lib/sync.js` sobe as chaves
   locais no primeiro login. **Não mexo nisto.**
7. **Sair:** `handleLogout` → `signOut` → volta a convidado local.
8. **`/?entrar=1`:** abre o ecrã de entrar (usado pelo `/admin`).
9. **Estatísticas:** `evento("login", { method })` e
   `registarConversaoConvidado()`. Os nomes dos eventos mantêm-se.

### Testes e compilação, ponto de partida

- `npm test`, com as dependências instaladas: **656 testes, 656 passam**.
- `next build`: compila, mas a exportação falha numa página que não tem nada
  a ver com o login (`/supermercado-mais-barato`). Nesta sessão não há rede
  para o Supabase nem para as fontes externas (o registo mostra
  `fetch failed`), a página recebe dados vazios e rebenta. As outras 539
  páginas geram-se bem. Depois de cada mudança comparo com este ponto de
  partida: o login não pode acrescentar nenhuma falha.

### Nota de partida: 26/100

| # | Critério | Nota | Porquê |
|---|---|---|---|
| 1 | Um caminho só | 2 | "Entrar" e "Criar conta" são dois sítios diferentes (ecrã e folha), com campos diferentes |
| 2 | Apple e Google à vista e a funcionar | 2 | O Google funciona, mas não está no ecrã de entrar. A Apple não existe |
| 3 | Email como botão, sem atrito | 2 | Dois campos logo à cabeça. Os campos não têm `autoComplete` nem `name`, por isso o gestor de passwords tem de adivinhar |
| 4 | Zero texto inútil | 5 | Três linhas de cabeçalho que não informam. Pelo menos não há emoji, cartão nem inglês |
| 5 | Fundo com identidade | 2 | Cor lisa do tema (`--pj-surface`). Legível, mas igual a qualquer ecrã de definições |
| 6 | Botões ao alcance do polegar | 3 | O formulário e o botão estão na metade de cima. O "Voltar" fica no canto mais difícil de alcançar |
| 7 | Ligações legais | 1 | Nenhuma no ecrã de entrar. A política existe (`/privacidade`); os termos não existem |
| 8 | Etiqueta "última vez" | 0 | Não existe |
| 9 | Acessibilidade | 4 | Bom contraste nos tokens. Mas os rótulos são `<p>` e não `<label>` (o leitor de ecrã não os liga ao campo), o olho não tem nome e tem 32 px |
| 10 | Estados de carregamento e erro | 5 | O botão mostra "A entrar…" e fica desativado, e os erros vêm traduzidos. Sem rede aparece a mensagem crua do browser |

---

## Decisões tomadas (12/12/2026)

1. **Apple: fora.** Não há conta Apple Developer nem app iOS. Não há botão
   nem código; o que é preciso para o ligar está no relatório final.
2. **Email: código.** Escreves o email e recebes um código (ou uma ligação)
   por email. Para quem já usa password, há "Entrar com password". Não
   mexi na configuração do Supabase.
3. **Fechar (X) para o convidado:** sim.
4. **Folha "Criar conta":** os botões levam ao mesmo ecrã de entrar.
5. **Imagem:** não tenho. Fica fundo liso escuro, com a estrutura pronta.

---

## As mudanças

### 1 · Tirar os separadores "Entrar" e "Criar conta"

- **Como estava:** dois caminhos. "Entrar" (`EcraAuth`, ecrã `Login`) pedia
  email e password a quem já tinha conta; "Criar conta" era outra folha
  (`ModalCriarConta`), com o seu próprio formulário (email + password +
  confirmação por email), e havia ainda um ecrã `Registo` (nome, email,
  password, caixa de aceitação), que já ninguém via. No Início: "Criar conta
  · Entrar".
- **Como ficou:** um caminho só. O passo do email
  (`EcraAuth.jsx`, `PassoEmail`) pede só o email e chama
  `signInWithOtp({ shouldCreateUser: true })`: conta nova ou antiga, o
  servidor manda um código (e uma ligação) e a resposta no ecrã é a mesma.
  O passo do código (`PassoCodigo`) entra com `verifyOtp`. Quem prefere a
  password tem "Entrar com password" (`PassoPassword`) e, aí,
  "Esqueci-me da password" (`PassoRecuperar`). Saíram `Landing`, `Registo`,
  `Login`, `RecuperarPass` e o botão de convidado anónimo (código morto).
  A folha de criar conta deixou de ter formulário: "Continuar com email"
  abre o mesmo ecrã, já no passo do email (`pages/index.js:631`,
  `ecraEntrar === "email"`). O Início tem uma ligação só, "Entrar"
  (`EcraInicio.jsx:1024`).
- **Regras em `lib/login.js`** (testadas em `tests/login.test.mjs`):
  `normalizarEmail` (minúsculas, sem espaços), `emailValido`,
  `limparCodigo` (aceita "123 456" colado), `nomeDoEmail` (nome de uma conta
  nova) e `traduzErro` (português, nunca diz se o email tem conta).
- **Porque é melhor:** ninguém tem de saber se já tem conta antes de dizer
  quem é, e ninguém leva com "email já registado" ou "conta não encontrada".

**Testes (browser com o Supabase simulado, 393 × 852):**

| Caso | Resultado |
|---|---|
| Email com maiúsculas e espaço no fim (`  Rui.Silva@Mail.PT `) | Vai para o servidor como `rui.silva@mail.pt` |
| Conta nova e conta existente | O mesmo pedido (`create_user: true`) e o mesmo ecrã: "Enviámos um email para…". Nada diz se a conta existe |
| Código errado | "Esse código não está certo ou já passou do prazo. Pede outro.", por baixo do campo |
| Código colado com espaço ("123 456") | Entra sozinho, sem tocar em "Entrar" |
| Password errada | "O email ou a password não estão certos." (igual se o email não existir) |
| Recuperar password | Pedido enviado; resposta "Se houver uma conta com…" |
| Password certa | Entra |
| Sem rede | "Sem ligação à internet. Tenta outra vez quando tiveres rede." |
| Convidado | A app continua a abrir direto, sem ecrã de entrar |
| A mesma pessoa com Google e depois com o mesmo email | O Supabase liga as duas à mesma conta (ligação automática por email verificado). Prova nos dados: 2 contas já têm Google + email e **nenhum email está em duas contas**. Não há duplicados, não é preciso ligar nada |

**Ficheiros:** `EcraAuth.jsx`, `ModalCriarConta.jsx`, `EcraInicio.jsx`,
`pages/index.js`, `lib/login.js`, `tests/login.test.mjs`.
**Testes:** 661 passam. **Compilação:** igual ao ponto de partida.

**Completado no fim (commit à parte):** nas Definições o convidado ainda
tinha duas portas ("Cria a tua conta grátis" e "Já tenho conta — entrar").
Ficou uma só, "Guarda o teu progresso numa conta · Com a Google ou com
email. Se já tens conta, entras nela.", que abre o ecrã novo
(`SecaoDefinicoes.jsx`). Testado: Definições → ecrã de entrar; folha de
criar conta → "Continuar com email" → passo do email → "Voltar" devolve a
app.

### 2 · Apple e Google em primeiro lugar

- **Como estava:** o Google não aparecia no ecrã de entrar: só na folha de
  criar conta, com um botão de 15 px. A Apple não existe.
- **Como ficou:** "Continuar com a Google" é o primeiro botão, a toda a
  largura (345 pt em 393), com o G oficial a cores sobre fundo branco e
  texto `#1f1f1f`, como pede a Google (`EcraAuth.jsx`, `BotaoMetodo` e
  `entrarComGoogle`). A mesma função serve a folha de criar conta, que liga
  a Google à mesma conta se o convidado tiver sessão anónima
  (`linkIdentity`). Não há Apple, GitHub nem Facebook: o código não os
  tinha, e no Supabase há 0 contas desses métodos.
- **Estados:** depois do toque, o botão mostra uma roda e "A abrir a
  Google…", e os outros botões ficam desativados (não há dois pedidos).
  Sem rede: "Sem ligação à internet…" e o botão volta a ficar ativo.
  Quem volta da Google com o "atrás" do telemóvel encontra o botão normal
  (evento `pageshow`, `useRepoeAoVoltar`). Quem cancela na Google volta com
  `#error=access_denied`: a app abre como estava, sem mensagem, e o lixo
  sai do endereço (`pages/index.js`, depois de o Next fazer o seu próprio
  replace). A roda fica parada com "reduzir movimento".
- **Botões em CSS num só sítio:** `.pj-login-botao` em
  `styles/globals.css` (cápsula de 50 pt, raio 25, 17 pt/600, ícone e texto
  centrados juntos, `min-height` para crescer com a letra grande).
- **Regra 4.8 da App Store:** não se aplica enquanto não houver app iOS.
  Quando houver, a Apple obriga a oferecer o "Iniciar sessão com a Apple"
  ao lado da Google (ver "O que só tu podes fazer").
- **Porque é melhor:** 64 % das contas são Google; agora entram num toque
  a partir do ecrã onde procuram, sem password para esquecer.

| Caso | Resultado |
|---|---|
| Ordem e largura | Google acima do email, 345 px de largura |
| Toque em "Continuar com a Google" | "A abrir a Google…", botão do email desativado, sai para `…/authorize?provider=google&redirect_to=<site>` |
| Cancelar na Google | App normal, sem mensagem vermelha, endereço limpo |
| Sem rede | Mensagem em português, botão volta a ativo |

**Ficheiros:** `EcraAuth.jsx`, `ModalCriarConta.jsx`, `pages/index.js`,
`styles/globals.css`. **Testes:** 661 passam. **Compilação:** igual ao ponto
de partida.

### 3 · O email passa a ser um botão

- **Como estava:** dois campos (email e password) e "Esqueceu a
  palavra-passe?" ocupavam o ecrã inteiro, para os 36 % que usam email.
- **Como ficou:** o primeiro ecrã não tem campos: "Continuar com a Google"
  e "Continuar com email" (fundo `#2a2a2d`, texto branco, sem ícone, o mais
  discreto; token `--pj-login-email` em `styles/globals.css`). O email abre
  o passo seguinte (`.pj-login-passo`): **um** campo (`type="email"`,
  `inputMode="email"`, `autoComplete="email"`, foco já lá) e "Continuar".
  Depois, o código (`autoComplete="one-time-code"`, teclado numérico; colar
  ou a sugestão do teclado entram sozinhos) ou, para quem prefere,
  "Entrar com password" (campo `current-password` e o email escondido como
  `username`, para o gestor de passwords). "Esqueci-me da password" vive no
  passo da password. Não há "Lembrar-me": o Supabase guarda a sessão.
  Há sempre "Voltar" ou "Usar outro email" (44 pt).
- **Erros:** por baixo do campo, com `role="alert"`, `aria-invalid` e
  `aria-describedby` ("Esse email não parece completo. Falta alguma coisa
  depois do @?"). Nada de caixas de alerta.
- **Teclado:** os passos começam logo abaixo da barra do sistema, sem
  título, e quando o teclado abre o botão desliza para a vista
  (`mostrarBotaoAcimaDoTeclado`).
- **Porque é melhor:** a primeira coisa que a pessoa vê é uma escolha de
  um toque, não um formulário.

| Caso | Resultado |
|---|---|
| Primeiro ecrã | 0 campos, 2 botões |
| Passo do email | 1 campo, teclado de email, preenchimento automático, foco no campo |
| Voltar | Regressa aos botões |
| Gestor de passwords | Vê o email (`username`) e a password (`current-password`) |
| Código | Teclado numérico, `one-time-code`, aceita colar |
| 320 × 568 com teclado (fica 320 × 308 visível) | "Continuar" acaba a 273 de 308: à vista |
| 375 × 667 com teclado | "Continuar" acaba a 261 de 407 |

**Ficheiros:** `EcraAuth.jsx`, `styles/globals.css`. **Testes:** 661 passam.
**Compilação:** igual ao ponto de partida.

### 4 · Tirar o texto foleiro e a caixa

- **Como estava:** "BEM-VINDO DE VOLTA", "Entrar na conta", "Usa as
  credenciais que criaste." (e, no código morto, "A tua carteira digital
  portuguesa", 4 cartões de funcionalidades e "Grátis · Sem cartão…").
  Não havia emoji nem inglês, nem cartão com sombra.
- **Como ficou:** o primeiro ecrã tem só o símbolo da app (`/icon.svg`, o
  mesmo porquinho do ícone instalado) ao lado do nome "PoupeJá" (Fraunces,
  a letra dos títulos do projeto, 32 pt, peso 600), e os botões. Todo o
  texto do ecrã: "PoupeJá · Continuar com a Google · Continuar com email".
  Sem título, sem frase, sem cartão, sem sombras (`.pj-login-marca`).
- **Fechar (X):** 44 × 44 pt no canto superior esquerdo, dentro da área
  segura, com o nome "Fechar e continuar sem conta" para o leitor de ecrã
  (`.pj-login-fechar`). Devolve a app em modo convidado, onde a pessoa
  estava.
- **Logótipo:** o projeto tem o símbolo (`public/icon.svg`) mas não tem um
  logótipo com o nome desenhado; o nome é texto. Se quiseres um logótipo a
  sério, é uma tarefa à parte.
- **Frases que podes escolher (não pus nenhuma):**
  1. "Compara, guarda e poupa todos os meses" (6 palavras)
  2. "Folhetos, talões e combustível num só sítio" (6)
  3. "Gasta menos no supermercado e na bomba" (6)
  A minha opinião: o ecrã fica melhor sem nenhuma. Quem chega aqui já está
  na app e já sabe para que serve.
- **Porque é melhor:** sem ruído, o olho vai direto para a escolha.

| Verificação | Resultado |
|---|---|
| Texto do ecrã | "PoupeJá", "Continuar com a Google", "Continuar com email" |
| Inglês, Lorem, texto de modelo | Nenhum |
| Emoji / boas-vindas | Nenhum |
| Marca | "PoupeJá" a 32 px, peso 600, símbolo ao lado |
| Cartão / sombras | 0 elementos com sombra |
| X | Fecha e volta ao modo convidado |

**Ficheiros:** `EcraAuth.jsx`, `styles/globals.css`. **Testes:** 661 passam.
**Compilação:** igual ao ponto de partida.

### 5 · Uma imagem a sério

- **Como estava:** a cor lisa do tema (`--pj-surface`, creme `#f6f5f0` no
  claro). Sem gradiente roxo, mas igual a qualquer ecrã de definições.
- **Como ficou (sem fotografia, porque não há):** fundo liso escuro
  `#101512`. Não inventei a cor: é o fundo do **tema escuro que o projeto
  já tem** (`html.dark` em `styles/globals.css`), um escuro quente com laivo
  verde da marca. Todo o fluxo de entrar (primeiro ecrã e passos do email)
  usa os valores desse tema, seja qual for o tema da app (`.pj-login`,
  `.pj-login-passo`). Assim não salta de escuro para claro a meio. A barra do
  sistema (Android, PWA) passa a `#101512` enquanto o ecrã está aberto e
  volta ao verde `#0b6b4f` à saída (`useCorDaBarra`).
- **A estrutura da fotografia está pronta** (`ImagemLogin` em
  `EcraAuth.jsx`, `.pj-login-imagem` em `styles/globals.css`,
  `IMAGEM_LOGIN` em `lib/login.js`): ocupa até 55 % da altura com
  `object-fit: cover` e ponto de interesse (`foco`); a cor lisa fica por
  baixo enquanto carrega e a fotografia aparece com um desvanecer de 0,4 s
  (nenhum com "reduzir movimento"); os últimos 30 % desvanecem para a cor
  lisa. Para a ligar basta preencher `IMAGEM_LOGIN` com o ficheiro, o foco
  e a cor escura de baixo.
- **Porque é melhor:** o ecrã deixa de parecer uma página de definições e
  fica pronto para receber a fotografia, sem voltar a mexer no código.

**Contraste medido nas cores calculadas pelo browser (tema claro e escuro
da app, iguais):**

| Par | Contraste | Mínimo |
|---|---|---|
| "PoupeJá" (branco) sobre `#101512` | 18,5:1 | 4,5:1 |
| X (branco) sobre `#101512` | 18,5:1 | 3:1 |
| "Continuar com a Google" `#1f1f1f` sobre branco | 16,5:1 | 4,5:1 |
| "Continuar com email" branco sobre `#2a2a2d` | 14,3:1 | 4,5:1 |
| Rótulo "Email" sobre o fundo | 8,6:1 | 4,5:1 |
| Texto escrito no campo | 14,9:1 | 4,5:1 |
| Erro `#e0806b` sobre o fundo | 6,6:1 | 4,5:1 |

**Três direções para a fotografia (é a única coisa que pode ser só tua):**

1. **O produto em uso:** mãos a segurar um talão de supermercado amarrotado
   ao lado do telemóvel com o PoupeJá aberto, numa bancada de cozinha, luz
   de janela. É a fotografia que diz o que a app faz. Onde: fotografa tu
   próprio (é a melhor opção e não tem licença a tratar) ou procura
   "receipt phone kitchen" no Unsplash ou no Pexels.
2. **Um lugar:** um corredor de supermercado português ou uma banca de
   mercado (fruta, preços escritos à mão), tirado de cima ou ao nível dos
   olhos, com o fundo desfocado. Diz "isto é sobre as compras de todos os
   dias, cá". Onde: Unsplash ou Pexels ("mercado Lisboa", "Portuguese
   market"), ou uma fotografia tua num mercado municipal.
3. **Um pormenor de textura:** moedas de euro e um talão em grande plano,
   ou o porquinho mealheiro sobre madeira, com luz quente. É a mais
   discreta e a que melhor aguenta texto por cima. Onde: Unsplash/Pexels
   ("euro coins close up") ou fotografa um mealheiro em casa.

**Licenças que podes usar:** fotografias tuas; **Unsplash License** e
**Pexels License** (uso comercial grátis, sem atribuição obrigatória,
podes alterar; não podes revender a fotografia tal como está). Evita o
Google Imagens, o Pinterest e bancos pagos sem licença comprada. Não uses
fotografias com pessoas reconhecíveis ou marcas visíveis (logótipos de
supermercados), por causa dos direitos de imagem e das marcas.

**De que preciso:** vertical, pelo menos **1290 × 1400 px** (a largura de um
iPhone grande a 3×), com o motivo principal no **terço de cima e ao
centro**. A metade de baixo deve ser escura ou simples, porque desvanece
para a cor lisa. Eu converto-a para WebP abaixo de 300 KB e escolho a cor
de baixo a partir dos tons escuros da própria fotografia.

**Ficheiros:** `EcraAuth.jsx`, `lib/login.js`, `styles/globals.css`.
**Testes:** 661 passam. **Compilação:** igual ao ponto de partida.

### 6 · Puxar os botões para baixo

- **Como estava:** cabeçalho, campos e botão "Entrar" na metade de cima; o
  "Voltar" no canto superior esquerdo, o mais difícil de alcançar com o
  polegar.
- **Como ficou:** o que é para ver em cima (espaço da fotografia e marca a
  58 %), o que é para tocar em baixo (botões a partir de 68 %). Espaçadores
  que encolhem (`.pj-login-esp-topo`, `-marca`, `-fundo` em
  `styles/globals.css`): num ecrã mais baixo encolhe o espaço da
  fotografia, os botões nunca (`flex-shrink: 0`). Dentro da área segura
  (`env(safe-area-inset-*)`). Sem scroll. Ecrã em `position: fixed` por
  baixo da faixa dos cookies, para ela não o empurrar para fora da vista
  (o X desce quando a faixa está aberta). Nos ecrãs largos (tablet,
  computador) os botões ficam com 440 px no máximo, centrados. A app é só
  vertical (`manifest.json` → `orientation: portrait`): não há paisagem a
  testar.
- **Com 2 botões em vez de 3:** a posição de cada elemento é a que pediste
  (marca a 58 %, botões a 68 %). Sem a Apple, o bloco de botões é 62 pt mais
  curto e sobra esse espaço por baixo. Quando a Apple entrar, o espaço fica
  preenchido sem mexer em nada.
- **Porque é melhor:** num telemóvel grande segura-se e entra-se com uma
  mão só.

**Medidas no browser (posição do centro da marca e do topo do 1.º botão):**

| Ecrã | Marca | Botões | Último botão → fundo do ecrã | Sem scroll |
|---|---|---|---|---|
| 393 × 852 (referência) | 58 % | 68 % | 161 px | sim |
| 320 × 568 (o mais pequeno, iPhone SE 1.ª) | 58 % | 68 % | 70 px | sim |
| 375 × 667 (iPhone SE 2/3) | 58 % | 68 % | 101 px | sim |
| 360 × 780 (Android médio) | 58 % | 68 % | 138 px | sim |
| 440 × 956 (o maior, iPhone 16 Pro Max) | 58 % | 68 % | 194 px | sim |
| 820 × 1180 (tablet) | 58 % | 68 % | 266 px | sim |
| 1440 × 900 (computador) | 58 % | 68 % | 176 px | sim |

Em todos: botões de 50 px, 12 px entre eles e margens de 24 px.
**Letra a 200 %** (393 × 852 e 320 × 568): os botões crescem (104 e 144 px
de altura), o texto passa para duas ou três linhas e nada fica cortado.

**Ficheiros:** `EcraAuth.jsx`, `styles/globals.css`. **Testes:** 661 passam.
**Compilação:** igual ao ponto de partida.

### 7 · Privacidade e termos em baixo

- **Como estava:** nenhuma ligação legal no ecrã de entrar. A política só
  aparecia no `Registo`, que ninguém via, e abria noutro separador
  (`target="_blank"`).
- **Como ficou:** "Política de privacidade" por baixo dos botões, centrada,
  13 pt, `#9a9aa0`, com 44 pt de área de toque (`LigacoesLegais` em
  `EcraAuth.jsx`, `.pj-login-legal` em `styles/globals.css`). É um `<a>` a
  sério dentro de `<nav aria-label="Informação legal">`: o leitor de ecrã lê
  "ligação". Abre numa **folha dentro da app** (`FolhaLegal`: a página real
  `/privacidade` num `iframe`), com o foco no botão de fechar, e fecha-se
  com o X ou com Escape. O ecrã de entrar continua por baixo, sem perder
  nada. Para isso:
  - `next.config.js`: o CSP passa a deixar o site emoldurar-se a si próprio
    (`frame-src 'self' …`). O `frame-ancestors 'self'` continua: nenhum
    outro site pode emoldurar o PoupeJá.
  - `pages/privacidade.jsx`: dentro da folha, o "Voltar" da página
    esconde-se (abriria a app dentro da própria folha).
- **"Termos de serviço": desligado.** Não existe nenhuma página nem texto de
  termos no projeto e não inventei texto legal. A ligação está pronta em
  `lib/login.js` → `LEGAL.termos`: basta criar a página e preencher. O
  teste `tests/login.test.mjs` impede que uma ligação aponte para uma página
  que não existe.
- **A política está desatualizada num ponto** (não lhe mexi, é texto legal):
  em "Tenho de criar conta?" diz que o convidado "fica só uma conta
  anónima" e que "na app de telemóvel (Android/iOS) é preciso conta". Hoje o
  convidado é local (não há nenhuma conta anónima no Supabase) e a app
  Android também abre em modo convidado.
- **Porque é melhor:** quem cria conta pode ler o que aceita sem sair da app,
  e a Apple exige isto (regra 5.1.1) quando houver app iOS.

| Verificação | Resultado |
|---|---|
| Leitor de ecrã | 1 ligação, "Política de privacidade", em "Informação legal" |
| Tamanho e toque | 13 px, área de 44 px |
| Posição | 95 % da altura no browser sem barra do sistema (92 % num iPhone com barra de 34 pt) |
| Contraste `#9a9aa0` sobre `#101512` | 6,6:1 |
| Abrir | Folha dentro da app com a página certa ("Política de Privacidade") |
| Foco | Vai para "Fechar: Política de privacidade" |
| Fechar | Escape ou X; o ecrã de entrar continua lá |

**Ficheiros:** `EcraAuth.jsx`, `lib/login.js`, `styles/globals.css`,
`next.config.js`, `pages/privacidade.jsx`, `tests/login.test.mjs`.
**Testes:** 663 passam. **Compilação:** igual ao ponto de partida.

### 8 · A etiqueta "Última vez"

- **Como estava:** não existia. Quem se esquecia de como tinha entrado
  arriscava criar uma segunda conta vazia (não com o mesmo email, que o
  Supabase liga, mas com outro, por exemplo o Gmail em vez do email do
  trabalho).
- **Como ficou:** depois de cada entrada **com sucesso** o dispositivo guarda
  só o método (`"google"` ou `"email"`) em `poupeja_ultimo_metodo`
  (`lib/login.js`: `guardarUltimoMetodo`, `lerUltimoMetodo`). Nunca o email
  nem o nome. Esta chave fica fora da sincronização (`CHAVES_SYNC` em
  `lib/sync.js`), por isso é só deste telemóvel. A Google sai da app para
  entrar, por isso o toque marca um "pendente" (`marcarMetodoPendente`) e
  só quando a sessão chega (`confirmarMetodoPendente`, chamado em
  `pages/index.js` no arranque e no `SIGNED_IN`) passa a "última vez". Sem
  sessão (cancelou, falhou) o pendente é deitado fora e a etiqueta não muda.
  O mesmo vale para a ligação que chega por email.
- **No ecrã:** cápsula "Última vez" (11 pt, peso 600, branco sobre o verde
  escuro da marca `#0b6b4f`, 6,4:1), pousada no canto superior direito do
  botão, metade para fora (`.pj-login-etiqueta`). É absoluta: não empurra os
  outros botões. Os botões têm um espaço vertical que cresce com a letra
  (`padding: calc(0.45em + 6px)`), por isso a etiqueta nunca toca no texto.
  O botão tem `aria-label` "Continuar com a Google, usado da última vez".
- **Porque é melhor:** semanas depois a pessoa vê logo por onde entrou, e não
  cria uma conta vazia por engano.

| Teste | Resultado |
|---|---|
| Primeira visita | Sem etiqueta |
| Entrar com email, sair, abrir o ecrã | Etiqueta no email |
| Entrar com a Google, sair, abrir o ecrã | A etiqueta mudou para a Google |
| Leitor de ecrã | "Continuar com a Google, usado da última vez" (e o mesmo para o email) |
| O que fica no telemóvel | `{"poupeja_ultimo_metodo":"google"}`, sem email |
| Cancelar a Google | A etiqueta continua no método anterior |
| Password errada | A etiqueta não mexe |
| Letra normal e a 200 % | Não tapa o texto; os botões ficam exatamente no mesmo sítio com e sem etiqueta; metade fora (10 de 19 px; 16 de 32 px) |
| Apagar os dados da app | A etiqueta desaparece |
| Testes de unidade (`tests/login.test.mjs`) | Pendente só conta com sessão do mesmo método; pendente com mais de 30 min é ignorado; valores estranhos (um email) são recusados |

**Ficheiros:** `EcraAuth.jsx`, `lib/login.js`, `pages/index.js`,
`styles/globals.css`, `tests/login.test.mjs`. **Testes:** 667 passam.
**Compilação:** igual ao ponto de partida.

**Convidado, de novo, depois das 8 mudanças:** um convidado com uma lista de
compras no telemóvel entra pelo ecrã novo (código por email); a lista sobe
para a conta (2 envios para `dados_utilizador` com "Leite"), continua no
telemóvel e ele deixa de ser convidado local.
