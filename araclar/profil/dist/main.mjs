// araclar/profil/src/main.mjs
import { Actor, log } from "apify";

// ilan/actor/src/kaynak.mjs
var kes = (s, n = 200) => {
  const x = String(s ?? "").replace(/\s+/g, " ").trim();
  return x ? x.slice(0, n) : null;
};
var tarih = (x) => {
  if (x == null || x === "") return null;
  const d = new Date(typeof x === "number" ? x : String(x).replace(/ UTC$/, "Z").replace(/^(\d{4}-\d\d-\d\d) (\d)/, "$1T$2"));
  return isNaN(d) ? null : d.toISOString().slice(0, 10);
};
var uzak = (...x) => /\bremote\b|work from home|\bwfh\b/i.test(x.filter(Boolean).join(" "));
var url = (u) => {
  try {
    const x = new URL(u);
    return x.protocol === "https:" || x.protocol === "http:" ? x.toString() : null;
  } catch {
    return null;
  }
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
function duzelt(ats, s, x) {
  const t = kes(x.t), u = url(x.u);
  if (!t || !u || !x.i) return null;
  const l = kes(x.l), y = { a: ats, s, c: kes(x.c, 120) || s, i: String(x.i).slice(0, 64), t, l, d: kes(x.d, 100), e: kes(x.e, 40), r: !!x.r || uzak(l, t), p: tarih(x.p), u, m: x.m || null };
  for (const k of Object.keys(y)) if (y[k] === null || y[k] === false) delete y[k];
  return y;
}
async function panoOku(ats, s, { fetchFn = fetch, sureMs = 15e3 } = {}) {
  const r = await fetchFn(ATS[ats].api(s), { headers: { accept: "application/json", "user-agent": "company-jobs-index/1 (+https://agichainai.com)" }, signal: AbortSignal.timeout(sureMs) });
  if (!r.ok) return { http: r.status, ilan: [] };
  const j = await r.json();
  return { http: 200, ilan: ATS[ats].oku(j, s).map((x) => duzelt(ats, s, x)).filter(Boolean) };
}

// ilan/actor/src/ara.mjs
var duz = (s) => String(s ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
var US = /(^|[^a-z])(us|usa|u\.s\.|united states)($|[^a-z])|,\s*(al|ak|az|ar|ca|co|ct|de|fl|ga|hi|id|il|in|ia|ks|ky|la|me|md|ma|mi|mn|ms|mo|mt|ne|nv|nh|nj|nm|ny|nc|nd|oh|ok|or|pa|ri|sc|sd|tn|tx|ut|vt|va|wa|wv|wi|wy|dc)($|[^a-z])/;
var ULKE = { "united states": US, usa: US, us: US, "united kingdom": /(^|[^a-z])(uk|united kingdom|england|scotland|wales|gb|london)($|[^a-z])/, uk: null, germany: /(^|[^a-z])(germany|deutschland|berlin|munich|munchen|hamburg)($|[^a-z])/ };
ULKE.uk = ULKE["united kingdom"];
var sirketAd = (s) => duz(s).replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "").replace(/\.(com|io|ai|co|org|net|dev|app)$/, "").replace(/\b(inc|llc|ltd|gmbh|corp|corporation|co)\b\.?/g, "").replace(/[^a-z0-9]/g, "");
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

// ilan/parca.mjs
var SURUM = 1;
var SKOVA = 1024;
var kova = (s, n) => {
  let h = 2166136261;
  for (let i2 = 0; i2 < s.length; i2++) {
    h ^= s.charCodeAt(i2);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % n;
};

// x402-notary/src/ilan-ara.js
var KAYNAK = "https://github.com/aslanklc04/agichainai-agent-tools/releases/download/jobs-index/";
var TAZE_MS = 6e5;
var ADRES_MS = 12e4;
var hata = (m, ek) => Object.assign(new Error(m), ek);
var gecici = () => hata("The job index is not reachable right now.", { gecici: true });
var man = null;
var adres = null;
var topla = (b) => {
  const o = new Array(b.length + 1);
  o[0] = 0;
  for (let i2 = 0; i2 < b.length; i2++) o[i2 + 1] = o[i2] + b[i2];
  return o;
};
async function manifest(fetchFn = fetch, simdi = Date.now()) {
  if (man && simdi - man.t < TAZE_MS) return man.v;
  try {
    const r = await fetchFn(KAYNAK + "manifest.json", { cf: { cacheTtl: 300, cacheEverything: true }, signal: AbortSignal.timeout(8e3) });
    if (!r.ok) throw new Error("manifest " + r.status);
    const v = await r.json();
    if (v.v !== SURUM || !/^ilan-\d{14}\.bin$/.test(v.dosya)) throw new Error("manifest s\xFCr\xFCm\xFC");
    const tA = v.belge.reduce((a, b) => a + b, 0), sA = tA + v.terim.reduce((a, b) => a + b, 0);
    man = { t: simdi, v: { ...v, bOfs: topla(v.belge), tOfs: topla(v.terim).map((x) => x + tA), sOfs: topla(v.sir).map((x) => x + sA) } };
  } catch (e) {
    console.error("JOBS_MANIFEST", String(e.message || e));
    if (!man) throw gecici();
  }
  return man.v;
}
async function parca(m, bas, son, fetchFn) {
  for (let d = 0; d < 2; d++) {
    const u = adres && adres.dosya === m.dosya && Date.now() - adres.t < ADRES_MS ? adres.u : KAYNAK + m.dosya;
    try {
      const r = await fetchFn(u, { headers: { range: `bytes=${bas}-${son - 1}` }, signal: AbortSignal.timeout(1e4) });
      if (r.status !== 206) {
        try {
          await r.body?.cancel();
        } catch {
        }
        adres = null;
        continue;
      }
      if (r.url && r.url !== u) adres = { dosya: m.dosya, u: r.url, t: Date.now() };
      return JSON.parse(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).text());
    } catch (e) {
      adres = null;
      if (d) console.error("JOBS_PART", String(e.message || e));
    }
  }
  throw gecici();
}
var kullanici = (m, kod) => hata(m, { kullanici: true, kod });
async function sirket(ad, { fetchFn = fetch, simdi = Date.now() } = {}) {
  const p = panoTani(ad), k = sirketAd(p ? p.s : ad);
  if (!k) throw kullanici("add ?company=<name, domain or job board link>", "missing_company");
  const m = await manifest(fetchFn, simdi), b = kova(k, SKOVA), L2 = (await parca(m, m.sOfs[b], m.sOfs[b + 1], fetchFn))[k] || [];
  return { m, L: p ? L2.filter((x) => x.board.source === p.a) : L2 };
}

// x402-notary/src/sirket-profil.js
var UA = "Mozilla/5.0 (compatible; AGIChainAI-company-profile/1; +https://agichainai.com/platform/)";
var AZAMI = 15e5;
var hata2 = (m, ek) => Object.assign(new Error(m), ek);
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
async function sayfa(url2, fetchFn, ms = 9e3) {
  try {
    const r = await fetchFn(url2, { headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml", "accept-language": "en" }, redirect: "follow", signal: AbortSignal.timeout(ms) });
    if (!/html/i.test(r.headers.get("content-type") || "")) {
      try {
        await r.body?.cancel();
      } catch {
      }
      return { http: r.status, url: r.url || url2, html: "", h: r.headers };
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
    return { http: r.status, url: r.url || url2, html: t, h: r.headers };
  } catch (e) {
    return { http: 0, hata: e.name === "TimeoutError" ? "timeout" : "unreachable", html: "", h: new Headers() };
  }
}
async function dns(ad, tur, fetchFn) {
  try {
    const r = await fetchFn(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(ad)}&type=${tur}`, { headers: { accept: "application/dns-json" }, signal: AbortSignal.timeout(5e3) });
    if (!r.ok) return null;
    const j = await r.json();
    return j.Status === 3 ? { yok: true, v: [] } : { v: (j.Answer || []).filter((x) => x.type === { MX: 15, TXT: 16, NS: 2, A: 1 }[tur]).map((x) => String(x.data).replace(/" "/g, "").replace(/^"|"$/g, "")) };
  } catch {
    return null;
  }
}
var EPOSTA = [[/google(mail)?\.com\.?$|googlemail/i, "Google Workspace"], [/outlook\.com|protection\.outlook/i, "Microsoft 365"], [/zoho/i, "Zoho Mail"], [/pphosted|ppe-hosted/i, "Proofpoint (filter)"], [/mimecast/i, "Mimecast (filter)"], [/protonmail|proton\.ch/i, "Proton Mail"], [/messagingengine/i, "Fastmail"], [/barracuda/i, "Barracuda (filter)"], [/amazonaws|awsapps/i, "Amazon"], [/yandex/i, "Yandex"], [/icloud/i, "iCloud"]];
var NSADI = [[/cloudflare/i, "Cloudflare"], [/awsdns/i, "Amazon Route 53"], [/googledomains|google\.com/i, "Google"], [/azure-dns/i, "Azure"], [/nsone/i, "NS1"], [/domaincontrol/i, "GoDaddy"], [/dnsimple/i, "DNSimple"], [/vercel-dns/i, "Vercel"], [/akam/i, "Akamai"], [/registrar-servers/i, "Namecheap"], [/ultradns/i, "UltraDNS"], [/wixdns/i, "Wix"]];
var TXT = [[/^atlassian-domain/i, "Atlassian"], [/^docusign=/i, "DocuSign"], [/^hubspot-/i, "HubSpot"], [/hubspotemail/i, "HubSpot"], [/^stripe-verification/i, "Stripe"], [/^openai-domain/i, "OpenAI"], [/^anthropic-domain/i, "Anthropic"], [/^facebook-domain/i, "Meta Business"], [/^slack-domain/i, "Slack"], [/^zoom[-_]/i, "Zoom"], [/^miro-/i, "Miro"], [/^notion[-_]/i, "Notion"], [/^figma-/i, "Figma"], [/^cursor-domain/i, "Cursor"], [/_spf\.salesforce|^salesforce/i, "Salesforce"], [/sendgrid/i, "SendGrid"], [/mailgun/i, "Mailgun"], [/servers\.mcsv/i, "Mailchimp"], [/amazonses/i, "Amazon SES"], [/zendesk/i, "Zendesk"], [/^onetrust/i, "OneTrust"], [/^1password/i, "1Password"], [/^dropbox-/i, "Dropbox"], [/^adobe-/i, "Adobe"], [/^webexdomain|^cisco-/i, "Cisco"], [/^linear-/i, "Linear"], [/^loom-/i, "Loom"], [/^canva-/i, "Canva"], [/^workplace-/i, "Workplace"], [/^MS=/, "Microsoft"], [/^asv=/, "Asana"], [/^rippling/i, "Rippling"], [/^vanta/i, "Vanta"], [/^drift-/i, "Drift"], [/greenhouse/i, "Greenhouse"]];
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
async function sirketProfili(ham2, { fetchFn = fetch, ilanFetch = fetchFn, simdi = Date.now() } = {}) {
  const d = alanAdi(ham2);
  if (!d) throw hata2("add ?domain=<company website domain>, e.g. ramp.com", { kullanici: true, kod: "bad_domain" });
  let [p, mx, txt, ns, dm] = await Promise.all([sayfa("https://" + d + "/", fetchFn), dns(d, "MX", fetchFn), dns(d, "TXT", fetchFn), dns(d, "NS", fetchFn), dns("_dmarc." + d, "TXT", fetchFn)]);
  if (!p.http) {
    const q = await sayfa("https://www." + d + "/", fetchFn);
    if (q.http) p = q;
  }
  if (mx?.yok || !p.http && mx && !mx.v.length && ns && !ns.v.length) throw hata2("this domain does not exist or has no website and mail records", { kullanici: true, durum: 404, kod: "no_match" });
  if (!p.http && !mx) throw hata2("The domain could not be read right now.", { gecici: true });
  const kapali = engel(p), s = kapali || !p.html ? sayfaOku("", "https://" + d) : sayfaOku(p.html, p.url);
  let panolar = s.boards, nereden = panolar.length ? "linked from the company website" : null;
  if (!panolar.length && s.pages.careers) {
    const t = panoTani(s.pages.careers);
    if (t) panolar = [t.a + "/" + t.s];
    else {
      const k = await sayfa(s.pages.careers, fetchFn, 7e3);
      if (k.html && !engel(k)) panolar = sayfaOku(k.html, k.url).boards;
    }
    if (panolar.length) nereden = "linked from the careers page";
  }
  let hiring = null;
  try {
    if (panolar.length) {
      const [a, ...r] = panolar[0].split("/"), pano = r.join("/"), { L: L2 } = await sirket(pano, { fetchFn: ilanFetch, simdi }), x = L2.find((y) => y.board.source === a && y.board.id.toLowerCase() === pano.toLowerCase());
      if (x) hiring = { ...x, match: "confirmed", matchedBy: nereden };
      else {
        const o = await panoOku(a, pano, { fetchFn, sureMs: 8e3 });
        if (o.http === 200) {
          const g2 = (n) => new Date(simdi - n * 864e5).toISOString().slice(0, 10), say = (n) => o.ilan.filter((y) => y.p >= g2(n)).length;
          hiring = { company: o.ilan[0]?.c || pano, board: { source: a, id: pano }, openJobs: o.ilan.length, postedLast7Days: say(7), postedLast30Days: say(30), newestJobs: o.ilan.sort((q, w) => (w.p || "").localeCompare(q.p || "")).slice(0, 5).map((y) => ({ title: y.t, location: y.l ?? null, postedAt: y.p ?? null, url: y.u })), match: "confirmed", matchedBy: nereden + ", read live" };
        }
      }
    }
    if (!hiring) {
      const { L: L2 } = await sirket(d, { fetchFn: ilanFetch, simdi });
      if (L2[0]) {
        const ayni = s.siteName && sirketAd(s.siteName) === sirketAd(L2[0].company);
        hiring = { ...L2[0], match: ayni ? "likely" : "possible", matchedBy: ayni ? "the job board has the same company name as the website" : "same name as the domain only; check that it is the same company" };
      }
    }
  } catch (e) {
    if (!e.gecici && !e.kullanici) console.error("PROFILE_HIRING", String(e.message || e));
  }
  const saglayan = (L2, T) => {
    for (const x of L2 || []) for (const [r, a] of T) if (r.test(x)) return a;
    return L2?.length ? "Other" : null;
  };
  const politika = /\bp\s*=\s*(none|quarantine|reject)/i.exec((dm?.v || []).find((x) => /^v=DMARC1/i.test(x)) || "")?.[1]?.toLowerCase() || null;
  const servis = [...new Set((txt?.v || []).flatMap((x) => TXT.filter(([r]) => r.test(x)).map(([, a]) => a)))];
  return {
    domain: d,
    name: s.siteName || (hiring?.match === "confirmed" ? hiring.company : null),
    title: s.title,
    description: s.description,
    language: s.language,
    website: { url: p.url || null, status: p.http || null, readable: !!p.html && !kapali && p.http < 300 && p.http !== 202, ...kapali ? { note: "The site refuses automated visits, so page details are missing. DNS and hiring data are still included." } : {} },
    links: s.pages,
    social: s.social,
    technologies: s.technologies,
    dns: { emailProvider: mx ? saglayan(mx.v.map((x) => x.split(" ").pop()), EPOSTA) : null, dnsProvider: ns ? saglayan(ns.v, NSADI) : null, dmarcPolicy: politika, verifiedServices: servis },
    hiring: hiring || { match: "none", note: "No job board found on Greenhouse, Lever, Ashby, SmartRecruiters or Recruitee. The company may still be hiring elsewhere." }
  };
}

// araclar/profil/src/main.mjs
await Actor.init();
var g = await Actor.getInput() || {};
var ham = [...g.domains || []].map((x) => typeof x === "string" ? x : x?.url || "").map((x) => x.trim()).filter(Boolean);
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
      r = await sirketProfili(w).then((x) => ({ ...x, found: true }));
    } catch (e) {
      r = { website: w, found: false, status: e.kullanici ? "not found" : "unreachable" };
      if (!e.kullanici && !e.gecici) log.warning("Failed: " + w + " " + String(e.message || e).slice(0, 120));
    }
    if (dur) return;
    if (r.found) {
      if (yon.getPricingInfo().isPayPerEvent && yon.calculateMaxEventChargeCountWithinLimit("company") <= 0) {
        dur = true;
        return;
      }
      const s = await Actor.pushData(r, "company");
      bulunan++;
      if (s?.eventChargeLimitReached) dur = true;
    } else await Actor.pushData(r);
    if (i % 25 === 0) await Actor.setStatusMessage(`${i} of ${L.length} websites read, ${bulunan} with a profile.`);
  }
}));
await Actor.exit(`Done: ${bulunan} of ${L.length} websites with a profile.${dur ? " Stopped at your cost limit." : i < L.length ? " Stopped before the time limit; run again with the rest." : ""}`);
