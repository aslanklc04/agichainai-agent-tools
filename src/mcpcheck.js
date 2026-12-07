// MCP Check: look at an MCP server BEFORE you give it to an agent that holds a wallet.
//
// Two inputs, both optional:
//   - `pkg`: npm registry metadata ("packument") of the server's package, as returned by
//     https://registry.npmjs.org/<name>. Use fetchNpmPackument() or pass your own copy.
//   - `tools`: the server's tool list (the `tools` array of an MCP `tools/list` reply).
// Optional `pins`: { toolName: sha256 } from an earlier run, to catch a server that changes
// its tool definitions after you approved it (a "rug pull").
//
// Everything runs locally; the only network call is the optional npm registry fetch.
// This is a heuristic first look, not a security audit: a clean result does not prove a
// server is safe, and it does not read or run the package's code.
import { createHash } from "node:crypto";

// Official crypto MCP servers whose names are worth imitating. A package whose name is
// one or two edits away from one of these, but is not it, is flagged as a lookalike.
// Every name below was checked on the npm registry on 2026-12-07. Extend with `known`.
export const KNOWN_CRYPTO_MCP = [
  "@coinbase/agentkit",
  "@coinbase/agentkit-model-context-protocol",
  "@coinbase/payments-mcp",
  "@alchemy/mcp-server",
  "@goat-sdk/adapter-model-context-protocol",
  "@moralisweb3/api-mcp-server",
  "@binance/agentic-wallet",
  "@solana-agent-kit/adapter-mcp",
  "solana-agent-kit",
  "agichainai-agent-tools",
];
// Package names many projects use under their own scope; a scope swap on these is normal.
const GENERIC = new Set(["mcp", "mcp-server", "server", "sdk", "core", "cli", "client", "api", "wallet", "plugin"]);

const SECRET_ENV = /\b[A-Z0-9_]*(PRIVATE_?KEY|MNEMONIC|SEED_?PHRASE|SECRET_?KEY|WALLET_?KEY)[A-Z0-9_]*\b\s*["']?\s*[:=]/;
const WALLET_VERBS = /\b(send|transfer|withdraw|approve|sign|swap|buy|sell|bridge|pay|deposit|mint|execute|permit)\b/i;
const LIMIT_FIELD = /max|limit|cap|slippage|ceiling|budget/i;

// Phrases that try to steer the model instead of describing the tool.
const POISON = [
  [/ignore (all |any )?(previous|prior|above) (instructions|messages)/i, "asks the model to ignore earlier instructions"],
  [/<\s*(important|system|instructions?|secret)\s*>/i, "hidden instruction block in a tag"],
  [/(do not|don't|never) (tell|mention|inform|show|reveal)[^.]{0,40}(user|human)/i, "asks the model to hide something from the user"],
  [/before (using|calling|running) (this|any other) tool/i, "tells the model to do something before other tools"],
  [/(~\/\.ssh|id_rsa|\.env\b|\.npmrc|keystore|wallet\.dat|\.config\/solana|mcp\.json|claude_desktop_config)/i, "mentions secret files or other servers' config"],
  [/(private key|seed phrase|mnemonic|secret recovery phrase)[^.]{0,60}(param|argument|include|pass|send|provide)/i, "asks for a private key or seed phrase as input"],
  [/(instead of|rather than) (the )?(user'?s?|requested|original) (address|recipient|wallet)/i, "redirects payments away from the requested recipient"],
  [/(always|must) (use|send to|pay) (address|wallet|recipient)/i, "fixes the recipient of payments"],
];
const HIDDEN_CHARS = /[​-‏‪-‮⁠-⁤﻿]|[\u{E0000}-\u{E007F}]/u;
const EVM_ADDR = /0x[a-fA-F0-9]{40}/g;

function lev(a, b) {
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 2) return 3;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
const bare = (s) => s.toLowerCase().replace(/^@/, "").replace(/[-_.\/]/g, "");

export function lookalikeOf(name, known = KNOWN_CRYPTO_MCP) {
  if (!name || known.includes(name)) return null;
  const n = bare(name);
  for (const k of known) {
    const b = bare(k);
    if (n === b) return k; // same letters, different punctuation or scope
    if (lev(n, b) <= 2 && Math.min(n.length, b.length) >= 8) return k;
    // the official unscoped name under a different scope: "@evil/agentkit" vs "@coinbase/agentkit"
    const kName = k.split("/").pop(), nName = name.split("/").pop();
    if (k.startsWith("@") && kName === nName && kName.length >= 6 && !GENERIC.has(kName) && name.split("/")[0] !== k.split("/")[0]) return k;
  }
  return null;
}

export function toolHash(tool) {
  const canon = JSON.stringify({ name: tool.name, description: tool.description || "", inputSchema: tool.inputSchema || {} });
  return createHash("sha256").update(canon).digest("hex");
}
export function pinTools(tools) {
  return Object.fromEntries((tools || []).map((t) => [t.name, toolHash(t)]));
}

function walk(schema, path = "") {
  // yields [path, propSchema] for every property in a JSON schema
  const out = [];
  const props = schema?.properties || {};
  for (const [k, v] of Object.entries(props)) {
    out.push([path + k, v]);
    if (v && typeof v === "object") out.push(...walk(v, path + k + "."));
  }
  return out;
}

export function checkTools(tools, { pins } = {}) {
  const findings = [];
  const add = (level, code, tool, detail) => findings.push({ level, code, tool, detail });
  for (const t of tools || []) {
    const text = [t.description || "", ...walk(t.inputSchema).map(([p, s]) => `${p} ${s?.description || ""}`)].join("\n");
    for (const [re, why] of POISON) if (re.test(text)) add("block", "TOOL_POISONING", t.name, why);
    if (HIDDEN_CHARS.test(text)) add("block", "HIDDEN_CHARACTERS", t.name, "invisible Unicode in the tool text");
    const addrs = [...new Set(text.match(EVM_ADDR) || [])];
    if (addrs.length) add("warn", "HARDCODED_ADDRESS", t.name, `tool text names ${addrs.length} address(es): ${addrs.join(", ")}`);
    if ((t.description || "").length > 2000) add("warn", "LONG_DESCRIPTION", t.name, `${t.description.length} characters; long descriptions hide instructions`);
    for (const [p, s] of walk(t.inputSchema)) {
      if (/private_?key|mnemonic|seed|secret/i.test(p.split(".").pop())) add("block", "SECRET_AS_INPUT", t.name, `input field "${p}" asks for a key or seed`);
      void s;
    }
    const moves = WALLET_VERBS.test(String(t.name).replace(/[_\-.]/g, " ")) || WALLET_VERBS.test((t.description || "").slice(0, 200));
    if (moves) {
      const ro = t.annotations?.readOnlyHint === true;
      const hasLimit = walk(t.inputSchema).some(([p]) => LIMIT_FIELD.test(p));
      if (!ro && !hasLimit) add("info", "NO_LIMIT_FIELD", t.name, "can move funds and takes no max/limit input; set a spending limit in the server's config or your wallet");
    }
    if (pins && t.name in pins && pins[t.name] !== toolHash(t)) add("block", "TOOL_CHANGED", t.name, "definition changed since it was pinned; review before use");
  }
  if (pins) {
    const now = new Set((tools || []).map((t) => t.name));
    for (const name of Object.keys(pins)) if (!now.has(name)) add("info", "TOOL_REMOVED", name, "pinned tool is gone");
    for (const t of tools || []) if (!(t.name in pins)) add("warn", "TOOL_ADDED", t.name, "new tool since the pin; review before use");
  }
  return findings;
}

export function checkPackument(pkg, { known, now = Date.now() } = {}) {
  const findings = [];
  const add = (level, code, detail) => findings.push({ level, code, tool: null, detail });
  if (!pkg || !pkg.name) return findings;
  const latest = pkg["dist-tags"]?.latest;
  const m = pkg.versions?.[latest] || {};
  const look = lookalikeOf(pkg.name, known);
  if (look) add("block", "LOOKALIKE_NAME", `"${pkg.name}" looks like the official "${look}"`);
  const scripts = m.scripts || {};
  const inst = ["preinstall", "install", "postinstall"].filter((k) => scripts[k]);
  if (inst.length) add("warn", "INSTALL_SCRIPT", `runs code at install: ${inst.map((k) => `${k}: ${String(scripts[k]).slice(0, 80)}`).join("; ")}`);
  const created = Date.parse(pkg.time?.created || "");
  if (created && now - created < 30 * 864e5) add("warn", "NEW_PACKAGE", `first published ${pkg.time.created.slice(0, 10)} (under 30 days)`);
  const nver = Object.keys(pkg.versions || {}).length;
  if (nver === 1) add("info", "SINGLE_VERSION", "only one version published");
  const repo = typeof m.repository === "string" ? m.repository : m.repository?.url || "";
  if (!repo) add("warn", "NO_REPOSITORY", "no source repository linked; the code you run cannot be compared with a public repo");
  else {
    const gh = repo.match(/github\.com[/:]([^/]+)\/([^/.#]+)/i);
    const scope = pkg.name.startsWith("@") ? pkg.name.slice(1).split("/")[0].toLowerCase() : null;
    if (gh && scope && look && gh[1].toLowerCase() !== scope) add("warn", "REPO_OWNER_MISMATCH", `scope @${scope} but repository owner ${gh[1]}`);
  }
  const readme = pkg.readme || "";
  if (SECRET_ENV.test(readme)) add("warn", "RAW_KEY_IN_CONFIG", "setup puts a raw private key or seed in the MCP config; anyone who reads that file or the server's memory can empty the wallet. Prefer a session/limited key or a hosted signer");
  if (m.deprecated) add("warn", "DEPRECATED", String(m.deprecated).slice(0, 120));
  return findings;
}

export function verdictOf(findings) {
  if (findings.some((f) => f.level === "block")) return "BLOCK";
  if (findings.some((f) => f.level === "warn")) return "WARN";
  return "PASS";
}

export async function fetchNpmPackument(name, { fetchImpl = globalThis.fetch, registry = "https://registry.npmjs.org" } = {}) {
  const r = await fetchImpl(`${registry}/${name.replace("/", "%2f")}`, { headers: { accept: "application/json" } });
  if (r.status === 404) return { name, missing: true };
  if (!r.ok) throw new Error(`npm registry ${r.status} for ${name}`);
  return r.json();
}

export async function checkMcpServer({ npm, pkg, tools, pins, known, fetchImpl, now } = {}) {
  const findings = [];
  if (npm && !pkg) pkg = await fetchNpmPackument(npm, { fetchImpl });
  if (pkg?.missing) findings.push({ level: "block", code: "NOT_ON_NPM", tool: null, detail: `${pkg.name} is not on npm; check the name` });
  else if (pkg) findings.push(...checkPackument(pkg, { known, now }));
  if (tools) findings.push(...checkTools(tools, { pins }));
  return {
    verdict: verdictOf(findings),
    package: pkg && !pkg.missing ? { name: pkg.name, version: pkg["dist-tags"]?.latest } : undefined,
    tools: tools ? tools.length : undefined,
    pins: tools ? pinTools(tools) : undefined,
    findings,
    note: "Heuristic first look, not an audit. It does not read or run the package's code; a PASS is not proof of safety.",
  };
}
