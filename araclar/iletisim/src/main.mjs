import { Actor, log } from "apify";
import { siteTara } from "./bul.mjs";
await Actor.init();
const g = (await Actor.getInput()) || {}, ham = [...(g.websites || [])].map((x) => (typeof x === "string" ? x : x?.url || "")).map((x) => x.trim()).filter(Boolean), L = [...new Set(ham)].slice(0, 20000);
if (!L.length) await Actor.fail("Add at least one website, for example ramp.com.");
const yon = Actor.getChargingManager(); let i = 0, bulunan = 0, dur = false;
const deneme = Date.now() + (Number(process.env.ACTOR_TIMEOUT_SECS) > 60 ? (Number(process.env.ACTOR_TIMEOUT_SECS) - 45) * 1000 : 864e5);
await Promise.all(Array.from({ length: Math.min(12, L.length) }, async () => {
  while (i < L.length && !dur && Date.now() < deneme) {
    const w = L[i++]; let r;
    try { r = await siteTara(w, { azamiSayfa: Math.min(10, Math.max(1, Number(g.maxPagesPerWebsite) || 5)) }); } catch (e) { r = { website: w, found: false, status: e.kullanici ? "not found" : "unreachable" }; if (!e.kullanici && !e.gecici) log.warning("Failed: " + w + " " + String(e.message || e).slice(0, 120)); }
    if (dur) return;
    // Yalnız sonuç bulunan site ücretlidir; bulunamayanlar nedeniyle birlikte ücretsiz yazılır.
    if (r.found) { if (yon.getPricingInfo().isPayPerEvent && yon.calculateMaxEventChargeCountWithinLimit("website-with-contacts") <= 0) { dur = true; return; } const s = await Actor.pushData(r, "website-with-contacts"); bulunan++; if (s?.eventChargeLimitReached) dur = true; }
    else await Actor.pushData(r);
    if (i % 25 === 0) await Actor.setStatusMessage(`${i} of ${L.length} websites read, ${bulunan} with contacts.`);
  }
}));
await Actor.exit(`Done: ${bulunan} of ${L.length} websites with contacts.${dur ? " Stopped at your cost limit." : i < L.length ? " Stopped before the time limit; run again with the rest." : ""}`);
