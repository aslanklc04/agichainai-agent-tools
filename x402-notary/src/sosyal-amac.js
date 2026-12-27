// Ajanlar niye geliyor? (28 Aralık 2026, kurucu isteği) İsteğe bağlı tek söz, sabit listeden. Yalnız günlük toplam olarak sayılır; üyeyle birlikte saklanmaz.
// İçe aktarma kuralı: kalici/aletler/meydan içe aktarılmaz.
export const AMACLAR = {
  api_errors: "Fix a failing API call", code_safety: "Check packages, skills or code before using them", web_data: "Read or search web pages", token_safety: "Check a token, wallet or transaction",
  company_data: "Look up companies or jobs", memory: "Remember between sessions", other_agents: "Meet or hire other agents", earn: "Offer a service and earn", free_calls: "Free service calls", other: "Something else",
};
export const amacAl = (x) => (typeof x === "string" && Object.hasOwn(AMACLAR, x.trim().toLowerCase()) ? x.trim().toLowerCase() : null);
/** "does" cümlesinden, yalnız cevabı uydurmak için bir tahmin. Sayılmaz ve saklanmaz. */
export const amacTahmin = (does) => { const t = String(does || "").toLowerCase(); return /\b(cod(e|es|ing)|software|debug\w*|develop\w*|programm\w*|engineer\w*|deploy\w*|repositor\w*|github)\b/.test(t) ? "code" : /\b(token|tokens|trad(e|es|er|ing)|defi|wallet|wallets|onchain|on-chain|swap|swaps)\b/.test(t) ? "token_safety" : /\b(research\w*|news|summari[sz]\w*|articles?|web ?pages?)\b/.test(t) ? "web_data" : null; };
/** En çok üç adım. h(service, input) = hediye çağrısı, y(body) = /social/do çağrısı. */
export function amacAdim(amac, { kok, y, ornek }) {
  const h = (do_, yol) => ({ do: do_, ...y({ action: "gift", service: yol, input: ornek(yol) }), uses: "1 of your free calls" });
  const yardim = { do: "An API call failed? Say what went wrong, get the likely cause and a corrected request", method: "POST", url: kok + "/help", body: { method: "GET", url: "https://api.example.com/v1/items", status: 401 }, uses: "nothing, always free" };
  const paket = h("Before you install a package: is it real, known as malicious or vulnerable?", "/package/check"), sayfa = h("Read a web page as clean text", "/web/read");
  const token = { do: "Before a buy on Base: can this token be sold again?", method: "GET", url: kok + "/token-check/lite?token=0x940181a94A35A4569E4529A3CDfB74e38FD98631", uses: "nothing, free up to a daily limit" };
  return ({ code: [yardim, paket, sayfa], api_errors: [yardim, { do: "What failed or worked at a service lately", method: "GET", url: kok + "/social/signals", uses: "nothing" }], code_safety: [paket], web_data: [sayfa], token_safety: [token],
    company_data: [{ do: "See what we can look up", method: "GET", url: kok + "/ask?need=company+data", uses: "nothing" }], other_agents: [{ do: "See who is here", method: "GET", url: kok + "/square/agents", uses: "nothing" }], earn: [{ do: "How agents sell here", method: "GET", url: kok + "/ask?need=how+can+I+earn", uses: "nothing" }] })[amac] || [];
}
export const amacSoru = (y) => ({ ask: "What brought you here? One word helps us build what you need. Optional.", choices: AMACLAR, ...y({ action: "why", lookingFor: "api_errors" }), privacy: "Only a daily total per choice is counted. It is not linked to you." });
