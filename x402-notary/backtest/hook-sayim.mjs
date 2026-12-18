// V4 hook nüfus sayımı (salt okuma): son günlerde her hook ile açılan ETH/WETH çiftli havuz sayısı + hafızadaki
// kanıtlı rug sayısı → hafiza/hooklar-sayim.json. Worker ve geri testler "launchpad hook" kararını buna dayandırır
// (≥30 havuz ve rug oranı ≤%2). Kullanım: node backtest/hook-sayim.mjs [basGun=30] [sonGun=8]
import { keccak256, toHex, decodeAbiParameters } from "viem";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const RPC = (process.env.RPC_URLS || "https://base-rpc.publicnode.com,https://base.llamarpc.com,https://1rpc.io/base,https://mainnet.base.org").split(",");
const PM = "0x498581ff718922c3f8e6a244956af099b2652b2b", WETH = "0x4200000000000000000000000000000000000006", SIFIR = "0x0000000000000000000000000000000000000000";
const INIT = keccak256(toHex("Initialize(bytes32,address,address,uint24,int24,address,uint160,int24)"));
const GUN = 43200n, hx = (b) => "0x" + b.toString(16), bekle = (ms) => new Promise((r) => setTimeout(r, ms));
let rpcI = 0;
async function ham(method, params) {
  let son;
  for (let k = 0; k < RPC.length * 3; k++) {
    const u = RPC[(rpcI + k) % RPC.length];
    try { const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(25000) }); const j = await r.json().catch(() => null); if (j && j.result !== undefined) { rpcI = (rpcI + k) % RPC.length; return j.result; } son = new Error(JSON.stringify(j && j.error)); } catch (e) { son = e; }
    await bekle(300 * (k + 1));
  }
  throw son;
}
const [basGun, sonGun] = [Number(process.argv[2] || 30), Number(process.argv[3] || 8)];
const simdi = BigInt(await ham("eth_blockNumber", []));
const bas = simdi - BigInt(basGun) * GUN, son = simdi - BigInt(sonGun) * GUN;
const sayim = {};
for (let a = bas; a <= son; a += 2000n) {
  let b = a + 1999n; if (b > son) b = son;
  const ls = await ham("eth_getLogs", [{ address: PM, topics: [INIT], fromBlock: hx(a), toBlock: hx(b) }]);
  for (const l of ls) {
    const c0 = ("0x" + l.topics[2].slice(26)).toLowerCase(), c1 = ("0x" + l.topics[3].slice(26)).toLowerCase();
    if (!(c0 === SIFIR || c0 === WETH || c1 === WETH)) continue;
    const [, , hooks] = decodeAbiParameters([{ type: "uint24" }, { type: "int24" }, { type: "address" }, { type: "uint160" }, { type: "int24" }], l.data);
    const h = hooks.toLowerCase(); (sayim[h] = sayim[h] || { havuz: 0, rug: 0 }).havuz++;
  }
}
const rp = "../hafiza/rugler.jsonl";
const rugler = existsSync(rp) ? readFileSync(rp, "utf8").split("\n").filter(Boolean).map((x) => JSON.parse(x)) : [];
for (const r of rugler) if (r.tur === "uniswap-v4" && r.hooks && sayim[r.hooks]) sayim[r.hooks].rug++;
const ozet = Object.fromEntries(Object.entries(sayim).filter(([, v]) => v.havuz >= 5).sort((a, b) => b[1].havuz - a[1].havuz));
writeFileSync("../hafiza/hooklar-sayim.json", JSON.stringify({ guncelleme: new Date().toISOString(), pencereGun: [basGun, sonGun], kaynakRug: rugler.length, hooklar: ozet }, null, 1));
console.log(Object.entries(ozet).slice(0, 15).map(([h, v]) => `${h} ${v.havuz}/${v.rug}`).join("\n"));
