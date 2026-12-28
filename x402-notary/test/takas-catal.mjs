// Korumalı Takas çatal testi: gerçek Base durumunun yerel kopyası (anvil) + gerçek KyberSwap rotaları.
// Hiçbir şey gerçek ağa gönderilmez; işlemler yalnız yerel kopyada, taklit edilen bir test hesabından yürütülür.
// Ölçütler: (1) güvenli tokende alım işlemi çalışır, token gelir, en az asgari çıkış kadar; ücret alıcısı ETH ücretini alır;
// (2) aynı token geri satılır (önce tam miktar onayı), ETH gelir, ücret yine alınır; (3) dolandırıcılık hafızasındaki
// bir rug tokenı için işlem hiç üretilmez (BLOCK).
import assert from "node:assert";
import { readFileSync, writeFileSync } from "node:fs";
import { createPublicClient, http, parseAbi, formatEther } from "viem";
import { base } from "viem/chains";
import { korumaliTakas } from "../takas/korumali.js";
import { tokenKontrol } from "../src/tokencheck.js";
import { BASE_LP } from "../src/lplock.js";

const RPC = process.env.FORK_RPC || "http://127.0.0.1:8545";
const okur = createPublicClient({ chain: base, transport: http(RPC, { timeout: 120000 }), pollingInterval: 200 });
const rpc = (method, params = []) => okur.request({ method, params });
const UCRET_ALICI = "0x0F3A5d0f1977c2b3863a6903eD18568C55700426";
const AERO = "0x940181a94A35A4569E4529A3CDfB74e38FD98631";
const TAKER = "0x000000000000000000000000000000000a11ce01";
const ERC20 = parseAbi(["function balanceOf(address) view returns (uint256)"]);
const hafiza = (() => { try { return { ozet: JSON.parse(readFileSync("../hafiza/ozet.json", "utf8")), adresler: new Set(JSON.parse(readFileSync("../hafiza/adresler.json", "utf8")).scamsniffer || []) }; } catch { return null; } })();
const kontrolEt = async (t) => tokenKontrol(okur, BASE_LP, t, Number((await okur.getBlock()).timestamp), hafiza);
const sonuc = { at: new Date().toISOString(), testler: [] };
let hata = 0;
const k = async (ad, f) => { try { const not = await f(); sonuc.testler.push({ ad, ok: true, not }); console.log("  ✔ " + ad + " — " + not); } catch (e) { hata++; sonuc.testler.push({ ad, ok: false, hata: String(e.message).slice(0, 400) }); console.log("  ✘ " + ad + "\n" + String(e.stack || e).slice(0, 1500)); } };
async function gonder(tx) {
  const h = await rpc("eth_sendTransaction", [{ from: TAKER, to: tx.to, data: tx.data, value: "0x" + BigInt(tx.value || 0).toString(16), gas: "0x" + (3_000_000).toString(16) }]);
  const r = await okur.waitForTransactionReceipt({ hash: h });
  if (r.status !== "success") { let neden = ""; try { await rpc("eth_call", [{ from: TAKER, to: tx.to, data: tx.data, value: "0x" + BigInt(tx.value || 0).toString(16) }, "latest"]); neden = "çağrı olarak geçti"; } catch (e) { neden = String(e.details || e.shortMessage || e.message).slice(0, 200) + " " + JSON.stringify(e.cause?.data ?? e.data ?? "").slice(0, 200); } throw new Error("reverted: " + h + " gaz " + r.gasUsed + " " + neden); }
  return r;
}
await rpc("anvil_impersonateAccount", [TAKER]);
await rpc("anvil_setBalance", [TAKER, "0x" + (10n ** 18n).toString(16)]);
const eth = (a) => okur.getBalance({ address: a });

let alinan = 0n;
await k("güvenli tokende (AERO) 0,01 ETH'lik alım", async () => {
  const r = await korumaliTakas({ token: AERO, side: "buy", amount: String(10n ** 16n), taker: TAKER, feeReceiver: UCRET_ALICI, slippageBps: 200, excludeRFQ: true }, { okur, kontrolEt });
  assert.ok(["ALLOW", "ALLOW_WITH_WARNING"].includes(r.decision), "karar " + r.decision + " " + r.reason + " " + JSON.stringify(r.tokenCheck));
  const once = await okur.readContract({ address: AERO, abi: ERC20, functionName: "balanceOf", args: [TAKER] });
  const ucret0 = await okur.readContract({ address: AERO, abi: ERC20, functionName: "balanceOf", args: [UCRET_ALICI] });
  await gonder(r.transaction);
  alinan = (await okur.readContract({ address: AERO, abi: ERC20, functionName: "balanceOf", args: [TAKER] })) - once;
  const ucret = (await okur.readContract({ address: AERO, abi: ERC20, functionName: "balanceOf", args: [UCRET_ALICI] })) - ucret0;
  assert.ok(alinan >= BigInt(r.quote.minAmountOut), `alınan ${alinan} < asgari ${r.quote.minAmountOut}`);
  assert.ok(ucret > 0n && ucret * 1000n <= alinan * 6n, "ücret (AERO): " + ucret);
  return `karar ${r.decision} (Token Check ${r.tokenCheck.verdict}); ${alinan} AERO-wei geldi (asgari ${r.quote.minAmountOut}); ücret alıcısına ${formatEther(ucret)} AERO`;
});
await k("aynı tokenı geri satış (önce tam miktar onayı)", async () => {
  assert.ok(alinan > 0n, "alım testi token getirmedi");
  const r = await korumaliTakas({ token: AERO, side: "sell", amount: alinan.toString(), taker: TAKER, feeReceiver: UCRET_ALICI, slippageBps: 200, excludeRFQ: true }, { okur, kontrolEt });
  assert.ok(r.approval, "onay işlemi bekleniyordu");
  await gonder(r.approval);
  const e0 = await eth(TAKER), u0 = await eth(UCRET_ALICI);
  const rc = await gonder(r.transaction);
  const gaz = rc.gasUsed * rc.effectiveGasPrice;
  const gelen = (await eth(TAKER)) - e0 + gaz;
  const ucret = (await eth(UCRET_ALICI)) - u0;
  assert.ok(gelen >= BigInt(r.quote.minAmountOut), `gelen ${gelen} < asgari ${r.quote.minAmountOut}`);
  assert.ok(ucret > 0n, "ücret alınmadı");
  return `${formatEther(gelen)} ETH geri geldi (asgari ${formatEther(BigInt(r.quote.minAmountOut))}); ücret ${formatEther(ucret)} ETH (oran ${((Number(ucret) / Number(gelen + ucret)) * 100).toFixed(3)}%)`;
});
await k("teşhis: aynı satışın türevleri (Velora)", async () => {
  const bak = () => okur.readContract({ address: AERO, abi: ERC20, functionName: "balanceOf", args: [TAKER] }), B = await bak(), s = []; if (!B) return "bakiye yok"; const anlik = await rpc("evm_snapshot");
  for (const [ad, m] of [["tamamı", B], ["1 wei eksik", B - 1n], ["yarısı", B / 2n]]) { const id = await rpc("evm_snapshot"); try { const r = await korumaliTakas({ token: AERO, side: "sell", amount: m.toString(), taker: TAKER, feeReceiver: UCRET_ALICI, slippageBps: 200, provider: "velora" }, { okur, kontrolEt }); if (r.approval) await gonder(r.approval); await gonder(r.transaction); s.push(ad + " geçti " + r.transaction.data.slice(0, 10)); } catch (e) { s.push(ad + " " + e.message.slice(0, 260)); } await rpc("evm_revert", [id]); }
  return s.join(" | ");
});
await k("dolandırıcılık hafızasındaki rug tokenı: işlem üretilmez", async () => {
  const rug = readFileSync("../hafiza/rugler.jsonl", "utf8").trim().split("\n").map((s) => JSON.parse(s)).filter((x) => x.tur === "uniswap-v2").pop();
  assert.ok(rug, "hafızada V2 rug kaydı yok");
  const r = await korumaliTakas({ token: rug.token, side: "buy", amount: String(10n ** 16n), taker: TAKER, feeReceiver: UCRET_ALICI }, { okur, kontrolEt });
  assert.equal(r.decision, "BLOCK", JSON.stringify(r.tokenCheck));
  assert.equal(r.transaction, null);
  return `BLOCK (${r.tokenCheck.risks.map((x) => x.code).join(", ")})`;
});
await k("OpenOcean yolu: 0,01 ETH'lik alım (KyberSwap'a erişilemediğinde kullanılan sağlayıcı)", async () => {
  let r;
  try { r = await korumaliTakas({ token: AERO, side: "buy", amount: String(10n ** 16n), taker: TAKER, feeReceiver: UCRET_ALICI, slippageBps: 200, provider: "openocean" }, { okur, kontrolEt }); }
  catch (e) { if (/HTTP 403|HTTP 429/.test(e.message)) return "ATLANDI: OpenOcean bu test makinesine erişim vermedi (" + e.message + "); yedek sağlayıcı, canlıda kullanılmıyor"; throw e; }
  assert.equal(r.quote.route, "OpenOcean aggregator");
  const once = await okur.readContract({ address: AERO, abi: ERC20, functionName: "balanceOf", args: [TAKER] });
  const u0 = await eth(UCRET_ALICI);
  await gonder(r.transaction);
  const gelen = (await okur.readContract({ address: AERO, abi: ERC20, functionName: "balanceOf", args: [TAKER] })) - once;
  const ucret = (await eth(UCRET_ALICI)) - u0;
  assert.ok(gelen >= BigInt(r.quote.minAmountOut), `gelen ${gelen} < asgari ${r.quote.minAmountOut}`);
  return `${gelen} AERO-wei geldi (asgari ${r.quote.minAmountOut}); ücret alıcısına ${formatEther(ucret)} ETH`;
});
await k("Velora yolu: 0,01 ETH'lik alım ve geri satış (canlıda kullanılan sağlayıcı)", async () => {
  const r = await korumaliTakas({ token: AERO, side: "buy", amount: String(10n ** 16n), taker: TAKER, feeReceiver: UCRET_ALICI, slippageBps: 200, provider: "velora" }, { okur, kontrolEt });
  assert.equal(r.quote.route, "Velora (ParaSwap) aggregator");
  const once = await okur.readContract({ address: AERO, abi: ERC20, functionName: "balanceOf", args: [TAKER] });
  const u0 = await eth(UCRET_ALICI), a0 = await okur.readContract({ address: AERO, abi: ERC20, functionName: "balanceOf", args: [UCRET_ALICI] });
  await gonder(r.transaction);
  const gelen = (await okur.readContract({ address: AERO, abi: ERC20, functionName: "balanceOf", args: [TAKER] })) - once;
  const ucretEth = (await eth(UCRET_ALICI)) - u0, ucretAero = (await okur.readContract({ address: AERO, abi: ERC20, functionName: "balanceOf", args: [UCRET_ALICI] })) - a0;
  assert.ok(gelen >= BigInt(r.quote.minAmountOut), `gelen ${gelen} < asgari ${r.quote.minAmountOut}`);
  const s = await korumaliTakas({ token: AERO, side: "sell", amount: gelen.toString(), taker: TAKER, feeReceiver: UCRET_ALICI, slippageBps: 200, provider: "velora" }, { okur, kontrolEt });
  if (s.approval) await gonder(s.approval);
  const e0 = await eth(TAKER), u1 = await eth(UCRET_ALICI);
  const rc = await gonder(s.transaction);
  const geri = (await eth(TAKER)) - e0 + rc.gasUsed * rc.effectiveGasPrice;
  const ucret2 = (await eth(UCRET_ALICI)) - u1;
  assert.ok(geri >= BigInt(s.quote.minAmountOut), `geri ${geri} < asgari ${s.quote.minAmountOut}`);
  const ucretAero2 = (await okur.readContract({ address: AERO, abi: ERC20, functionName: "balanceOf", args: [UCRET_ALICI] })) - a0;
  assert.ok(ucretEth > 0n || ucretAero > 0n, "alımda ücret alıcısına hiçbir şey gelmedi");
  assert.ok(ucret2 > 0n || ucretAero2 > ucretAero, "satışta ücret alıcısına hiçbir şey gelmedi");
  return `alım: ${gelen} AERO-wei (ücret alıcısı ETH +${formatEther(ucretEth)}, AERO +${ucretAero}); satış: ${formatEther(geri)} ETH geri (ücret alıcısı ETH +${formatEther(ucret2)}, AERO toplam +${ucretAero2})`;
});
const { derinFiyat } = await import("../src/derin.js"); const canli = createPublicClient({ chain: base, transport: http("https://mainnet.base.org", { timeout: 30000, retryCount: 4 }) }), fiyat = async (t) => (/^0x833589fc/i.test(t) ? 1 : (await derinFiyat(canli, BASE_LP, t).catch((e) => { console.log("    fiyat hatası", e.message); throw e; })).priceUsd);
await k("Uniswap yedek yolu: ETH → USDC → AERO → ETH, ücretli ve ücretsiz", async () => {
  const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", bak = (t, a) => (t === "ETH" ? eth(a) : okur.readContract({ address: t, abi: ERC20, functionName: "balanceOf", args: [a] })), guvenli = async () => ({ verdict: "SAFE", score: 100, risks: [] }), not = []; let elde = 10n ** 16n;
  for (const feeBps of [50, 0]) { elde = 10n ** 16n; for (const [token, side, kv, giren, cikan] of [[USDC, "buy", "ETH", "ETH", USDC], [AERO, "buy", "USDC", USDC, AERO], [AERO, "sell", "ETH", AERO, "ETH"]]) {
    const r = await korumaliTakas({ token, side, with: kv, amount: elde.toString(), taker: TAKER, feeReceiver: UCRET_ALICI, feeBps, provider: "uniswap" }, { okur, kontrolEt: guvenli, fiyat }); assert.equal(r.quote.route, "Uniswap V3"); if (r.approval) await gonder(r.approval);
    const a0 = await bak(cikan, TAKER), u0 = await bak(cikan, UCRET_ALICI), g0 = await bak(giren, TAKER), rc = await gonder(r.transaction), gaz = rc.gasUsed * rc.effectiveGasPrice, gelen = (await bak(cikan, TAKER)) - a0 + (cikan === "ETH" ? gaz : 0n), pay = (await bak(cikan, UCRET_ALICI)) - u0, giden = g0 - (await bak(giren, TAKER)) - (giren === "ETH" ? gaz : 0n);
    assert.ok(giden >= elde && giden - elde < 10n ** 13n, `giden ${giden} elde ${elde} gaz ${gaz} l1 ${rc.l1Fee}`); assert.ok(gelen >= BigInt(r.quote.minAmountOut), `gelen ${gelen} < asgari ${r.quote.minAmountOut}`); const oran = Number(pay) / Number(gelen + pay); assert.ok(Math.abs(oran - feeBps / 10000) < 1e-5, "pay oranı " + oran); elde = gelen; not.push(`${feeBps}bps ${giren.slice(0, 5)}→${cikan.slice(0, 5)} ${r.quote.amountInUsd}$→${r.quote.amountOutUsd}$ pay %${(oran * 100).toFixed(3)}`); } }
  return not.join("; ");
});
await k("USDC ile alım ve USDC karşılığında satış (Velora)", async () => {
  // Test hesabına USDC: Morpho Blue'nun çataldaki bakiyesinden taklitle aktarım
  const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", MORPHO = "0xBBBBBbbBBb9cC5e90e3b3Af64bdAF62C37EEFFCb";
  await rpc("anvil_impersonateAccount", [MORPHO]); await rpc("anvil_setBalance", [MORPHO, "0x" + (10n ** 18n).toString(16)]);
  const TR = parseAbi(["function transfer(address,uint256) returns (bool)"]);
  const { encodeFunctionData } = await import("viem");
  const h = await rpc("eth_sendTransaction", [{ from: MORPHO, to: USDC, data: encodeFunctionData({ abi: TR, functionName: "transfer", args: [TAKER, 20_000_000n] }) }]);
  await okur.waitForTransactionReceipt({ hash: h });
  const r = await korumaliTakas({ token: AERO, side: "buy", with: "USDC", amount: "10000000", taker: TAKER, feeReceiver: UCRET_ALICI, slippageBps: 200, provider: "velora" }, { okur, kontrolEt });
  assert.ok(r.approval, "USDC onayı bekleniyordu");
  await gonder(r.approval);
  const a0 = await okur.readContract({ address: AERO, abi: ERC20, functionName: "balanceOf", args: [TAKER] });
  await gonder(r.transaction);
  const gelen = (await okur.readContract({ address: AERO, abi: ERC20, functionName: "balanceOf", args: [TAKER] })) - a0;
  assert.ok(gelen >= BigInt(r.quote.minAmountOut), `gelen ${gelen} < asgari ${r.quote.minAmountOut}`);
  const s = await korumaliTakas({ token: AERO, side: "sell", with: "USDC", amount: gelen.toString(), taker: TAKER, feeReceiver: UCRET_ALICI, slippageBps: 200, provider: "velora" }, { okur, kontrolEt });
  if (s.approval) await gonder(s.approval);
  const u0 = await okur.readContract({ address: USDC, abi: ERC20, functionName: "balanceOf", args: [TAKER] });
  await gonder(s.transaction);
  const geri = (await okur.readContract({ address: USDC, abi: ERC20, functionName: "balanceOf", args: [TAKER] })) - u0;
  assert.ok(geri >= BigInt(s.quote.minAmountOut), `geri ${geri} < asgari ${s.quote.minAmountOut}`);
  return `10 USDC → ${gelen} AERO-wei → ${Number(geri) / 1e6} USDC geri`;
});
if (process.env.CIKTI) writeFileSync(process.env.CIKTI, JSON.stringify(sonuc, null, 1));
console.log(hata ? `takas-catal: ${hata} hata` : `takas-catal: ${sonuc.testler.length}/${sonuc.testler.length}`);
process.exit(hata ? 1 : 0);
