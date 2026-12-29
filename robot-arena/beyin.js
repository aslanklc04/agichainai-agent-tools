// İki çözücü: aynı rota problemi, iki ayrı tarz. Tikler maç saatine bağlıdır; ekran hızı sonucu değiştirmez.
export const N = 60;
export function zar(s) { return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function raundKur(tohum) {
  const r = zar(tohum), P = Array.from({ length: N }, () => [r(), r()]), M = P.map((a) => P.map((b) => Math.hypot(a[0] - b[0], a[1] - b[1])));
  const o = P.map((_, i) => i); for (let i = N - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [o[i], o[j]] = [o[j], o[i]]; }
  const L = (q) => q.reduce((s, a, i) => s + M[a][q[(i + 1) % N]], 0), y = (k) => ({ o: o.slice(), p: L(o), en: L(o), eo: o.slice(), r: zar(tohum * 7 + k + 1), son: 0 });
  return { P, M, L, A: [y(0), y(1)] };
}
function ters(o, i, j) { while (i < j) { const q = o[i]; o[i++] = o[j]; o[j--] = q; } }
function dene(R, a, T) {
  const o = a.o, M = R.M; let i = (a.r() * N) | 0, j = (a.r() * N) | 0; if (i > j) [i, j] = [j, i]; if (i === j || (i === 0 && j === N - 1)) return;
  const A = o[(i + N - 1) % N], B = o[i], C = o[j], D = o[(j + 1) % N], d = M[A][C] + M[B][D] - M[A][B] - M[C][D];
  if (d < -1e-10 || (T > 0 && a.r() < Math.exp(-d / T))) { ters(o, i, j); a.p += d; if (a.p < a.en - 1e-7) { a.en = a.p; a.eo = o.slice(); a.son = 0; } }
}
/** Bir tik: k=0 hızlı (düzelt, takılınca küçük sarsıntı), k=1 sabırlı (yavaş soğuma). g: raundun geçen payı. */
export function tik(R, k, g) {
  const a = R.A[k];
  if (k === 0) { for (let z = 0; z < 40; z++) { dene(R, a, 0); a.son++; } if (a.son > 3000) { a.o = a.eo.slice(); a.p = a.en; for (let z = 0; z < 3; z++) { let i = 1 + ((a.r() * (N - 2)) | 0), j = 1 + ((a.r() * (N - 2)) | 0); if (i > j) [i, j] = [j, i]; ters(a.o, i, Math.min(j, i + 9)); } a.p = R.L(a.o); a.son = 0; } }
  else { const T = 0.12 * Math.pow(0.012, Math.min(1, g * 1.12)); for (let z = 0; z < 18; z++) dene(R, a, T); }
}
export const TIK = 120, RAUND_SN = 10;
