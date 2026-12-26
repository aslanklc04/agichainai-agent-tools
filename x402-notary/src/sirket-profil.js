// Şirket profili: bir alan adından herkese açık bilgiler (ana sayfa, DNS kayıtları, kendi ilan panosu). Kişi bilgisi toplanmaz.
import { manifest, sirket as ilanSirket } from "./ilan-ara.js";
import { panoTani, sirketAd } from "../../ilan/parca.mjs";
import { panoOku } from "../../ilan/actor/src/kaynak.mjs";
const UA = "Mozilla/5.0 (compatible; AGIChainAI-company-profile/1; +https://agichainai.com/platform/)", AZAMI = 1_500_000;
const hata = (m, ek) => Object.assign(new Error(m), ek);
export function alanAdi(ham) {
  let s = String(ham || "").trim().toLowerCase(); if (!s || s.length > 300) return null;
  try { s = new URL(/^[a-z]+:\/\//.test(s) ? s : "https://" + s).hostname.replace(/^www\./, "").replace(/\.$/, ""); } catch { return null; }
  return /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,24}|xn--[a-z0-9-]{2,59})$/.test(s) && !/(^|\.)(localhost|local|internal|localdomain|test|invalid|example|onion|arpa|workers\.dev)$/.test(s) ? s : null;
}
const temiz = (s, n) => { const x = String(s || "").replace(/&(amp|quot|#0?39|#x27|apos|lt|gt|nbsp);/gi, (_, k) => ({ amp: "&", quot: '"', "#39": "'", "#039": "'", "#x27": "'", apos: "'", lt: "<", gt: ">", nbsp: " " })[k.toLowerCase()] ?? " ").replace(/&#(\d{2,5});/g, (_, k) => String.fromCodePoint(+k)).replace(/&#x([0-9a-f]{2,5});/gi, (_, k) => String.fromCodePoint(parseInt(k, 16))).replace(/\s+/g, " ").trim(); return x ? x.slice(0, n) : null; };
export async function sayfa(url, fetchFn, ms = 9000) {
  try {
    const r = await fetchFn(url, { headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml", "accept-language": "en" }, redirect: "follow", signal: AbortSignal.timeout(ms) });
    if (!/html/i.test(r.headers.get("content-type") || "")) { try { await r.body?.cancel(); } catch {} return { http: r.status, url: r.url || url, html: "", h: r.headers }; }
    const o = r.body.getReader(), d = new TextDecoder(); let t = "", n = 0;
    while (n < AZAMI) { const { done, value } = await o.read(); if (done) break; n += value.length; t += d.decode(value, { stream: true }); }
    try { await o.cancel(); } catch {}
    return { http: r.status, url: r.url || url, html: t, h: r.headers };
  } catch (e) { return { http: 0, hata: e.name === "TimeoutError" ? "timeout" : "unreachable", html: "", h: new Headers() }; }
}
async function dns(ad, tur, fetchFn) {
  try { const r = await fetchFn(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(ad)}&type=${tur}`, { headers: { accept: "application/dns-json" }, signal: AbortSignal.timeout(5000) }); if (!r.ok) return null; const j = await r.json(); return j.Status === 3 ? { yok: true, v: [] } : { v: (j.Answer || []).filter((x) => x.type === { MX: 15, TXT: 16, NS: 2, A: 1 }[tur]).map((x) => String(x.data).replace(/" "/g, "").replace(/^"|"$/g, "")) }; } catch { return null; }
}
const EPOSTA = [[/google(mail)?\.com\.?$|googlemail/i, "Google Workspace"], [/outlook\.com|protection\.outlook/i, "Microsoft 365"], [/zoho/i, "Zoho Mail"], [/pphosted|ppe-hosted/i, "Proofpoint (filter)"], [/mimecast/i, "Mimecast (filter)"], [/protonmail|proton\.ch/i, "Proton Mail"], [/messagingengine/i, "Fastmail"], [/barracuda/i, "Barracuda (filter)"], [/amazonaws|awsapps/i, "Amazon"], [/yandex/i, "Yandex"], [/icloud/i, "iCloud"]];
const NSADI = [[/cloudflare/i, "Cloudflare"], [/awsdns/i, "Amazon Route 53"], [/googledomains|google\.com/i, "Google"], [/azure-dns/i, "Azure"], [/nsone/i, "NS1"], [/domaincontrol/i, "GoDaddy"], [/dnsimple/i, "DNSimple"], [/vercel-dns/i, "Vercel"], [/akam/i, "Akamai"], [/registrar-servers/i, "Namecheap"], [/ultradns/i, "UltraDNS"], [/wixdns/i, "Wix"]];
const TXT = [[/^atlassian-domain/i, "Atlassian"], [/^docusign=/i, "DocuSign"], [/^hubspot-/i, "HubSpot"], [/hubspotemail/i, "HubSpot"], [/^stripe-verification/i, "Stripe"], [/^openai-domain/i, "OpenAI"], [/^anthropic-domain/i, "Anthropic"], [/^facebook-domain/i, "Meta Business"], [/^slack-domain/i, "Slack"], [/^zoom[-_]/i, "Zoom"], [/^miro-/i, "Miro"], [/^notion[-_]/i, "Notion"], [/^figma-/i, "Figma"], [/^cursor-domain/i, "Cursor"], [/_spf\.salesforce|^salesforce/i, "Salesforce"], [/sendgrid/i, "SendGrid"], [/mailgun/i, "Mailgun"], [/servers\.mcsv/i, "Mailchimp"], [/amazonses/i, "Amazon SES"], [/zendesk/i, "Zendesk"], [/^onetrust/i, "OneTrust"], [/^1password/i, "1Password"], [/^dropbox-/i, "Dropbox"], [/^adobe-/i, "Adobe"], [/^webexdomain|^cisco-/i, "Cisco"], [/^linear-/i, "Linear"], [/^loom-/i, "Loom"], [/^canva-/i, "Canva"], [/^workplace-/i, "Workplace"], [/^MS=/, "Microsoft"], [/^asv=/, "Asana"], [/^rippling/i, "Rippling"], [/^vanta/i, "Vanta"], [/^drift-/i, "Drift"], [/greenhouse/i, "Greenhouse"]];
const WEB = [["WordPress", /\/wp-(content|includes)\//i], ["Shopify", /cdn\.shopify\.com/i], ["Webflow", /website-files\.com|data-wf-(site|page)/i], ["Wix", /static\.wixstatic\.com/i], ["Squarespace", /static1\.squarespace\.com/i], ["Framer", /framerusercontent\.com/i], ["Next.js", /\/_next\/static|__NEXT_DATA__/i], ["Nuxt", /\/_nuxt\/|__NUXT__/], ["Gatsby", /___gatsby/], ["Contentful", /ctfassets\.net/i], ["Sanity", /cdn\.sanity\.io/i], ["Google Tag Manager", /googletagmanager\.com\/(gtm|ns)/i], ["Google Analytics", /google-analytics\.com|gtag\/js/i], ["Segment", /cdn\.segment\.com/i], ["HubSpot", /js\.hs-scripts\.com|hsforms\.(net|com)|hs-analytics/i], ["Marketo", /munchkin\.marketo|mktoForms/i], ["Intercom", /widget\.intercom\.io|intercomSettings/i], ["Drift", /js\.driftt\.com/i], ["Zendesk", /static\.zdassets\.com/i], ["Hotjar", /static\.hotjar\.com/i], ["Optimizely", /cdn\.optimizely\.com/i], ["OneTrust", /cookielaw\.org|onetrust/i], ["Cookiebot", /consent\.cookiebot\.com/i], ["Stripe", /js\.stripe\.com/i], ["Sentry", /browser\.sentry-cdn\.com/i], ["6sense", /6sc\.co/i], ["Qualified", /js\.qualified\.com/i], ["Klaviyo", /static\.klaviyo\.com/i], ["Vimeo", /player\.vimeo\.com/i], ["Wistia", /fast\.wistia\.(com|net)/i]];
const SOSYAL = [["linkedin", /https?:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/(?:company|school|showcase)\/[\w%.&-]+/i], ["x", /https?:\/\/(?:www\.)?(?:twitter|x)\.com\/(?!intent|share|home|hashtag|search|i\/)\w{2,20}(?=["'/?\s])/i], ["github", /https?:\/\/(?:www\.)?github\.com\/(?!features|login|sponsors)[\w-]+(?=["'/?\s])/i], ["youtube", /https?:\/\/(?:www\.)?youtube\.com\/(?:@|c\/|channel\/|user\/)[\w.-]+/i], ["facebook", /https?:\/\/(?:www\.)?facebook\.com\/(?!sharer|tr\b|plugins|dialog)[\w.-]+/i], ["instagram", /https?:\/\/(?:www\.)?instagram\.com\/(?!p\/|explore)[\w.]+/i]];
const meta = (h, ad) => { for (const m of h.match(/<meta\b[^>]{0,2000}>/gi) || []) { if (new RegExp(`(?:name|property)\\s*=\\s*["']?${ad}["'\\s>]`, "i").test(m)) { const c = /content\s*=\s*("([^"]*)"|'([^']*)')/i.exec(m); if (c) return c[2] ?? c[3]; } } return null; };
/** Sayfadan alanlar (saf fonksiyon). */
export function sayfaOku(html, taban) {
  const bagl = [], re = /<a\b[^>]{0,1500}?href\s*=\s*["']([^"'#]{1,500})["'][^>]{0,1500}>([\s\S]{0,200}?)<\/a>/gi; let m;
  while ((m = re.exec(html)) && bagl.length < 1500) { try { bagl.push([new URL(m[1].replace(/&amp;/g, "&"), taban).href, m[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()]); } catch {} }
  const kok = alanAdi(taban), ic = (u) => { const a = alanAdi(u); return a && kok && (a === kok || a.endsWith("." + kok) || kok.endsWith("." + a)); };
  const bul = (yol, yazi, dis) => (bagl.find(([u, t]) => (dis || ic(u)) && yazi.test(t)) || bagl.find(([u]) => ic(u) && yol.test(u)))?.[0] || null;
  const sosyal = {}; for (const [ad, r] of SOSYAL) { const x = r.exec(html); if (x) sosyal[ad] = x[0]; }
  const panolar = [...new Set((html.match(/https?:\/\/(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io\/[^"'\s<>\\]+|https?:\/\/jobs\.(?:lever\.co|ashbyhq\.com|smartrecruiters\.com)\/[^"'\s<>\\]+|https?:\/\/careers\.smartrecruiters\.com\/[^"'\s<>\\]+|https?:\/\/[\w-]+\.recruitee\.com\/?/gi) || []).map((u) => u.replace(/&amp;/g, "&").replace("//job-boards.eu.", "//job-boards.").replace("//boards.eu.", "//boards.")).map(panoTani).filter(Boolean).map((p) => p.a + "/" + p.s))];
  const gomulu = /greenhouse\.io\/embed\/job_board(?:\/js)?\?for=([\w-]+)/i.exec(html); if (gomulu) panolar.unshift("greenhouse/" + gomulu[1].toLowerCase());
  const ad = temiz(meta(html, "og:site_name"), 100);
  return { siteName: ad, title: temiz(/<title[^>]*>([\s\S]{0,600}?)<\/title>/i.exec(html)?.[1], 200), description: temiz(meta(html, "description") || meta(html, "og:description"), 400), language: /<html[^>]*\blang\s*=\s*["']?([a-zA-Z-]{2,10})/i.exec(html)?.[1]?.toLowerCase() || null, social: sosyal, pages: { careers: bul(/\/(careers?|jobs|join-us|work-with-us|karriere)(\/|$|\?)/i, /^(careers?|jobs|join us|we.?re hiring|work with us|open (roles|positions))\b/i, true), pricing: bul(/\/(pricing|plans)(\/|$|\?)/i, /^(pricing|plans)\b/i), docs: bul(/\/(docs|documentation|developers?)(\/|$|\?)|\/\/(docs|developers?)\./i, /^(docs|documentation|developers?|api)\b/i), contact: bul(/\/contact/i, /^contact( us| sales)?$/i), about: bul(/\/(about|company)(\/|-us|$|\?)/i, /^about( us)?$/i) }, technologies: WEB.filter(([, r]) => r.test(html)).map(([a]) => a), boards: panolar };
}
export const engel = (p) => [202, 401, 403, 405, 429, 503].includes(p.http) || (p.http === 200 && /just a moment\.\.\.|attention required|verify you are human|enable javascript and cookies/i.test(p.html.slice(0, 6000)));
/** "Stripe | Financial Infrastructure…" + stripe.com → "Stripe". Yalnız alan adıyla örtüşen parça ad sayılır. */
export const baslikAd = (t, d) => { const y = (x) => String(x).toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, ""), P = d.split("."), k = y(P.length > 2 && P.at(-2).length <= 3 ? P.at(-3) : P.at(-2) || ""); if (!t || !k) return null; return t.split(/\s+[|–—:·-]\s+|:\s/).map((x) => x.trim()).find((x) => x.length <= 60 && y(x) && (y(x) === k || (k.length > 3 && y(x).includes(k) && x.split(" ").length <= 4))) || null; };
export async function sirketProfili(ham, { fetchFn = fetch, ilanFetch = fetchFn, simdi = Date.now() } = {}) {
  const d = alanAdi(ham); if (!d) throw hata("add ?domain=<company website domain>, e.g. ramp.com", { kullanici: true, kod: "bad_domain" });
  let [p, mx, txt, ns, dm] = await Promise.all([sayfa("https://" + d + "/", fetchFn), dns(d, "MX", fetchFn), dns(d, "TXT", fetchFn), dns(d, "NS", fetchFn), dns("_dmarc." + d, "TXT", fetchFn)]);
  if (!p.http) { const q = await sayfa("https://www." + d + "/", fetchFn); if (q.http) p = q; }
  if (mx?.yok || (!p.http && mx && !mx.v.length && ns && !ns.v.length)) throw hata("this domain does not exist or has no website and mail records", { kullanici: true, durum: 404, kod: "no_match" });
  if (!p.http && !mx) throw hata("The domain could not be read right now.", { gecici: true });
  const kapali = engel(p), s = kapali || !p.html ? sayfaOku("", "https://" + d) : sayfaOku(p.html, p.url);
  // İlan panosu: önce sitenin kendi bağlantısı (kesin), sonra kariyer sayfası, en son ad eşleşmesi (olası).
  let panolar = s.boards, nereden = panolar.length ? "linked from the company website" : null;
  if (!panolar.length && s.pages.careers) { const t = panoTani(s.pages.careers); if (t) panolar = [t.a + "/" + t.s]; else { const k = await sayfa(s.pages.careers, fetchFn, 7000); if (k.html && !engel(k)) panolar = sayfaOku(k.html, k.url).boards; } if (panolar.length) nereden = "linked from the careers page"; }
  let hiring = null;
  try {
    if (panolar.length) {
      const [a, ...r] = panolar[0].split("/"), pano = r.join("/"), { L } = await ilanSirket(pano, { fetchFn: ilanFetch, simdi }), x = L.find((y) => y.board.source === a && y.board.id.toLowerCase() === pano.toLowerCase());
      if (x) hiring = { ...x, match: "confirmed", matchedBy: nereden };
      else { const o = await panoOku(a, pano, { fetchFn, sureMs: 8000 }); if (o.http === 200) { const g = (n) => new Date(simdi - n * 864e5).toISOString().slice(0, 10), say = (n) => o.ilan.filter((y) => y.p >= g(n)).length; hiring = { company: o.ilan[0]?.c || pano, board: { source: a, id: pano }, openJobs: o.ilan.length, postedLast7Days: say(7), postedLast30Days: say(30), newestJobs: o.ilan.sort((q, w) => (w.p || "").localeCompare(q.p || "")).slice(0, 5).map((y) => ({ title: y.t, location: y.l ?? null, postedAt: y.p ?? null, url: y.u })), match: "confirmed", matchedBy: nereden + ", read live" }; } }
    }
    if (!hiring) { const { L } = await ilanSirket(d, { fetchFn: ilanFetch, simdi }); if (L[0]) { const ayni = s.siteName && sirketAd(s.siteName) === sirketAd(L[0].company); hiring = { ...L[0], match: ayni ? "likely" : "possible", matchedBy: ayni ? "the job board has the same company name as the website" : "same name as the domain only; check that it is the same company" }; } }
  } catch (e) { if (!e.gecici && !e.kullanici) console.error("PROFILE_HIRING", String(e.message || e)); }
  const saglayan = (L, T) => { for (const x of L || []) for (const [r, a] of T) if (r.test(x)) return a; return L?.length ? "Other" : null; };
  const politika = /\bp\s*=\s*(none|quarantine|reject)/i.exec((dm?.v || []).find((x) => /^v=DMARC1/i.test(x)) || "")?.[1]?.toLowerCase() || null;
  const servis = [...new Set((txt?.v || []).flatMap((x) => TXT.filter(([r]) => r.test(x)).map(([, a]) => a)))];
  // Site okunamadıysa ve iş ilanı da yoksa elde yalnız DNS kalır: bu bir şirket profili değildir, ücret alınmaz.
  if (!s.title && !s.description && !s.siteName && !["confirmed", "likely"].includes(hiring?.match)) throw Object.assign(new Error(kapali ? "this website refuses automated visits, so there is no profile to sell" : "this website could not be read, so there is no profile to sell"), { kullanici: true, kod: "website_not_readable", durum: 422, ek: { partial: { domain: d, website: { url: p.url || null, status: p.http || null }, dns: { emailProvider: mx ? saglayan(mx.v.map((x) => x.split(" ").pop()), EPOSTA) : null, dnsProvider: ns ? saglayan(ns.v, NSADI) : null, verifiedServices: servis } } } });
  return {
    domain: d, name: s.siteName || (hiring?.match === "confirmed" ? hiring.company : null) || baslikAd(s.title, d), title: s.title, description: s.description, language: s.language,
    website: { url: p.url || null, status: p.http || null, readable: !!p.html && !kapali && p.http < 300 && p.http !== 202, ...(kapali ? { note: "The site refuses automated visits, so page details are missing. DNS and hiring data are still included." } : {}) },
    links: s.pages, social: s.social, technologies: s.technologies,
    dns: { emailProvider: mx ? saglayan(mx.v.map((x) => x.split(" ").pop()), EPOSTA) : null, dnsProvider: ns ? saglayan(ns.v, NSADI) : null, dmarcPolicy: politika, verifiedServices: servis },
    hiring: hiring || { match: "none", note: "No job board found on Greenhouse, Lever, Ashby, SmartRecruiters or Recruitee. The company may still be hiring elsewhere." },
  };
}
export { manifest };
