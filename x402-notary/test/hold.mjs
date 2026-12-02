// AGI tutma kademesi: son penceredeki en düşük bakiye, token gezdirme (rotasyon) engeli, parçalı log okuma, önbellek
// ve holderDogrula'da geçiş yokken tutma kotası. Yerel hardhat düğümü (agichainai-dex) üzerinde gerçek ERC-20 ile.
import assert from "node:assert";
import fs from "node:fs";
import { spawn } from "node:child_process";
import { createPublicClient, createWalletClient, http, defineChain, parseAbi, parseEther } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { enDusukBakiye, tutmaDurumu, holderDogrula, HOLDER_MESAJ } from "../src/holder.js";

const DEX = process.env.DEX || "/home/claude/agichainai-dex";
const RPC = "http://127.0.0.1:8549";
const chain = defineChain({ id: 31337, name: "hh", nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [RPC] } } });
const ali = privateKeyToAccount("0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80");
const veli = privateKeyToAccount("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
const kemal = privateKeyToAccount("0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a");
const okur = createPublicClient({ chain, transport: http(RPC) });
const dugum = spawn("npx", ["hardhat", "node", "--port", "8549"], { cwd: DEX, stdio: "ignore" });
let n = 0; const ok = (m) => { n++; console.log("  ✔ " + m); };
try {
  for (let i = 0; ; i++) { try { await okur.getBlockNumber(); break; } catch { if (i > 60) throw new Error("hardhat node did not start"); await new Promise((r) => setTimeout(r, 500)); } }
  const a = JSON.parse(fs.readFileSync(`${DEX}/artifacts/contracts/token/GuvenliToken.sol/GuvenliToken.json`));
  const yaz = (h) => createWalletClient({ account: h, chain, transport: http(RPC) });
  const agi = (await okur.waitForTransactionReceipt({ hash: await yaz(ali).deployContract({ abi: a.abi, bytecode: a.bytecode, args: ["AGI", "AGI", 1_000_000_000n] }) })).contractAddress;
  const TOK = parseAbi(["function transfer(address,uint256) returns (bool)"]);
  const gonder = async (kimden, kime, miktar) => okur.waitForTransactionReceipt({ hash: await yaz(kimden).writeContract({ address: agi, abi: TOK, functionName: "transfer", args: [kime.address, parseEther(String(miktar))] }) });
  const kaz = (b) => okur.request({ method: "hardhat_mine", params: ["0x" + b.toString(16)] });
  const P = 10n; // test penceresi: 10 blok
  const min = async (h, parca = 3n) => (await enDusukBakiye({ okur, agi, adres: h.address, pencereBlok: P, parca })).minBalance / 10n ** 18n;

  assert.equal(await min(ali), 0n); ok("basım pencerenin içindeyse en düşük bakiye 0 (yeni edinilmiş sayılır)");
  await kaz(12);
  assert.equal(await min(ali), 1_000_000_000n); ok("pencere boyunca tutulan bakiye tam sayılır");

  await gonder(ali, veli, 200_000);
  assert.equal(await min(veli), 0n); ok("yeni alan cüzdan hemen hak kazanmaz");
  await kaz(11);
  assert.equal(await min(veli), 200_000n); ok("pencere dolunca hak kazanır");

  // Rotasyon: veli 150k'yı kemal'e verip geri alır. İkisi de pencere içinde düşük bakiye görür.
  await gonder(veli, kemal, 150_000); await gonder(kemal, veli, 150_000);
  assert.equal(await min(veli), 50_000n); assert.equal(await min(kemal), 0n); ok("token gezdirme kotayı çoğaltmaz (veli 50k, kemal 0)");

  for (const parca of [1n, 2n, 4n, 100n]) assert.equal(await min(veli, parca), 50_000n);
  ok("parçalı log okuma her parça boyunda aynı sonucu verir");

  await gonder(veli, veli, 10_000);
  assert.equal(await min(veli), 50_000n); ok("kendine transfer bakiyeyi değiştirmez");

  // holderDogrula: geçiş yok, tutma kademesi var.
  const kvm = new Map(); const kv = { get: async (k) => kvm.get(k) ?? null, put: async (k, v) => kvm.set(k, v) };
  const baslik = async (h) => { const z = new Date().toISOString(); return btoa(JSON.stringify({ address: h.address, issuedAt: z, signature: await h.signMessage({ message: HOLDER_MESAJ(h.address, z) }) })); };
  const ort = { okur, kv, agi, minimum: 1_000_000n * 10n ** 18n, gunluk: 20 };
  const tutma = { minimum: 100_000n * 10n ** 18n, gunluk: 2, pencereBlok: P };
  let r = await holderDogrula({ ...ort, baslik: await baslik(veli) });
  assert.equal(r.ok, false); assert.doesNotMatch(r.reason, /hold at least/); ok("tutma seçeneği verilmezse eski davranış (yalnız geçiş)");
  r = await holderDogrula({ ...ort, tutma, baslik: await baslik(veli) });
  assert.equal(r.ok, false); assert.match(r.reason, /hold at least 100000 AGI.*lowest balance in the last 24 h: 50000 AGI/); ok("eşik altı: neden ve en düşük bakiye açıkça yazılır");
  kvm.clear(); await kaz(11);
  r = await holderDogrula({ ...ort, tutma, baslik: await baslik(veli) }); assert.equal(r.ok, true, r.reason); assert.equal(r.type, "agi-hold"); assert.equal(r.passExpiresAt, null); assert.equal(r.remaining, 1);
  r = await holderDogrula({ ...ort, tutma, baslik: await baslik(veli) }); assert.equal(r.ok, true);
  r = await holderDogrula({ ...ort, tutma, baslik: await baslik(veli) }); assert.equal(r.ok, false); assert.match(r.reason, /AGI holding daily limit of 2/); ok("eşik üstü: agi-hold erişimi ve ayrı günlük limit");

  // Önbellek: 1 saat içinde zincir yeniden okunmaz (bakiye düşse bile), sonra okunur.
  await gonder(veli, kemal, 200_000);
  const t1 = await tutmaDurumu({ okur, kv, agi, adres: veli.address, minimum: tutma.minimum, pencereBlok: P });
  assert.equal(t1.cached, true); assert.equal(t1.eligible, true);
  const t2 = await tutmaDurumu({ okur, kv, agi, adres: veli.address, minimum: tutma.minimum, pencereBlok: P, simdiMs: Date.now() + 3601_000 });
  assert.equal(t2.cached, false); assert.equal(t2.eligible, false); ok("durum 1 saat önbellekte; sonra bakiye düşüşü görülür");
  console.log(`hold tier: ${n}/11`);
} finally { dugum.kill(); }
