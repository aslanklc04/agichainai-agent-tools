// Sicil veri kalitesi denetimi (salt okuma): toplu (40 adreslik) log sorgusu ile tek adres sorgusu aynı sayıyı veriyor mu?
// Son 2 günde, rastgele 12 satıcı + servis cüzdanımız. Çıktı yalnız sayılar (ödeyen adresi yazılmaz).
import { readFileSync } from "node:fs";
const RPC = (process.env.RPC_URLS || "https://base-rpc.publicnode.com,https://base.llamarpc.com,https://1rpc.io/base,https://mainnet.base.org").split(",");
const USDC = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913", T = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const hx = (n) => "0x" + n.toString(16), pad = (a) => "0x" + a.slice(2).padStart(64, "0");
async function ham(m, p, u) { for (const x of u ? [u] : RPC) { try { const j = await (await fetch(x, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: m, params: p }), signal: AbortSignal.timeout(30000) })).json(); if (j.result !== undefined) return j.result; if (u) return { hata: JSON.stringify(j.error).slice(0, 140) }; } catch (e) { if (u) return { hata: e.message }; } } throw new Error("rpc"); }
const d = JSON.parse(readFileSync("../sicil/ozet.json", "utf8"));
const tum = Object.keys(d.kayitlar);
const secim = ["0x36fbcbb32e384f147919ffbaa918314d9b0c04b6", ...tum.filter((a) => d.kayitlar[a].odeme.odeme > 0).sort(() => Math.random() - 0.5).slice(0, 8), ...tum.sort(() => Math.random() - 0.5).slice(0, 4)];
const N = parseInt(await ham("eth_blockNumber", []), 16), bas = N - 2 * 43200;
const say = async (topics, u) => { let n = 0; for (let a = bas; a <= N; a += 9000) { const r = await ham("eth_getLogs", [{ address: USDC, topics, fromBlock: hx(a), toBlock: hx(Math.min(N, a + 8999)) }], u); if (r.hata) return r.hata; n += r.length; } return n; };
for (const u of RPC) {
  const grup = [...secim, ...tum.filter((a) => !secim.includes(a)).slice(0, 40 - secim.length)];
  const toplu = await say([T, null, grup.map(pad)], u);
  let tekTop = 0, tekler = [];
  for (const a of secim) { const n = await say([T, null, pad(a)], u); tekler.push(n); if (typeof n === "number") tekTop += n; }
  console.log(`DOGRULA ${new URL(u).host}: toplu(40 adres, sadece seçilenler sayılmaz)=${toplu} | tek tek seçilen ${secim.length} adres toplamı=${tekTop} | servis cüzdanı=${tekler[0]} | ilk 5: ${tekler.slice(0, 5).join(",")}`);
}
// Toplu sorgudan seçilenleri say (publicnode)
const grup = [...secim, ...tum.filter((a) => !secim.includes(a)).slice(0, 40 - secim.length)];
let n = 0, sec = new Set(secim);
for (let a = bas; a <= N; a += 9000) { const r = await ham("eth_getLogs", [{ address: USDC, topics: [T, null, grup.map(pad)], fromBlock: hx(a), toBlock: hx(Math.min(N, a + 8999)) }]); n += r.filter((l) => sec.has("0x" + l.topics[2].slice(26))).length; }
console.log(`DOGRULA toplu sorguda seçilenlere giden transfer: ${n}`);
