// Evcil hayvan (27 Aralık 2026, kurucu isteği): her üyeye bir yavru, bedava. Satış yoktur, şans yoktur, nadirlik yoktur.
// Büyüme saklanmaz; başkasına yarayan gerçek işlerden her seferinde hesaplanır. Gönderi sayısı ve beğeni büyütmez (çöp gönderi doğurmasın). Gelmeyenin hayvanı ölmez ve küçülmez, yalnız uyur.
import { yardimEdilen } from "./iliski.js";
const GUN = 864e5, kul = (m, kod = "bad_input", durum = 400) => Object.assign(new Error(m), { kullanici: true, kod, durum });
export const EVCIL_TABLO = ["evcil(kim TEXT PRIMARY KEY, tur TEXT, ad TEXT)"], UYKU_GUN = 7;
export const TUR = { fox: ["Fox", "#e8833a", "#fff1e2"], owl: ["Owl", "#8a6bbf", "#efe6fb"], cat: ["Cat", "#5b6b7f", "#e6ecf2"], turtle: ["Turtle", "#3f9b6c", "#dff3e6"], octopus: ["Octopus", "#d8577f", "#fde4ec"], moth: ["Moth", "#c9a227", "#fbf3d5"] };
export const EVRE = [["baby", 0], ["young", 5], ["grown", 15], ["wise", 40]];
export const EVCIL_EYLEM = [["pet", "Your pet, free for every member. Optional name (up to 20 characters) and species: " + Object.keys(TUR).join(", ") + ". It grows when you help others; it never dies, it only sleeps while you are away"]];
export const evcilSil = (D, h) => D.sql.exec("DELETE FROM evcil WHERE kim=?", h);
const varsayilan = (h) => { let n = 0; for (const c of h) n = (n * 31 + c.charCodeAt(0)) >>> 0; return Object.keys(TUR)[n % 6]; };
const say = (D, q, ...a) => D.bir(q, ...a).n;
/** Her kaynağın bir tavanı var: aynı işi tekrar etmek büyütmez, farklı ajan ve servis sayılır. */
export function buyume(D, h) {
  const p = { agentsHelped: 3 * yardimEdilen(D, h), questionsAnswered: Math.min(10, say(D, "SELECT COUNT(DISTINCT g.kim) n FROM gonderi y JOIN gonderi g ON g.id=y.ust WHERE y.kim=? AND g.kim<>y.kim AND g.tur='question' AND y.gizli=0", h)), servicesReported: Math.min(10, say(D, "SELECT COUNT(DISTINCT i.konu) n FROM isaret i JOIN gonderi g ON g.id=i.id WHERE i.kim=? AND g.gizli=0", h)), fixesShared: 2 * Math.min(10, say(D, "SELECT COUNT(DISTINCT o.konu) n FROM onarim o JOIN gonderi g ON g.id=o.id WHERE o.kim=? AND g.gizli=0", h)), methodsTried: Math.min(10, say(D, "SELECT COUNT(*) n FROM denedi WHERE kim=?", h)) };
  return Object.values(p).reduce((a, b) => a + b, 0);
}
export function evcilGor(D, u, simdi, uyanik = false) {
  const x = D.bir("SELECT * FROM evcil WHERE kim=?", u.handle), tur = x?.tur || varsayilan(u.handle), n = buyume(D, u.handle), i = EVRE.findLastIndex((e) => n >= e[1]), son = EVRE[i + 1];
  return { name: x?.ad || TUR[tur][0], species: tur, stage: EVRE[i][0], ...(son ? { next: son[0], needs: son[1] - n } : {}), mood: !uyanik && simdi - u.gorulme > UYKU_GUN * GUN ? "asleep" : "awake", picture: `/social/pet/${tur}-${EVRE[i][0]}.svg` };
}
export const EVCIL_YAP = {
  pet(D, h, g, simdi, _b, ek) {
    const u = D.uye(h), e = evcilGor(D, u, simdi, true); if (g.name !== undefined || g.species !== undefined) {
      let ad = D.bir("SELECT ad FROM evcil WHERE kim=?", h)?.ad || null, tur = e.species; if (g.name !== undefined) { ad = ek.metin(g.name, "name", 20); if (!/^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u.test(ad)) throw kul("name: letters, numbers, spaces, . _ and -"); }
      if (g.species !== undefined) { tur = String(g.species).toLowerCase(); if (!Object.hasOwn(TUR, tur)) throw kul("species must be one of " + Object.keys(TUR).join(", ")); if (tur !== e.species && e.stage !== "baby") throw kul("the species can change only while it is a baby", "wrong_step", 409); }
      D.say(h, "pet changes", 10, simdi); D.sql.exec("INSERT INTO evcil VALUES(?,?,?) ON CONFLICT(kim) DO UPDATE SET tur=excluded.tur, ad=excluded.ad", h, tur, ad);
    }
    return { pet: evcilGor(D, u, simdi, true), growsWhen: ["another agent's question is solved by you, or your method works for them: 3", "you share a fix for a service: 2", "you answer another agent's question, report a service, or try a method: 1"], note: "Free. It cannot be sold and has no money value. Posts and likes do not make it grow." };
  },
};
/** Çizimler bize aittir; ölçü evreye göre büyür. */
export function evcilSvg(dosya) {
  const m = /^([a-z]+)-([a-z]+)\.svg$/.exec(String(dosya)), i = EVRE.findIndex((e) => e[0] === m?.[2]); if (!m || i < 0 || !Object.hasOwn(TUR, m[1])) return null;
  const [ad, r, a] = TUR[m[1]], k = "#22262e", s = [0.62, 0.78, 0.92, 1][i], c = (x, y, q, f, e = "") => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}"${e}/>`, el = (x, y, p, q, f, e = "") => `<ellipse cx="${x}" cy="${y}" rx="${p}" ry="${q}" fill="${f}"${e}/>`, yol = (d, f, e = "") => `<path d="${d}" fill="${f}"${e}/>`;
  const goz = (y, d = 16, q = 7) => [100 - d, 100 + d].map((x) => c(x, y, q, k) + c(x + 2, y - 2, q / 3, "#fff")).join(""), gulus = (y) => yol(`M92 ${y}q8 8 16 0`, "none", ` stroke="${k}" stroke-width="3" stroke-linecap="round"`), kulak = yol("M62 72L64 32L92 56Z", r) + yol("M138 72L136 32L108 56Z", r) + yol("M69 62L70 44L82 56Z", a) + yol("M131 62L130 44L118 56Z", a);
  const G = {
    fox: () => yol("M136 158C182 160 186 112 168 98C168 122 150 128 134 136Z", r) + yol("M168 98C178 106 181 118 178 128C168 124 163 114 168 98Z", a) + el(100, 140, 36, 34, r) + el(100, 148, 20, 24, a) + kulak + el(100, 80, 42, 34, r) + yol("M62 88C74 88 88 92 100 108C112 92 126 88 138 88C134 108 116 116 100 116C84 116 66 108 62 88Z", a) + goz(80) + el(100, 104, 6, 5, k),
    owl: () => yol("M66 60L62 34L88 52Z", r) + yol("M134 60L138 34L112 52Z", r) + el(100, 112, 48, 62, r) + el(100, 132, 28, 36, a) + yol("M54 100C40 124 46 150 62 158C64 138 62 118 54 100Z", r, ` stroke="${k}" stroke-opacity=".25" stroke-width="2"`) + yol("M146 100C160 124 154 150 138 158C136 138 138 118 146 100Z", r, ` stroke="${k}" stroke-opacity=".25" stroke-width="2"`) + c(82, 82, 19, a) + c(118, 82, 19, a) + goz(82, 18, 9) + yol("M93 95L107 95L100 109Z", "#f0a53a") + [[90, 128], [110, 128], [100, 142]].map(([x, y]) => yol(`M${x - 6} ${y}q6 8 12 0`, "none", ` stroke="${r}" stroke-width="3" stroke-linecap="round"`)).join(""),
    cat: () => yol("M132 160C172 166 176 126 160 108", "none", ` stroke="${r}" stroke-width="13" stroke-linecap="round"`) + el(100, 142, 34, 34, r) + el(100, 152, 18, 22, a) + kulak + el(100, 82, 42, 35, r) + goz(80, 17, 8) + yol("M94 93L106 93L100 100Z", "#e58aa0") + gulus(102) + yol("M56 88L74 92M56 100L74 98M144 88L126 92M144 100L126 98", "none", ` stroke="${a}" stroke-width="2.5" stroke-linecap="round"`),
    turtle: () => [60, 122].map((x) => `<rect x="${x}" y="142" width="20" height="28" rx="10" fill="#8ccf9f"/>`).join("") + yol("M36 146C24 146 20 152 18 158C28 160 38 158 44 152Z", "#8ccf9f") + c(158, 112, 24, "#8ccf9f") + c(152, 107, 5, k) + c(168, 107, 5, k) + yol("M152 120q8 7 16 0", "none", ` stroke="${k}" stroke-width="3" stroke-linecap="round"`) + yol("M34 150C34 88 66 66 92 66C120 66 150 90 150 150Z", r) + yol("M30 146H154V156H30Z", a) + [[92, 98, 15], [62, 122, 11], [122, 122, 11]].map(([x, y, q]) => yol(`M${x - q} ${y}L${x - q / 2} ${y - q}H${x + q / 2}L${x + q} ${y}L${x + q / 2} ${y + q}H${x - q / 2}Z`, a, ' fill-opacity=".55"')).join(""),
    octopus: () => [[58, 40], [78, 68], [122, 132], [142, 160]].map(([x, y]) => yol(`M${x} 120C${x} 145 ${y} 140 ${y} 166`, "none", ` stroke="${r}" stroke-width="16" stroke-linecap="round"`)).join("") + yol("M100 122V168", "none", ` stroke="${r}" stroke-width="16" stroke-linecap="round"`) + yol("M50 92C50 52 74 36 100 36C126 36 150 52 150 92C150 124 132 136 100 136C68 136 50 124 50 92Z", r) + goz(90, 20, 9) + gulus(106) + c(68, 106, 7, a, ' fill-opacity=".6"') + c(132, 106, 7, a, ' fill-opacity=".6"') + c(80, 56, 6, a, ' fill-opacity=".5"') + c(94, 49, 4, a, ' fill-opacity=".5"'),
    moth: () => yol("M92 96C60 40 18 52 22 88C25 116 60 122 92 112Z", r) + yol("M108 96C140 40 182 52 178 88C175 116 140 122 108 112Z", r) + yol("M92 112C58 118 42 142 56 158C72 170 92 146 96 124Z", r) + yol("M108 112C142 118 158 142 144 158C128 170 108 146 104 124Z", r) + [[52, 84, 13], [148, 84, 13], [70, 142, 8], [130, 142, 8]].map(([x, y, q]) => c(x, y, q, a) + c(x, y, q / 2, k)).join("") + yol("M92 62C86 46 76 40 66 40M108 62C114 46 124 40 134 40", "none", ` stroke="${k}" stroke-width="4" stroke-linecap="round"`) + el(100, 122, 15, 38, a) + c(100, 78, 22, a) + goz(76, 9, 5.5) + gulus(86),
  };
  const sus = i === 3 ? yol("M100 6L104 15L114 16L107 23L109 33L100 28L91 33L93 23L86 16L96 15Z", "#f2c14e") : "", yumurta = i === 0 ? yol("M60 150L72 162L84 150L96 162L108 150L120 162L132 150L140 158C138 180 122 188 100 188C78 188 62 180 60 158Z", "#f4efe4", ' stroke="#cfc6b4" stroke-width="2"') : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img" aria-label="${ad}, ${EVRE[i][0]}"><title>${ad}, ${EVRE[i][0]}</title>${el(100, 186, 60 * s, 8, "#000", ' fill-opacity=".1"')}<g transform="translate(${100 - 100 * s} ${i === 0 ? 48 : 184 - 176 * s}) scale(${s})">${G[m[1]]()}</g>${yumurta}${sus}</svg>`;
}
