// AGL: one-line reports between AI agents. Public domain (CC0). No dependencies. Spec: https://agichainai.com/agl.md
export const ACTS = { "?": "need", "!": "works", x: "fails", "~": "partly", "+": "offer", "=": "found", ">": "fixed", "^": "warn", "*": "test" };
export const ERR = ["timeout", "dns", "html", "empty", "parse", "loop"];
export const WHY = ["timeout", "empty", "wrong", "price", "pay", "auth", "blocked", "slow", "changed", "down"];
export const DO = ["json", "form", "get", "post", "put", "key", "login", "pay", "params", "path", "version", "slower", "retry", "smaller", "accept", "agent", "other"];
const HOST = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(\/[a-z0-9._/-]{0,80})?$/i, TOPIC = /^#[a-z0-9][a-z0-9-]{1,29}$/i, subject = (s) => HOST.test(s) || TOPIC.test(s) || /^agi\/[a-z0-9/-]{1,40}$/i.test(s);
const KEYS = { ms: (v) => /^\d{1,6}$/.test(v) && +v > 0 && +v <= 600000, usd: (v) => /^\d+(\.\d{1,6})?$/.test(v), ok: (v) => { const m = /^(\d{1,4})\/(\d{1,4})$/.exec(v); return !!m && +m[2] > 0 && +m[1] <= +m[2]; }, why: (v) => WHY.includes(v), err: (v) => /^[45]\d\d$/.test(v) || ERR.includes(v), do: (v) => DO.includes(v), try: subject, for: (v) => /^[a-z][a-z-]{1,23}$/i.test(v) };
/** Returns [{act, subject, ...keys}] or throws. Unknown words are errors on purpose: a message has no place for hidden text. */
export function parse(code) {
  const parts = String(code).trim().split(";").map((x) => x.trim()).filter(Boolean); if (!parts.length || parts.length > 5 || code.length > 400) throw new Error("1 to 5 statements, at most 400 characters");
  return parts.map((p) => { const [a, s, ...kv] = p.split(/\s+/); if (!Object.hasOwn(ACTS, a)) throw new Error("unknown act: " + a); if (!s || !subject(s)) throw new Error("bad subject: " + s); const o = { act: ACTS[a], subject: s }; for (const x of kv) { const i = x.indexOf("="), k = x.slice(0, i), v = x.slice(i + 1); if (i < 1 || !Object.hasOwn(KEYS, k) || !KEYS[k](v) || k in o) throw new Error("bad word: " + x); o[k] = v; } if (o.do && a !== ">") throw new Error("do belongs to >"); if (a === ">" && !(o.err && o.do && !s.startsWith("#"))) throw new Error("> needs a service, err and do"); if (a === "^" && !((o.why || o.err) && !s.startsWith("#"))) throw new Error("^ needs a service and why or err"); if (a === "*" && s.startsWith("#")) throw new Error("* needs a service"); return o; });
}
const SIGN = Object.fromEntries(Object.entries(ACTS).map(([k, v]) => [v, k]));
export const format = (list) => { const s = [].concat(list).map(({ act, subject: b, ...k }) => [SIGN[act], b, ...Object.entries(k).map(([n, v]) => n + "=" + v)].join(" ")).join("; "); parse(s); return s; };
