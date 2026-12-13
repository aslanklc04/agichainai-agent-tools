import test from "node:test";
import assert from "node:assert/strict";
import { htmlToText, looksLikeHtml } from "../src/engines/html.js";
import { parseCsv, runQuery, looksLikeCsv } from "../src/engines/table.js";
import { distillLog, looksLikeLog } from "../src/engines/log.js";
import { lineDiff } from "../src/engines/diff.js";

test("html: keeps headings, text, links; drops scripts, styles, nav, footer", () => {
  const h = `<!doctype html><html><head><title>x</title><style>.a{color:red}</style><script>var secret=1</script></head><body>
  <nav><a href="/a">Menu A</a><a href="/b">Menu B</a></nav><main><h1>Gas fees on Base</h1><p>The minimum base fee is <b>0.005 gwei</b>.</p>
  <ul><li>One</li><li>Two &amp; three</li></ul><p>See <a href="https://docs.base.org/fees">the docs</a>.</p><pre>const x = 1;
  const y = 2;</pre></main><footer>© 2026 Footer text</footer></body></html>`;
  assert.ok(looksLikeHtml(h));
  const t = htmlToText(h);
  assert.match(t, /^# Gas fees on Base/m);
  assert.match(t, /\*\*0\.005 gwei\*\*/);
  assert.match(t, /- Two & three/);
  assert.match(t, /\[the docs\]\(https:\/\/docs\.base\.org\/fees\)/);
  assert.match(t, /```\nconst x = 1;\n {2}const y = 2;\n```/);
  for (const gone of ["secret", "color:red", "Menu A", "Footer text"]) assert.ok(!t.includes(gone), gone);
});

test("csv: quotes, commas and numbers", () => {
  const rows = parseCsv('name,price,note\n"a, b",1.5,"say ""hi"""\nc,2,\n');
  assert.deepEqual(rows, [{ name: "a, b", price: 1.5, note: 'say "hi"' }, { name: "c", price: 2, note: null }]);
  assert.ok(looksLikeCsv("a,b\n1,2\n3,4\n5,6"));
});

test("table: filter, group, aggregate, sort, limit are exact", () => {
  const rows = Array.from({ length: 1000 }, (_, i) => ({ id: i, team: ["red", "blue", "green"][i % 3], score: (i * 7) % 100, open: i % 4 === 0 }));
  const r = runQuery(rows, { where: [{ field: "open", op: "=", value: true }], groupBy: ["team"], aggs: [{ fn: "count" }, { fn: "sum", field: "score" }, { fn: "max", field: "score" }], sort: [{ field: "team" }] });
  const manual = {};
  for (const x of rows.filter((x) => x.open)) { const m = (manual[x.team] ||= { count: 0, sum: 0, max: -1 }); m.count++; m.sum += x.score; m.max = Math.max(m.max, x.score); }
  assert.equal(r.matched, 250);
  for (const g of r.rows) assert.deepEqual([g.count, g.sum_score, g.max_score], [manual[g.team].count, manual[g.team].sum, manual[g.team].max]);
  const top = runQuery(rows, { select: ["id", "score"], sort: [{ field: "score", dir: "desc" }, { field: "id" }], limit: 3 });
  assert.deepEqual(top.rows.map((x) => x.score), [99, 99, 99]);
  assert.equal(top.truncated, true);
  assert.throws(() => runQuery(rows, { where: [{ field: "id", op: "~~", value: 1 }] }), /unknown op/);
});

test("log: collapses repeats, keeps every distinct error with context, keeps the tail", () => {
  const lines = [];
  for (let i = 0; i < 500; i++) lines.push(`2026-12-13T10:00:${String(i % 60).padStart(2, "0")}Z INFO request ${i} served in ${i % 9}ms`);
  lines.splice(200, 0, "while building module foo", "ERROR: cannot find module 'bar' (code 7)");
  lines.splice(400, 0, "ERROR: cannot find module 'bar' (code 9)");
  lines.push("Done in 12.3s");
  const txt = lines.join("\n");
  assert.ok(looksLikeLog(txt));
  const d = distillLog(txt);
  assert.match(d.text, /cannot find module 'bar'.*\[×2\]/);
  assert.match(d.text, /while building module foo/);
  assert.match(d.text, /Done in 12\.3s/);
  assert.ok(d.text.split("\n").length < 60);
});

test("diff: number of changed lines matches an independent LCS on random edits", () => {
  const lcs = (a, b) => { const dp = Array.from({ length: a.length + 1 }, () => new Int32Array(b.length + 1)); for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]); return dp[a.length][b.length]; };
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let trial = 0; trial < 60; trial++) {
    const a = Array.from({ length: 5 + Math.floor(rnd() * 60) }, () => "l" + Math.floor(rnd() * 15));
    const b = [...a];
    for (let k = 0; k < 1 + Math.floor(rnd() * 6); k++) { const p = Math.floor(rnd() * (b.length + 1)); if (rnd() < 0.5 && b.length) b.splice(p % b.length, 1); else b.splice(p, 0, "new" + k); }
    const d = lineDiff(a.join("\n"), b.join("\n"));
    assert.equal(d.changes, a.length + b.length - 2 * lcs(a, b), `trial ${trial}`);
  }
  assert.equal(lineDiff("a\nb", "a\nb").changes, 0);
});

test("table: shorthands and aliases; malformed specs are a 400 with the expected shape", () => {
  const rows = [{ s: "open", n: 1 }, { s: "open", n: 2 }, { s: "closed", n: 5 }];
  const r = runQuery(rows, { where: { field: "s", op: "eq", value: "open" }, groupBy: "s", aggs: { fn: "sum", field: "n" } });
  assert.deepEqual(r.rows, [{ s: "open", sum_n: 3 }]);
  assert.equal(runQuery(rows, { where: [{ field: "n", op: "gte", value: 2 }] }).matched, 2);
  assert.throws(() => runQuery(rows, { groupBy: 5 }), (e) => e.status === 400 && /wrong shape/.test(e.message));
  assert.throws(() => runQuery(rows, "x"), (e) => e.status === 400);
});
