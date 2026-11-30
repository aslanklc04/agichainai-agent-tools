const assert = require("assert");
const { ethers } = require("hardhat");
const SERVIS_KEY = "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6"; // hardhat account #3

describe("Agent Shield (ShieldWallet + ShieldGuard)", function () {
  let insan, ajan, saldirgan, servis, safeSahte, token, cuzdan, guard, kalkanOnayi, hesap, sahteHesap, keccak256, chainId;
  const now = async () => (await ethers.provider.getBlock("latest")).timestamp;
  const RH = "0x" + "ab".repeat(32);

  before(async () => {
    [insan, ajan, saldirgan, servis, safeSahte] = await ethers.getSigners();
    ({ kalkanOnayi } = await import("/home/claude/agichainai-x402/src/shield.js"));
    const acc = await import("/home/claude/agichainai-x402/node_modules/viem/_esm/accounts/index.js");
    ({ keccak256 } = await import("/home/claude/agichainai-x402/node_modules/viem/_esm/index.js"));
    hesap = acc.privateKeyToAccount(SERVIS_KEY);
    sahteHesap = acc.privateKeyToAccount("0x" + "11".repeat(32));
    assert.equal(hesap.address, servis.address);
    chainId = Number((await ethers.provider.getNetwork()).chainId);
    token = await ethers.deployContract("GuvenliToken", ["T", "T", 1_000_000n]);
    cuzdan = await ethers.deployContract("ShieldWallet", [servis.address, insan.address, ajan.address]);
    guard = await ethers.deployContract("ShieldGuard", [servis.address]);
    await token.transfer(await cuzdan.getAddress(), ethers.parseEther("1000"));
  });

  // Helper: what the worker would sign after an ALLOW / WARN verdict
  const onay = async (from, to, data, value = 0n, verdict = "ALLOW", hsp = hesap, ttl = 600) =>
    kalkanOnayi(hsp, { verdict, simulated: true }, { from, to, data, value: value.toString() }, RH, { chainId, simdi: (await now()) * 1000, ttl });
  const transferData = (alici, miktar) => token.interface.encodeFunctionData("transfer", [alici, miktar]);

  it("worker signature and on-chain digest match", async () => {
    const w = await cuzdan.getAddress(), t = await token.getAddress();
    const o = await onay(w, t, transferData(insan.address, 1n));
    const a = o.approval;
    const dz = await cuzdan.approvalDigest(a.account, a.to, a.value, a.dataHash, a.verdict, a.expiresAt, a.requestHash);
    assert.equal(dz, o.digest);
    assert.equal(await cuzdan.recover(dz, o.signature), servis.address);
  });

  it("agent runs a call that has a valid approval; the same approval cannot be reused", async () => {
    const w = await cuzdan.getAddress(), t = await token.getAddress();
    const data = transferData(insan.address, ethers.parseEther("5"));
    const o = await onay(w, t, data);
    const a = o.approval;
    await cuzdan.connect(ajan).execute(t, 0, data, a.verdict, a.expiresAt, a.requestHash, o.signature);
    assert.equal(await token.balanceOf(insan.address) > 0n, true);
    await assert.rejects(cuzdan.connect(ajan).execute(t, 0, data, a.verdict, a.expiresAt, a.requestHash, o.signature), /ApprovalUsed/);
  });

  it("an approval for one call cannot be used for a different call (changed recipient / amount)", async () => {
    const w = await cuzdan.getAddress(), t = await token.getAddress();
    const o = await onay(w, t, transferData(insan.address, 1n));
    const a = o.approval;
    await assert.rejects(cuzdan.connect(ajan).execute(t, 0, transferData(saldirgan.address, 1n), a.verdict, a.expiresAt, a.requestHash, o.signature), /BadSigner/);
    await assert.rejects(cuzdan.connect(ajan).execute(t, 1, transferData(insan.address, 1n), a.verdict, a.expiresAt, a.requestHash, o.signature), /BadSigner/);
  });

  it("refuses: no approval, a fake signer, an expired approval, a non-agent caller", async () => {
    const w = await cuzdan.getAddress(), t = await token.getAddress();
    const data = transferData(saldirgan.address, ethers.parseEther("900"));
    await assert.rejects(cuzdan.connect(ajan).execute(t, 0, data, 1, (await now()) + 600, RH, "0x"), /BadSigner/);
    const sahte = await onay(w, t, data, 0n, "ALLOW", sahteHesap);
    await assert.rejects(cuzdan.connect(ajan).execute(t, 0, data, 1, sahte.approval.expiresAt, RH, sahte.signature), /BadSigner/);
    const kisa = await onay(w, t, data, 0n, "ALLOW", hesap, 5);
    await ethers.provider.send("evm_increaseTime", [10]); await ethers.provider.send("evm_mine", []);
    await assert.rejects(cuzdan.connect(ajan).execute(t, 0, data, 1, kisa.approval.expiresAt, RH, kisa.signature), /ApprovalExpired/);
    const iyi = await onay(w, t, data);
    await assert.rejects(cuzdan.connect(saldirgan).execute(t, 0, data, 1, iyi.approval.expiresAt, RH, iyi.signature), /NotAgent/);
  });

  it("WARN approvals pass only after the guardian opts in", async () => {
    const w = await cuzdan.getAddress(), t = await token.getAddress();
    const data = transferData(insan.address, 2n);
    const o = await onay(w, t, data, 0n, "WARN");
    assert.equal(o.approval.verdict, 2);
    await assert.rejects(cuzdan.connect(ajan).execute(t, 0, data, 2, o.approval.expiresAt, RH, o.signature), /VerdictNotAccepted/);
    await assert.rejects(cuzdan.connect(ajan).setAcceptWarn(true), /NotGuardian/);
    await cuzdan.connect(insan).setAcceptWarn(true);
    await cuzdan.connect(ajan).execute(t, 0, data, 2, o.approval.expiresAt, RH, o.signature);
    await cuzdan.connect(insan).setAcceptWarn(false);
  });

  it("the worker issues nothing for BLOCK, unsimulated or self-calls", async () => {
    const w = await cuzdan.getAddress(), t = await token.getAddress();
    assert.equal((await kalkanOnayi(hesap, { verdict: "BLOCK", simulated: true }, { from: w, to: t }, RH, { chainId })).issued, false);
    assert.equal((await kalkanOnayi(hesap, { verdict: "ALLOW", simulated: false }, { from: w, to: t }, RH, { chainId })).issued, false);
    assert.equal((await kalkanOnayi(hesap, { verdict: "ALLOW", simulated: true }, { from: w, to: w }, RH, { chainId })).issued, false);
  });

  it("the guardian can act without approvals and replace the agent; others cannot", async () => {
    const t = await token.getAddress();
    await cuzdan.connect(insan).guardianExecute(t, 0, transferData(insan.address, 3n));
    await assert.rejects(cuzdan.connect(ajan).guardianExecute(t, 0, transferData(ajan.address, 3n)), /NotGuardian/);
    await cuzdan.connect(insan).setAgent(saldirgan.address);
    assert.equal(await cuzdan.agent(), saldirgan.address);
    await cuzdan.connect(insan).setAgent(ajan.address);
  });

  it("ShieldGuard: a Safe call passes only with a submitted approval, once; delegatecall is refused", async () => {
    const s = safeSahte.address, t = await token.getAddress();
    const data = transferData(insan.address, 7n);
    const Z = ethers.ZeroAddress;
    const kontrol = (from, op = 0, d = data, v = 0) => guard.connect(from).checkTransaction(t, v, d, op, 0, 0, 0, Z, Z, "0x", Z);
    await assert.rejects(kontrol(safeSahte), /NoApproval/);
    const o = await onay(s, t, data);
    const a = o.approval;
    await guard.connect(saldirgan).submit(s, t, 0, a.dataHash, a.verdict, a.expiresAt, a.requestHash, o.signature); // anyone may relay it
    await assert.rejects(kontrol(saldirgan), /NoApproval/); // the approval belongs to that Safe only
    await assert.rejects(kontrol(safeSahte, 0, transferData(saldirgan.address, 7n)), /NoApproval/);
    await assert.rejects(kontrol(safeSahte, 1), /DelegateCallBlocked/);
    await kontrol(safeSahte);
    await assert.rejects(kontrol(safeSahte), /NoApproval/);
    await assert.rejects(guard.submit(s, t, 0, a.dataHash, a.verdict, a.expiresAt, a.requestHash, o.signature), /ApprovalUsed/);
  });

  it("ShieldGuard: the Safe sets its guardian; the guardian can pre-approve admin calls", async () => {
    const s = safeSahte.address, Z = ethers.ZeroAddress;
    await assert.rejects(guard.connect(saldirgan).setGuardian(s, saldirgan.address), /NotAllowed/);
    await guard.connect(safeSahte).setGuardian(s, insan.address);
    const data = "0x1234";
    await guard.connect(insan).guardianApprove(s, s, 0, keccak256(data), (await now()) + 60);
    await guard.connect(safeSahte).checkTransaction(s, 0, data, 0, 0, 0, 0, Z, Z, "0x", Z);
    await assert.rejects(guard.connect(saldirgan).guardianApprove(s, s, 0, keccak256(data), (await now()) + 60), /NotAllowed/);
    // once set, the Safe itself (e.g. a hijacked agent with a service approval) cannot replace the guardian
    await assert.rejects(guard.connect(safeSahte).setGuardian(s, saldirgan.address), /NotAllowed/);
    await guard.connect(insan).setGuardian(s, insan.address);
  });

  it("ShieldGuard: a service approval can never unlock calls to the Safe itself or to the guard", async () => {
    const s = safeSahte.address, g = await guard.getAddress(), Z = ethers.ZeroAddress;
    const data = guard.interface.encodeFunctionData("setGuardian", [s, saldirgan.address]);
    // the worker refuses self-calls; for the guard target, sign directly to prove the contract still refuses
    const o = await onay(s, g, data);
    await guard.submit(s, g, 0, o.approval.dataHash, 1, o.approval.expiresAt, RH, o.signature);
    await assert.rejects(guard.connect(safeSahte).checkTransaction(g, 0, data, 0, 0, 0, 0, Z, Z, "0x", Z), /NotAllowed/);
  });

  it("ShieldWallet: the agent cannot call the wallet itself", async () => {
    const w = await cuzdan.getAddress();
    const data = cuzdan.interface.encodeFunctionData("setAgent", [saldirgan.address]);
    await assert.rejects(cuzdan.connect(ajan).execute(w, 0, data, 1, (await now()) + 60, RH, "0x"), /SelfCall/);
  });

  it("ShieldGuard reports the Safe guard interface id (0xe6d7a83a)", async () => {
    assert.equal(await guard.supportsInterface("0xe6d7a83a"), true);
    assert.equal(await guard.supportsInterface("0x01ffc9a7"), true);
    assert.equal(await guard.supportsInterface("0xffffffff"), false);
  });
});
