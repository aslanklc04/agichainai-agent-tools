// Read-only market dump: the full Coinbase x402 Bazaar catalog (public discovery API), summarized for research.
// No payment, no key. Writes checks/pazar-<date>.json (summary + compact rows).
import fs from "node:fs";
const CDP = "https://api.cdp.coinbase.com/platform/v2/x402/discovery";
const bitis = Date.now() + 6 * 60_000;
const bekle = (ms) => new Promise((s) => setTimeout(s, ms));
const al = async (u) => {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(u, { headers: { "user-agent": "market-research/1" } });
      if (r.status === 429) { await bekle(2000 * (i + 1)); continue; }
      return { status: r.status, body: await r.json().catch(() => null) };
    } catch { await bekle(1000); }
  }
  return { status: 0, body: null };
};
const yolu = (u) => { try { const x = new URL(u); return [x.host, x.pathname]; } catch { return ["", ""]; } };
const satirlar = [];
let ornek = null, sayfalama = null, sayfa = 0;
for (let off = 0; Date.now() < bitis; off += 100) {
  const r = await al(`${CDP}/resources?type=http&limit=100&offset=${off}`);
  const items = r.body?.items || r.body?.resources;
  if (!Array.isArray(items) || !items.length) { if (off === 0) console.log("first page", r.status, JSON.stringify(r.body).slice(0, 300)); break; }
  if (!ornek) { ornek = { top: Object.keys(r.body), item: Object.keys(items[0]), sample: items[0] }; sayfalama = r.body.pagination || r.body.total || null; }
  for (const x of items) {
    const a = (x.accepts || [])[0] || {};
    const url = String(x.resource?.url || x.resource || "");
    const [host, path] = yolu(url);
    const v = a.amount ?? a.maxAmountRequired;
    satirlar.push({ host, path, usd: v ? Number(v) / 1e6 : null, net: a.network || "", upd: x.lastUpdated || "", d: String(x.resource?.description || a.description || x.description || "").slice(0, 200), c30: x.quality?.l30DaysTotalCalls ?? null, p30: x.quality?.l30DaysUniquePayers ?? null, last: x.quality?.lastCalledAt || "", payTo: a.payTo || "" });
  }
  sayfa++;
}
const gun = new Date().toISOString().slice(0, 10);
fs.mkdirSync("checks", { recursive: true });
fs.writeFileSync(`checks/pazar-${gun}.json`, JSON.stringify({ at: new Date().toISOString(), pages: sayfa, rows: satirlar.length, pagination: sayfalama, keys: ornek, satirlar }));
console.log("bazaar rows", satirlar.length, "pages", sayfa);
