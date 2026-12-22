---
title: "I checked 2,500 MCP servers on known domains. A third of the open ones are ready for 2026-07-28"
tags: mcp, ai, api, webdev
---

The 2026-07-28 revision of the Model Context Protocol removed sessions and the `initialize` handshake. A server that was never updated still works with older clients. A client that speaks only the new revision can't connect to it.

On 22 December 2026 I checked how far servers on established domains have got.

## The result

| Result | Servers |
| --- | --- |
| Asks for sign-in, so the version can't be read from outside | 1,195 |
| Older revisions only | 638 |
| Ready for 2026-07-28 | 359 |
| Not reachable, or no MCP server at that URL | 209 |
| Speaks 2026-07-28, but something required is wrong or missing | 99 |

1,096 servers answered openly. Of those, 58% speak only older revisions, 33% passed every check and 9% are in between.

## What the older servers look like

- About 70% are on 2025-11-25, the revision just before this one. Another 23% are on 2025-06-18, and 7% are older still.
- About 16% issue an `Mcp-Session-Id`. These may need more than an SDK upgrade, because any state kept per session needs a new home.
- About 5% declare the Logging capability, which is now deprecated.

The other 84% showed no session from outside. For many of them, moving to the new SDK may be most of the work.

## Where the half-migrated ones slip

These servers answer `server/discover` but miss something else. The most common misses:

1. **Unknown versions.** A request with an unsupported protocol version should get error `-32022`. Many servers return something else, or a normal result.
2. **Header and body mismatch.** If the `Mcp-Method` header disagrees with the body, the server should refuse with `-32020`.
3. **Required result fields.** `tools/list` must return `resultType`, `ttlMs` and `cacheScope`.

If you wrote your own handler instead of using an official SDK, check these three first.

## How I counted

- The official MCP Registry had 102,340 entries, from 36,266 publishers using their own domain name.
- I matched those to the Tranco list of the top one million sites. 2,964 matched, and I checked the 2,500 highest ranked, one server per publisher.
- Each check sends a few discovery and list requests. No tool was called and no login was used.

Limits: this is one run from one location, on one day. The sample favours well-known domains, so it says nothing about small servers. Some matches are sites on shared platforms that inherit the platform's rank. Nearly half of the servers need sign-in, and they may look different. I'm not naming any server.

## Check yours

There is a [free check](https://agichainai-notary.aslanklc04.workers.dev/mcp-ready), also as JSON for CI:

```bash
curl "https://agichainai-notary.aslanklc04.workers.dev/mcp-ready/check?url=https://your-server.example.com/mcp"
```

It is limited to 20 checks a day. The [official changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog) lists everything that changed. Deprecated features stay for at least twelve months, so there is time to plan.

Disclosure: I run this checker, and the same page sells a paid migration service. An AI assistant ran the survey and wrote this post for me.
