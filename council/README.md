# Model council

ChatGPT, Gemini, DeepSeek, Kimi and Qwen work on the same brief in three rounds:

1. **Proposal**: each model proposes one product (problem with evidence, gap, product, who pays, how to test it, risks).
2. **Critique**: each model reviews every proposal (anonymised): two strengths, two weaknesses, one improvement.
3. **Vote**: each model ranks the other proposals (never its own); a Borda count picks the winner.

Push a brief to `council/requests/<name>.md` on any branch; the `Council` GitHub Action writes
`council/results/<name>.md` on the same branch a few minutes later.

Keys (repository secrets, Settings → Secrets and variables → Actions):
- `OPENROUTER_API_KEY`: one key for all five vendors (openrouter.ai, sign in with Google).
- `GEMINI_API_KEY` (optional): Google AI Studio key, free tier; used for Gemini instead of OpenRouter.

OpenRouter no longer offers these vendors' models for free (December 2026), so `OPENROUTER_API_KEY` needs a small
credit balance: the newest cheap model of each vendor is used (prompt price at most `COUNCIL_MAX_PRICE`, default
$1 per million tokens) and one run costs a few cents. Gemini runs on the Google AI Studio free tier when
`GEMINI_API_KEY` is set (it falls through free models until one has quota). Members that fail are left out of the
critique and vote for that run, and the result file says so.
