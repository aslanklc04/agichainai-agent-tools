// Read-only: Morpho Midnight fixed-rate books on Base (public API, no key). Prints markets with bids and implied APR.
const API = "https://api.morpho.org/v0/midnight/books";
const USDC = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const AD = { "0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf": "cbBTC", "0x4200000000000000000000000000000000000006": "WETH", "0x2ae3f1ec7f1f5012cfeab0185bfc7aa3cf0dec22": "cbETH", "0xc1cba3fcea344f92d9239c08c0568f6f2f0ee452": "wstETH", "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913": "USDC" };
const now = Math.floor(Date.now() / 1000);
let all = [], first = null, cursor = null;
for (let i = 0; i < 60; i++) {
  const u = `${API}?chain_ids=8453&loan_tokens=${USDC}&sort=maturity` + (cursor ? `&cursor=${encodeURIComponent(cursor)}` : "");
  const r = await fetch(u); const t = await r.text(); let j; try { j = JSON.parse(t); } catch { console.log("MIDNIGHT bad", r.status, t.slice(0, 300)); break; }
  if (!first) first = Object.keys(j);
  const items = j.data || [];
  all.push(...items);
  if (!j.cursor || !items.length || j.cursor === cursor) break;
  cursor = j.cursor;
}
console.log("MIDNIGHT keys", JSON.stringify(first), "count", all.length, "sample", JSON.stringify(all[0] || {}).slice(0, 1500));
const out = [];
for (const b of all) {
  const cols = (b.collaterals || []).map((c) => (typeof c === "string" ? c : c.token || c.address || "").toLowerCase());
  const names = cols.map((c) => AD[c] || c.slice(0, 10));
  const bids = b.bids || []; const best = bids[0];
  const price = best ? Number(best.price) / (Number(best.price) > 10 ? 1e18 : 1) : null;
  const sum = bids.reduce((s, x) => s + Number(x.assets || 0), 0) / 1e6;
  const ttm = Number(b.maturity) - now;
  const apr = price ? ((1 / price - 1) * 365 * 86400 / ttm * 100) : null;
  out.push({ id: b.market_id, cols: names.join("+"), maturity: new Date(Number(b.maturity) * 1000).toISOString().slice(0, 10), bestBid: price, bidUSDC: Math.round(sum), aprPct: apr && +apr.toFixed(2), lltv: b.lltv || (b.collaterals || [])[0]?.lltv });
}
out.sort((a, b) => b.bidUSDC - a.bidUSDC);
console.log("MIDNIGHT TOP " + JSON.stringify(out.filter((x) => x.bidUSDC > 0 || /cbBTC|WETH|cbETH|wstETH/.test(x.cols)).slice(0, 60)));
const mats = [...new Set(all.map((b) => b.maturity))].map((m) => new Date(m * 1000).toISOString().slice(0, 10));
console.log("MIDNIGHT MATURITIES " + JSON.stringify(mats) + " total markets " + all.length);
