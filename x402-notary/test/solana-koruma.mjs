// Solana kontrolü ve korumalı takas (ağ yok: sahte RPC ve sahte Jupiter).
import assert from "node:assert";
import { solHukum, solTokenKontrol, SOL_MINT } from "../solana/kontrol.js";
import { solKorumaliTakas } from "../solana/takas.js";
let n = 0; const ok = (m) => { n++; console.log("  ✔ " + m); };
const MINT = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", TAKER = "3fpwFvRoLzH444VYHUPEcEjzHXY19CgRzSGyXTAyVW9C";
const simdi = Date.parse("2026-12-20T00:00:00Z");
const gidis = { inAmount: "100000000", outAmount: "1000" }, iyiDonus = { outAmount: "97000000" };

{ const h = solHukum({ mint: { mintAuthority: null, freezeAuthority: null }, jup: { isVerified: true, liquidity: 5e6, firstPool: { createdAt: "2023-05-11T00:00:00Z" }, audit: { topHoldersPercentage: 30 } }, gidis, donus: iyiDonus, simdiMs: simdi });
  assert.equal(h.verdict, "SAFE"); assert.ok(Math.abs(h.roundTripLoss - 0.03) < 1e-9); ok("doğrulanmış, yetkisiz, satılabilir token: SAFE"); }
{ const h = solHukum({ mint: { mintAuthority: null, freezeAuthority: "Frz1111111111111111111111111111111111111111" }, jup: { liquidity: 20000, firstPool: { createdAt: "2026-12-18T00:00:00Z" } }, gidis, donus: iyiDonus, simdiMs: simdi });
  assert.equal(h.verdict, "DANGER"); assert.ok(h.risks.some((r) => r.code === "FREEZE_AUTHORITY_ACTIVE" && r.level === "danger")); ok("genç ve doğrulanmamış tokende dondurma yetkisi: DANGER"); }
{ const h = solHukum({ mint: { freezeAuthority: "Frz1111111111111111111111111111111111111111" }, jup: { isVerified: true, liquidity: 1e9 }, gidis, donus: iyiDonus, simdiMs: simdi });
  assert.equal(h.verdict, "SAFE"); ok("doğrulanmış tokende (USDC gibi) dondurma yetkisi yalnız bilgi"); }
{ const h = solHukum({ mint: { extensions: [{ extension: "permanentDelegate", state: { delegate: "Dlg1111111111111111111111111111111111111111" } }] }, jup: null, gidis, donus: iyiDonus, simdiMs: simdi }); assert.equal(h.verdict, "DANGER"); ok("kalıcı temsilci (Token-2022): DANGER"); }
{ const h = solHukum({ mint: { extensions: [{ extension: "transferFeeConfig", state: { newerTransferFee: { transferFeeBasisPoints: 1500 } } }] }, jup: null, gidis, donus: iyiDonus, simdiMs: simdi }); assert.equal(h.verdict, "DANGER"); ok("%15 transfer ücreti: DANGER"); }
{ const h = solHukum({ mint: {}, jup: { liquidity: 50000, firstPool: { createdAt: "2026-11-01T00:00:00Z" } }, gidis, donus: { yok: true }, simdiMs: simdi }); assert.equal(h.verdict, "DANGER"); assert.ok(h.risks.some((r) => r.code === "NO_SELL_ROUTE")); ok("alınıyor ama satılamıyor: DANGER"); }
{ const h = solHukum({ mint: {}, jup: { liquidity: 50000, firstPool: { createdAt: "2026-11-01T00:00:00Z" } }, gidis, donus: { outAmount: "60000000" }, simdiMs: simdi }); assert.equal(h.verdict, "DANGER"); ok("al-sat gidiş dönüşte %40 kayıp: DANGER"); }
{ const h = solHukum({ mint: { mintAuthority: "Mnt1111111111111111111111111111111111111111" }, jup: { liquidity: 3000, firstPool: { createdAt: "2026-12-19T20:00:00Z" }, audit: { topHoldersPercentage: 70, devMints: 40 } }, gidis, donus: iyiDonus, simdiMs: simdi });
  assert.equal(h.verdict, "CAUTION"); assert.deepEqual(h.risks.map((r) => r.code).sort(), ["HOLDER_CONCENTRATION", "LOW_LIQUIDITY", "MINT_AUTHORITY_ACTIVE", "SERIAL_LAUNCHER", "VERY_NEW"]); ok("mint yetkisi, yoğunlaşma, düşük likidite, çok yeni, seri kurucu: CAUTION"); }
{ const h = solHukum({ mint: {}, jup: null, gidis: { yok: true }, donus: null, simdiMs: simdi }); assert.equal(h.verdict, "CAUTION"); ok("hiç rota yok: CAUTION (doğrulanamadı)"); }

const sahte = (ozel = {}) => async (url, init) => {
  const u = String(url);
  if (u.includes("solana.com") || u.includes("rpc")) { const b = JSON.parse(init.body);
    if (b.method === "getAccountInfo") return { ok: true, json: async () => ({ result: { value: { owner: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", data: { parsed: { type: "mint", info: { mintAuthority: null, freezeAuthority: null, supply: "1", decimals: 5 } } } } } }) };
    if (b.method === "getTokenAccountsByOwner") return { ok: true, json: async () => ({ result: { value: ozel.feeYok ? [] : [{ pubkey: "FeeAcc11111111111111111111111111111111111111" }] } }) }; }
  if (u.includes("/tokens/v2/search")) return { ok: true, status: 200, json: async () => [{ id: MINT, isVerified: true, liquidity: 5e6, firstPool: { createdAt: "2023-05-11T00:00:00Z" }, audit: { topHoldersPercentage: 30 } }] };
  if (u.includes("/swap/v1/quote")) { const q = new URL(u).searchParams; return { ok: true, status: 200, json: async () => ({ inAmount: q.get("amount"), outAmount: q.get("inputMint") === SOL_MINT ? "1000" : "98000000", otherAmountThreshold: "990", priceImpactPct: "0.001", platformFee: q.get("platformFeeBps") ? { feeBps: Number(q.get("platformFeeBps")) } : null }) }; }
  if (u.includes("/swap/v1/swap")) return { ok: true, status: 200, json: async () => ({ swapTransaction: "AQAB", lastValidBlockHeight: 1, _govde: init.body }) };
  return { ok: false, status: 404, json: async () => ({}) };
};
{ const k = await solTokenKontrol(MINT, { fetchFn: sahte() }); assert.equal(k.verdict, "SAFE"); assert.equal(k.mintAccount.program, "spl-token"); ok("uçtan uca kontrol (sahte RPC + Jupiter): SAFE, gidiş-dönüş %2"); }
{ await assert.rejects(solTokenKontrol("0xabc", { fetchFn: sahte() }), /mint must be/); ok("EVM adresi reddedilir"); }
{ const r = await solKorumaliTakas({ mint: MINT, side: "buy", with: "SOL", amount: "100000000", taker: TAKER, feeOwner: TAKER }, { fetchFn: sahte(), kontrolEt: async () => ({ verdict: "SAFE", risks: [] }) });
  assert.equal(r.decision, "ALLOW"); assert.equal(r.transaction.serialized, "AQAB"); assert.equal(r.fee.bps, 10); ok("güvenli tokende SOL ile alım: imzasız işlem, ücret hesabı varsa %0,1"); }
{ const r = await solKorumaliTakas({ mint: MINT, side: "buy", amount: "100000000", taker: TAKER, feeOwner: TAKER }, { fetchFn: sahte({ feeYok: true }), kontrolEt: async () => ({ verdict: "SAFE", risks: [] }) });
  assert.equal(r.fee.bps, 0); ok("ücret hesabı yoksa ücretsiz ve yanıtta yazıyor"); }
{ const r = await solKorumaliTakas({ mint: MINT, side: "buy", amount: "100000000", taker: TAKER }, { fetchFn: sahte(), kontrolEt: async () => ({ verdict: "DANGER", risks: [{ level: "danger", code: "NO_SELL_ROUTE" }] }) });
  assert.equal(r.decision, "BLOCK"); assert.equal(r.transaction, null); ok("tehlikeli Solana tokenı: işlem yok"); }
console.log(`solana: ${n}/${n}`);
