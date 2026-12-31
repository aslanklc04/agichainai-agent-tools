// Artık bırakmamak (31 Aralık 2026): süresi dolmamış zamanlayıcı ya da okunmamış dış cevap, işi bitmiş nesneyi uyanık tutar ve boş beklediği süre günlük sınıra yazılır.
// AbortSignal.timeout(20000) ile yapılan ve 1 saniyede biten bir çağrı, nesneyi 19 saniye daha uyanık tutar. Burada istek ve arka işleri bitince o isteğin artıkları silinir.
import { AsyncLocalStorage } from "node:async_hooks";
const iz = new AsyncLocalStorage(); let kurulu = false;
export function artikIzle(g = globalThis) {
  if (kurulu) return; kurulu = true; const kur = g.setTimeout.bind(g), sil = g.clearTimeout.bind(g), al = g.fetch.bind(g);
  g.setTimeout = (f, ms = 0, ...a) => { const L = iz.getStore(); if (!L || typeof f !== "function") return kur(f, ms, ...a); const id = kur(() => { L.z.delete(id); f(...a); }, ms); L.z.set(id, Date.now() + Number(ms || 0)); return id; };
  g.clearTimeout = (id) => { iz.getStore()?.z.delete(id); return sil(id); };
  g.fetch = async (...a) => { const r = await al(...a), L = iz.getStore(); if (L && r.body) L.c.push(r); return r; };
  const asil = g.AbortSignal.timeout.bind(g.AbortSignal); g.AbortSignal.timeout = (ms) => { if (!iz.getStore()) return asil(ms); const k = new g.AbortController(); g.setTimeout(() => k.abort(new DOMException("The operation timed out.", "TimeoutError")), ms); return k.signal; };
  izle.sil = sil;
}
/** is(arka) biter bitmez cevap döner. Arka işler de bitince artıklar silinir; sonra({zamanlayici, saniye, cevap}) ne kadar beklemenin önlendiğini alır. */
export async function izle(is, waitUntil, sonra = () => {}) {
  const L = { z: new Map(), c: [] }, B = [], arka = (p) => { const q = Promise.resolve(p).catch(() => {}); B.push(q); waitUntil(p); }; let r = null;
  try { r = await iz.run(L, () => is(arka)); return r; } finally {
    waitUntil((async () => { while (B.length) await Promise.all(B.splice(0)); const t = Date.now(); let son = 0, n = 0, c = 0; for (const [id, bit] of L.z) { izle.sil?.(id); n++; son = Math.max(son, bit - t); } L.z.clear(); for (const x of L.c.splice(0)) if (x !== r && x.body && !x.bodyUsed && !x.body.locked) { c++; x.body.cancel().catch(() => {}); } if (n || c) await sonra({ zamanlayici: n, saniye: Math.max(0, son) / 1000, cevap: c }); })().catch(() => {}));
  }
}
