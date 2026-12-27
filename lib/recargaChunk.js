/*
 * Depois de se publicar o site, uma página aberta pede pedaços (chunks) que já
 * não existem. Recarrega uma vez (por 10 min) e apanha a versão nova.
 * Devolve true se vai recarregar.
 */
const E_CHUNK = /Loading chunk|ChunkLoadError|Loading CSS chunk/i;
export function recarregarSeChunk(msg, { agora = Date.now(), guarda, recarregar } = {}) {
  if (!E_CHUNK.test(String(msg || ""))) return false;
  try {
    const g = guarda || sessionStorage;
    if (agora - (+g.getItem("poupeja_recarga_chunk") || 0) <= 10 * 60 * 1000) return false;
    g.setItem("poupeja_recarga_chunk", String(agora));
    (recarregar || (() => window.location.reload()))();
    return true;
  } catch { return false; }
}
