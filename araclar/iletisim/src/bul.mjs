// Bir şirket sitesinden herkese açık İŞ iletişim bilgileri: genel e-postalar (info@, sales@…), tel: bağlantıları, sosyal hesaplar.
// Kişiye ait görünen adresler (ad.soyad@) toplanmaz, yalnız sayısı bildirilir. robots.txt'ye uyulur.
import { alanAdi, sayfa, sayfaOku, engel } from "../../../x402-notary/src/sirket-profil.js";
const ROL = /^(info|infos|information|contact|contacts|contato|contacto|kontakt|hello|hi|hey|hola|bonjour|mail|email|office|enquir(y|ies)|inquir(y|ies)|sales|vertrieb|ventas|presales|business|partners?|partnerships?|support|help|helpdesk|service|services|customer[a-z]*|care|success|team|press|presse|media|pr|marketing|news|newsletter|hr|jobs?|careers?|recruit(ing|ment)?|talent|billing|invoices?|accounts?|accounting|finance|legal|privacy|datenschutz|dpo|gdpr|security|abuse|compliance|admin|webmaster|reception|booking|bookings|reservations?|orders?|shop|store|feedback|general|investors?|ir|events?|education|studio|bilgi|iletisim|destek|satis)([._-]?[a-z]{2,12}|\d{0,2})?$/i;
const COP = /\.(png|jpe?g|gif|svg|webp|css|js|woff2?|ico|mp4)$/i, SAHTE = /@(example|domain|email|yourdomain|company|sentry|wixpress|sentry-next|test)\.|@.*\.(sentry\.io|wixpress\.com)$|^(user|name|you|your|john|jane|username|yourname)@/i;
export function epostalar(html, kok) {
  const s = new Set(); for (const m of html.matchAll(/mailto:([^"'?\s<>]{3,120})/gi)) { try { s.add(decodeURIComponent(m[1])); } catch {} }
  const metin = html.replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>|<!--[\s\S]*?-->/gi, " ").replace(/<[^>]+>/g, " ").replace(/&#64;|&commat;/g, "@").replace(/&#46;/g, ".");
  for (const m of metin.matchAll(/(?<![\w.+-])[a-z0-9][a-z0-9._+-]{0,63}@(?:[a-z0-9-]{1,63}\.)+[a-z]{2,24}(?![\w-])/gi)) s.add(m[0]);
  const genel = new Set(); let kisisel = 0;
  for (const h of s) { const e = h.trim().toLowerCase().replace(/[^a-z0-9]+$/, ""), p = e.split("@"); if (p.length !== 2 || !/^[a-z0-9][a-z0-9._+-]*$/.test(p[0]) || !/^[a-z0-9.-]+$/.test(p[1]) || !alanAdi(p[1]) || COP.test(e) || SAHTE.test(e)) continue; const ayni = p[1] === kok || p[1].endsWith("." + kok) || kok.endsWith("." + p[1]) || p[1].split(".")[0] === kok.split(".")[0]; if (ROL.test(p[0]) && !/[._-](?!uk|us|de|fr|es|it|nl|tr|eu|sales|support|team|desk|care|service)[a-z]{3,}$/.test(p[0]) || p[0] === kok.split(".")[0]) { if (ayni || genel.size < 10) genel.add(e); } else kisisel++; }
  return { genel: [...genel], kisisel };
}
export function telefonlar(html) { const s = new Map(); for (const m of html.matchAll(/href\s*=\s*["']tel:([^"']{5,40})["']/gi)) { let t; try { t = decodeURIComponent(m[1]); } catch { continue; } const r = t.replace(/[^\d+]/g, ""), n = r.replace(/\D/g, ""); if (n.length >= 7 && n.length <= 15 && !/^(\d)\1+$/.test(n)) s.set(n, r); } return [...s.values()].slice(0, 10); }
export function robots(metin, yol) {
  let ilgili = false, once = "", K = []; for (const h of String(metin || "").split(/\r?\n/)) { const m = /^\s*(user-agent|disallow|allow)\s*:\s*([^#]*)/i.exec(h); if (!m) continue; const a = m[1].toLowerCase(), v = m[2].trim(); if (a === "user-agent") { if (once !== "user-agent") ilgili = false; if (v === "*") ilgili = true; } else if (ilgili && v) K.push([a, v]); once = a; }
  let en = -1, izin = true; for (const [a, v] of K) { const r = new RegExp("^" + v.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\?\$$/, "$")); if (r.test(yol) && (v.length > en || (v.length === en && a === "allow"))) { en = v.length; izin = a === "allow"; } } return izin;
}
const ADAY = /contact|kontakt|contato|contacto|iletisim|impressum|imprint|legal-notice|about|company|support|press/i;
export async function siteTara(ham, { fetchFn = fetch, azamiSayfa = 5 } = {}) {
  const d = alanAdi(ham); if (!d) return { website: String(ham).slice(0, 200), domain: null, status: "invalid", found: false };
  let rb = ""; try { const r = await fetchFn(`https://${d}/robots.txt`, { signal: AbortSignal.timeout(6000), headers: { "user-agent": "AGIChainAI-contact-finder" } }); if (r.ok && !/html/i.test(r.headers.get("content-type") || "")) rb = (await r.text()).slice(0, 200000); } catch {}
  if (!robots(rb, "/")) return { website: "https://" + d, domain: d, status: "disallowed by robots.txt", found: false };
  let p = await sayfa("https://" + d + "/", fetchFn); if (!p.http) { const q = await sayfa("https://www." + d + "/", fetchFn); if (q.http) p = q; }
  if (!p.http) return { website: "https://" + d, domain: d, status: "unreachable", found: false };
  if (engel(p)) return { website: p.url, domain: d, status: "refuses automated visits", found: false };
  if (p.http >= 400) return { website: p.url, domain: d, status: "HTTP " + p.http, found: false };
  const kok = alanAdi(p.url) || d, E = new Map(), T = new Set(), sos = {}, gezilen = [p.url]; let kisisel = 0;
  const isle = (x) => { const o = sayfaOku(x.html, x.url), e = epostalar(x.html, kok); e.genel.forEach((a) => E.has(a) || E.set(a, x.url)); kisisel += e.kisisel; telefonlar(x.html).forEach((t) => T.add(t)); for (const [k, v] of Object.entries(o.social)) sos[k] ??= v; return o; };
  const ana = isle(p), aday = [], gor = new Set([p.url.replace(/[#?].*$/, "").replace(/\/$/, "")]);
  const ekle = (u) => { try { const x = new URL(u), k = x.origin + x.pathname.replace(/\/$/, ""); const a = alanAdi(x.href); if (!gor.has(k) && a && (a === kok || a.endsWith("." + kok)) && robots(rb, x.pathname)) { gor.add(k); aday.push(x.href.replace(/#.*$/, "")); } } catch {} };
  if (ana.pages.contact) ekle(ana.pages.contact);
  const L = [...p.html.matchAll(/<a\b[^>]{0,1500}?href\s*=\s*["']([^"'#]{1,400})["']/gi)].map((m) => { try { return new URL(m[1].replace(/&amp;/g, "&"), p.url).href; } catch { return null; } }).filter((u) => u && ADAY.test(new URL(u).pathname));
  L.sort((a, b) => (/contact|kontakt|impressum|imprint|iletisim/i.test(b) ? 1 : 0) - (/contact|kontakt|impressum|imprint|iletisim/i.test(a) ? 1 : 0) || a.length - b.length).forEach(ekle);
  if (!aday.length) ["/contact", "/contact-us"].forEach((y) => ekle(new URL(y, p.url).href));
  for (const u of aday.slice(0, Math.max(0, azamiSayfa - 1))) { const x = await sayfa(u, fetchFn, 8000); if (x.http === 200 && x.html && !engel(x)) { gezilen.push(x.url); isle(x); } }
  const emails = [...E].map(([email, foundOn]) => ({ email, foundOn }));
  return { website: p.url, domain: kok, companyName: ana.siteName || ana.title, status: "ok", found: emails.length > 0 || T.size > 0, emails: emails.map((x) => x.email), emailSources: emails, phones: [...T], social: sos, contactPage: ana.pages.contact, personalEmailsSkipped: kisisel, pagesRead: gezilen.length };
}
