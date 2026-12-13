// Deterministic query engine over arrays of records (JSON arrays or CSV). The model asks; this computes exactly.
// Spec: { where:[{field, op, value}], select:[fields], groupBy:[fields], aggs:[{fn, field, as}], sort:[{field, dir}], limit, distinct }
// ops: = != > >= < <= contains startsWith in exists ; fns: count sum avg min max countDistinct
export function parseCsv(text) {
  const rows = []; let row = [], cell = "", q = false;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"') q = true; else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && s[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.length > 1 || r[0] !== "");
  if (!head) return [];
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, num(r[i])])));
}
const num = (v) => (v === undefined || v === "" ? null : /^-?\d+(\.\d+)?([eE][-+]?\d+)?$/.test(v) ? Number(v) : v);

export function looksLikeCsv(s) {
  if (typeof s !== "string") return false;
  const lines = s.split(/\r?\n/, 6).filter(Boolean);
  if (lines.length < 3) return false;
  const n = (lines[0].match(/,/g) || []).length;
  return n >= 1 && lines.slice(1).every((l) => Math.abs((l.match(/,/g) || []).length - n) <= 1);
}

const get = (r, f) => { if (r == null) return undefined; if (f in r) return r[f]; return String(f).split(".").reduce((o, k) => (o == null ? undefined : o[k]), r); };
const cmp = (a, b) => (a === b ? 0 : a == null ? -1 : b == null ? 1 : typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b)));
const OP_ALIAS = { eq: "=", "==": "=", ne: "!=", gt: ">", gte: ">=", lt: "<", lte: "<=" };
const test = (r, w) => {
  const v = get(r, w.field), x = w.value;
  switch (OP_ALIAS[w.op] || w.op || "=") {
    case "=": return v == x; // loose on purpose: "10" == 10 from CSV
    case "!=": return v != x;
    case ">": return v > x; case ">=": return v >= x; case "<": return v < x; case "<=": return v <= x;
    case "contains": return String(v ?? "").toLowerCase().includes(String(x).toLowerCase());
    case "startsWith": return String(v ?? "").toLowerCase().startsWith(String(x).toLowerCase());
    case "in": return Array.isArray(x) && x.some((y) => y == v);
    case "exists": return x === false ? v == null : v != null;
    default: throw Object.assign(new Error("unknown op " + w.op + " in where (use = != > >= < <= contains startsWith in exists)"), { status: 400 });
  }
};
const AGG = {
  count: (vs) => vs.length,
  sum: (vs) => vs.reduce((s, v) => s + (Number(v) || 0), 0),
  avg: (vs) => { const n = vs.filter((v) => v != null && v !== "" && !Number.isNaN(Number(v))); return n.length ? n.reduce((s, v) => s + Number(v), 0) / n.length : null; },
  min: (vs) => vs.reduce((m, v) => (v != null && (m == null || cmp(v, m) < 0) ? v : m), null),
  max: (vs) => vs.reduce((m, v) => (v != null && (m == null || cmp(v, m) > 0) ? v : m), null),
  countDistinct: (vs) => new Set(vs.map((v) => JSON.stringify(v))).size,
};

// Accepts friendly shorthands (groupBy "f", where/sort/aggs as one object, select "a,b") and rejects malformed specs
// with a 400 that shows the expected shape, instead of failing deep inside the query.
const bad = (m) => Object.assign(new Error(m + ' — expected e.g. {"where":[{"field":"status","op":"eq","value":"open"}],"groupBy":["b"],"aggs":[{"fn":"count"},{"fn":"sum","field":"amount"}],"sort":[{"field":"count","dir":"desc"}],"limit":20}'), { status: 400 });
function normSpec(spec) {
  if (spec == null || typeof spec !== "object") throw bad("table query must be an object");
  const arr = (v, name, isStr) => {
    if (v == null) return undefined;
    if (typeof v === "string" && isStr) v = v.split(",").map((x) => x.trim()).filter(Boolean);
    if (!Array.isArray(v)) v = [v];
    if (v.some((x) => (isStr ? typeof x !== "string" : !x || typeof x !== "object"))) throw bad(`"${name}" has the wrong shape`);
    return v;
  };
  return { ...spec, where: arr(spec.where, "where"), groupBy: arr(spec.groupBy, "groupBy", true), select: arr(spec.select, "select", true), aggs: arr(spec.aggs, "aggs"), sort: arr(spec.sort, "sort") };
}

export function runQuery(rows, spec = {}) {
  if (!Array.isArray(rows)) throw Object.assign(new Error("handle does not hold a table"), { status: 400 });
  spec = normSpec(spec);
  let r = rows;
  for (const w of spec.where || []) r = r.filter((x) => test(x, w));
  const matched = r.length;
  if (spec.groupBy?.length || spec.aggs?.length) {
    const g = new Map();
    for (const x of r) { const k = JSON.stringify((spec.groupBy || []).map((f) => get(x, f))); (g.get(k) || g.set(k, []).get(k)).push(x); }
    if (!g.size && !(spec.groupBy || []).length) g.set("[]", []); // SQL semantics: an aggregate with no GROUP BY always returns one row
    r = [...g.entries()].map(([k, xs]) => {
      const o = Object.fromEntries((spec.groupBy || []).map((f, i) => [f, JSON.parse(k)[i]]));
      for (const a of spec.aggs?.length ? spec.aggs : [{ fn: "count" }]) {
        const fn = AGG[a.fn]; if (!fn) throw Object.assign(new Error("unknown agg " + a.fn), { status: 400 });
        const v = fn(a.field ? xs.map((x) => get(x, a.field)) : xs);
        o[a.as || (a.field ? `${a.fn}_${a.field}` : a.fn)] = typeof v === "number" && !Number.isInteger(v) ? +v.toFixed(6) : v;
      }
      return o;
    });
  } else if (spec.select?.length) r = r.map((x) => Object.fromEntries(spec.select.map((f) => [f, get(x, f)])));
  if (spec.distinct) { const s = new Set(); r = r.filter((x) => { const k = JSON.stringify(x); if (s.has(k)) return false; s.add(k); return true; }); }
  for (const s of [...(spec.sort || [])].reverse()) r = [...r].sort((a, b) => (s.dir === "desc" ? -1 : 1) * cmp(get(a, s.field), get(b, s.field)));
  const total = r.length;
  const limit = Math.min(Math.max(1, spec.limit ?? 50), 500);
  return { matched, rows: r.slice(0, limit), total, truncated: total > limit };
}

// Compact schema of a record set: field -> type, distinct count, example, min/max for numbers.
export function describeRows(rows, maxFields = 40) {
  const fields = new Map();
  for (const r of rows.slice(0, 5000)) for (const [k, v] of Object.entries(r || {})) {
    const f = fields.get(k) || fields.set(k, { types: new Set(), vals: new Set(), min: null, max: null, n: 0 }).get(k);
    f.n++; f.types.add(v === null ? "null" : Array.isArray(v) ? "array" : typeof v);
    if (f.vals.size < 50) f.vals.add(typeof v === "object" ? JSON.stringify(v) : v);
    if (typeof v === "number") { f.min = f.min == null ? v : Math.min(f.min, v); f.max = f.max == null ? v : Math.max(f.max, v); }
  }
  return [...fields.entries()].slice(0, maxFields).map(([k, f]) => {
    const ex = [...f.vals][0];
    return `${k}: ${[...f.types].join("|")}${f.min != null ? ` [${f.min}..${f.max}]` : ""}${f.vals.size >= 50 ? " (50+ distinct)" : ` (${f.vals.size} distinct)`}${ex !== undefined ? ` e.g. ${String(typeof ex === "string" ? ex : JSON.stringify(ex)).slice(0, 40)}` : ""}`;
  });
}
