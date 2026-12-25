import Head from "next/head";
import LayoutPublico from "../LayoutPublico";
import TopoPagina from "../TopoPagina";
import { URL_SITE } from "../lib/site";

const SECOES = [
  ["1. O que é o PoupeJá", "O PoupeJá é um serviço digital, disponível em poupejá.com, que ajuda a comparar preços, organizar compras e gerir poupanças em Portugal. É um projeto independente: não é um serviço do Estado nem está ligado às cadeias de supermercados, às gasolineiras ou às marcas que mostra. Estes termos aplicam-se a quem usa o serviço, com ou sem conta."],
  ["2. Preços e informação", "Os preços vêm de fontes públicas, dos sites das lojas, de folhetos e de talões partilhados pelos utilizadores. Podem estar desatualizados, variar de loja para loja ou ter erros, e nem todas as cadeias estão incluídas em todas as comparações. O preço que conta é o que a loja ou o posto pratica no momento da compra: confirma-o antes de decidir."],
  ["3. Simuladores e apoios do Estado", "Os simuladores e as páginas sobre salários, impostos, crédito, garantias e apoios dão estimativas e informação geral. Não são aconselhamento financeiro, fiscal ou jurídico, nem substituem a entidade oficial. As fontes estão em poupejá.com/fontes."],
  ["4. Leitura com inteligência artificial", "Se autorizares, os talões e as receitas que escolheres são lidos por serviços de IA de outras empresas. A leitura pode falhar: confirma os valores, as quantidades e, se tiveres alergias, sempre os ingredientes. Podes retirar a autorização em Definições → Privacidade. O que é enviado e a quem está na Política de Privacidade."],
  ["5. A tua conta", "No site podes usar o PoupeJá sem te registares. Se criares conta, usa um email teu, guarda bem a password e avisa-nos se suspeitares de uso indevido. O serviço não se destina a menores de 16 anos. Podes apagar a conta quando quiseres, em Definições → Conta ou em poupejá.com/apagar-conta."],
  ["6. O que não podes fazer", "• Enviar talões falsos ou dados que saibas estarem errados.\n• Enviar conteúdo ilegal, ou que não tenhas o direito de usar.\n• Tentar aceder a dados de outras pessoas, contornar limites ou sobrecarregar o serviço.\n• Recolher os dados do PoupeJá de forma automática e em massa sem autorização.\nPodemos limitar o acesso a quem não cumprir estas regras."],
  ["7. O teu conteúdo", "As tuas listas, talões e receitas continuam a ser teus. Autorizas-nos a tratá-los só para fazer funcionar o serviço. Dos talões lidos com IA, a loja, os artigos, os preços e a data entram na comparação de preços para todos, sem ligação a ti."],
  ["8. Marcas e conteúdos de terceiros", "Os nomes, símbolos e folhetos das lojas pertencem aos respetivos donos e servem só para as identificar. As receitas importadas pertencem a quem as publicou. Se és titular de um conteúdo e queres que seja corrigido ou retirado, escreve para poupeja.portugal@gmail.com."],
  ["9. Preço do serviço e links de parceiros", "O PoupeJá é grátis. Se vier a existir uma opção paga, será sempre opcional, com o preço, a duração e a forma de cancelar indicados antes de pagares. Alguns links para lojas são de parceiros e podemos receber uma comissão, sem custo para ti e sem alterar os resultados das comparações. A compra é feita com a loja, que responde por ela."],
  ["10. Disponibilidade e responsabilidade", "Fazemos por manter o serviço a funcionar e a informação correta, mas não garantimos que esteja sempre disponível ou sem erros. Na medida em que a lei o permita, não respondemos por decisões tomadas só com base em preços ou estimativas desatualizados. Nada nestes termos limita os direitos que a lei te dá como consumidor, nem a responsabilidade que a lei não permite excluir."],
  ["11. Alterações", "Podemos atualizar estes termos. A data no topo muda sempre e, se a alteração for importante, avisamos no site ou na app. Se não concordares, podes deixar de usar o serviço e apagar a conta."],
  ["12. Lei aplicável e contacto", "Aplica-se a lei portuguesa, sem prejuízo da proteção que tenhas como consumidor no país onde vives. Para dúvidas ou reclamações, escreve para poupeja.portugal@gmail.com."],
];

export default function Termos() {
  return (
    <LayoutPublico>
      <Head>
        <title>Termos de Utilização | PoupeJá</title>
        <meta name="description" content="As regras de utilização do PoupeJá: preços, simuladores, leitura com IA, conta e links de parceiros." />
        <link rel="canonical" href={`${URL_SITE}/termos`} />
      </Head>
      <TopoPagina>
        <h1 className="font-display" style={{ fontSize: 30, fontWeight: 600, lineHeight: 1.15, letterSpacing: "-0.02em" }}>Termos de utilização</h1>
        <p style={{ fontSize: 14.5, color: "var(--pj-text-muted)", marginTop: 8 }}>Última atualização: 25 de dezembro de 2026</p>
      </TopoPagina>
      {SECOES.map(([titulo, texto]) => (
        <section key={titulo} style={{ marginBottom: 24 }}>
          <h2 style={{ fontSize: 17, fontWeight: 700, marginBottom: 6 }}>{titulo}</h2>
          <p className="whitespace-pre-line" style={{ fontSize: 15, lineHeight: 1.6, color: "var(--pj-text-muted)" }}>{texto}</p>
        </section>
      ))}
      <p style={{ fontSize: 15 }}><a href="/privacidade" style={{ color: "var(--pj-brand-ink)", textDecoration: "underline" }}>Política de privacidade</a></p>
    </LayoutPublico>
  );
}
