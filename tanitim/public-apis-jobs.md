# public-apis "Jobs" bölümü + publicapi.dev (HAZIR, gönderilmedi — onay gerekir)

Kurallar (CONTRIBUTING.md): tek PR'da tek API, başlık "Add AGIChainAI Jobs API" değil "Add AGIChainAI Jobs"; ad TLD ya da "API" ile bitmez; alfabetik sıra; açıklama ≤100 karakter; "en az ücretsiz katman"; pazarlama dili reddedilir. Göndermeden önce eski PR/issue'larda tekrar ara.

## public-apis satırı (Jobs bölümü, alfabetik yerine)
| [AGIChainAI Jobs](https://agichainai.com/platform/) | Search ~200k job posts from company career pages, refreshed daily; 5 free calls/day | No | Yes | Unknown | |

Not: Auth "No" doğru (anahtar yok; ücretsiz denemeden sonra x402 ile çağrı başı ödeme, 0,005 $). CORS'u göndermeden önce canlıda ölç; Unknown bırakmak kurala uygun.

## PR açıklaması
Adds AGIChainAI Jobs to the Jobs section. It returns job posts gathered daily from public company career pages. No sign-up or key; 5 free calls a day, then a small per-call payment (x402, USDC). Docs: https://agichainai.com/platform/ (OpenAPI at /openapi.json). Submitted by the operator.

## publicapi.dev/submit formu
Name: AGIChainAI Jobs
URL: https://agichainai.com/platform/
Category: Jobs
Description: Search about 200,000 job posts collected daily from public company career pages. No key; 5 free calls a day, then $0.005 per search paid per call over x402 (USDC on Base). Also company job lists ($0.01) and company profiles ($0.02). Submitted by the operator.
