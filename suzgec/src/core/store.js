// Tenant-scoped storage. Every key is prefixed with the tenant id, and every read checks it: one tenant can never
// read, list or overwrite another tenant's handles, read history or ledger, even if it guesses an id.
// Two backends: in-memory (tests, single process) and a directory of JSON files (survives restarts).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const TENANT_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;
export function assertTenant(t) {
  if (typeof t !== "string" || !TENANT_RE.test(t)) throw Object.assign(new Error("invalid tenant id"), { status: 400 });
  return t;
}
const safe = (s) => crypto.createHash("sha256").update(String(s)).digest("hex").slice(0, 40);

export class MemoryStore {
  constructor() { this.m = new Map(); }
  k(t, ns, key) { return `${assertTenant(t)}\u0000${ns}\u0000${key}`; }
  async get(t, ns, key) { const v = this.m.get(this.k(t, ns, key)); if (!v) return null; if (v.exp && v.exp < Date.now()) { this.m.delete(this.k(t, ns, key)); return null; } return structuredClone(v.val); }
  async put(t, ns, key, val, ttlSec) { this.m.set(this.k(t, ns, key), { val: structuredClone(val), exp: ttlSec ? Date.now() + ttlSec * 1000 : 0 }); }
  async del(t, ns, key) { this.m.delete(this.k(t, ns, key)); }
}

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

// Handle ids are unguessable (128 random bits) AND tenant-bound: the store key includes the tenant.
export const newHandleId = () => "h_" + crypto.randomBytes(16).toString("base64url");
export const contentHash = (s) => crypto.createHash("sha256").update(typeof s === "string" ? s : JSON.stringify(s)).digest("hex");
