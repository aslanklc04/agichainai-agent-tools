import assert from "node:assert"; import { ARAMA_AD, aramaAdi } from "../src/arama-ad.js";
const adlar = new Set(); for (const [y, [ad, c]] of Object.entries(ARAMA_AD)) { assert.match(ad, /^[\x20-\x7e]{4,32}$/, y); assert.ok(!adlar.has(ad), "aynı ad " + ad); adlar.add(ad); assert.ok(c.length <= 110 && /[.?]$/.test(c), y); }
const k = (y, d) => aramaAdi({ url: "https://a.test" + y, description: d, serviceName: "Eski", tags: ["x"] });
assert.equal(k("/base/gas", "Live.").description, "Base gas price and gas fees. Live."); assert.equal(k("/base/gas", "x").serviceName, "Base gas price"); assert.deepEqual(k("/lp-lock", "Aynı."), { url: "https://a.test/lp-lock", description: "Aynı.", serviceName: "Eski", tags: ["x"] });
const u = k("/token-check", "Cümle burada biter. ".repeat(40)); assert.ok(u.description.length <= 500 && u.description.endsWith("biter.")); assert.ok(k("/lp-lock", "a".repeat(600)).description.length === 500); assert.equal(aramaAdi(undefined), undefined);
console.log("arama-ad: tamam");
