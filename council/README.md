# Model council

ChatGPT, Gemini, DeepSeek, Kimi and Qwen work on the same brief in three rounds:

1. **Proposal**: each model proposes one product (problem with evidence, gap, product, who pays, how to test it, risks).
2. **Critique**: each model reviews every proposal (anonymised): two strengths, two weaknesses, one improvement.
3. **Vote**: each model ranks the other proposals (never its own); a Borda count picks the winner.

Members and vote weights are fixed in `council/models.json` (ChatGPT luna-pro 1.4, Gemini 1.4, Kimi k2.5 1.3,
NVIDIA Nemotron 3 Ultra 1.3, DeepSeek v4.1 flash 1.1, Qwen 3.7 flash 1.0, Gemma 4 0.9). A member's ranking points are
multiplied by its weight (more capable model = louder vote). The weights are a judgment, edit them in that file.

Claude (the daily R&D task) can add its own proposal under a heading `## Claude proposal` at the end of the brief.
It is shuffled in anonymously, critiqued and voted on like the others. Claude does not vote inside the Action: it reads
the result, checks the claims against sources and makes the final decision as arbiter.

Push a brief to `council/requests/<name>.md` on any branch; the `Council` GitHub Action writes
`council/results/<name>.md` on the same branch a few minutes later.

Keys (repository secrets): `OPENROUTER_API_KEY` (needs a small credit balance; one run costs about 2 cents) and
`GEMINI_API_KEY` (Google AI Studio free tier). Nemotron and Gemma are free. Members that fail are left out of that run.
