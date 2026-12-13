// Runtime-neutral part of the store (Node and Cloudflare Workers with nodejs_compat): tenant checks, in-memory
// backend, handle ids and content hashes. Every key is prefixed with the tenant id, and every read checks it.
import crypto from "node:crypto";

const TENANT_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;
export function assertTenant(t) {
  if (typeof t !== "string" || !TENANT_RE.test(t)) throw Object.assign(new Error("invalid tenant id"), { status: 400 });
  return t;
}
export const safe = (s) => crypto.createHash("sha256").update(String(s)).digest("hex").slice(0, 40);

export class MemoryStore {
  constructor() { this.m = new Map(); }
  k(t, ns, key) { return `${assertTenant(t)}\u0000${ns}\u0000${key}`; }
  async get(t, ns, key) { const v = this.m.get(this.k(t, ns, key)); if (!v) return null; if (v.exp && v.exp < Date.now()) { this.m.delete(this.k(t, ns, key)); return null; } return structuredClone(v.val); }
  async put(t, ns, key, val, ttlSec) { this.m.set(this.k(t, ns, key), { val: structuredClone(val), exp: ttlSec ? Date.now() + ttlSec * 1000 : 0 }); }
  async del(t, ns, key) { this.m.delete(this.k(t, ns, key)); }
}

// Handle ids are unguessable (128 random bits) AND tenant-bound: the store key includes the tenant.
export const newHandleId = () => "h_" + crypto.randomBytes(16).toString("base64url");
export const contentHash = (s) => crypto.createHash("sha256").update(typeof s === "string" ? s : JSON.stringify(s)).digest("hex");
