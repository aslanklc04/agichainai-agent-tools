// Dizin araması: saf fonksiyonlar (ağ yok).
import { ATS, slugBul } from "./kaynak.mjs";
const duz = (s) => String(s ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const kacis = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Tam kelime ya da çekimi ("engineer" → "Engineering", "intern" → "Internship"; "International" değil). C++, .NET de çalışır.
const EK = "(?:s|es|ed|er|ers|ing|ship|ships)?";
// Varsayılan: kelimeler yan yana ("data engineer" → "Senior Data Engineer", "Software Engineer, Data" değil). genis: herhangi bir sırada.
const terim = (genis) => (k) => { const w = duz(k).split(/[\s,/-]+/).filter(Boolean).map((x) => kacis(x) + EK); if (!w.length) return null; const p = (genis ? w : [w.join("[^a-z0-9]+")]).map((x) => new RegExp("(^|[^a-z0-9])" + x + "($|[^a-z0-9])")); return (t) => p.every((r) => r.test(t)); };
const US = /(^|[^a-z])(us|usa|u\.s\.|united states)($|[^a-z])|,\s*(al|ak|az|ar|ca|co|ct|de|fl|ga|hi|id|il|in|ia|ks|ky|la|me|md|ma|mi|mn|ms|mo|mt|ne|nv|nh|nj|nm|ny|nc|nd|oh|ok|or|pa|ri|sc|sd|tn|tx|ut|vt|va|wa|wv|wi|wy|dc)($|[^a-z])/;
export const ULKE = { "united states": US, usa: US, us: US, "united kingdom": /(^|[^a-z])(uk|united kingdom|england|scotland|wales|gb|london)($|[^a-z])/, uk: null, germany: /(^|[^a-z])(germany|deutschland|berlin|munich|munchen|hamburg)($|[^a-z])/ };
ULKE.uk = ULKE["united kingdom"];
const yer = (k) => { const d = duz(k).trim(); if (ULKE[d]) return (l) => ULKE[d].test(l); const r = new RegExp("(^|[^a-z0-9])" + kacis(d)); return d ? (l) => r.test(l) : null; };
export const sirketAd = (s) => duz(s).replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "").replace(/\.(com|io|ai|co|org|net|dev|app)$/, "").replace(/\b(inc|llc|ltd|gmbh|corp|corporation|co)\b\.?/g, "").replace(/[^a-z0-9]/g, "");
export const dizi = (x) => (Array.isArray(x) ? x : x == null || x === "" ? [] : [x]).map((y) => String(y).trim()).filter(Boolean).slice(0, 200);

/** Kullanıcının verdiği ilan panosu bağlantısını tanır (dizinde olmayan şirketler canlı okunur). */
export function panoTani(s) { for (const a of Object.keys(ATS)) { let u; try { u = new URL(s); } catch { return null; } const uygun = ATS[a].cc.some((c) => c.startsWith("*.") ? u.hostname.endsWith(c.slice(1)) : u.hostname === c.split("/")[0]); if (uygun || (a === "lever" && u.hostname === "jobs.lever.co")) { const g = slugBul(a, s); if (g) return { a, s: g }; } } return null; }

export function suzgec(g, simdi = Date.now()) {
  const kel = dizi(g.keywords).map(terim(!!g.anyWordOrder)).filter(Boolean), haric = dizi(g.excludeKeywords).map(terim(!!g.anyWordOrder)).filter(Boolean), yerler = dizi(g.locations).map(yer).filter(Boolean);
  const sir = new Set(dizi(g.companies).filter((x) => !panoTani(x)).map(sirketAd).filter(Boolean)), pano = new Set(dizi(g.companies).map(panoTani).filter(Boolean).map((p) => p.a + "/" + p.s.toLowerCase()));
  const gun = Number(g.postedWithinDays) > 0 ? new Date(simdi - Number(g.postedWithinDays) * 864e5).toISOString().slice(0, 10) : null;
  return (x) => {
    if (sir.size || pano.size) { if (!(pano.has(x.a + "/" + x.s.toLowerCase()) || sir.has(sirketAd(x.c)) || sir.has(sirketAd(x.s)))) return false; }
    if (g.remoteOnly && !x.r) return false;
    if (g.withSalaryOnly && !x.m) return false;
    if (gun && !(x.p >= gun)) return false;
    const t = duz(x.t);
    if (kel.length && !kel.some((f) => f(t))) return false;
    if (haric.some((f) => f(t))) return false;
    if (yerler.length) { const l = duz(x.l); if (!l || !yerler.some((f) => f(l))) return false; }
    return true;
  };
}
export const cikti = (x) => ({ title: x.t, company: x.c, location: x.l ?? null, remote: !!x.r, department: x.d ?? null, employmentType: x.e ?? null, salary: x.m ? (x.m.text ?? [x.m.min, x.m.max].filter((v) => v != null).join(" - ") + " " + (x.m.currency || "")).trim() : null, postedAt: x.p ?? null, url: x.u, source: x.a, jobId: x.i, companyBoard: x.s });
export const metin = (h) => { const e = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " }, c = (s) => s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, k) => e[k]); return c(c(String(h || "")).replace(/<(script|style)[\s\S]*?<\/\1>/gi, "").replace(/<\/(p|div|li|h\d|ul|ol)>|<br\s*\/?>/gi, "\n").replace(/<li[^>]*>/gi, "- ").replace(/<[^>]+>/g, "")).replace(/[ \t\u00a0]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, 20000); };
