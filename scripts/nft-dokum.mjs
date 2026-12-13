// Salt okuma: AGI likiditesinin nerede ve ne kadarının kilitli olduğunu zincirden okur.
//  - Uniswap V3 ve Aerodrome Slipstream (güncel dağıtım) pozisyon NFT'leri: hangi proje cüzdanında, hangi havuz, likidite > 0 mı
//  - Kendi borsamızın AGI/WETH V2 havuz payları (LP): toplam arz, kilit sözleşmesindeki aktif kilitler ve bitiş tarihleri
// İmza yok, işlem yok.
import fs from "node:fs";
const RPC = ["https://base-rpc.publicnode.com", "https://mainnet.base.org", "https://base.drpc.org"];
const CUZDAN = { Founder: "0x0F3A5d0f1977c2b3863a6903eD18568C55700426", Treasury: "0xd92c9311941e486a1cE7Ef7f33e5Eb6ae67159d7", Rewards: "0x3FdF54A1D7379Ab484AFdc1Fb3574F67BcC7CaAD", "Liquidity reserve": "0xB4D2dBa940336B131a067c4093B1e7Bc845106CD", Service: "0x36FBcbB32E384F147919ffbAA918314D9b0C04B6" };
const NPM = { "Uniswap V3": "0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1", "Aerodrome Slipstream": "0xe1f8cd9AC4e4A65F54f38a5CdAfCA44f6dD68b53" };
const AGI = "0x77c444d787400be0DCE69626ef1234ce7E0CEE80", WETH = "0x4200000000000000000000000000000000000006";
const FACTORY = "0xCD7B0C7EA761565CA5A2444bf1cCcd29A126F824", KILIT = "0x3F6b4d102aFb926cb19Db347D8fE6E6a79eC0E7D";
const p = (a) => a.slice(2).toLowerCase().padStart(64, "0"), n = (x) => BigInt(x).toString(16).padStart(64, "0");
const rpc = async (method, params) => { let son; for (const u of RPC) { try { const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(15000) }).then((x) => x.json()); if (r.result !== undefined) return r.result; son = r.error; } catch (e) { son = String(e); } } throw new Error(JSON.stringify(son).slice(0, 200)); };
const call = (to, data) => rpc("eth_call", [{ to, data }, "latest"]);
const w = (hex, i) => hex.slice(2 + 64 * i, 2 + 64 * (i + 1));
const sel = { balanceOf: "0x70a08231", tokenOfOwnerByIndex: "0x2f745c59", positions: "0x99fbab88", getPair: "0xe6a43905", totalSupply: "0x18160ddd" };
const ks = (s) => "0x" + Buffer.from(s).toString("hex");
const keccakSel = { tokenKilitSayisi: null };
const out = { at: new Date().toISOString(), pozisyonlar: [], v2: {} };
for (const [ad, k] of Object.entries(NPM)) for (const [cad, a] of Object.entries(CUZDAN)) {
  let adet; try { adet = Number(BigInt(await call(k, sel.balanceOf + p(a)))); } catch (e) { out.pozisyonlar.push({ npm: ad, cuzdan: cad, hata: e.message }); continue; }
  for (let i = 0; i < Math.min(adet, 20); i++) {
    const id = BigInt(await call(k, sel.tokenOfOwnerByIndex + p(a) + n(i)));
    const pos = await call(k, sel.positions + n(id));
    // Uniswap: (nonce, operator, token0, token1, fee, tickLower, tickUpper, liquidity, …) · Slipstream: (nonce, operator, token0, token1, tickSpacing, tickLower, tickUpper, liquidity, …)
    out.pozisyonlar.push({ npm: ad, cuzdan: cad, tokenId: id.toString(), token0: "0x" + w(pos, 2).slice(24), token1: "0x" + w(pos, 3).slice(24), likidite: BigInt("0x" + w(pos, 7)).toString() });
  }
}
const cift = "0x" + (await call(FACTORY, sel.getPair + p(AGI) + p(WETH))).slice(26);
const arz = BigInt(await call(cift, sel.totalSupply)), kilitte = BigInt(await call(cift, sel.balanceOf + p(KILIT)));
out.v2 = { cift, lpToplam: arz.toString(), kilitSozlesmesindeki: kilitte.toString(), kilitliYuzde: arz ? Number((kilitte * 10000n) / arz) / 100 : 0, cuzdanlarda: {} };
for (const [cad, a] of Object.entries(CUZDAN)) out.v2.cuzdanlarda[cad] = BigInt(await call(cift, sel.balanceOf + p(a))).toString();
fs.mkdirSync("checks", { recursive: true });
fs.writeFileSync(`checks/likidite-${out.at.slice(0, 10)}.json`, JSON.stringify(out, null, 1));
console.log("NFT " + JSON.stringify(out));
