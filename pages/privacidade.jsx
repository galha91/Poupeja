import { ShieldCheck } from "lucide-react";
import LayoutPublico from "../LayoutPublico";
import TopoPagina from "../TopoPagina";
import Head from "next/head";
import { URL_SITE } from "../lib/site";

const SECOES = [
  {
    titulo: "1. Quem somos (Responsável pelo tratamento)",
    texto: "O PoupeJá é uma aplicação web de gestão de poupança pessoal disponível em poupejá.com, criada para ajudar pessoas em Portugal a poupar no dia a dia. O responsável pelo tratamento dos dados é o titular do projeto PoupeJá, contactável através de poupeja.portugal@gmail.com. Esta política explica, de forma transparente, que dados recolhemos, porquê, onde ficam e que direitos tens.",
  },
  {
    titulo: "2. Que dados recolhemos",
    texto: "• Dados de conta: nome e endereço de email (a password é guardada de forma encriptada pelo nosso fornecedor de autenticação e nunca é acessível a nós). Se entrares com «Continuar com Google», recebemos da Google o teu nome e email, e mais nada; a autenticação passa pela Google.\n• Modo convidado (no site): cria uma conta anónima, sem nome nem email, só com um identificador técnico, para guardares os dados e os poderes passar para uma conta mais tarde. Se te registares, esse identificador mantém-se.\n• Dados que tu introduzes: talões, poupanças, listas de compras, contas fixas, garantias e preferências. Se usares o simulador de IRS ou registares a renda, também os valores que lá escreveres (rendimento, retenções, despesas, renda). Com sessão iniciada, estes dados são sincronizados com a tua conta, exceto os que o ponto 10 diz que ficam só no dispositivo.\n• Fotografias de talões: ficam guardadas apenas no teu dispositivo. Se autorizares a leitura por IA, a imagem é enviada uma vez para ser lida (ver ponto 5). Não é sincronizada com a tua conta nem com os teus outros dispositivos.\n• Dados técnicos: tipo de dispositivo (iOS, Android ou computador) e se instalaste a aplicação no ecrã principal.\n• Subscrição de notificações: caso ative as notificações push. Também funciona sem conta: nesse caso guardamos só o endereço técnico do browser para a entrega, sem nome nem email, e recebes apenas os avisos gerais (combustível à sexta, folhetos à quinta).\nNão recolhemos dados que não precises de nos dar para usar o serviço, e não fazemos qualquer rastreamento publicitário.\n• Localização aproximada: para mostrar o gasóleo mais barato perto de ti sem pedir nada, o Início usa a cidade aproximada que o nosso alojamento (Cloudflare) deduz do endereço IP. Serve só para essa consulta e não é guardada. A localização exata (GPS) só é usada se a autorizares no teu dispositivo: é enviada ao nosso servidor para procurar postos, carregadores ou lojas perto de ti e não fica na tua conta. Para algumas dessas pesquisas, as coordenadas seguem para os serviços indicados no ponto 5, sem o teu nome nem email.\n• Código de barras: se usares o leitor no Comparar preços, a imagem da câmara é lida no teu telemóvel e não sai dele. Só o número do código é enviado à Open Food Facts (base de dados aberta de produtos) para saber o nome do produto; nada fica guardado.",
  },
  {
    titulo: "3. Onde ficam os dados",
    texto: "Os teus dados ficam guardados de duas formas: (1) no teu dispositivo, através do armazenamento local do browser; e (2) na nossa base de dados, alojada na infraestrutura da Supabase, em servidores localizados na União Europeia (Irlanda). A sincronização na cloud permite-te aceder à tua conta a partir de qualquer dispositivo. Todas as comunicações são encriptadas (HTTPS).",
  },
  {
    titulo: "4. Para que usamos os dados e com que base legal",
    texto: "• Para te fornecer o serviço e sincronizar a tua conta entre dispositivos — base legal: execução do serviço que pediste.\n• Para te enviar o resumo semanal de folhetos, o email de combustível, os alertas de preço ou o lembrete do dia das compras por email — base legal: o teu consentimento (podes cancelar a qualquer momento).\n• Para te enviar notificações push — base legal: o teu consentimento (só se as ativares).\n• Para ler talões e receitas com serviços de IA de outras empresas — base legal: o teu consentimento, pedido antes do primeiro envio, em separado para talões e receitas. Podes retirá-lo em Definições → Privacidade; vale daí em diante. Sem ele, podes registar os talões à mão.\nNão usamos os teus dados para publicidade, perfilagem comercial ou venda a terceiros.",
  },
  {
    titulo: "5. Com quem partilhamos (subprocessadores)",
    texto: "Não vendemos nem cedemos dados pessoais. Para funcionar, o PoupeJá recorre a fornecedores que tratam dados em nosso nome, sob contrato e em conformidade com o RGPD:\n• Supabase — base de dados e autenticação (servidores na UE).\n• Google — só se escolheres entrar com a conta Google (autenticação).\n• Cloudflare — alojamento do site e entrega das páginas.\n• Anthropic — leitura automática da fotografia do talão. Só se autorizares: a imagem é então enviada para o modelo da Anthropic, que devolve a loja, a data, o total e o valor poupado; é isso que passa a aparecer na app. A imagem é enviada para essa leitura e mais nada — não a guardamos nos nossos servidores nem a associamos à tua conta. Dos artigos lidos guardamos só a loja, o nome do artigo, o preço e a data da compra, sem ligação a ti, para mostrar a todos os preços de loja que não estão online (por exemplo, o sortido fixo do Lidl).\n• Importar receitas — só se autorizares: quando colas um link, texto ou fotografia de uma receita, o conteúdo (o vídeo ou as imagens da publicação, a descrição, a fotografia ou o texto) é enviado para leitura automática à Google (Gemini) e à Anthropic, e a fala do vídeo pode ser transcrita pela Cloudflare. No serviço gratuito da Google, os conteúdos enviados podem ser usados pela Google para melhorar os seus modelos: não envies fotografias com dados pessoais. Não guardamos a fotografia; a receita lida fica só no teu aparelho. Contamos por dia, sem te identificar, quantas importações deram receita por origem (TikTok, Instagram, YouTube, site, fotografia, texto).\n• TomTom e Open Charge Map — carregadores elétricos perto de ti: recebem as coordenadas da pesquisa.\n• Photon (Komoot) e OSRM — lojas perto de ti e distância por estrada: recebem coordenadas arredondadas a cerca de 1 km.\n• OpenStreetMap — imagens dos mapas: recebe o teu endereço IP e a zona do mapa que abres.\n• Open Food Facts — recebe o número do código de barras que lês.\n• Resend — envio dos emails.\n• Serviços de notificações push dos browsers (Apple, Google, Mozilla) — entrega das notificações, se as ativares.\n• Google Analytics — medição de utilização do site (páginas vistas, ecrãs, origem da visita). Grava cookies próprios e os dados são tratados pela Google.\n• Awin — rede de afiliados. Quando abres um link para uma loja parceira, regista essa passagem para nos atribuir a comissão. Grava cookies próprios.\nAlém disso, temos um contador de visitas próprio, sem cookies: conta as páginas vistas por dia, a página e o tipo de site de onde vieste (por exemplo Google ou Facebook). Para contar visitantes diferentes num dia, usa um código calculado a partir do endereço IP e do browser, que muda todos os dias e é apagado no fim desse dia. Conta também, uma vez por dia e sem as ligar a ti, categorias largas: o distrito aproximado (obtido do IP, que não é guardado), o tipo de aparelho, se usas o site no browser ou como app, e se é a tua primeira visita (isto último é calculado no teu aparelho). Não guarda o IP, não te identifica e não permite seguir-te de um dia para o outro.\nNo mesmo espírito, contamos por dia, sem te identificar, que funcionalidades são usadas, o que se pesquisa no Comparar preços (e as pesquisas que não dão resultado), erros técnicos da página e quanto tempo as páginas demoram a abrir. Se usares a app sem conta (modo convidado), o teu aparelho guarda um código aleatório que nos diz quantas vezes voltaste, os passos que deste (por exemplo, comparar a lista) e o tipo de site de onde vieste da primeira vez; se nos deres o teu email para um alerta ou para os folhetos, esse código fica ligado a esse email. Se responderes à pergunta «Isto foi útil?», guardamos só a resposta, o dia e o comentário que decidires escrever, sem ligação a ti.\nO Google Analytics e o Awin só gravam cookies se aceitares o aviso de cookies; se recusares, o Awin nem é carregado e o Google Analytics fica sem cookies. A app funciona na mesma. Podes mudar de ideias limpando os dados do site no browser.",
  },
  {
    titulo: "6. Lista de compras partilhada",
    texto: "Se usares a função de partilhar uma lista de compras, é gerado um link único. Qualquer pessoa com esse link pode ver e editar essa lista, sem necessidade de conta. Por isso, não incluas informação pessoal ou sensível numa lista partilhada e partilha o link apenas com quem confias.",
  },
  {
    titulo: "7. Emails semanais e notificações",
    texto: "O resumo semanal de folhetos, o email semanal de combustível de um concelho (para quem o pede nas páginas públicas, sem conta; guardamos o email, o concelho e os últimos preços enviados, para dizer se subiram ou desceram), o alerta de sexta-feira quando os combustíveis vão subir na semana seguinte (só para quem marca essa opção ao subscrever), os alertas de preço por email do Comparar preços (para quem pede o aviso por email, sem conta; guardamos o email, o produto, o preço de referência ou alvo e a data do último aviso), o lembrete semanal do dia das compras (para quem o pede no fim da comparação da lista; guardamos o email, o dia escolhido e os nomes dos artigos da lista, atualizados quando a lista muda), a lista de espera do PoupeJá Negócios (para quem a pede na página /negocios; guardamos o email, o tipo de negócio e quanto disse que pagaria por mês, para avisar quando abrir e decidir se o serviço avança; para sair, basta responder a qualquer email nosso ou escrever-nos) e as notificações push são opcionais e baseados no teu consentimento. Podes desativar o email a qualquer momento em Definições → Resumo automático semanal, ou através da ligação \"cancelar subscrição\" presente em cada email (também para quem subscreveu sem conta). As notificações podem ser desativadas em Definições ou nas definições do teu dispositivo. Para sabermos se os emails chegam e são úteis, o nosso fornecedor de envio (Resend) diz-nos se cada email foi entregue, aberto ou devolvido e se carregaste num link. Para isso, os emails levam uma pequena imagem invisível e os links passam por um endereço do Resend antes de abrir a página. Guardamos só contagens por dia e por tipo de email, não o teu endereço nem o que abriste. Se preferires, desativa o carregamento de imagens no teu programa de email. Se um email for devolvido de vez ou marcado como spam, deixamos de te escrever.",
  },
  {
    titulo: "8. Os teus direitos (RGPD)",
    texto: "Ao abrigo do Regulamento Geral sobre a Proteção de Dados (RGPD), tens direito a:\n• Aceder aos teus dados pessoais\n• Corrigir dados incorretos\n• Apagar a tua conta e todos os dados associados\n• Receber os teus dados num formato portável\n• Opor-te ao tratamento e retirar o consentimento\nPara apagar a conta podes fazê-lo tu mesmo, na app, em Definições → Conta → Apagar conta, ou na página poupejá.com/apagar-conta. Para os restantes direitos, contacta-nos por poupeja.portugal@gmail.com. Tens também o direito de apresentar reclamação à autoridade de controlo nacional (CNPD — Comissão Nacional de Proteção de Dados).",
  },
  {
    titulo: "9. Durante quanto tempo guardamos os dados",
    texto: "Guardamos os teus dados enquanto a tua conta estiver ativa. Quando apagas a conta, ela e todos os dados guardados na nossa base de dados são apagados de imediato, e os dados guardados no dispositivo onde a apagaste também. Se nos pedires a eliminação por email, fazemo-lo no prazo máximo de 30 dias. Os dados guardados localmente no dispositivo podem ser removidos por ti a qualquer momento, limpando os dados do site no browser.",
  },
  {
    titulo: "10. Cookies e tecnologias semelhantes",
    texto: "As tuas listas, talões e preferências ficam no armazenamento local do teu dispositivo, tal como os artigos que vigias e a poupança estimada das listas otimizadas (só valores, lojas e datas). Os últimos preços que consultaste também ficam guardados no dispositivo, para a lista funcionar sem rede; esses nunca são sincronizados. Se tiveres sessão iniciada, são também sincronizados com a tua conta, para os teres em qualquer dispositivo (ver ponto 3). A fotografia do talão é a excepção: essa nunca é sincronizada, fica só no dispositivo onde a tiraste. As garantias (com as fotos das faturas), as contas que renovam (eletricidade, gás, telecomunicações, seguros) e o teu perfil e lembretes dos prazos do Estado também ficam só no dispositivo, mesmo com sessão iniciada: não são sincronizados nem enviados para nós. Não pedimos NIF, morada nem números de contrato. Para os levares para outro telemóvel, usa a cópia de segurança em Garantias. Exceção opcional: se ligares \"Avisos com a app fechada\" nas Definições, guardamos na tua conta só o nome e a data de cada lembrete (sem preços, lojas nem fotos), para te enviarmos a notificação no dia certo; ao desligar, essa lista é apagada da conta. Um token de sessão mantém-te com sessão iniciada.\nAlém desses, o site carrega dois serviços que gravam cookies próprios:\n• Google Analytics — cookies de medição (_ga), para sabermos quantas pessoas usam a app e por onde entram.\n• Awin — cookie de atribuição, para registar que foste tu a abrir um link de uma loja parceira e a comissão nos ser creditada.\nNão usamos cookies para te mostrar anúncios nem para construir perfis comerciais sobre ti. Se preferires, podes bloquear estes dois nas definições do browser ou com um bloqueador: a app funciona na mesma.",
  },
  {
    titulo: "11. Segurança",
    texto: "Protegemos os teus dados com ligações encriptadas (HTTPS) e com regras de acesso na base de dados que garantem que cada utilizador só acede aos seus próprios dados. Ainda assim, recomendamos que uses uma password forte e que não partilhes o teu dispositivo sem o bloquear.",
  },
  {
    titulo: "12. Menores",
    texto: "O PoupeJá não se destina a menores de 16 anos. Se és menor, utiliza a aplicação apenas com o conhecimento e a supervisão de um responsável legal.",
  },
  {
    titulo: "13. Alterações a esta política",
    texto: "Podemos atualizar esta Política de Privacidade ocasionalmente. Quando o fizermos, revemos a data de última atualização no topo desta página. Recomendamos que a consultes periodicamente.",
  },
  {
    titulo: "14. Contacto",
    texto: "Para qualquer questão sobre privacidade ou proteção de dados, contacta-nos através de poupeja.portugal@gmail.com.",
  },
];

const RESUMO = [
  { pergunta: "Que dados guardam?", resposta: "Se criares conta: o teu nome e email (a password fica encriptada, nem nós a vemos) e o que registas na app: talões, poupanças, listas de compras, preferências. Não pedimos NIF, morada nem números de contrato." },
  { pergunta: "Tenho de criar conta?", resposta: "Não, nem no site nem na app: podes usar tudo como convidado, sem nome nem email. A conta serve para guardares os dados e os teres em qualquer aparelho." },
  { pergunta: "Onde ficam?", resposta: "No teu aparelho. Com sessão iniciada (conta ou convidado), uma cópia fica na nossa base de dados (Supabase, na União Europeia, Irlanda) para sincronizar. As fotografias de talões e as garantias com fotos de faturas não são sincronizadas; a do talão só sai do aparelho se autorizares a leitura por IA." },
  { pergunta: "O que acontece à foto do talão?", resposta: "Fica no teu aparelho. Só se autorizares é enviada, uma vez, a uma IA (Anthropic) que lê a loja, a data e o total. A imagem não é guardada nos nossos servidores nem ligada à tua conta. Guardamos só loja, artigo, preço e data, sem ligação a ti, para mostrar preços de lojas que não estão online." },
  { pergunta: "Quem vê os meus dados?", resposta: "Só tu. Os fornecedores técnicos que fazem a app funcionar (alojamento, base de dados, email, IA, medição de visitas) estão listados na secção 5. Não vendemos dados nem os usamos para publicidade ou perfis comerciais." },
  { pergunta: "Como apago tudo?", resposta: "Em Definições → Conta → Apagar conta, ou em poupejá.com/apagar-conta. A conta e os dados na base de dados são apagados de imediato. Para qualquer outro pedido: poupeja.portugal@gmail.com." },
];

export default function Privacidade() {
  return (
    <LayoutPublico>
      {/* Sem isto a página herdava o título e a descrição da página inicial. */}
      <Head>
        <title>Política de Privacidade | PoupeJá</title>
        <meta name="description" content="Que dados o PoupeJá recolhe, onde ficam e com quem são partilhados. Listas, talões e preferências ficam no teu dispositivo." />
        <link rel="canonical" href={`${URL_SITE}/privacidade`} />
      </Head>
      <TopoPagina>
        <h1 className="font-display" style={{ fontSize: 30, fontWeight: 600, lineHeight: 1.15, letterSpacing: "-0.02em" }}>Política de privacidade</h1>
        <p style={{ fontSize: 14.5, color: "var(--pj-text-muted)", marginTop: 8 }}>Última atualização: 25 de dezembro de 2026</p>
      </TopoPagina>

      {/* Content */}
      <div className="flex flex-col gap-5">
        {/* Intro */}
        <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-4 flex gap-3">
          <ShieldCheck size={18} className="text-emerald-600 flex-shrink-0 mt-0.5" />
          <p className="text-[13px] text-emerald-800 leading-relaxed font-medium">
            Recolhemos o mínimo de dados, guardamo-los em servidores na União Europeia e nunca os vendemos nem usamos para publicidade. Tu controlas — podes aceder, corrigir ou apagar tudo quando quiseres. <a href="#resumo" className="underline font-bold">Ver o resumo</a>.
          </p>
        </div>

        {/* Resumo: a resposta curta antes das 14 secções. */}
        <div id="resumo" className="card p-4 scroll-mt-4">
          <p className="font-black text-slate-800 text-[14px] mb-3">Em resumo</p>
          <div className="flex flex-col gap-3 text-[13px] text-slate-600 leading-relaxed">
            {RESUMO.map((r, i) => (
              <p key={i}><strong className="text-slate-800">{r.pergunta}</strong><br />{r.resposta}</p>
            ))}
          </div>
          <p className="text-[12px] text-slate-400 mt-3">O texto completo, com todos os fornecedores e direitos, está nas secções abaixo.</p>
        </div>

        {/* Sections */}
        {SECOES.map((s, i) => (
          <div key={i} className="card p-4">
            <p className="font-black text-slate-800 text-[14px] mb-2">{s.titulo}</p>
            <p className="text-[13px] text-slate-500 leading-relaxed whitespace-pre-line">{s.texto}</p>
          </div>
        ))}
      </div>
    </LayoutPublico>
  );
}
