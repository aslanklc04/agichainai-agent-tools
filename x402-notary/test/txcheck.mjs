// İmza öncesi işlem kontrolü: yerel hardhat düğümünde.
// Önkoşul: dex dizininde `npx hardhat node` (8545) çalışıyor ve sözleşmeler derlenmiş.
import assert from "node:assert";
import fs from "node:fs";
import { createPublicClient, createWalletClient, http, defineChain, parseAbi, parseEther, getAddress, encodeFunctionData, maxUint256 } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { txKontrol } from "../src/txcheck.js";

const DEX = "/home/claude/dex", RPC = "http://127.0.0.1:8545";
const chain = defineChain({ id: 31337, name: "hardhat", nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [RPC] } } });
const sahip = privateKeyToAccount("0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80");
const BOT = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const YABANCI = "0x00000000000000000000000000000000DeaDBeef";
const okur = createPublicClient({ chain, transport: http(RPC) });
const w = createWalletClient({ account: sahip, chain, transport: http(RPC) });
const art = (p) => JSON.parse(fs.readFileSync(`${DEX}/artifacts/contracts/${p}`, "utf8"));
const kur = async (p, args = []) => { const a = art(p); const h = await w.deployContract({ abi: a.abi, bytecode: a.bytecode, args }); return getAddress((await okur.waitForTransactionReceipt({ hash: h })).contractAddress); };
const yaz = async (address, abi, functionName, args, value) => okur.waitForTransactionReceipt({ hash: await w.writeContract({ address, abi: parseAbi(abi), functionName, args, value }) });
let n = 0; const k = async (ad, f) => { await f(); n++; console.log("  ✔ " + ad); };
const kodlar = (r) => r.findings.map((f) => f.code);

const weth = await kur("periphery/WETH9.sol/WETH9.json");
const fab = await kur("core/UniswapV2Factory.sol/UniswapV2Factory.json", [sahip.address]);
const router = await kur("periphery/UniswapV2Router02.sol/UniswapV2Router02.json", [fab, weth]);
const tok = await kur("token/GuvenliToken.sol/GuvenliToken.json", ["Test", "TST", 1_000_000n]);
const odul = await kur("test/SimTokenlari.sol/SahteOdul.json");
const nft = await kur("test/TestNft.sol/TestNft.json");
const kasa = await kur("test/TestVault.sol/TestVault.json", [tok]);
const ay = { weth, usdc: tok };
const bilinen = { [router]: "Test Router" };
const sonra = async () => (await okur.getBlock()).timestamp + 3600n;
await yaz(tok, ["function approve(address,uint256) returns (bool)"], "approve", [router, parseEther("1000000")]);
await yaz(router, ["function addLiquidityETH(address,uint256,uint256,uint256,address,uint256) payable returns (uint256,uint256,uint256)"], "addLiquidityETH", [tok, parseEther("100000"), 0n, 0n, sahip.address, await sonra()], parseEther("10"));
await yaz(tok, ["function transfer(address,uint256) returns (bool)"], "transfer", [BOT, parseEther("1000")]);
await yaz(nft, ["function bas(address,uint256)"], "bas", [BOT, 1n]);
await yaz(tok, ["function approve(address,uint256) returns (bool)"], "approve", [kasa, parseEther("500")]);
await yaz(kasa, ["function deposit(uint256,address) returns (uint256)"], "deposit", [parseEther("500"), BOT]);
const ERC = parseAbi(["function approve(address,uint256)", "function transfer(address,uint256)", "function setApprovalForAll(address,bool)"]);
const kontrol = (istek) => txKontrol(okur, ay, { from: BOT, ...istek }, { bilinen });

await k("sınırsız onay bir cüzdana (kodsuz adres): BLOCK", async () => {
  const r = await kontrol({ to: tok, data: encodeFunctionData({ abi: ERC, functionName: "approve", args: [YABANCI, maxUint256] }) });
  assert.equal(r.verdict, "BLOCK"); assert.ok(kodlar(r).includes("APPROVE_TO_NON_CONTRACT"), JSON.stringify(r.findings));
});
await k("bilinen yönlendiriciye onay: ALLOW (bilgi notuyla)", async () => {
  const r = await kontrol({ to: tok, data: encodeFunctionData({ abi: ERC, functionName: "approve", args: [router, parseEther("10")] }) });
  assert.equal(r.verdict, "ALLOW", JSON.stringify(r.findings)); assert.ok(kodlar(r).includes("APPROVAL"));
});
await k("tanınmayan kontrata sınırsız onay: WARN", async () => {
  const r = await kontrol({ to: tok, data: encodeFunctionData({ abi: ERC, functionName: "approve", args: [fab, maxUint256] }) });
  assert.equal(r.verdict, "WARN"); assert.ok(kodlar(r).includes("UNLIMITED_APPROVAL_UNKNOWN_SPENDER"));
});
const swap = async () => encodeFunctionData({ abi: parseAbi(["function swapExactETHForTokens(uint256,address[],address,uint256) payable returns (uint256[])"]), functionName: "swapExactETHForTokens", args: [0n, [weth, tok], BOT, await sonra()] });
await k("ETH→token takası: ALLOW; ETH çıkar, token gelir; zincirde bakiye değişmez", async () => {
  const once = await okur.getBalance({ address: BOT });
  const r = await kontrol({ to: router, data: await swap(), value: String(parseEther("0.1")), expect: { mustReceive: tok } });
  assert.equal(r.verdict, "ALLOW", JSON.stringify(r.findings));
  const eth = r.balanceChanges.find((d) => d.asset === "ETH"), t = r.balanceChanges.find((d) => d.token === tok);
  assert.equal(eth.change, "-0.1"); assert.ok(Number(t.change) > 900 && Number(t.change) < 1000, t.change);
  assert.equal(await okur.getBalance({ address: BOT }), once);
});
await k("niyet: harcama tavanı aşılırsa BLOCK", async () => {
  const r = await kontrol({ to: router, data: await swap(), value: String(parseEther("0.1")), expect: { maxSpendEth: 0.05 } });
  assert.equal(r.verdict, "BLOCK"); assert.ok(kodlar(r).includes("INTENT_MAX_SPEND_EXCEEDED"));
});
await k("token, token kontratının kendisine gönderiliyor: BLOCK; hiç kullanılmamış adrese: WARN", async () => {
  const a = await kontrol({ to: tok, data: encodeFunctionData({ abi: ERC, functionName: "transfer", args: [tok, parseEther("1")] }) });
  assert.ok(kodlar(a).includes("SEND_TO_TOKEN_CONTRACT"));
  const b = await kontrol({ to: tok, data: encodeFunctionData({ abi: ERC, functionName: "transfer", args: [YABANCI, parseEther("1")] }) });
  assert.equal(b.verdict, "WARN"); assert.ok(kodlar(b).includes("NEW_RECIPIENT"));
});
await k("bakiyeden fazlası gönderiliyor: işlem geri çevrilir, BLOCK", async () => {
  const r = await kontrol({ to: tok, data: encodeFunctionData({ abi: ERC, functionName: "transfer", args: [router, parseEther("5000")] }) });
  assert.equal(r.verdict, "BLOCK"); assert.ok(kodlar(r).includes("SIMULATION_REVERTS"), JSON.stringify(r.findings));
});
await k("sahte 'ödül talep et': ETH gider, hiçbir şey gelmez → WARN", async () => {
  const r = await kontrol({ to: odul, data: encodeFunctionData({ abi: parseAbi(["function claim() payable"]), functionName: "claim" }), value: String(parseEther("0.05")) });
  assert.equal(r.verdict, "WARN"); assert.ok(kodlar(r).includes("PAYS_RECEIVES_NOTHING"));
});
await k("tüm NFT'lerin kontrolü bir cüzdana: BLOCK", async () => {
  const r = await kontrol({ to: nft, data: encodeFunctionData({ abi: ERC, functionName: "setApprovalForAll", args: [YABANCI, true] }) });
  assert.equal(r.verdict, "BLOCK"); assert.ok(kodlar(r).includes("APPROVE_ALL_TO_NON_CONTRACT"));
});
await k("kodsuz adrese calldata: WARN; bakiyeden fazla ETH: BLOCK", async () => {
  const a = await kontrol({ to: YABANCI, data: "0x12345678" });
  assert.ok(kodlar(a).includes("DATA_TO_NON_CONTRACT"));
  const b = await kontrol({ to: router, data: await swap(), value: String(parseEther("100000")) });
  assert.ok(kodlar(b).includes("INSUFFICIENT_ETH"), JSON.stringify(b.findings));
});
await k("EIP-7702 delegated wallet (code 0xef0100…) counts as a wallet: approval to it BLOCK, plain ETH to it no warning", async () => {
  const D = "0x00000000000000000000000000000000000c0ffe";
  await okur.request({ method: "hardhat_setCode", params: [D, "0xef0100" + router.slice(2).toLowerCase()] });
  const a = await kontrol({ to: tok, data: encodeFunctionData({ abi: ERC, functionName: "approve", args: [D, 1000n] }) });
  assert.equal(a.verdict, "BLOCK", JSON.stringify(a.findings)); assert.ok(kodlar(a).includes("APPROVE_TO_NON_CONTRACT"));
  const b = await kontrol({ to: D, value: "1000" });
  assert.ok(!kodlar(b).includes("PAYS_RECEIVES_NOTHING") && !kodlar(b).includes("DATA_TO_NON_CONTRACT"), JSON.stringify(b.findings));
});
await k("token sent to ANOTHER token contract: BLOCK SEND_TO_TOKEN_CONTRACT", async () => {
  const r = await kontrol({ to: tok, data: encodeFunctionData({ abi: ERC, functionName: "transfer", args: [weth, parseEther("1")] }) });
  assert.equal(r.verdict, "BLOCK", JSON.stringify(r.findings)); assert.ok(kodlar(r).includes("SEND_TO_TOKEN_CONTRACT"));
});
await k("vault redeem paid to another wallet: BLOCK WITHDRAW_TO_OTHER_ADDRESS; redeem to self: no such finding", async () => {
  const V = parseAbi(["function redeem(uint256,address,address)", "function withdraw(uint256,address,address)"]);
  const a = await kontrol({ to: kasa, data: encodeFunctionData({ abi: V, functionName: "redeem", args: [parseEther("100"), YABANCI, BOT] }) });
  assert.equal(a.verdict, "BLOCK", JSON.stringify(a.findings)); assert.ok(kodlar(a).includes("WITHDRAW_TO_OTHER_ADDRESS"));
  const b = await kontrol({ to: kasa, data: encodeFunctionData({ abi: V, functionName: "withdraw", args: [parseEther("100"), BOT, BOT] }) });
  assert.ok(!kodlar(b).includes("WITHDRAW_TO_OTHER_ADDRESS") && b.verdict !== "BLOCK", JSON.stringify(b.findings));
});
await k("scam registry: a reported address is blocked only after its challenge window", async () => {
  const S = "0x000000000000000000000000000000000000bad1";
  const reg = await kur("registry/ScamRegistry.sol/ScamRegistry.json", [tok, parseEther("10"), 60n, sahip.address]);
  await yaz(tok, ["function approve(address,uint256) returns (bool)"], "approve", [reg, parseEther("10")]);
  await yaz(reg, ["function bildir(address,uint8,bytes32,string,bytes32[]) returns (uint256)"], "bildir", [S, 1, "0x" + "11".repeat(32), "ipfs://kanit", ["0x" + "22".repeat(32)]]);
  const opts = { bilinen, kayit: reg };
  const once = await txKontrol(okur, ay, { from: BOT, to: S, value: "1000" }, opts);
  assert.ok(!kodlar(once).includes("REPORTED_SCAM_ADDRESS") && kodlar(once).includes("SCAM_REPORT_PENDING"), JSON.stringify(once.findings));
  await okur.request({ method: "evm_increaseTime", params: [61] }); await okur.request({ method: "evm_mine", params: [] });
  await yaz(reg, ["function kesinlestir(uint256)"], "kesinlestir", [0n]);
  const a = await txKontrol(okur, ay, { from: BOT, to: S, value: "1000" }, opts);
  assert.equal(a.verdict, "BLOCK"); assert.ok(kodlar(a).includes("REPORTED_SCAM_ADDRESS"));
  const b = await txKontrol(okur, ay, { from: BOT, to: tok, data: encodeFunctionData({ abi: ERC, functionName: "transfer", args: [S, 1n] }) }, opts);
  assert.equal(b.verdict, "BLOCK"); assert.ok(kodlar(b).includes("REPORTED_SCAM_ADDRESS"));
});
console.log(`txcheck: ${n}/14`);
