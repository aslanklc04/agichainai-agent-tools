// Minimal JSON-RPC 2.0 over newline-delimited streams (the MCP stdio transport).
import { spawn } from "node:child_process";
import readline from "node:readline";

export function lineReader(stream, onMessage) {
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
  rl.on("line", (line) => { const s = line.trim(); if (!s) return; let m; try { m = JSON.parse(s); } catch { return; } onMessage(m); });
  return rl;
}

// A client for one upstream MCP server started as a child process.
export class StdioClient {
  constructor(name, { command, args = [], env = {}, cwd } , { timeoutMs = 60_000 } = {}) {
    this.name = name; this.timeoutMs = timeoutMs; this.next = 1; this.pending = new Map();
    this.proc = spawn(command, args, { cwd, env: { ...process.env, ...env }, stdio: ["pipe", "pipe", "pipe"] });
    this.proc.stderr.on("data", () => {}); // upstream logs are not forwarded to the agent
    this.proc.on("exit", (code) => { for (const [, p] of this.pending) p.reject(new Error(`${name} exited (${code})`)); this.pending.clear(); this.dead = true; });
    lineReader(this.proc.stdout, (m) => {
      if (m.id != null && this.pending.has(m.id)) { const p = this.pending.get(m.id); this.pending.delete(m.id); clearTimeout(p.t); m.error ? p.reject(Object.assign(new Error(m.error.message), { rpc: m.error })) : p.resolve(m.result); }
      else if (m.id != null && m.method) this.send({ jsonrpc: "2.0", id: m.id, error: { code: -32601, message: "not supported by suzgec proxy" } }); // server->client requests (sampling, roots)
    });
  }
  send(msg) { if (!this.dead) this.proc.stdin.write(JSON.stringify(msg) + "\n"); }
  request(method, params) {
    const id = this.next++;
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => { this.pending.delete(id); reject(new Error(`${this.name} ${method} timed out`)); }, this.timeoutMs);
      this.pending.set(id, { resolve, reject, t });
      this.send({ jsonrpc: "2.0", id, method, params });
    });
  }
  notify(method, params) { this.send({ jsonrpc: "2.0", method, params }); }
  async init(clientInfo) {
    const r = await this.request("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo });
    this.notify("notifications/initialized", {});
    this.info = r; return r;
  }
  close() { try { this.proc.kill(); } catch {} }
}
