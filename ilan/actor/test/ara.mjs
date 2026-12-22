import assert from "node:assert"; import { suzgec, cikti, panoTani, metin } from "../src/ara.mjs";
const J = (o) => ({ a: "ashby", s: "acme", c: "Acme, Inc.", i: "1", t: "Senior Data Engineer", l: "San Francisco, CA", p: "2026-12-20", u: "https://x.com/1", ...o });
const T = Date.parse("2026-12-22T00:00:00Z"), ok = (g, o = {}) => suzgec(g, T)(J(o));
assert.ok(ok({ keywords: ["data engineer"] })); assert.ok(ok({ keywords: ["zzz", "engineer"] })); assert.ok(!ok({ keywords: ["data scientist"] }));
assert.ok(!ok({ keywords: ["intern"] }, { t: "International Sales" })); assert.ok(ok({ keywords: ["intern"] }, { t: "Data Internship" })); assert.ok(ok({ keywords: ["data engineer"] }, { t: "Data Engineering Lead" })); assert.ok(ok({ keywords: ["designer"] }, { t: "Designers wanted" }));
for (const t of ["Software Engineer - Data Platform", "Senior Data Platform Engineer", "Data Centre Operations Engineer"]) { assert.ok(!ok({ keywords: ["data engineer"] }, { t }), t); assert.ok(ok({ keywords: ["data engineer"], anyWordOrder: true }, { t }), t); }
assert.ok(ok({ keywords: ["full stack"] }, { t: "Full-Stack Developer" })); assert.ok(ok({ keywords: ["full-stack developer"] }, { t: "Full Stack Developer" }));
assert.ok(ok({ keywords: ["C++"] }, { t: "C++ Developer" })); assert.ok(!ok({ keywords: ["AI"] }, { t: "Retail Assistant" })); assert.ok(ok({ keywords: ["ai"] }, { t: "AI Engineer" }));
assert.ok(!ok({ keywords: ["data"], excludeKeywords: ["senior"] }));
for (const c of ["acme", "Acme Inc", "https://www.acme.com/careers", "acme.io"]) assert.ok(ok({ companies: [c] }), c); assert.ok(!ok({ companies: ["acmeco2"] }));
assert.ok(ok({ locations: ["United States"] })); assert.ok(ok({ locations: ["us"] }, { l: "Remote - US" })); assert.ok(!ok({ locations: ["us"] }, { l: "Austin-like, Australia" })); assert.ok(ok({ locations: ["münchen"] }, { l: "Munchen" })); assert.ok(!ok({ locations: ["berlin"] }, { l: undefined }));
assert.ok(ok({ postedWithinDays: 7 })); assert.ok(!ok({ postedWithinDays: 1 })); assert.ok(!ok({ postedWithinDays: 7 }, { p: undefined })); assert.ok(!ok({ remoteOnly: true })); assert.ok(!ok({ withSalaryOnly: true }));
assert.deepEqual(panoTani("https://jobs.lever.co/acme/123"), { a: "lever", s: "acme" }); assert.deepEqual(panoTani("https://acme.recruitee.com/"), { a: "recruitee", s: "acme" }); assert.equal(panoTani("https://evil.com/x"), null); assert.equal(panoTani("stripe"), null);
assert.ok(suzgec({ companies: ["https://boards.greenhouse.io/Foo"] })(J({ a: "greenhouse", s: "foo" })));
const c = cikti(J({ m: { min: 1, max: 2, currency: "EUR" } })); assert.equal(c.salary, "1 - 2 EUR"); assert.equal(c.remote, false); assert.equal(cikti(J()).salary, null);
assert.equal(metin("&lt;p&gt;A &amp;amp; B&lt;/p&gt;&lt;script&gt;x&lt;/script&gt;"), "A & B");
console.log("ara: tamam");
