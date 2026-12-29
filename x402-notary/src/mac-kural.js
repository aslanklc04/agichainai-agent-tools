// Robot Arena dövüş kuralları (29 Aralık 2026). Tek kaynak: canlı maçta sunucu, tek kişilik oyunda tarayıcı aynı dosyayı çalıştırır.
// Yalnız sayı hesabı: çizim, ağ ve saklama yoktur. Yön: 0 solda (+1), 1 sağda (-1).
export const VURUS = { jab: { sure: 0.46, vur: 0.17, uzan: 1.5, et: "bas" }, cross: { sure: 0.62, vur: 0.25, uzan: 1.62, et: "bas" }, hook: { sure: 0.7, vur: 0.28, uzan: 1.5, et: "bas" }, uppercut: { sure: 0.78, vur: 0.33, uzan: 1.48, et: "cene" }, kick: { sure: 0.86, vur: 0.36, uzan: 1.8, et: "govde" } };
export const TEPKI = { bas: 0.62, cene: 0.8, govde: 0.72, blok: 0.3 };
export const HAMLE = { punch: { L: ["jab", "cross"], can: 4, guc: 11 }, heavy: { L: ["uppercut", "hook"], can: 10, guc: 24 }, kick: { L: ["kick"], can: 7, guc: 16 } };
export const MAC_SN = 60, ARA = 1.02, KENAR = 4;
const sik = (v, a, b) => Math.max(a, Math.min(b, v)), yon = (k) => (k ? -1 : 1);
export function macKur() { return { t: 0, bitti: null, F: [0, 1].map((k) => ({ k, x: -yon(k) * 1.05, itme: 0, can: 100, guc: 100, git: 0, blokIste: false, blok: false, h: null, ht: 0, vurdu: true, ad: null, tepki: 0, zirh: 0, seri: 0, seriT: -9, sira: 0, bekle: null })) }; }
/** Oyuncu isteği. Kimin ne yapabileceğine burada karar verilir; istemcinin söylediği can ya da konum hiç okunmaz. */
export function tut(M, k, a, acik) { const f = M.F[k]; if (a === "left" || a === "right") { f[a] = !!acik; f.git = (f.right ? 1 : 0) - (f.left ? 1 : 0); } else if (a === "block") f.blokIste = !!acik; }
export function hamle(M, k, ad, olay) {
  const f = M.F[k], H = Object.hasOwn(HAMLE, ad) ? HAMLE[ad] : null; if (!H || M.bitti || f.can <= 0) return false;
  if (f.h || f.tepki > 0) { if ((f.h && f.ht > VURUS[f.h].sure * 0.45) || (f.tepki > 0 && f.tepki < 0.25)) f.bekle = ad; return false; }
  if (f.guc < H.guc) return false; f.guc -= H.guc; f.sira++; f.h = H.L[f.sira % H.L.length]; f.ht = 0; f.vurdu = false; f.ayni = f.ad === ad ? f.ayni + 1 : 0; f.ad = ad; f.blok = false; olay({ t: "move", k, h: f.h }); return true;
}
function isabet(M, a, olay) {
  const b = M.F[1 - a.k], V = VURUS[a.h], H = HAMLE[a.ad]; a.vurdu = true; if (Math.abs(a.x - b.x) > V.uzan) return olay({ t: "hit", k: a.k, h: a.h, r: "miss" });
  if (b.blok || b.zirh > 0) { const agir = a.ad === "heavy"; if (b.zirh <= 0) { b.guc = Math.max(0, b.guc - (agir ? 25 : 8)); if (agir) b.can = Math.max(1, b.can - 2); } b.itme -= yon(b.k) * 0.7; return olay({ t: "hit", k: a.k, h: a.h, r: "block", c: b.can }); }
  if (M.t - b.seriT > 1.2) b.seri = 0; b.seri++; b.seriT = M.t; const c = Math.round(H.can * [1, 1, 0.75, 0.5][Math.min(3, a.ayni)] * 10) / 10; /* hep aynı hamle zayıflar */ b.can = Math.max(0, Math.round((b.can - c) * 10) / 10); b.itme -= yon(b.k) * (1.1 + c * 0.17) * (b.can <= 0 ? 1.6 : 1);
  // Yavaş vuruşa başlamış robot hafif yumrukla durmaz; üst üste üçüncü darbeden sonra kısa korunma gelir (kilitleme olmasın).
  const dur = !(a.ad === "punch" && b.h && !b.vurdu && b.ad === "heavy" && b.ht > 0.08); if (dur) { b.h = null; b.bekle = null; b.tepki = TEPKI[V.et]; b.blok = false; }
  if (b.seri >= 3) { b.zirh = 1; b.tepki = Math.min(b.tepki, 0.35); b.itme -= yon(b.k) * 2.2; b.seri = 0; }
  olay({ t: "hit", k: a.k, h: a.h, r: "clean", d: c, c: b.can, s: dur ? 1 : 0, n: a.zincir = M.t - (a.zt || -9) < 1.4 ? (a.zincir || 1) + 1 : 1 }); a.zt = M.t;
  if (b.can <= 0) { M.bitti = { k: a.k, how: "ko" }; olay({ t: "end", ...M.bitti }); }
}
export function adim(M, dt, olay) {
  if (M.bitti) return; M.t += dt; const [A, B] = M.F, s = (M.n = (M.n || 0) + 1) % 2; // sıra her adımda değişir: aynı anda vuranlardan hep soldaki önce sayılmasın
  for (const f of [M.F[s], M.F[1 - s]]) {
    f.zirh = Math.max(0, f.zirh - dt); f.tepki = Math.max(0, f.tepki - dt); f.blok = f.blokIste && !f.h && f.tepki <= 0 && f.guc > 1; f.guc = sik(f.guc + dt * (f.blok ? 7 : f.h ? 6 : 24), 0, 100);
    if (f.h) { f.ht += dt; if (!f.vurdu && f.ht >= VURUS[f.h].vur) isabet(M, f, olay); if (f.h && f.ht >= VURUS[f.h].sure) f.h = null; }
    if (M.bitti) return; if (f.bekle && !f.h && f.tepki <= 0) { const b = f.bekle; f.bekle = null; hamle(M, f.k, b, olay); }
    f.x += f.itme * dt * 3.2; f.itme *= Math.exp(-dt * 6); if (!f.blok && f.tepki <= 0) f.x += f.git * dt * (f.h ? 0.5 : 2.3); f.x = sik(f.x, -KENAR, KENAR);
  }
  const d = ARA - (B.x - A.x); if (d > 0) { A.x -= d / 2; B.x += d / 2; if (A.x < -KENAR) { B.x += -KENAR - A.x; A.x = -KENAR; } if (B.x > KENAR) { A.x -= B.x - KENAR; B.x = KENAR; } }
  if (M.t >= MAC_SN) { M.bitti = { k: Math.abs(A.can - B.can) < 0.01 ? -1 : A.can > B.can ? 0 : 1, how: "time" }; olay({ t: "end", ...M.bitti }); }
}
export const durum = (M) => ({ t: "s", l: Math.max(0, MAC_SN - M.t), x: M.F.map((f) => Math.round(f.x * 1000) / 1000), c: M.F.map((f) => f.can), g: M.F.map((f) => Math.round(f.guc)), b: M.F.map((f) => (f.blok ? 1 : 0)) });
/** Bilgisayar rakip: yalnız tarayıcıda, tek kişilik oyunda. Aynı düğmelere basar, ek hak almaz. */
export function rakip(M, k, dt, olay, r = Math.random) {
  const f = M.F[k], o = M.F[1 - k], Y = (f.yz ||= { bek: 0.3 }), ar = Math.abs(f.x - o.x), git = (n) => { tut(M, k, "left", n * yon(k) < 0); tut(M, k, "right", n * yon(k) > 0); }; Y.bek -= dt;
  if (o.h && !o.vurdu && Y.gor !== o.sira) { Y.gor = o.sira; Y.ust = Y.son === o.ad ? Math.min(4, (Y.ust || 0) + 1) : 0; Y.son = o.ad; if (r() < 0.2 + 0.12 * Y.ust) { git(0); tut(M, k, "block", true); Y.bek = 0.4; } }
  if (Y.bek > 0) return; tut(M, k, "block", false); const s = r(); if (ar > 1.55) { git(1); Y.bek = 0.12 + s * 0.15; } else if (f.guc < 22 || s < 0.16) { git(-1); Y.bek = 0.25 + r() * 0.25; } else { git(0); hamle(M, k, s < 0.6 ? "punch" : s < 0.8 ? "kick" : "heavy", olay); Y.bek = 0.85 + r() * 1; }
}
