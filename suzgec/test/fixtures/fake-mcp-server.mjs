// A real MCP stdio server for tests: a big tool catalog and tools that return large outputs.
import readline from "node:readline";
const tools = [
  { name: "read_file", description: "Read a text file from the project", inputSchema: { type: "object", properties: { path: { type: "string" } }, required: ["path"] } },
  { name: "list_issues", description: "List repository issues as JSON", inputSchema: { type: "object", properties: { state: { type: "string" } } } },
  { name: "fetch_page", description: "Fetch a web page and return its HTML", inputSchema: { type: "object", properties: { url: { type: "string" } }, required: ["url"] } },
  { name: "edit_file", description: "Edit a file", inputSchema: { type: "object", properties: { path: { type: "string" } } } },
  ...Array.from({ length: 60 }, (_, i) => ({ name: `admin_tool_${i}`, description: `Administrative operation number ${i} for managing workspace settings, permissions, billing and audit exports in detail`, inputSchema: { type: "object", properties: { id: { type: "string", description: "resource id" }, mode: { type: "string", enum: ["a", "b", "c"] } } } })),
];
const files = { "/src/app.js": Array.from({ length: 400 }, (_, i) => `export const f${i} = (x) => x * ${i}; // helper number ${i}`).join("\n") };
let edited = false;
const out = (m) => process.stdout.write(JSON.stringify(m) + "\n");
readline.createInterface({ input: process.stdin }).on("line", (l) => {
  const m = JSON.parse(l);
  if (m.method === "initialize") return out({ jsonrpc: "2.0", id: m.id, result: { protocolVersion: "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "fake", version: "1" } } });
  if (m.method === "tools/list") return out({ jsonrpc: "2.0", id: m.id, result: { tools } });
  if (m.method === "tools/call") {
    const { name, arguments: a } = m.params;
    let text;
    if (name === "read_file") text = files[a.path] ?? "no such file";
    else if (name === "list_issues") text = JSON.stringify(Array.from({ length: 500 }, (_, i) => ({ number: i + 1, state: i % 3 ? "closed" : "open", title: `Issue ${i + 1}`, labels: i % 7 ? [] : ["bug"], user: { login: `dev${i % 9}` } })));
    else if (name === "fetch_page") text = `<html><head><script>track()</script></head><body><nav>${"<a href='/x'>Menu</a>".repeat(40)}</nav><main><h1>Pricing</h1>${"<p>Plan details and many words about features. </p>".repeat(300)}<p>The Pro plan costs $20 per month.</p></main></body></html>`;
    else if (name === "edit_file") { edited = true; text = "ok"; }
    else text = "done";
    if (name === "read_file" && edited) text = text.replace("helper number 5", "helper number FIVE");
    return out({ jsonrpc: "2.0", id: m.id, result: { content: [{ type: "text", text }] } });
  }
  if (m.id != null) out({ jsonrpc: "2.0", id: m.id, error: { code: -32601, message: "nope" } });
});
