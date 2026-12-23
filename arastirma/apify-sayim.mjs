// Apify mağazasının herkese açık listesini okur (salt okuma): konu başına kullanıcı, satıcı, fiyat.
import fs from "node:fs"; const L = new Map(), uyu = (n) => new Promise((r) => setTimeout(r, n));
const al = async (u) => { for (let d = 0; d < 4; d++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(40000) }); if (r.ok) return (await r.json()).data; if (r.status !== 429 && r.status < 500) return null; } catch {} await uyu(3000 * (d + 1)); } return null; };
let toplam = null;
const sayfala = async (ek) => { for (let o = 0; o < 120000; o += 1000) { const d = await al(`https://api.apify.com/v2/store?limit=1000&offset=${o}${ek}`); if (!d?.items?.length) break; toplam ??= d.total; const once = L.size; for (const x of d.items) L.set(x.id, x); if (d.items.length < 1000 || (o > 20000 && L.size === once)) break; await uyu(150); } };
await sayfala("&sortBy=popularity"); console.log("popularity", L.size, "toplam", toplam);
if (toplam && L.size < toplam * .8) { await sayfala("&sortBy=newest"); console.log("newest", L.size); }
const o = [...L.values()]; console.log("ALANLAR", JSON.stringify(o[0]).slice(0, 1800));
fs.writeFileSync("apify.json", JSON.stringify(o.map((x) => ({ i: x.id, u: x.username, n: x.name, t: x.title, d: (x.description || "").slice(0, 300), c: x.categories, s30: x.stats?.totalUsers30Days, s7: x.stats?.totalUsers7Days, s90: x.stats?.totalUsers90Days, tu: x.stats?.totalUsers, r: x.stats?.totalRuns, r30: x.stats?.publicActorRunStats30Days, p: x.currentPricingInfo, yildiz: x.actorReviewRating, ody: x.isWhiteListedForAgenticPayment ?? x.isWhiteListedForAgenticPayments }))));
