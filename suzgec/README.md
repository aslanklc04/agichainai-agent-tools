# Süzgeç

A provider-neutral observation gateway for AI agents. It sits between an agent and its tools and changes what
enters the model's context, not the model:

- **Shrinks tool outputs before they enter the context**: HTML → clean text; JSON → pruned JSON or a record set kept
  behind a handle with a schema and 3 sample rows; logs → errors first, the tail, repeats collapsed `[×n]`.
- **Turns repeated reads into a short note** ("unchanged since your read #1") or into a diff of only the changed lines.
- **Keeps large data behind a handle** that the agent queries exactly (filter, group, sum, count, grep, slice, JSON path)
  instead of reading it.
- **Hides large tool catalogs** behind search/call/query (lazy mode).
- **Measures every saving** in a per-tenant, per-session ledger that charges follow-up queries back.

Nothing is lost: whenever content is shortened, the full original stays behind a tenant-bound handle.

## Run

```bash
npm install
npm test                      # 19 tests: engines, pipeline, tenant isolation, HTTP security, real MCP subprocess
```

**As an MCP proxy** (Claude Code, Codex, Gemini CLI, Cursor, any MCP client): point the client at `suzgec-mcp`
instead of the servers it should use.

```json
// suzgec.json
{ "tenant": "local", "mode": "lazy", "budget": 1500, "storeDir": ".suzgec",
  "servers": { "fs": { "command": "npx", "args": ["-y", "@modelcontextprotocol/server-filesystem", "."] } } }
```
```bash
node src/mcp/cli.js --config suzgec.json
```

**As an HTTP API** (agents that do not speak MCP):

```bash
node src/http/cli.js --new-key acme           # prints a key once + the line for keys.json (only the hash is stored)
SUZGEC_KEYS_FILE=keys.json SUZGEC_STORE=.suzgec PORT=8787 node src/http/cli.js
curl -s localhost:8787/v1/observe -H "authorization: Bearer $KEY" -H 'content-type: application/json' \
  -d '{"session":"run-1","tool":"fetch","resourceKey":"https://example.com","output":"<html>…</html>"}'
curl -s localhost:8787/v1/query -H "authorization: Bearer $KEY" -H 'content-type: application/json' \
  -d '{"session":"run-1","handle":"h_…","op":{"op":"table","where":[{"field":"state","op":"=","value":"open"}],"aggs":[{"fn":"count"}]}}'
curl -s "localhost:8787/v1/ledger?session=run-1" -H "authorization: Bearer $KEY"
```

## Benchmark (real data)

```bash
bash bench/collect.sh                          # needs gh, git, the website repo next to this one
MCP_SERVERS_DIR=/path/with/mcp/servers node bench/run.mjs    # → bench/results/latest.json
BENCH_FIXTURES=bench/fixtures-holdout SKIP_CODE=1 BENCH_OUT=holdout.json node bench/run.mjs
LLM_API_KEY=… LLM_MODELS=… node bench/llm-ab.mjs           # answer quality with real models (not run yet)
```

## Hosted API (AGIChainAI Worker)

`POST https://<worker>/compress` with `{"content": "…", "focus": "optional", "budget": 1500, "query": {optional}}`.
Pay per call over x402 ($0.01 USDC on Base), or free 25 calls/day with an AGI pass (`AGI-HOLDER` header).
Stateless: the content is processed in memory for that request and never stored, so there are no handles; to get
more, send the same content again with a `query` (`grep`, `table`, `slice`, `section`, `get`, `full`). Invalid input
returns 400 and is never charged; payment is settled only after the result is produced. Max 200,000 characters (keeps each call inside the Workers free plan CPU limit).

The Worker has no tokenizer tables (bundle size, CPU), so it fits budgets with a fast estimate (`src/core/count.js`),
calibrated on the benchmark data at 1.10x–1.54x the o200k count and never below. Benchmark with the engine on the
estimate and measurement still on o200k (`BENCH_ENGINE_COUNTER=estimate`): 44/44 correct, 93.6% fewer tokens on
cases that fit 200k (vs 94.2% with exact counts), median 88.4%, worst 52.5% (`bench/results/worker-estimate.json`).
Inside workerd (local `wrangler dev`) one call on the real fixtures took 4–11 ms, up to ~420 KB of input.

## Security

- Tenant comes only from the API key (stored as SHA-256). Handles, read history and ledger are keyed by tenant;
  another tenant gets `404` even with a valid handle id (tested for both stores).
- Handles: 128-bit random ids, 24 h TTL. File store: 0700 directories, 0600 files, atomic writes.
- Per-tenant rate limit, 25 MB body limit, no internal error details in responses.
- No cross-tenant cache. Repeated-read detection is per session: another session (another context) always gets the content.
- Upstream tool errors pass through unchanged.

## Limits (see bench results)

- Token counts use o200k_base; other providers' tokenizers differ by a few percent.
- Model answer quality is not yet measured with real models (needs paid API access).
- Focus selection is lexical (no embeddings). Long pages are cut at the budget; the rest is in the handle.
- The "unchanged" note assumes the earlier read is still in the agent's context; after compaction the agent must
  query the handle (the note says so).
