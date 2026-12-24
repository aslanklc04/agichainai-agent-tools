// Daily read-only health check of every live AGIChainAI product.
// Runs in GitHub Actions (workflow "Live check"); writes checks/<date>.md and checks/<date>.json.
// Read-only: HTTP GETs, free lite calls and eth_call / eth_getLogs. It never signs or pays anything.
import { writeFileSync, mkdirSync } from "node:fs";

const W = "https://agichainai-notary.aslanklc04.workers.dev";
const SITE = "https://agichainai.com";
const AGI = "0x77c444d787400be0dce69626ef1234ce7e0cee80";
const USDC = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const WETH = "0x4200000000000000000000000000000000000006";
const BOND = "0x19fcb6079a1bce3dad685ed26a0ac71b09d40b37";
const BOND_BLOCK = 67327941;
const FOUNDER = "0x0f3a5d0f1977c2b3863a6903ed18568c55700426";
const SERVICE = "0x36fbcbb32e384f147919ffbaa918314d9b0c04b6";
const HEDIYE = "0x755b6954d846bd5fa89648bbfbea7864a024824a"; // optional AGI gift contract (wrangler.toml HEDIYE_ADDRESS)
const POOLS = {
  "Own DEX AGI/ETH (V2)": { a: "0x8c9d076B9c682B98De8a46ba8fcDAFFd91615CA1", q: WETH, qd: 18, qs: "WETH", v: 2 },
  "Uniswap V3 1% AGI/WETH": { a: "0xa371ae64fff03f16b22b0ebff4a620e0339e59ab", q: WETH, qd: 18, qs: "WETH", v: 3 },
  "Uniswap V3 1% AGI/USDC": { a: "0x56c19a18b6a1130a2798500b030408fd70a64350", q: USDC, qd: 6, qs: "USDC", v: 3 },
  "Aerodrome CL AGI/WETH": { a: "0x5176d04B0A9C79767AE4cCEE4989598E31b65DE0", q: WETH, qd: 18, qs: "WETH", v: 3 },
  "Aerodrome CL AGI/USDC": { a: "0x9d3b3975C7d89ae7Fd993A64D13E184bCdac5456", q: USDC, qd: 6, qs: "USDC", v: 3 },
};
const T = {
  TalepAcildi: "0x70d2be15938776ecb008bfe033fe8d09c8c95f1062f9103632f1a359750170db",
  TalepOdendi: "0x25e5fce0f1ac9e124cb3dc9d5c06c762d66a10bbce048dded7ffb73e360b69d0",
  TalepReddedildi: "0x03ef0bc1aa5b3bb6212f469ed3fa0239b740f8892c35a7c4d259497616de541b",
  CekmeDuyuruldu: "0xf255688b3bf5f6f4c36bf613c11b7b2965b334cd631a96bea9eb5459b36af807",
  Cekildi: "0xc71a486da8135cad73771f8566119dc1fb9eeafc2ecc6c6e9ab2220ee1931b5c",
  Yatirildi: "0xc6bb211d71ac8d4354b5171b22200c07b63dca7d005fa0e1cf1bf6ea2e6b3225",
  SwapV3: "0xc42079f94a6350d7e6235f29174924f928cc2ac818eb64fed8004e115fbcca67",
  SwapV2: "0xd78ad95fa46c994b6551d0da85fc275fe613ce37657fb8d5e3d130840159d822",
  Transfer: "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
};
const RPC = ["https://base-rpc.publicnode.com", "https://1rpc.io/base", "https://mainnet.base.org"];

const out = { at: new Date().toISOString(), http: {}, chain: {}, listings: {}, problems: [] };
const sorun = (s) => out.problems.push(s);

async function get(url, opt = {}) {
  const t0 = Date.now();
  try {
    const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(20000), headers: { "user-agent": "agichainai-live-check", ...(opt.headers || {}) } });
    const text = await r.text();
    let body = text; try { body = JSON.parse(text); } catch {}
    return { status: r.status, ms: Date.now() - t0, body, len: text.length };
  } catch (e) { return { status: 0, ms: Date.now() - t0, error: String(e.message || e) }; }
}

let rpcI = 0;
async function rpc(method, params) {
  for (let k = 0; k < RPC.length * 2; k++) {
    const u = RPC[(rpcI + k) % RPC.length];
    const r = await get(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
    if (r.status === 200 && r.body && r.body.result !== undefined) { rpcI = (rpcI + k) % RPC.length; return r.body.result; }
  }
  throw new Error(`rpc ${method} failed`);
}
const pad = (a) => a.toLowerCase().replace("0x", "").padStart(64, "0");
const call = (to, data) => rpc("eth_call", [{ to, data }, "latest"]);
const bal = async (tok, who) => BigInt(await call(tok, "0x70a08231" + pad(who)));
const fmt = (v, d, p = 4) => (Number(v) / 10 ** d).toLocaleString("en-US", { maximumFractionDigits: p });

async function logs(address, topics, from, to, step = 9000) {
  const all = [];
  for (let b = from; b <= to; b += step + 1) {
    const e = Math.min(b + step, to);
    all.push(...(await rpc("eth_getLogs", [{ ...(address ? { address } : {}), topics, fromBlock: "0x" + b.toString(16), toBlock: "0x" + e.toString(16) }])));
  }
  return all;
}

// 1) Worker and site over HTTP
const httpChecks = {
  "worker /status": W + "/status",
  "worker /verdicts/stats": W + "/verdicts/stats",
  "worker /openapi.json": W + "/openapi.json",
  "worker /llms.txt": W + "/llms.txt",
  "worker /registry": W + "/registry",
  "worker POST /borrow/alerts (empty body → 400)": [W + "/borrow/alerts", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }],
  "worker POST /tx-check/lite": [W + "/tx-check/lite", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ from: FOUNDER, to: AGI }) }],
  "worker POST /tx-check (402 probe)": [W + "/tx-check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ from: FOUNDER, to: AGI }) }],
  "worker /token-check/lite (AGI)": W + "/token-check/lite?token=" + AGI,
  "worker /route": W + "/route",
  "worker /gift": W + "/gift",
  "worker /x402/catalog": W + "/x402/catalog",
  "worker /route/selftest": W + "/route/selftest",
  "worker /x402/supported": W + "/x402/supported",
  "worker /x402/agi-test (402 probe)": W + "/x402/agi-test",
  "worker POST /compress (402 probe)": [W + "/compress", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ content: "live check" }) }],
  "worker POST /route/token-price (402 probe)": [W + "/route/token-price", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ input: { symbol: "ETH" } }) }],
  "site /": SITE + "/",
  "site /borrow/": SITE + "/borrow/",
  "site /exchange/": SITE + "/exchange/",
  "site /bond/": SITE + "/bond/",
  "site /exchange/uniswap.html": SITE + "/exchange/uniswap.html",
  "site /exchange/aerodrome.html": SITE + "/exchange/aerodrome.html",
  "site /sitemap.xml": SITE + "/sitemap.xml",
  "site /exchange/config.js": SITE + "/exchange/config.js",
};
for (const [k, u] of Object.entries(httpChecks)) {
  const r = Array.isArray(u) ? await get(u[0], u[1]) : await get(u);
  out.http[k] = { status: r.status, ms: r.ms, len: r.len, error: r.error };
  if (k.startsWith("worker /status")) out.http[k].body = r.body;
  if (k.startsWith("worker /verdicts/stats")) out.http[k].body = r.body;
  if (k === "worker /x402/catalog") out.http[k].body = r.body;
  if (k === "worker /gift") { out.http[k].body = r.body; if (r.status === 200 && r.body?.optional !== true) sorun("/gift: the gift must stay optional (optional !== true)"); }
  if (k.startsWith("worker /token-check/lite")) out.http[k].body = r.body;
  if (k.startsWith("worker /x402/supported")) out.http[k].body = r.body;
  if (k.startsWith("worker /x402/agi-test")) out.http[k].body = typeof r.body === "string" ? r.body.slice(0, 800) : JSON.stringify(r.body).slice(0, 800);
  if (k.startsWith("worker POST /compress")) { out.http[k].body = typeof r.body === "string" ? r.body.slice(0, 600) : JSON.stringify(r.body).slice(0, 600); out.http[k].amount = r.body?.accepts?.[0]?.amount; out.http[k].freeDaily = r.body?.holderAccess?.dailyLimit; out.http[k].bazaar = !!r.body?.extensions?.bazaar; }
  if (k.startsWith("worker /route")) out.http[k].body = typeof r.body === "string" ? r.body.slice(0, 1500) : JSON.stringify(r.body).slice(0, 1500);
  if (k.includes("/borrow/alerts") || k.includes("/tx-check")) out.http[k].body = String(typeof r.body === "string" ? r.body : JSON.stringify(r.body ?? null)).slice(0, 300);
  if (k.startsWith("worker /openapi.json") && r.body?.paths) out.http[k].body = { version: r.body.info?.version, paths: Object.keys(r.body.paths).length };
  if (k.startsWith("worker /llms.txt") && typeof r.body === "string") out.http[k].mentionsBond = /VerdictBond|guarantee/i.test(r.body);
  if (k.startsWith("site /bond/") && typeof r.body === "string") out.http[k].hasAddress = r.body.toLowerCase().includes(BOND);
  if (k.startsWith("site /borrow/") && typeof r.body === "string") out.http[k].riskText = { fee2: /2\s?%/.test(r.body), liquidation: /liquidat|tasfiye/i.test(r.body), ltv70: /70\s?%/.test(r.body) };
  if (k.startsWith("site /sitemap.xml") && typeof r.body === "string") out.http[k].urls = (r.body.match(/<loc>/g) || []).length;
  const ok = k.includes("402 probe") ? r.status === 402 : k.includes("→ 400") ? r.status === 400 : (k.includes("/lite") ? [200, 429].includes(r.status) : r.status === 200);
  if (!ok) sorun(`${k}: HTTP ${r.status}${r.error ? " " + r.error : ""}`);
}

// 1b) Products added in Worker 1.17-1.20: agent record, Solana check, guarded swaps (Base + Solana), borrow quote/health.
// Read-only: free endpoints; the swaps only return UNSIGNED transactions (nothing is signed or sent).
{
  const AERO = "0x940181a94A35A4569E4529A3CDfB74e38FD98631";
  const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
  const SOL_FOUNDER = "3fpwFvRoLzH444VYHUPEcEjzHXY19CgRzSGyXTAyVW9C";
  let rug = null;
  try { rug = (await import("node:fs")).readFileSync("hafiza/rugler.jsonl", "utf8").trim().split("\n").map((x) => JSON.parse(x)).filter((x) => x.tur === "uniswap-v2").pop()?.token || null; } catch {}
  const yeni = {
    "worker /agent-check/lite": [W + "/agent-check/lite?q=agichainai.com", (b) => b?.verdict ? null : "no verdict"],
    "worker /agent-check (402 probe)": [W + "/agent-check?q=agichainai.com", (b) => (JSON.stringify(b || "").includes("solana") ? null : "402 without a Solana payment option"), 402],
    "worker /sol/token-check/lite (BONK)": [W + "/sol/token-check/lite?mint=" + BONK, (b) => (b?.verdict && b.verdict !== "DANGER" ? null : "BONK verdict " + b?.verdict)],
    "worker /swap/guarded (AERO buy → ALLOW)": [W + `/swap/guarded?token=${AERO}&side=buy&amount=10000000000000000&taker=${FOUNDER}`, (b) => (/^ALLOW/.test(b?.decision || "") && b?.transaction ? null : "decision " + b?.decision + (b?.error ? " " + b.error : ""))],
    "worker /swap/guarded (USDC buy → ALLOW)": [W + `/swap/guarded?token=${AERO}&side=buy&with=USDC&amount=10000000&taker=${FOUNDER}`, (b) => (/^ALLOW/.test(b?.decision || "") ? null : "decision " + b?.decision + (b?.error ? " " + b.error : ""))],
    ...(rug ? { "worker /swap/guarded (memory rug → BLOCK)": [W + `/swap/guarded?token=${rug}&side=buy&amount=10000000000000000&taker=${FOUNDER}`, (b) => (b?.decision === "BLOCK" && !b?.transaction ? null : "decision " + b?.decision)] } : {}),
    "worker /sol/swap/guarded (BONK buy → ALLOW)": [W + `/sol/swap/guarded?mint=${BONK}&side=buy&with=SOL&amount=10000000&taker=${SOL_FOUNDER}`, (b) => (/^ALLOW/.test(b?.decision || "") ? null : "decision " + b?.decision + (b?.error ? " " + b.error : ""))],
    "worker /borrow/quote": [W + "/borrow/quote?collateral=0.5", (b) => (b && !b.error ? null : "error " + b?.error)],
    "worker /borrow/health": [W + "/borrow/health?address=" + FOUNDER, (b) => (b && !b.error ? null : "error " + b?.error)],
  };
  for (const [k, [u, kontrol, beklenen = 200]] of Object.entries(yeni)) {
    const r = await get(u);
    const b = typeof r.body === "object" ? r.body : null;
    const ozet = b ? { decision: b.decision, verdict: b.verdict, fee: b.fee ? { bps: b.fee.bps, paidIn: b.fee.paidIn } : undefined, route: b.quote?.route, amountInUsd: b.quote?.amountInUsd ?? b.quote?.usdValue, error: b.error } : String(r.body || "").slice(0, 200);
    out.http[k] = { status: r.status, ms: r.ms, len: r.len, error: r.error, body: ozet };
    if (r.status === 429) continue; // daily IP limit on a shared runner is not a product failure
    if (r.status !== beklenen) { sorun(`${k}: HTTP ${r.status}${b?.error ? " " + String(b.error).slice(0, 120) : ""}`); continue; }
    const hata = kontrol(b); if (hata) sorun(`${k}: ${hata}`);
  }
  const ver = out.http["worker /status"]?.body?.version;
  out.http["worker /status"].expectedMin = "1.20.0";
  if (ver && ver.localeCompare("1.20.0", undefined, { numeric: true }) < 0) sorun(`worker version ${ver} is older than 1.20.0`);
}

// 2) Chain
try {
  const head = Number(await rpc("eth_blockNumber", []));
  // Base block time is measured, not assumed (it was ~2 s; windows below are in real hours).
  const zamanDamgasi = async (b) => Number((await rpc("eth_getBlockByNumber", ["0x" + b.toString(16), false])).timestamp);
  const blokSn = (await zamanDamgasi(head) - await zamanDamgasi(head - 100000)) / 100000;
  const GUN = Math.round(86400 / blokSn);
  out.chain.blockTimeSec = Number(blokSn.toFixed(3)); out.chain.blocksPerDay = GUN;
  out.chain.block = head;
  const bondAgi = await bal(AGI, BOND);
  out.chain.bond = { agi: fmt(bondAgi, 18, 0) };
  const bekleyen = BigInt(await call(BOND, "0x22aa8e7c"));
  const zaman = Number(BigInt(await call(BOND, "0x8a695a80")));
  out.chain.bond.pendingWithdraw = fmt(bekleyen, 18, 0);
  out.chain.bond.withdrawAt = zaman ? new Date(zaman * 1000).toISOString() : null;
  if (bekleyen > 0n) sorun(`VerdictBond: withdrawal announced (${fmt(bekleyen, 18, 0)} AGI, at ${out.chain.bond.withdrawAt})`);
  const ev = await logs(BOND, [], BOND_BLOCK, head);
  const say = {};
  const ad = Object.fromEntries(Object.entries(T).map(([k, v]) => [v, k]));
  for (const l of ev) { const n = ad[l.topics[0]] || l.topics[0]; say[n] = (say[n] || 0) + 1; }
  out.chain.bond.events = say;
  const acik = new Set(ev.filter((l) => l.topics[0] === T.TalepAcildi).map((l) => l.topics[1]));
  for (const l of ev) if ([T.TalepOdendi, T.TalepReddedildi].includes(l.topics[0])) acik.delete(l.topics[1]);
  out.chain.bond.openClaims = [...acik];
  out.chain.bond.claimTx = ev.filter((l) => l.topics[0] === T.TalepAcildi).map((l) => ({ makbuz: l.topics[1], tx: l.transactionHash, block: Number(l.blockNumber) }));
  if (acik.size) sorun(`VerdictBond: ${acik.size} OPEN CLAIM(S): ${[...acik].join(", ")}`);

  const eth = BigInt(await rpc("eth_getBalance", [FOUNDER, "latest"]));
  out.chain.founder = { eth: fmt(eth, 18, 6), usdc: fmt(await bal(USDC, FOUNDER), 6, 2), agi: fmt(await bal(AGI, FOUNDER), 18, 0) };
  // incoming USDC to founder in the last ~2 days (borrow fees, any revenue)
  const gun2 = 2 * GUN;
  const gelen = await logs(USDC, [T.Transfer, null, "0x" + pad(FOUNDER)], head - gun2, head);
  // Since 1.31.0 customer x402 payments land here too: write counts and amounts only, never the sender or tx hash.
  out.chain.founder.usdcIn48h = { count: gelen.length, usdc: Number(gelen.reduce((t, l) => t + Number(BigInt(l.data)) / 1e6, 0).toFixed(6)), senders: new Set(gelen.map((l) => l.topics[1])).size };
  // Guarded-swap fee income: Velora sends the fee directly (isDirectFeeTransfer) from Augustus v6.2 in the token the agent
  // receives. ERC-20 fees: Transfer logs with from = Augustus and to = founder, any token (address + topic filtered scan; some public RPCs
  // refuse it, so several are tried in 1,000-block steps). ETH fees are internal transfers with no log and are NOT counted.
  // (Blockscout's API answers Actions runners with a Cloudflare challenge, so it is not used.)
  {
    const AUGUSTUS = "0x6a000f20005980200259b80c5102003040001068";
    const ucret = { transfers: 0, byToken: {}, window: "7d", note: "Listed ERC-20 tokens only; ETH fee transfers are internal and not logged (compare founder ETH balance day to day)" };
    const konu = [T.Transfer, "0x" + pad(AUGUSTUS), "0x" + pad(FOUNDER)];
    // Public RPCs require an address filter: the swap's base assets (sells and with=… buys) plus tokens the agent bought,
    // as far as we list them. A fee paid in an unlisted bought token is missed (limitation, stated in the output).
    const UCRET_TOKENLARI = [USDC, WETH, "0xfde4c96c8593536e31f229ea8f37b2ada2699bb2", "0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf", "0x940181a94a35a4569e4529a3cdfb74e38fd98631", AGI];
    ucret.tokensScanned = "USDC, WETH, USDT, cbBTC, AERO, AGI";
    // 23 Dec: the old loop sent ~3,000 requests of 1,000 blocks to one RPC at a time and was rate-limited every day.
    // Same address + topic filter through logs() (9,000-block steps, rotating over RPC like every other scan here).
    try {
      const bulunan = await logs(UCRET_TOKENLARI, konu, head - 7 * GUN, head);
      for (const l of bulunan) { const t = l.address.toLowerCase(); ucret.byToken[t] = ucret.byToken[t] || { count: 0, raw: "0" }; ucret.byToken[t].count++; ucret.byToken[t].raw = (BigInt(ucret.byToken[t].raw) + BigInt(l.data)).toString(); }
      ucret.transfers = bulunan.length; ucret.rpc = "rotating";
    } catch (e) { ucret.tried = [String(e.message).slice(0, 90)]; }
    if (!ucret.rpc) ucret.error = "the 7-day fee log scan failed";
    out.chain.founder.veloraFees7d = ucret;
  }
  // Service wallet: USDC received in the last ~2 days, by class only (customer addresses and tx hashes are never written here).
  // founder = the founder wallet; founderFunded = a wallet that got USDC from the founder in the last ~7 days (operator test);
  // external = everything else (candidate revenue; still check it by hand before calling it a customer).
  const sGelen = await logs(USDC, [T.Transfer, null, "0x" + pad(SERVICE)], head - gun2, head);
  const fonlanan = new Set((await logs(USDC, [T.Transfer, "0x" + pad(FOUNDER)], head - 7 * GUN, head)).map((l) => "0x" + l.topics[2].slice(26)));
  const sinif = {};
  for (const l of sGelen) {
    const from = "0x" + l.topics[1].slice(26);
    const c = from === FOUNDER ? "founder" : fonlanan.has(from) ? "founderFunded" : "external";
    sinif[c] = sinif[c] || { count: 0, usdc: 0, payers: new Set() };
    sinif[c].count++; sinif[c].usdc += Number(BigInt(l.data)) / 1e6; sinif[c].payers.add(from);
  }
  out.chain.service = { usdc: fmt(await bal(USDC, SERVICE), 6, 4), usdcIn48h: Object.fromEntries(Object.entries(sinif).map(([k, v]) => [k, { count: v.count, usdc: Number(v.usdc.toFixed(6)), wallets: v.payers.size }])) };
  // Repeat payers over 14 days, anonymised: labels P1, P2… by first payment; no address or tx hash is written.
  // Each payment is listed with its UTC day and amount so it can be matched with /funnel "paid" by day.
  try {
    const g14 = await logs(USDC, [T.Transfer, null, "0x" + pad(SERVICE)], head - 14 * GUN, head);
    const fon14 = new Set((await logs(USDC, [T.Transfer, "0x" + pad(FOUNDER)], head - 21 * GUN, head)).map((l) => "0x" + l.topics[2].slice(26)));
    const ts = new Map(); const blokGun = async (b) => { if (!ts.has(b)) ts.set(b, new Date(Number((await rpc("eth_getBlockByNumber", ["0x" + b.toString(16), false])).timestamp) * 1000).toISOString().slice(0, 10)); return ts.get(b); };
    const kim = new Map(); const odemeler = [];
    for (const l of g14) {
      const from = "0x" + l.topics[1].slice(26);
      if (from === FOUNDER || fon14.has(from)) continue;
      if (!kim.has(from)) kim.set(from, "P" + (kim.size + 1));
      odemeler.push({ payer: kim.get(from), day: await blokGun(Number(l.blockNumber)), usdc: Number(BigInt(l.data)) / 1e6 });
    }
    const ozet = {};
    for (const o of odemeler) { const x = (ozet[o.payer] = ozet[o.payer] || { payments: 0, usdc: 0, days: new Set() }); x.payments++; x.usdc += o.usdc; x.days.add(o.day); }
    out.chain.service.external14d = { payments: odemeler, payers: Object.fromEntries(Object.entries(ozet).map(([k, v]) => [k, { payments: v.payments, usdc: Number(v.usdc.toFixed(6)), days: [...v.days] }])), repeatPayers: Object.values(ozet).filter((v) => v.days.size > 1).length };
  } catch (e) { out.chain.service.external14d = "error: " + String(e.message).slice(0, 80); }

  // Since 1.31.0 (23 Dec) most Base x402 payments go straight to the founder wallet (wrangler.toml PAY_TO), so the
  // service-wallet scan above no longer sees them. Same rules: labels and amounts only, no address or tx hash written;
  // own wallets, the service wallet and wallets the founder funded in the last ~21 days are left out.
  // usdc <= 1 is kept apart as "x402-sized"; a bigger transfer is more likely a deposit than a tool payment.
  try {
    const OWN = new Set([FOUNDER, SERVICE, "0xd92c9311941e486a1ce7ef7f33e5eb6ae67159d7", "0x3fdf54a1d7379ab484afdc1fb3574f67bcc7caad", "0xb4d2dba940336b131a067c4093b1e7bc845106cd"]);
    const fon21 = new Set((await logs(USDC, [T.Transfer, "0x" + pad(FOUNDER)], head - 21 * GUN, head)).map((l) => "0x" + l.topics[2].slice(26)));
    const gelen = await logs(USDC, [T.Transfer, null, "0x" + pad(FOUNDER)], head - 14 * GUN, head);
    const gunu = new Map(); const blokGun = async (b) => { if (!gunu.has(b)) gunu.set(b, new Date(Number((await rpc("eth_getBlockByNumber", ["0x" + b.toString(16), false])).timestamp) * 1000).toISOString().slice(0, 10)); return gunu.get(b); };
    const kim = new Map(); const odemeler = []; let own = 0, funded = 0;
    for (const l of gelen) {
      const from = "0x" + l.topics[1].slice(26);
      if (OWN.has(from)) { own++; continue; }
      if (fon21.has(from)) { funded++; continue; }
      if (!kim.has(from)) kim.set(from, "F" + (kim.size + 1));
      const usdc = Number(BigInt(l.data)) / 1e6;
      odemeler.push({ payer: kim.get(from), day: await blokGun(Number(l.blockNumber)), usdc, x402Sized: usdc <= 1 });
    }
    const gunler = {}; for (const o of odemeler) gunler[o.payer] = (gunler[o.payer] || new Set()).add(o.day);
    out.chain.founder.usdcIn14d = { fromOwnWallets: own, fromFounderFunded: funded, external: odemeler, externalPayers: kim.size, repeatPayers: Object.values(gunler).filter((s) => s.size > 1).length };
  } catch (e) { out.chain.founder.usdcIn14d = "error: " + String(e.message).slice(0, 80); }

  // Optional AGI gift contract: balance, remaining quota, paused, gifts sent in the last ~2 days.
  const hAgi = await bal(AGI, HEDIYE);
  const kalan = BigInt(await call(HEDIYE, "0x373bf6ba")), miktar = BigInt(await call(HEDIYE, "0x923aa50a")), durdu = BigInt(await call(HEDIYE, "0x389af6da"));
  const hOut = await logs(AGI, [T.Transfer, "0x" + pad(HEDIYE)], head - gun2, head);
  // Second gift contract deployed by mistake: the founder should take its AGI back (hediye-kur.html, section 4). "0" = done.
  out.chain.extraGiftAgi = fmt(await bal(AGI, "0x918d1c6f698c5612e9247725648fe4770a8c97be"), 18, 0);
  out.chain.gift = { agi: fmt(hAgi, 18, 0), remaining: kalan.toString(), amountAgi: fmt(miktar, 18, 0), paused: durdu !== 0n, sent48h: hOut.length };

  // pools: reserves and swaps in the last 24h
  out.chain.pools = {};
  for (const [n, p] of Object.entries(POOLS)) {
    const agi = await bal(AGI, p.a), q = await bal(p.q, p.a);
    const sw = await logs(p.a, [p.v === 2 ? T.SwapV2 : T.SwapV3], head - GUN, head);
    out.chain.pools[n] = { agi: fmt(agi, 18, 0), quote: `${fmt(q, p.qd, 6)} ${p.qs}`, swaps24h: sw.length };
  }
} catch (e) { sorun("chain: " + e.message); out.chain.error = String(e.message); }

// 3) Listings and distribution
const ds = await get("https://api.dexscreener.com/latest/dex/tokens/" + AGI);
out.listings.dexscreenerPairs = ds.status === 200 ? (ds.body?.pairs?.length || 0) : `HTTP ${ds.status}`;
const gt = await get("https://api.geckoterminal.com/api/v2/networks/base/tokens/" + AGI + "/pools", { headers: { accept: "application/json" } });
out.listings.geckoterminal = Array.isArray(gt.body?.data) ? gt.body.data.map((x) => ({ name: x.attributes?.name, reserveUsd: x.attributes?.reserve_in_usd, vol24h: x.attributes?.volume_usd?.h24 })) : `HTTP ${gt.status}`;
const npm = await get("https://registry.npmjs.org/agichainai-agent-tools/latest");
out.listings.npmVersion = npm.body?.version || `HTTP ${npm.status}`;
for (const p of ["last-week", "last-month"]) {
  const d = await get(`https://api.npmjs.org/downloads/point/${p}/agichainai-agent-tools`);
  out.listings["npm " + p] = d.body?.downloads ?? `HTTP ${d.status}`;
}
const mcp = await get("https://registry.modelcontextprotocol.io/v0/servers?search=agichainai");
out.listings.mcpRegistry = Array.isArray(mcp.body?.servers) ? mcp.body.servers.map((s) => `${s.server?.name || s.name} ${s.server?.version || s.version || ""}`) : `HTTP ${mcp.status}`;
// Coinbase Bazaar / Agentic.Market index: is any of our resources listed? payTo = our service wallet (already public on /status).
// Agentic.Market says resources are indexed when the CDP facilitator settles a payment on a Bazaar-enabled endpoint.
{
  const SW = out.http["worker /status"]?.body?.serviceWallet || "0x36FBcbB32E384F147919ffbAA918314D9b0C04B6";
  const CDP = "https://api.cdp.coinbase.com/platform/v2/x402/discovery";
  const lr = await get(`${CDP}/resources?type=http&payTo=${SW}&limit=100`);
  const items = lr.body?.items || lr.body?.resources || null;
  out.listings.bazaarByPayTo = Array.isArray(items) ? { count: items.length, resources: items.map((x) => x.resource?.url || x.resource || x.url).slice(0, 20) } : `HTTP ${lr.status} ${typeof lr.body === "string" ? lr.body.slice(0, 120) : JSON.stringify(lr.body).slice(0, 120)}`;
  const fiyat = (x) => { const a = (x.accepts || [])[0] || {}; const v = a.amount ?? a.maxAmountRequired; return v ? Number(v) / 1e6 : null; };
  out.listings.bazaarSearch = {};
  for (const q of ["pre-sign transaction check Base", "token security honeypot check", "transaction simulation before signing", "rug pull liquidity lock check", "notarize hash onchain", "Base gas price"]) {
    const sr = await get(`${CDP}/search?query=${encodeURIComponent(q)}&limit=20`);
    const si = sr.body?.items || sr.body?.resources || null;
    if (!Array.isArray(si)) { out.listings.bazaarSearch[q] = `HTTP ${sr.status}`; continue; }
    const rank = si.findIndex((x) => JSON.stringify(x).includes("agichainai"));
    const ours = rank >= 0 ? si[rank] : null;
    out.listings.bazaarSearch[q] = { results: si.length, ourRank: rank >= 0 ? rank + 1 : null, ours: ours ? { url: ours.resource?.url || ours.resource, lastUpdated: ours.lastUpdated, priceUsd: fiyat(ours), desc: String(ours.resource?.description || ours.description || ours.accepts?.[0]?.description || "").slice(0, 160) } : null, top: si.slice(0, 5).map((x) => ({ url: x.resource?.url || x.resource, priceUsd: fiyat(x), lastUpdated: x.lastUpdated })) };
  }
}
// Which of OUR resources appear anywhere in Bazaar search results (all results scanned, not only the first match).
{
  const CDP = "https://api.cdp.coinbase.com/platform/v2/x402/discovery";
  const seen = {};
  for (const q of ["delivery guaranteed web search", "delivery guaranteed web extract", "web page to markdown extract", "delivery guaranteed token price", "compress tool output context", "Base gas price", "token security check Base", "pre-sign transaction check Base", "notarize hash onchain", "AGIChainAI", "AGIChainAI Base Data", "Base gas fees EIP-1559", "USD price of a Base ERC-20 token", "ETH and ERC-20 balances of a Base address", "pre-trade token safety honeypot Base"]) {
    const sr = await get(`${CDP}/search?query=${encodeURIComponent(q)}&limit=20`);
    const si = sr.body?.items || sr.body?.resources || [];
    if (!Array.isArray(si)) continue;
    si.forEach((x, i) => { const u = String(x.resource?.url || x.resource || x.url || ""); if (u.includes("agichainai")) { const yol = u.replace(/^https?:\/\/[^/]+/, ""); (seen[yol] = seen[yol] || []).push(`${q} #${i + 1}`); } });
  }
  out.listings.bazaarOurs = seen;
  // Everything Bazaar has for our payTo (search with a payTo filter; merchant listing endpoints tried in turn).
  const SWa = "0x36FBcbB32E384F147919ffbAA918314D9b0C04B6";
  const adaylar = {
    "search payTo base": `${CDP}/search?query=base&payTo=${SWa}&limit=20`,
    "search payTo agent": `${CDP}/search?query=agent&payTo=${SWa}&limit=20`,
    "search payTo AGIChainAI": `${CDP}/search?query=AGIChainAI&payTo=${SWa}&limit=20`,
    "merchant": `${CDP}/merchant?payTo=${SWa}&limit=100`,
    "merchants/{payTo}": `${CDP}/merchants/${SWa}/resources?limit=100`,
    "resources payTo (lower)": `${CDP}/resources?type=http&payTo=${SWa.toLowerCase()}&limit=100`,
  };
  out.listings.bazaarMerchant = {};
  for (const [ad, u] of Object.entries(adaylar)) {
    const r = await get(u);
    const it = r.body?.items || r.body?.resources || (Array.isArray(r.body) ? r.body : null);
    out.listings.bazaarMerchant[ad] = Array.isArray(it) ? { status: r.status, count: it.length, ours: it.map((x) => String(x.resource?.url || x.resource || x.url || "")).filter((u) => u.includes("agichainai")).map((u) => u.replace(/^https?:\/\/[^/]+/, "")) } : { status: r.status, body: (typeof r.body === "string" ? r.body : JSON.stringify(r.body || "")).slice(0, 160) };
  }
}
// Funnel counter (Worker 1.11.0+): daily aggregate lite / 402 / paid counts, own check separated. 404 = not deployed yet.
const fn = await get(W + "/funnel");
out.funnel = fn.status === 200 ? fn.body.days.slice(0, 3) : `HTTP ${fn.status}`;

// 4) Report
const gun = out.at.slice(0, 10);
mkdirSync("checks", { recursive: true });
writeFileSync(`checks/${gun}.json`, JSON.stringify(out, null, 2));
const L = [`# Live check ${out.at}`, "", out.problems.length ? "## PROBLEMS\n\n" + out.problems.map((p) => "- " + p).join("\n") : "## No problems found", "", "## HTTP", "", "| check | status | ms |", "|---|---|---|"];
for (const [k, v] of Object.entries(out.http)) L.push(`| ${k} | ${v.status}${v.error ? " " + v.error : ""} | ${v.ms} |`);
L.push("", "## Details", "", "```json", JSON.stringify({ http: Object.fromEntries(Object.entries(out.http).filter(([, v]) => Object.keys(v).length > 4)), chain: out.chain, listings: out.listings, funnel: out.funnel }, null, 2), "```");
writeFileSync(`checks/${gun}.md`, L.join("\n") + "\n");
console.log(L.slice(0, 8).join("\n"));
