// Read-only profile of a paying wallet via eth_getLogs (USDC + any ERC-20 Transfer), last ~45 days. Never signs.
const A = "0xeda6e1203f26d0e68a0d57c10317ae03a093d776", REL = "0x68a96f41ff1e9f2e7b591a931a4ad224e7c07863";
const RPC = ["https://base-rpc.publicnode.com", "https://mainnet.base.org", "https://base.llamarpc.com", "https://base.drpc.org"];
const T = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const USDC = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const rpc = async (m, p) => { let son; for (const u of RPC) { try { const r = await (await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: m, params: p }) })).json(); if (r.result !== undefined) return r.result; son = JSON.stringify(r.error); } catch (e) { son = e.message; } } throw new Error(m + " " + son); };
const pad = (a) => "0x" + a.slice(2).toLowerCase().padStart(64, "0");
const tip = await rpc("eth_blockNumber", []), N = parseInt(tip, 16), ADIM = 9000, GUN = 45;
console.log("AJAN relayer nonce", parseInt(await rpc("eth_getTransactionCount", [REL, "latest"]), 16), "payer nonce", parseInt(await rpc("eth_getTransactionCount", [A, "latest"]), 16), "payer ETH", parseInt(await rpc("eth_getBalance", [A, "latest"]), 16) / 1e18);
const kayit = []; let hata = 0;
for (const [yon, topics] of [["IN", [T, null, pad(A)]], ["OUT", [T, pad(A)]]]) {
  for (let b = N - GUN * 43200; b <= N; b += ADIM) {
    try { const l = await rpc("eth_getLogs", [{ address: USDC, topics, fromBlock: "0x" + b.toString(16), toBlock: "0x" + Math.min(N, b + ADIM - 1).toString(16) }]); for (const x of l) kayit.push({ yon, blok: parseInt(x.blockNumber, 16), token: x.address.toLowerCase(), karsi: "0x" + (yon === "IN" ? x.topics[1] : x.topics[2]).slice(26), deger: x.data && x.data !== "0x" ? parseInt(x.data.slice(0, 66), 16) : 0, tx: x.transactionHash }); } catch (e) { if (!hata) console.log("AJAN firstFail", String(e.message).slice(0, 200)); hata++; }
  }
}
console.log("AJAN logs", kayit.length, "rangeFails", hata, "windowDays", GUN);
const ts = async (blk) => new Date(parseInt((await rpc("eth_getBlockByNumber", ["0x" + blk.toString(16), false])).timestamp, 16) * 1000).toISOString();
const grup = {};
for (const k of kayit) { const g = k.yon + " " + k.karsi + " " + (k.token === USDC ? "USDC" : k.token); (grup[g] ||= { n: 0, sum: 0, ilkB: k.blok, sonB: k.blok }); grup[g].n++; grup[g].sum += k.token === USDC ? k.deger / 1e6 : 0; grup[g].ilkB = Math.min(grup[g].ilkB, k.blok); grup[g].sonB = Math.max(grup[g].sonB, k.blok); }
const sirali = Object.entries(grup).sort((a, b) => b[1].n - a[1].n);
for (const [g, o] of sirali.slice(0, 40)) console.log("AJAN cp", g, JSON.stringify({ n: o.n, usdc: +o.sum.toFixed(6), ilk: await ts(o.ilkB), son: await ts(o.sonB) }));
const gun = {}; for (const k of kayit) { const d = Math.floor((N - k.blok) / 43200); gun[d] = (gun[d] || 0) + 1; }
console.log("AJAN perDayAgo", JSON.stringify(gun));
const cikis = kayit.filter((k) => k.yon === "OUT" && k.token === USDC).map((k) => k.deger / 1e6), fiy = {}; for (const v of cikis) fiy[v] = (fiy[v] || 0) + 1;
console.log("AJAN outAmounts", JSON.stringify(Object.entries(fiy).sort((a, b) => b[1] - a[1]).slice(0, 15)));
