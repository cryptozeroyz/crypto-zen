---
title: "A Brief Study of Iceberg (ICE)"
date: "2026-12-02"
category: "research"
excerpt: "Iceberg is not a DEX, nor a real fund custody protocol, but rather a crypto proprietary trading platform built on a \"simulated trading account + on-chain USDC payout pool.\" Its main differentiation lies in the on-chain verifiability of payout funds and transfer records, rather than the trading model itself. The product is worth tracking, but the ICE token remains an early-stage, high-risk asset lacking clear rights support."
tags:
  - "研究报告"
tokens:
  - "ICE"
draft: false
---

**Iceberg is not a DEX, nor a real custodial fund protocol, but a crypto proprietary trading platform built on a "simulated trading account + on-chain USDC payout pool."** Its main differentiation is that payout funds and transfer records can be verified on-chain, rather than the trading model itself. The product is worth tracking, but the ICE token remains an **early-stage, high-risk asset lacking clear rights support**.

### 1. Product and Business Model

* Users purchase non-refundable accounts with Arbitrum native USDC to obtain **simulated capital** of up to $100,000; the platform uses Hyperliquid real-time prices and order book depth for matching, but orders are not actually sent to Hyperliquid. Qualifying profits are split 80% to the trader and 20% to the platform, and traders receive real USDC from the payout pool.
* Products include Instant Funding, as well as three one-step evaluation accounts: Unlimited, Pro, and Turbo. The one-step evaluation target is 9%–12%, the daily loss limit is uniformly 3%, and the total loss limit for different accounts is 3%–6%. Instant has no evaluation, but is valid for only 90 days, and both the first and subsequent withdrawals require a 5-day wait.
* Each Instant withdrawal is at least 1% and at most 5% of the initial account size, calculated before the 80/20 split; after a successful withdrawal the account is reset, and profits exceeding 5% are forfeited, making the rules unfavorable to highly profitable traders.

**Revenue sources** are mainly account sales and profit sharing: for one-step evaluation accounts without purchase referral commissions, 97% goes into the payout pool and 3% to the protocol; for Instant, the figures are 99% and 1%, respectively. The platform takes 20% of trader profits, then pays referral commissions, and allocates 15% of the remainder to insurance fund incentives and 85% to the team.

### 2. Key Highlights

* **Payout transparency is higher than traditional prop firms**: the official Arbitrum payout pool, team address, and 3-of-4 Safe vault address have been published, allowing independent verification of USDC inflows, outflows, and reserved payouts.
* **Complete product path**: instant accounts, one-step evaluation, referral rebates, and the points system have all formed a closed loop.
* **Low user barriers**: supports email, Google, or wallet login, and no KYC is required when purchasing an account, making it suitable for perpetual contract traders familiar with on-chain wallets.

However, "verifiable" does not equal "guaranteed redemption." The official documentation explicitly states that withdrawal eligibility does not mean immediate payment, and applications may be queued when liquidity is insufficient; the initial $30,000 insurance reserve can also be gradually withdrawn as the pool grows.

### 3. ICE Token Assessment

ICE launched through Ascend on November 29; each transaction charges a 2% fee, allocated between the creator and Ascend.

Note the following:

* ICE is an **ERC-20 token on Elysium**, not a share of the Arbitrum payout pool, nor does it represent Hyperliquid rights.
* No clear official documents have been seen proving that ICE holders enjoy governance, platform revenue sharing, or claims on the payout pool.
* Official Ice Points are currently used only for account discounts and supporter badges; the points calculation formula is confidential and can be adjusted at any time, and cannot be directly regarded as ICE token utility.

Therefore, before formal rights documents and a verifiable buyback mechanism appear, **it is more appropriate to value ICE as a community and narrative asset rather than a cash-flow token**.

### 4. Core Risks

1. **Payout pool sustainability**: trading is simulated, and payout funds mainly come from account sales rather than real trading profits. If new account revenue slows and profitable traders withdraw in concentrated fashion, redemption queues may occur. This structure does not necessarily mean a Ponzi scheme, but it must be continuously stress-tested.
2. **Centralization and technical risk**: trading, risk control, and withdrawal eligibility still depend on the platform backend; the public pool can only verify fund flows and cannot rule out rule changes, simulated execution deviations, or contract permission risks.
3. **Team risk**: public information does not clearly disclose the team
4. **Token risk**: extremely short time since launch, with exposure to trading fees, early holder concentration, and liquidity volatility;

### Conclusion

**Product level: neutral to positive; the on-chain payout pool is a valuable transparency innovation. Token level: remain cautious; it is not yet appropriate to assign a long-term cash-flow valuation based solely on the "platform revenue + public pool" narrative.**

The most important things to track going forward: unreserved payout pool balance versus pending payout amounts, 30-day net deposits, timing of genuine large withdrawals, changes in the ICE creator and top ten addresses, and whether audits, legal entity, and token rights documents are completed. For research reference only; not investment advice.
