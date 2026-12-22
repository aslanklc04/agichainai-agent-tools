import assert from "node:assert"; import { slugBul, panoOku, ATS } from "../kaynak.mjs";
assert.equal(slugBul("greenhouse", "https://boards.greenhouse.io/Stripe/jobs/1"), "stripe"); assert.equal(slugBul("greenhouse", "https://boards.greenhouse.io/embed/job_board?for=x"), null);
assert.equal(slugBul("ashby", "https://jobs.ashbyhq.com/Open%20AI/x"), "Open AI"); assert.equal(slugBul("recruitee", "https://acme.recruitee.com/o/x"), "acme"); assert.equal(slugBul("recruitee", "https://evil.com/"), null);
const f = (j, s = 200) => async () => new Response(JSON.stringify(j), { status: s });
let r = await panoOku("greenhouse", "acme", { fetchFn: f({ jobs: [{ id: 1, title: " Data  Engineer ", company_name: "Acme", location: { name: "Remote - US" }, first_published: "2026-12-20T10:00:00-05:00", absolute_url: "https://boards.greenhouse.io/acme/jobs/1" }, { id: 2, title: "x", absolute_url: "javascript:alert(1)" }] }) });
assert.deepEqual(r.ilan, [{ a: "greenhouse", s: "acme", c: "Acme", i: "1", t: "Data Engineer", l: "Remote - US", r: true, p: "2026-12-20", u: "https://boards.greenhouse.io/acme/jobs/1" }]);
r = await panoOku("lever", "acme", { fetchFn: f([{ id: "a", text: "PM", createdAt: 1766000000000, hostedUrl: "https://jobs.lever.co/acme/a", workplaceType: "remote", categories: { location: "Berlin", team: "Product", commitment: "Full-time" }, salaryRange: { min: 1, max: 2, currency: "EUR", interval: "per-year-salary" } }]) });
assert.equal(r.ilan[0].r, true); assert.equal(r.ilan[0].p, "2025-12-17"); assert.equal(r.ilan[0].m.currency, "EUR");
r = await panoOku("recruitee", "acme", { fetchFn: f({ offers: [{ id: 5, title: "Dev", careers_url: "https://acme.recruitee.com/o/dev", published_at: "2026-12-01 09:00:00 UTC" }] }) }); assert.equal(r.ilan[0].p, "2026-12-01");
assert.equal((await panoOku("ashby", "x", { fetchFn: f({}, 404) })).http, 404);
for (const a of Object.keys(ATS)) { const y = await panoOku(a, "x", { fetchFn: f({ jobs: null, offers: null, content: null }) }); assert.deepEqual(y.ilan, []); }
console.log("ilan kaynak: tamam");
