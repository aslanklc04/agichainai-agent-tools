// Kurucu ve hizmet cüzdanına son GUN günde gelen USDC ödemelerinin özeti (salt okuma).
// Gönderen adresi ve tx YAZILMAZ: yalnız zaman, tutar, alıcı türü, gönderen sınıfı ve davranış özeti.
const U = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", T = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const K = "0x0F3A5d0f1977c2b3863a6903eD18568C55700426".toLowerCase(), S = "0x36FBcbB32E384F147919ffbAA918314D9b0C04B6".toLowerCase(), GUN = Number(process.env.GUN || 2);
const RPC = ["https://mainnet.base.org", "https://base.drpc.org", "https://base-rpc.publicnode.com"], P = Number(process.env.PARCA || 1900), pad = (a) => "0x" + a.slice(2).padStart(64, "0"), h = (n) => "0x" + n.toString(16), n6 = (x) => Number(BigInt(x.data)) / 1e6;
async function c(m, p) { let s; for (let i = 0; i < 9; i++) { try { const r = await fetch(RPC[i % 3], { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: m, params: p }), signal: AbortSignal.timeout(20000) }), j = await r.json(); if (j.result !== undefined && j.result !== null) return j.result; s = JSON.stringify(j.error); } catch (e) { s = e.message; } await new Promise((r) => setTimeout(r, 700)); } throw new Error(m + " " + String(s).slice(0, 160)); }
const son = parseInt(await c("eth_blockNumber", []), 16), bas = son - GUN * 43200;
const tara = async (t, from) => { const A = []; let hata = 0; for (let b = son; b > from; b -= P) { try { A.push(...await c("eth_getLogs", [{ address: U, topics: t, fromBlock: h(Math.max(from, b - P + 1)), toBlock: h(b) }])); } catch { hata++; } } return { A, hata }; };
{ const k = await c("eth_getLogs", [{ address: U, topics: [T, null, pad(K)], fromBlock: h(74481565 - 1000), toBlock: h(74481565 + 899) }]); console.log("DENETIM bilinen eski ödeme bulundu mu:", k.length > 0, k.length); }
let okunamayan = 0; const gelen = [];
for (const [ad, a] of [["kurucu", K], ["hizmet", S]]) { const o = await tara([T, null, pad(a)], bas); okunamayan += o.hata; for (const y of o.A) gelen.push({ ad, y }); }
console.log("GELEN son", GUN, "gün:", gelen.length, "transfer | okunamayan parça", okunamayan);
const gonderenler = new Map(); let i = 0;
for (const { ad, y } of gelen.sort((a, b) => parseInt(a.y.blockNumber, 16) - parseInt(b.y.blockNumber, 16))) {
  const g = "0x" + y.topics[1].slice(26), bl = await c("eth_getBlockByNumber", [y.blockNumber, false]), tx = await c("eth_getTransactionByHash", [y.transactionHash]);
  if (!gonderenler.has(g)) gonderenler.set(g, "G" + ++i);
  const sinif = g === K ? "kurucu" : g === S ? "hizmet" : "dış " + gonderenler.get(g), kod = (await c("eth_getCode", [g, "latest"])).slice(0, 8), nonce = parseInt(await c("eth_getTransactionCount", [g, "latest"]), 16);
  console.log("ÖDEME", new Date(parseInt(bl.timestamp, 16) * 1000).toISOString(), "$" + n6(y), "→", ad, "| gönderen", sinif, "| kod", kod === "0x" ? "yok(EOA)" : kod, "| nonce", nonce, "| yöntem", tx.input.slice(0, 10), "| tx'i gönderen ödeyen mi", tx.from.toLowerCase() === g);
}
for (const [g, e] of gonderenler) { if (g === K || g === S) continue; const o = await tara([T, pad(g)], bas), al = new Set(o.A.map((y) => y.topics[2])); const t = o.A.map(n6); console.log("GÖNDEREN", e, "| son", GUN, "günde USDC çıkışı", o.A.length, "| ayrı alıcı", al.size, "| toplam $" + t.reduce((a, b) => a + b, 0).toFixed(4), "| kurucudan/hizmetten para aldı mı", (await tara([T, null, pad(g)], bas)).A.some((y) => [K, S].includes("0x" + y.topics[1].slice(26)))); }
