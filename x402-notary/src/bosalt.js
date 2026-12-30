// Okunmayan dış cevaplar (31 Aralık 2026): gövdesi okunmamış bir cevap bağlantıyı açık tutar, nesne uyuyamaz ve boş beklediği süre de günlük sınıra yazılır.
// İstek bittikten kısa süre sonra, hiç okunmaya başlanmamış gövdeler bırakılır. Okunan ya da okunmakta olan cevaba dokunulmaz.
import { AsyncLocalStorage } from "node:async_hooks";
const iz = new AsyncLocalStorage(); let kurulu = false;
export function fetchIzle(g = globalThis) { if (kurulu) return; kurulu = true; const asil = g.fetch.bind(g); g.fetch = async (...a) => { const r = await asil(...a), L = iz.getStore(); if (L && r.body) L.push(r); return r; }; }
export async function bosalt(L, haric = null) { let n = 0; for (const r of L.splice(0)) if (r !== haric && r.body && !r.bodyUsed && !r.body.locked) { n++; try { await r.body.cancel(); } catch {} } return n; }
/** is() biter bitmez cevap döner; temizlik arkada yapılır. sonra(n): bırakılan gövde sayısı. */
export async function izle(is, arka, sonra = () => {}, bekle = 1500) { const L = []; let r = null; try { r = await iz.run(L, is); return r; } finally { arka((async () => { await new Promise((c) => setTimeout(c, bekle)); const n = await bosalt(L, r); if (n) await sonra(n); })().catch(() => {})); } }
