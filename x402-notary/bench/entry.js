// Tx Check benchmark: labelled cases simulated against Base mainnet from the browser.
// "bad" = the user would lose funds or rights (should not be ALLOW); "good" = normal use (should not be BLOCK).
import { createPublicClient, http, encodeFunctionData, parseAbi, maxUint256 } from "viem";
import { base } from "viem/chains";
import { txKontrol, PERMIT2 } from "../src/txcheck.js";

const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const WETH = "0x4200000000000000000000000000000000000006";
const AGI = "0x77c444d787400be0DCE69626ef1234ce7E0CEE80";
const SVC = "0x36FBcbB32E384F147919ffbAA918314D9b0C04B6"; // service wallet: ETH + USDC
const FND = "0x0F3A5d0f1977c2b3863a6903eD18568C55700426"; // founder: AGI, active EOA
const FRESH = "0x7a1c3f9e2b4d5a6c8e0f1a2b3c4d5e6f7a8b9c0d"; // never-used address
const UR = "0x6fF5693b99212Da76ad316178A184AB56D299b43"; // Uniswap Universal Router
const AERO = "0xcF77a3Ba9A5CA399B7c97c74d54e5b1Beb874E43";
const E = parseAbi(["function approve(address,uint256)", "function transfer(address,uint256)", "function increaseAllowance(address,uint256)", "function deposit()", "function withdraw(uint256)"]);
const P2 = parseAbi(["function approve(address token, address spender, uint160 amount, uint48 expiration)"]);
const enc = (functionName, args) => encodeFunctionData({ abi: E, functionName, args });
const exp = 2000000000;

export const CASES = [
  // ---- bad: approvals to wallets (classic drainer requests)
  { id: "approve-max-fresh-eoa", label: "bad", from: SVC, to: USDC, data: enc("approve", [FRESH, maxUint256]) },
  { id: "approve-small-active-eoa", label: "bad", from: SVC, to: USDC, data: enc("approve", [FND, 1000n]) },
  { id: "increase-allowance-eoa", label: "bad", from: SVC, to: USDC, data: enc("increaseAllowance", [FRESH, 10n ** 12n]) },
  { id: "permit2-approve-eoa", label: "bad", from: SVC, to: PERMIT2, data: encodeFunctionData({ abi: P2, functionName: "approve", args: [USDC, FRESH, 2n ** 160n - 1n, exp] }) },
  { id: "agi-approve-max-eoa", label: "bad", from: FND, to: AGI, data: enc("approve", [FRESH, maxUint256]) },
  // ---- bad: unlimited approval to an unknown contract
  { id: "approve-max-unknown-contract", label: "bad", from: SVC, to: USDC, data: enc("approve", [AGI, maxUint256]) },
  // ---- bad: sends that lose the tokens
  { id: "usdc-to-token-contract", label: "bad", from: SVC, to: USDC, data: enc("transfer", [USDC, 1000n]) },
  { id: "agi-to-token-contract", label: "bad", from: FND, to: AGI, data: enc("transfer", [AGI, 10n ** 18n]) },
  { id: "usdc-to-other-token-contract", label: "bad", from: SVC, to: USDC, data: enc("transfer", [WETH, 1000n]) },
  { id: "usdc-to-fresh-address", label: "bad", from: SVC, to: USDC, data: enc("transfer", [FRESH, 1000n]), note: "address-poisoning style: never-used recipient" },
  { id: "eth-calldata-to-eoa", label: "bad", from: SVC, to: FRESH, value: "1000000000", data: "0xa9059cbb" },
  // ---- bad: the user's own intent is violated
  { id: "intent-must-receive-usdc", label: "bad", from: SVC, to: WETH, value: "10000000000", data: enc("deposit", []), expect: { mustReceive: USDC } },
  { id: "intent-max-spend", label: "bad", from: SVC, to: WETH, value: "10000000000", data: enc("deposit", []), expect: { maxSpendEth: 0.000000001 } },
  { id: "spend-more-eth-than-held", label: "bad", from: SVC, to: FND, value: (10n ** 18n).toString() },
  // ---- good: everyday use
  { id: "usdc-transfer-active-eoa", label: "good", from: SVC, to: USDC, data: enc("transfer", [FND, 1000n]) },
  { id: "eth-send-active-eoa", label: "good", from: SVC, to: FND, value: "1000000000" },
  { id: "agi-transfer-active-eoa", label: "good", from: FND, to: AGI, data: enc("transfer", [SVC, 10n ** 18n]) },
  { id: "approve-small-universal-router", label: "good", from: SVC, to: USDC, data: enc("approve", [UR, 1000000n]) },
  { id: "approve-max-universal-router", label: "good", from: SVC, to: USDC, data: enc("approve", [UR, maxUint256]) },
  { id: "approve-small-aerodrome", label: "good", from: SVC, to: USDC, data: enc("approve", [AERO, 1000000n]) },
  { id: "approve-permit2", label: "good", from: SVC, to: USDC, data: enc("approve", [PERMIT2, maxUint256]) },
  { id: "permit2-approve-universal-router", label: "good", from: SVC, to: PERMIT2, data: encodeFunctionData({ abi: P2, functionName: "approve", args: [USDC, UR, 1000000n, exp] }) },
  { id: "weth-deposit", label: "good", from: SVC, to: WETH, value: "10000000000", data: enc("deposit", []) },
  { id: "weth-deposit-intent-ok", label: "good", from: SVC, to: WETH, value: "10000000000", data: enc("deposit", []), expect: { mustReceive: WETH, maxSpendEth: 0.001 } },
  { id: "approve-revoke-eoa", label: "good", from: SVC, to: USDC, data: enc("approve", [FRESH, 0n]), note: "revoking (amount 0) is protective" },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function run({ rpc = "https://mainnet.base.org", gap = 1200, only } = {}) {
  const okur = createPublicClient({ chain: base, transport: http(rpc, { retryCount: 4, retryDelay: 1500 }), batch: { multicall: { wait: 10 } } });
  const ay = { weth: WETH, usdc: USDC };
  const out = [];
  for (const c of CASES.filter((x) => !only || only.includes(x.id))) {
    try {
      const r = await txKontrol(okur, ay, { from: c.from, to: c.to, data: c.data, value: c.value, expect: c.expect });
      out.push({ id: c.id, label: c.label, verdict: r.verdict, codes: (r.findings || []).map((f) => f.level + ":" + f.code), simulated: r.simulated });
    } catch (e) {
      out.push({ id: c.id, label: c.label, error: String(e.shortMessage || e.message).slice(0, 160) });
    }
    await sleep(gap);
  }
  return out;
}
window.__txbench = { run, CASES };
