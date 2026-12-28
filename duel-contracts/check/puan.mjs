import { keccak256, encodePacked } from "viem";
export const uret = (seed) => { const B = new Map(); return (i) => { const w = i >> 4; if (!B.has(w)) B.set(w, BigInt(keccak256(encodePacked(["bytes32", "uint256"], [seed, BigInt(w)])))); return Number((B.get(w) >> BigInt((i & 15) * 16)) & 0xffffn); }; };
export const soru = {
  routes(s) { const n = uret(s), S = [[5000, 5000, 0]]; for (let i = 1; i < 81; i++) S.push([n(i * 3 - 3) % 10001, n(i * 3 - 2) % 10001, 1 + n(i * 3 - 1) % 9]); return S; },
  packing(s) { const n = uret(s), I = [], top = [0, 0, 0, 0, 0]; for (let i = 0; i < 100; i++) { const c = top.map((_, j) => 20 + n(i * 6 + j) % 980); c.forEach((x, j) => (top[j] += x)); I.push([Math.floor(c.reduce((a, b) => a + b) / 5) + n(i * 6 + 5) % 301, ...c]); } return { I, L: top.map((x) => x >> 1) }; },
  jobs(s) { const n = uret(s); return [...Array(50)].map((_, i) => { const t = 5 + n(i * 3) % 96; return [t, t + n(i * 3 + 1) % 421, 1 + n(i * 3 + 2) % 9]; }); },
  balance(s) { const B = []; for (let i = 0; i < 50; i++) { const w = BigInt(keccak256(encodePacked(["bytes32", "uint256"], [s, BigInt(i)]))), M = (1n << 120n) - 1n; B.push(w & M, (w >> 128n) & M); } return B; },
  seating(s) { const n = uret(s), R = [...Array(60)].map((_, i) => [n(2 * i) % 101, n(2 * i + 1) % 101]), F = []; let m = 128; for (let i = 0; i < 59; i++) for (let j = i + 1; j < 60; j++) F.push([i, j, n(m++) % 10]); return { R, F }; },
  teams(s) { const n = uret(s), P = []; let m = 0; for (let i = 1; i < 80; i++) for (let j = i + 1; j < 81; j++) { const r = n(m++); if (r % 5 === 0) P.push([i, j, Math.floor(r / 5) % 140 - 40]); } return P; } };
const say = (T, n) => { const d = T.flat(); if (d.some((k) => !(k >= 1 && k <= n)) || new Set(d).size !== d.length) return null; return d.length; };
export const puan = {
  routes(s, T) { const S = soru.routes(s); if (say(T, 80) !== 80) return null; let m = 0; for (const t of T) { let p = S[0], l = 0; for (const k of [...t, 0]) { const q = S[k]; l += q[2]; m += Math.round(Math.hypot(p[0] - q[0], p[1] - q[1])); p = q; } if (l > 60) return null; } return m; },
  packing(s, L) { const { I, L: lim } = soru.packing(s); if (!say([L], 100)) return null; const y = [0, 0, 0, 0, 0]; let v = 0; for (const k of L) { v += I[k - 1][0]; y.forEach((_, j) => (y[j] += I[k - 1][j + 1])); } return y.some((x, j) => x > lim[j]) ? null : v; },
  jobs(s, T) { const J = soru.jobs(s); if (T.length !== 4 || say(T, 50) !== 50) return null; let p = 0; for (const t of T) { let z = 0; for (const k of t) { z += J[k - 1][0]; p += Math.max(0, z - J[k - 1][1]) * J[k - 1][2]; } } return p; },
  balance(s, L) { if (say([L], 100) === null) return null; const g = new Set(L); const d = soru.balance(s).reduce((v, x, i) => v + (g.has(i + 1) ? x : -x), 0n); return d < 0n ? -d : d; },
  seating(s, L) { if (say([L], 60) !== 60) return null; const { R, F } = soru.seating(s); return F.reduce((v, [i, j, f]) => v + f * (Math.abs(R[L[i] - 1][0] - R[L[j] - 1][0]) + Math.abs(R[L[i] - 1][1] - R[L[j] - 1][1])), 0); },
  teams(s, L) { if (say([L], 80) === null) return null; const g = new Set(L); return soru.teams(s).reduce((v, [i, j, p]) => v + (g.has(i) !== g.has(j) ? p : 0), 5e6); } };
export const kodla = (o, a) => "0x" + (o === "routes" || o === "jobs" ? a.flatMap((t, i) => (i ? [0, ...t] : t)) : a).map((k) => k.toString(16).padStart(2, "0")).join("");
