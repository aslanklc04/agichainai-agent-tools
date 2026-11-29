// Her ücretli uç noktanın 402 "resource" tanımı x402 v2 şemasına uymalı (ör. en fazla 5 etiket),
// yoksa istemcinin ödeme paketi kolaylaştırıcıda reddedilir.
import assert from "node:assert";
import { ResourceInfoSchema } from "../node_modules/@x402/core/dist/esm/schemas/index.mjs";
import fs from "node:fs";
const kod = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const etiketler = [...kod.matchAll(/tags: (\[[^\]]*\])(\.slice\(0, 5\))?/g)];
assert.ok(etiketler.length >= 8, "tag lists found: " + etiketler.length);
let n = 0;
for (const [, liste, kes] of etiketler) {
  if (liste.includes("...")) { assert.ok(kes, "spread tag list must be sliced to 5"); n++; continue; }
  const t = JSON.parse(liste);
  const r = ResourceInfoSchema.safeParse({ url: "https://x.example/a", description: "d", mimeType: "application/json", serviceName: "AGIChainAI Tx Check", tags: t });
  assert.ok(r.success, liste + " → " + JSON.stringify(r.error?.issues));
  n++;
}
for (const ad of [...kod.matchAll(/serviceName: "([^"]+)"/g)].map((m) => m[1])) assert.ok(ad.length <= 32 && /^[\x20-\x7e]+$/.test(ad), "serviceName: " + ad);
console.log(`kaynak: ${n} tag lists valid, serviceNames ok`);
