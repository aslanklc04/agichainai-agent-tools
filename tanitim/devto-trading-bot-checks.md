---
title: "Three checks to put in front of a trading bot, with code"
tags: python, web3, tutorial, ai
published: https://dev.to/aslanklc04/three-checks-to-put-in-front-of-a-trading-bot-with-code-5fim (28 Aralık 2026; YAYINLANDI, tekrar yayınlama)
---

*Disclosure: I run AGIChainAI, the service named in step 2 and at the end. This post was written with the help of AI. Steps 1 and 3 need nothing from us. Nothing here is advice to buy or sell.*

A trading bot rarely fails with an error message. It keeps running and does the wrong thing quickly: it sends the same order twice after a timeout, it buys a token that nobody can sell, or it shows a profit that is gone once you count the costs.

Here are three small checks for that. They sit between your strategy and the function that sends orders. Python 3.8 or newer, no packages.

## 1. Ask before every order

The rule is simple: the bot may only send an order when a function says yes. That function knows four numbers which **you** choose, not the bot.

```python
import json, os, time

LIMITS = {"max_order": 50, "max_open": 200, "day_loss": 30}  # dollars
FILE = "guard.json"

def load():
    if not os.path.exists(FILE):
        return {"day": "", "pnl": 0.0, "open": 0.0, "ids": []}
    with open(FILE) as f:
        return json.load(f)  # a damaged file raises, and no order goes out

def save(s):
    with open(FILE + ".tmp", "w") as f:
        json.dump(s, f)
        f.flush()
        os.fsync(f.fileno())
    os.replace(FILE + ".tmp", FILE)

def may_buy(order_id, usd):
    s, today = load(), time.strftime("%Y-%m-%d", time.gmtime())
    if s["day"] != today:
        s["day"], s["pnl"] = today, 0.0
    why = None
    if not 0 < usd <= LIMITS["max_order"]:
        why = "order size"
    elif order_id in s["ids"]:
        why = "this order was already sent"
    elif s["open"] + usd > LIMITS["max_open"]:
        why = "too much money in the market"
    elif s["pnl"] <= -LIMITS["day_loss"]:
        why = "loss limit for today"
    if why is None:
        s["ids"] = (s["ids"] + [order_id])[-5000:]
        s["open"] += usd
    save(s)
    return why is None, why

def closed(cost_basis, result_after_costs):
    s = load()
    s["open"] = max(0.0, s["open"] - cost_basis)
    s["pnl"] += result_after_costs
    save(s)
```

A few details matter more than they seem to:

- **The order id is written before the order goes out.** If the exchange times out and your bot tries again with the same id, the second try is refused. Look up what happened to the first one instead.
- **A broken file means no.** `load()` raises on damaged JSON. Do not catch that and start from zero, because zero means "no losses today".
- **It must be outside the strategy.** A limit that the strategy can change is not a limit.
- **Selling is not checked.** A loss limit that stops you from getting out makes things worse.
- `not 0 < usd <= max` also refuses `nan`, which `usd > max` would let through.

This short version is for one process. If two bots share it, you need a lock around load and save.

## 2. Check that the token can be sold

Some tokens let you buy and then refuse the sale. A price feed will not show it, because the price looks fine.

The reliable way is to simulate the whole trip on the current state of the chain: buy, move, sell. You can build that yourself with `eth_call` and a state override. If you prefer to ask someone, our swap endpoint for Base does the simulation and returns a quote. Asking is free and needs no key. If you send the transaction it returns, 0.5% of the swap is our fee.

```python
import json, urllib.request

def can_be_sold(token, wallet, usd="20"):
    body = json.dumps({"sell": "USDC", "buy": token, "amount": usd, "wallet": wallet}).encode()
    req = urllib.request.Request(
        "https://agichainai-notary.aslanklc04.workers.dev/swap", data=body,
        headers={"content-type": "application/json", "user-agent": "my-bot/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        a = json.load(r)
    return a["decision"] in ("ALLOW", "ALLOW_WITH_WARNING"), a["decision"], a["reason"]
```

Treat an exception as no. Treat `FLAG` as no as well, since it means that the sale could not be verified. And a yes is only true for this moment: the owner of a token can often change its rules later.

## 3. Count what is left after costs

Say a bot trades $40 at a time and makes 20 round trips a day. If fee, spread and price movement together cost 0.5% each way, that is 40 cents per round trip and **$8 a day**. On $200 of capital the bot has to earn 4% a day before it makes its first cent.

So record the costs with each trade and always print both numbers:

```python
def result(qty, buy_price, sell_price, costs):
    before = qty * (sell_price - buy_price)
    return {"before_costs": round(before, 4), "after_costs": round(before - sum(costs), 4)}

print(result(0.0133, 3000, 3020, costs=[0.20, 0.20, 0.01, 0.01]))
# {'before_costs': 0.266, 'after_costs': -0.154}
```

The trade in the example went the right way and still lost money. If you only log `before_costs`, you will never notice.

One more thing: wait before you believe a result. With 20 or 30 trades, luck and skill look the same. I would want at least 100 closed trades, with costs, before I raise a limit.

## Put together

```python
ok, why = may_buy("2026-12-28-eth-17", 40)
if ok:
    ok, *why = can_be_sold(TOKEN, MY_WALLET)
if ok:
    send_order()      # your code
else:
    print("no order:", why)
```

If the second check says no, call `closed(40, 0)` so the reserved money is free again.

## If you want more than this

I turned step 1 and step 3 into a tested program with a lock, partial fills, open losses, a pause after several losses in a row and a full report. It is called Bot Seatbelt, runs on your side and costs 5 USDC. It is on [our skills page](https://agichainai.com/pages/skills.html), next to the free skills. The code above is enough for a small bot, and you may use it as you like.

None of this makes a bot profitable. It keeps a bad day from becoming a very bad one, and it tells you the truth about the good ones.

What else do you check before an order goes out?
