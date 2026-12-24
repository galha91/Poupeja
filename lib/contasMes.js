/*
 * A próxima conta a pagar, para o Início e para as Contas. Só contas feitas
 * à mão pela pessoa (localStorage); sem interface nem rede.
 *
 * Dia 31 num mês de 30 paga-se no último dia. Com tudo pago este mês, a
 * próxima é a primeira do mês que vem.
 */
const chaveMes = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const ultimoDia = (ano, mes) => new Date(ano, mes + 1, 0).getDate();

/** Devolve { conta, dias, atrasada } ou null. `dias` conta a partir de hoje. */
export function proximaConta(contas, pagamentos, agora = new Date()) {
  const lista = (Array.isArray(contas) ? contas : []).filter((c) => c && c.diaVencimento >= 1 && Number(c.valor) > 0);
  if (!lista.length) return null;
  const pagos = pagamentos?.[chaveMes(agora)] || {};
  const hoje = agora.getDate(), ano = agora.getFullYear(), mes = agora.getMonth();
  const fim = ultimoDia(ano, mes);
  const porDia = (a, b) => a.diaVencimento - b.diaVencimento;
  const porPagar = lista.filter((c) => !pagos[c.id]).sort(porDia);
  const seguinte = porPagar.find((c) => Math.min(c.diaVencimento, fim) >= hoje);
  if (seguinte) return { conta: seguinte, dias: Math.min(seguinte.diaVencimento, fim) - hoje, atrasada: false };
  if (porPagar.length) return { conta: porPagar[0], dias: Math.min(porPagar[0].diaVencimento, fim) - hoje, atrasada: true };
  const primeira = [...lista].sort(porDia)[0];
  return { conta: primeira, dias: fim - hoje + Math.min(primeira.diaVencimento, ultimoDia(ano, mes + 1)), atrasada: false };
}

/** "hoje", "amanhã", "daqui a 5 dias", "por marcar desde dia 3". */
export function quandoPagar({ conta, dias, atrasada }) {
  if (atrasada) return `por marcar desde dia ${conta.diaVencimento}`;
  return dias === 0 ? "hoje" : dias === 1 ? "amanhã" : `daqui a ${dias} dias`;
}
