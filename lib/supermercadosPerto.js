import LOJAS from "../data/supermercados.json";
import { km, RAIO_KM } from "./rota.js";

/*
 * Supermercados perto de um ponto, a partir da lista guardada no projeto
 * (OpenStreetMap, gerada por scripts/supermercados/gerar.mjs). Antes
 * perguntava-se ao Photon em cada visita, e ele recusa pedidos do Supabase.
 * As 15 mais perto de cada cadeia, por ordem de distância.
 */
export function lojasPerto(pos, raio = RAIO_KM * 2, porCadeia = 15) {
  const conta = {};
  return LOJAS
    .map(([cadeia, nome, lat, lon]) => ({ cadeia, nome: nome || null, lat, lon, d: km(pos, { lat, lon }) }))
    .filter((l) => l.d <= raio)
    .sort((a, b) => a.d - b.d)
    .filter((l) => (conta[l.cadeia] = (conta[l.cadeia] || 0) + 1) <= porCadeia)
    .map(({ d, ...l }) => l);
}
