// Geçerli biçimli ama parasız (rastgele, boş) cüzdanlarla imzalı ödemeler: eski (v1) ve yeni (v2) biçim, GET/POST, birkaç hizmet. Para yok; amaç reddin nedeni doğru mu yazıyor.
import { privateKeyToAccount, generatePrivateKey } from "../x402-notary/node_modules/viem/_esm/accounts/index.js";
const K = "https://agichainai-notary.aslanklc04.workers.dev", H = { "content-type": "application/json", "user-agent": "agichainai-live-check" };
const b64 = (x) => Buffer.from(JSON.stringify(x)).toString("base64");
for (const [ad, y, m, g] of [["gas", "/base/gas", "GET"], ["fiyat", "/base/price?token=0x940181a94A35A4569E4529A3CDfB74e38FD98631", "GET"], ["noter", "/notarize", "POST", { hash: "0x" + "ab".repeat(32) }]]) {
  const r = await fetch(K + y, { method: m, headers: H, ...(g ? { body: JSON.stringify(g) } : {}) }), j = await r.json(), a = j.accepts.find((x) => x.network === "eip155:8453");
  for (const tur of ["v2", "v1", "yanlış imza alanı", "eski süre"]) {
    const h = privateKeyToAccount(generatePrivateKey()), t = Math.floor(Date.now() / 1000), au = { from: h.address, to: a.payTo, value: a.amount, validAfter: String(t - 600), validBefore: String(tur === "eski süre" ? t - 60 : t + 100), nonce: generatePrivateKey() };
    const signature = await h.signTypedData({ domain: { name: tur === "yanlış imza alanı" ? "USDC" : a.extra.name, version: a.extra.version, chainId: 8453, verifyingContract: a.asset }, types: { TransferWithAuthorization: [["from", "address"], ["to", "address"], ["value", "uint256"], ["validAfter", "uint256"], ["validBefore", "uint256"], ["nonce", "bytes32"]].map(([name, type]) => ({ name, type })) }, primaryType: "TransferWithAuthorization", message: { ...au, value: BigInt(au.value), validAfter: BigInt(au.validAfter), validBefore: BigInt(au.validBefore) } });
    const p = tur === "v1" ? { x402Version: 1, scheme: "exact", network: "base", payload: { signature, authorization: au } } : { x402Version: 2, accepted: a, resource: j.resource, payload: { signature, authorization: au } }, z = await fetch(K + y, { method: m, headers: { ...H, [tur === "v1" ? "X-PAYMENT" : "PAYMENT-SIGNATURE"]: b64(p) }, ...(g ? { body: JSON.stringify(g) } : {}) }), q = await z.json();
    console.log("####", ad, tur, z.status, JSON.stringify({ hata: String(q.error).slice(0, 400), refused: q.refused }));
  }
}
