// Salt okuma: kurucu cüzdanındaki bilinen NFT'leri (Uniswap V3 ve Aerodrome likidite pozisyonları) eth_call ile okur.
// Ücretsiz RPC'ler log aramasına izin vermediği için bilinmeyen (airdrop) NFT'ler buradan bulunamaz. İmza yok.
import fs from "node:fs";
const RPC = ["https://base-rpc.publicnode.com", "https://mainnet.base.org", "https://base.drpc.org"];
const KURUCU = "0x0F3A5d0f1977c2b3863a6903eD18568C55700426";
const NPM = { "Uniswap V3 Positions": "0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1", "Aerodrome Slipstream Positions": "0x827922686190790b37229fd06084350E74485b72" };
const p = (a) => a.slice(2).toLowerCase().padStart(64, "0"), n = (x) => BigInt(x).toString(16).padStart(64, "0");
const rpc = async (method, params) => { let son; for (const u of RPC) { try { const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(15000) }).then((x) => x.json()); if (r.result !== undefined) return r.result; son = r.error; } catch (e) { son = String(e); } } throw new Error(JSON.stringify(son).slice(0, 200)); };
const call = (to, data) => rpc("eth_call", [{ to, data }, "latest"]).catch((e) => "ERR " + e.message);
const w = (hex, i) => hex.slice(2 + 64 * i, 2 + 64 * (i + 1));
const sembol = async (t) => { const r = await call(t, "0x95d89b41"); try { const b = Buffer.from(r.slice(2), "hex"); return b.subarray(64, 64 + Number(BigInt("0x" + b.subarray(32, 64).toString("hex")))).toString(); } catch { return t; } };
const out = { at: new Date().toISOString(), adres: KURUCU, nft: {} };
for (const [ad, k] of Object.entries(NPM)) {
  const bal = await call(k, "0x70a08231" + p(KURUCU));
  const adet = bal.startsWith("0x") ? Number(BigInt(bal)) : bal; out.nft[ad] = { adet, pozisyonlar: [] };
  for (let i = 0; typeof adet === "number" && i < Math.min(adet, 10); i++) {
    const id = BigInt(await call(k, "0x2f745c59" + p(KURUCU) + n(i)));
    const pos = await call(k, "0x99fbab88" + n(id)); // positions(tokenId)
    const t0 = "0x" + w(pos, 2).slice(24), t1 = "0x" + w(pos, 3).slice(24);
    out.nft[ad].pozisyonlar.push({ tokenId: id.toString(), token0: t0, sembol0: await sembol(t0), token1: t1, sembol1: await sembol(t1), ucret: Number(BigInt("0x" + w(pos, 4))), likidite: BigInt("0x" + w(pos, 7)).toString() });
  }
}
fs.mkdirSync("checks", { recursive: true });
fs.writeFileSync(`checks/nft-${out.at.slice(0, 10)}.json`, JSON.stringify(out, null, 1));
console.log("NFT " + JSON.stringify(out));
