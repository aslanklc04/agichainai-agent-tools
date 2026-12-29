# public-apis "Jobs" bölümü + publicapi.dev (HAZIR, gönderilmedi — onay gerekir)

Kurallar (CONTRIBUTING.md): tek PR'da tek API, başlık "Add AGIChainAI Jobs API" değil "Add AGIChainAI Jobs"; ad TLD ya da "API" ile bitmez; alfabetik sıra; açıklama ≤100 karakter; "en az ücretsiz katman"; pazarlama dili reddedilir. Göndermeden önce eski PR/issue'larda tekrar ara.

## public-apis satırı (Jobs bölümü, alfabetik yerine)
| [AGIChainAI Jobs](https://agichainai.com/platform/) | Search ~200k job posts from company career pages, daily; free match count, $0.005/search | No | Yes | Unknown | |

Not: Auth "No" doğru (anahtar yok; ücretsiz katman = /jobs/check eşleşme sayısı (100/gün/IP); arama x402 ile çağrı başı 0,005 $, eşleşme yoksa ücret yok. "Ücretsiz katman" şartını bu karşılıyor mu tartışmalı; reddedilebilir). CORS'u göndermeden önce canlıda ölç; Unknown bırakmak kurala uygun.

## PR açıklaması
Adds AGIChainAI Jobs to the Jobs section. It returns job posts gathered daily from public company career pages. No sign-up or key. Free: match counts via /jobs/check (100/day). A search costs $0.005, paid per call over x402 (USDC), with no charge when nothing matches. Docs: https://agichainai.com/platform/ (OpenAPI at /openapi.json). Submitted by the operator.

## publicapi.dev/submit formu
Name: AGIChainAI Jobs
URL: https://agichainai.com/platform/
Category: Jobs
Description: Search about 200,000 job posts collected daily from public company career pages. Sources: Greenhouse, Ashby, SmartRecruiters, Recruitee. No key. Free match count (/jobs/check); $0.005 per search over x402 (USDC on Base), no charge when nothing matches. Also company job lists ($0.01) and company profiles ($0.02). Submitted by the operator.
