# Educational Threads

> Multi-tweet threads explaining concepts. Each thread is reusable — edit the angle, drop a fresh hook, ship.

---

## Thread 1 — "How sniper bots actually win"

### 1/
```
sniper bots don't win because they have better trading logic.

they win because they see the alpha first.

a thread on why data latency matters more than your
filters 🧵
```

### 2/
```
the timeline:

1. KOL tweets a contract
2. people read it
3. people copy it
4. people open dexscreener
5. people decide
6. people swap

steps 2-5 take about 8-15 seconds for a human.
the candle is gone in 3.
```

### 3/
```
sniper bots collapse steps 2-5 to under 1 second.

but they can only react to the data they're getting.

if your bot is polling X every 30s, you're losing
to the bot polling every 5s.

if it's polling at all, you're losing to the bot
that's streaming.
```

### 4/
```
the right architecture is:

X event happens → push to your bot → bot decides → trade

no polling. no "did the data change?" loop. just push.

WebSocket streams from a service that's already
on the firehose.
```

### 5/
```
the part most teams underestimate:

contract detection.

it's not "find a 0x address" — that misses pump.fun
links, dexscreener URLs, base58 solana, and JPEGs.

every miss is a missed runner.
```

### 6/
```
SentinelCT is built for exactly this.

WebSocket stream → seconds latency.
Auto contract detection → SOL/ETH/Base/BSC + URLs + OCR.
DexScreener enrichment → MC and liquidity inline.

10K credits free. → sentinel-ct.fun
```

---

## Thread 2 — "Why CAs are pasted as JPEGs and what to do about it"

### 1/
```
ever notice how some KOLs paste contract addresses as
screenshots instead of text?

it's not random. it's anti-bot.

🧵
```

### 2/
```
the logic:

text-only bots read tweet content. they parse for 0x and
solana base58. find a CA, fire the trade.

if you paste the CA inside an image, the text-only
parsers miss it. retail traders see it. bots don't.

(at least, that's the theory.)
```

### 3/
```
in practice, the JPEG-CA trick is over.

OCR is cheap. fast. accurate. running it on every
tweet image with a crypto-keyword in the text is
trivial.

if your data pipeline doesn't OCR images in 2026,
you're missing trades for no reason.
```

### 4/
```
SentinelCT OCRs every tweet image where a contract
might be hiding, runs the same detection regex on
the extracted text, and surfaces any address found.

then enriches it with DexScreener, same as a text CA.

the JPEG trick is dead. the API just reads it.
```

### 5/
```
this matters more than it sounds:

a non-trivial fraction of CT alpha is now image-pasted.
some of the best snipers do it deliberately to filter
out lazy text-only parsers.

if you're running a bot, OCR isn't a nice-to-have.
it's table stakes.

→ sentinel-ct.fun
```

---

## Thread 3 — "What 'real-time' actually means in a Twitter API"

### 1/
```
"real-time" is the most overloaded word in data APIs.

let's break down what it actually has to mean if you're
building a sniper bot.

🧵
```

### 2/
```
level 1 — polling.

your code calls the API every X seconds. for X=30,
you're up to 30 seconds late on every tweet.

this is "real-time" only in the loosest sense.
it's a refresh loop with a sticker on it.
```

### 3/
```
level 2 — fast polling.

X=5. better, but you're still spending 80% of your
rate limit on empty calls. and you're still 5 seconds
late on average.

at 5s you've already missed the first candle on most
sub-100k MC launches.
```

### 4/
```
level 3 — streaming push.

you open a WebSocket. the server pushes new tweets to
you the second they hit the source.

zero polling. seconds-of-latency end-to-end.
your bot reacts as fast as the network round-trip.

this is what real-time is supposed to mean.
```

### 5/
```
SentinelCT runs at level 3.

ws = new WebSocket('wss://sentinel-ct.fun/v1/stream', {
  headers: { 'x-api-key': KEY }
});
ws.send({ action: 'subscribe', accounts: [...] });

every event arrives within seconds, already enriched
with contracts and DexScreener data.

→ sentinel-ct.fun
```

---

## Thread 4 — "Building a TG signal group: full stack"

### 1/
```
how to run a paid TG signal group with twitter intel,
in 2026, at the lowest tooling cost on the market.

🧵 the full stack
```

### 2/
```
step 1 — pick your KOLs.

20-50 accounts you actually want to surface to members.
mix of well-known names and "found gems" they don't
already follow.

write down the list. you'll need it.
```

### 3/
```
step 2 — create your own bot in BotFather.

talk to @BotFather → /newbot → name + username → token.

this is the bot your members see. branding matters.
pick a clean name and avatar.
```

### 4/
```
step 3 — connect it to @sentinelCT_bot.

start @sentinelCT_bot → settings → "connect my bot" →
paste your token.

now SentinelCT will send alerts FROM your bot to
wherever your bot is added.
```

### 5/
```
step 4 — add your bot to the signal group as admin.

then run /link from inside the group while logged in
as the @sentinelCT_bot user.

alerts now arrive in the group, branded as YOU,
in real time.
```

### 6/
```
step 5 — pick a plan.

🚀 Starter — 25 KOLs — $15/mo
🎯 Hunter — 75 KOLs — $45/mo
🌟 Alpha — 200 KOLs — $99/mo
🐋 Whale — 500 KOLs — $199/mo

start with Hunter. it's the sweet spot for most
signal groups.
```

### 7/
```
that's it.

no infra to run, no per-seat licensing, no annual contract.
just a curated KOL list, your own branded bot, and
SentinelCT pushing alerts within seconds.

3-4x cheaper than the alpha-routing bots most groups pay for.

🤖 @sentinelCT_bot
🌐 sentinel-ct.fun
```

---

## Thread 5 — "What contract detection actually catches" (technical, dev voice)

### 1/
```
"contract detection" sounds simple — find addresses in
text — but the long tail eats most off-the-shelf
implementations.

here's what SentinelCT actually parses, in a thread.
```

### 2/
```
1. Raw text addresses

• EVM: /0x[a-fA-F0-9]{40}/ — easy
• Solana: base58, 32-44 chars — much harder

solana base58 collides with normal english words and
twitter handles. naive regex returns false positives.
we run a heuristic + word-list filter on top.
```

### 3/
```
2. Addresses inside crypto URLs

pump.fun/coin/<addr>
dexscreener.com/<chain>/<addr>
gmgn.ai/<chain>/token/<addr>
birdeye.so/token/<addr>?chain=<chain>
raydium.io/swap/?inputMint=<addr>
defined.fi/<chain>/<addr>
etherscan.io / bscscan / basescan / solscan / arbiscan
jup.ag

each pattern → chain inference → unified contract object.
```

### 4/
```
3. Addresses inside images

OCR every tweet image (when the tweet has a crypto
keyword in the text). run the same detection pipeline
on the extracted text. surface any contract found
as a follow-up alert with `source: ocr`.

this catches the "paste CA as JPEG" trick.
```

### 5/
```
4. Enrichment

every detected contract → DexScreener lookup →
attach name, symbol, price, market cap, liquidity,
chain.

cached, rate-limited, falls back gracefully on
unknown tokens.

by the time the tweet hits your handler, it's all
already there.
```

### 6/
```
the result:

a single field on the tweet — `crypto.contracts[]` —
that contains every contract from every source, with
trading data attached, ready to drive logic.

stop building this from scratch.

→ sentinel-ct.fun/docs
```
