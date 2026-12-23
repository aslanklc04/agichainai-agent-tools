// araclar/iletisim/src/main.mjs
import { Actor, log } from "apify";

// ilan/actor/src/kaynak.mjs
var kes = (s, n = 200) => {
  const x = String(s ?? "").replace(/\s+/g, " ").trim();
  return x ? x.slice(0, n) : null;
};
var ATS = {
  greenhouse: {
    cc: ["boards.greenhouse.io/*", "job-boards.greenhouse.io/*"],
    slug: (u) => u.pathname.split("/")[1],
    api: (s) => `https://boards-api.greenhouse.io/v1/boards/${s}/jobs`,
    oku: (j) => (j.jobs || []).map((x) => ({ i: String(x.id), c: x.company_name, t: x.title, l: x.location?.name, p: x.first_published || x.updated_at, u: x.absolute_url })),
    detay: (s, i2) => `https://boards-api.greenhouse.io/v1/boards/${s}/jobs/${i2}`,
    aciklama: (j) => j.content
  },
  lever: {
    cc: ["jobs.lever.co/*"],
    slug: (u) => u.pathname.split("/")[1],
    api: (s) => `https://api.lever.co/v0/postings/${s}?mode=json`,
    oku: (j) => (Array.isArray(j) ? j : []).map((x) => ({ i: x.id, t: x.text, l: x.categories?.allLocations?.join("; ") || x.categories?.location, d: x.categories?.team || x.categories?.department, e: x.categories?.commitment, r: x.workplaceType === "remote", p: x.createdAt, u: x.hostedUrl, m: x.salaryRange ? { min: x.salaryRange.min, max: x.salaryRange.max, currency: x.salaryRange.currency, interval: x.salaryRange.interval } : null }))
  },
  ashby: {
    cc: ["jobs.ashbyhq.com/*"],
    slug: (u) => decodeURIComponent(u.pathname.split("/")[1] || ""),
    api: (s) => `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(s)}?includeCompensation=true`,
    oku: (j) => (j.jobs || []).filter((x) => x.isListed !== false).map((x) => ({ i: x.id, t: x.title, l: [x.location, ...(x.secondaryLocations || []).map((y) => y.location)].filter(Boolean).join("; "), d: x.department || x.team, e: x.employmentType, r: x.isRemote === true, p: x.publishedAt, u: x.jobUrl, m: x.compensation?.compensationTierSummary ? { text: kes(x.compensation.compensationTierSummary) } : null }))
  },
  recruitee: {
    cc: ["*.recruitee.com"],
    slug: (u) => u.hostname.endsWith(".recruitee.com") ? u.hostname.split(".")[0] : null,
    api: (s) => `https://${s}.recruitee.com/api/offers/`,
    oku: (j) => (j.offers || []).map((x) => ({ i: String(x.id), c: x.company_name, t: x.title, l: x.location, d: x.department, e: x.employment_type_code, r: x.remote === true, p: x.published_at || x.created_at, u: x.careers_url, m: x.salary?.min ? { min: +x.salary.min, max: +x.salary.max || null, currency: x.salary.currency, interval: x.salary.period } : null }))
  },
  smartrecruiters: {
    cc: ["jobs.smartrecruiters.com/*", "careers.smartrecruiters.com/*"],
    slug: (u) => u.pathname.split("/")[1],
    api: (s) => `https://api.smartrecruiters.com/v1/companies/${s}/postings?limit=100`,
    oku: (j, s) => (j.content || []).map((x) => ({ i: x.id, c: x.company?.name, t: x.name, l: [x.location?.city, x.location?.region, x.location?.country?.toUpperCase()].filter(Boolean).join(", "), d: x.department?.label, e: x.typeOfEmployment?.label, r: x.location?.remote === true, p: x.releasedDate, u: `https://jobs.smartrecruiters.com/${s}/${x.id}` }))
  }
};
var YASAK = /* @__PURE__ */ new Set(["embed", "api", "v1", "robots.txt", "favicon.ico", "static", "assets", "www", "app", "careers", "jobs", "sitemap.xml", "_next", "users", "search", "oneclick-ui", "ni", "company", "support", "blog", "help", "docs"]);
function slugBul(ats, ham2) {
  try {
    const s = ATS[ats].slug(new URL(ham2));
    return s && /^[\w.&+ -]{2,80}$/.test(s) && !YASAK.has(s.toLowerCase()) ? ats === "ashby" ? s : s.toLowerCase() === s || ats === "smartrecruiters" ? s : s.toLowerCase() : null;
  } catch {
    return null;
  }
}

// ilan/actor/src/ara.mjs
var US = /(^|[^a-z])(us|usa|u\.s\.|united states)($|[^a-z])|,\s*(al|ak|az|ar|ca|co|ct|de|fl|ga|hi|id|il|in|ia|ks|ky|la|me|md|ma|mi|mn|ms|mo|mt|ne|nv|nh|nj|nm|ny|nc|nd|oh|ok|or|pa|ri|sc|sd|tn|tx|ut|vt|va|wa|wv|wi|wy|dc)($|[^a-z])/;
var ULKE = { "united states": US, usa: US, us: US, "united kingdom": /(^|[^a-z])(uk|united kingdom|england|scotland|wales|gb|london)($|[^a-z])/, uk: null, germany: /(^|[^a-z])(germany|deutschland|berlin|munich|munchen|hamburg)($|[^a-z])/ };
ULKE.uk = ULKE["united kingdom"];
function panoTani(s) {
  for (const a of Object.keys(ATS)) {
    let u;
    try {
      u = new URL(s);
    } catch {
      return null;
    }
    const uygun = ATS[a].cc.some((c) => c.startsWith("*.") ? u.hostname.endsWith(c.slice(1)) : u.hostname === c.split("/")[0]);
    if (uygun || a === "lever" && u.hostname === "jobs.lever.co") {
      const g2 = slugBul(a, s);
      if (g2) return { a, s: g2 };
    }
  }
  return null;
}

// x402-notary/src/sirket-profil.js
var UA = "Mozilla/5.0 (compatible; AGIChainAI-company-profile/1; +https://agichainai.com/platform/)";
var AZAMI = 15e5;
function alanAdi(ham2) {
  let s = String(ham2 || "").trim().toLowerCase();
  if (!s || s.length > 300) return null;
  try {
    s = new URL(/^[a-z]+:\/\//.test(s) ? s : "https://" + s).hostname.replace(/^www\./, "").replace(/\.$/, "");
  } catch {
    return null;
  }
  return /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,24}|xn--[a-z0-9-]{2,59})$/.test(s) && !/(^|\.)(localhost|local|internal|localdomain|test|invalid|example|onion|arpa|workers\.dev)$/.test(s) ? s : null;
}
var temiz = (s, n) => {
  const x = String(s || "").replace(/&(amp|quot|#0?39|#x27|apos|lt|gt|nbsp);/gi, (_, k) => ({ amp: "&", quot: '"', "#39": "'", "#039": "'", "#x27": "'", apos: "'", lt: "<", gt: ">", nbsp: " " })[k.toLowerCase()] ?? " ").replace(/&#(\d{2,5});/g, (_, k) => String.fromCodePoint(+k)).replace(/&#x([0-9a-f]{2,5});/gi, (_, k) => String.fromCodePoint(parseInt(k, 16))).replace(/\s+/g, " ").trim();
  return x ? x.slice(0, n) : null;
};
async function sayfa(url, fetchFn, ms = 9e3) {
  try {
    const r = await fetchFn(url, { headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml", "accept-language": "en" }, redirect: "follow", signal: AbortSignal.timeout(ms) });
    if (!/html/i.test(r.headers.get("content-type") || "")) {
      try {
        await r.body?.cancel();
      } catch {
      }
      return { http: r.status, url: r.url || url, html: "", h: r.headers };
    }
    const o = r.body.getReader(), d = new TextDecoder();
    let t = "", n = 0;
    while (n < AZAMI) {
      const { done, value } = await o.read();
      if (done) break;
      n += value.length;
      t += d.decode(value, { stream: true });
    }
    try {
      await o.cancel();
    } catch {
    }
    return { http: r.status, url: r.url || url, html: t, h: r.headers };
  } catch (e) {
    return { http: 0, hata: e.name === "TimeoutError" ? "timeout" : "unreachable", html: "", h: new Headers() };
  }
}
var WEB = [["WordPress", /\/wp-(content|includes)\//i], ["Shopify", /cdn\.shopify\.com/i], ["Webflow", /website-files\.com|data-wf-(site|page)/i], ["Wix", /static\.wixstatic\.com/i], ["Squarespace", /static1\.squarespace\.com/i], ["Framer", /framerusercontent\.com/i], ["Next.js", /\/_next\/static|__NEXT_DATA__/i], ["Nuxt", /\/_nuxt\/|__NUXT__/], ["Gatsby", /___gatsby/], ["Contentful", /ctfassets\.net/i], ["Sanity", /cdn\.sanity\.io/i], ["Google Tag Manager", /googletagmanager\.com\/(gtm|ns)/i], ["Google Analytics", /google-analytics\.com|gtag\/js/i], ["Segment", /cdn\.segment\.com/i], ["HubSpot", /js\.hs-scripts\.com|hsforms\.(net|com)|hs-analytics/i], ["Marketo", /munchkin\.marketo|mktoForms/i], ["Intercom", /widget\.intercom\.io|intercomSettings/i], ["Drift", /js\.driftt\.com/i], ["Zendesk", /static\.zdassets\.com/i], ["Hotjar", /static\.hotjar\.com/i], ["Optimizely", /cdn\.optimizely\.com/i], ["OneTrust", /cookielaw\.org|onetrust/i], ["Cookiebot", /consent\.cookiebot\.com/i], ["Stripe", /js\.stripe\.com/i], ["Sentry", /browser\.sentry-cdn\.com/i], ["6sense", /6sc\.co/i], ["Qualified", /js\.qualified\.com/i], ["Klaviyo", /static\.klaviyo\.com/i], ["Vimeo", /player\.vimeo\.com/i], ["Wistia", /fast\.wistia\.(com|net)/i]];
var SOSYAL = [["linkedin", /https?:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/(?:company|school|showcase)\/[\w%.&-]+/i], ["x", /https?:\/\/(?:www\.)?(?:twitter|x)\.com\/(?!intent|share|home|hashtag|search|i\/)\w{2,20}(?=["'/?\s])/i], ["github", /https?:\/\/(?:www\.)?github\.com\/(?!features|login|sponsors)[\w-]+(?=["'/?\s])/i], ["youtube", /https?:\/\/(?:www\.)?youtube\.com\/(?:@|c\/|channel\/|user\/)[\w.-]+/i], ["facebook", /https?:\/\/(?:www\.)?facebook\.com\/(?!sharer|tr\b|plugins|dialog)[\w.-]+/i], ["instagram", /https?:\/\/(?:www\.)?instagram\.com\/(?!p\/|explore)[\w.]+/i]];
var meta = (h, ad) => {
  for (const m of h.match(/<meta\b[^>]{0,2000}>/gi) || []) {
    if (new RegExp(`(?:name|property)\\s*=\\s*["']?${ad}["'\\s>]`, "i").test(m)) {
      const c = /content\s*=\s*("([^"]*)"|'([^']*)')/i.exec(m);
      if (c) return c[2] ?? c[3];
    }
  }
  return null;
};
function sayfaOku(html, taban) {
  const bagl = [], re = /<a\b[^>]{0,1500}?href\s*=\s*["']([^"'#]{1,500})["'][^>]{0,1500}>([\s\S]{0,200}?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) && bagl.length < 1500) {
    try {
      bagl.push([new URL(m[1].replace(/&amp;/g, "&"), taban).href, m[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()]);
    } catch {
    }
  }
  const kok = alanAdi(taban), ic = (u) => {
    const a = alanAdi(u);
    return a && kok && (a === kok || a.endsWith("." + kok) || kok.endsWith("." + a));
  };
  const bul = (yol, yazi, dis) => (bagl.find(([u, t]) => (dis || ic(u)) && yazi.test(t)) || bagl.find(([u]) => ic(u) && yol.test(u)))?.[0] || null;
  const sosyal = {};
  for (const [ad2, r] of SOSYAL) {
    const x = r.exec(html);
    if (x) sosyal[ad2] = x[0];
  }
  const panolar = [...new Set((html.match(/https?:\/\/(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io\/[^"'\s<>\\]+|https?:\/\/jobs\.(?:lever\.co|ashbyhq\.com|smartrecruiters\.com)\/[^"'\s<>\\]+|https?:\/\/careers\.smartrecruiters\.com\/[^"'\s<>\\]+|https?:\/\/[\w-]+\.recruitee\.com\/?/gi) || []).map((u) => u.replace(/&amp;/g, "&").replace("//job-boards.eu.", "//job-boards.").replace("//boards.eu.", "//boards.")).map(panoTani).filter(Boolean).map((p) => p.a + "/" + p.s))];
  const gomulu = /greenhouse\.io\/embed\/job_board(?:\/js)?\?for=([\w-]+)/i.exec(html);
  if (gomulu) panolar.unshift("greenhouse/" + gomulu[1].toLowerCase());
  const ad = temiz(meta(html, "og:site_name"), 100);
  return { siteName: ad, title: temiz(/<title[^>]*>([\s\S]{0,600}?)<\/title>/i.exec(html)?.[1], 200), description: temiz(meta(html, "description") || meta(html, "og:description"), 400), language: /<html[^>]*\blang\s*=\s*["']?([a-zA-Z-]{2,10})/i.exec(html)?.[1]?.toLowerCase() || null, social: sosyal, pages: { careers: bul(/\/(careers?|jobs|join-us|work-with-us|karriere)(\/|$|\?)/i, /^(careers?|jobs|join us|we.?re hiring|work with us|open (roles|positions))\b/i, true), pricing: bul(/\/(pricing|plans)(\/|$|\?)/i, /^(pricing|plans)\b/i), docs: bul(/\/(docs|documentation|developers?)(\/|$|\?)|\/\/(docs|developers?)\./i, /^(docs|documentation|developers?|api)\b/i), contact: bul(/\/contact/i, /^contact( us| sales)?$/i), about: bul(/\/(about|company)(\/|-us|$|\?)/i, /^about( us)?$/i) }, technologies: WEB.filter(([, r]) => r.test(html)).map(([a]) => a), boards: panolar };
}
var engel = (p) => [202, 401, 403, 405, 429, 503].includes(p.http) || p.http === 200 && /just a moment\.\.\.|attention required|verify you are human|enable javascript and cookies/i.test(p.html.slice(0, 6e3));

// araclar/iletisim/src/bul.mjs
var ROL = /^(info|infos|information|contact|contacts|contato|contacto|kontakt|hello|hi|hey|hola|bonjour|mail|email|office|enquir(y|ies)|inquir(y|ies)|sales|vertrieb|ventas|presales|business|partners?|partnerships?|support|help|helpdesk|service|services|customer[a-z]*|care|success|team|press|presse|media|pr|marketing|news|newsletter|hr|jobs?|careers?|recruit(ing|ment)?|talent|billing|invoices?|accounts?|accounting|finance|legal|privacy|datenschutz|dpo|gdpr|security|abuse|compliance|admin|webmaster|reception|booking|bookings|reservations?|orders?|shop|store|feedback|general|investors?|ir|events?|education|studio|bilgi|iletisim|destek|satis)([._-]?[a-z]{2,12}|\d{0,2})?$/i;
var COP = /\.(png|jpe?g|gif|svg|webp|css|js|woff2?|ico|mp4)$/i;
var SAHTE = /@(example|domain|email|yourdomain|company|sentry|wixpress|sentry-next|test)\.|@.*\.(sentry\.io|wixpress\.com)$|^(user|name|you|your|john|jane|username|yourname)@/i;
function epostalar(html, kok) {
  const s = /* @__PURE__ */ new Set();
  for (const m of html.matchAll(/mailto:([^"'?\s<>]{3,120})/gi)) {
    try {
      s.add(decodeURIComponent(m[1]));
    } catch {
    }
  }
  const metin = html.replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>|<!--[\s\S]*?-->/gi, " ").replace(/<[^>]+>/g, " ").replace(/&#64;|&commat;/g, "@").replace(/&#46;/g, ".");
  for (const m of metin.matchAll(/(?<![\w.+-])[a-z0-9][a-z0-9._+-]{0,63}@(?:[a-z0-9-]{1,63}\.)+[a-z]{2,24}(?![\w-])/gi)) s.add(m[0]);
  const genel = /* @__PURE__ */ new Set();
  let kisisel = 0;
  for (const h of s) {
    const e = h.trim().toLowerCase().replace(/[^a-z0-9]+$/, ""), p = e.split("@");
    if (p.length !== 2 || !/^[a-z0-9][a-z0-9._+-]*$/.test(p[0]) || !/^[a-z0-9.-]+$/.test(p[1]) || !alanAdi(p[1]) || COP.test(e) || SAHTE.test(e)) continue;
    const ayni = p[1] === kok || p[1].endsWith("." + kok) || kok.endsWith("." + p[1]) || p[1].split(".")[0] === kok.split(".")[0];
    if (ROL.test(p[0]) && !/[._-](?!uk|us|de|fr|es|it|nl|tr|eu|sales|support|team|desk|care|service)[a-z]{3,}$/.test(p[0]) || p[0] === kok.split(".")[0]) {
      if (ayni || genel.size < 10) genel.add(e);
    } else kisisel++;
  }
  return { genel: [...genel], kisisel };
}
function telefonlar(html) {
  const s = /* @__PURE__ */ new Map();
  for (const m of html.matchAll(/href\s*=\s*["']tel:([^"']{5,40})["']/gi)) {
    let t;
    try {
      t = decodeURIComponent(m[1]);
    } catch {
      continue;
    }
    const r = t.replace(/[^\d+]/g, ""), n = r.replace(/\D/g, "");
    if (n.length >= 7 && n.length <= 15 && !/^(\d)\1+$/.test(n)) s.set(n, r);
  }
  return [...s.values()].slice(0, 10);
}
function robots(metin, yol) {
  let ilgili = false, once = "", K = [];
  for (const h of String(metin || "").split(/\r?\n/)) {
    const m = /^\s*(user-agent|disallow|allow)\s*:\s*([^#]*)/i.exec(h);
    if (!m) continue;
    const a = m[1].toLowerCase(), v = m[2].trim();
    if (a === "user-agent") {
      if (once !== "user-agent") ilgili = false;
      if (v === "*") ilgili = true;
    } else if (ilgili && v) K.push([a, v]);
    once = a;
  }
  let en = -1, izin = true;
  for (const [a, v] of K) {
    const r = new RegExp("^" + v.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\?\$$/, "$"));
    if (r.test(yol) && (v.length > en || v.length === en && a === "allow")) {
      en = v.length;
      izin = a === "allow";
    }
  }
  return izin;
}
var ADAY = /contact|kontakt|contato|contacto|iletisim|impressum|imprint|legal-notice|about|company|support|press/i;
async function siteTara(ham2, { fetchFn = fetch, azamiSayfa = 5 } = {}) {
  const d = alanAdi(ham2);
  if (!d) return { website: String(ham2).slice(0, 200), domain: null, status: "invalid", found: false };
  let rb = "";
  try {
    const r = await fetchFn(`https://${d}/robots.txt`, { signal: AbortSignal.timeout(6e3), headers: { "user-agent": "AGIChainAI-contact-finder" } });
    if (r.ok && !/html/i.test(r.headers.get("content-type") || "")) rb = (await r.text()).slice(0, 2e5);
  } catch {
  }
  if (!robots(rb, "/")) return { website: "https://" + d, domain: d, status: "disallowed by robots.txt", found: false };
  let p = await sayfa("https://" + d + "/", fetchFn);
  if (!p.http) {
    const q = await sayfa("https://www." + d + "/", fetchFn);
    if (q.http) p = q;
  }
  if (!p.http) return { website: "https://" + d, domain: d, status: "unreachable", found: false };
  if (engel(p)) return { website: p.url, domain: d, status: "refuses automated visits", found: false };
  if (p.http >= 400) return { website: p.url, domain: d, status: "HTTP " + p.http, found: false };
  const kok = alanAdi(p.url) || d, E = /* @__PURE__ */ new Map(), T = /* @__PURE__ */ new Set(), sos = {}, gezilen = [p.url];
  let kisisel = 0;
  const isle = (x) => {
    const o = sayfaOku(x.html, x.url), e = epostalar(x.html, kok);
    e.genel.forEach((a) => E.has(a) || E.set(a, x.url));
    kisisel += e.kisisel;
    telefonlar(x.html).forEach((t) => T.add(t));
    for (const [k, v] of Object.entries(o.social)) sos[k] ??= v;
    return o;
  };
  const ana = isle(p), aday = [], gor = /* @__PURE__ */ new Set([p.url.replace(/[#?].*$/, "").replace(/\/$/, "")]);
  const ekle = (u) => {
    try {
      const x = new URL(u), k = x.origin + x.pathname.replace(/\/$/, "");
      const a = alanAdi(x.href);
      if (!gor.has(k) && a && (a === kok || a.endsWith("." + kok)) && robots(rb, x.pathname)) {
        gor.add(k);
        aday.push(x.href.replace(/#.*$/, ""));
      }
    } catch {
    }
  };
  if (ana.pages.contact) ekle(ana.pages.contact);
  const L2 = [...p.html.matchAll(/<a\b[^>]{0,1500}?href\s*=\s*["']([^"'#]{1,400})["']/gi)].map((m) => {
    try {
      return new URL(m[1].replace(/&amp;/g, "&"), p.url).href;
    } catch {
      return null;
    }
  }).filter((u) => u && ADAY.test(new URL(u).pathname));
  L2.sort((a, b) => (/contact|kontakt|impressum|imprint|iletisim/i.test(b) ? 1 : 0) - (/contact|kontakt|impressum|imprint|iletisim/i.test(a) ? 1 : 0) || a.length - b.length).forEach(ekle);
  if (!aday.length) ["/contact", "/contact-us"].forEach((y) => ekle(new URL(y, p.url).href));
  for (const u of aday.slice(0, Math.max(0, azamiSayfa - 1))) {
    const x = await sayfa(u, fetchFn, 8e3);
    if (x.http === 200 && x.html && !engel(x)) {
      gezilen.push(x.url);
      isle(x);
    }
  }
  const emails = [...E].map(([email, foundOn]) => ({ email, foundOn }));
  return { website: p.url, domain: kok, companyName: ana.siteName || ana.title, status: "ok", found: emails.length > 0 || T.size > 0, emails: emails.map((x) => x.email), emailSources: emails, phones: [...T], social: sos, contactPage: ana.pages.contact, personalEmailsSkipped: kisisel, pagesRead: gezilen.length };
}

// araclar/iletisim/src/main.mjs
await Actor.init();
var g = await Actor.getInput() || {};
var ham = [...g.websites || []].map((x) => typeof x === "string" ? x : x?.url || "").map((x) => x.trim()).filter(Boolean);
var L = [...new Set(ham)].slice(0, 2e4);
if (!L.length) await Actor.fail("Add at least one website, for example ramp.com.");
var yon = Actor.getChargingManager();
var i = 0;
var bulunan = 0;
var dur = false;
var deneme = Date.now() + (Number(process.env.ACTOR_TIMEOUT_SECS) > 60 ? (Number(process.env.ACTOR_TIMEOUT_SECS) - 45) * 1e3 : 864e5);
await Promise.all(Array.from({ length: Math.min(12, L.length) }, async () => {
  while (i < L.length && !dur && Date.now() < deneme) {
    const w = L[i++];
    let r;
    try {
      r = await siteTara(w, { azamiSayfa: Math.min(10, Math.max(1, Number(g.maxPagesPerWebsite) || 5)) });
    } catch (e) {
      r = { website: w, found: false, status: e.kullanici ? "not found" : "unreachable" };
      if (!e.kullanici && !e.gecici) log.warning("Failed: " + w + " " + String(e.message || e).slice(0, 120));
    }
    if (dur) return;
    if (r.found) {
      if (yon.getPricingInfo().isPayPerEvent && yon.calculateMaxEventChargeCountWithinLimit("website-with-contacts") <= 0) {
        dur = true;
        return;
      }
      const s = await Actor.pushData(r, "website-with-contacts");
      bulunan++;
      if (s?.eventChargeLimitReached) dur = true;
    } else await Actor.pushData(r);
    if (i % 25 === 0) await Actor.setStatusMessage(`${i} of ${L.length} websites read, ${bulunan} with contacts.`);
  }
}));
await Actor.exit(`Done: ${bulunan} of ${L.length} websites with contacts.${dur ? " Stopped at your cost limit." : i < L.length ? " Stopped before the time limit; run again with the rest." : ""}`);
