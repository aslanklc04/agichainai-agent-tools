// Gerçek x402 v2 istemcisi (@x402/fetch + @x402/evm, Coinbase AgentKit'in kullandığı paketler) bizim 402 yanıtımızı
// okuyup imzalı ödeme gönderebiliyor mu? Para harcamaz: fonsuz rastgele anahtar, sahte facilitator, yerel RPC taklidi.
// Ölçülen: 402 → imza → PAYMENT-SIGNATURE → verify/settle → 200 + PAYMENT-RESPONSE; istemcinin imzaladığı tutar/alıcı/ağ.
import assert from "node:assert";
import http from "node:http";
import { base } from "viem/chains";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { ExactEvmScheme as ClientScheme } from "@x402/evm/exact/client";
import { uygulamaKur } from "../src/app.js";
import { BASE_LP } from "../src/lplock.js";
import { TOOL_MANIFESTS } from "../src/manifests.js";

// Yerel JSON-RPC taklidi: /base/gas'ın okuduğu üç çağrı.
const blok = { number: "0x428a3a0", timestamp: "0x6950a000", baseFeePerGas: "0x5f5e10", hash: "0x" + "11".repeat(32), parentHash: "0x" + "22".repeat(32), gasLimit: "0x1c9c380", gasUsed: "0x0", transactions: [], logsBloom: "0x" + "0".repeat(512), miner: "0x" + "0".repeat(40), difficulty: "0x0", extraData: "0x", size: "0x0", nonce: "0x0000000000000000", sha3Uncles: "0x" + "0".repeat(64), stateRoot: "0x" + "0".repeat(64), receiptsRoot: "0x" + "0".repeat(64), transactionsRoot: "0x" + "0".repeat(64), uncles: [], totalDifficulty: "0x0", mixHash: "0x" + "0".repeat(64) };
const yanit = (m) => ({ eth_chainId: "0x2105", eth_getBlockByNumber: blok, eth_gasPrice: "0x6acfc0", eth_maxPriorityFeePerGas: "0xf4240" })[m];
const rpc = http.createServer((q, s) => { let b = ""; q.on("data", (d) => (b += d)); q.on("end", () => { const j = JSON.parse(b); const tek = (r) => ({ jsonrpc: "2.0", id: r.id, result: yanit(r.method) ?? null }); s.setHeader("content-type", "application/json"); s.end(JSON.stringify(Array.isArray(j) ? j.map(tek) : tek(j))); }); });
await new Promise((r) => rpc.listen(0, "127.0.0.1", r));
const RPC = `http://127.0.0.1:${rpc.address().port}`;

const gorulen = { verify: null, settle: null };
const fac = {
  getSupported: async () => ({ kinds: [{ x402Version: 2, scheme: "exact", network: "eip155:8453" }], extensions: ["bazaar"], signers: {} }),
  verify: async (p, r) => { gorulen.verify = { p, r }; return { isValid: true, payer: p.payload?.authorization?.from }; },
  settle: async (p, r) => { gorulen.settle = { p, r }; return { success: true, transaction: "0x" + "ab".repeat(32), network: "eip155:8453", payer: p.payload?.authorization?.from }; },
};
const KOK = "https://uyum.test";
const app = uygulamaKur({
  chain: base, network: "eip155:8453", rpcUrl: [RPC],
  privateKey: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
  facilitator: fac, facilitatorName: "test", price: "$0.02",
  adres: { noterUsdc: "0x722CC9E982008e55612fB86E184B1730ec9a26Cc", noterAgi: "0x246a17b76e5F3cdF960683f70D1169677488f514", usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", agi: "0x77c444d787400be0DCE69626ef1234ce7E0CEE80", quoter: "0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a", router02: "0x2626664c2603336E57B271c5C0b26F421741e481" },
  lp: BASE_LP, lpPrice: "$0.01", watchPrice: "$0.05", tokenCheckPrice: "$0.01", dataPrice: "$0.001",
  txCheckPrice: "$0.01", exitCheckPrice: "$0.02", exitGuardPrice: "$3", toolManifests: TOOL_MANIFESTS, publicUrl: KOK,
}).app;

const hesap = privateKeyToAccount(generatePrivateKey()); // fonsuz; EIP-3009 imzası para hareket ettirmez
const yerelFetch = (u, init) => app.fetch(new Request(u, init), {});
const odeyenFetch = wrapFetchWithPaymentFromConfig(yerelFetch, { schemes: [{ network: "eip155:*", client: new ClientScheme(hesap) }] });

let n = 0; const ok = (m) => { n++; console.log("  ✔ " + m); };
try {
  const ilk = await yerelFetch(KOK + "/base/gas");
  assert.equal(ilk.status, 402); assert.ok(ilk.headers.get("PAYMENT-REQUIRED"));
  ok("ödemesiz çağrı 402 + PAYMENT-REQUIRED başlığı");
  const r = await odeyenFetch(KOK + "/base/gas");
  const g = await r.json();
  assert.equal(r.status, 200, JSON.stringify(g).slice(0, 200));
  assert.ok(r.headers.get("PAYMENT-RESPONSE")); assert.equal(g.block, 0x428a3a0);
  ok("@x402/fetch v2 istemcisi 402'yi okudu, imzaladı, 200 + PAYMENT-RESPONSE aldı");
  const a = gorulen.settle.p.payload.authorization, sart = gorulen.settle.r;
  assert.equal(a.from.toLowerCase(), hesap.address.toLowerCase());
  assert.equal(a.value, "1000"); assert.equal(sart.amount, "1000"); // 0,001 $ = 1000 (6 ondalık)
  assert.equal(a.to.toLowerCase(), sart.payTo.toLowerCase());
  assert.equal(sart.asset.toLowerCase(), "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913");
  assert.equal(gorulen.settle.p.accepted.network, "eip155:8453");
  ok("imzalanan tutar 1000 (0,001 USDC), alıcı = payTo, varlık = Base USDC, ağ eip155:8453");
} finally { rpc.close(); }
console.log(`istemci uyumu: ${n}/3`);
