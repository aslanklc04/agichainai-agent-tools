// node test/borcalarm.mjs — alert levels, dedupe and the cron scan with an in-memory KV and a fake Base reader.
import assert from "node:assert/strict";
import { bildirilsinMi, alarmEkle, alarmSil, alarmlariTara, seviye } from "../src/borcalarm.js";
const P = (n) => BigInt(n) * 10n ** 16n;
let ok = 0; const t = async (ad, f) => { await f(); ok++; console.log("✓", ad); };

class KV { constructor() { this.m = new Map(); }
  async get(k) { return this.m.get(k) ?? null; } async put(k, v) { this.m.set(k, v); } async delete(k) { this.m.delete(k); }
  async list({ prefix }) { return { keys: [...this.m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }; } }

// Fake reader: 1 cbBTC collateral at oracle price `btc` USD, debt `borcUsd`; LLTV 86%.
function okurYap(state) {
  return { async readContract({ functionName }) {
    if (functionName === "idToMarketParams") return ["0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf", "0x663BECd10daE6C4A3Dcd89F1d76c1174199639B9", "0x46415998764C29aB2a25CbeA6254146D50D22687", 86n * 10n ** 16n];
    if (functionName === "market") return [0n, 0n, 10n ** 12n, 10n ** 18n, 0n, 0n];
    if (functionName === "position") return [0n, BigInt(state.borcUsd) * 10n ** 12n, 10n ** 8n];
    if (functionName === "price") return BigInt(state.btc) * 10n ** 6n * 10n ** 36n / 10n ** 8n;
    throw new Error(functionName);
  } };
}

await t("levels", () => {
  assert.equal(seviye(P(70)), null); assert.equal(seviye(P(73)).ad, "dikkat"); assert.equal(seviye(P(79)).ad, "yuksek"); assert.equal(seviye(P(85)).ad, "acil");
});
await t("dedupe: same level not repeated before its interval, worse level sent at once", () => {
  assert.equal(bildirilsinMi(P(73), null, 0).ad, "dikkat");
  assert.equal(bildirilsinMi(P(74), { ad: "dikkat", t: 0 }, 3600), null);
  assert.equal(bildirilsinMi(P(74), { ad: "dikkat", t: 0 }, 86400).ad, "dikkat");
  assert.equal(bildirilsinMi(P(80), { ad: "dikkat", t: 0 }, 10).ad, "yuksek");
  assert.equal(bildirilsinMi(P(74), { ad: "yuksek", t: 0 }, 10), null);
});
await t("subscribe / limit / unsubscribe", async () => {
  const kv = new KV(); const a = "0x0F3A5d0f1977c2b3863a6903eD18568C55700426";
  const k1 = await alarmEkle(kv, a, 1); await alarmEkle(kv, a, 1); await alarmEkle(kv, a, 1);
  assert.match(k1.topic, /^agichainai-[0-9a-f]{24}$/);
  await assert.rejects(alarmEkle(kv, a, 1));
  assert.equal(await alarmSil(kv, a, k1.topic), true); assert.equal(await alarmSil(kv, a, k1.topic), false);
  await assert.rejects(alarmSil(kv, a, "../x"));
});
await t("cron scan: notifies once, escalates, resets after repay", async () => {
  const kv = new KV(); const a = "0x0F3A5d0f1977c2b3863a6903eD18568C55700426";
  const k = await alarmEkle(kv, a, 0);
  const st = { btc: 50000, borcUsd: 30000 }; const ok_ = okurYap(st); const giden = [];
  const gonder = async (topic, m) => giden.push({ topic, ...m });
  assert.equal((await alarmlariTara(kv, ok_, 100, { gonder })).gonderilen, 0); // 60% LTV
  st.btc = 40000; // 75%
  assert.equal((await alarmlariTara(kv, ok_, 200, { gonder })).gonderilen, 1);
  assert.equal(giden[0].topic, k.topic); assert.match(giden[0].govde, /LTV 75\.0%/);
  assert.equal((await alarmlariTara(kv, ok_, 300, { gonder })).gonderilen, 0); // dedupe
  st.btc = 36000; // 83.3% → urgent
  await alarmlariTara(kv, ok_, 400, { gonder }); assert.equal(giden.at(-1).oncelik, "urgent");
  st.borcUsd = 0; await alarmlariTara(kv, ok_, 500, { gonder });
  assert.equal(JSON.parse(await kv.get(`ba:${a.toLowerCase()}:${k.topic}`)).son, null);
});
await t("Ethereum markets: subscription keeps the market, scan reads that market and labels the alert", async () => {
  const kv = new KV(); const a = "0x0F3A5d0f1977c2b3863a6903eD18568C55700426";
  await assert.rejects(alarmEkle(kv, a, 0, "sol-btc"));
  const k = await alarmEkle(kv, a, 0, "eth-wbtc"); assert.equal(k.piyasa, "eth-wbtc");
  const st = { btc: 40000, borcUsd: 30000 }; const giden = []; const istenen = [];
  await alarmlariTara(kv, (m) => { istenen.push(m); return okurYap(st); }, 100, { gonder: async (topic, m) => giden.push(m) });
  assert.deepEqual(istenen, ["eth-wbtc"]); assert.match(giden[0].govde, /^Ethereum · WBTC: LTV 75\.0%/); assert.match(giden[0].govde, /Add WBTC/);
});
console.log(`${ok}/5 passed`);
