import assert from "node:assert/strict"; import { DatabaseSync } from "node:sqlite"; import { Depo, depoKv } from "../src/depo.js";
const db = new DatabaseSync(":memory:"), sql = { exec: (q, ...a) => { const s = db.prepare(q); return /^\s*SELECT/i.test(q) ? s.all(...a) : (s.run(...a), []); } };
const D = new Depo({ storage: { sql } }), ns = { idFromName: (x) => x, get: () => ({ fetch: (u, o) => D.fetch(new Request(u, o)) }) };
const E = new Map([["w:1", '{"a":1}'], ["w:2", "eski2"], ["say", "41"]]); let kotaDolu = false;
const eski = { get: async (k) => E.get(k) ?? null, delete: async (k) => { if (kotaDolu) throw new Error("KV delete() limit"); E.delete(k); }, put: async () => { throw new Error("KV put() limit exceeded for the day."); }, list: async ({ prefix }) => ({ keys: [...E.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }) };
const kv = depoKv(ns, eski), ad = async (p) => (await kv.list({ prefix: p })).keys.map((x) => x.name).sort();
assert.equal(await kv.get("yok"), null); assert.deepEqual(await kv.get("w:1", "json"), { a: 1 });
await kv.put("say", String(Number(await kv.get("say")) + 1)); assert.equal(await kv.get("say"), "42"); // sayaç eski değerden devam eder, KV'ye yazılmaz
await kv.put("w:2", "yeni2", { expirationTtl: 60 }); await kv.put("w:3", "x"); assert.deepEqual(await ad("w:"), ["w:1", "w:2", "w:3"]); assert.equal(await kv.get("w:2"), "yeni2");
kotaDolu = true; await kv.delete("w:1"); assert.equal(await kv.get("w:1"), null); assert.deepEqual(await ad("w:"), ["w:2", "w:3"]); // KV silemese de geri gelmez
await kv.put("w:3", "x", { expiration: 1000 }); assert.equal(await kv.get("w:3"), null); assert.deepEqual(await ad("w:"), ["w:2"]);
await assert.rejects(kv.put("b", "x".repeat(2_000_000)));
for (let i = 0; i < 3000; i++) await kv.put("n:" + i, "1"); assert.equal((await ad("n:")).length, 3000);
assert.equal((await kv.degerler("n:")).length, 3000); E.set("dd:eski", "e"); await kv.put("dd:yeni", "y"); await kv.put("dd:gecmis", "z", { expiration: 1000 }); assert.deepEqual((await kv.degerler("dd:")).sort(), ["e", "y"]);
// /funnel: biten gün bir kez toplanır, sonra kayıttan okunur; sayılar aynı kalır
const { huniTopla, huniOku, huniSifirla } = await import("../src/huni.js"); huniSifirla(); const T = Date.parse("2026-12-24T12:00:00Z"), dun = T - 864e5, o = { path: "/base/gas", status: 402, odemeli: true, ua: "x402/1", method: "GET" };
await huniTopla(kv, o, dun); await huniTopla(kv, o, dun); const b1 = (await huniOku(kv, 3, T))[1], b2 = (await huniOku(kv, 3, T))[1]; assert.equal(b1.paymentEvents, 2); assert.deepEqual(b1, b2); assert.ok(await kv.get("fz:2026-12-23"));
console.log("depo: tamam");
