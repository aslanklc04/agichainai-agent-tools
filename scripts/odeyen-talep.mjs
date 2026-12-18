// Read-only, aggregate-only: who pays our service wallet on Base, do they come back, and what do regularly paying
// x402 agents buy (payments joined with the public Coinbase Bazaar catalog). Payers are found on-chain at run time, so
// no customer address is stored in this repository, and none is printed (labels P1, P2...). No seller names are printed.
// Never signs, never pays, never contacts anyone.
const RPC = ["https://base-rpc.publicnode.com", "https://mainnet.base.org", "https://base.llamarpc.com"];
const T = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const USDC = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const SERVIS = "0x36fbcbb32e384f147919ffbaa918314d9b0c04b6";
const BIZ = new Set([SERVIS, "0x0f3a5d0f1977c2b3863a6903ed18568c55700426", "0x722cc9e982008e55612fb86e184b1730ec9a26cc"]);
const rpc = async (m, p) => { let s; for (const u of RPC) { try { const r = await (await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: m, params: p }) })).json(); if (r.result !== undefined) return r.result; s = JSON.stringify(r.error); } catch (e) { s = e.message; } } throw new Error(m + " " + s); };
const pad = (a) => "0x" + a.slice(2).toLowerCase().padStart(64, "0");
const log = (...a) => console.log("ODEYEN", ...a);
const N = parseInt(await rpc("eth_blockNumber", []), 16);
const ts = async (b) => parseInt((await rpc("eth_getBlockByNumber", ["0x" + b.toString(16), false])).timestamp, 16);
const tN = await ts(N), bps = 100000 / (tN - (await ts(N - 100000)));
const GUN = Math.round(86400 * bps);
const gunu = (blk) => new Date((tN - (N - blk) / bps) * 1000).toISOString().slice(0, 10);
log("blocksPerDay", GUN, "head", N, "at", new Date(tN * 1000).toISOString());
async function transferler(topics, gun) {
  const out = []; let hata = 0;
  for (let b = N - gun * GUN; b <= N; b += 9000) {
    try { out.push(...(await rpc("eth_getLogs", [{ address: USDC, topics, fromBlock: "0x" + b.toString(16), toBlock: "0x" + Math.min(N, b + 8999).toString(16) }]))); } catch { hata++; }
  }
  return { kayit: out.map((x) => ({ from: "0x" + x.topics[1].slice(26), to: "0x" + x.topics[2].slice(26), usd: parseInt(x.data, 16) / 1e6, gun: gunu(parseInt(x.blockNumber, 16)) })), hata };
}
// 1) Inbound USDC to the service wallet, last 7 days, by payer (own wallets excluded)
const gelen = await transferler([T, null, pad(SERVIS)], 7);
const odeyen = new Map();
for (const k of gelen.kayit) { if (BIZ.has(k.from)) continue; const o = odeyen.get(k.from) || { n: 0, usd: 0, gunler: {} }; o.n++; o.usd += k.usd; o.gunler[k.gun] = (o.gunler[k.gun] || 0) + 1; odeyen.set(k.from, o); }
const etiket = new Map([...odeyen.keys()].map((a, i) => [a, "P" + (i + 1)]));
log("serviceInbound7d external payers", odeyen.size, "rangeFails", gelen.hata);
for (const [a, o] of odeyen) log("payer", etiket.get(a), "payments", o.n, "usd", o.usd.toFixed(4), "byDay", JSON.stringify(o.gunler));
// 2) Bazaar catalog by payTo
const kat = new Map(); let toplam = 0;
for (let off = 0; off < 60000; off += 100) {
  let j; try { j = await (await fetch(`https://api.cdp.coinbase.com/platform/v2/x402/discovery/resources?limit=100&offset=${off}`)).json(); } catch { break; }
  const it = j.items || j.resources || []; if (!it.length) break; toplam += it.length;
  for (const r of it) for (const a of r.accepts || []) { const p = String(a.payTo || "").toLowerCase(); if (!p) continue; const l = kat.get(p) || []; l.push({ url: String(r.resource || ""), desc: String(a.description || r.metadata?.description || ""), amt: Number(a.maxAmountRequired || a.amount) / 1e6 }); kat.set(p, l); }
  if (it.length < 100) break;
}
log("bazaar resources", toplam, "payTos", kat.size, "ours", (kat.get(SERVIS) || []).length);
const KEL = { search: /search|serp/i, scrape: /scrap|extract|crawl|markdown|fetch|read/i, price: /price|quote|ohlc|ticker|fx|rate/i, wallet: /wallet|balance|portfolio|holder/i, tokenRisk: /rug|honeypot|risk|audit|security|verdict|trust|scam/i, gas: /gas|fee/i, news: /news|headline/i, weather: /weather|forecast|astronom/i, ai: /llm|chat|completion|image|generate|inference|summar|embed/i, social: /twitter|tweet|tiktok|farcaster|reddit|social/i, data: /company|registry|bank|sec|filing|law|holiday|postcode/i };
const kategori = (l) => { const s = {}; for (const r of l) for (const [k, re] of Object.entries(KEL)) if (re.test(r.desc + " " + r.url)) s[k] = 1; return Object.keys(s); };
const med = (a) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : null; };
const rank = (a) => { const s = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), r = []; s.forEach(([, i], k) => (r[i] = k)); return r; };
const spearman = (x, y) => { const rx = rank(x), ry = rank(y), n = x.length, mx = (n - 1) / 2; let a = 0, bx = 0, by = 0; for (let i = 0; i < n; i++) { a += (rx[i] - mx) * (ry[i] - mx); bx += (rx[i] - mx) ** 2; by += (ry[i] - mx) ** 2; } return a / Math.sqrt(bx * by); };
// 3) What each payer buys, last 7 days (aggregate)
const saticiSayac = new Map();
for (const [a] of odeyen) {
  const c = await transferler([T, pad(a)], 7);
  const s = new Map(), gunluk = {}, tutar = {};
  for (const k of c.kayit) { const o = s.get(k.to) || { n: 0, usd: 0 }; o.n++; o.usd += k.usd; s.set(k.to, o); gunluk[k.gun] = (gunluk[k.gun] || 0) + 1; const t = k.usd.toFixed(3); tutar[t] = (tutar[t] || 0) + 1; }
  const p = etiket.get(a);
  log(p, "out7d payments", c.kayit.length, "usd", c.kayit.reduce((x, k) => x + k.usd, 0).toFixed(3), "sellers", s.size, "rangeFails", c.hata, "byDay", JSON.stringify(gunluk));
  log(p, "amounts", JSON.stringify(Object.entries(tutar).sort((x, y) => y[1] - x[1]).slice(0, 8)));
  const sira = [...s.entries()].sort((x, y) => y[1].n - x[1].n);
  log(p, "ourRank", sira.findIndex(([t]) => t === SERVIS) + 1, "of", s.size, "ourPayments", s.get(SERVIS)?.n || 0);
  const kats = {}, xs = [], yR = [], yP = [], kova = {};
  for (const [t, o] of sira) {
    const l = kat.get(t); if (!l) continue;
    for (const k of kategori(l)) kats[k] = (kats[k] || 0) + o.n;
    xs.push(o.n); yR.push(l.length); yP.push(med(l.map((r) => r.amt)) ?? 0);
    const b = l.length === 1 ? "1" : l.length <= 5 ? "2-5" : l.length <= 20 ? "6-20" : ">20"; (kova[b] ||= []).push(o.n);
    if (o.n >= 10) saticiSayac.set(t, o.n);
  }
  log(p, "paymentsByCategory", JSON.stringify(Object.entries(kats).sort((x, y) => y[1] - x[1])));
  log(p, "spearman payments~listedResources", spearman(xs, yR).toFixed(2), "payments~medianPrice", spearman(xs, yP).toFixed(2), "n", xs.length);
  log(p, "medianPaymentsBySellerSize", JSON.stringify(Object.fromEntries(Object.entries(kova).map(([k, v]) => [k, { sellers: v.length, median: med(v), mean: +(v.reduce((x, y) => x + y, 0) / v.length).toFixed(1) }]))));
}
// 4) Other regular payers: one day of inbound payments at the 5 sellers our payers use most (aggregate counts only)
const tum = new Map();
for (const [t] of [...saticiSayac.entries()].sort((x, y) => y[1] - x[1]).slice(0, 5)) {
  const g = await transferler([T, null, pad(t)], 1);
  for (const k of g.kayit) tum.set(k.from, (tum.get(k.from) || 0) + 1);
}
const say = [...tum.values()];
log("top5 sellers 1d distinct payers", say.length, "payers >=10/day", say.filter((n) => n >= 10).length, "payers >=50/day", say.filter((n) => n >= 50).length, "payments", say.reduce((x, y) => x + y, 0));
