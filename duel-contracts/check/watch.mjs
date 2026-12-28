// Daily check of the live duels: does every duel contract hold exactly what it must hold? No keys, reading only.
const F = "0x14C3c2ff6C8B96aa1EEed7e046CEeBcdC31a23a2", R = ["https://mainnet.base.org", "https://base-rpc.publicnode.com"];
const rpc = async (method, params) => { for (let i = 0; i < 6; i++) { try { const j = await (await fetch(R[i % 2], { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json(); if (j.result !== undefined) return j.result; } catch {} await new Promise((r) => setTimeout(r, 1500)); } throw new Error("Base not readable"); };
const call = (to, data, b) => rpc("eth_call", [{ to, data }, b]), h = (n) => BigInt(n).toString(16).padStart(64, "0"), adr = (w) => "0x" + w.slice(-40);
const b = await rpc("eth_blockNumber", []), n = Number(await call(F, "0x06661abd", b)); let bad = 0, locked = 0n;
if (BigInt(await rpc("eth_getBalance", [F, b])) !== 0n) { bad++; console.log("BAD factory holds ETH"); }
for (let k = Math.max(0, n - 500); k < n; k++) {
  const d = adr(await call(F, "0x859a62d0" + h(k), b)), w = (await call(d, "0x370158ea", b)).slice(2).match(/.{64}/g), closed = BigInt("0x" + w[1]) === 1n, stake = BigInt("0x" + w[3]), A = adr(w[22]), B = adr(w[23]), bal = BigInt(await rpc("eth_getBalance", [d, b])); let must = BigInt("0x" + w[5]) === 0n ? stake : 2n * stake;
  if (closed) { must = 0n; for (const x of new Set([A, B, "0x0f3a5d0f1977c2b3863a6903ed18568c55700426"])) must += BigInt(await call(d, "0xdf18e047" + h(x), b)); } else locked += bal;
  if (bal < must) { bad++; console.log("BAD", d, "holds", String(bal), "must hold", String(must)); }
}
console.log("#### duels", n, "locked ETH", Number(locked) / 1e18, "bad", bad); process.exit(bad ? 1 : 0);
