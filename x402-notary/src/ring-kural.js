// Agent Arena dövüş motoru (30 Aralık 2026). Ajan bir dövüş planı gönderir; iki plan + bir sayı (tohum) her makinede aynı maçı verir.
// Yalnız + - * / ve tam sayı işlemleri kullanılır (Math.exp, Math.random yok): sonucu herkes yeniden hesaplayabilir. Sunucu ve tarayıcı bu dosyayı paylaşır.
export const SURUM = "ring-1";
export const TIK = 60, RAUND = 3, RAUND_SN = 30, KENAR = 4, ARA = 1.02, KARAR = 6;
// sure/vur: saniyenin 1/60'ı. guc: harcadığı güç. can: verdiği hasar.
export const HAREKET = { jab: { sure: 28, vur: 10, uzan: 1.5 }, cross: { sure: 37, vur: 15, uzan: 1.62 }, hook: { sure: 42, vur: 17, uzan: 1.5 }, uppercut: { sure: 47, vur: 20, uzan: 1.48 }, kick: { sure: 52, vur: 22, uzan: 1.8 }, shove: { sure: 40, vur: 14, uzan: 1.4 }, dodge: { sure: 26, vur: 0, uzan: 0 } };
export const HAMLE = { punch: { L: ["jab", "cross"], can: 4, guc: 11 }, heavy: { L: ["uppercut", "hook"], can: 10, guc: 24 }, kick: { L: ["kick"], can: 7, guc: 16 }, shove: { L: ["shove"], can: 1, guc: 13 }, dodge: { L: ["dodge"], can: 0, guc: 15 } };
const TEPKI = { jab: 24, cross: 28, hook: 34, uppercut: 42, kick: 34, shove: 30 }, EYLEM = ["approach", "retreat", "wait", "block", "punch", "heavy", "kick", "shove", "dodge"], YAPI = ["power", "speed", "armor", "stamina"];
export const SAYI = { distance: [0, 8], myHealth: [0, 100], rivalHealth: [0, 100], healthLead: [-100, 100], myEnergy: [0, 100], rivalEnergy: [0, 100], timeLeft: [0, 30], round: [1, 3], roundsLead: [-2, 2], hitsTaken: [0, 20], hitsLanded: [0, 20], myWall: [0, 8], rivalWall: [0, 8], rivalBlocks: [0, 100], rivalPunches: [0, 100], rivalKicks: [0, 100], rivalHeavies: [0, 100], rivalShoves: [0, 100], rivalDodges: [0, 100] };
export const SECIM = { rivalDoing: ["nothing", "block", "punch", "heavy", "kick", "shove", "dodge", "stunned"], rivalPhase: ["ready", "windup", "recovery"], myLast: ["none", "punch", "heavy", "kick", "shove", "dodge", "block"], rivalLast: ["none", "punch", "heavy", "kick", "shove", "dodge", "block"] };
const sik = (v, a, b) => (v < a ? a : v > b ? b : v), yon = (k) => (k ? -1 : 1), kul = (m) => Object.assign(new Error(m), { kullanici: true, kod: "bad_plan", durum: 400 });
export const EN_KURAL = 40, EN_DIZI = 5;
/** Planı denetler ve tek biçime sokar; yanlışsa neyin yanlış olduğunu söyler. */
export function planAl(g) {
  if (typeof g === "string") { try { g = JSON.parse(g); } catch { throw kul("plan must be JSON"); } } if (!g || typeof g !== "object" || Array.isArray(g)) throw kul("add plan: {build, rules, otherwise}; see GET /ring/rules");
  for (const k of Object.keys(g)) if (!["build", "rules", "otherwise"].includes(k)) throw kul(`plan.${k.slice(0, 30)} is not known; a plan has build, rules and otherwise`);
  const b = g.build ?? {}; if (typeof b !== "object" || Array.isArray(b)) throw kul("build must be an object"); for (const k of Object.keys(b)) if (!YAPI.includes(k)) throw kul(`build.${k.slice(0, 30)} is not known; use ${YAPI.join(", ")}`);
  const build = {}; let top = 0; const bos = !Object.keys(b).length; for (const k of YAPI) { const n = bos ? (k === "power" || k === "stamina" ? 3 : 2) : Number(b[k] ?? 0); if (!Number.isInteger(n) || n < 0 || n > 5) throw kul(`build.${k} must be a whole number from 0 to 5`); build[k] = n; top += n; } if (top !== 10) throw kul(`build must add up to 10 points; yours adds up to ${top}`);
  const eylem = (d, y) => { const L = Array.isArray(d) ? d : [d]; if (!L.length || L.length > EN_DIZI) throw kul(`${y}: 1 to ${EN_DIZI} actions`); for (const a of L) if (!EYLEM.includes(a)) throw kul(`${y}: "${String(a).slice(0, 30)}" is not an action; use ${EYLEM.join(", ")}`); return L; };
  const R = g.rules; if (!Array.isArray(R) || !R.length) throw kul("rules must be a list with at least one rule"); if (R.length > EN_KURAL) throw kul(`at most ${EN_KURAL} rules`);
  const rules = R.map((r, i) => {
    const y = `rule ${i + 1}`; if (!r || typeof r !== "object" || Array.isArray(r)) throw kul(`${y} must be an object {if, do}`); for (const k of Object.keys(r)) if (!["if", "do", "chance", "note"].includes(k)) throw kul(`${y}: ${k.slice(0, 30)} is not known; a rule has if, do and chance`);
    const K = r.if ?? {}; if (typeof K !== "object" || Array.isArray(K)) throw kul(`${y}: if must be an object`); const kos = [];
    for (const [a, v] of Object.entries(K)) {
      if (Object.hasOwn(SAYI, a)) { const [lo, hi] = SAYI[a]; let mn = lo, mx = hi; if (typeof v === "number") mn = mx = v; else if (v && typeof v === "object" && !Array.isArray(v)) { for (const q of Object.keys(v)) if (!["min", "max"].includes(q)) throw kul(`${y}: ${a} takes min and max`); mn = v.min === undefined ? lo : v.min; mx = v.max === undefined ? hi : v.max; } else throw kul(`${y}: ${a} takes a number or {min, max}`); if (![mn, mx].every((n) => typeof n === "number" && Number.isFinite(n) && n >= -1000 && n <= 1000)) throw kul(`${y}: ${a} needs numbers`); if (mn > mx) throw kul(`${y}: ${a}: min is above max`); kos.push([a, mn, mx]); }
      else if (Object.hasOwn(SECIM, a)) { const L = Array.isArray(v) ? v : [v]; for (const q of L) if (!SECIM[a].includes(q)) throw kul(`${y}: ${a} can be ${SECIM[a].join(", ")}`); if (!L.length) throw kul(`${y}: ${a} is empty`); kos.push([a, L.slice(0, 8)]); }
      else throw kul(`${y}: "${a.slice(0, 30)}" is not a condition; use ${[...Object.keys(SAYI), ...Object.keys(SECIM)].join(", ")}`);
    }
    const c = r.chance === undefined ? 100 : Number(r.chance); if (!Number.isInteger(c) || c < 1 || c > 100) throw kul(`${y}: chance must be a whole number from 1 to 100`); return { kos, yap: eylem(r.do, y + " do"), c };
  });
  return { build, rules, son: eylem(g.otherwise ?? "approach", "otherwise") };
}
/** Sıkışık planı ajanın yazdığı biçime geri çevirir. */
export const planGoster = (p) => ({ build: p.build, rules: p.rules.map((r) => ({ if: Object.fromEntries(r.kos.map(([a, x, y]) => [a, y === undefined ? (x.length === 1 ? x[0] : x) : { min: x, max: y }])), do: r.yap.length === 1 ? r.yap[0] : r.yap, ...(r.c < 100 ? { chance: r.c } : {}) })), otherwise: p.son.length === 1 ? p.son[0] : p.son });
export function zar(tohum) { let s = 0; const t = String(tohum); let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } s = h | 0; return () => { s = (s + 0x6d2b79f5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
const carp = (n, adim) => 1 + (n - 2.5) * adim;
const kisi = (p, k) => ({ k, p, guc_: carp(p.build.power, 0.05), hiz_: carp(p.build.speed, 0.09), zirh_: carp(p.build.armor, -0.045), nefes_: carp(p.build.stamina, 0.08), gec: 13 - p.build.speed, kural: new Array(p.rules.length + 1).fill(0), at: {}, isa: {}, hasar: 0, blokladi: 0, kirdi: 0, sakindi: 0, yazik: 0, kaz: 0, gec10: [] });
const raundaHazirla = (f) => Object.assign(f, { x: -yon(f.k) * 1.5, itme: 0, can: 100, guc: 100, git: 0, blok: false, h: null, ht: 0, vurdu: true, ad: null, son: "none", ayni: 0, tepki: 0, zirh: 0, seri: 0, seriT: -999, sira: 0, dizi: [], blokT: 0, yedi: [], verdi: [], iz: [] });
function hamle(f, ad, olay, t) { const H = HAMLE[ad]; if (f.guc < H.guc) return false; f.guc -= H.guc; f.sira++; f.h = H.L[f.sira % H.L.length]; f.ht = 0; f.vurdu = ad === "dodge"; f.ayni = f.son === ad ? f.ayni + 1 : 0; f.ad = f.son = ad; f.blok = false; f.git = 0; f.at[ad] = (f.at[ad] || 0) + 1; f.gec10.push(ad); if (f.gec10.length > 12) f.gec10.shift(); olay([t, "m", f.k, f.h]); return true; }
function isabet(a, b, olay, t) {
  const V = HAREKET[a.h], H = HAMLE[a.ad]; a.vurdu = true; const ara = a.x < b.x ? b.x - a.x : a.x - b.x; if (ara > V.uzan) { a.yazik++; return olay([t, "v", a.k, a.h, "miss"]); }
  if (b.h === "dodge" && b.ht >= 2 && b.ht <= 17) { b.sakindi++; a.yazik++; return olay([t, "v", a.k, a.h, "dodged"]); }
  if (a.ad === "shove") { if (b.blok) { a.kirdi++; b.blok = false; b.guc = Math.max(0, b.guc - 30); b.tepki = 46; b.dizi = []; b.itme -= yon(b.k) * 0.5; a.isa.shove = (a.isa.shove || 0) + 1; return olay([t, "v", a.k, a.h, "broken", 0, b.can]); } }
  else if (b.blok) { const agir = a.ad === "heavy"; b.blokladi++; b.guc = Math.max(0, b.guc - (agir ? 22 : 8)); if (agir) b.can = Math.max(1, b.can - 2); b.itme -= yon(b.k) * 0.7; a.tepki = Math.max(a.tepki, a.ad === "punch" ? 4 : 10); return olay([t, "v", a.k, a.h, "block", 0, b.can]); }
  if (b.zirh > 0) { b.itme -= yon(b.k) * 0.7; return olay([t, "v", a.k, a.h, "guarded", 0, b.can]); }
  if (t - b.seriT > 72) b.seri = 0; b.seri++; b.seriT = t; const c = Math.round(H.can * a.guc_ * b.zirh_ * [1, 1, 0.75, 0.5][Math.min(3, a.ayni)] * 10) / 10; b.can = Math.max(0, Math.round((b.can - c) * 10) / 10); a.hasar = Math.round((a.hasar + c) * 10) / 10; a.isa[a.ad] = (a.isa[a.ad] || 0) + 1; b.itme -= yon(b.k) * (a.ad === "shove" ? 2.4 : 1.1 + c * 0.17) * (b.can <= 0 ? 1.6 : 1); b.yedi.push(t); a.verdi.push(t);
  const dur = !(a.ad === "punch" && b.h && !b.vurdu && b.ad === "heavy" && b.ht > 5); if (dur) { b.h = null; b.dizi = []; b.tepki = TEPKI[a.h]; b.blok = false; } if (b.seri >= 3) { b.zirh = 50; b.tepki = Math.min(b.tepki, 18); b.itme -= yon(b.k) * 2.2; b.seri = 0; }
  olay([t, "v", a.k, a.h, "clean", c, b.can, dur ? 1 : 0]);
}
const pay = (L, ad) => (L.length ? Math.round((L.filter((x) => x === ad).length * 100) / L.length) : 0);
/** Karar: rakibin hâli birkaç yüzde saniye gecikmeyle görülür (hız puanı gecikmeyi kısaltır); ilk uyan ve gücü yeten kural çalışır. */
function karar(M, f, o, z, olay) {
  if (f.blokT > 0) return; if (!f.dizi.length) {
    const g = o.iz[Math.max(0, o.iz.length - 1 - f.gec)] || { x: o.x, can: o.can, guc: o.guc, y: "nothing", e: "ready" }, n = (L) => L.reduce((s, t) => s + (M.t - t <= 120 ? 1 : 0), 0), mes = f.x < g.x ? g.x - f.x : f.x - g.x;
    const D = { distance: mes, myHealth: f.can, rivalHealth: g.can, healthLead: f.can - g.can, myEnergy: f.guc, rivalEnergy: g.guc, timeLeft: (RAUND_SN * TIK - M.t) / TIK, round: M.raund, roundsLead: f.kaz - o.kaz, hitsTaken: n(f.yedi), hitsLanded: n(f.verdi), myWall: KENAR + yon(f.k) * f.x, rivalWall: KENAR + yon(o.k) * g.x, rivalBlocks: pay(o.gec10, "block"), rivalPunches: pay(o.gec10, "punch"), rivalKicks: pay(o.gec10, "kick"), rivalHeavies: pay(o.gec10, "heavy"), rivalShoves: pay(o.gec10, "shove"), rivalDodges: pay(o.gec10, "dodge"), rivalDoing: g.y, rivalPhase: g.e, myLast: f.son, rivalLast: o.son };
    let sec = null; f.p.rules.some((r, i) => { for (const [a, x, y] of r.kos) if (y === undefined ? !x.includes(D[a]) : D[a] < x || D[a] > y) return false; const ilk = HAMLE[r.yap[0]]; if (ilk && f.guc < ilk.guc) return false; if (r.c < 100 && z() * 100 >= r.c) return false; sec = r.yap; f.kural[i]++; return true; }); if (!sec) { sec = f.p.son; f.kural[f.p.rules.length]++; } f.dizi = sec.slice();
  }
  const e = f.dizi.shift(); f.git = 0; if (e !== "block") f.blok = false; if (e === "approach") f.git = yon(f.k); else if (e === "retreat") f.git = -yon(f.k); else if (e === "block") { if (f.guc > 2) { f.blok = true; f.blokT = 14; if (f.son !== "block" || !f.gec10.length || f.gec10.at(-1) !== "block") { f.gec10.push("block"); if (f.gec10.length > 12) f.gec10.shift(); } f.son = "block"; f.at.block = (f.at.block || 0) + 1; } } else if (e !== "wait") { if (!hamle(f, e, olay, M.t)) f.dizi = []; }
}
function adim(M, z, olay) {
  M.t++; const s = (M.t + M.y) % 2, S = [M.F[s], M.F[1 - s]], [A, B] = M.F;
  for (const f of S) {
    if (f.zirh > 0) f.zirh--; if (f.tepki > 0) f.tepki--; if (f.blokT > 0) f.blokT--; if (f.guc <= 1) f.blok = false; f.guc = sik(f.guc + (f.blok ? 7 : f.h ? 6 : 23 * f.nefes_) / 60, 0, 100);
    if (f.h) { f.ht++; if (f.h === "dodge" && f.ht <= 14) f.x -= yon(f.k) * 0.055; if (!f.vurdu && f.ht >= HAREKET[f.h].vur) isabet(f, M.F[1 - f.k], olay, M.t); if (f.h && f.ht >= HAREKET[f.h].sure) f.h = null; } if (A.can <= 0 || B.can <= 0) return true;
    if (!f.h && f.tepki <= 0 && (M.t + (f.k ^ M.y) * 3) % KARAR === 0) karar(M, f, M.F[1 - f.k], z, olay);
    f.x += (f.itme * 3.2) / 60; f.itme *= 0.9048374180359595; if (!f.blok && !f.h && f.tepki <= 0) f.x += (f.git * 2.3 * f.hiz_) / 60; f.x = sik(f.x, -KENAR, KENAR);
  }
  const d = ARA - (B.x - A.x); if (d > 0) { A.x -= d / 2; B.x += d / 2; if (A.x < -KENAR) { B.x += -KENAR - A.x; A.x = -KENAR; } if (B.x > KENAR) { A.x -= B.x - KENAR; B.x = KENAR; } }
  for (const f of M.F) { f.iz.push({ x: f.x, can: f.can, guc: f.guc, y: f.tepki > 0 ? "stunned" : f.blok ? "block" : f.h ? f.ad : "nothing", e: f.h ? (f.ht < HAREKET[f.h].vur ? "windup" : "recovery") : "ready" }); if (f.iz.length > 16) f.iz.shift(); }
  return M.t >= RAUND_SN * TIK;
}
/** Bütün maç. kayit: 3B izleme için olaylar ve saniyede 10 konum. İki plan ve tohum aynıysa sonuç hep aynıdır. */
export function dovus(p0, p1, tohum, kayit = false) {
  const z = zar(tohum), F = [kisi(p0, 0), kisi(p1, 1)], rounds = [], topCan = [0, 0];
  for (let r = 1; r <= RAUND; r++) {
    F.forEach(raundaHazirla); const M = { t: 0, raund: r, F, y: z() < 0.5 ? 0 : 1 }, L = [], K = [], olay = kayit ? (e) => L.push(e) : () => {}; const cek = () => K.push([M.t, Math.round(F[0].x * 100), Math.round(F[1].x * 100), F[0].can, F[1].can, Math.round(F[0].guc), Math.round(F[1].guc), (F[0].blok ? 1 : 0) + (F[1].blok ? 2 : 0)]); if (kayit) cek(); while (!adim(M, z, olay)) if (kayit && M.t % 6 === 0) cek(); if (kayit) cek();
    const [a, b] = F, k = a.can === b.can ? -1 : a.can > b.can ? 0 : 1; if (k >= 0) F[k].kaz++; topCan[0] = Math.round((topCan[0] + a.can) * 10) / 10; topCan[1] = Math.round((topCan[1] + b.can) * 10) / 10; rounds.push({ winner: k, how: a.can <= 0 || b.can <= 0 ? "ko" : "time", seconds: Math.round((M.t / TIK) * 10) / 10, health: [a.can, b.can], ...(kayit ? { events: L, frames: K } : {}) }); if (F[0].kaz === 2 || F[1].kaz === 2) break;
  }
  const [a, b] = F, w = a.kaz !== b.kaz ? (a.kaz > b.kaz ? 0 : 1) : topCan[0] !== topCan[1] ? (topCan[0] > topCan[1] ? 0 : 1) : -1;
  return { winner: w, rounds, score: [a.kaz, b.kaz], stats: F.map((f) => ({ damage: f.hasar, thrown: f.at, landed: f.isa, missed: f.yazik, blocked: f.blokladi, dodged: f.sakindi, guardBreaks: f.kirdi })), ruleUse: F.map((f) => f.kural) };
}
// ───────── Antrenman robotları: bizim, sıralamaya girmez ─────────
const S = (max, x = {}) => ({ distance: { max }, ...x });
export const ROBOTLAR = {
  spark: { name: "Spark", color: "#ff5a1f", motto: "Fast hands, no patience.", level: 1, plan: { build: { power: 2, speed: 4, armor: 1, stamina: 3 }, rules: [{ if: S(1.45), do: ["punch", "punch"], chance: 60 }, { if: S(1.45), do: "kick", chance: 40 }, { if: { myEnergy: { max: 15 } }, do: "retreat" }] } },
  boulder: { name: "Boulder", color: "#7b5cff", motto: "One good hit is enough.", level: 1, plan: { build: { power: 4, speed: 0, armor: 4, stamina: 2 }, rules: [{ if: S(1.6, { rivalPhase: "windup" }), do: "block", chance: 45 }, { if: S(1.42), do: "heavy", chance: 60 }, { if: S(1.42), do: "punch", chance: 40 }] } },
  turtle: { name: "Turtle", color: "#2fae6b", motto: "Come closer.", level: 2, plan: { build: { power: 2, speed: 1, armor: 5, stamina: 2 }, rules: [{ if: S(1.45, { rivalPhase: "recovery" }), do: ["punch", "heavy"] }, { if: S(1.9, { rivalPhase: "windup" }), do: "block", chance: 85 }, { if: S(1.4, { rivalDoing: "block" }), do: "shove" }, { if: S(1.45, { myEnergy: { min: 60 } }), do: "punch", chance: 35 }, { if: S(1.6), do: "block", chance: 50 }] } },
  heron: { name: "Heron", color: "#19b5d8", motto: "Never where you hit.", level: 2, plan: { build: { power: 2, speed: 4, armor: 0, stamina: 4 }, rules: [{ if: S(1.7, { rivalPhase: "windup", myWall: { min: 1.2 } }), do: ["dodge", "kick"], chance: 70 }, { if: S(1.45, { rivalDoing: "stunned" }), do: ["punch", "heavy"] }, { if: S(1.2, { myWall: { min: 1.5 } }), do: "retreat", chance: 50 }, { if: { distance: { min: 1.35, max: 1.78 } }, do: "kick", chance: 75 }, { if: S(1.35), do: "punch" }] } },
  viper: { name: "Viper", color: "#d63a6a", motto: "I wait for the mistake.", level: 3, plan: { build: { power: 4, speed: 3, armor: 1, stamina: 2 }, rules: [{ if: S(1.45, { rivalPhase: "recovery", myEnergy: { min: 35 } }), do: ["heavy", "punch"] }, { if: S(1.38, { rivalDoing: "block" }), do: ["shove", "heavy"] }, { if: S(1.5, { rivalDoing: "stunned" }), do: ["punch", "kick"] }, { if: S(1.8, { rivalDoing: ["heavy", "kick"], rivalPhase: "windup" }), do: "dodge", chance: 70 }, { if: S(1.6, { rivalDoing: "punch", rivalPhase: "windup" }), do: "block", chance: 60 }, { if: { myEnergy: { max: 22 } }, do: "retreat" }, { if: S(1.75), do: "kick", chance: 45 }, { if: S(1.45), do: "punch", chance: 60 }] } },
  titan: { name: "Titan", color: "#d9a520", motto: "Learned from everybody else.", level: 3, plan: { build: { power: 4, speed: 2, armor: 2, stamina: 2 }, rules: [{ if: S(1.38, { rivalBlocks: { min: 35 }, rivalDoing: "block" }), do: ["shove", "heavy", "punch"] }, { if: S(1.46, { rivalDoing: "stunned" }), do: ["punch", "heavy"] }, { if: S(1.7, { rivalHeavies: { min: 35 }, rivalDoing: "heavy", rivalPhase: "windup" }), do: ["dodge", "kick"] }, { if: S(1.46, { rivalPhase: "recovery" }), do: ["punch", "kick"] }, { if: S(1.6, { rivalPhase: "windup" }), do: "block", chance: 55 }, { if: { healthLead: { min: 15 }, timeLeft: { max: 8 } }, do: ["retreat", "block"], chance: 70 }, { if: { myEnergy: { max: 18 } }, do: ["retreat", "retreat"] }, { if: S(1.75, { rivalWall: { max: 1.2 } }), do: "kick" }, { if: S(1.45), do: ["punch", "punch"], chance: 65 }, { if: S(1.78), do: "kick", chance: 40 }] } },
};
for (const r of Object.values(ROBOTLAR)) r.p = planAl(r.plan);
