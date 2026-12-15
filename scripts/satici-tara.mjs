// Gentle, read-only sample of x402 sellers listed in Coinbase Bazaar: how often is something wrong that the seller can fix?
// One endpoint per host, a handful of unpaid requests each, no payment, no names in the output (aggregate counts only).
import { writeFileSync, mkdirSync } from "node:fs";
const CDP = "https://api.cdp.coinbase.com/platform/v2/x402";
const UA = "x402-survey/1.0 (read-only, no payment)";
const N = Number(process.env.N || 150);
const al = async (u, o = {}) => {
  const t = Date.now();
  try {
    const r = await fetch(u, { ...o, redirect: "manual", headers: { "user-agent": UA, ...(o.headers || {}) }, signal: AbortSignal.timeout(12000) });
    const b = (await r.text()).slice(0, 3000000);
    return { s: r.status, h: r.headers, b, ms: Date.now() - t };
  } catch (e) { return { s: 0, e: e.name, ms: Date.now() - t, h: new Headers(), b: "" }; }
};
const json = (t) => { try { return JSON.parse(t); } catch { return null; } };

const ilk = json((await al(`${CDP}/discovery/resources?type=http&limit=100`)).b);
const toplam = ilk?.pagination?.total ?? ilk?.total ?? null;
console.log("listing keys", Object.keys(ilk || {}), "total", toplam, "item keys", Object.keys(ilk?.items?.[0] || {}), "quality", JSON.stringify(ilk?.items?.[0]?.quality || null));
const hostlar = new Map(), kalite = [];
const atla = Math.max(1, Math.floor((toplam || 3000) / 30));
for (let i = 0; i < 30; i++) {
  const j = json((await al(`${CDP}/discovery/resources?type=http&limit=100&offset=${i * atla}`)).b);
  for (const x of j?.items || []) {
    const u = x.resource?.url || x.resource;
    if (typeof u !== "string" || !u.startsWith("https://")) continue;
    const h = new URL(u).host;
    if (h.includes("agichainai")) continue;
    if (x.quality) kalite.push({ h, q: x.quality });
    if (!hostlar.has(h)) hostlar.set(h, { u, x });
  }
  await new Promise((r) => setTimeout(r, 700));
}
const secilen = [...hostlar.values()].sort(() => Math.random() - 0.5).slice(0, N);
console.log("unique hosts seen", hostlar.size, "sampled", secilen.length);

// "C" = can stop a payment or the listing; "K" = smaller, still worth fixing.
const sayim = {};
const ekle = (k) => (sayim[k] = (sayim[k] || 0) + 1);
const oku402 = (r) => {
  const h = r.h.get("payment-required");
  const j = h ? json(Buffer.from(h, "base64").toString()) : null;
  return { baslik: !!j, g: j || json(r.b) };
};
let ciddi = 0, kucuk = 0, odenebilir = 0;
const sureler = [];
async function bak({ u, x }) {
  const s = new Set(), beyan = x.accepts || [];
  const m = x.extensions?.bazaar?.info?.input?.method || x.metadata?.input?.method || beyan[0]?.outputSchema?.input?.method || null;
  const yontem = String(m || "GET").toUpperCase() === "POST" ? "POST" : "GET";
  const iste = (y) => al(u, y === "POST" ? { method: "POST", headers: { "content-type": "application/json" }, body: "{}" } : {});
  let r = await iste(yontem);
  if (r.s !== 402 && !m) { const d = await iste("POST"); if (d.s === 402) r = d; }
  sureler.push(r.ms);
  if (r.s === 0) s.add("C unreachable or timeout (12 s)");
  else if (r.s >= 500) s.add("C server error (5xx)");
  else if ([400, 409, 415, 422].includes(r.s)) s.add("C validates input before asking for payment (400/422 instead of 402)");
  else if ([401, 403, 429].includes(r.s)) s.add("C blocked before the 402 (401/403/429)");
  else if ([404, 405, 410].includes(r.s)) s.add("C listed address answers 404/405/410");
  else if (r.s >= 300 && r.s < 400) s.add("C redirects instead of 402");
  else if (r.s !== 402) s.add(`C answers without asking for payment (${r.s})`);
  else {
    const { baslik, g } = oku402(r), a = g?.accepts;
    if (!Array.isArray(a) || !a.length) s.add("C 402 without readable payment options");
    else {
      if (a.some((q) => !q.payTo || !q.asset || !q.network || !(q.amount ?? q.maxAmountRequired))) s.add("C payment option with a missing field");
      else odenebilir++;
      if ((g.x402Version || 1) < 2) s.add("K still x402 v1 only");
      else if (!baslik) s.add("C v2 without the PAYMENT-REQUIRED header");
      if (a.every((q) => /sepolia|84532|devnet|EtWTRABZ/.test(String(q.network)))) s.add("C testnet only");
      const ru = g.resource?.url || a[0]?.resource;
      if (!ru) s.add("K resource address missing");
      else {
        try {
          const p = new URL(ru), q = new URL(u);
          if (p.protocol === "http:") s.add("C resource address says http://");
          else if (p.host !== q.host || p.pathname.replace(/\/$/, "") !== q.pathname.replace(/\/$/, "")) s.add("C resource address differs from the listed one");
        } catch { s.add("C resource address is not a full URL"); }
      }
      const fi = (q) => String(q?.amount ?? q?.maxAmountRequired);
      const ayni = (b, q) => b.network === q.network && String(b.asset).toLowerCase() === String(q.asset).toLowerCase();
      const es = a.find((q) => beyan.some((b) => ayni(b, q)));
      if (es && fi(beyan.find((b) => ayni(b, es))) !== fi(es)) s.add("K price differs from the listing");
      if (!g.extensions?.bazaar) s.add("K no Bazaar extension in the 402");
      const d = g.resource?.description || a[0]?.description || "";
      if (!d) s.add("K no description"); else if (d.length > 500) s.add("K description over 500 characters");
      if (!r.h.get("access-control-allow-origin")) s.add("K no CORS (browser clients cannot pay)");
      if (r.ms > 3000) s.add("K 402 takes over 3 s");
    }
  }
  if (r.s) {
    const o = new URL(u).origin;
    await new Promise((q) => setTimeout(q, 300));
    const a = await al(o + "/openapi.json"), b = a.s === 200 ? a : await al(o + "/.well-known/x402");
    if (b.s !== 200 || !json(b.b)) s.add("K no openapi.json or /.well-known/x402");
  }
  for (const k of s) ekle(k);
  if ([...s].some((k) => k.startsWith("C "))) ciddi++; else if (s.size) kucuk++;
}
for (let i = 0; i < secilen.length; i += 10) await Promise.all(secilen.slice(i, i + 10).map((x) => bak(x).catch((e) => ekle("X survey error " + e.name))));

// Is Coinbase's own validator open without a key? (asked about our own endpoint only)
const v = await al(`${CDP}/validate`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ resource: "https://agichainai-notary.aslanklc04.workers.dev/tx-check", method: "POST" }) });
const n = secilen.length, yz = (a) => +((100 * a) / n).toFixed(1);
const oran = (d, p) => [...d].sort((a, b) => a - b)[Math.floor(d.length * p)];
// Demand: unique payers in 30 days per host (best endpoint), from Bazaar's own quality fields.
const ku = new Map();
for (const { h, q } of kalite) ku.set(h, Math.max(ku.get(h) || 0, Number(q.l30DaysUniquePayers || 0)));
const od = [...ku.values()];
const out = {
  at: new Date().toISOString(), listede: toplam, gorulenHost: hostlar.size, orneklem: n,
  ciddiSorunlu: ciddi, ciddiPct: yz(ciddi), yalnizKucuk: kucuk, yalnizKucukPct: yz(kucuk), temiz: n - ciddi - kucuk, odenebilirPct: yz(odenebilir),
  p50ms: oran(sureler, 0.5), p90ms: oran(sureler, 0.9),
  sorunlar: Object.fromEntries(Object.entries(sayim).sort((a, b) => b[1] - a[1]).map(([k, c]) => [k, `${c} (${yz(c)}%)`])),
  talep: od.length ? { host: od.length, aliciYok: od.filter((x) => !x).length, birIki: od.filter((x) => x > 0 && x < 3).length, ucDokuz: od.filter((x) => x >= 3 && x < 10).length, onUstu: od.filter((x) => x >= 10).length, medyan: oran(od, 0.5) } : "no quality fields in the listing",
  coinbaseDogrulayici: { status: v.s, body: v.b.slice(0, 1500) },
};
console.log(JSON.stringify(out, null, 1));
mkdirSync("checks/survey", { recursive: true });
writeFileSync(`checks/survey/${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(out, null, 1));
