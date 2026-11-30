// Agent Shield approvals: no chain needed. The on-chain side is tested in dex/test/shield.test.js.
import assert from "node:assert";
import { privateKeyToAccount, generatePrivateKey } from "viem/accounts";
import { recoverTypedDataAddress, keccak256 } from "viem";
import { kalkanOnayi, SHIELD_DOMAIN, SHIELD_TYPES } from "../src/shield.js";
import { istekOzeti } from "../src/receipt.js";
const hesap = privateKeyToAccount(generatePrivateKey());
let n = 0; const k = async (ad, f) => { await f(); n++; console.log("  ✔ " + ad); };
const istek = { from: "0x1111111111111111111111111111111111111111", to: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", data: "0xa9059cbb", value: "5" };
const simdi = Date.UTC(2026, 10, 30, 12, 0, 0);

await k("ALLOW: approval signed by the service wallet over exactly this call", async () => {
  const o = await kalkanOnayi(hesap, { verdict: "ALLOW", simulated: true }, istek, istekOzeti(istek), { simdi });
  assert.equal(o.issued, true);
  const a = o.approval;
  assert.equal(a.verdict, 1); assert.equal(a.value, "5"); assert.equal(a.dataHash, keccak256("0xa9059cbb"));
  assert.equal(a.expiresAt, Math.floor(simdi / 1000) + 600); assert.equal(a.requestHash, istekOzeti(istek));
  const signer = await recoverTypedDataAddress({ domain: SHIELD_DOMAIN, types: SHIELD_TYPES, primaryType: "ShieldApproval", message: { ...a, value: BigInt(a.value), expiresAt: BigInt(a.expiresAt) }, signature: o.signature });
  assert.equal(signer, hesap.address);
});
await k("WARN gives verdict 2; BLOCK gives none", async () => {
  assert.equal((await kalkanOnayi(hesap, { verdict: "WARN", simulated: true }, istek, istekOzeti(istek))).approval.verdict, 2);
  const b = await kalkanOnayi(hesap, { verdict: "BLOCK", simulated: true }, istek, istekOzeti(istek));
  assert.equal(b.issued, false); assert.match(b.reason, /BLOCK/);
});
await k("no approval for self-calls or when the simulation did not run", async () => {
  assert.equal((await kalkanOnayi(hesap, { verdict: "ALLOW", simulated: true }, { ...istek, to: istek.from }, "0x" + "0".repeat(64))).issued, false);
  assert.equal((await kalkanOnayi(hesap, { verdict: "ALLOW", simulated: false }, istek, "0x" + "0".repeat(64))).issued, false);
});
await k("empty data hashes as 0x; chainId follows the network", async () => {
  const o = await kalkanOnayi(hesap, { verdict: "ALLOW", simulated: true }, { from: istek.from, to: istek.to }, "0x" + "0".repeat(64), { chainId: 84532 });
  assert.equal(o.approval.dataHash, keccak256("0x")); assert.equal(o.approval.value, "0");
  const signer = await recoverTypedDataAddress({ domain: { ...SHIELD_DOMAIN, chainId: 84532 }, types: SHIELD_TYPES, primaryType: "ShieldApproval", message: { ...o.approval, value: 0n, expiresAt: BigInt(o.approval.expiresAt) }, signature: o.signature });
  assert.equal(signer, hesap.address);
});
console.log(`shield: ${n}/4`);
