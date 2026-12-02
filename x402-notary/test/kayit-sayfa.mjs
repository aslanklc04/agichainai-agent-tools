// End-to-end test of registry/bildir.html: local hardhat chain (chainId 8453) + the real ScamRegistry contract +
// the real evidence checker (kanit.js) + the built page in Chromium with an injected EIP-1193 wallet.
// Prerequisite: the dex repo with ScamRegistry.sol copied to contracts/registry/ and compiled (see DEX below).
import assert from "node:assert";
import fs from "node:fs";
import http from "node:http";
import { spawn } from "node:child_process";
import { createPublicClient, createWalletClient, http as vhttp, defineChain, parseAbi, parseEther, keccak256, stringToHex, getAddress } from "viem";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { kanitDogrula, kanitHash } from "../src/kanit.js";

const DEX = process.env.DEX || "/home/claude/agichainai-dex";
const RPC = "http://127.0.0.1:8547";
const chain = defineChain({ id: 8453, name: "local-base", nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [RPC] } } });
const okur = createPublicClient({ chain, transport: vhttp(RPC) });
const art = (p) => JSON.parse(fs.readFileSync(`${DEX}/artifacts/contracts/${p}`, "utf8"));

let gecen = 0;
const k = async (ad, fn) => { await fn(); gecen++; console.log("  ✔ " + ad); };

const dugum = spawn("npx", ["hardhat", "node", "--port", "8547"], { cwd: DEX, env: { ...process.env, YEREL_CHAIN_ID: "8453" }, stdio: "ignore" });
const sunucular = [];
let tarayici;
try {
  for (let i = 0; ; i++) { try { await okur.getBlockNumber(); break; } catch { if (i > 60) throw new Error("hardhat node did not start"); await new Promise((r) => setTimeout(r, 500)); } }
  const [yonetici, hakem, raportor, kurban, dolandirici, itirazci, masum] = await okur.request({ method: "eth_accounts" });
  const yaz = (a) => createWalletClient({ account: a, chain, transport: vhttp(RPC) });
  const kur = async (p, args = []) => { const a = art(p); const h = await yaz(yonetici).deployContract({ abi: a.abi, bytecode: a.bytecode, args }); return (await okur.waitForTransactionReceipt({ hash: h })).contractAddress; };

  const agi = await kur("test/TestTokenlari.sol/BasitToken.json", ["AGI"]);
  const BOND = parseEther("10000");
  const reg = await kur("registry/ScamRegistry.sol/ScamRegistry.json", [agi, BOND, 48n * 3600n, hakem]);
  const TOK = parseAbi(["function bas(address,uint256)", "function balanceOf(address) view returns (uint256)", "function allowance(address,address) view returns (uint256)"]);
  const REG = art("registry/ScamRegistry.sol/ScamRegistry.json").abi;
  const bekle = (h) => okur.waitForTransactionReceipt({ hash: h });
  for (const a of [raportor, itirazci]) await bekle(await yaz(yonetici).writeContract({ address: agi, abi: TOK, functionName: "bas", args: [a, parseEther("25000")] }));
  // A real victim payment to the scammer, and a payment the "victim" received (not evidence against the target).
  const kurbanTx = await yaz(kurban).sendTransaction({ to: dolandirici, value: parseEther("1") }); await bekle(kurbanTx);
  const tersTx = await yaz(dolandirici).sendTransaction({ to: kurban, value: parseEther("0.1") }); await bekle(tersTx);
  const kurbanTx2 = await yaz(kurban).sendTransaction({ to: masum, value: parseEther("0.5") }); await bekle(kurbanTx2);

  // Evidence-check API: the same code as the Worker's POST /registry/evidence-check.
  const api = http.createServer(async (q, s) => {
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type", "content-type": "application/json" };
    if (q.method === "OPTIONS") { s.writeHead(204, cors); return s.end(); }
    let g = ""; for await (const p of q) g += p;
    let govde = {}; try { govde = JSON.parse(g); } catch {}
    const r = await kanitDogrula(okur, govde);
    s.writeHead(200, cors); s.end(JSON.stringify({ ...r, evidenceHash: kanitHash(govde) }));
  }).listen(8548);
  const sayfa = http.createServer((q, s) => { s.writeHead(200, { "content-type": "text/html" }); s.end(fs.readFileSync(new URL("../../registry/bildir.html", import.meta.url))); }).listen(8549);
  sunucular.push(api, sayfa);

  tarayici = await chromium.launch();
  const p = await tarayici.newPage();
  const hatalar = [];
  p.on("pageerror", (e) => hatalar.push(e.message));
  p.on("dialog", (d) => { if (d.type() === "alert") hatalar.push("alert: " + d.message()); d.accept(); });
  // Injected wallet: forwards to the hardhat node, whose accounts are unlocked. window.__hesap switches the account.
  await p.addInitScript(({ RPC, hesap }) => {
    const dinleyici = {};
    window.__hesap = hesap;
    window.__hesapDegis = (a) => { window.__hesap = a; (dinleyici.accountsChanged || []).forEach((f) => f([a])); };
    window.ethereum = {
      on: (ad, f) => { (dinleyici[ad] ||= []).push(f); },
      async request({ method, params }) {
        if (method === "eth_requestAccounts" || method === "eth_accounts") return [window.__hesap];
        if (method === "wallet_switchEthereumChain") return null;
        const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }).then((x) => x.json());
        if (r.error) { const e = new Error(r.error.message); e.code = r.error.code; e.data = r.error.data; throw e; }
        return r.result;
      },
    };
  }, { RPC, hesap: raportor });
  await p.goto(`http://127.0.0.1:8549/?registry=${reg}&api=http://127.0.0.1:8548&rpc=${RPC}`);
  const durumBekle = async (sec, metin) => p.waitForFunction(([s, m]) => document.querySelector(s)?.textContent.includes(m), [sec, metin], { timeout: 30000 });

  await k("page loads registry parameters without a wallet connection", async () => {
    await durumBekle("#params", "Bond 10,000 AGI");
    assert.match(await p.textContent("#params"), /48 h · 0 entries/);
    assert.match(await p.textContent("#list"), /No entries yet/);
  });

  await k("form errors are listed before any network call", async () => {
    await p.fill("#target", "0x123"); await p.fill("#txs", "0xabc"); await p.click("#check");
    const t = await p.textContent("#checkOut");
    assert.match(t, /Target must be a 0x address/); assert.match(t, /Not a transaction hash/); assert.match(t, /description/);
    assert.equal(await p.isDisabled("#submit"), true);
  });

  await k("evidence that does not move funds to the target is rejected and cannot be submitted", async () => {
    await p.fill("#target", dolandirici); await p.fill("#txs", tersTx); await p.fill("#desc", "Test: payment in the wrong direction.");
    await p.click("#check"); await durumBekle("#checkOut", "Not ready to submit");
    assert.match(await p.textContent("#checkOut"), /sent by the target itself/);
    assert.equal(await p.isDisabled("#submit"), true);
  });

  let belgeMetni;
  await k("valid evidence: accept, hash matches the server, JSON shown in canonical key order", async () => {
    await p.fill("#txs", `${kurbanTx}\n${kurbanTx.toUpperCase().replace("0X", "0x")}`); // duplicate in another case is merged
    await p.fill("#desc", "Test victim sent 1 ETH to this address after a fake airdrop site.");
    await p.selectOption("#category", "1");
    await p.click("#check"); await durumBekle("#checkOut", "Recommendation: accept");
    assert.equal(await p.isDisabled("#submit"), false);
    belgeMetni = JSON.stringify(JSON.parse(await p.textContent("#json")));
    assert.ok(belgeMetni.startsWith('{"version":1,"chainId":8453,"target":"'));
    assert.equal(JSON.parse(belgeMetni).victimTxs.length, 1);
  });

  await k("submitting without the risk acknowledgement is refused", async () => {
    await p.click("#submit"); await durumBekle("#submitOut", "confirm that you have read the risks");
    assert.equal(await okur.readContract({ address: reg, abi: REG, functionName: "kayitSayisi" }), 0n);
  });

  await k("approve exactly the bond, then report: entry 0 on-chain with the evidence inside the tx", async () => {
    await p.check("#ack"); await p.click("#submit"); await durumBekle("#submitOut", "Reported.");
    const x = await okur.readContract({ address: reg, abi: REG, functionName: "kayitlar", args: [0n] });
    assert.equal(x[0].toLowerCase(), dolandirici.toLowerCase()); assert.equal(x[1].toLowerCase(), raportor.toLowerCase());
    assert.equal(x[7], keccak256(stringToHex(belgeMetni)));
    assert.equal(x[8], "data:application/json;charset=utf-8," + encodeURIComponent(belgeMetni));
    assert.equal(await okur.readContract({ address: agi, abi: TOK, functionName: "allowance", args: [raportor, reg] }), 0n); // exact approval used up
    assert.equal(await okur.readContract({ address: agi, abi: TOK, functionName: "balanceOf", args: [reg] }), BOND);
  });

  await k("list shows the entry as pending, Tx Check WARN, evidence hash verified, with victim tx link", async () => {
    await durumBekle("#list", "Pending: challenge window open");
    const t = await p.textContent("#list");
    assert.match(t, /WARN SCAM_REPORT_PENDING/); assert.match(t, /hash ✓/);
    assert.equal(await p.locator(`#list a[href$="${kurbanTx}"]`).count(), 1);
    assert.match(t, /Withdraw my report/); // the reporter sees withdraw
  });

  await k("a second report on the same address is caught before the wallet opens", async () => {
    await p.click("#check"); await durumBekle("#checkOut", "already has an active entry");
    assert.equal(await p.isDisabled("#submit"), true);
  });

  await k("challenge needs a reason; then another wallet challenges with the same bond", async () => {
    await p.evaluate((a) => window.__hesapDegis(a), itirazci);
    await durumBekle("#wallet", getAddress(itirazci).slice(-4)); await p.waitForTimeout(800);
    await p.locator("#list summary", { hasText: "Challenge" }).click();
    await p.locator("#list textarea").fill("too short");
    await p.locator("#list button", { hasText: "Challenge (locks" }).click();
    await durumBekle("#list", "at least 20 characters");
    const gerekce = "The 1 ETH was a normal OTC trade; chat log published at example.org/otc.";
    await p.locator("#list textarea").fill(gerekce);
    await p.locator("#list button", { hasText: "Challenge (locks" }).click();
    await durumBekle("#list", "Challenged: waiting for the arbiter");
    // The result stays visible after the list re-renders, with a prefilled GitHub issue carrying the exact text and hash.
    const h = keccak256(stringToHex(gerekce));
    assert.match(await p.textContent("#listOut"), new RegExp("Reason hash " + h));
    const link = new URL(await p.getAttribute("#reasonIssue", "href"));
    assert.equal(link.origin + link.pathname, "https://github.com/aslanklc04/agichainai-agent-tools/issues/new");
    assert.equal(link.searchParams.get("title"), "Registry entry #0: challenge reason");
    assert.ok(link.searchParams.get("body").includes(gerekce) && link.searchParams.get("body").includes(h));
    await p.locator("#list summary", { hasText: "Hash a reason" }).click();
    await p.locator("#list details:has(summary:text('Hash a reason')) textarea").fill("  " + gerekce + "\n");
    await p.locator("#list button", { hasText: "Compute hash" }).click();
    await durumBekle("#list", h);
    assert.equal(await okur.readContract({ address: reg, abi: REG, functionName: "kayitlar", args: [0n] }).then((x) => x[4]), 2);
    assert.equal(await okur.readContract({ address: agi, abi: TOK, functionName: "balanceOf", args: [reg] }), 2n * BOND);
  });

  await k("only the arbiter sees ruling buttons; ruling 'correct' keeps the entry and pays the reporter", async () => {
    assert.equal(await p.locator("#list button", { hasText: "Report is correct" }).count(), 0);
    await p.evaluate((a) => window.__hesapDegis(a), hakem);
    await p.locator("#list button", { hasText: "Report is correct" }).waitFor();
    await p.locator("#list button", { hasText: "Report is correct" }).click();
    await durumBekle("#list", "Accepted until");
    assert.match(await p.textContent("#list"), /BLOCK REPORTED_SCAM_ADDRESS/);
    assert.equal(await okur.readContract({ address: agi, abi: TOK, functionName: "balanceOf", args: [raportor] }), parseEther("25000")); // 15000 left + 10000 from the challenger
  });

  await k("a wallet without enough AGI gets a clear message, no transaction", async () => {
    await p.evaluate((a) => window.__hesapDegis(a), masum);
    await durumBekle("#wallet", getAddress(masum).slice(-4)); await p.waitForTimeout(800); // let the list re-render
    await p.locator("#list summary", { hasText: "Request removal" }).click();
    await p.locator("#list textarea").fill("This is my exchange deposit address; funds were returned to the user.");
    await p.locator("#list button", { hasText: "Request removal (locks" }).click();
    await durumBekle("#list", "locks the same bond");
  });

  await k("second report as a different reporter; finalize after 48 h by anyone", async () => {
    await p.evaluate((a) => window.__hesapDegis(a), raportor);
    await durumBekle("#wallet", getAddress(raportor).slice(-4)); await p.waitForTimeout(800);
    await p.fill("#target", masum); await p.fill("#txs", kurbanTx2); await p.fill("#desc", "Second test entry, will be finalized after the window.");
    await p.click("#check"); await durumBekle("#checkOut", "Recommendation: accept");
    await p.click("#submit"); await durumBekle("#submitOut", "Reported.");
    await okur.request({ method: "evm_increaseTime", params: [49 * 3600] }); await okur.request({ method: "evm_mine", params: [] });
    await p.click("#refresh"); await durumBekle("#list", "window over, can be finalized");
    await p.locator("#list button", { hasText: "Finalize" }).click();
    await durumBekle("#list", "Finalized");
    assert.equal(await okur.readContract({ address: reg, abi: REG, functionName: "isFlagged", args: [masum] }), true);
  });

  await k("hostile entry data is shown as text: no script runs, no javascript: link", async () => {
    // Written straight to the contract, as anyone could.
    await bekle(await yaz(itirazci).writeContract({ address: agi, abi: TOK, functionName: "bas", args: [itirazci, BOND] }));
    await bekle(await yaz(itirazci).writeContract({ address: agi, abi: parseAbi(["function approve(address,uint256)"]), functionName: "approve", args: [reg, BOND] }));
    const kotu = JSON.stringify({ version: 1, description: '<img src=x onerror="alert(1)">', victimTxs: ['"><script>alert(2)</script>'] });
    await bekle(await yaz(itirazci).writeContract({ address: reg, abi: REG, functionName: "bildir", args: [kurban, 9, keccak256(stringToHex("x")), "data:application/json;charset=utf-8," + encodeURIComponent(kotu), [kurbanTx]] }));
    await bekle(await yaz(itirazci).writeContract({ address: agi, abi: TOK, functionName: "bas", args: [itirazci, BOND] }));
    await bekle(await yaz(itirazci).writeContract({ address: agi, abi: parseAbi(["function approve(address,uint256)"]), functionName: "approve", args: [reg, BOND] }));
    await bekle(await yaz(itirazci).writeContract({ address: reg, abi: REG, functionName: "bildir", args: [itirazci === raportor ? kurban : yonetici, 9, keccak256(stringToHex("y")), "javascript:alert(3)", [kurbanTx]] }));
    await p.click("#refresh"); await durumBekle("#params", "4 entries");
    await p.locator("#list details summary", { hasText: "does NOT match" }).first().click();
    await p.waitForTimeout(500);
    assert.equal(await p.locator('#list a[href^="javascript"]').count(), 0);
    assert.equal(await p.locator("#list img").count(), 0);
    assert.match(await p.textContent("#list"), /<img src=x onerror/);
    assert.deepEqual(hatalar, []);
  });

  console.log(`\nregistry page: ${gecen}/13 passed`);
  assert.equal(gecen, 13);
} finally {
  await tarayici?.close();
  for (const s of sunucular) s.close();
  dugum.kill();
}
