// Builds bench/llm-pack.json.gz: the questions, ground truth and raw tool outputs for the real-model A/B
// (bench/llm-ab.mjs). Ground truth is computed here by plain JS (or checked to be literally present in the raw
// page), never by Süzgeç. Needs the fixtures from bench/collect.sh. Usage: node bench/llm-pack.mjs
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const FX = path.join(DIR, "fixtures");
const rd = (p) => fs.readFileSync(path.join(FX, p), "utf8");
const J = (p) => JSON.parse(rd(p));
const items = [];
const add = (id, group, file, question, expected, grade = "includes", extra = {}) => {
  const raw = rd(file);
  if (grade === "literal" && !raw.includes(String(expected))) throw new Error(`${id}: "${expected}" is not in ${file}`);
  items.push({ id, group, source: file, question, expected: Array.isArray(expected) ? expected.map(String) : [String(expected)], grade: grade === "literal" ? "includes" : grade, raw, ...extra });
};

// JSON API responses (real GitHub REST responses)
const commits = J("json/gh-commits.json");
add("json-merge-count", "JSON", "json/gh-commits.json", "How many of these commits have a message that starts with 'Merge'? Give the number.", commits.filter((c) => c.commit.message.startsWith("Merge")).length, "number");
const site = J("json/gh-site-commits.json"); const by = {}; for (const c of site) by[c.commit.author.email] = (by[c.commit.author.email] || 0) + 1;
add("json-top-author", "JSON", "json/gh-site-commits.json", "How many commits did the author email with the most commits make? Give the number.", Math.max(...Object.values(by)), "number");
const runs = J("json/gh-runs.json");
add("json-failed-runs", "JSON", "json/gh-runs.json", "How many of these workflow runs have conclusion 'failure'? Give the number.", runs.workflow_runs.filter((r) => r.conclusion === "failure").length, "number");
const tree = J("json/gh-tree.json");
add("json-tree-count", "JSON", "json/gh-tree.json", "How many files (type blob) have a path starting with 'x402-notary/src/'? Give the number.", tree.tree.filter((t) => t.type === "blob" && t.path.startsWith("x402-notary/src/")).length, "number");
const br = J("json/gh-branches.json");
add("json-branch-count", "JSON", "json/gh-branches.json", "How many branches have a name starting with 'rd/2026-12'? Give the number.", br.filter((b) => b.name.startsWith("rd/2026-12")).length, "number");
add("json-version", "JSON", "json/live-check.json", "What Worker version does 'worker /status' report?", J("json/live-check.json").http["worker /status"].body.version);

// Real GitHub Actions job logs
add("log-deprecation", "log", "log/run-49094293385.log", "Which Node.js deprecation code (DEPxxxx) is printed in this job log?", "DEP0040", "literal");
add("log-orphans", "log", "log/run-49095517379.log", "Which process IDs were terminated as orphan processes at the end of this job? List the numbers.", ["2518", "2519"], "all");

// Real pages of agichainai.com (answers checked to be literally in the page)
add("web-ltv", "web page", "html/borrow_index.html", "At what loan-to-value (LTV) percentage does liquidation happen in this market? Give the number.", "86", "literal");
add("web-supply", "web page", "html/pages_whitepaper.html", "What is the total (fixed) supply of the AGI token? Give the number.", "1,000,000,000", "literal");
add("web-treasury", "web page", "html/pages_tokenomics.html", "What percentage of the AGI supply is in the treasury wallet? Give the number.", "25", "literal");
add("web-launch", "web page", "html/pages_tokenomics.html", "On what date did the AGI token launch on Base?", "22 November", "literal");
add("web-terms-date", "web page", "html/pages_terms.html", "When were these Terms of Use last updated?", "July 2026", "literal");
add("web-route-cap", "web page", "html/exchange_route.html", "What is the most this page pays per call, in dollars?", "0.01", "literal");
add("web-token-address", "web page", "html/pages_faq.html", "What is the contract address of the AGI token on Base?", "0x77c444d787400be0DCE69626ef1234ce7E0CEE80", "literal");
add("web-router-address", "web page", "html/exchange_agents.html", "What is the address of the exchange Router contract (UniswapV2Router02) on Base?", "0x51847Dc7F3E075143751D93dd66E4322FB4BccbD", "literal");
add("web-tool-count", "web page", "html/exchange_agents.html", "How many tools does the open-source agent package have, according to this page? Give the number.", "11", "literal");
add("web-claim-window", "web page", "html/bond_index.html", "Within how many days of the receipt can a claim be opened?", "7", "literal");
add("web-dex-network", "web page", "html/dex_index.html", "Which test network does this DEX page run on?", "Base Sepolia", "literal");

const out = path.join(DIR, "llm-pack.json.gz");
fs.writeFileSync(out, zlib.gzipSync(JSON.stringify({ builtAt: new Date().toISOString(), items })));
console.log(`${items.length} questions → ${out} (${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);
