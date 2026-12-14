// Solana USDC as a second x402 payment option (1.14.0). No chain access: fake facilitator, local requests.
import assert from "node:assert";
import { base } from "viem/chains";
import { uygulamaKur } from "../src/app.js";
import { BASE_LP } from "../src/lplock.js";
import { TOOL_MANIFESTS } from "../src/manifests.js";

const SOL = "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp";
const FEE = "2wKupLR9q6wXYppw8Gr2NvWxKBUqm4PPJKkQfoxHDBg4";
const destekli = (sol) => async () => ({ kinds: [{ x402Version: 2, scheme: "exact", network: "eip155:8453" }, ...(sol ? [{ x402Version: 2, scheme: "exact", network: SOL, extra: { feePayer: FEE } }] : [])], extensions: ["bazaar"], signers: {} });
const fac = {
  getSupported: destekli(true),
  verify: async () => ({ isValid: false, invalidReason: "test" }),
  settle: async () => ({ success: false, errorReason: "test" }),
};
const KOK = "https://kesif.test";
const kur = (ek = {}, f = fac) => uygulamaKur({
  chain: base, network: "eip155:8453", rpcUrl: ["http://127.0.0.1:1"],
  privateKey: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
  facilitator: f, facilitatorName: "test", price: "$0.02",
  adres: { noterUsdc: "0x722CC9E982008e55612fB86E184B1730ec9a26Cc", noterAgi: "0x246a17b76e5F3cdF960683f70D1169677488f514", usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", agi: "0x77c444d787400be0DCE69626ef1234ce7E0CEE80", quoter: "0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a", router02: "0x2626664c2603336E57B271c5C0b26F421741e481" },
  lp: BASE_LP, lpPrice: "$0.01", watchPrice: "$0.05", tokenCheckPrice: "$0.01", dataPrice: "$0.001",
  txCheckPrice: "$0.01", exitCheckPrice: "$0.02", exitGuardPrice: "$3", toolManifests: TOOL_MANIFESTS, publicUrl: KOK, ...ek,
}).app;

let gecen = 0, kalan = 0;
const k = async (ad, fn) => { try { await fn(); gecen++; console.log("  ✔ " + ad); } catch (e) { kalan++; console.log("  ✘ " + ad + "\n      " + String(e.message).split("\n")[0]); } };
const accepts = async (app, yol, init) => { const r = await app.fetch(new Request(KOK + yol, init)); assert.equal(r.status, 402, yol + " status " + r.status); return (await r.json()).accepts; };
const POST = (b) => ({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
const ALICI = "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM";

console.log("Solana x402 option:");
await k("unset SOLANA_PAY_TO: Base only (no change)", async () => {
  const a = await accepts(kur(), "/token-check?token=0x77c444d787400be0DCE69626ef1234ce7E0CEE80");
  assert.equal(a.length, 1); assert.equal(a[0].network, "eip155:8453");
});
const app = kur({ solanaPayTo: ALICI });
await k("set: paid data/check routes offer Base and Solana USDC at the same price", async () => {
  for (const yol of ["/token-check?token=0x77c444d787400be0DCE69626ef1234ce7E0CEE80"]) {
    const a = await accepts(app, yol);
    assert.equal(a.length, 2, yol);
    const s = a.find((x) => x.network === SOL);
    assert.ok(s, "solana option"); assert.equal(s.payTo, ALICI); assert.equal(s.extra.feePayer, FEE);
    assert.equal(s.asset, "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "USDC mint");
    assert.equal(String(s.amount), String(a.find((x) => x.network === "eip155:8453").amount), "same price");
  }
});
await k("/notarize stays Base only (on-chain label holds an EVM payer)", async () => {
  const a = await accepts(app, "/notarize", POST({}));
  assert.equal(a.length, 1); assert.equal(a[0].network, "eip155:8453");
});
await k("facilitator without Solana support: Base only, no error", async () => {
  const a = await accepts(kur({ solanaPayTo: ALICI }, { ...fac, getSupported: destekli(false) }), "/token-check?token=0x77c444d787400be0DCE69626ef1234ce7E0CEE80");
  assert.equal(a.length, 1); assert.equal(a[0].network, "eip155:8453");
});
await k("malformed SOLANA_PAY_TO is ignored", async () => {
  const a = await accepts(kur({ solanaPayTo: "0xnot-solana" }), "/token-check?token=0x77c444d787400be0DCE69626ef1234ce7E0CEE80");
  assert.equal(a.length, 1);
});
console.log(`${gecen} passed, ${kalan} failed`);
if (kalan) process.exit(1);
