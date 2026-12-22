// Aracı gerçek Apify SDK'sıyla yerelde uçtan uca çalıştırır (sahte dizin, olay başı ücret sınırı dahil).
import assert from "node:assert"; import http from "node:http"; import zlib from "node:zlib"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { spawn } from "node:child_process";
const N = 450, veri = Array.from({ length: N }, (_, i) => JSON.stringify({ a: "ashby", s: "acme" + (i % 5), c: "Acme" + (i % 5), i: String(i), t: i % 3 ? "Data Engineer" : "Nurse", l: "Berlin", p: "2026-12-20", u: "https://jobs.ashbyhq.com/a/" + i })).join("\n") + "\n{bozuk\n";
let acik = true; const s = http.createServer((q, r) => { if (!acik) { r.statusCode = 503; return r.end(); } r.end(zlib.gzipSync(veri)); }); await new Promise((r) => s.listen(0, r));
const kos = async (input, ek = {}) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "ak-")); fs.mkdirSync(d + "/key_value_stores/default", { recursive: true }); fs.writeFileSync(d + "/key_value_stores/default/INPUT.json", JSON.stringify(input));
  const c = spawn("node", ["src/main.mjs"], { env: { ...process.env, CRAWLEE_STORAGE_DIR: d, APIFY_LOCAL_STORAGE_DIR: d, CRAWLEE_PURGE_ON_START: "0", INDEX_URL: `http://127.0.0.1:${s.address().port}/`, ...ek } }); let o = ""; c.stdout.on("data", (x) => (o += x)); c.stderr.on("data", (x) => (o += x)); const kod = await new Promise((r) => c.on("exit", r));
  const y = d + "/datasets/default", L = fs.existsSync(y) ? fs.readdirSync(y).filter((f) => /^\d+\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(y + "/" + f))) : []; return { kod, o, L }; };
let r = await kos({ keywords: ["data engineer"], maxResults: 1000 }); assert.equal(r.kod, 0, r.o); assert.equal(r.L.length, 300, r.o); assert.ok(r.L.every((x) => x.title === "Data Engineer" && x.url));
r = await kos({ keywords: ["data engineer"], maxResults: 150 }); assert.equal(r.L.length, 150);
r = await kos({ keywords: ["astronaut"] }); assert.equal(r.kod, 0); assert.equal(r.L.length, 0); assert.match(r.o, /No open jobs matched/);
r = await kos({}); assert.equal(r.kod, 0); assert.match(r.o, /Nothing to search/);
r = await kos({ keywords: ["data engineer"], maxResults: 1000 }, { ACTOR_TEST_PAY_PER_EVENT: "true", ACTOR_MAX_TOTAL_CHARGE_USD: "20" }); console.log("  ücret sınırı 20 $ (testte olay başı 1 $): yazılan", r.L.length); assert.equal(r.kod, 0, r.o); assert.ok(r.L.length <= 20, String(r.L.length)); assert.ok(r.L.length > 0);
r = await kos({ keywords: ["data engineer"], maxResults: 250 }, { ACTOR_TEST_PAY_PER_EVENT: "true", ACTOR_MAX_TOTAL_CHARGE_USD: "100000" }); assert.equal(r.L.length, 250, "ücretli kipte istenen sayı yazılmalı: " + r.L.length); assert.match(r.o, /Done: 250 jobs saved/);
acik = false; r = await kos({ keywords: ["data"] }); assert.notEqual(r.kod, 0); assert.match(r.o, /could not be loaded/);
s.close(); console.log("calistir: tamam");
