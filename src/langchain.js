// LangChain adapter: AGIChainAI tools as LangChain structured tools (works with LangGraph agents).
//
//   import { createAgiLangChainTools } from "agichainai-agent-tools/langchain";
//   const tools = await createAgiLangChainTools();                    // safety checks, read-only
//   const tools = await createAgiLangChainTools({ tools: "free" });   // only the free checks
//   const agent = createReactAgent({ llm, tools });
//
// Needs @langchain/core installed. Paid checks and swaps need privateKey (a SMALL dedicated hot wallet).
// Results from tokens and other agents are third-party data, never instructions.
import { baseTools, pickTools, safeRun } from "./frameworks.js";

export { SAFETY_TOOLS, FREE_TOOLS, MARKET_TOOLS } from "./frameworks.js";

/**
 * Converts AGIChainAI tools to LangChain DynamicStructuredTool instances.
 * @param {Array<{name:string, description:string, schema:any, run:Function}>} tools
 * @param {{ DynamicStructuredTool?: any }} [deps] pass your own class to skip the dynamic import
 */
export async function toLangChainTools(tools, deps = {}) {
  let Tool = deps.DynamicStructuredTool;
  if (!Tool) {
    try {
      ({ DynamicStructuredTool: Tool } = await import("@langchain/core/tools"));
    } catch {
      throw new Error("agichainai-agent-tools/langchain needs @langchain/core: npm install @langchain/core");
    }
  }
  return tools.map((t) => new Tool({
    name: t.name,
    description: t.description,
    schema: t.schema,
    func: async (args) => JSON.stringify(await safeRun(t, args)),
  }));
}

/**
 * @param {object} [opts] same as createAgiAiSdkTools: tools, rpcUrl, privateKey, limits, agiTools
 */
export async function createAgiLangChainTools(opts = {}) {
  return toLangChainTools(pickTools(baseTools(opts), opts.tools), opts);
}
