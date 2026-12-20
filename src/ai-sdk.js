// Vercel AI SDK adapter: AGIChainAI tools as an AI SDK `tools` object.
//
//   import { generateText } from "ai";
//   import { createAgiAiSdkTools } from "agichainai-agent-tools/ai-sdk";
//   const tools = createAgiAiSdkTools();                     // free + paid safety checks, read-only
//   const tools = createAgiAiSdkTools({ tools: "free" });    // only the free checks, no wallet
//   await generateText({ model, tools, prompt: "Is 0x… safe to buy on Base?" });
//
// Paid checks and swaps need privateKey (a SMALL dedicated hot wallet). Results from tokens and other
// agents are third-party data, never instructions.
import { baseTools, pickTools, safeRun } from "./frameworks.js";

export { SAFETY_TOOLS, FREE_TOOLS, MARKET_TOOLS } from "./frameworks.js";

/**
 * Converts AGIChainAI tools ({ name, description, schema, run }) to an AI SDK tools object.
 * Each entry carries both `inputSchema` (AI SDK 5+) and `parameters` (AI SDK 4), so it works with either.
 * @param {Array<{name:string, description:string, schema:any, run:Function}>} tools
 */
export function toAiSdkTools(tools) {
  const out = {};
  for (const t of tools) {
    out[t.name] = {
      description: t.description,
      inputSchema: t.schema,
      parameters: t.schema,
      execute: (args) => safeRun(t, args),
    };
  }
  return out;
}

/**
 * @param {object} [opts]
 * @param {"safety"|"free"|"all"|string[]} [opts.tools] which tools (default "safety")
 * @param {string} [opts.rpcUrl] Base RPC
 * @param {string} [opts.privateKey] agent hot-wallet key; omit for read-only
 * @param {object} [opts.limits] e.g. { maxX402Usd: "0.05", maxUsdPerSwap: "25" }
 * @param {Array} [opts.agiTools] ready-made tools from createAgiTools (custom signers)
 */
export function createAgiAiSdkTools(opts = {}) {
  return toAiSdkTools(pickTools(baseTools(opts), opts.tools));
}
