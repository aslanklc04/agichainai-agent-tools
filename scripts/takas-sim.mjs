// Salt okuma simülasyonu: kurucu cüzdanının /exchange/route.html'deki "ETH → USDC" takası, sayfanın oluşturduğu
// calldata ile aynen eth_call ve eth_estimateGas üzerinden denenir. İmza yok, işlem gönderilmez.
import fs from "node:fs";
const RPC = ["https://base-rpc.publicnode.com", "https://mainnet.base.org", "https://base.drpc.org"];
const KURUCU = "0x0F3A5d0f1977c2b3863a6903eD18568C55700426";
const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", WETH = "0x4200000000000000000000000000000000000006";
const ROUTER = "0x2626664c2603336E57B271c5C0b26F421741e481", QUOTER = "0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a", FEE = 500;
const ORACLE = "0x420000000000000000000000000000000000000F";
const p32 = (h) => h.replace(/^0x/, "").toLowerCase().padStart(64, "0");
const n32 = (n) => BigInt(n).toString(16).padStart(64, "0");
const rpc = async (method, params) => {
  let son;
  for (const u of RPC) {
    try { const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(8000) }).then((x) => x.json()); if (r.result !== undefined) return r.result; son = r.error; } catch (e) { son = String(e); }
  }
  throw new Error(JSON.stringify(son));
};
const sonuc = { at: new Date().toISOString(), kurucu: KURUCU, denemeler: [] };
const eth = BigInt(await rpc("eth_getBalance", [KURUCU, "latest"]));
const gasPrice = BigInt(await rpc("eth_gasPrice", []));
sonuc.kurucuEth = Number(eth) / 1e18;
for (const miktar of ["0.000013", "0.000010", "0.000015"]) {
  const [i, f = ""] = miktar.split(".");
  const wei = BigInt(i) * 10n ** 18n + BigInt((f + "0".repeat(18)).slice(0, 18));
  const d = { ethGirdi: miktar };
  try {
    const q = await rpc("eth_call", [{ to: QUOTER, data: "0xc6a5026a" + p32(WETH) + p32(USDC) + n32(wei) + n32(FEE) + n32(0) }, "latest"]);
    const cikti = BigInt("0x" + q.slice(2, 66));
    d.teklifUsdc = Number(cikti) / 1e6;
    const data = "0x04e45aaf" + p32(WETH) + p32(USDC) + n32(FEE) + p32(KURUCU) + n32(wei) + n32(cikti * 97n / 100n) + n32(0);
    const tx = { from: KURUCU, to: ROUTER, value: "0x" + wei.toString(16), data };
    const sim = await rpc("eth_call", [tx, "latest"]);
    d.simUsdc = Number(BigInt(sim)) / 1e6;
    const gaz = BigInt(await rpc("eth_estimateGas", [tx]));
    d.gaz = Number(gaz);
    const l1 = BigInt(await rpc("eth_call", [{ to: ORACLE, data: "0xf1c7a58b" + n32((data.length - 2) / 2 + 120) }, "latest"]));
    const l2Ucret = gaz * gasPrice * 12n / 10n;
    d.ucretEthUstSinir = Number(l2Ucret + l1) / 1e18;
    d.kalanEth = Number(eth - wei - l2Ucret - l1) / 1e18;
    d.yeterli = eth > wei + l2Ucret + l1;
    d.calldata = data;
  } catch (e) { d.hata = String(e.message || e).slice(0, 300); }
  sonuc.denemeler.push(d);
}
fs.mkdirSync("checks", { recursive: true });
fs.writeFileSync(`checks/takas-sim-${sonuc.at.slice(0, 10)}.json`, JSON.stringify(sonuc, null, 1));
console.log(JSON.stringify(sonuc));
