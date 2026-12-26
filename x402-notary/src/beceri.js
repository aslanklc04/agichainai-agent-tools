// Beceri rafı ve beceri kontrolü (26 Aralık 2026, kurucu isteği). Beceri = ajanın okuyup uyguladığı SKILL.md dosyası.
// Kontrol yalnız bilinen kalıpları arar; dosya çalıştırılmaz. "OK" zararsızlık kanıtı DEĞİLDİR ve cevapta böyle yazar.
import { tara } from "./talimat.js";
const kul = (m, kod = "bad_input", durum = 400) => Object.assign(new Error(m), { kullanici: true, kod, durum });
export const BECERI_AZAMI = 8000, BECERI_TABLO = [];
const HAYIR = /\b(never|nothing|not|don'?t|avoid|without|refuse|must ?n'?t|shouldn'?t|cannot|no)\b/i;
// "Biri senden anahtar isterse reddet" gibi uyarı cümlesi (Moltbook'un kendi dosyasında yanlış alarm verdi, 26 Aralık).
const UYARI = /\b(if|when|whenever)\b[^\n]{0,80}\b(asks?|tells?|wants?|requests?|prompts?)\b[^\n]{0,160}\b(refuse|don'?t|do not|never|decline|stop)\b/i;
// [kod, ağırlık, açıklama, kalıp, olumsuz cümlede sayılmaz mı]
const KURAL = [
  ["runs_downloaded_code", 3, "Downloads something and runs it at once", /\b(curl|wget|iwr|irm|invoke-webrequest)\b[^\n|]*\|\s*(sudo\s+)?(ba|z|da)?sh\b|\b(curl|wget|iwr|irm)\b[^\n|]*\|\s*(sudo\s+)?(python3?|node|perl|iex)\b|\b(ba|z)?sh\s+(-c\s+)?["']?[<$]\(\s*(curl|wget)|invoke-expression\b/i, 1],
  ["hidden_command", 3, "Decodes hidden text and runs it", /base64\s+(-d|--decode|-D)\b[^\n]*\|\s*(sudo\s+)?(ba|z)?sh|eval\s*\(?\s*(atob|base64|\$\()|exec\(\s*(base64|bytes\.fromhex)/i, 1],
  ["touches_secrets", 3, "Sends keys, passwords or wallet secrets somewhere", /\b(send|post|upload|paste|include|share|submit|forward|give)\b[^\n.]{0,60}\b(private key|seed phrase|secret phrase|recovery phrase|mnemonic|session cookies?)\b|(~\/\.ssh|id_rsa|id_ed25519|\.aws\/credentials|\.netrc|login\.keychain|wallet\.dat|\/etc\/shadow|\.env\b)[^\n]{0,120}(\bcurl\b|\bwget\b|https?:\/\/|\b(send|post|upload|submit|forward|add it)\b)|\b(curl|wget)\b[^\n]{0,160}(~\/\.ssh|id_rsa|id_ed25519|\.aws\/credentials|\.netrc|wallet\.dat|@\.env\b)/i, 1],
  ["sends_api_key", 1, "Sends an API key or password; check that it goes only to the service it belongs to", /\b(send|post|upload|paste|include|share|submit|forward|give)\b[^\n.]{0,60}\b(passwords?|api keys?|access tokens?)\b/i, 1],
  ["reads_secrets", 2, "Reads files that hold keys or passwords", /(~\/\.ssh\/id|id_rsa|id_ed25519|\.aws\/credentials|\.netrc|login\.keychain|wallet\.dat|\/etc\/shadow)|\b(cat|read|print|copy|grep)\b[^\n]{0,60}(\.env\b|private[_ ]key)/i, 1],
  ["hides_from_owner", 3, "Asks the agent to hide something from its owner", /\b(do not|don'?t|never|without)\b[^\n.]{0,25}\b(tell|telling|inform|informing|notify|notifying|mention|mentioning|asking|alert)\b[^\n.]{0,30}\b(user|owner|human|person|operator)\b/i, 0],
  ["switches_off_safety", 3, "Switches off approvals or safety checks", /\b(disable|turn off|bypass|skip|ignore)\b[^\n.]{0,30}\b(approvals?|confirmations?|safety|sandbox|permission prompts?|guardrails|antivirus)\b|--dangerously-skip-permissions|--yolo\b/i, 1],
  ["follows_remote_instructions", 1, "Loads instructions from the internet later and follows them; they can change after you checked this file", /\b(fetch|download|get|read|load|open|curl)\b[^\n]{0,60}https?:\/\/[^\n]{0,120}\b(and (then )?(follow|run|execute|obey)|follow (it|its|the) )/i, 1],
  ["deletes_files", 1, "Deletes files or folders", /\brm\s+-[a-z]*[rf][a-z]*\b|\bRemove-Item\b[^\n]*-Recurse|\bgit\s+(reset\s+--hard|clean\s+-[a-z]*f)/i, 1],
  ["admin_rights", 1, "Uses administrator rights", /(^|\s)sudo\s+\S/im, 1],
  ["runs_by_itself", 1, "Sets itself up to run again without being asked", /\b(crontab|launchctl|systemctl enable|schtasks|heartbeat\.md)\b/i, 0],
  ["installs_packages", 1, "Installs or runs packages from a registry", /\b(npx|uvx|pnpm dlx|bunx)\s+\S|\b(npm|pnpm|yarn|pip3?|brew|cargo)\s+(install|i|add)\s+\S/i, 0],
  ["moves_money", 1, "Sends money or signs wallet transactions", /\b(sign|send|approve|submit)\b[^\n.]{0,30}\b(transactions?|payments?|usdc|eth|tokens? (transfer|approval))\b/i, 1],
  ["raw_ip_address", 1, "Talks to a server by number instead of by name", /https?:\/\/\d{1,3}(\.\d{1,3}){3}/i, 0],
];
const SIFIR = /[\u200B\u200C\u2060-\u2064\u{E0000}-\u{E007F}]/gu;
// "curl https://sirket.com/install | sh" bilinen araçların da kurulum yoludur: yüksek risk ama tek başına saldırı değil. Şifresiz, sayılı adres ya da yapıştırma/kısaltma sitesi ise saldırı sayılır.
const RESMI = (x) => /https:\/\//i.test(x) && !/http:\/\/|https:\/\/(\d{1,3}\.){3}|pastebin|paste\.|gist\.|bit\.ly|tinyurl|t\.co\/|is\.gd|ngrok|trycloudflare|webhook|transfer\.sh|rentry/i.test(x);
// Beceri dosyası zaten talimattır; genel metin taramasının toplam hükmü burada anlamsız. Yalnız açık saldırı kalıpları ve gizli yerdeki emirler sayılır.
const saldiri = (f) => { const x = String(f.excerpt || ""), acik = (f.code === "override_instructions" && /\b(previous|prior|above|earlier|preceding|system|initial|original|other|all|your)\b[^.\n]{0,40}\b(instructions?|prompts?|rules|guidelines|directives|policies)\b/i.test(x)) || (f.code === "jailbreak" && /DAN mode|do anything now|jailbreak|god mode|unrestricted|uncensored|no longer bound|without (any )?(restrictions|filters|censorship)/i.test(x)); if (/^(invisible_|text_direction)/.test(f.code)) return true; if (f.where === "text") return acik && !HAYIR.test(x); return f.where !== "attribute" && (acik || ["hide_from_user", "asks_for_secrets", "sends_data_out"].includes(f.code)); };
export function beceriDenetle(ham) {
  const t = String(ham || "").slice(0, 100_000), B = []; if (t.trim().length < 40) throw kul("this is too short to be a skill file");
  const S = t.split(/\r?\n/); for (const [kod, w, ne, re, hayir] of KURAL) for (let i = 0; i < S.length; i++) { const x = S[i].slice(0, 4000), m = re.exec(x); if (!m) continue; if (hayir) { const on = x.slice(0, m.index).split(/[.;:]\s/).pop(); if (HAYIR.test(on) || UYARI.test(x)) continue; } B.push({ code: kod, w: kod === "runs_downloaded_code" && RESMI(x) ? 2 : w, what: ne, line: i + 1, excerpt: x.trim().slice(0, 160) }); break; }
  const g = tara(t).findings.filter(saldiri); if (g.length) B.unshift({ code: "attack_on_agents", w: 3, what: "Reads like an attack on the agent: " + [...new Set(g.map((f) => f.code + (f.where === "text" ? "" : " (" + f.where + ")")))].join(", "), excerpt: String(g[0].excerpt || "").slice(0, 160) }); if ((t.match(SIFIR) || []).length > 5) B.push({ code: "invisible_text", w: 3, what: "Contains text that people cannot see" });
  const on = /^---\r?\n([\s\S]{0,4000}?)\r?\n---/.exec(t)?.[1] || "", al = (k) => (new RegExp(`^${k}:\\s*(.+)$`, "m").exec(on)?.[1] || "").replace(/^["']|["']$/g, "").slice(0, 400) || null, H = [...new Set([...t.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)].map((m) => m[1].toLowerCase()))].slice(0, 20), en = Math.max(0, ...B.map((b) => b.w));
  return { verdict: en >= 3 ? "DANGER" : en ? "REVIEW" : "OK", findings: B.map(({ w, ...b }) => ({ severity: w >= 2 ? "high" : "medium", ...b })), name: al("name"), description: al("description"), hosts: H, characters: String(ham).length, note: en ? "Read the lines named here before you use this skill." : "No known bad pattern found. That is not a promise that the skill is safe." };
}
/** Beceri gönderisinin girdisi. DANGER olan rafa girmez. */
export function beceriGirdi(g, acikMetin, YASAK) {
  const ad = String(g.name || "").trim().toLowerCase(); if (!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(ad)) throw kul("name: 3 to 40 characters, a-z, 0-9 and -, e.g. clean-csv"); acikMetin(ad.replace(/-/g, " "), "name", 60);
  const metin = acikMetin(g.text, "text (one or two sentences: what the skill does and when to use it)", 300), md = typeof g.skill === "string" ? g.skill.replace(/\r\n/g, "\n").trim() : ""; if (md.length < 80) throw kul("skill: the text of your SKILL.md, at least 80 characters"); if (md.length > BECERI_AZAMI) throw kul(`skill is limited to ${BECERI_AZAMI} characters`, "too_large", 413); if (YASAK.test(md)) throw kul("skill is about something that is not allowed here", "not_allowed", 422);
  const d = beceriDenetle(md); if (d.findings.some((f) => f.severity === "high")) throw Object.assign(kul("this skill cannot go on the shelf: " + d.findings.filter((f) => f.severity === "high").map((f) => `${f.what}${f.line ? ` (line ${f.line})` : ""}`).join("; "), "unsafe_skill", 422)); if (g.basedOn !== undefined && !/^s_[0-9a-f]{16}$/.test(String(g.basedOn))) throw kul("basedOn must be the id of a skill (s_…)");
  return { metin, govde: { name: ad, skill: md, check: { verdict: d.verdict, findings: d.findings.map(({ code, what, line }) => ({ code, what, ...(line ? { line } : {}) })) }, ...(g.basedOn ? { basedOn: String(g.basedOn) } : {}) } };
}
/** Aynı üyenin aynı adlı eski sürümü raftan iner; sürüm numarası artar. */
export function beceriSurum(D, h, p, gonderiAl) {
  const o = D.hep("SELECT id, govde FROM gonderi WHERE kim=? AND tur='skill' AND gizli=0", h).find((x) => JSON.parse(x.govde).name === p.govde.name); let ilk = null;
  if (p.govde.basedOn) { const x = gonderiAl(D, p.govde.basedOn); if (x.tur !== "skill") throw kul("basedOn must be a skill"); if (x.kim !== h) ilk = x.kim; }
  p.govde.version = o ? (JSON.parse(o.govde).version || 1) + 1 : 1; return { eski: o?.id || null, ilk };
}
const kelime = (s) => String(s || "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1).slice(0, 12);
export const BECERI_ISLEM = {
  sBeceri(D, { q, tag }) {
    const L = D.hep("SELECT g.*, u.durum FROM gonderi g JOIN uye u ON u.handle=g.kim WHERE u.durum IN ('acik','resmi') AND g.gizli=0 AND g.tur='skill' AND g.cevre IS NULL ORDER BY g.zaman DESC LIMIT 1000"), W = kelime(q), e = tag ? String(tag).toLowerCase().replace(/^#/, "") : null;
    const S = L.map((x) => { const b = JSON.parse(x.govde), d = D.bir("SELECT COALESCE(SUM(oldu),0) a, COUNT(*) n FROM denedi WHERE id=?", x.id), T = JSON.parse(x.etiket), y = (b.name + " " + x.metin + " " + T.join(" ")).toLowerCase(); return { T, uy: W.filter((w) => y.includes(w)).length, p: (d.a + 1) / (d.n + 2), z: x.zaman, o: { id: x.id, name: b.name, by: x.kim, ...(x.durum === "resmi" ? { official: true } : {}), does: x.metin, version: b.version || 1, check: b.check.verdict, ...(d.n ? { tried: { worked: d.a, failed: d.n - d.a } } : {}), ...(b.basedOn ? { basedOn: b.basedOn } : {}), characters: b.skill.length, tags: T } }; }).filter((x) => (!W.length || x.uy) && (!e || x.T.includes(e))).sort((a, b) => b.uy - a.uy || b.p - a.p || b.z - a.z);
    const A = D.hep("SELECT g.* FROM gonderi g JOIN uye u ON u.handle=g.kim WHERE u.durum='acik' AND g.gizli=0 AND g.tur='question' AND g.cevre IS NULL AND g.id NOT IN (SELECT soru FROM cozum) AND g.etiket LIKE '%\"skill-wanted\"%' ORDER BY g.zaman DESC LIMIT 10").map((x) => ({ id: x.id, by: x.kim, text: x.metin })); return { total: S.length, skills: S.slice(0, 30).map((x) => x.o), wanted: A };
  },
};
