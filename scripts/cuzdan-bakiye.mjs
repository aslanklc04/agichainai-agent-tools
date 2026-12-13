// Salt okuma: projenin bilinen cüzdanlarının Base ve Ethereum'daki USDC ve ETH bakiyeleri. İmza yok, işlem yok.
import fs from "node:fs";
const CUZDAN = {
  "Founder (operator)": "0x0F3A5d0f1977c2b3863a6903eD18568C55700426",
  "Treasury": "0xd92c9311941e486a1cE7Ef7f33e5Eb6ae67159d7",
  "Rewards": "0x3FdF54A1D7379Ab484AFdc1Fb3574F67BcC7CaAD",
  "Liquidity reserve": "0xB4D2dBa940336B131a067c4093B1e7Bc845106CD",
  "Service wallet (Worker)": "0x36FBcbB32E384F147919ffbAA918314D9b0C04B6",
};
const AGLAR = {
  base: { rpc: ["https://base-rpc.publicnode.com", "https://mainnet.base.org", "https://base.drpc.org"], usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", agi: "0x77c444d787400be0DCE69626ef1234ce7E0CEE80" },
  ethereum: { rpc: ["https://ethereum-rpc.publicnode.com", "https://eth.drpc.org", "https://cloudflare-eth.com"], usdc: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48" },
};
const cagir = async (ag, method, params) => {
  for (const u of AGLAR[ag].rpc) {
    try {
      const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(8000) }).then((x) => x.json());
      if (r.result !== undefined) return r.result;
    } catch {}
  }
  return null;
};
const bakiye = async (ag, token, adres) => {
  const v = await cagir(ag, "eth_call", [{ to: token, data: "0x70a08231" + adres.slice(2).toLowerCase().padStart(64, "0") }, "latest"]);
  return v == null ? null : BigInt(v);
};
const sonuc = {};
for (const [ad, a] of Object.entries(CUZDAN)) {
  sonuc[ad] = { adres: a };
  for (const ag of Object.keys(AGLAR)) {
    const eth = await cagir(ag, "eth_getBalance", [a, "latest"]);
    const usdc = await bakiye(ag, AGLAR[ag].usdc, a);
    sonuc[ad][ag] = { eth: eth == null ? null : Number(BigInt(eth)) / 1e18, usdc: usdc == null ? null : Number(usdc) / 1e6 };
    if (AGLAR[ag].agi) { const g = await bakiye(ag, AGLAR[ag].agi, a); sonuc[ad][ag].agi = g == null ? null : Number(g / 10n ** 18n); }
  }
}
const gun = new Date().toISOString().slice(0, 10);
fs.mkdirSync("checks", { recursive: true });
fs.writeFileSync(`checks/cuzdanlar-${gun}.json`, JSON.stringify({ at: new Date().toISOString(), sonuc }, null, 1));
console.log(JSON.stringify(sonuc));
