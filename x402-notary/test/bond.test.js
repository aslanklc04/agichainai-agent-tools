const assert = require("assert");
const { ethers } = require("hardhat");
const e = (x) => ethers.parseEther(String(x));
const SERVIS_KEY = "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6"; // hardhat hesap #3

describe("VerdictBond (taslak, yalnızca yerel)", function () {
  let sahip, hakem, talepEden, servis, yabanci, agi, bond, makbuzOlustur, hesap;
  const now = async () => (await ethers.provider.getBlock("latest")).timestamp;
  before(async () => {
    [sahip, hakem, talepEden, servis, yabanci] = await ethers.getSigners();
    ({ makbuzOlustur } = await import("/home/claude/agichainai-x402/src/receipt.js"));
    const { privateKeyToAccount } = await import("/home/claude/agichainai-x402/node_modules/viem/_esm/accounts/index.js");
    hesap = privateKeyToAccount(SERVIS_KEY);
    assert.equal(hesap.address, servis.address);
    agi = await ethers.deployContract("GuvenliToken", ["AGI", "AGI", 1_000_000_000n]);
    bond = await ethers.deployContract("VerdictBond", [await agi.getAddress(), servis.address, hakem.address, sahip.address, e(50_000), 14 * 86400, 7 * 86400]);
    await agi.approve(await bond.getAddress(), e(1_000_000));
    await bond.yatir(e(1_000_000));
  });
  const makbuz = async (ne = "SAFE") => makbuzOlustur(hesap, "token-check", { token: "0x1" }, { verdict: ne, risks: [] }, new Date((await now()) * 1000));

  it("servisin imzası sözleşmede doğrulanır; sahte imza reddedilir", async () => {
    const r = await makbuz();
    assert.equal(await bond.makbuzImzacisi(r.receiptHash, r.signature), servis.address);
    const sahte = await makbuzOlustur((await import("/home/claude/agichainai-x402/node_modules/viem/_esm/accounts/index.js")).privateKeyToAccount("0x" + "11".repeat(32)), "token-check", {}, { verdict: "SAFE" });
    await assert.rejects(bond.connect(talepEden).talepAc(sahte.receiptHash, sahte.signature, await now(), "x"), /GecersizMakbuz/);
  });

  it("talep açılır, hakem tavan içinde öder; aynı makbuza ikinci talep olmaz", async () => {
    const r = await makbuz();
    await bond.connect(talepEden).talepAc(r.receiptHash, r.signature, Math.floor(Date.parse(r.issuedAt) / 1000), "SAFE dendi, 2 saat sonra satış engellendi: tx 0x…");
    await assert.rejects(bond.connect(talepEden).talepAc(r.receiptHash, r.signature, await now(), "y"), /TalepVar/);
    await assert.rejects(bond.connect(yabanci).talepOde(r.receiptHash, e(1)), /YetkiYok/);
    await assert.rejects(bond.connect(hakem).talepOde(r.receiptHash, e(50_001)), /TavanAsildi/);
    await bond.connect(hakem).talepOde(r.receiptHash, e(10_000));
    assert.equal(await agi.balanceOf(talepEden.address), e(10_000));
    await assert.rejects(bond.connect(hakem).talepOde(r.receiptHash, e(1)), /TalepAcikDegil/);
  });

  it("hakem reddedebilir; talep süresi dolmuş makbuz için talep açılmaz", async () => {
    const r = await makbuz();
    await bond.connect(talepEden).talepAc(r.receiptHash, r.signature, await now(), "z");
    await bond.connect(hakem).talepReddet(r.receiptHash, "token SAFE kararından 3 gün sonra güncellendi; karar anında doğruydu");
    const eski = await makbuz();
    await ethers.provider.send("evm_increaseTime", [8 * 86400]); await ethers.provider.send("evm_mine", []);
    await assert.rejects(bond.connect(talepEden).talepAc(eski.receiptHash, eski.signature, Math.floor(Date.parse(eski.issuedAt) / 1000), "geç"), /SureDoldu/);
  });

  it("teminat bekleme süresi dolmadan çekilemez", async () => {
    await assert.rejects(bond.connect(yabanci).cekmeDuyur(e(1)), /YetkiYok/);
    await bond.cekmeDuyur(e(100_000));
    await assert.rejects(bond.cek(), /BeklemeSurmekte/);
    await ethers.provider.send("evm_increaseTime", [14 * 86400 + 1]); await ethers.provider.send("evm_mine", []);
    const once = await agi.balanceOf(sahip.address);
    await bond.cek();
    assert.equal(await agi.balanceOf(sahip.address) - once, e(100_000));
  });
});
