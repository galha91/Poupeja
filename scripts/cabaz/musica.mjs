// Banda sonora original do vídeo (sintetizada aqui, sem direitos de terceiros).

export function musica({ dur, bat, entradas, suspense, viragem, revela, fim }) {
  const R = 44100, N = Math.round(dur * R), x = new Float32Array(N), T = Math.PI * 2;
  const som = (t, d, f) => { const a = Math.round(t * R), n = Math.round(d * R); for (let i = 0; i < n; i++) if (a + i >= 0 && a + i < N) x[a + i] += f(i / R); };
  let semente = 7; const ruido = () => ((semente = (semente * 16807) % 2147483647) / 1073741823.5) - 1;
  const nota = (t, hz, v, q) => som(t, q * 5, (s) => v * Math.min(1, s * 300) * Math.exp(-s / q) * (Math.sin(T * hz * s) + 0.35 * Math.sin(T * hz * 2 * s) + 0.12 * Math.sin(T * hz * 3 * s)));
  const bombo = (t, v = 0.75) => som(t, 0.3, (s) => v * Math.exp(-s / 0.09) * Math.sin(T * (48 * s + 5.5 * (1 - Math.exp(-s / 0.035)))));
  const palma = (t, v = 0.2) => som(t, 0.16, (s) => v * Math.exp(-s / 0.045) * ruido());
  const prato = (t, v = 0.06) => som(t, 0.05, (s) => v * Math.exp(-s / 0.014) * ruido());
  const pop = (t, hz) => som(t, 0.14, (s) => 0.32 * Math.exp(-s / 0.04) * Math.sin(T * (hz * s + 260 * s * s)));
  const acordes = [[261.6, 329.6, 392], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]];
  for (let k = 0; k * bat < dur - 0.3; k++) {
    const t = k * bat, calmo = t >= suspense - 0.01 && t < viragem - 0.01;
    if (t > dur - bat * 2.5) break;
    const ac = acordes[Math.floor(k / 4) % 4];
    if (calmo) { bombo(t, 0.45); continue; }
    if (k % 2 === 0) bombo(t); else palma(t);
    prato(t + bat / 2); nota(t, ac[0] / 2, 0.16, 0.16);
    nota(t, ac[k % 3], 0.1, 0.13); nota(t + bat / 2, ac[(k + 1) % 3] * 2, 0.07, 0.1);
  }
  entradas.forEach((t, k) => pop(t + 0.04, 420 + k * 45));
  // Subida de tensão até à viragem e impacto.
  const sub = viragem - suspense;
  som(suspense, sub, (s) => 0.13 * (s / sub) ** 2 * (ruido() * 0.5 + Math.sin(T * (180 * s + (300 / sub) * s * s))));
  bombo(viragem, 1); som(viragem, 0.9, (s) => 0.24 * Math.exp(-s / 0.22) * ruido());
  [523.3, 659.3, 784, 1046.5].forEach((f, k) => nota(revela + k * bat / 4, f, 0.13, 0.22));
  [1318, 1760].forEach((f, k) => nota(revela + bat * 1.5 + k * 0.08, f, 0.1, 0.25));
  nota(fim, 523.3, 0.14, 0.35); nota(dur - bat * 2, 261.6, 0.16, 0.3); nota(dur - bat * 2, 392, 0.12, 0.3); nota(dur - bat * 2, 523.3, 0.12, 0.3);
  const b = Buffer.alloc(44 + N * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + N * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(R, 24); b.writeUInt32LE(R * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(N * 2, 40);
  for (let i = 0; i < N; i++) b.writeInt16LE(Math.round(Math.tanh(x[i] * 1.1) * Math.min(1, (N - i) / (R * 0.25)) * 29000), 44 + i * 2);
  return b;
}
