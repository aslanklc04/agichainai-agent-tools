// Shared helpers for the Vercel AI SDK and LangChain adapters.
import { createViemAgiTools } from "./viem.js";

/** Pre-trade safety tools: what most agents want from this package. */
export const SAFETY_TOOLS = [
  "agi_token_check_lite", "agi_token_check",
  "agi_sol_token_check_lite", "agi_sol_token_check",
  "agi_agent_check_lite", "agi_agent_check", "agi_seller_certificate",
  "agi_tx_check_lite", "agi_tx_check",
  "agi_exit_check_lite", "agi_lp_lock_check",
  "agi_sanctions_check", "agi_mcp_check",
  "agi_guarded_swap", "agi_sol_guarded_swap",
];

/** Find & Buy: search every x402 seller and buy with a delivery guarantee. */
export const MARKET_TOOLS = ["agi_find", "agi_buy", "agi_seller_certificate", "agi_agent_check_lite"];

/** Free tools that need no wallet and never sign or pay. */
export const FREE_TOOLS = [
  "agi_token_check_lite", "agi_sol_token_check_lite", "agi_agent_check_lite", "agi_seller_certificate", "agi_find",
  "agi_tx_check_lite", "agi_exit_check_lite", "agi_sanctions_check",
];

/**
 * Picks tools by preset or name list.
 * @param {Array<{name:string}>} all
 * @param {"safety"|"free"|"market"|"all"|string[]} [which] default "safety"
 */
export function pickTools(all, which = "safety") {
  if (which === "all") return all;
  const names = which === "free" ? FREE_TOOLS : which === "market" ? MARKET_TOOLS : which === "safety" ? SAFETY_TOOLS : which;
  if (!Array.isArray(names)) throw new Error('tools must be "safety", "free", "market", "all" or a list of tool names');
  const byName = new Map(all.map((t) => [t.name, t]));
  const unknown = names.filter((n) => !byName.has(n));
  if (unknown.length) throw new Error(`Unknown tool name(s): ${unknown.join(", ")}`);
  return names.map((n) => byName.get(n));
}

/** Builds the tool list from either ready-made tools or viem options (rpcUrl, privateKey, limits). */
export function baseTools(opts = {}) {
  return opts.agiTools || createViemAgiTools({ rpcUrl: opts.rpcUrl, privateKey: opts.privateKey, limits: opts.limits });
}

/** Runs a tool and never throws: errors come back as { error } so the model can read them. */
export async function safeRun(t, args) {
  try {
    return await t.run(args ?? {});
  } catch (e) {
    return { error: e.shortMessage || e.message || String(e) };
  }
}
