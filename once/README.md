# Once: retries that never charge twice

An exactly-once layer for AI agents' **write** tools (payments, orders, emails, CRM updates), as an MCP stdio proxy.

Agents retry. When a write call times out, or the connection drops after the server already committed, the agent
cannot tell "did not happen" from "happened, answer lost", so it sends the call again. MCP has no idempotency field
for tool calls: in spec 2026-07-28 a broken request is re-issued as a new request with a new id. LIMBO
(arXiv 2609.29095) measured a 28% duplicate rate without idempotency keys and 4% with keys the agent manages itself.

What Once does, with nothing to change in the agent:

1. Every write call gets a stable operation key: the agent's `once_key` if given, otherwise
   sha256(session | tool | canonical arguments).
2. A retry that arrives while the first call is still running waits for it (join).
3. A retry of an operation whose result never reached the agent (it timed out or cancelled) gets the stored result
   (replay).
4. Unknown outcome (upstream timeout, dropped connection, error answer):
   - if the server dedupes by a key (Stripe-style `idempotency_key`), Once re-sends with the **same** key;
   - if not, Once **never re-sends**: it answers "outcome unknown, verify first" (at-most-once).
5. After a **delivered success**, an identical call is a new operation (two identical invoices are paid twice).
   The agent can pin semantics with `once_key`, for example the invoice number.
6. A receipt per operation (`once_status`): key, argument hash, state, attempts, replays.

Reads pass through untouched. `once_key` is stripped before the upstream call.

## Run

```json
// once.json
{ "server": { "command": "npx", "args": ["-y", "your-payments-mcp"] },
  "keyParams": { "create_payment": "idempotency_key" },
  "writeTools": ["create_payment"] }
```
```bash
node src/cli.js --config once.json      # point the MCP client at this instead of the server
npm test                                 # 10 tests: core rules + a real MCP stdio round trip with injected faults
N=2000 node bench/sim.mjs                # duplicate-execution benchmark (below)
```

## Benchmark: duplicate charges against a fake payment API

There is no model and no network. The agent is a scripted retry policy taken from LIMBO: a 60 ms timeout, up to 3
attempts, and a 90% chance to retry after a failure. Every number is counted from the fake ledger, which is the
ground truth. Injected faults per call:

- light: late answer 8%, lost answer 5%, error after commit 3%
- heavy: 20%, 12%, 8%

Each cell has 2,000 episodes. 10% of the episodes are "two identical invoices, pay both", to catch
over-deduplication. Results are in `bench/results/sim.json`.

| Arm | Duplicate episodes, light | Duplicate episodes, heavy | Extra charges, heavy | Cost of the protection |
|---|---|---|---|---|
| A: no Once, tool has no key (most MCP write tools) | 16.5% | 36.9% | 1,050 | none |
| B: no Once, agent manages a server key (LIMBO-style slips) | 2.8% | 5.9% | 120 | none |
| C: Once, server takes a key | **0%** | **0%** | 0 | heavy: 23 of ~200 identical-invoice pairs paid once (light: 4) |
| D: Once, server has no key | **0%** | **0%** | 0 | 392 "outcome unknown, verify" answers; 42 identical pairs paid once |
| E: C, plus the agent passes `once_key` = invoice number | **0%** | **0%** | 0 | none |

When a duplicate happened without Once, the agent still reported success in 73–96% of cases. LIMBO reports the same
blindness.

## Limits

These are honest limits, not footnotes:

- The faults are injected at rates we chose, not measured in production. The real duplicate rate depends on the API
  and the agent.
- The agent is a script, not a model. A real model may retry differently, for example by changing the arguments
  (a new amount or a new description), and Once treats changed arguments as a new operation.
- Two calls with the same arguments, where the first one's success never reached the agent, are merged into one.
  This is the C/D cost in the table. Passing `once_key` (arm E) removes it.
- If the server has no idempotency key, exactly-once is impossible from outside. Once gives at-most-once and an
  explicit "verify first" instead.
- State is in memory, for one proxy process. A restart loses it. A file or SQLite store is the next step.
- Demand is unproven. Nobody has been asked yet whether they would pay for this.
