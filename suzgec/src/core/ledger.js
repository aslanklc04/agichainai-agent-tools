// Savings ledger: for every observation, the tokens the raw output would have cost vs the tokens actually delivered,
// per tenant and session, by engine. Query calls (the agent asking a handle for more) are charged back as delivered
// tokens and counted as extra tool calls, so the ledger never reports a saving that the agent pays back later.
export class Ledger {
  constructor(store) { this.store = store; }
  async record(tenant, session, e) {
    const key = session || "_";
    const cur = (await this.store.get(tenant, "ledger", key)) || { session: key, observations: 0, queries: 0, rawTokens: 0, deliveredTokens: 0, byEngine: {}, rereadsAvoided: 0 };
    if (e.kind === "query") { cur.queries++; cur.deliveredTokens += e.deliveredTokens; }
    else {
      cur.observations++; cur.rawTokens += e.rawTokens; cur.deliveredTokens += e.deliveredTokens;
      const b = (cur.byEngine[e.engine] ||= { n: 0, rawTokens: 0, deliveredTokens: 0 });
      b.n++; b.rawTokens += e.rawTokens; b.deliveredTokens += e.deliveredTokens;
      if (e.reread) cur.rereadsAvoided++;
    }
    cur.savedTokens = cur.rawTokens - cur.deliveredTokens;
    cur.savedPct = cur.rawTokens ? +((cur.savedTokens / cur.rawTokens) * 100).toFixed(2) : 0;
    await this.store.put(tenant, "ledger", key, cur, 30 * 86400);
    return cur;
  }
  get(tenant, session) { return this.store.get(tenant, "ledger", session || "_"); }
}
