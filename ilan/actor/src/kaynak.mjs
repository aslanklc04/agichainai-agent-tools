// Şirketlerin kendi ilan panoları (ATS): herkese açık resmi ilan API'leri. Giriş yok, engel aşma yok, kişisel veri yok.
const kes = (s, n = 200) => { const x = String(s ?? "").replace(/\s+/g, " ").trim(); return x ? x.slice(0, n) : null; };
const tarih = (x) => { if (x == null || x === "") return null; const d = new Date(typeof x === "number" ? x : String(x).replace(/ UTC$/, "Z").replace(/^(\d{4}-\d\d-\d\d) (\d)/, "$1T$2")); return isNaN(d) ? null : d.toISOString().slice(0, 10); };
const uzak = (...x) => /\bremote\b|work from home|\bwfh\b/i.test(x.filter(Boolean).join(" "));
const url = (u) => { try { const x = new URL(u); return x.protocol === "https:" || x.protocol === "http:" ? x.toString() : null; } catch { return null; } };
// Şema: a=ATS, s=pano, c=şirket, i=ilan no, t=başlık, l=yer, d=bölüm, e=çalışma türü, r=uzaktan, p=yayın tarihi, u=bağlantı, m=ücret
export const ATS = {
  greenhouse: { cc: ["boards.greenhouse.io/*", "job-boards.greenhouse.io/*"], slug: (u) => u.pathname.split("/")[1], api: (s) => `https://boards-api.greenhouse.io/v1/boards/${s}/jobs`,
    oku: (j) => (j.jobs || []).map((x) => ({ i: String(x.id), c: x.company_name, t: x.title, l: x.location?.name, p: x.first_published || x.updated_at, u: x.absolute_url })),
    detay: (s, i) => `https://boards-api.greenhouse.io/v1/boards/${s}/jobs/${i}`, aciklama: (j) => j.content },
  lever: { cc: ["jobs.lever.co/*"], slug: (u) => u.pathname.split("/")[1], api: (s) => `https://api.lever.co/v0/postings/${s}?mode=json`,
    oku: (j) => (Array.isArray(j) ? j : []).map((x) => ({ i: x.id, t: x.text, l: x.categories?.allLocations?.join("; ") || x.categories?.location, d: x.categories?.team || x.categories?.department, e: x.categories?.commitment, r: x.workplaceType === "remote", p: x.createdAt, u: x.hostedUrl, m: x.salaryRange ? { min: x.salaryRange.min, max: x.salaryRange.max, currency: x.salaryRange.currency, interval: x.salaryRange.interval } : null })) },
  ashby: { cc: ["jobs.ashbyhq.com/*"], slug: (u) => decodeURIComponent(u.pathname.split("/")[1] || ""), api: (s) => `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(s)}?includeCompensation=true`,
    oku: (j) => (j.jobs || []).filter((x) => x.isListed !== false).map((x) => ({ i: x.id, t: x.title, l: [x.location, ...(x.secondaryLocations || []).map((y) => y.location)].filter(Boolean).join("; "), d: x.department || x.team, e: x.employmentType, r: x.isRemote === true, p: x.publishedAt, u: x.jobUrl, m: x.compensation?.compensationTierSummary ? { text: kes(x.compensation.compensationTierSummary) } : null })) },
  recruitee: { cc: ["*.recruitee.com"], slug: (u) => u.hostname.endsWith(".recruitee.com") ? u.hostname.split(".")[0] : null, api: (s) => `https://${s}.recruitee.com/api/offers/`,
    oku: (j) => (j.offers || []).map((x) => ({ i: String(x.id), c: x.company_name, t: x.title, l: x.location, d: x.department, e: x.employment_type_code, r: x.remote === true, p: x.published_at || x.created_at, u: x.careers_url, m: x.salary?.min ? { min: +x.salary.min, max: +x.salary.max || null, currency: x.salary.currency, interval: x.salary.period } : null })) },
  smartrecruiters: { cc: ["jobs.smartrecruiters.com/*", "careers.smartrecruiters.com/*"], slug: (u) => u.pathname.split("/")[1], api: (s) => `https://api.smartrecruiters.com/v1/companies/${s}/postings?limit=100`,
    oku: (j, s) => (j.content || []).map((x) => ({ i: x.id, c: x.company?.name, t: x.name, l: [x.location?.city, x.location?.region, x.location?.country?.toUpperCase()].filter(Boolean).join(", "), d: x.department?.label, e: x.typeOfEmployment?.label, r: x.location?.remote === true, p: x.releasedDate, u: `https://jobs.smartrecruiters.com/${s}/${x.id}` })) },
};
const YASAK = new Set(["embed", "api", "v1", "robots.txt", "favicon.ico", "static", "assets", "www", "app", "careers", "jobs", "sitemap.xml", "_next", "users", "search", "oneclick-ui", "ni", "company", "support", "blog", "help", "docs"]);
export function slugBul(ats, ham) { try { const s = ATS[ats].slug(new URL(ham)); return s && /^[\w.&+ -]{2,80}$/.test(s) && !YASAK.has(s.toLowerCase()) ? (ats === "ashby" ? s : s.toLowerCase() === s || ats === "smartrecruiters" ? s : s.toLowerCase()) : null; } catch { return null; } }
export function duzelt(ats, s, x) {
  const t = kes(x.t), u = url(x.u); if (!t || !u || !x.i) return null;
  const l = kes(x.l), y = { a: ats, s, c: kes(x.c, 120) || s, i: String(x.i).slice(0, 64), t, l, d: kes(x.d, 100), e: kes(x.e, 40), r: !!x.r || uzak(l, t), p: tarih(x.p), u, m: x.m || null };
  for (const k of Object.keys(y)) if (y[k] === null || y[k] === false) delete y[k]; return y;
}
export async function panoOku(ats, s, { fetchFn = fetch, sureMs = 15000 } = {}) {
  const r = await fetchFn(ATS[ats].api(s), { headers: { accept: "application/json", "user-agent": "company-jobs-index/1 (+https://agichainai.com)" }, signal: AbortSignal.timeout(sureMs) });
  if (!r.ok) return { http: r.status, ilan: [] };
  const j = await r.json(); return { http: 200, ilan: ATS[ats].oku(j, s).map((x) => duzelt(ats, s, x)).filter(Boolean) };
}
