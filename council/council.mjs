// AGIChainAI model council: several language models research a brief, propose products,
// critique each other (strengths and weaknesses), then vote. Runs in GitHub Actions.
//
// Keys (GitHub repo secrets; any subset works, at least two models are needed):
//   OPENROUTER_API_KEY  one key for every vendor (ChatGPT, Gemini, DeepSeek, Kimi, Qwen)
//   GEMINI_API_KEY      Google AI Studio key (free tier), used for Gemini when present
// Usage: node council/council.mjs council/requests/<name>.md  → writes council/results/<name>.md
import fs from "node:fs";
import path from "node:path";

const VENDORS = [
  { ad: "ChatGPT", onek: "openai/" },
  { ad: "Gemini", onek: "google/gemini" },
  { ad: "DeepSeek", onek: "deepseek/" },
  { ad: "Kimi", onek: "moonshotai/" },
  { ad: "Qwen", onek: "qwen/" },
];
const MAX_PROMPT_PRICE = Number(process.env.COUNCIL_MAX_PRICE || "0.000001"); // USD per prompt token (= $4 / 1M)
const MAX_TOKENS = Number(process.env.COUNCIL_MAX_TOKENS || "3000");
const OR = process.env.OPENROUTER_API_KEY;
const GK = process.env.GEMINI_API_KEY;

const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

async function modelSec() {
  if (!OR) return [];
  const r = await fetch("https://openrouter.ai/api/v1/models");
  const { data } = await r.json();
  const ucretli = process.env.COUNCIL_PAID !== "0";
  const fiyat = (m) => Number(m.pricing?.prompt ?? 1) + Number(m.pricing?.completion ?? 1) / 4; // output ~1/4 of tokens
  const secim = [];
  for (const v of VENDORS) {
    const aday = data
      .filter((m) => m.id.startsWith(v.onek))
      .filter((m) => !m.id.includes(":") || m.id.endsWith(":free")) // no :batch / :extended / :online variants
      .filter((m) => !/image|audio|vision|embed|guard|tts|search|code|omni|realtime|exp/i.test(m.id))
      .filter((m) => (m.context_length || 0) >= 32000)
      .filter((m) => (m.architecture?.output_modalities || ["text"]).includes("text"))
      .filter((m) => Number(m.pricing?.prompt ?? 1) <= MAX_PROMPT_PRICE)
      .sort((a, b) => (b.created || 0) - (a.created || 0));
    const bedava = aday.find((x) => x.id.endsWith(":free") || fiyat(x) === 0);
    // Among the five newest paid models, take the cheapest: recent enough, and a run stays at a few cents.
    const ucuz = aday.filter((x) => !x.id.endsWith(":free")).slice(0, 5).sort((a, b) => fiyat(a) - fiyat(b))[0];
    const m = bedava || (ucretli ? ucuz : null);
    if (m) secim.push({ ad: v.ad, id: m.id, yol: "openrouter" });
  }
  // Free members: the strongest free models on OpenRouter (cost nothing, so the council still meets when credit runs out).
  const ucretsiz = data.filter((m) => m.id.endsWith(":free") && !/vl|omni|nano|lightning|lyria|clip|toolcall|1\.7b|stealth/i.test(m.id) && (m.context_length || 0) >= 32000)
    .sort((a, b) => (b.created || 0) - (a.created || 0));
  for (const [ad, onek] of [["Nemotron (NVIDIA)", "nvidia/"], ["Gemma (Google)", "google/gemma"]]) {
    const m = ucretsiz.filter((x) => x.id.startsWith(onek)).sort((a, b) => (/ultra|31b|70b|120b|550b/i.test(b.id) ? 1 : 0) - (/ultra|31b|70b|120b|550b/i.test(a.id) ? 1 : 0))[0];
    if (m && process.env.COUNCIL_FREE_EXTRA !== "0") secim.push({ ad, id: m.id, yol: "openrouter" });
  }
  return secim;
}

async function sor(model, sistem, metin) {
  for (let deneme = 0; deneme < 3; deneme++) {
    try {
      if (model.yol === "gemini") {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model.id}:generateContent?key=${GK}`, {
          method: "POST", signal: AbortSignal.timeout(150000), headers: { "content-type": "application/json" },
          body: JSON.stringify({ systemInstruction: { parts: [{ text: sistem }] }, contents: [{ role: "user", parts: [{ text: metin }] }], generationConfig: { maxOutputTokens: MAX_TOKENS } }),
        });
        const j = await r.json();
        const t = j.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text).join("") || "";
        if (t) return t;
        // Free-tier quota is per model: move to the next candidate on 429/404.
        if ((r.status === 429 || r.status === 404 || r.status === 503) && model.yedek?.length) { model.id = model.yedek.shift(); deneme--; continue; }
        throw new Error(JSON.stringify(j).slice(0, 200));
      }
      const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST", signal: AbortSignal.timeout(150000), // free models can queue; give up after 2.5 minutes
        headers: { authorization: `Bearer ${OR}`, "content-type": "application/json", "x-title": "AGIChainAI council" },
        // Low reasoning effort so thinking models leave room for the answer.
        body: JSON.stringify({ model: model.id, max_tokens: MAX_TOKENS, reasoning: { effort: "low", exclude: true }, messages: [{ role: "system", content: sistem }, { role: "user", content: metin }] }),
      });
      const j = await r.json();
      const c = j.choices?.[0]?.message?.content;
      const t = (Array.isArray(c) ? c.map((x) => x.text || "").join("") : c || "").trim();
      if (t) return t;
      throw new Error(JSON.stringify(j).slice(0, 200));
    } catch (e) {
      if (deneme === 2) return `(no answer: ${String(e.message || e).slice(0, 160)})`;
      await bekle(4000 * (deneme + 1));
    }
  }
}

const SISTEM = "You are one member of a product council for AGIChainAI (agichainai.com: a Base-chain site with an AI-agent safety API paid over x402, a small DEX, a non-custodial BTC-backed borrowing page on Morpho, an on-chain verdict guarantee pool, and the AGI token). Be concrete, cite real evidence or say when you have none, never invent numbers, and never propose custodial products, gambling, yield promises, wash trading or fake reviews. Answer in English.";

async function main() {
  const dosya = process.argv[2];
  if (!dosya) throw new Error("usage: council.mjs <request.md>");
  const brief = fs.readFileSync(dosya, "utf8");
  let modeller = await modelSec();
  if (GK) {
    // Google AI Studio (free tier with a Gmail account): newest "flash" text model unless GEMINI_MODEL is set.
    let id = process.env.GEMINI_MODEL;
    if (!id) {
      try {
        const j = await (await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${GK}&pageSize=200`)).json();
        const ad = (j.models || []).filter((m) => (m.supportedGenerationMethods || []).includes("generateContent") && /gemini/.test(m.name) && /pro|flash/.test(m.name) && !/image|tts|audio|live|omni|embedding|robotics|computer/.test(m.name))
          .map((m) => m.name.replace("models/", "")).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
        // Most capable first: pro, then flash, then flash-lite; stable before preview. Each has its own free-tier quota,
        // and a 429 moves to the next one.
        const sinif = (x) => (/lite/.test(x) ? 2 : /pro/.test(x) ? 0 : 1) * 2 + (/preview|exp/.test(x) ? 1 : 0);
        var yedek = [...ad].sort((a, b) => sinif(a) - sinif(b));
        id = yedek.shift();
      } catch {}
    }
    if (id) modeller = modeller.filter((m) => m.ad !== "Gemini").concat({ ad: "Gemini", id, yol: "gemini", yedek: typeof yedek !== "undefined" ? yedek.slice(0, 6) : [] });
  }
  if (modeller.length < 2) throw new Error("Need at least two models: set OPENROUTER_API_KEY (and/or GEMINI_API_KEY) as repository secrets.");

  // Round 1: proposals
  const oneriler = await Promise.all(modeller.map((m) => sor(m, SISTEM,
    `${brief}\n\nRound 1 (proposal). Propose the single best product for the brief above. Use these headings: Problem (with evidence and sources), Gap (why existing solutions fail), Product, Who pays and how much, How to simulate/test it before launch (with a pass/fail metric), Risks. Max 450 words.`)));
  // Members whose proposal failed (API error, empty answer) leave the council for this run.
  const hatali = modeller.map((m, i) => ({ m, o: oneriler[i] })).filter((x) => x.o.startsWith("(no answer"));
  const kalan = modeller.map((m, i) => ({ m, o: oneriler[i] })).filter((x) => !x.o.startsWith("(no answer"));
  modeller = kalan.map((x) => x.m);
  oneriler.splice(0, oneriler.length, ...kalan.map((x) => x.o));
  if (modeller.length < 2) {
    fs.mkdirSync("council/results", { recursive: true });
    fs.writeFileSync(`council/results/${path.basename(dosya, ".md")}.md`, `# Council could not meet\n\nFewer than two models answered.\n\n${hatali.map((x) => `- ${x.m.ad} (\`${x.m.id}\`): ${x.o}`).join("\n")}\n`);
    console.log("fewer than two models answered"); return;
  }
  const harf = (i) => String.fromCharCode(65 + i);
  const anonim = oneriler.map((o, i) => `### Proposal ${harf(i)}\n${o}`).join("\n\n");

  // Round 2: critique (each model reviews all proposals, anonymised)
  const elestiri = await Promise.all(modeller.map((m) => sor(m, SISTEM,
    `${brief}\n\n${anonim}\n\nRound 2 (critique). For EACH proposal give: two real strengths, two real weaknesses, and one change that would make it better. Be specific. Max 500 words.`)));

  // Round 3: vote (not for your own proposal)
  const oylar = await Promise.all(modeller.map((m, i) => sor(m, SISTEM,
    `${brief}\n\n${anonim}\n\nCritiques:\n${elestiri.map((e, j) => `#### Reviewer ${j + 1}\n${e}`).join("\n\n")}\n\nRound 3 (vote). You wrote Proposal ${harf(i)}; do not vote for it. Rank the OTHER proposals from best to worst for real revenue and real user value. Reply with JSON only: {"ranking":["X","Y",...],"why":"one sentence"}`)));

  // Borda count
  const puan = Object.fromEntries(oneriler.map((_, i) => [harf(i), 0]));
  const gerekce = [];
  oylar.forEach((o, i) => {
    try {
      const j = JSON.parse((o.match(/\{[\s\S]*\}/) || ["{}"])[0]);
      const r = (j.ranking || []).filter((x) => x in puan && x !== harf(i));
      r.forEach((x, k) => { puan[x] += r.length - k; });
      gerekce.push(`- ${modeller[i].ad}: ${r.join(" > ")}. ${j.why || ""}`);
    } catch { gerekce.push(`- ${modeller[i].ad}: (vote could not be read)`); }
  });
  const sira = Object.entries(puan).sort((a, b) => b[1] - a[1]);

  const ad = path.basename(dosya, ".md");
  const cikti = [
    `# Council result: ${ad}`, "",
    `Members: ${modeller.map((m, i) => `${harf(i)} = ${m.ad} (\`${m.id}\`)`).join(", ")}`, "",
    ...(hatali.length ? [`Did not answer this time: ${hatali.map((x) => `${x.m.ad} (${x.o.slice(12, 120)})`).join("; ")}`, ""] : []),
    "## Vote (Borda count, nobody votes for their own proposal)",
    ...sira.map(([h, p], k) => `${k + 1}. Proposal ${h} (${modeller[h.charCodeAt(0) - 65].ad}): ${p} points`), "", ...gerekce, "",
    "## Proposals", "", anonim, "",
    "## Critiques", "", ...elestiri.map((e, j) => `### ${modeller[j].ad}\n${e}`), "",
    `_Generated ${new Date().toISOString()} by council/council.mjs. Model claims are unverified until checked against sources._`,
  ].join("\n");
  fs.mkdirSync("council/results", { recursive: true });
  fs.writeFileSync(`council/results/${ad}.md`, cikti);
  console.log(`wrote council/results/${ad}.md; winner Proposal ${sira[0][0]}`);
}

main().catch((e) => { console.error(e.message || e); process.exit(1); });
