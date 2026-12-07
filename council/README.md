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

By default the newest free (`:free`) model of each vendor is used, so no OpenRouter credit is needed
(free models have daily limits; one council run is ~15 calls). Set the repository variable `COUNCIL_PAID=1`
to use the newest paid model under `COUNCIL_MAX_PRICE` (default $4 per million prompt tokens). A run is about 15 short calls. Model output is unverified until checked against sources.
