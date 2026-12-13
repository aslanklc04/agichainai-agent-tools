// HTML -> compact Markdown-like text without a DOM library. Drops scripts, styles, SVG, navigation chrome and
// attributes; keeps headings, paragraphs, list items, table rows, link text and link targets, code blocks.
const DROP = ["script", "style", "noscript", "svg", "template", "iframe", "canvas", "head", "nav", "footer", "aside", "form", "select", "picture", "video", "audio", "object"];
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", mdash: "—", ndash: "–", hellip: "…", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", copy: "©", reg: "®", middot: "·", bull: "•", times: "×" };
export const decodeEntities = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] === "#") { const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m; }
  return ENT[e.toLowerCase()] ?? m;
});

export function looksLikeHtml(s) {
  return typeof s === "string" && /<(html|body|div|p|head|!doctype)[\s>]/i.test(s.slice(0, 4000)) && (s.match(/<[a-z][^>]*>/gi) || []).length > 5;
}

export function htmlToText(html, { baseUrl } = {}) {
  let s = String(html);
  s = s.replace(/<!--[\s\S]*?-->/g, "");
  const title = decodeEntities((s.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim());
  for (const t of DROP) s = s.replace(new RegExp(`<${t}\\b[\\s\\S]*?<\\/${t}>`, "gi"), " ");
  s = s.replace(/<(header)\b[^>]*>[\s\S]*?<\/header>/gi, (m) => (/<h1\b/i.test(m) ? m : " ")); // keep a header only if it holds the page title
  // code blocks first, so their whitespace survives
  const code = [];
  s = s.replace(/<pre\b[^>]*>([\s\S]*?)<\/pre>/gi, (_, c) => { code.push(decodeEntities(c.replace(/<[^>]+>/g, ""))); return `\n\u0000CODE${code.length - 1}\u0000\n`; });
  s = s.replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_, n, t) => `\n${"#".repeat(+n)} ${t.replace(/<[^>]+>/g, "").trim()}\n`);
  s = s.replace(/<a\b[^>]*href\s*=\s*["']([^"'#][^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, href, t) => {
    const txt = t.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    if (!txt) return " ";
    let u = href.trim();
    if (baseUrl && !/^[a-z]+:/i.test(u)) { try { u = new URL(u, baseUrl).toString(); } catch {} }
    return /^(https?:|\/)/i.test(u) ? `[${txt}](${u})` : txt;
  });
  s = s.replace(/<li\b[^>]*>/gi, "\n- ").replace(/<\/(p|div|section|article|li|ul|ol|table|blockquote|main|h\d)>/gi, "\n");
  s = s.replace(/<tr\b[^>]*>/gi, "\n|").replace(/<\/t[dh]>/gi, " |").replace(/<br\s*\/?>/gi, "\n");
  s = s.replace(/<(code|kbd|samp)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, c) => "`" + c.replace(/<[^>]+>/g, "") + "`");
  s = s.replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, "**$2**");
  s = s.replace(/<[^>]+>/g, " ");
  s = decodeEntities(s);
  s = s.split("\n").map((l) => l.replace(/[ \t ]+/g, " ").trim()).filter((l, i, a) => l && !(l === "-" || l === "|")).join("\n");
  s = s.replace(/\n{3,}/g, "\n\n");
  // drop exact duplicate lines that repeat 3+ times (menus rendered twice, cookie banners)
  const seen = new Map();
  for (const l of s.split("\n")) seen.set(l, (seen.get(l) || 0) + 1);
  s = s.split("\n").filter((l, i, a) => !(seen.get(l) >= 3 && l.length < 120 && a.indexOf(l) !== i)).join("\n");
  s = s.replace(/\u0000CODE(\d+)\u0000/g, (_, i) => "```\n" + code[+i].trim() + "\n```").trim();
  // keep the page title (often the only top-level heading) unless the first heading already says it
  if (title && !s.slice(0, 400).toLowerCase().includes(title.toLowerCase())) s = `Title: ${title}\n${s}`;
  return s;
}
