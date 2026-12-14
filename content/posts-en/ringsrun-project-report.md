---
title: "Rings (rings.run) Project Research Brief"
date: "2026-11-23"
category: "research"
dexScreener: "https://dexscreener.com/solana/8fsuyvnty4r5fzuksjzkexlq2tx96k3updyrvw5xwj9t"
excerpt: "Rings is a privacy transaction application-layer product matrix on Solana—a private OTC block trading desk, an anonymous token launchpad, a private DEX, and a trading terminal—launched on mainnet on November 10, 2026, with all settlements occurring on Helius's \"Solana Privacy Rings\" protocol, which went live on mainnet the same day. Rings is developed and operated by an independent team, is not affiliated with Helius, and only calls its public interfaces."
tags:
  - "研究报告"
tokens:
  - "Rings"
draft: false
---

## One-Sentence Positioning

Rings is a privacy transaction application-layer product matrix on Solana—a private OTC block trading desk, an anonymous token launchpad, a private DEX, and a trading terminal—launched on mainnet on November 10, 2026, with all settlement occurring on the "Solana Privacy Rings" protocol that Helius synchronized to mainnet on the same day. Rings is developed and operated by an independent team, has no affiliation with Helius, and only calls its public interfaces.

## Underlying Protocol: Solana Privacy Rings

The key to understanding Rings is that it is the "first batch of application-layer players" on the Helius privacy protocol:

* The underlying layer is a programmable shielded pool. By default, Ring-encrypted assets and amounts remain public, using Groth16 zk-SNARKs with millisecond-level proof generation, settling directly on the Solana mainnet with no L2 and no sequencer.
* The core programs and ZK circuits have been audited by Certora, OtterSec, and ZK Security, with formal verification expected to be completed by the end of 2026.
* Jupiter, Backpack, Squads, DFlow, Titan, and others are integrating the protocol, and privacy is becoming an explicit narrative in the Solana ecosystem.

## Product Matrix (56 Iterations in 13 Days Since Launch)

| Product | Function | Fees <br /><br /><br /> |
| :--- | :--- | :---------------------- |

| OTC Trading Desk (otc.rings.run)    | Block trades of large token/NFT positions, with size and price sealed within a single atomic transaction; supports split sales, sealed bids, and SOL/USDC settlement                                             | 0.5% of transaction value (paid by seller) + listing fee of 0.02–3 SOL; holding a sufficient amount of \$RINGS waives the listing fee<br /> |
| :----------------------------- | :------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------- |
| Launch (launch.rings.run)     | Anonymous token issuance: payment from a private balance, with Rings issuing on your behalf using one-time keys so the on-chain creator does not expose your wallet; already supports three launchpads: Meteora DBC, Raydium LaunchLab, and Pump.fun | 1.5% per transaction (1.2% to the Rings treasury, 0.3% to Meteora)<br />                   |
| DEX (dex.rings.run)           | Private swaps via Jupiter, limit orders, stop-loss, DCA, and cross-chain bridges via LI.FI / NEAR Intents (including ZEC, XMR, NEAR)                                    | 0.5% for swap-type transactions                                                                  |
| Terminal (terminal.rings.run) | New token charting + fast trading, supporting Pump.fun / Meteora / Raydium tokens, with private take-profit and stop-loss                                                               | 0.5%                                                                         |
| Ecosystem Expansion                       | Rings Wallet (Chrome extension, currently distributed via GitHub), MCP server (AI applications can read sectors and accounts)<br />                                             | —                                                                           |

The differentiated features can be summarized in three points:

1. **Day-one positioning**: Released on the same day as the Helius protocol's mainnet launch, it is currently the most complete consumer-facing application on the protocol, capturing the "protocol-level first-mover ecosystem position."
2. **A product philosophy of honest disclosure**: The Disclosures and How-it-works pages list line by line "what is visible on-chain, who can see what, and which simple math leaks privacy," even proactively warning about de-anonymization paths such as amount matching and timing correlation—a rare transparency approach in the privacy sector.
3. **Compliance hedging**: Screening is performed on every wallet connection and before every trade; blocked wallets cannot list or trade, with an explicit stance of "not helping evade screening"—in contrast to the incident in which Privacy Cash paused deposits due to Binance hacker funds flowing in.

## \$RINGS Token and Flywheel

* Utility: Holding \$RINGS worth ≥ 80% of the listing fee waives the OTC listing fee, serving as a direct utility-demand hook.
* Flywheel mechanism (still being rapidly adjusted): Launchpad fees are periodically (every 4 hours) used to buy $RINGS on the open market, with half burned and half injected into a permanently locked liquidity pool on Meteora; starting November 21, creators can allocate fee flows (at least half into the flywheel, with the rest going to holders and creators), and same-name sniping (anti-vamp) requires paying 4 SOL, all of which also enters the flywheel.
* Buyback timing is randomized (10–20 minute window) to prevent bot front-running.

Note: I was unable to verify on-chain data such as token market cap and circulating supply from public aggregators (\$RINGS has not yet been listed by mainstream market data sites), so it is recommended to verify directly on-chain or via the project dashboard.

## Expected Catalysts

**The project's own roadmap**

* Private perpetual contracts (in progress)—privacy + derivatives is an obvious product gap, and if delivered it would be the largest single catalyst
* Rings SDK (developer toolkit)—moving from an application to a platform
* Frontend redesign, DEX integration with Raydium pools
* Rings Wallet listed on the Chrome Web Store—formalizing the distribution channel

**Tailwinds from the underlying protocol**

* Helius's anonymous Custom Rings targets mainnet in 2026 Q4, at which point Rings can upgrade to full anonymity with hidden sending and receiving addresses, an item explicitly marked on its roadmap as "waiting for Helius"
* Formal verification completed by the end of 2026, lowering the barrier to institutional adoption
* Narrative beta from overall heat in the privacy sector (ZEC/XMR price action, Solana officially promoting "public by default, private by choice")

## Main Risks

1. **Stacked trust assumptions**: In addition to its own code, it depends on Helius (upgradeable programs, 2/5 multisig pausing capability, proof enclave visibility into amounts), Jupiter quotes, and Meteora curves—a problem in any link will propagate.
2. **Anonymous team, very early stage**: Only about two weeks since launch, with no public fundraising or team information; although the 5 issues found in the zauth audit have been fixed, they are all at the site layer rather than the fund-security layer.
3. **The actual privacy effect depends on user behavior**: Deposits and withdrawals are public, amount/timing correlation can be inferred, and the protocol itself acknowledges this.
4. **Regulatory uncertainty**: The global regulatory stance on privacy tools is still evolving.
5. High-frequency changes to the $RINGS mechanism: The flywheel rules changed at least four versions within two weeks (burn→locked pool→half-and-half→fee allocation), and the economic model has not yet taken shape.

## Summary

Rings is the application-layer project with the earliest positioning and fastest iteration under the narrative of "Solana privacy infrastructure landing": broad product coverage (OTC / token issuance / DEX / terminal / wallet / MCP), a clear fee structure, a \$RINGS flywheel backed by real revenue, and a more cautious compliance posture than similar privacy projects. The core upside is whether private perpetuals can be delivered and whether it can upgrade in step once Helius's anonymous Custom Rings launches; the core risks are the anonymous team, the project's very early stage, and frequent changes to the flywheel rules.
