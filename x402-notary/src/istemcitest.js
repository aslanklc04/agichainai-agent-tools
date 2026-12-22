// x402 istemci testi: imzalı bir ödeme başlığını, tahsil ETMEDEN denetler ve reddedilme nedenini açıkça söyler.
// Yalnız bizim test ucumuz için imzalanmış yetkileri kabul eder; başka birine yazılmış yetkiye bakmaz.
import { getAddress, isAddress, parseAbi } from "viem";

const lc = (x) => String(x || "").toLowerCase();
const ABI = parseAbi(["function balanceOf(address) view returns (uint256)", "function authorizationState(address,bytes32) view returns (bool)"]);
const TIPLER = { TransferWithAuthorization: [{ name: "from", type: "address" }, { name: "to", type: "address" }, { name: "value", type: "uint256" }, { name: "validAfter", type: "uint256" }, { name: "validBefore", type: "uint256" }, { name: "nonce", type: "bytes32" }] };
const tam = (x) => { try { return /^\d{1,78}$/.test(String(x)) ? BigInt(x) : null; } catch { return null; } };

export function baslikCoz(h) {
  const s = String(h || "").trim();
  if (!s) return { hata: "no payment header" };
  if (s.length > 20000) return { hata: "payment header is longer than 20,000 characters" };
  let m;
  try { m = new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))); } catch { return { hata: "the header is not valid base64" }; }
  try { const j = JSON.parse(m); return j && typeof j === "object" && !Array.isArray(j) ? { j } : { hata: "the decoded header is not a JSON object" }; } catch { return { hata: "the header is base64, but the content is not JSON" }; }
}

/** Zincire bakmadan yapılan denetimler. */
export function yerelDenetim(j, sart, simdi = Math.floor(Date.now() / 1000)) {
  const checks = [], ekle = (id, ok, detail, fix) => { checks.push({ id, ok, detail, ...(ok || !fix ? {} : { fix }) }); return ok; };
  const v = j.x402Version;
  ekle("version", v === 2, `x402Version ${v === undefined ? "is missing" : JSON.stringify(v).slice(0, 20)}`, "send x402Version 2 and put the payload in the PAYMENT-SIGNATURE header");
  const a = j.accepted && typeof j.accepted === "object" ? j.accepted : null;
  if (ekle("accepted", !!a, a ? "accepted offer included" : "accepted is missing", "copy the offer you chose from the 402 response into accepted, unchanged")) {
    const fark = ["scheme", "network", "asset", "payTo", "amount"].filter((k) => lc(a[k]) !== lc(sart[k]));
    ekle("offerMatches", !fark.length, fark.length ? `accepted differs from our offer in: ${fark.join(", ")}` : "accepted matches our offer", "do not rebuild the offer; copy it from the 402 response");
  }
  const z = j.payload?.authorization, imza = j.payload?.signature;
  if (!ekle("authorization", !!z && typeof z === "object", z ? "EIP-3009 authorization included" : "payload.authorization is missing", "the exact scheme on Base USDC needs payload.authorization and payload.signature")) return { checks, z: null, imza };
  const to = isAddress(String(z.to), { strict: false }) && lc(z.to) === lc(sart.payTo);
  ekle("payee", to, to ? "pays the address in our offer" : "authorization.to is not the payTo in our offer", "set authorization.to to payTo");
  const deger = tam(z.value);
  ekle("amount", deger === BigInt(sart.amount), `authorizes ${deger ?? "an unreadable value"}; the offer is ${sart.amount} (USDC has 6 decimals)`, "set authorization.value to the exact amount, as a decimal string in atomic units");
  const va = tam(z.validAfter), vb = tam(z.validBefore);
  ekle("validAfter", va !== null && va <= BigInt(simdi), va === null ? "validAfter is not an integer" : va <= BigInt(simdi) ? "already valid" : `starts ${va - BigInt(simdi)} s from now`, "use seconds, not milliseconds, and set validAfter to 0 or a few minutes in the past to allow for clock skew");
  const kalan = vb === null ? null : vb - BigInt(simdi);
  ekle("validBefore", kalan !== null && kalan >= 6n, kalan === null ? "validBefore is not an integer" : kalan < 0n ? `expired ${-kalan} s ago` : `${kalan} s left`, "sign right before sending; validBefore = now + maxTimeoutSeconds, in seconds");
  ekle("nonce", /^0x[0-9a-fA-F]{64}$/.test(String(z.nonce)), "nonce must be 32 random bytes in hex", "use a new random 32-byte nonce for every payment");
  ekle("signatureFormat", /^0x([0-9a-fA-F]{2}){65,}$/.test(String(imza)), `signature is ${imza ? Math.max(0, (String(imza).length - 2) / 2) + " bytes" : "missing"}`, "send the full signature: 65 bytes for a normal wallet, longer for a smart wallet");
  return { checks, z, imza };
}

/** Tam teşhis: yerel denetim + imza + bakiye + nonce. Hiçbir şey gönderilmez ya da saklanmaz. */
export async function odemeTeshis({ baslik, sart, okur, simdi }) {
  const c = baslikCoz(baslik);
  const bitir = (checks, ek = {}) => { const ilk = checks.find((x) => x.ok === false); const belirsiz = checks.some((x) => x.ok === null); return { verdict: ilk ? "WOULD_FAIL" : belirsiz ? "UNKNOWN" : "WOULD_SETTLE", ...(ilk ? { cause: ilk.id, detail: ilk.detail, ...(ilk.fix ? { fix: ilk.fix } : {}) } : {}), ...ek, checks }; };
  if (c.hata) return bitir([{ id: "header", ok: false, detail: c.hata, fix: "PAYMENT-SIGNATURE = base64(JSON.stringify(paymentPayload))" }]);
  const { checks, z, imza } = yerelDenetim(c.j, sart, simdi);
  checks.unshift({ id: "header", ok: true, detail: "base64 JSON" });
  // Başkasına yazılmış ya da biçimi bozuk bir yetki için zincire bakılmaz.
  const gerekli = ["payee", "amount", "nonce", "signatureFormat"];
  if (!z || gerekli.some((k) => !checks.find((x) => x.id === k)?.ok) || !isAddress(String(z.from), { strict: false }) || tam(z.validAfter) === null || tam(z.validBefore) === null) {
    if (z && !isAddress(String(z.from), { strict: false })) checks.push({ id: "from", ok: false, detail: "authorization.from is not an address" });
    return bitir(checks);
  }
  const from = getAddress(lc(z.from)), asset = getAddress(lc(sart.asset));
  const message = { from, to: getAddress(lc(z.to)), value: BigInt(z.value), validAfter: BigInt(z.validAfter), validBefore: BigInt(z.validBefore), nonce: z.nonce };
  const alan = { name: sart.extra?.name, version: sart.extra?.version, chainId: Number(sart.network.split(":")[1]), verifyingContract: asset };
  const dene = (domain) => okur.verifyTypedData({ address: from, domain, types: TIPLER, primaryType: "TransferWithAuthorization", message, signature: imza });
  try {
    // Normal cüzdan yerelde doğrulanır; olmazsa akıllı cüzdan olabilir, zincire sorulur.
    if ((await yerelImza(alan, message, imza, from)) || (await dene(alan))) checks.push({ id: "signature", ok: true, detail: "valid for authorization.from" });
    else {
      let neden = "the signature does not match authorization.from and the signed fields", fix = "sign exactly the fields you send, with the wallet in authorization.from";
      const adlar = [...new Set([alan.name, "USD Coin", "USDC"])], hataAdi = (d) => [d.name !== alan.name && `domain name "${d.name}" instead of "${alan.name}"`, d.version !== alan.version && `domain version "${d.version}" instead of "${alan.version}"`, d.chainId !== alan.chainId && `chainId ${d.chainId} instead of ${alan.chainId}`].filter(Boolean).join(" and ");
      dis: for (const name of adlar) for (const version of ["2", "1"]) for (const chainId of [8453, 84532, 1]) {
        const d = { ...alan, name, version, chainId };
        const fark = hataAdi(d);
        if (fark && await yerelImza(d, message, imza, from)) { neden = "signed with " + fark; fix = `use the EIP-712 domain from the offer: name "${alan.name}", version "${alan.version}", chainId ${alan.chainId}, verifyingContract ${asset}`; break dis; }
      }
      checks.push({ id: "signature", ok: false, detail: neden, fix });
    }
  } catch { checks.push({ id: "signature", ok: null, detail: "could not be checked right now" }); }
  const [bak, kul] = await Promise.allSettled([okur.readContract({ address: asset, abi: ABI, functionName: "balanceOf", args: [from] }), okur.readContract({ address: asset, abi: ABI, functionName: "authorizationState", args: [from, z.nonce] })]);
  checks.push(bak.status === "fulfilled" ? { id: "balance", ok: bak.value >= message.value, detail: bak.value >= message.value ? "enough USDC on Base" : `the wallet holds ${bak.value} atomic units of USDC on Base; ${message.value} needed`, ...(bak.value >= message.value ? {} : { fix: "fund authorization.from with USDC on Base (native USDC, not USDbC)" }) } : { id: "balance", ok: null, detail: "could not be read right now" });
  checks.push(kul.status === "fulfilled" ? { id: "nonceUnused", ok: !kul.value, detail: kul.value ? "this nonce was already used" : "nonce not used yet", ...(kul.value ? { fix: "use a new random nonce for every payment" } : {}) } : { id: "nonceUnused", ok: null, detail: "could not be read right now" });
  return bitir(checks);
}

async function yerelImza(domain, message, signature, from) {
  const { recoverTypedDataAddress } = await import("viem");
  try { return lc(await recoverTypedDataAddress({ domain, types: TIPLER, primaryType: "TransferWithAuthorization", message, signature })) === lc(from); } catch { return false; }
}
