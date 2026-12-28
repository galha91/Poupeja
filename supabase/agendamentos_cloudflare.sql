-- Tarefas que a Vercel corria (vercel.json → crons), agora acordadas pelo
-- pg_cron e atendidas pela Edge Function "api". Horas em UTC, as mesmas.
-- As pesadas continuam no GitHub (lib/cronsGithub.js).
create or replace function public.chamar_api_cron(rota text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_get(
    url := 'https://qpwzqlswobjryrnqpvsk.supabase.co/functions/v1/api/' || rota,
    headers := jsonb_build_object('x-pj-interno', public.segredo_interno(), 'x-pj-cron', '1', 'x-forwarded-for', 'pg_cron'),
    timeout_milliseconds := 150000);
end $$;
revoke all on function public.chamar_api_cron(text) from public, anon, authenticated;
grant execute on function public.chamar_api_cron(text) to service_role;

-- Refaz o site com os preços do dia (workflow publicar.yml).
create or replace function public.chamar_publicar_site()
returns void language plpgsql security definer set search_path = '' as $$
declare token text;
begin
  select decrypted_secret into token from vault.decrypted_secrets where name = 'github_dispatch' limit 1;
  if coalesce(token, '') = '' then return; end if;
  perform net.http_post(
    url := 'https://api.github.com/repos/galha91/Poupeja/actions/workflows/publicar.yml/dispatches',
    headers := jsonb_build_object('Authorization', 'Bearer ' || token, 'Accept', 'application/vnd.github+json', 'X-GitHub-Api-Version', '2022-11-28', 'User-Agent', 'poupeja-pg-cron', 'Content-Type', 'application/json'),
    body := '{"ref":"main"}'::jsonb, timeout_milliseconds := 15000);
end $$;
revoke all on function public.chamar_publicar_site() from public, anon, authenticated;
grant execute on function public.chamar_publicar_site() to service_role;

-- A reserva das 10:17 chamava o site; passa a chamar a função.
create or replace function public.chamar_reserva_crons()
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.chamar_api_cron('cron-saude-precos?reserva=1');
  perform public.chamar_api_cron('cron-lembrete-compras?reserva=1');
end $$;
revoke all on function public.chamar_reserva_crons() from public, anon, authenticated;
grant execute on function public.chamar_reserva_crons() to service_role;

select cron.schedule(nome, hora, format('select public.chamar_api_cron(%L)', rota)) from (values
  ('api-email-semanal', '0 7 * * 1', 'cron-email-semanal'),
  ('api-email-combustiveis', '0 8 * * 2', 'cron-email-combustiveis'),
  ('api-previsao-sexta', '30 16 * * 5', 'cron-previsao-combustiveis'),
  ('api-previsao-sabado', '30 9 * * 6', 'cron-previsao-combustiveis'),
  ('api-validar-urls', '0 8 * * *', 'cron-validar-urls'),
  ('api-push-quinta', '0 9 * * 4', 'push-enviar'),
  ('api-avisos', '0 18 * * *', 'cron-avisos'),
  ('api-saude-precos', '30 6 * * *', 'cron-saude-precos'),
  ('api-indexnow', '40 7 * * *', 'cron-indexnow'),
  ('api-resumo-admin', '0 8 * * *', 'cron-resumo-admin'),
  ('api-alertas-email', '45 18 * * *', 'cron-alertas-email'),
  ('api-lembrete-compras', '30 7 * * *', 'cron-lembrete-compras'),
  ('api-email-cabaz-1', '0 7 * * 3', 'cron-email-cabaz'),
  ('api-email-cabaz-2', '0 9 * * 3', 'cron-email-cabaz')
) t(nome, hora, rota);
select cron.schedule('publicar-site', '20 7 * * *', 'select public.chamar_publicar_site()');
