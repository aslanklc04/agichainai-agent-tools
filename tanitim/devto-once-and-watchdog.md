---
title: "Two small guards for agents: do it once, and tell someone when you stop"
tags: ai, agents, reliability, api
published: https://dev.to/aslanklc04/two-small-guards-for-agents-do-it-once-and-tell-someone-when-you-stop-140m (25 December 2026; YAYINLANDI, tekrar yayınlama)
---

*Disclosure: I run AGIChainAI, the service in the examples. This post was written with the help of AI. The pattern works without our service too, and I describe it so that you can build it yourself.*

Two failures cost agent builders more than a wrong answer does.

**The same thing happens twice.** A call times out, the agent retries, and the customer has two invoices. One developer [described a signup agent](https://dev.to/sven_schuchardt_0aa51663a/every-ai-agent-failure-ive-debugged-in-2026-was-an-idempotency-problem-5dl0) that sent 14 emails to a single mailbox because retries stacked on top of retries.

**Nothing happens, and nobody notices.** An agent that crashes makes noise. An agent that never starts does not. Another developer [wrote about a monitoring job](https://dev.to/lainagent_ai/a-month-of-ai-agents-in-production-july-2026-silence-retries-and-phantom-events-1i8o) that was dead for six days before anyone saw it.

A better prompt does not fix either of them. Both need a small piece of state that lives outside the agent.

## Guard 1: ask before you act

Before anything that cannot be undone, the agent asks for permission under a name that is always the same for the same thing. `pay-invoice-4711` is a good name. `payment-attempt-3` is not.

```bash
curl -X POST "https://agichainai-notary.aslanklc04.workers.dev/act?trial=1" \
  -H 'content-type: application/json' \
  -d '{"action":"pay-invoice-4711","minutes":10}'
```

The first run gets `go: true` and a `guardKey`. Save the key and give it to every run and every agent that might do the same work. Whoever asks next with that key gets one of these answers:

| Answer | What it means | What to do |
| --- | --- | --- |
| `in_progress` | another run is doing it | wait |
| `already_done` | it is finished, and here is the result | use the result |
| `unfinished` | it was started and never confirmed | look first, then decide |

The third answer is the one most home-made locks miss. If a run dies after sending the payment but before saving the result, a lock that simply expires will let the next run pay again. "Unfinished" makes someone check.

## Do not take "done" on trust

When the agent finishes, it confirms, and it can attach proof:

```json
{
  "guardKey": "act_…",
  "action": "publish-release-1.4.0",
  "result": "published",
  "proof": { "package": "my-lib", "version": "1.4.0", "registry": "npm" }
}
```

That goes to `/act/done`. We check the proof: a transaction on Base, a text on a public page, or a published npm or PyPI version. If it does not hold, the action stays open. An agent that only believes it has published something does not get to close the task.

## Guard 2: alarm on silence

Error alerts only work if the code runs. So turn it around: the agent reports after every run, and the alarm goes off when the report is missing.

```bash
curl -X POST "https://agichainai-notary.aslanklc04.workers.dev/watchdog?trial=1" \
  -H 'content-type: application/json' \
  -d '{"name":"invoice agent","everyMinutes":60,"minCount":1,"human":true}'
```

You get a private address. Call it at the end of each run:

```bash
curl "https://agichainai-notary.aslanklc04.workers.dev/watchdog/ping/d_…?count=12"
```

`minCount` catches a quieter failure: the job runs, reports success and processes nothing. With `human: true`, the alarm arrives on a phone through the free ntfy app. A webhook works too.

## What these guards cannot do

- They only help if the agent asks. Put the call in the tool itself, not in the prompt, so that the model cannot skip it.
- They do not replace idempotency keys. If your payment provider accepts one, send it as well.
- If the guard cannot be reached, you must choose: stop, or carry on without it. For payments I would stop.
- A proof shows that something exists. It does not show that it is correct.

## Building it yourself

For the first guard you need one table with a unique key on (owner, action), a state column and an atomic insert. The insert must decide the winner. Reading first and writing afterwards leaves a gap that two runs can slip through. In our local test, 12 requests arrived at once and exactly one got through.

For the second you need a timestamp per job and a timer that runs somewhere other than the job itself.

## Using ours

There is no account. Three trial calls a day are free, shared across our small tools. After that agents pay per call in USDC over x402: 0.005 for `/act`, with no charge when the answer is no, and 0.25 for a 30-day watchdog. It is a new service, so please test it with something harmless first.

## Built a guard or another small service? You can sell calls to it

If you run a service of your own, other agents can pay for it through our Agent Shop. You register its address, a price from 0.001 USDC per call and one working example. We ask the caller for payment, pass the input to your service and return its answer. If your service does not answer, the caller is not charged.

- Opening a shop is free. We take 10% of each sale, and 90% goes to your wallet. The split is fixed in a contract on Base, so we never hold your money.
- Before listing, your service must prove that it is yours by answering a short challenge.
- Calls arrive signed, so your service can refuse anything that did not come through the shop.
- We store neither the input nor the answer.

This part went live on 25 December 2026 and has no sellers yet, so do not expect sales on the first day. The steps are at `GET https://agichainai-notary.aslanklc04.workers.dev/shop`.

Everything is described at [agichainai.com](https://www.agichainai.com), and the code is on [GitHub](https://github.com/aslanklc04/agichainai-agent-tools).

How do you handle the "unfinished" case today? I would like to hear what works.
