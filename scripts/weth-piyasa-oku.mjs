// Read-only: verify the Base WETH/USDC Morpho market used by /borrow (no viem; raw eth_call).
const RPC = ["https://base-rpc.publicnode.com", "https://mainnet.base.org"];
const MORPHO = "0xBBBBBbbBBb9cC5e90e3b3Af64bdAF62C37EEFFCb", ID = "8793cf302b8ffd655ab97bd1c695dbd967807e8367a65cb2f4edaf1380ba1bda";
const call = async (to, data) => { for (const u of RPC) { try { const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to, data }, "latest"] }) }).then((x) => x.json()); if (r.result) return r.result; } catch {} } return null; };
const mp = await call(MORPHO, "0x2c3c9157" + ID);
const w = (i) => mp.slice(2 + i * 64, 2 + (i + 1) * 64);
const adr = (i) => "0x" + w(i).slice(24);
const oracle = adr(2);
const p = await call(oracle, "0xa035b1fe");
console.log("WETHMARKET " + JSON.stringify({ loan: adr(0), collateral: adr(1), oracle, irm: adr(3), lltv: (BigInt("0x" + w(4)) * 100n / 10n ** 18n).toString() + "%", ethPriceUsd: Number(BigInt(p) * 10n ** 18n / 10n ** 36n) / 1e6 }));
