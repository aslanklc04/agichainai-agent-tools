#!/usr/bin/env node
// Usage: SUZGEC_KEYS_FILE=keys.json SUZGEC_STORE=.suzgec PORT=8787 suzgec-http
// keys.json: { "<sha256 hex of the API key>": { "tenant": "acme", "rpm": 600 } }
// Create a key: node src/http/cli.js --new-key acme   (prints the key once and the line to add to keys.json)
import fs from "node:fs";
import crypto from "node:crypto";
import { createSuzgec } from "../core/pipeline.js";
import { FileStore, MemoryStore, assertTenant } from "../core/store.js";
import { createHttpServer, hashKey } from "./server.js";

const nk = process.argv.indexOf("--new-key");
if (nk > 0) {
  const tenant = assertTenant(process.argv[nk + 1]);
  const key = "sz_" + crypto.randomBytes(24).toString("base64url");
  console.log(`API key (shown once): ${key}\nAdd to keys.json: "${hashKey(key)}": { "tenant": "${tenant}", "rpm": 600 }`);
  process.exit(0);
}
const keys = JSON.parse(fs.readFileSync(process.env.SUZGEC_KEYS_FILE || "keys.json", "utf8"));
const store = process.env.SUZGEC_STORE ? new FileStore(process.env.SUZGEC_STORE) : new MemoryStore();
const server = createHttpServer({ suzgec: createSuzgec({ store }), keys, log: (o) => process.stderr.write(JSON.stringify({ at: new Date().toISOString(), ...o }) + "\n") });
const port = Number(process.env.PORT || 8787);
server.listen(port, process.env.HOST || "127.0.0.1", () => process.stderr.write(`suzgec http on ${process.env.HOST || "127.0.0.1"}:${port}\n`));
