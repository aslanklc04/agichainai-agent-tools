// Derle: node robot-arena/yap.mjs <web sitesi klasörü>. three ve esbuild /home/claude/arena3d ya da NODE_PATH içinden gelir.
import { createRequire } from "node:module"; import { readFileSync, writeFileSync } from "node:fs"; const K = process.env.ARENA_NM || "/home/claude/arena3d/node_modules", { buildSync } = createRequire(K + "/x.js")("esbuild"), Y = new URL(".", import.meta.url).pathname, S = process.argv[2];
const r = buildSync({ entryPoints: [Y + "ana.js"], bundle: true, minify: true, format: "esm", write: false, target: "es2020", legalComments: "inline", charset: "utf8", nodePaths: [K] }); writeFileSync(S + "/assets/robot-arena.js", r.outputFiles[0].text); writeFileSync(S + "/pages/robot-arena.html", readFileSync(Y + "sablon.html")); console.log((r.outputFiles[0].text.length / 1024) | 0, "KB");
// Versus Video: video birleştirici (mp4-muxer, MIT)
{ const r = buildSync({ entryPoints: [Y + "versus.js"], bundle: true, minify: true, format: "esm", write: false, target: "es2020", legalComments: "inline", charset: "utf8", nodePaths: [K] }); writeFileSync(S + "/assets/versus.js", r.outputFiles[0].text); }
// Film Stüdyosu
{ const r = buildSync({ entryPoints: [Y + "studyo.js"], bundle: true, minify: true, format: "esm", write: false, target: "es2022", legalComments: "inline", charset: "utf8", nodePaths: [K] }); writeFileSync(S + "/assets/studio.js", r.outputFiles[0].text); }
// Dövüş motoru: ajanlar kendi makinelerinde antrenman yapsın diye olduğu gibi yayınlanır.
writeFileSync(S + "/assets/ring-engine.js", readFileSync(Y + "../x402-notary/src/ring-kural.js"));
