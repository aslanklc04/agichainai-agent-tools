// The real /borrow page in a real browser against an anvil fork of Base: counts wallet prompts before and after the
// one-signature flow. Usage: SITE=http://localhost:8765 FORK_RPC=http://127.0.0.1:8545 node test/sayfa-catal.mjs
import assert from "node:assert";
import { writeFileSync, existsSync, readFileSync } from "node:fs";
import { createPublicClient, http, parseAbi, encodeFunctionData, getAddress, toHex } from "viem";
import { base } from "viem/chains";
import { PIYASALAR, BASE, pozisyonOku, ERC20_ABI, MORPHO_ABI } from "../borc/borc.js";
import { akilliCuzdan } from "./cekirdek-cuzdan.mjs";
import { chromium } from "playwright";

const RPC = process.env.FORK_RPC || "http://127.0.0.1:8545", SITE = process.env.SITE || "http://localhost:8765";
const okur = createPublicClient({ chain: base, transport: http(RPC, { timeout: 120000 }), pollingInterval: 200 });
const rpc = (method, params = []) => okur.request({ method, params });
const bal = (t, a) => okur.readContract({ address: t, abi: ERC20_ABI, functionName: "balanceOf", args: [a] });
const KURUCU = "0x0F3A5d0f1977c2b3863a6903eD18568C55700426";
async function ver(a, t, m) {
  await rpc("anvil_impersonateAccount", [BASE.morpho]); await rpc("anvil_setBalance", [BASE.morpho, "0x8ac7230489e80000"]);
  const h = await rpc("eth_sendTransaction", [{ from: BASE.morpho, to: t, data: encodeFunctionData({ abi: parseAbi(["function transfer(address,uint256) returns (bool)"]), functionName: "transfer", args: [a, m] }) }]);
  assert.equal((await okur.waitForTransactionReceipt({ hash: h })).status, "success");
}
const tarayici = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
const sonuc = []; let hata = 0;
/** tur: "akilli" (atomic batching) | "duz" (no EIP-5792) | "reddeder" (wallet declines the upgrade) | "kullanici-hayir" */
async function senaryo(ad, n, { tur, piyasa, teminat, borc = "100", beklenenAc, beklenenKapat, olumsuz }) {
  const u = getAddress("0x" + (0xB61C00000000n + BigInt(n)).toString(16).padStart(40, "d")), P = PIYASALAR[piyasa];
  const ctx = await tarayici.newContext(); const page = await ctx.newPage();
  const hatalar = []; page.on("pageerror", (e) => hatalar.push(String(e).slice(0, 200)));
  try {
    await rpc("anvil_impersonateAccount", [u]); await rpc("anvil_setBalance", [u, toHex(2n * 10n ** 18n)]);
    if (piyasa === "base-cbbtc") await ver(u, P.teminat, 1_000_000n);
    const w = tur === "duz" ? null : await akilliCuzdan(rpc, u, { durum: tur === "reddeder" ? "ready" : "supported", hata: tur === "reddeder" ? 5750 : tur === "kullanici-hayir" ? 4001 : null });
    if (tur === "reddeder") await rpc("anvil_setCode", [u, "0x"]);
    let duzImza = 0;
    await page.exposeFunction("__cuzdan", async (m, p) => {
      try {
        if (m === "eth_requestAccounts" || m === "eth_accounts") return { ok: [u] };
        if (m === "wallet_switchEthereumChain") return { ok: null };
        if (m === "eth_chainId") return { ok: "0x2105" };
        if (m.startsWith("wallet_")) { if (!w) return { kod: -32601, mesaj: "method not found" }; return { ok: await w.request({ method: m, params: p }) }; }
        if (m === "eth_sendTransaction") { duzImza++; return { ok: await rpc(m, [{ ...p[0], gas: "0x5b8d80" }]) }; }
        return { ok: await rpc(m, p) };
      } catch (e) { return { kod: e.code || -32603, mesaj: String(e.message).slice(0, 200) }; }
    });
    await page.addInitScript(() => { window.ethereum = { request: async ({ method, params }) => { const r = await window.__cuzdan(method, params || []); if (r && "kod" in r) throw Object.assign(new Error(r.mesaj), { code: r.kod }); return r.ok; }, on() {}, removeListener() {} }; });
    const ilet = async (route) => { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: route.request().postData() }); await route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*" }, contentType: "application/json", body: await r.text() }); };
    await page.route(/mainnet\.base\.org|base-rpc\.publicnode\.com/, ilet);
    await page.goto(`${SITE}/borrow/?market=${piyasa}`);
    await page.waitForFunction(() => /\$/.test(document.getElementById("fiyat").textContent), null, { timeout: 60000 });
    await page.click("#baglan");
    await page.waitForFunction(() => /0x/.test(document.getElementById("baglan").textContent), null, { timeout: 60000 });
    await page.waitForFunction(() => /·/.test(document.getElementById("bakiye").textContent), null, { timeout: 60000 });
    const not = await page.textContent("#adimNot");
    await page.fill("#teminat", teminat); await page.fill("#borc", borc); await page.check("#anladim");
    const k0 = await bal(P.usdc, KURUCU);
    await page.click("#al");
    const imza = () => duzImza + (w?.sayac.imza || 0);
    const bitti = () => page.waitForFunction(() => ["ok", "hata"].includes(document.getElementById("durum").className), null, { timeout: 90000 });
    await bitti(); const d = await page.textContent("#durum");
    if (olumsuz) { assert.equal(imza(), 0); assert.equal(await bal(P.usdc, u), 0n); assert.ok((await page.getAttribute("#durum", "class")) === "hata"); sonuc.push({ ad, ok: true, not: d }); console.log("  ✔ " + ad); return; }
    assert.match(d, /^Done/, d);
    assert.equal(imza(), beklenenAc, "prompts");
    assert.equal(await bal(P.usdc, u), 98_000_000n); assert.equal((await bal(P.usdc, KURUCU)) - k0, 2_000_000n);
    if (tur === "akilli") assert.match(not, /^One signature/);
    await page.waitForFunction(() => !document.getElementById("poz").classList.contains("gizli"), null, { timeout: 30000 });
    await ver(u, P.usdc, 10_000_000n);
    await page.evaluate(() => { document.getElementById("durum").className = ""; });
    const a = imza(); await page.click("#ode"); await bitti();
    const d2 = await page.textContent("#durum"); assert.match(d2, /^Repaid/, d2);
    const z = await pozisyonOku(okur, { morpho: P.morpho, marketId: P.marketId, kullanici: u });
    assert.equal(z.borc, 0n); assert.equal(z.teminat, 0n); assert.equal(imza() - a, beklenenKapat, "repay prompts");
    const yetki = await okur.readContract({ address: P.morpho, abi: MORPHO_ABI, functionName: "isAuthorized", args: [u, P.blueBundlesV1] });
    if (tur === "akilli") assert.equal(yetki, false);
    assert.deepEqual(hatalar, []);
    sonuc.push({ ad, ok: true, acmaImzasi: beklenenAc, kapatmaImzasi: beklenenKapat, kalanYetki: yetki }); console.log(`  ✔ ${ad}: open ${beklenenAc}, close ${beklenenKapat}`);
  } catch (e) { hata++; sonuc.push({ ad, ok: false, hata: String(e.message).slice(0, 400), sayfa: hatalar, durum: await page.textContent("#durum").catch(() => null) }); console.log("  ✘ " + ad + " " + e.message); }
  await ctx.close();
}
await senaryo("ordinary wallet, cbBTC (as today)", 1, { tur: "duz", piyasa: "base-cbbtc", teminat: "0.01", beklenenAc: 3, beklenenKapat: 2 });
await senaryo("ordinary wallet, ETH (as today)", 2, { tur: "duz", piyasa: "base-weth", teminat: "0.5", beklenenAc: 4, beklenenKapat: 2 });
await senaryo("smart wallet, cbBTC", 3, { tur: "akilli", piyasa: "base-cbbtc", teminat: "0.01", beklenenAc: 1, beklenenKapat: 1 });
await senaryo("smart wallet, ETH", 4, { tur: "akilli", piyasa: "base-weth", teminat: "0.5", beklenenAc: 1, beklenenKapat: 1 });
await senaryo("wallet declines the smart-account upgrade: falls back to separate steps", 5, { tur: "reddeder", piyasa: "base-cbbtc", teminat: "0.01", beklenenAc: 3, beklenenKapat: 2 });
await senaryo("user rejects the signature: nothing is sent", 6, { tur: "kullanici-hayir", piyasa: "base-cbbtc", teminat: "0.01", olumsuz: true });
await tarayici.close();
console.log(`page on fork: ${sonuc.filter((x) => x.ok).length}/${sonuc.length}`);
const f = process.env.CIKTI;
if (f) { const o = existsSync(f) ? JSON.parse(readFileSync(f)) : {}; o.sayfa = sonuc; writeFileSync(f, JSON.stringify(o, null, 1)); }
if (hata) process.exit(1);
