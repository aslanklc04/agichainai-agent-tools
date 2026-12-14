// Salt okuma: kurucu cüzdanından son ~4 saatte çıkan AGI transferleri ve son işlemleri. İmza yok.
const RPC = ["https://base-rpc.publicnode.com", "https://mainnet.base.org", "https://base.drpc.org"];
const AGI = "0x77c444d787400be0DCE69626ef1234ce7E0CEE80", K = "0x0f3a5d0f1977c2b3863a6903eD18568C55700426".toLowerCase();
const T = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const cagir = async (m, p) => { for (const u of RPC) { try { const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: m, params: p }) }).then((x) => x.json()); if (r.result !== undefined) return r.result; } catch {} } return null; };
const son = parseInt(await cagir("eth_blockNumber", []), 16);
const kim = "0x" + K.slice(2).padStart(64, "0");
const out = [];
for (let b = son - 7200; b < son; b += 500) {
  const l = await cagir("eth_getLogs", [{ address: AGI, fromBlock: "0x" + b.toString(16), toBlock: "0x" + Math.min(b + 499, son).toString(16), topics: [T, kim] }]);
  if (l === null) { out.push({ err: b }); continue; }
  for (const x of l) out.push({ block: parseInt(x.blockNumber, 16), tx: x.transactionHash, to: "0x" + x.topics[2].slice(26), agi: (BigInt(x.data) / 10n ** 18n).toString() });
}
for (const o of out) if (o.to) { const c = await cagir("eth_getCode", [o.to, "latest"]); o.toIsContract = !!c && c !== "0x"; const r = await cagir("eth_getTransactionByHash", [o.tx]); o.txTo = r?.to; o.input = r?.input?.slice(0, 10); }
console.log("AGICIKIS " + JSON.stringify({ son, out }));
