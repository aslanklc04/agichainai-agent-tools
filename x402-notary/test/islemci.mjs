// Ağır isteklerin yönlendirilmesi: ne gider, ne kalır, nesne düşerse ne olur.
import assert from "node:assert/strict"; import { agirMi, parca, yonlendir } from "../src/islemci.js";
const R = (y, m = "GET", h = {}, b) => new Request("https://k.test" + y, { method: m, headers: h, ...(b ? { body: b } : {}) });
for (const [y, m, h] of [["/swap", "POST"], ["/swap?sell=ETH&buy=AERO", "GET"], ["/ask?need=x", "GET"], ["/mcp", "POST"], ["/lost-sol?wallet=x", "GET"], ["/lp-lock?token=x", "GET", { "PAYMENT-SIGNATURE": "x" }], ["/token-check?token=x&trial=1", "GET"], ["/base/price?token=x", "GET", { "AGI-HOLDER": "x" }], ["/quick/token-check", "GET"], ["/swap/", "POST"]]) assert.equal(agirMi(R(y, m, h)), true, m + y);
for (const [y, m] of [["/", "GET"], ["/swap", "GET"], ["/ask", "GET"], ["/lp-lock?token=x", "GET"], ["/openapi.json", "GET"], ["/llms.txt", "GET"], ["/swap", "OPTIONS"], ["/ask?need=x", "HEAD"], ["/visitors", "GET"]]) assert.equal(agirMi(R(y, m)), false, m + y);
assert.equal(parca(R("/ask?need=x")), "dizin"); assert.deepEqual([parca(R("/swap"), 0), parca(R("/swap"), 0.99)], ["zincir-0", "zincir-1"]);
const N = (f) => ({ ISLEMCI: { idFromName: (x) => x, get: (x) => ({ fetch: (r) => f(r, x) }) } }); let yerel = 0; const burada = async (r) => { yerel++; return new Response("yerel " + (r.method === "POST" ? await r.text() : "")); };
assert.equal(await (await yonlendir(R("/swap", "POST", {}, "abc"), N(async (r) => new Response("nesne " + (await r.text()))), burada)).text(), "nesne abc"); assert.equal(yerel, 0);
const dus = N(async (r) => { await r.text(); throw new Error("limit"); }); assert.equal(await (await yonlendir(R("/swap", "POST", {}, "abc"), dus, burada)).text(), "yerel abc"); assert.equal(yerel, 1);
const x = await yonlendir(R("/lp-lock?token=x", "GET", { "PAYMENT-SIGNATURE": "x" }), dus, burada); assert.equal(x.status, 503); assert.equal(yerel, 1, "ödemeli istek iki kez çalışmaz"); assert.equal((await yonlendir(R("/mcp", "POST", {}, "{}"), dus, burada)).status, 503);
assert.equal(await (await yonlendir(R("/swap", "POST", {}, "q"), {}, burada)).text(), "yerel q"); console.log("islemci: tamam");
