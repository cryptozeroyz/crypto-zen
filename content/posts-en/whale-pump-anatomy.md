---
title: "On-chain data doesn't lie: an anatomy of a whale pump"
date: "2026-10-26"
category: "essay"
excerpt: "Last week, I witnessed a textbook-level pump: within three hours, the market cap surged from $3 million to $60 million. Afterward, I reviewed the entire process using on-chain data, and it was more planned than most people imagine. This article documents the review methods and several warning signals worth noting."
tags:
  - "链上分析"
  - "数据"
draft: false
---

Last Wednesday at dawn, an obscure meme coin surged from a $3 million market cap to $60 million in three hours, then crashed back to $8 million within two hours. Social platforms were flooded with wails of despair—some posted screenshots of hundredfold gains, but more posted their positions stuck at the top.

Afterward, I spent an entire afternoon thoroughly reviewing the on-chain traces of this pump. Let me state the conclusion upfront: **This was not a retail frenzy—it was a meticulously orchestrated harvest.**

## Step One: Finding the Main Wallets

Forty-eight hours before the pump began, obvious accumulation traces had already appeared on-chain. Using a block explorer (such as Arkham or Nansen) to filter transactions above $50,000, you would see that within the same block height, a dozen newly created wallets each bought in within minutes:

```bash
# Example approach: filter large buy orders, aggregate by time to observe concentration
# In practice, just use Dune SQL or Arkham's visualization dashboard
SELECT buyer, SUM(amount_usd) AS total
FROM swaps
WHERE token = 'TARGET_TOKEN'
  AND block_time > NOW() - INTERVAL '2' DAY
GROUP BY buyer
ORDER BY total DESC
LIMIT 50;
```

These wallets share two common traits: **all newly created, all funded from the same mixer exit**. This pattern almost certainly means one thing—they are sock puppets of the same person (or team).

## Step Two: The Performance During the Pump

After accumulation was complete, the real show began. Three details are worth noting:

- **Timing chosen at dawn**: liquidity is thinnest and depth shallowest, so the same capital can move the price the most;
- **Buying rhythm was pulse-like**: a dense wave of market orders every dozen minutes or so, creating the illusion that "someone is grabbing chips," luring copy-trading bots in;
- **Synchronized social media hype**: within 10 minutes of the pump starting, at least 20 KOL accounts posted the same set of copy. I checked the tweet history of five of them—all had pivoted to this coin within the past month. They didn't even bother changing the script.

## Step Three: Distribution Was Faster Than the Pump

This is the most disheartening part. The pump deployed roughly $1.8 million in capital, while distribution recovered over $9 million. The method was classic: **when the pump paused and the price consolidated at highs, the sock puppet wallets continuously distributed through dispersed small sell orders**—each one small enough not to trigger order book anomalies, but the total volume was staggering.

By the time retail investors reacted, the chips had already changed hands. Those left holding "caught" something that cost others $3 million at a $60 million market cap.

## What We Can Learn

I'm not trying to tell you "don't touch meme coins"—that would be useless; I'm in this market myself. What I want to share are three practical self-protection rules:

1. **When you see a coin suddenly pumping, check chip concentration first** before deciding whether to chase. If the top 10 wallets hold more than 50% of circulating supply, blacklist it immediately;
2. **Beware of "dawn pumps."** This isn't time discrimination—it's that the liquidity structure at dawn naturally makes it the manipulator's home turf;
3. **Maintain instinctive skepticism toward synchronized KOL promotions.** Genuine early alpha rarely appears in neat formations.

> On-chain data never lies; it just quietly records everything. What lies is the chart, and the people behind it.

The core of DYOR has never been "read more articles"—it's **learning to look at data directly**. The tools are all free; what's missing is patience.
