// Hız sınırı geçicidir, ret değildir.
import assert from "node:assert"; import { oku } from "../src/aletler.js";
const dene = async (durum, h = {}) => { try { await oku("https://example.com/a", { fetchFn: async (u) => String(u).endsWith("robots.txt") ? new Response("", { status: 404 }) : new Response("no", { status: durum, headers: h }) }); } catch (e) { return e; } };
let e = await dene(429, { "retry-after": "30" }); assert.equal(e.gecici, true); assert.match(e.message, /30 seconds/); e = await dene(403, { "x-ratelimit-remaining": "0" }); assert.equal(e.gecici, true); e = await dene(429); assert.match(e.message, /a minute/); e = await dene(403); assert.ok(!e.gecici); assert.match(e.message, /refuses/); console.log("web-sinir: tamam");
