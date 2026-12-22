import { Actor, log } from "apify";
import zlib from "node:zlib"; import readline from "node:readline"; import { Readable } from "node:stream";
import { panoOku } from "./kaynak.mjs"; import { suzgec, cikti, dizi, panoTani } from "./ara.mjs";
const DIZIN = process.env.INDEX_URL || "https://github.com/aslanklc04/agichainai-agent-tools/releases/download/jobs-index/dizin.jsonl.gz";
await Actor.init();
const g = (await Actor.getInput()) || {};
const son = async (m) => { await Actor.setStatusMessage(m); await Actor.exit(m); };
const azami = Math.min(50000, Math.max(1, Math.floor(Number(g.maxResults) || 100)));
const panolar = dizi(g.companies).map(panoTani).filter(Boolean);
if (![g.keywords, g.companies, g.locations].some((x) => dizi(x).length) && !g.remoteOnly && !g.postedWithinDays) await son("Nothing to search: add at least one of keywords, companies, locations, remoteOnly or postedWithinDays. Nothing was charged.");
const uygun = suzgec(g), gor = new Set(); let yazilan = 0, bitti = false, kova = [];
const bosalt = async () => {
  while (kova.length && !bitti) {
    const parca = kova.splice(0, Math.min(100, azami - yazilan)); if (!parca.length) break;
    // Kayıt ve ücret aynı çağrıda: kullanıcının harcama sınırı aşılırsa fazlası ne yazılır ne ücretlenir.
    // r.chargedCount SDK'nın iç olayını da sayar (iki kat görünür); yalnız "job" sayacına bakılır.
    const yon = Actor.getChargingManager(), ucretli = yon.getPricingInfo().isPayPerEvent, once = ucretli ? yon.getChargedEventCount("job") : 0;
    const r = await Actor.pushData(parca, "job");
    yazilan += ucretli ? yon.getChargedEventCount("job") - once : parca.length;
    if (r?.eventChargeLimitReached || yazilan >= azami) bitti = true;
  }
};
const ekle = async (x) => { const k = x.a + x.i; if (gor.has(k) || !uygun(x)) return; gor.add(k); kova.push(cikti(x)); if (kova.length >= 100) await bosalt(); };
// 1) Bağlantısı verilen panolar canlı okunur.
for (const p of panolar) { if (bitti) break; try { const r = await panoOku(p.a, p.s); if (r.http !== 200) log.warning(`${p.a}/${p.s}: board not available (HTTP ${r.http})`); for (const x of r.ilan) { await ekle(x); if (bitti) break; } } catch (e) { log.warning(`${p.a}/${p.s}: ${e.message}`); } }
// 2) Günlük dizin (yalnız pano bağlantısı verildiyse atlanır).
const yalnizPano = panolar.length && panolar.length === dizi(g.companies).length;
if (!bitti && !yalnizPano) {
  const r = await fetch(DIZIN, { signal: AbortSignal.timeout(90000) }).catch(() => null);
  if (!r?.ok) { await bosalt(); if (!yazilan) await Actor.fail("The job index could not be loaded right now. Nothing was charged; please run again."); }
  else for await (const l of readline.createInterface({ input: Readable.fromWeb(r.body).pipe(zlib.createGunzip()), crlfDelay: Infinity })) { if (!l) continue; let x; try { x = JSON.parse(l); } catch { continue; } await ekle(x); if (bitti || yazilan + kova.length >= azami) break; }
}
await bosalt();
await son(yazilan ? `Done: ${yazilan} job${yazilan > 1 ? "s" : ""} saved.` : "No open jobs matched. Try fewer words, a wider location or a longer date range. No jobs were charged.");
