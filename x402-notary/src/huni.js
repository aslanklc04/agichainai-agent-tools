// Huni sayacı: günlük, toplu, kişisel veri içermeyen istek sayıları (IP, adres, gövde ya da ödeme adresi YOK).
// Amaç: ücretsiz (lite) çağrı → 402 (ödeme koşulu) → ücretli çağrı dönüşümünü ölçmek.
// Kendi canlı kontrolümüz (User-Agent "agichainai-live-check") ayrı sayılır, müşteri sayılmaz.
// KV ücretsiz planı günde 1.000 yazma verir: sayaç günde en çok YAZMA_TAVANI yazma yapar, sonra "capped" olur.
// Eşzamanlı isteklerde birkaç sayım kaybolabilir (oku-yaz); sayılar alt sınırdır.

export const YAZMA_TAVANI = 300; // leaves room under the 1,000/day KV write limit for rate limits, alerts and watches

const UCRETLI = new Set(["/tx-check", "/token-check", "/exit-check", "/exit-guard", "/notarize", "/lp-lock", "/lp-watch", "/base/gas", "/base/price", "/base/balance"]);
const LITE = new Set(["/tx-check/lite", "/token-check/lite", "/exit-check/lite"]);
const KESIF = new Set(["/", "/openapi.json", "/llms.txt", "/.well-known/x402", "/registry", "/borrow/alerts"]);

// Bir yanıtı huni basamağına çevirir; sayılmayacaksa null.
export function huniSinifi({ path, status, odemeli }) {
  if (LITE.has(path)) return status === 429 ? "liteLimited" : status === 200 ? "lite" : "liteError";
  if (UCRETLI.has(path)) {
    if (status === 402) return odemeli ? "paymentRejected" : "paywall402";
    if (status >= 200 && status < 300) return odemeli ? "paid" : "free";
    if (status === 400) return "invalidInput";
    return "paidError";
  }
  if (KESIF.has(path) && status < 400) return "discovery";
  return null;
}

const gun = (ms) => new Date(ms).toISOString().slice(0, 10);

export async function huniSay(kv, { path, status, odemeli, ua }, simdiMs = Date.now()) {
  if (!kv) return false;
  const sinif = huniSinifi({ path, status, odemeli });
  if (!sinif) return false;
  const anahtar = "f:" + gun(simdiMs);
  let k;
  try { k = JSON.parse((await kv.get(anahtar)) || "null"); } catch { k = null; }
  if (!k || typeof k !== "object") k = { writes: 0, steps: {}, paths: {}, self: {} };
  if (k.writes >= YAZMA_TAVANI) { if (k.capped) return false; k.capped = true; }
  const kendi = /agichainai-live-check/i.test(ua || "");
  if (kendi) k.self[sinif] = (k.self[sinif] || 0) + 1;
  else {
    k.steps[sinif] = (k.steps[sinif] || 0) + 1;
    const p = path + " " + sinif;
    k.paths[p] = (k.paths[p] || 0) + 1;
  }
  k.writes++;
  await kv.put(anahtar, JSON.stringify(k), { expirationTtl: 120 * 86400 });
  return true;
}

export async function huniOku(kv, gunSayisi = 14, simdiMs = Date.now()) {
  const gunler = [];
  for (let i = 0; i < gunSayisi; i++) {
    const g = gun(simdiMs - i * 86400000);
    let k = null;
    if (kv) { try { k = JSON.parse((await kv.get("f:" + g)) || "null"); } catch { k = null; } }
    gunler.push({ date: g, ...(k ? { steps: k.steps, paths: k.paths, ownLiveCheck: k.self, capped: !!k.capped } : { steps: {} }) });
  }
  return gunler;
}
