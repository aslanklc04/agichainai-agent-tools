import { execSync } from "node:child_process"; execSync("cd x402-notary && npm i --ignore-scripts && cp -r node_modules ..", { stdio: "ignore" }); await import("../arastirma/kacar-kalir.mjs");
