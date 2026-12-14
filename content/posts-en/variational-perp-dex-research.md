---
title: "# In-Depth Comparative Research Report: Variational vs. Mainstream Perp DEXs"
date: "2026-11-19"
updated: "2026-11-19"
category: "research"
excerpt: "This report conducts a panoramic in-depth investigation of the on-chain perpetual contract (Perp DEX) protocol **Variational**, and systematically compares it horizontally with mainstream platforms such as **Hyperliquid, Lighter, Aster, and edgeX**."
tags:
  - "研究报告"
draft: false
---

On-chain perpetual contracts are the fastest-growing sector in the crypto industry in 2025–2026. In September 2026, on-chain platforms processed approximately $627 billion in futures trading volume, accounting for roughly 13.7% of global futures trading volume. As of November 18, the 42 tracked Perp DEXs had combined OI of approximately $10.48 billion (down 20% over 30 days, contracting in sync with the bear market), with 24-hour trading volume of $20.74 billion, equivalent to 29% of Binance Futures ($71.63 billion) on the same day.

![Image](https://pbs.twimg.com/media/HXdYHqqawAAZyxt?format=jpg&name=900x900)

The "one dominant player" in the competitive landscape is Hyperliquid: 55% OI share, 51% 24-hour trading volume share, and its BTC order book depth within ±0.1% of price ($42.5 million) has surpassed OKX ($34.2 million). Among the "multiple strong contenders," Aster (11% OI share) has questionable data transparency, while Variational (6.6%) is the fastest-rising new force over the past three months—on September 10 its 30-day trading volume was approximately $34 billion, and by mid-November it had reached approximately $66.4 billion, nearly doubling, with 24-hour trading volume ($2.29 billion) briefly surpassing Lighter to rise to second place in the industry.

The most important structural variable within the sector is the explosion of RWA perpetual contracts: total monthly RWA perpetual trading volume grew from $105.2 billion in January 2026 to $799.5 billion in August; of which the on-chain portion reached $147.5 billion in July, accounting for 19.6% of total on-chain perpetual volume, while TradeXYZ (a Hyperliquid HIP-3 deployer) and Variational together account for approximately 90% of on-chain RWA perpetuals. RWA perpetuals are precisely the main battlefield where Variational and Hyperliquid go head-to-head.

![Image](https://pbs.twimg.com/media/HXdYTi5bUAAhOTS?format=jpg&name=900x900)

Variational

Variational was founded in 2021, formerly the quantitative trading firm Variational Research, positioned as an "on-chain derivatives trading, clearing and settlement protocol," with its mainnet deployed on Arbitrum

[@variational\_lvs](https://x.com/@variational_lvs) (CEO) and [@edward\_yu\_var](https://x.com/@edward_yu_var) (co-founder) co-founded the quantitative hedge fund Qu Capital in 2017; after it was acquired by Digital Currency Group in 2019, they respectively served as VP of Engineering and VP of Quantitative Trading at Genesis Trading, and before departing the team had handled trading volumes in the hundreds of billions of dollars; engineering and quant members come from institutions such as Google, Meta, Virtu Financial, IMC, and Jane Street

Funding History

![mwn46acxn6am7nca.png](/uploads/mwn46acx-n6am7nca.png)

The "on-chain broker" model of RFQ + OLP

The fundamental difference between Variational and all mainstream Perp DEXs is that it does not operate a public order book. Users obtain prices through RFQ (Request for Quote), and the counterparty to all trades is the protocol's own market maker OLP (Omni Liquidity Provider). OLP's pricing engine aggregates CEX, DEX, and traditional financial data streams, hedges directional risk on external venues, and earns the bid-ask spread; the protocol currently takes approximately 20% of OLP's revenue

CEO Lucas Schuermann explicitly stated that Omni is a "broker-like model, not an exchange," benchmarking against Robinhood and Interactive Brokers rather than Hyperliquid—the logic being that on-chain liquidity lags far behind traditional venues such as CME, and rather than rebuilding an order book from scratch, it is better to "go directly to where liquidity is deepest"

Product Matrix and Operating Data

Variational's products have a "protocol + dual-layer application" structure.

Omni (retail side) offers perpetual contracts across 550+ markets, covering cryptocurrencies, individual stocks, gold and other commodities, and indices, with up to 50x leverage, permanently zero trading fees, with user costs embedded in the spread, spread discounts for higher-tier users, and a "loss rebate" reward mechanism with a 1–5% probability;

Pro (institutional side) is positioned as an automated clearing house, supporting customized options and non-standard OTC derivatives, with a trading API planned to launch with Series B funding.

Swaps, launched in September 2026, is the growth engine: the tool directly connects to the liquidity of traditional financial institutions, offering narrower spreads and more predictable holding costs; within two months of launch, cumulative trading volume exceeded $80 billion, driving the share of TradFi markets in the platform's daily trading volume up to over 50–60%

Summary of key operating data: cumulative trading volume of $475 billion+ (since the beginning of 2025), OI of $1.3 billion+, 100k+ accounts, 30-day trading volume of approximately $66.4 billion; on August 21 the company disclosed that TradFi markets had accumulated $500 million in OI and $14 billion in trading volume within 90 days of launch. In terms of quality metrics, a September snapshot by Castle Labs showed its daily turnover rate (trading volume/OI) at approximately 1.66x, between Hyperliquid (1.16x) and Lighter (2.87x)—significantly lower than the 7–9x commonly seen on points-farming-driven platforms, indicating a more "organic" trading structure

VAR Tokenomics and TGE Outlook

The TGE is scheduled for Q4 2026 (delayed from Q3, officially attributed to a "major strategic partnership that reshapes the development path"). The initial allocation is: genesis airdrop 32% (distributed pro rata by points, 100% unlocked at TGE, unclaimed portion burned), ecosystem reserve 18% (managed by the foundation), team and investors 50% (locked for 12 months, then linearly released over at least 3 years, with the team having an additional individual vesting plan); 100% of treasury revenue will be used to buy back and burn VAR

The points program launched on December 17, 2025 (including 3 million retroactive points), since then distributing 150,000 points per week and continuing until the TGE; external estimates put total points at approximately 11.3 million and still increasing; accounts must hold at least 1 point and sign the token terms to be eligible for the airdrop. The 32% fully unlocked airdrop proportion is comparable to Hyperliquid's 31% and higher than Lighter's approximately 25%, making it one of the most generous Perp DEX airdrop designs in history;

Competitor Comparison

![mwn479m72zinm6je.png](/uploads/mwn479m7-2zinm6je.png)

Summary

Model level: Hyperliquid proved that "building liquidity on-chain" is viable, while Variational proved that "aggregating existing liquidity on-chain" is viable; the essence of their competition is the replay on-chain of two classic Wall Street market structures, CLOB and RFQ, which will most likely coexist long-term, each dominating crypto-native assets and TradFi assets respectively.

Data level: Variational firmly holds the top of the second tier with a 6.6% OI share and approximately 8% 30-day trading volume share; its low 1.66x turnover rate and structure with TradFi accounting for over half give it the "highest trading volume quality" among all current challengers;

Valuation level: Based on the Series B valuation of $1.5 billion, VAR's "valuation/OI" multiple (approximately 2.2x) shows a clear discount versus peers that have already issued tokens (4.6–11x);

Market impact level: This bear-market financing confirms three trends—primary market capital is concentrating toward "financial pipelines with revenue"; the main battlefield of Perp DEX competition is shifting from crypto-native assets to RWA; and "top-tier institutions + real revenue + a clear TGE" has become the only financing formula for surviving the bear market.

This report is based on public information as of November 19, 2026, and is intended solely for general information and research reference, and does not constitute any investment
