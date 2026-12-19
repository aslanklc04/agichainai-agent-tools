// Exit-check bayrakları: NO_LIQUIDITY artık token riski sayılmaz (Token Check v2 ile tutarlı). Ağ yok.
import assert from "node:assert";
import { pozisyonBayraklari, tokenRiskiVar } from "../src/cikis-bayrak.js";
let n = 0; const ok = (m) => { n++; console.log("  ✔ " + m); };

{ const f = pozisyonBayraklari({ sellable: true, sellTaxPct: 0, rugRisk: "NO_LIQUIDITY", exitLossPct: 1 });
  assert.deepEqual(f, ["NO_V2_POOL"]); assert.equal(tokenRiskiVar(f), false); ok("NO_LIQUIDITY → NO_V2_POOL, not token risk"); }
{ const f = pozisyonBayraklari({ sellable: true, sellTaxPct: 0, rugRisk: "HIGH", exitLossPct: 1 });
  assert.deepEqual(f, ["LIQUIDITY_REMOVABLE"]); assert.equal(tokenRiskiVar(f), true); ok("HIGH → LIQUIDITY_REMOVABLE, token risk (unchanged)"); }
{ const f = pozisyonBayraklari({ sellable: false, rugRisk: "NO_LIQUIDITY" });
  assert.deepEqual(f, ["SELL_BLOCKED", "NO_V2_POOL"]); assert.equal(tokenRiskiVar(f), true); ok("sell blocked stays a token risk even without a V2 pool"); }
{ const f = pozisyonBayraklari({ sellable: true, sellTaxPct: 25, rugRisk: "LOW", exitLossPct: 30 });
  assert.deepEqual(f, ["HIGH_SELL_TAX", "LOW_EXIT_LIQUIDITY"]); assert.equal(tokenRiskiVar(f), true); ok("high sell tax is risk; low exit liquidity alone is not"); }
{ const f = pozisyonBayraklari({ sellable: true, sellTaxPct: 0, rugRisk: "LOW", exitLossPct: 30 });
  assert.equal(tokenRiskiVar(f), false); ok("low exit liquidity alone: not token risk (unchanged)"); }
{ const f = pozisyonBayraklari({ sellable: true, sellTaxPct: 0, rugRisk: "MEDIUM", exitLossPct: 0 });
  assert.deepEqual(f, []); ok("MEDIUM (partly locked): no flag (unchanged)"); }
console.log(`cikis-bayrak: ${n}/6`);
