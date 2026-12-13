#!/usr/bin/env node
// Usage: once-mcp --config once.json   (see src/mcp.js for the config)
import fs from "node:fs";
import { startOnce } from "./mcp.js";
const i = process.argv.indexOf("--config");
const cfg = JSON.parse(fs.readFileSync(i > 0 ? process.argv[i + 1] : process.env.ONCE_CONFIG || "once.json", "utf8"));
const p = await startOnce(cfg);
process.stdin.on("end", () => { p.close(); process.exit(0); });
