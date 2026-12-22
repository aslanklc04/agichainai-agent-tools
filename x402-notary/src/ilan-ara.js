// İş ilanı araması: her gün yenilenen parçalı dizini (GitHub Release, tek dosya) HTTP Range ile okur.
// Bir sorgu yalnız ilgili birkaç KB'lık parçayı çeker; tüm veri belleğe alınmaz.
import { SURUM, KOVA, SKOVA, kova, plan, adaylar, coz, suzgec, cikti, dizi, panoTani, sirketAd } from "../../ilan/parca.mjs";

export const KAYNAK = "https://github.com/aslanklc04/agichainai-agent-tools/releases/download/jobs-index/";
const TAZE_MS = 600_000, ADRES_MS = 120_000, BLOK_SINIRI = 24, ES = 6;
const hata = (m, ek) => Object.assign(new Error(m), ek);
const gecici = () => hata("The job index is not reachable right now.", { gecici: true });
let man = null, adres = null;
export function _sifirla() { man = null; adres = null; }
const topla = (b) => { const o = new Array(b.length + 1); o[0] = 0; for (let i = 0; i < b.length; i++) o[i + 1] = o[i] + b[i]; return o; };

export async function manifest(fetchFn = fetch, simdi = Date.now()) {
  if (man && simdi - man.t < TAZE_MS) return man.v;
  try {
    const r = await fetchFn(KAYNAK + "manifest.json", { cf: { cacheTtl: 300, cacheEverything: true }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error("manifest " + r.status);
    const v = await r.json(); if (v.v !== SURUM || !/^ilan-\d{14}\.bin$/.test(v.dosya)) throw new Error("manifest sürümü");
    const tA = v.belge.reduce((a, b) => a + b, 0), sA = tA + v.terim.reduce((a, b) => a + b, 0);
    man = { t: simdi, v: { ...v, bOfs: topla(v.belge), tOfs: topla(v.terim).map((x) => x + tA), sOfs: topla(v.sir).map((x) => x + sA) } };
  } catch (e) { console.error("JOBS_MANIFEST", String(e.message || e)); if (!man) throw gecici(); }
  return man.v;
}
async function parca(m, bas, son, fetchFn) {
  for (let d = 0; d < 2; d++) {
    const u = adres && adres.dosya === m.dosya && Date.now() - adres.t < ADRES_MS ? adres.u : KAYNAK + m.dosya;
    try {
      const r = await fetchFn(u, { headers: { range: `bytes=${bas}-${son - 1}` }, signal: AbortSignal.timeout(10000) });
      if (r.status !== 206) { try { await r.body?.cancel(); } catch {} adres = null; continue; } // 200 = tüm dosya: belleğe almayız
      if (r.url && r.url !== u) adres = { dosya: m.dosya, u: r.url, t: Date.now() };
      return JSON.parse(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).text());
    } catch (e) { adres = null; if (d) console.error("JOBS_PART", String(e.message || e)); }
  }
  throw gecici();
}
async function sirayla(L, f) { const o = new Array(L.length); let i = 0; await Promise.all(Array.from({ length: Math.min(ES, L.length) }, async () => { while (i < L.length) { const k = i++; o[k] = await f(L[k]); } })); return o; }

const evet = (x) => x === true || /^(1|true|yes)$/i.test(String(x ?? ""));
const liste = (x) => (Array.isArray(x) ? x : String(x ?? "").split("|")).map((s) => String(s).trim().slice(0, 120)).filter(Boolean).slice(0, 10);
/** Sorgu dizesi ya da JSON gövdesi → temiz istek. */
export function istek(al) {
  const g = { keywords: liste(al("q") ?? al("title") ?? al("keywords")), locations: liste(al("location") ?? al("locations")), companies: liste(al("company") ?? al("companies")), excludeKeywords: liste(al("exclude")), remoteOnly: evet(al("remote")), withSalaryOnly: evet(al("salary")), anyWordOrder: evet(al("anyOrder")), postedWithinDays: Number(al("days")) > 0 ? Math.min(365, Math.floor(Number(al("days")))) : 0 };
  return { g, limit: Math.min(25, Math.max(1, Math.floor(Number(al("limit")) || 25))), cursor: String(al("cursor") || "") };
}
const bos = (g) => ![g.keywords, g.locations, g.companies].some((x) => x.length) && !g.remoteOnly && !g.withSalaryOnly && !g.postedWithinDays;
const kullanici = (m, kod) => hata(m, { kullanici: true, kod });

async function adayBul(m, g, fetchFn, simdi) {
  const p = plan({ ...g, companies: g.companies.map((s) => panoTani(s)?.s || s) }), T = [...new Set(p.flat(2))];
  if (T.length > 40) throw kullanici("too many words; send fewer or shorter alternatives", "query_too_long");
  const K = [...new Set(T.map((t) => kova(t, KOVA)))], ic = await sirayla(K, (k) => parca(m, m.tOfs[k], m.tOfs[k + 1], fetchFn));
  const L = new Map(); T.forEach((t) => { const d = ic[K.indexOf(kova(t, KOVA))][t]; if (d) L.set(t, coz(d)); });
  let s = p.length ? adaylar(p, L) : null, ust = m.ilan;
  if (g.postedWithinDays) { const sinir = new Date(simdi - g.postedWithinDays * 864e5).toISOString().slice(0, 10); ust = Math.max(0, ...Object.entries(m.tarih).filter(([d]) => d >= sinir).map(([, n]) => n)); }
  if (s) s = s.filter((i) => i < ust);
  return { s, adet: s ? s.length : ust };
}
/** Ücretsiz sayım: kaç ilan uyuyor (exclude hariç tutulmadan önceki sayı). */
export async function say(ham, { fetchFn = fetch, simdi = Date.now() } = {}) {
  if (bos(ham.g)) throw kullanici("add at least one of q, location, company, remote, salary or days", "missing_filter");
  const m = await manifest(fetchFn, simdi), { adet } = await adayBul(m, ham.g, fetchFn, simdi);
  return { m, adet };
}
export async function ara(ham, { fetchFn = fetch, simdi = Date.now() } = {}) {
  if (bos(ham.g)) throw kullanici("add at least one of q, location, company, remote, salary or days", "missing_filter");
  const m = await manifest(fetchFn, simdi), kimlik = m.dosya.slice(5, 19);
  let bas = 0;
  if (ham.cursor) { const c = /^(\d{14})\.(\d{1,7})$/.exec(ham.cursor); if (!c) throw kullanici("cursor is not valid; use the nextCursor value from the previous answer", "bad_cursor"); if (c[1] !== kimlik) throw kullanici("the index was rebuilt since that cursor was issued; start again without cursor", "cursor_expired"); bas = Number(c[2]); }
  const { s, adet } = await adayBul(m, ham.g, fetchFn, simdi);
  const uygun = suzgec({ ...ham.g, companies: ham.g.companies }, simdi), jobs = [], N = s ? s.length : adet;
  let k = s ? s.findIndex((i) => i >= bas) : bas; if (k < 0) k = N;
  let sonraki = null, blokSay = 0;
  while (k < N && jobs.length < ham.limit && blokSay < BLOK_SINIRI) {
    // Sıradaki adayların bulunduğu bloklar (en çok ES tane) birlikte okunur.
    const grup = new Map(); let j = k;
    for (; j < N; j++) { const no = s ? s[j] : j, b = Math.floor(no / m.blok); if (!grup.has(b)) { if (grup.size >= Math.min(ES, BLOK_SINIRI - blokSay)) break; grup.set(b, []); } grup.get(b).push(no); if (!s && grup.size >= 2 && j - k > ham.limit * 2) { j++; break; } }
    const B = [...grup.keys()], ic = await sirayla(B, (b) => parca(m, m.bOfs[b], m.bOfs[b + 1], fetchFn)); blokSay += B.length;
    dis: for (let q = 0; q < B.length; q++) for (const no of grup.get(B[q])) { if (jobs.length >= ham.limit) { sonraki = no; break dis; } k++; const x = ic[q][no - B[q] * m.blok]; if (x && uygun(x)) jobs.push(cikti(x)); }
  }
  if (sonraki == null && k < N) sonraki = s ? s[k] : k;
  return { matches: adet, count: jobs.length, jobs, nextCursor: sonraki == null ? null : `${kimlik}.${sonraki}`, index: { builtAt: m.zaman, jobs: m.ilan, companies: m.sirket } };
}
export async function sirket(ad, { fetchFn = fetch, simdi = Date.now() } = {}) {
  const p = panoTani(ad), k = sirketAd(p ? p.s : ad); if (!k) throw kullanici("add ?company=<name, domain or job board link>", "missing_company");
  const m = await manifest(fetchFn, simdi), b = kova(k, SKOVA), L = (await parca(m, m.sOfs[b], m.sOfs[b + 1], fetchFn))[k] || [];
  return { m, L: p ? L.filter((x) => x.board.source === p.a) : L };
}
