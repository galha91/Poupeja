/*
 * Chave pública das notificações (vai para o browser de toda a gente). O par
 * dela, a privada, está só no Vault do Supabase (lib/vapidServidor.js). Mudar
 * esta sem mudar a outra deixa toda a gente sem notificações.
 */
export const VAPID_PUBLICA = "BDwq2I_vmUdPfV_hfCxmoA_ps_P3tQwcsvw89KJSnXDtmpYhh3Fu3fEmrQPT1zf57vof1LmHvV6UjfE3cLmTNcs";
