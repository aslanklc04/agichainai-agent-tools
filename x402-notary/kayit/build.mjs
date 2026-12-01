// Builds registry/bildir.html: one self-contained file (no external scripts) from sayfa.html + app.js.
import { build } from "esbuild";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const yol = (p) => fileURLToPath(new URL(p, import.meta.url));
const r = await build({ entryPoints: [yol("./app.js")], bundle: true, minify: true, format: "iife", target: "es2020", write: false, legalComments: "none" });
const js = r.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const html = fs.readFileSync(yol("./sayfa.html"), "utf8").replace("/*APP*/", () => js);
fs.writeFileSync(yol("../../registry/bildir.html"), html);
console.log(`registry/bildir.html: ${(html.length / 1024).toFixed(1)} KB`);
