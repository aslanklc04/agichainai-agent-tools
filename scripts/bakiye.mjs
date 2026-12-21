// Kurucu cüzdanlarının bakiyesi (salt okuma): Base (ETH, USDC) ve Solana (SOL, token hesapları).
// Amaç: Solana ücret hesaplarını açmaya yetecek gelir birikti mi? Yalnız kurucunun kendi adresleri okunur.
const BASE = process.env.BASE_RPC || "https://base-rpc.publicnode.com";
const SOL = process.env.SOL_RPC || "https://api.mainnet-beta.solana.com";
const KURUCU_BASE = "0x0F3A5d0f1977c2b3863a6903eD18568C55700426";
const KURUCU_SOL = "3fpwFvRoLzH444VYHUPEcEjzHXY19CgRzSGyXTAyVW9C";
const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const rpc = async (u, method, params) => { const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }); const j = await r.json(); if (j.error) throw new Error(JSON.stringify(j.error)); return j.result; };
const eth = Number(BigInt(await rpc(BASE, "eth_getBalance", [KURUCU_BASE, "latest"]))) / 1e18;
const usdc = Number(BigInt(await rpc(BASE, "eth_call", [{ to: USDC, data: "0x70a08231" + KURUCU_BASE.slice(2).toLowerCase().padStart(64, "0") }, "latest"]))) / 1e6;
const sol = (await rpc(SOL, "getBalance", [KURUCU_SOL])).value / 1e9;
const hesaplar = await rpc(SOL, "getTokenAccountsByOwner", [KURUCU_SOL, { programId: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA" }, { encoding: "jsonParsed" }]);
const tokenler = hesaplar.value.map((h) => ({ mint: h.account.data.parsed.info.mint, miktar: h.account.data.parsed.info.tokenAmount.uiAmountString }));
const fiyat = await fetch("https://lite-api.jup.ag/price/v3?ids=So11111111111111111111111111111111111111112").then((r) => r.json()).catch(() => null);
const solUsd = fiyat && fiyat.So11111111111111111111111111111111111111112 ? Number(fiyat.So11111111111111111111111111111111111111112.usdPrice) : null;
// Servis cüzdanı (salt okuma): Bul ve Al ile Satıcı Doğrulaması satıcılara buradan öder; anahtar hiç kullanılmaz.
const SERVIS = "0x36FBcbB32E384F147919ffbAA918314D9b0C04B6";
const servis = { eth: Number(BigInt(await rpc(BASE, "eth_getBalance", [SERVIS, "latest"]))) / 1e18, usdc: Number(BigInt(await rpc(BASE, "eth_call", [{ to: USDC, data: "0x70a08231" + SERVIS.slice(2).toLowerCase().padStart(64, "0") }, "latest"]))) / 1e6 };
const sonuc = { zaman: new Date().toISOString(), servis, base: { eth, usdc }, solana: { sol, tokenler }, solUsd, gerekenSol: 0.006, gerekenUsdTahmini: solUsd ? +(0.006 * solUsd + 1).toFixed(2) : null };
console.log("BAKIYE " + JSON.stringify(sonuc));
