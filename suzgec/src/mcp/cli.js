#!/usr/bin/env node
// Usage: suzgec-mcp --config suzgec.json
// suzgec.json: { "tenant": "local", "mode": "full"|"lazy", "budget": 1500, "storeDir": ".suzgec",
//                "servers": { "fs": { "command": "npx", "args": ["-y", "@modelcontextprotocol/server-filesystem", "."] } } }
import fs from "node:fs";
import crypto from "node:crypto";
import { createSuzgec } from "../core/pipeline.js";
import { FileStore, MemoryStore } from "../core/store.js";
import { startProxy } from "./proxy.js";

const i = process.argv.indexOf("--config");
const file = i > 0 ? process.argv[i + 1] : process.env.SUZGEC_CONFIG || "suzgec.json";
const cfg = JSON.parse(fs.readFileSync(file, "utf8"));
const store = cfg.storeDir ? new FileStore(cfg.storeDir) : new MemoryStore();
const suzgec = createSuzgec({ store, defaults: cfg.budget ? { budget: cfg.budget } : {} });
const session = cfg.session || "s-" + crypto.randomBytes(6).toString("hex"); // one agent process = one context
const p = await startProxy({ suzgec, tenant: cfg.tenant || "local", session, servers: cfg.servers || {}, mode: cfg.mode || "full", budget: cfg.budget });
process.on("SIGTERM", () => { p.close(); process.exit(0); });
process.stdin.on("end", () => { p.close(); process.exit(0); });
