// Read-only: what do regularly-paying x402 agents buy? Joins the payer's USDC payments (eth_getLogs) with the public
// Coinbase Bazaar catalog (payTo -> resource, description, price). Aggregate output only; never signs or pays.
const A = "0xeda6e1203f26d0e68a0d57c10317ae03a093d776";
const RPC = ["https://base-rpc.publicnode.com", "https://mainnet.base.org", "https://base.llamarpc.com"];
const T = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef", USDC = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const rpc = async (m, p) => { let s; for (const u of RPC) { try { const r = await (await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: m, params: p }) })).json(); if (r.result !== undefined) return r.result; s = JSON.stringify(r.error); } catch (e) { s = e.message; } } throw new Error(m + " " + s); };
const pad = (a) => "0x" + a.slice(2).toLowerCase().padStart(64, "0");
// 1) Bazaar catalog
const kat = new Map(); let toplam = 0;
for (let off = 0; off < 20000; off += 100) {
  let j; try { j = await (await fetch(`https://api.cdp.coinbase.com/platform/v2/x402/discovery/resources?limit=100&offset=${off}`)).json(); } catch (e) { console.log("TALEP bazaar-fail", off, e.message); break; }
  const it = j.items || j.resources || []; if (!it.length) break; toplam += it.length;
  for (const r of it) for (const a of r.accepts || []) { const p = String(a.payTo || "").toLowerCase(); if (!p) continue; const l = kat.get(p) || []; l.push({ url: r.resource, desc: String(a.description || r.metadata?.description || "").slice(0, 110), amt: a.maxAmountRequired || a.amount, net: a.network }); kat.set(p, l); }
  if (it.length < 100) break;
}
console.log("TALEP bazaarResources", toplam, "payTos", kat.size);
// 2) payer's payments, last 30 days
const N = parseInt(await rpc("eth_blockNumber", []), 16), GUN = 30, cp = {};
let n = 0, hata = 0;
for (let b = N - GUN * 43200; b <= N; b += 9000) {
  try { const l = await rpc("eth_getLogs", [{ address: USDC, topics: [T, pad(A)], fromBlock: "0x" + b.toString(16), toBlock: "0x" + Math.min(N, b + 8999).toString(16) }]); for (const x of l) { const to = "0x" + x.topics[2].slice(26); const v = parseInt(x.data, 16) / 1e6; (cp[to] ||= { n: 0, usd: 0 }); cp[to].n++; cp[to].usd += v; n++; } } catch { hata++; }
}
console.log("TALEP payments30d", n, "usd", Object.values(cp).reduce((a, c) => a + c.usd, 0).toFixed(3), "sellers", Object.keys(cp).length, "rangeFails", hata);
let eslesen = 0, eslesenUsd = 0;
for (const [to, o] of Object.entries(cp).sort((a, b) => b[1].n - a[1].n)) {
  const k = kat.get(to); if (k) { eslesen += o.n; eslesenUsd += o.usd; }
  const ornek = k ? k.slice(0, 3).map((r) => `${String(r.url).replace(/^https?:\/\//, "").slice(0, 60)} [${r.amt}] ${r.desc}`).join(" || ") : "(not in Bazaar)";
  console.log("TALEP seller", to.slice(0, 8), "n", o.n, "usd", o.usd.toFixed(4), "|", ornek);
}
console.log("TALEP matchedPayments", eslesen, "of", n, "matchedUsd", eslesenUsd.toFixed(3));
// 3) whole-catalog price distribution and category keywords
const kel = { search: /search|serp|google|bing/i, scrape: /scrap|extract|crawl|markdown|fetch/i, price: /price|quote|ohlc|market data|ticker/i, wallet: /wallet|balance|portfolio|holder/i, token: /token|rug|honeypot|contract|audit|security/i, news: /news|headline/i, weather: /weather/i, ai: /llm|gpt|image|generate|inference|summar/i, social: /twitter|x\.com|tweet|farcaster|reddit|social/i, finance: /stock|equity|forex|sec filing|earnings/i };
const say = {}, fiy = [];
for (const l of kat.values()) for (const r of l) { const a = Number(r.amt); if (a > 0) fiy.push(a / 1e6); for (const [k, re] of Object.entries(kel)) if (re.test(r.desc + " " + r.url)) say[k] = (say[k] || 0) + 1; }
fiy.sort((a, b) => a - b); const q = (p) => fiy[Math.floor(p * (fiy.length - 1))];
console.log("TALEP catalogCategories", JSON.stringify(say));
console.log("TALEP catalogPriceUSD p10/p50/p90", q(0.1), q(0.5), q(0.9), "n", fiy.length);
