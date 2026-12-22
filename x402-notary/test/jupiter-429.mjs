// Jupiter lite-api 429: tek kısa yeniden deneme; ikinci 429 aynen döner; başka adreslere dokunulmaz.
import assert from "node:assert";
import { jupiterYenidenDene } from "../solana/takas.js";
const yanit = (status) => ({ status, headers: { get: () => null }, json: async () => ({}) });
let n = 0;
{ n = 0; const f = jupiterYenidenDene(async () => (++n === 1 ? yanit(429) : yanit(200)), async () => {});
  const r = await f("https://lite-api.jup.ag/swap/v1/swap", {}); assert.equal(r.status, 200); assert.equal(n, 2); console.log("  ✔ 429 sonra 200: bir kez yeniden denenir"); }
{ n = 0; const f = jupiterYenidenDene(async () => { n++; return yanit(429); }, async () => {});
  const r = await f("https://lite-api.jup.ag/swap/v1/quote", {}); assert.equal(r.status, 429); assert.equal(n, 2); console.log("  ✔ iki 429: en fazla 2 istek, hata aynen döner"); }
{ n = 0; const f = jupiterYenidenDene(async () => { n++; return yanit(429); }, async () => {});
  const r = await f("https://api.mainnet-beta.solana.com", {}); assert.equal(r.status, 429); assert.equal(n, 1); console.log("  ✔ Solana RPC'ye dokunulmaz"); }
{ let bek = -1; n = 0; const f = jupiterYenidenDene(async () => (++n === 1 ? { status: 429, headers: { get: () => "30" } } : yanit(200)), async (ms) => { bek = ms; });
  await f("https://lite-api.jup.ag/swap/v1/swap", {}); assert.equal(bek, 2000); console.log("  ✔ Retry-After en fazla 2 sn"); }
console.log("jupiter-429: 4/4");
