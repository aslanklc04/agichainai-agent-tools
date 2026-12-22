import assert from "node:assert"; import { randomBytes } from "node:crypto"; import { yakilacak } from "../src/yakma.js";
const tx = () => "0x" + randomBytes(32).toString("hex");
for (const t of [1000n, 5000n, 10000n, 50000n, 300000n]) { const N = 400000; let y = 0n; for (let i = 0; i < N; i++) y += yakilacak(t, tx()); const o = Number(y) / (Number(t) * N); assert.ok(Math.abs(o - 0.1) < 0.012, `${t}: ${o}`); console.log("  ✔", Number(t) / 1e6, "USDC → ortalama", (o * 100).toFixed(2) + "%"); }
assert.equal(yakilacak(3_000_000n, tx()), 300_000n); assert.equal(yakilacak(1_000_000n, tx()), 100_000n); const x = tx(); assert.equal(yakilacak(5000n, x), yakilacak("5000", x)); assert.equal(yakilacak(5000n, "yok"), 0n); assert.equal(yakilacak(0n, x), 0n); assert.equal(yakilacak(5000n, "0x" + "0".repeat(64)), 100_000n);
console.log("yakma: tamam");
