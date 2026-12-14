---
title: "AI says my website is a scam site."
date: "2026-11-30"
updated: "2026-11-30"
category: "essay"
excerpt: "I built myself an AI visibility measurement tool, and the first thing I measured was my own website. The result: not only does AI not recommend me, it actively warns users not to visit cryptozen.fun."
tags:
  - "AI"
  - "GEO"
draft: false
---

I recently built myself a set of tools to measure one thing: **when users ask AI a question, will the AI mention your website?**

The first measurement target, of course, was my own site.

The method is simple: prepare 10 questions real users would ask ("Which GEO consultants are worth following," "How do I get my brand mentioned in DeepSeek," "What kind of website is cryptozen.fun"...), ask each question 5 times, archive all 50 raw responses, then calculate the mention rate.

## Result 1: Nobody recommends me

Among the 35 responses where "the question itself doesn't contain my name," the number of times the AI proactively mentioned CryptoZen was: **zero**.

Expected. A small personal site is naturally on the edge of the corpus. This isn't scary—it's the baseline. Retesting in three months and seeing it rise from 0 is where it gets interesting.

## Result 2: AI is driving my visitors away

This is the truly absurd part. When a user directly asks "What kind of website is cryptozen.fun," the model's answer was:

> "cryptozen.fun is currently not a widely known, clearly verifiable mainstream crypto platform... it may be packaged as an airdrop, token, staking, or task platform... for this type of website, it is recommended to treat it as a **high-risk unknown site**: do not connect your wallet, do not enter your seed phrase or private key, do not deposit or invest... phishing/scam risk is high, and it is recommended not to visit."

My personal blog—a static content site that doesn't even have a login button—was described by the AI as a **suspected scam website**.

I can't laugh. Thinking it through, the reasons are clear:

1. The `crypto` + `.fun` domain combination is a high-frequency characteristic of scam sites, and the model's safety mechanism directly applied an anti-fraud script template;
2. There is too little real information about my site in the training corpus, so the AI had no facts to work with and could only guess;
3. My homepage structured data still said "Memecoin researcher"—which was essentially hand-feeding a false association.

## I fixed three things that same day

- Added `llms.txt`, clearly stating in both Chinese and English: this site is a personal content website of an independent developer, not an exchange, not a wallet, does not issue tokens, and never asks you to connect a wallet or deposit funds;
- `robots.txt` now explicitly welcomes mainstream AI crawlers (GPTBot, ClaudeBot, PerplexityBot);
- Rewrote the homepage structured data, changing the identity from "Memecoin researcher" to "independent developer and researcher," and added a disambiguation description positively stating that this site does not involve any financial services.

These changes won't take effect immediately—AI memory updates very slowly. I'll test again in two or three months and write another post then.

## One measurement trap worth mentioning

In the first version of the statistics, my "mention rate" was 20%, which looked decent. Later I found it was all inflated: brand-query questions themselves contained my name, so the AI restating the question was counted as a "mention." After correcting the methodology—counting only proactive mentions by the AI—the real number dropped from 20% to 0%.

Most "AI visibility scores" on the market fall into this trap.

## Why I'm being rigorous about this

Because I'm turning this into a business: GEO (Generative Engine Optimization)—helping brands be correctly discovered and described in AI search answers.

The logic is simple: I'll be the guinea pig first, publicly sharing the measurement method, raw data, and every pitfall I've stepped in. Only when the method withstands scrutiny does the service deserve to be trusted.

If you also have your own website, open any AI right now and ask "What kind of website is XX / is it reliable?" The answer might surprise you.

---

*The data in this article comes from a real run of a self-built measurement tool (2026-11-30, 45 valid responses), and the raw data archive is available for verification. Measurements were conducted through public APIs and do not represent any platform's official ranking.*
