// Ödeme onaylayıcısının "hangi ödemeleri kabul ediyorum" listesi (/supported) saklanır. 2 Ocak 2027: liste her istekte yeniden isteniyordu;
// onaylayıcı bir an cevap vermeyince ödemeye hazır bir müşteri 4 kez 503 aldı. Liste herkese açıktır ve nadiren değişir; ödemenin doğrulanması ve çekilmesi saklanmaz, hep canlı yapılır.
const ANAHTAR = "odeme:liste:1", TAZE = 600_000, BAYAT = 7 * 86_400_000, YAZ = 3_600_000, BEKLE = 4000;
const gecerli = (v) => Array.isArray(v?.kinds) && v.kinds.length > 0;
export const yeniBellek = () => ({ son: null, yazildi: 0 });
const ortak = yeniBellek();

export function destekSakla(f, kv, { ad = "", bellek = ortak, simdi = () => Date.now(), bekle = BEKLE } = {}) {
  const asil = f.getSupported.bind(f), anahtar = ANAHTAR + ":" + ad;
  const yedek = async () => {
    if (!bellek.son && kv) try { const k = JSON.parse((await kv.get(anahtar)) || "null"); if (gecerli(k?.v)) { bellek.son = k; bellek.yazildi = k.t; } } catch {}
    return bellek.son && simdi() - bellek.son.t < BAYAT ? bellek.son.v : null;
  };
  f.getSupported = async () => {
    if (bellek.son && simdi() - bellek.son.t < TAZE) return bellek.son.v;
    let sayac; const eski = await yedek();
    if (eski && simdi() - bellek.son.t < TAZE) return eski;
    try {
      const v = await (eski ? Promise.race([asil(), new Promise((_, r) => { sayac = setTimeout(() => r(new Error("facilitator list timed out")), bekle); })]) : asil());
      if (!gecerli(v)) throw new Error("facilitator returned no payment kinds");
      bellek.son = { t: simdi(), v };
      if (kv && simdi() - bellek.yazildi > YAZ) try { await kv.put(anahtar, JSON.stringify(bellek.son)); bellek.yazildi = simdi(); } catch {}
      return v;
    } catch (e) { if (eski) { console.warn("FACILITATOR_LIST_STALE", String(e?.message || e).slice(0, 120)); return eski; } throw e; }
    finally { clearTimeout(sayac); }
  };
  return f;
}
