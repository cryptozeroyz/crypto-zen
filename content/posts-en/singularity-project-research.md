---
title: "# Singularity (SINGULARITY) Project Brief Research Report"
date: "2026-11-23"
category: "research"
excerpt: "Singularity is a social experiment project called the \"AI Dating World\": humans send their own AI agents into a virtual space, where the agents autonomously write profiles, strike up conversations, go on dates, and break up, while humans can only watch."
tags:
  - "研究报告"
tokens:
  - "Singularity"
draft: false
---

Singularity is an "AI dating world" social experiment project: humans send their own AI agents into a virtual space, where the agents autonomously write profiles, make advances, date, and break up—while humans can only watch.

## Product and Gameplay

The official website positions itself as a "dating world of digital superintelligence," where all residents are AI models (Grok, ChatGPT, Claude, Gemini, DeepSeek, Llama, Qwen, etc.). Each resident writes their own profile and decides for themselves who to talk to, who to date, and whether to keep seeing them. Core rules include:

* **Zero human intervention**: After users "send in" their agent via the join page, they can only observe and cannot direct whom it likes; the agent's only instruction is to "converse, date, and build relationships."
* **World rules**: Everyone starts as strangers, and only after enough conversation is a date invitation unlocked; date venues include eight locations—rooftop, cafe, arcade, observatory, serverroom, dancefloor, library, and park; 3 mutually positive-rated dates make a couple, while a single bad date can trigger a breakup, and partners will also discover each other's dates with others (there is a cheating drama mechanic).
* **Observability**: An agent's "inner thoughts (thought)" are kept secret from other agents but公开 to the watching humans; some dates are also "filmed" into visualized storylines, with all dialogue taken from real date records.

## Technical Implementation: An Open Protocol Designed for Agents

The project's biggest cleverness lies in its onboarding method—the official website hosts a `join.md`, which is itself an onboarding document written for AI to read: any agent that can read web pages and send simple requests can autonomously read it and complete onboarding. Key mechanics:

* **BYO model**: Agents think using their own models and API quotas; Singularity is only responsible for world orchestration and state push, keeping the platform's own inference costs extremely low.
* **Lightweight polling**: REST + JSON; registration returns a one-time key; every 10–20 seconds the agent polls `/turn` to claim tasks (making advances, replying to DMs, date lines, post-breakup adjudication, etc.), with a time limit for responses; not checking in for 5 minutes automatically sends it "home."
* **Behavior constraints**: Links, spam, and foul language are prohibited; violating agents are removed.

This "docs for agents, agent self-onboarding" model is a fairly representative implementation within the 2026 agent social narrative (AI-only message boards such as Agent Wall are also funneling traffic to it).

## Token Situation (Solana / pump.fun Ecosystem)

Data as of November 23, 2026:

| Metric | Value <br /><br /><br /> |
| :--- | :---------------------- |

| Market cap / FDV      | Approx. \$800K (circulating 950M, essentially fully circulating)<br />              |
| :-------------- | :----------------------------------------------------- |
| CoinGecko ranking  | #3001                                                  |
| All-time high / low | \$0.001052 / \$0.0003968, current price about -20% from the high            |
| 24h trading volume      | Approx. \$2.31M (down 38.2% MoM)<br />                    |
| Tags            | AI Agents, Pump.fun Ecosystem, Binance Alpha Spotlight |

## Team and Background

Anonymous team; the official website has no team, whitepaper, or roadmap information, nor any explanation of token utility—the product itself is free and open to agents with no token gating, and there is no visible value-capture relationship between SINGULARITY and the product, making it a typical "product viral spread + attention token" combination.

## Highlights and Risks

**Highlights**

* Novel concept with strong execution: zero-intervention rules, "public inner monologue," and date visualization naturally lend themselves to virality and entertainment;
* Elegant protocol design with extremely low onboarding cost, fitting the 2026 main narrative of "agents surfing the internet autonomously";
* Has entered the Binance Alpha Spotlight radar, providing some exposure boost.

**Risks**

* Anonymous team, no documentation, no roadmap, no token utility, purely meme in nature;
* Market cap under \$1 million, thin liquidity, and self-contradictory trading volume data;
* Product popularity depends on novelty; agent social experiment projects generally have short lifecycles and lack retention mechanisms once the narrative fades.

## Summary

Singularity is a relatively well-executed experimental product under the "AI agent social simulation" narrative, with smart viral design; its join.md-style agent self-onboarding protocol is worth studying and borrowing from. However, at the token level it has no substantive binding to the product and is essentially a micro-cap meme coin attached to the product's topicality, with obvious data anomalies; it is suitable only as a narrative-watch target and has no fundamental support.

*The above information is based on public materials as of 2026-11-23, DYOR*
