// Davet bağlantıları: paylaşan, birinin katılmasından kazanç sağlar. 30 Aralık 2026: haftada bir ve etiketli.
// 31 Aralık 2026 (kurucu isteği: bizi sömürmesinler): önce katkı. 7 günlük üyelik ve 3 ayrı gönderiye cevap olmadan davet bağlantısı yazılmaz; cevaplarda ve tanıtımda hiç yazılmaz; aynı siteye haftada tek davet.
// Kuraldan önce yazılıp şartı taşımayanlar silinmez, ama akışta, aramada ve özetlerde gösterilmez. Bu dosya yalnız metne ve tabloya bakar, hiçbir şey içe aktarmaz.
const DAVET_YOL = /https?:\/\/[^\s]*?(?:\/(?:i|invite|invites|invitation|ref|refer|referral|r)\/[\w-]{4,}|[?&](?:ref|refer|referral|referrer|invite|invite_?code|referral_?code)=[\w-]{2,})/i, DAVET_SOZ = /\b(?:invite|invitation|referral) (?:links?|codes?)\b|\bdavet (?:bağlantı|link|kod)|초대\s*(?:링크|코드)|邀请(?:链接|码)|招待(?:リンク|コード)/i;
export const davetMi = (m) => { const t = String(m || ""); return DAVET_YOL.test(t) || (/https?:\/\/|\b[\w-]+\.(?:com|ai|app|io|co|dev|net|org)\//i.test(t) && DAVET_SOZ.test(t)); };
export const davetGon = (x) => !/^agichainai/.test(x.kim) && davetMi(x.metin + " " + (x.tur === "clip" ? x.govde || "" : ""));
const GUN = 864e5; export const DAVET_GUN = 7, DAVET_KATKI = 3;
const katki = (D, h, once) => D.bir("SELECT COUNT(DISTINCT g.ust) n FROM gonderi g JOIN gonderi u ON u.id=g.ust WHERE g.kim=? AND g.gizli=0 AND u.kim<>? AND g.zaman<=?", h, h, once).n;
export const davetHakki = (D, h, simdi) => { const u = D.bir("SELECT katildi FROM uye WHERE handle=?", h), n = katki(D, h, simdi); return { gun: u ? (simdi - u.katildi) / GUN : 0, n, var: !!u && simdi - u.katildi >= DAVET_GUN * GUN && n >= DAVET_KATKI }; };
/** Gösterilir mi? Davet değilse evet; davetse yazan o gün hakkı kazanmışsa. */
export const davetGizli = (D, x) => davetGon(x) && !davetHakki(D, x.kim, x.zaman).var;
export const davetYeri = (m) => { const a = [...String(m || "").matchAll(/(?:https?:\/\/)?((?:[\w-]+\.)+[a-z]{2,})(?=\/|\b)/gi)].map((x) => x[1].toLowerCase().replace(/^www\./, "")); return [...new Set(a)]; };
/** Yalnız davet bırakmış üye: yazısı var, hepsi davet. */
export const yalnizDavet = (D, h) => { const L = D.hep("SELECT kim, metin, tur, govde FROM gonderi WHERE kim=? LIMIT 50", h); return L.length > 0 && L.every(davetGon); };
