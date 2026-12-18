// Read-only: USDC transfers in/out of our wallets over the last ~4 days on Base (eth_getLogs). Never signs.
const RPC = ["https://mainnet.base.org", "https://base.llamarpc.com", "https://base-rpc.publicnode.com"];
const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const T = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const C = { servis: "0x36FBcbB32E384F147919ffbAA918314D9b0C04B6", noterUsdc: "0x722CC9E982008e55612fB86E184B1730ec9a26Cc", kurucu: "0x0F3A5d0f1977c2b3863a6903eD18568C55700426" };
const rpc = async (m, p) => { for (const u of RPC) { try { const r = await (await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: m, params: p }) })).json(); if (r.result !== undefined) return r.result; } catch {} } throw new Error(m + " failed"); };
const pad = (a) => "0x" + a.slice(2).toLowerCase().padStart(64, "0");
const son = parseInt(await rpc("eth_blockNumber", []), 16), bas = son - 4 * 43200;
for (const [ad, a] of Object.entries(C)) {
  const bal = parseInt(await rpc("eth_call", [{ to: USDC, data: "0x70a08231" + pad(a).slice(2) }, "latest"]), 16) / 1e6;
  console.log("USDC_GIRIS", ad, a, "balance", bal);
  for (const [yon, topics] of [["IN", [T, null, pad(a)]], ["OUT", [T, pad(a)]]]) {
    for (let b = bas; b <= son; b += 9000) {
      let logs = [];
      try { logs = await rpc("eth_getLogs", [{ address: USDC, topics, fromBlock: "0x" + b.toString(16), toBlock: "0x" + Math.min(son, b + 8999).toString(16) }]); } catch (e) { console.log("USDC_GIRIS", ad, yon, "range-fail", b); continue; }
      for (const l of logs) {
        const blk = await rpc("eth_getBlockByNumber", [l.blockNumber, false]);
        console.log("USDC_GIRIS", ad, yon, new Date(parseInt(blk.timestamp, 16) * 1000).toISOString(), "from", "0x" + l.topics[1].slice(26), "to", "0x" + l.topics[2].slice(26), parseInt(l.data, 16) / 1e6, l.transactionHash);
      }
    }
  }
}
