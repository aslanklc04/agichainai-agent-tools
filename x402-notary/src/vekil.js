// Vekil sözleşme çözümü ve büyük sahip payı (31 Aralık 2026). Önceden yalnız EIP-1967 yuvası okunuyordu: eski OpenZeppelin vekili (USDC),
// işaretçili (beacon) vekil ve asgari kopya (EIP-1167) arkasındaki mint/pause/blacklist yetkileri görünmüyordu.
const YUVA = { eip1967: "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc", beacon: "0xa3f0ad74e5423aebfd80d3ef4346578335a9a72aeaee59ff6cb3582b35133d50", legacy: "0x7050c9e0f4ca769c69bd3a8ef740bc37934f8e2c036e5a723fd8ee048ed3f8c3" };
const AD = { eip1967: "EIP-1967 proxy", beacon: "beacon proxy", legacy: "older OpenZeppelin proxy", clone: "minimal copy (EIP-1167)" };
const adres = (w) => (w && /^0x[0-9a-f]+$/i.test(w) && BigInt(w) !== 0n ? "0x" + w.slice(2).padStart(64, "0").slice(-40) : null), SIFIR = "0x0000000000000000000000000000000000000000";
const FN = (name, inputs, t) => [{ type: "function", name, stateMutability: "view", inputs: inputs.map((x) => ({ type: x })), outputs: [{ type: t }] }];
/** Kopya: 363d3d373d3d3d363d(6x)<adres>5af43d… ; adres başındaki sıfırlar kısaltılmış olabilir. */
export function kopyaHedefi(kod) { const m = /^0x(?:3d3d3d3d)?363d3d37(?:3d){3}363d([67][0-9a-f])/i.exec(kod || ""); if (!m) return null; const n = parseInt(m[1], 16) - 0x5f; if (n < 12 || n > 20) return null; const h = kod.slice(m[0].length, m[0].length + n * 2); return h.length === n * 2 && kod.slice(m[0].length + n * 2, m[0].length + n * 2 + 4).toLowerCase() === "5af4" ? "0x" + h.padStart(40, "0") : null; }
/** { tur, adres, degisir, ne } ya da null. kodSozu: aynı kodu iki kez istememek için. */
export async function vekilBul(okur, token, kodSozu) {
  const oku = (slot) => okur.getStorageAt({ address: token, slot }).then(adres, () => null);
  const [kod, a, b, c] = await Promise.all([kodSozu, oku(YUVA.eip1967), oku(YUVA.beacon), oku(YUVA.legacy)]), v = (tur, x, degisir) => ({ tur, adres: x, degisir, ne: AD[tur] });
  if (a) return v("eip1967", a, true);
  if (b) { const h = await okur.readContract({ address: b, abi: FN("implementation", [], "address"), functionName: "implementation" }).catch(() => null); if (h && h !== SIFIR) return v("beacon", h, true); }
  if (c) return v("legacy", c, true);
  const k = kopyaHedefi(kod); return k ? v("clone", k, false) : null;
}
/** Sahibin ve ilk basımı alan cüzdanların elindeki pay. Sözleşmeler (havuz, kilit, fabrika) sayılmaz. Yalnız ekler: okunamazsa null. */
export async function buyukSahip(okur, token, { sahip = null, blok = null, gecmis = okur } = {}) {
  try {
    const A = new Map(); if (sahip && !/^0x0{36,}/.test(sahip) && !/dead$/i.test(sahip)) A.set(sahip.toLowerCase(), "owner");
    if (blok !== null && blok !== undefined) { const L = await gecmis.getLogs({ address: token, event: { type: "event", name: "Transfer", inputs: [{ type: "address", name: "from", indexed: true }, { type: "address", name: "to", indexed: true }, { type: "uint256", name: "value" }] }, args: { from: SIFIR }, fromBlock: BigInt(blok), toBlock: BigInt(blok) }).catch(() => []); for (const l of L.slice(0, 5)) { const t = String(l.args?.to || "").toLowerCase(); if (t && !A.has(t) && t !== SIFIR) A.set(t, "first holder"); } }
    if (!A.size) return null;
    const arz = await okur.readContract({ address: token, abi: FN("totalSupply", [], "uint256"), functionName: "totalSupply" }); if (!arz) return null;
    const S = await Promise.all([...A].map(async ([w, rol]) => { const [kod, m] = await Promise.all([okur.getCode({ address: w }).catch(() => "0x01"), okur.readContract({ address: token, abi: FN("balanceOf", ["address"], "uint256"), functionName: "balanceOf", args: [w] }).catch(() => null)]); return m === null || (kod && kod !== "0x" && !/^0xef0100/i.test(kod)) ? null : { address: w, role: rol, percentOfSupply: Number((m * 10000n) / arz) / 100 }; }));
    return S.filter(Boolean).sort((x, y) => y.percentOfSupply - x.percentOfSupply);
  } catch { return null; }
}
const AGLAR = [["Ethereum", "https://ethereum-rpc.publicnode.com"], ["BNB Chain", "https://bsc-rpc.publicnode.com"], ["Arbitrum", "https://arbitrum-one-rpc.publicnode.com"], ["Polygon", "https://polygon-bor-rpc.publicnode.com"]];
/** Base'de olmayan adres hangi ağda? Ajan yanlış ağı denediğini anlasın. */
export async function agBul(token, fetchFn = (u, i) => fetch(u, i)) {
  return (await Promise.all(AGLAR.map(async ([ad, u]) => { try { const r = await fetchFn(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getCode", params: [token, "latest"] }), signal: AbortSignal.timeout(2500) }), k = (await r.json()).result; return k && k !== "0x" && !/^0xef0100/i.test(k) ? ad : null; } catch { return null; } }))).filter(Boolean);
}
