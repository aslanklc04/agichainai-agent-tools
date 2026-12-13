// Tenant-scoped storage. Every key is prefixed with the tenant id, and every read checks it: one tenant can never
// read, list or overwrite another tenant's handles, read history or ledger, even if it guesses an id.
// Two backends: in-memory (tests, single process, Workers) and a directory of JSON files (survives restarts).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { assertTenant, safe } from "./store-core.js";
export { assertTenant, MemoryStore, newHandleId, contentHash } from "./store-core.js";

export class FileStore {
  constructor(dir) { this.dir = dir; fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); }
  p(t, ns, key) { return path.join(this.dir, assertTenant(t), ns, safe(key) + ".json"); }
  async get(t, ns, key) {
    try {
      const v = JSON.parse(await fs.promises.readFile(this.p(t, ns, key), "utf8"));
      if (v.key !== key) return null; // hash collision guard
      if (v.exp && v.exp < Date.now()) { await this.del(t, ns, key); return null; }
      return v.val;
    } catch { return null; }
  }
  async put(t, ns, key, val, ttlSec) {
    const f = this.p(t, ns, key);
    await fs.promises.mkdir(path.dirname(f), { recursive: true, mode: 0o700 });
    const tmp = f + "." + process.pid + "." + crypto.randomBytes(4).toString("hex");
    await fs.promises.writeFile(tmp, JSON.stringify({ key, val, exp: ttlSec ? Date.now() + ttlSec * 1000 : 0 }), { mode: 0o600 });
    await fs.promises.rename(tmp, f);
  }
  async del(t, ns, key) { try { await fs.promises.unlink(this.p(t, ns, key)); } catch {} }
}
