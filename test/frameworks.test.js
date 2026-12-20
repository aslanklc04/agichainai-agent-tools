// Vercel AI SDK and LangChain adapters (no network, no framework install needed).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createAgiTools } from "../src/core.js";
import { createAgiAiSdkTools, SAFETY_TOOLS, FREE_TOOLS } from "../src/ai-sdk.js";
import { createAgiLangChainTools } from "../src/langchain.js";

const TOKEN = "0x940181a94A35A4569E4529A3CDfB74e38FD98631";
const fake = () => {
  const urls = [];
  const agiTools = createAgiTools({ read: async () => 18, fetch: async (u) => { urls.push(u); return { status: 200, json: async () => ({ verdict: "DANGER", risks: ["HONEYPOT"] }) }; } });
  return { agiTools, urls };
};

test("ai-sdk: safety preset by default, every named tool exists", () => {
  const { agiTools } = fake();
  const t = createAgiAiSdkTools({ agiTools });
  assert.deepEqual(Object.keys(t), SAFETY_TOOLS);
  for (const k of Object.keys(t)) {
    assert.equal(typeof t[k].description, "string");
    assert.equal(t[k].inputSchema, t[k].parameters);
    assert.equal(typeof t[k].execute, "function");
  }
});

test("ai-sdk: free preset calls the free endpoint and returns errors as data", async () => {
  const { agiTools, urls } = fake();
  const t = createAgiAiSdkTools({ agiTools, tools: "free" });
  assert.deepEqual(Object.keys(t), FREE_TOOLS);
  assert.deepEqual(await t.agi_token_check_lite.execute({ token: TOKEN }), { verdict: "DANGER", risks: ["HONEYPOT"] });
  assert.ok(urls[0].includes(`/token-check/lite?token=${TOKEN}`));
  assert.match((await t.agi_token_check_lite.execute({ token: "nope" })).error, /0x-prefixed/);
});

test("ai-sdk: unknown tool names are refused", () => {
  const { agiTools } = fake();
  assert.throws(() => createAgiAiSdkTools({ agiTools, tools: ["agi_nope"] }), /Unknown tool name/);
  assert.throws(() => createAgiAiSdkTools({ agiTools, tools: "some" }), /must be/);
});

test("langchain: builds structured tools that return JSON strings", async () => {
  const { agiTools } = fake();
  class FakeTool { constructor(f) { Object.assign(this, f); } }
  const tools = await createAgiLangChainTools({ agiTools, tools: ["agi_token_check_lite"], DynamicStructuredTool: FakeTool });
  assert.equal(tools.length, 1);
  assert.equal(tools[0].name, "agi_token_check_lite");
  assert.ok(tools[0].schema.safeParse({ token: TOKEN }).success);
  assert.deepEqual(JSON.parse(await tools[0].func({ token: TOKEN })), { verdict: "DANGER", risks: ["HONEYPOT"] });
});
