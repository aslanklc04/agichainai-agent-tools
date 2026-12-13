// Salt okuma: kurucunun yönlendirici testini zincirde ve Coinbase dizininde doğrular.
import fs from "node:fs";
const RPC = ["https://base-rpc.publicnode.com", "https://mainnet.base.org", "https://base.drpc.org"];
const KURUCU = "0x0F3A5d0f1977c2b3863a6903eD18568C55700426", SERVIS = "0x36FBcbB32E384F147919ffbAA918314D9b0C04B6";
const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const W = "https://agichainai-notary.aslanklc04.workers.dev";
const t = (a) => "0x" + a.slice(2).toLowerCase().padStart(64, "0");
const rpc = async (method, params) => { let son; for (const u of RPC) { try { const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(10000) }).then((x) => x.json()); if (r.result !== undefined) return r.result; son = r.error; } catch (e) { son = String(e); } } throw new Error(JSON.stringify(son)); };
const out = { at: new Date().toISOString() };
const bas = Number(await rpc("eth_blockNumber", []));
out.blok = bas;
out.kurucu = { eth: Number(BigInt(await rpc("eth_getBalance", [KURUCU, "latest"]))) / 1e18, usdc: Number(BigInt(await rpc("eth_call", [{ to: USDC, data: "0x70a08231" + t(KURUCU).slice(2) }, "latest"]))) / 1e6 };
out.servisUsdc = Number(BigInt(await rpc("eth_call", [{ to: USDC, data: "0x70a08231" + t(SERVIS).slice(2) }, "latest"]))) / 1e6;
// Son ~3 saat (5.400 blok) USDC transferleri: kurucuya gelen ve kurucudan giden
const loglar = async (topics) => { const l = []; for (let b = bas - 5400; b <= bas; b += 1000) { try { l.push(...(await rpc("eth_getLogs", [{ address: USDC, fromBlock: "0x" + b.toString(16), toBlock: "0x" + Math.min(bas, b + 999).toString(16), topics }]))); } catch (e) { l.push({ hata: String(e).slice(0, 100) }); } } return l; };
const bic = (x) => x.hata ? x : { tx: x.transactionHash, blok: Number(x.blockNumber), from: "0x" + x.topics[1].slice(26), to: "0x" + x.topics[2].slice(26), usdc: Number(BigInt(x.data)) / 1e6 };
out.kurucuyaGelen = (await loglar([TRANSFER, null, t(KURUCU)])).map(bic);
out.kurucudanGiden = (await loglar([TRANSFER, t(KURUCU)])).map(bic);
out.servistenGiden = (await loglar([TRANSFER, t(SERVIS)])).map(bic);
// Worker tarafı
const j = async (u) => { try { const r = await fetch(u, { headers: { "user-agent": "agichainai-live-check/1" } }); return await r.json(); } catch (e) { return { hata: String(e) }; } };
out.status = await j(W + "/status");
out.funnelBugun = (await j(W + "/funnel")).days?.[0];
// Coinbase dizini: /route kaynakları
const CDP = "https://api.cdp.coinbase.com/platform/v2/x402/discovery";
const ara = await j(`${CDP}/resources?type=http&payTo=${SERVIS}&limit=100`);
out.dizindeBizim = (ara.items || ara.resources || []).map((x) => ({ url: x.resource?.url || x.resource, upd: x.lastUpdated, q: x.quality }));
for (const q of ["delivery guaranteed web search", "token price USD symbol", "web page markdown", "AGIChainAI Router", "delivery guaranteed token price", "delivery guaranteed markdown web page", "AGIChainAI Router web-extract", "fetch public web page as clean Markdown guaranteed"]) {
  const s = await j(`${CDP}/search?query=${encodeURIComponent(q)}&limit=20`);
  const l = s.items || s.resources || [];
  const i = l.findIndex((x) => JSON.stringify(x).includes("agichainai"));
  (out.aramalar ||= {})[q] = { sonuc: l.length, bizimSira: i >= 0 ? i + 1 : null, bizim: i >= 0 ? (l[i].resource?.url || l[i].resource) : null };
}
fs.mkdirSync("checks", { recursive: true });
fs.writeFileSync(`checks/odeme-dogrula-${out.at.slice(0, 10)}.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out).slice(0, 3000));
