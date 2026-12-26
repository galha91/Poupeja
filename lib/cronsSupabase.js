/*
 * Tarefas acordadas pelo pg_cron do Supabase e atendidas pela Edge Function
 * "api" (supabase/agendamentos_cloudflare.sql; um teste confirma que as duas
 * listas dizem o mesmo). Horas em UTC. As pesadas estão em lib/cronsGithub.js.
 */
export const CRONS_SUPABASE = [
  { path: "/api/cron-email-semanal", schedule: "0 7 * * 1" },
  { path: "/api/cron-email-combustiveis", schedule: "0 8 * * 1" },
  { path: "/api/cron-previsao-combustiveis", schedule: "30 16 * * 5" },
  { path: "/api/cron-previsao-combustiveis", schedule: "30 9 * * 6" },
  { path: "/api/cron-validar-urls", schedule: "0 8 * * *" },
  { path: "/api/push-enviar", schedule: "0 9 * * 4" },
  { path: "/api/cron-avisos", schedule: "0 18 * * *" },
  { path: "/api/cron-precos", schedule: "0 6 * * *" },
  { path: "/api/cron-saude-precos", schedule: "30 6 * * *" },
  { path: "/api/cron-indexnow", schedule: "40 7 * * *" },
  { path: "/api/cron-resumo-admin", schedule: "0 8 * * *" },
  { path: "/api/cron-alertas-email", schedule: "45 18 * * *" },
  { path: "/api/cron-lembrete-compras", schedule: "30 7 * * *" },
  { path: "/api/cron-email-cabaz", schedule: "0 7 * * 3" },
  { path: "/api/cron-email-cabaz", schedule: "0 9 * * 3" },
];
