import { getSupabaseAdmin } from "../../lib/supabaseAdmin";
import { EMAILS_EXCLUIDOS } from "../../lib/adminAuth";
import { periodoValido } from "../../lib/adminDados";

// Email autorizado a ver as estatísticas de administração.
// Configurável por env var; fallback para o email do dono do site.
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "poupeja.portugal@gmail.com").toLowerCase();

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  const admin = getSupabaseAdmin();
  if (!admin) {
    return res.status(503).json({ erro: "Serviço de administração indisponível (falta SUPABASE_SERVICE_ROLE_KEY)." });
  }

  // 1. Validar o token de sessão enviado pelo cliente
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return res.status(401).json({ erro: "Sem autorização." });

  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData?.user) {
    return res.status(401).json({ erro: "Sessão inválida." });
  }

  // 2. Confirmar que é o email de administração
  const email = (userData.user.email || "").toLowerCase();
  if (email !== ADMIN_EMAIL) {
    return res.status(403).json({ erro: "Acesso restrito." });
  }

  // 3. Contar todos os utilizadores (a listUsers é paginada)
  try {
    const perPage = 1000;
    let page = 1;
    let todos = [];
    while (true) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
      if (error) throw error;
      const lote = data?.users || [];
      todos = todos.concat(lote);
      if (lote.length < perPage) break;
      page += 1;
      if (page > 100) break; // salvaguarda
    }

    // Excluir as contas do dono de todas as estatísticas
    const adminIds = new Set(
      todos.filter(u => EMAILS_EXCLUIDOS.has((u.email || "").toLowerCase())).map(u => u.id)
    );
    todos = todos.filter(u => !adminIds.has(u.id));

    // Última atividade real: o last_sign_in_at só muda com login explícito e a
    // PWA renova a sessão sozinha, por isso ficava igual ao registo. A função
    // admin_atividade lê a tabela atividade_utilizador (renovações de sessão
    // por dia, desde junho 2026). Se falhar, fica o last_sign_in_at.
    const [{ data: atividade, error: atividadeErr }, { data: retencaoContas, error: retencaoErr }] = await Promise.all([
      admin.rpc("admin_atividade"),
      admin.rpc("admin_retencao_contas", { p_excluir: [...adminIds], p_dias: 90 }),
    ]);
    if (atividadeErr) console.error("admin_atividade:", atividadeErr.message);
    if (retencaoErr) console.error("admin_retencao_contas:", retencaoErr.message);
    const emRisco = new Set(retencaoContas?.emRisco || []);
    const atividadeMap = Object.fromEntries((atividade || []).map(a => [a.user_id, a]));
    for (const u of todos) {
      const a = atividadeMap[u.id]?.ultima;
      const l = u.last_sign_in_at;
      u.ultima_atividade = a && l ? (new Date(a) > new Date(l) ? a : l) : (a || l || null);
      u.dias_ativos = atividadeMap[u.id]?.dias_ativos || 0;
    }
    // Voltou = teve atividade mais de 12 h depois de criar a conta.
    const voltou = (u) => u.ultima_atividade && u.created_at
      && new Date(u.ultima_atividade) - new Date(u.created_at) > 12 * 60 * 60 * 1000;

    const agora = Date.now();
    const DIA = 24 * 60 * 60 * 1000;
    const inicioHoje = new Date(); inicioHoje.setHours(0, 0, 0, 0);

    const total = todos.length;
    const hoje = todos.filter(u => u.created_at && new Date(u.created_at) >= inicioHoje).length;
    const ultimos7 = todos.filter(u => u.created_at && agora - new Date(u.created_at).getTime() < 7 * DIA).length;
    const anteriores7 = todos.filter(u => {
      const t = u.created_at ? agora - new Date(u.created_at).getTime() : Infinity;
      return t >= 7 * DIA && t < 14 * DIA;
    }).length;
    const ultimos30 = todos.filter(u => u.created_at && agora - new Date(u.created_at).getTime() < 30 * DIA).length;
    // Período escolhido no /admin (7, 30 ou 90 dias) e o anterior, para comparar.
    const dias = periodoValido(req.query.dias);
    const idade = (t) => (t ? agora - new Date(t).getTime() : Infinity);
    const periodo = {
      dias,
      contasNovas: todos.filter(u => idade(u.created_at) < dias * DIA).length,
      contasAntes: todos.filter(u => idade(u.created_at) >= dias * DIA && idade(u.created_at) < 2 * dias * DIA).length,
      ativos: todos.filter(u => idade(u.ultima_atividade) < dias * DIA).length,
    };
    const confirmados = todos.filter(u => u.email_confirmed_at || u.confirmed_at).length;
    const convidados = todos.filter(u => u.is_anonymous).length; // contas anónimas ativas (ainda não converteram)

    // Modo convidado do site: uma linha por browser (tabela convidados_site,
    // alimentada por /api/convidado). Começou a contar a 2026-10-01 — antes
    // disso os convidados só ficaram no Google Analytics.
    let entradasConvidado = null;
    try {
      const { data: conv, error: convErr } = await admin
        .from("convidados_site")
        .select("primeira_em, ultima_em, aberturas, converteu_em, comparou_em, escolheu_em, alerta_em, pediu_conta_em, email_em")
        .limit(100000);
      if (convErr) throw convErr;
      const linhas = conv || [];
      const desde = (campo, ms) => linhas.filter(c => c[campo] && agora - new Date(c[campo]).getTime() < ms).length;
      const deHoje = campo => linhas.filter(c => c[campo] && new Date(c[campo]) >= inicioHoje).length;
      entradasConvidado = {
        total: linhas.length,
        novosHoje: deHoje("primeira_em"),
        novos7: desde("primeira_em", 7 * DIA),
        novos30: desde("primeira_em", 30 * DIA),
        novosAnteriores7: linhas.filter(c => {
          const t = c.primeira_em ? agora - new Date(c.primeira_em).getTime() : Infinity;
          return t >= 7 * DIA && t < 14 * DIA;
        }).length,
        abriramHoje: deHoje("ultima_em"),
        abriram7: desde("ultima_em", 7 * DIA),
        abriram30: desde("ultima_em", 30 * DIA),
        aberturas: linhas.reduce((n, c) => n + (c.aberturas || 0), 0),
        converteram: linhas.filter(c => c.converteu_em).length,
        // Funil dos últimos 7 dias, de quem entrou nesses 7 dias:
        // entrou → comparou a lista → escolheu onde comprar → ligou o sino →
        // tocou em "criar conta" → criou conta. E quantos voltaram a abrir.
        funil7: (() => {
          const novos = linhas.filter(c => c.primeira_em && agora - new Date(c.primeira_em).getTime() < 7 * DIA);
          const n = f => novos.filter(f).length;
          return {
            entraram: novos.length,
            voltaram: n(c => (c.aberturas || 0) > 1),
            comparou: n(c => c.comparou_em),
            escolheu: n(c => c.escolheu_em),
            alerta: n(c => c.alerta_em),
            pediuConta: n(c => c.pediu_conta_em),
            deuEmail: n(c => c.email_em),
            converteram: n(c => c.converteu_em),
          };
        })(),
      };
    } catch {}

    // Método de login das contas não-anónimas — para medir a adoção do
    // "Continuar com Google" (inclui quem começou como convidado e ligou
    // a conta Google depois, via linkIdentity).
    const naoConvidados = todos.filter(u => !u.is_anonymous);
    const comGoogle = naoConvidados.filter(u => (u.app_metadata?.providers || []).includes("google")).length;
    const porMetodo = {
      google: comGoogle,
      email: naoConvidados.length - comGoogle,
    };

    // Utilizadores ATIVOS (usaram a conta no período) — engagement real, não só registo
    const ativosHoje = todos.filter(u => u.ultima_atividade && new Date(u.ultima_atividade) >= inicioHoje).length;
    const ativos7 = todos.filter(u => u.ultima_atividade && agora - new Date(u.ultima_atividade).getTime() < 7 * DIA).length;
    const ativos30 = todos.filter(u => u.ultima_atividade && agora - new Date(u.ultima_atividade).getTime() < 30 * DIA).length;
    const nuncaVoltaram = todos.filter(u => !voltou(u)).length;

    // Mini-gráfico: registos por dia nos últimos 14 dias
    const crescimento = [];
    for (let i = 13; i >= 0; i--) {
      const ini = new Date(); ini.setHours(0, 0, 0, 0); ini.setDate(ini.getDate() - i);
      const fim = new Date(ini); fim.setDate(fim.getDate() + 1);
      const n = todos.filter(u => {
        const c = u.created_at ? new Date(u.created_at) : null;
        return c && c >= ini && c < fim;
      }).length;
      crescimento.push({ dia: ini.toISOString().split("T")[0], n });
    }

    // Subscritores push — cruzar user_id com emails (sem o admin)
    const { data: pushSubsRaw } = await admin
      .from("push_subscriptions")
      .select("user_id, criado_em");
    const pushSubs = (pushSubsRaw || []).filter(s => s.user_id && !adminIds.has(s.user_id));
    const pushConvidados = (pushSubsRaw || []).filter(s => !s.user_id).length;

    const userMap = Object.fromEntries(todos.map(u => [u.id, u.email]));
    const pushSubscritores = (pushSubs || [])
      .map(s => ({ email: userMap[s.user_id] || "—", desde: s.criado_em }))
      .filter((v, i, arr) => arr.findIndex(x => x.email === v.email) === i)
      .sort((a, b) => new Date(b.desde) - new Date(a.desde));

    // Dispositivos — plataforma e PWA instalada
    const { data: dispositivos } = await admin
      .from("dados_utilizador")
      .select("user_id, valor")
      .eq("chave", "poupeja_dispositivo");

    const dispositivoMap = Object.fromEntries(
      (dispositivos || []).filter(d => !adminIds.has(d.user_id)).map(d => [d.user_id, d.valor])
    );
    const totalPwa = Object.values(dispositivoMap).filter(d => d?.pwa).length;
    const porPlataforma = {
      ios:     Object.values(dispositivoMap).filter(d => d?.platform === "ios").length,
      android: Object.values(dispositivoMap).filter(d => d?.platform === "android").length,
      desktop: Object.values(dispositivoMap).filter(d => d?.platform === "desktop").length,
    };
    // Contas que nunca registaram o aparelho (só entraram antes de isso existir).
    porPlataforma.semInfo = Math.max(0, total - porPlataforma.ios - porPlataforma.android - porPlataforma.desktop);

    // Listas de compras partilhadas (funcionalidade de recomendação/boca-a-boca)
    let listasPartilhadas = 0, listasAtivas7 = 0;
    try {
      const { data: listas } = await admin
        .from("listas_partilhadas")
        .select("atualizado_em");
      listasPartilhadas = (listas || []).length;
      listasAtivas7 = (listas || []).filter(l => l.atualizado_em && agora - new Date(l.atualizado_em).getTime() < 7 * DIA).length;
    } catch {}

    // Quem desativou o email semanal (alcance real das campanhas de quinta)
    let emailDesativado = 0;
    try {
      const { data: prefsRows } = await admin
        .from("dados_utilizador")
        .select("user_id, valor")
        .eq("chave", "poupeja_prefs");
      for (const row of prefsRows || []) {
        if (adminIds.has(row.user_id)) continue; // ignora o admin
        const v = typeof row.valor === "string" ? JSON.parse(row.valor) : row.valor;
        if (v && v.emailSemanal === false) emailDesativado++;
      }
    } catch {}
    const emailAtivos = Math.max(0, confirmados - emailDesativado);

    // Subscritores sem conta (formulários das páginas públicas)
    const contarAtivos = async (tabela) => {
      try {
        const { count } = await admin.from(tabela).select("id", { count: "exact", head: true }).is("cancelado_em", null);
        return count ?? 0;
      } catch { return null; }
    };
    const [subFolhetos, subCombustivel] = await Promise.all([
      contarAtivos("subscritores_folhetos"),
      contarAtivos("subscritores_combustivel"),
    ]);

    // Funil de conversão: Registou → Confirmou → Instalou app → Ativou push
    const totalPush = new Set((pushSubs || []).map(s => s.user_id)).size;
    const funil = {
      registou: total,
      confirmou: confirmados,
      instalou: totalPwa,
      ativouPush: totalPush,
    };

    // Contas com última visita e dispositivo: as 500 mais novas
    // mais as 500 com login mais recente (com menos de 500, são todas) (uma conta antiga que entra agora
    // não pode ficar de fora da lista "Último login")
    const maisNovas = [...todos].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 500);
    const ultimosLogins = todos
      .filter(u => u.ultima_atividade)
      .sort((a, b) => new Date(b.ultima_atividade) - new Date(a.ultima_atividade))
      .slice(0, 500);
    const recentes = [...new Map([...maisNovas, ...ultimosLogins].map(u => [u.id, u])).values()]
      .map(u => ({
        email: u.email,
        criado: u.created_at,
        confirmado: !!(u.email_confirmed_at || u.confirmed_at),
        convidado: !!u.is_anonymous,
        google: (u.app_metadata?.providers || []).includes("google"),
        ultimoAcesso: u.ultima_atividade || null,
        diasAtivos: u.dias_ativos,
        emRisco: emRisco.has(u.id),
        dispositivo: dispositivoMap[u.id] || null,
      }));

    return res.status(200).json({
      contasAtividade: retencaoContas ? {
        serie: retencaoContas.serie || [],
        coortes: (retencaoContas.coortes || []).slice(0, 8),
        ativosHoje: retencaoContas.ativosHoje ?? 0,
        ativos30: retencaoContas.ativos30 ?? 0,
        emRisco: emRisco.size,
      } : null,
      total,
      convidados,
      entradasConvidado,
      porMetodo,
      hoje,
      ultimos7,
      ultimos30,
      anteriores7,
      subFolhetos,
      subCombustivel,
      confirmados,
      totalPwa,
      porPlataforma,
      recentes,
      pushSubscritores,
      pushConvidados,
      ativosHoje,
      ativos7,
      ativos30,
      nuncaVoltaram,
      crescimento,
      listasPartilhadas,
      listasAtivas7,
      emailDesativado,
      emailAtivos,
      funil,
      periodo,
      atualizadoEm: new Date().toISOString(),
    });
  } catch (e) {
    return res.status(500).json({ erro: "Erro ao obter estatísticas." });
  }
}
