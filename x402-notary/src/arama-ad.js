// Dizinde aranan sözler (27 Aralık 2026 ölçümü): ajanlar "token price", "web search", "base gas price" diye arıyor; önde çıkan kayıtların adı ve ilk
// cümlesi bu sözlerle başlıyor. "AGIChainAI Base Data" ya da "Router" adlı kayıtlarımız 18 aramanın 16'sında hiç çıkmadı. Burada yalnız ad ve ilk cümle
// verilir; fiyat, işlev ve asıl açıklama değişmez. /lp-lock ve /compress zaten önde olduğu için listede yoktur. Ajana emir gibi okunan söz yazılmaz.
export const ARAMA_AD = {
  "/token-check": ["Token safety check, honeypot", "Token safety check, honeypot check and rug check for a Base token."],
  "/quick/token-check": ["Quick honeypot check", "Honeypot check and rug check for a Base token."],
  "/sol/token-check": ["Solana token safety check", "Solana token safety check and rug check."],
  "/tx-check": ["Transaction simulation", "Transaction simulation before signing on Base."],
  "/exit-check": ["Exit liquidity check", "Exit liquidity check: can a wallet still sell its tokens?"],
  "/exit-guard": ["Token exit monitoring", "Token exit monitoring for a Base wallet."],
  "/lp-watch": ["Liquidity lock monitoring", "Liquidity monitoring for a Base token."],
  "/base/gas": ["Base gas price", "Base gas price and gas fees."],
  "/base/price": ["Base token price", "Base token price in USD by contract address."],
  "/base/balance": ["Wallet balance on Base", "Wallet balance on Base: ETH and ERC20 token balances."],
  "/base/tx": ["Base transaction status", "Base transaction status and receipt."],
  "/base/call": ["Read smart contract on Base", "Read a smart contract on Base (eth_call)."],
  "/evm/encode": ["Encode calldata", "Encode calldata from a function signature (ABI encode)."],
  "/evm/decode": ["Decode calldata", "Decode calldata (ABI decode)."],
  "/route/token-price": ["Token price", "Token price: crypto price in USD by symbol."],
  "/route/web-search": ["Web search", "Web search API: live search results as JSON."],
  "/route/web-extract": ["Web page to markdown", "Web page to markdown: web extract and scrape."],
  "/web/read": ["Read web page as markdown", "Read a web page as markdown: web reader and scraper."],
  "/web/json": ["Web page to JSON", "Web page to JSON: structured data extraction."],
  "/web/answer": ["Answer from web pages", "Answer a question from web pages, with quotes."],
  "/web/watch": ["Web page change monitoring", "Web page change monitoring."],
  "/citations/check": ["Citation check", "Citation check and quote verification."],
  "/prompt/check": ["Prompt injection check", "Prompt injection check for text or a page."],
  "/skill/check": ["Agent skill security check", "Agent skill security check (SKILL.md scan)."],
  "/package/check": ["npm and PyPI package check", "npm package check and PyPI package check: malware, vulnerabilities, typosquatting."],
  "/domain/check": ["Domain check, WHOIS and DNS", "Domain check: WHOIS age, DNS and mail records."],
  "/email/check": ["Email verification", "Email verification without contacting the mailbox."],
  "/company/contacts": ["Company contacts", "Company contacts from a website: business email and phone."],
  "/company/profile": ["Company profile", "Company profile and enrichment by domain."],
  "/jobs/search": ["Job search", "Job search across company career sites."],
  "/jobs/company": ["Company hiring signals", "Company hiring signals and open jobs."],
  "/sanctions/check": ["Wallet sanctions check", "Wallet sanctions check (OFAC) for an EVM address."],
  "/agent-check": ["Agent reputation check", "Agent reputation and x402 seller check."],
  "/quick/agent-check": ["x402 seller check", "x402 seller reputation check."],
  "/quick/find": ["x402 service search", "x402 service search across the Coinbase Bazaar."],
  "/x402-test": ["x402 payment test", "x402 payment test for a client."],
  "/verify-seller": ["x402 seller audit", "x402 seller audit with a real test purchase."],
  "/buy": ["Guaranteed x402 purchase", "Buy from any x402 seller with a delivery check."],
  "/notarize": ["Notarize a hash on Base", "Notarize a hash onchain: timestamp proof on Base."],
  "/fx": ["Currency exchange rates", "Currency exchange rates and conversion."],
  "/weather": ["Weather forecast", "Weather forecast and current weather by city."],
  "/geo": ["Geocoding and time zone", "Geocoding, reverse geocoding and time zone."],
  "/memory": ["Agent memory", "Agent memory: persistent key-value storage between sessions."],
  "/wake": ["Agent scheduler", "Agent scheduler: one wake-up call by webhook."],
  "/wake/repeat": ["Cron job for agents", "Cron job for agents: repeated webhooks."],
  "/watchdog": ["Agent uptime monitoring", "Agent uptime monitoring and heartbeat alerts."],
  "/act": ["Idempotency lock for agents", "Idempotency lock: prevents a duplicate payment or action."],
  "/home": ["Agent inbox and webhook", "Agent inbox, webhook address and to-do list."],
  "/market/report": ["x402 market report", "x402 market report: what agents buy."],
  "/trader-pass": ["Trading agent pass", "Trading agent pass: token safety and price checks."],
};
const yolu = (u) => { try { return new URL(u).pathname; } catch { return ""; } };
/** 402 cevabındaki kaynağa aranan adı ve ilk cümleyi koyar; 500 karakteri aşarsa sondaki cümleler atılır (facilitator uzun açıklamanın ödemesini reddeder). */
export function aramaAdi(k) {
  if (!k?.url) return k; const a = ARAMA_AD[yolu(k.url)]; let d = String(k.description || ""); if (a && !d.startsWith(a[1])) d = a[1] + " " + d;
  if (d.length > 500) { const s = d.slice(0, 500), i = s.lastIndexOf(". "); d = i > 200 ? s.slice(0, i + 1) : s.slice(0, 497) + "..."; }
  return { ...k, description: d, ...(a ? { serviceName: a[0] } : {}) };
}
