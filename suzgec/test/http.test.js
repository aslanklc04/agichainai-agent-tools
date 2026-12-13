import test from "node:test";
import assert from "node:assert/strict";
import { createSuzgec } from "../src/core/pipeline.js";
import { MemoryStore } from "../src/core/store.js";
import { createHttpServer, hashKey } from "../src/http/server.js";

const KA = "sz_key_for_acme_000000000000", KB = "sz_key_for_rival_00000000000";
async function boot(extra = {}) {
  const srv = createHttpServer({ suzgec: createSuzgec({ store: new MemoryStore() }), keys: { [hashKey(KA)]: { tenant: "acme", rpm: 600 }, [hashKey(KB)]: { tenant: "rival", rpm: 3 } }, ...extra });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const call = (path, key, body, method = "POST") => fetch(base + path, { method, headers: { ...(key ? { authorization: "Bearer " + key } : {}), "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  return { srv, call };
}

test("http: auth, observe, query, tenant isolation, ledger", async () => {
  const { srv, call } = await boot();
  try {
    assert.equal((await call("/v1/observe", null, { output: "x" })).status, 401);
    assert.equal((await call("/v1/observe", "sz_wrong_key_000000000000000", { output: "x" })).status, 401);
    const big = Array.from({ length: 2000 }, (_, i) => ({ id: i, v: i * 2 }));
    const r = await (await call("/v1/observe", KA, { session: "s1", tool: "db", output: JSON.stringify(big) })).json();
    assert.equal(r.engine, "json-table");
    const q = await (await call("/v1/query", KA, { session: "s1", handle: r.handle, op: { op: "table", aggs: [{ fn: "sum", field: "v" }] } })).json();
    assert.equal(JSON.parse(q.content).rows[0].sum_v, 2 * (1999 * 2000) / 2);
    const stolen = await call("/v1/query", KB, { handle: r.handle, op: { op: "full" } });
    assert.equal(stolen.status, 404);
    // a body that names another tenant is ignored: tenant comes from the key
    const r2 = await (await call("/v1/observe", KB, { tenant: "acme", output: JSON.stringify(big) })).json();
    assert.equal((await call("/v1/query", KA, { handle: r2.handle, op: { op: "full" } })).status, 404);
    const l = await (await call("/v1/ledger?session=s1", KA, null, "GET")).json();
    assert.equal(l.observations, 1); assert.equal(l.queries, 1);
    assert.equal((await call("/v1/query", KA, { handle: "../../etc/passwd", op: { op: "full" } })).status, 400);
    assert.equal((await call("/v1/observe", KA, { session: "bad session!", output: "x" })).status, 400);
  } finally { srv.close(); }
});

test("http: rate limit and body size limit", async () => {
  const { srv, call } = await boot({ maxBodyBytes: 1000 });
  try {
    const codes = [];
    for (let i = 0; i < 5; i++) codes.push((await call("/v1/observe", KB, { output: "ok" })).status);
    assert.deepEqual(codes.slice(0, 3), [200, 200, 200]); assert.equal(codes.at(-1), 429);
    const r = await call("/v1/observe", KA, { output: "x".repeat(5000) }).catch(() => ({ status: 413 }));
    assert.equal(r.status, 413);
  } finally { srv.close(); }
});
