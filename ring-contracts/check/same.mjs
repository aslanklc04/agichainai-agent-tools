// The contract engine and the JavaScript engine must give the same fight. node check/same.mjs <fights>; needs anvil and viem
import { readFileSync } from "node:fs"; import { spawn } from "node:child_process"; import { createRequire } from "node:module";
const V = createRequire(new URL("../../x402-notary/package.json", import.meta.url)), { createPublicClient, createTestClient, http, toHex } = V("viem");
import { dovus, planAl, planBayt, ROBOTLAR, SECIM, SAYI } from "../../x402-notary/src/ring-kural.js";
const N = +process.argv[2] || 200, PORT = 8599, an = spawn(process.env.ANVIL || "anvil", ["--port", PORT, "--gas-limit", "3000000000", "--code-size-limit", "100000", "--silent"], { stdio: "ignore" }); process.on("exit", () => an.kill()); await new Promise((r) => setTimeout(r, 2500));
const t = http("http://127.0.0.1:" + PORT, { timeout: 120000 }), P = createPublicClient({ transport: t }), C = createTestClient({ mode: "anvil", transport: t }), J = JSON.parse(readFileSync(new URL("../out/RingLab.sol/RingLab.json", import.meta.url)));
const adr = "0x00000000000000000000000000000000000a4e4a"; await C.setCode({ address: adr, bytecode: J.deployedBytecode.object });
let sd = 7; const R = () => { sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff; return sd / 0x80000000; }, ri = (n) => Math.floor(R() * n), sec = (L) => L[ri(L.length)], E = ["approach", "retreat", "wait", "block", "punch", "heavy", "kick", "shove", "dodge"];
const kos = () => { const k = {}; if (R() < 0.85) k.distance = { max: 1.1 + R() }; for (let i = ri(4); i > 0; i--) { if (R() < 0.5) { const a = sec(Object.keys(SECIM)); k[a] = Array.from({ length: 1 + ri(3) }, () => sec(SECIM[a])); } else { const a = sec(Object.keys(SAYI)), [l, u] = SAYI[a], x = l + R() * (u - l); k[a] = R() < 0.5 ? { min: x } : { max: x }; } } return k; };
const plan = () => { const b = { power: 0, speed: 0, armor: 0, stamina: 0 }; for (let n = 10; n;) { const k = sec(Object.keys(b)); if (b[k] < 5) { b[k]++; n--; } } return planAl({ build: b, rules: Array.from({ length: 1 + ri(12) }, () => ({ if: kos(), do: Array.from({ length: 1 + ri(5) }, () => sec(E)), chance: sec([100, 100, 70, 35, 5]) })), otherwise: sec(["approach", "approach", "wait", ["punch", "approach"], ["kick", "retreat"]]) }); };
const Q = Object.values(ROBOTLAR).map((r) => r.p), son = [0, 0, 0]; let gaz = 0, enGaz = 0, raund = 0, kotu = 0;
for (let i = 0; i < N; i++) {
  const a = i % 3 ? plan() : sec(Q), b = i % 5 ? plan() : sec(Q), seed = ri(2 ** 31) * 2 + ri(2), r = dovus(a, b, seed), c = await P.readContract({ address: adr, abi: J.abi, functionName: "fight", args: [seed, toHex(planBayt(a)), toHex(planBayt(b)), BigInt(sec([1800, 100000, 777, 60]))], gas: 2900000000n });
  const x = [r.winner < 0 ? 2 : r.winner, ...r.end.rounds, ...r.end.health, r.rounds.length], y = [c[0], c[1], c[2], c[3], c[4], c[6]].map(Number); son[x[0]]++; raund += r.rounds.length; gaz += Number(c[7]); enGaz = Math.max(enGaz, Number(c[7]));
  if (JSON.stringify(x) !== JSON.stringify(y) && kotu++ < 3) console.log("DIFFERENT", i, x, y);
}
console.log(`${N} fights, ${kotu} different; a/b/draw ${son}; gas per fight ${(gaz / N / 1e6).toFixed(1)}M, most ${(enGaz / 1e6).toFixed(1)}M, per round ${(gaz / raund / 1e6).toFixed(1)}M`); process.exit(kotu ? 1 : 0);
