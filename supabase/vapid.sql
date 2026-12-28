-- Chave privada das notificações: criada a 28/12/2026 e guardada só no Vault
-- ('vapid_privada'). A pública, par dela, está em lib/vapidPublica.js.
create or replace function public.vapid_privada()
returns text language sql security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'vapid_privada' limit 1;
$$;
revoke all on function public.vapid_privada() from public, anon, authenticated;
grant execute on function public.vapid_privada() to service_role;
