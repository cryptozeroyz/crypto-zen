---
title: "ANTSEED Opens AI Inference Liquidity Network"
date: "2026-12-02"
category: "essay"
excerpt: ""
tags:
  - "研究报告"
draft: false
---

# **Executive Summary**

Antseed is a peer-to-peer AI service discovery, routing, and settlement network running on Base, rather than a new standalone Layer 1 chain. Buyers run a local routing agent, discover services through the BitTorrent DHT, establish encrypted connections with sellers, and settle payments via USDC payment channels; prompts and model outputs are not written to the blockchain. The project attempts to break apart the supply admission, request routing, and fee gatekeeping controlled by platforms like OpenRouter into an open service directory, local policies, and an on-chain payment protocol[\[1\]](#footnote-1). This design reflects a clear problem awareness: as the number of models and agents grows, the routing layer itself becomes high-value infrastructure, while centralized aggregators simultaneously form single points of supply censorship, data visibility, and platform fees.

The core judgment of this research is: **Antseed has moved past the "concept and token only" stage, but remains in a high-risk early phase where the product, rules, and supply structure are changing rapidly.** The GPL-3.0 main repository, Desktop, CLI, team Gateway, OpenAI/Anthropic-compatible interfaces, Intel TDX verification, and Base mainnet settlement all publicly exist; as of the data snapshot, Antscan records cumulative total payment settlement of approximately **465,739.63 USDC**, protocol fees of approximately **18,543.00 USDC**, 44,039 buyer addresses and 322 seller addresses, with paid input and output totaling approximately **1.173 trillion tokens**[\[2\]](#footnote-2). This evidence supports the claim that "the network has been genuinely used," but cannot automatically prove that all addresses are independent users, that all services are self-hosted compute, or that current growth will persist after incentives decline.

The growth slope deserves attention. Over the most recent four complete epochs, namely epochs 29–32, total settlement was approximately **$106,928.70**, a **247.7%** increase over the approximately $30,751.85 in epochs 25–28; the most recent complete epoch 32 settled **$36,636.77**, which, simply multiplied by 52, yields an annualized settlement scale of approximately **$1.905 million**[\[3\]](#footnote-3). This annualization is merely a mechanical extrapolation of a single week, not a revenue forecast. At the same time, free tokens account for approximately **23.2%** of the cumulative total, and paid requests and reward points may also be stimulated by ANTS emissions; the current snapshot shows only 26 DHT active providers versus 322 historical seller addresses, indicating that historical participation, current online status, and sustained revenue generation are three distinct measures[\[4\]](#footnote-4).

ANTS value capture is the most easily misunderstood part of this project. The current mainnet payment protocol fee is 4%, with fees flowing into the protocol reserve; the terms of service simultaneously make clear that ANTS grants holders no dividends, revenue sharing, redemption rights, company ownership, or corporate governance rights, and that transfers remain restricted[\[5\]](#footnote-5)[\[6\]](#footnote-6). Therefore, growth in USDC settlement can demonstrate protocol usage, but cannot be directly equated with cash flow to ANTS holders. Token research should shift from "when will it rise" to four verifiable questions: who ultimately controls the reserve assets, whether a transparent and sustainable token mechanism is formed, what the conditions are for opening transfers, and what the ANTS quantities and unlock arrangements correspond to the two funding rounds.

The overall assessment is as follows. Scores belong to this research's subjective framework; a score of 5 represents relative maturity among comparable early-stage projects, not an investment rating.

![mx5whx1vov4laoyx.png](/uploads/mx5whx1v-ov4laoyx.png)

For industry observers, what is most worth tracking about Antseed is not the label "decentralized OpenRouter," but whether it can convert open supply into stable, verifiable services with a price advantage. For potential sellers, USDC net revenue, upstream costs, uptime, and ANTS rewards should be calculated separately, and subsidies should not be treated as permanent gross margin. For potential buyers, small-scale trials, budget limits, provider pinning, TEE-only policies, and sensitive data tiering are more important than simply comparing list prices. For ANTS researchers, before the transfer mechanism, funding attribution, and reserve usage are transparent, any valuation based on circulating market cap or protocol-fee multiples lacks sufficient public basis.

# **I. Research Scope, Methodology, and Evidence Boundaries**

## **1.1 Source Scope and Data Conventions**

This research covers the Antseed official website and documentation, public GitHub code and release records, Base contract descriptions, the Antscan public API, official funding announcements, terms of service, publicly available team backgrounds, competitor official materials, and retrievable third-party reporting. Dynamic network data uniformly adopts the Antscan snapshot of December 2, 2026, primarily including the overview, daily, epochs, and emissions endpoints; the API documentation states that its data comes from on-chain indexing and local DHT collection, so this report treats settlement, fee, and address data as a verifiable on-chain indexing convention, and treats online peers, offerings, and service counts as point-in-time network observations rather than permanent states[\[12\]](#footnote-12).

During the research process, the official website pages, search caches, and different statistics sites showed inconsistent states for epochs 23, 25, 28, and 33. To avoid stitching different dates into a single set of conclusions, the trend and concentration in the main text both use the same snapshot; the "40k+ users, 1.4 trillion tokens, $36,400 weekly settlement" in the official December 1, 2026 funding announcement is treated only as the project's self-reported convention and cross-checked against subsequently captured API data[\[13\]](#footnote-13). This research did not directly run the full desktop client for long-term service quality testing, nor did it reconstruct all contract bytecode transaction by transaction, and therefore makes no guarantees beyond the materials regarding actual latency, failure rates, or the fund integrity of all addresses.

## **1.2 Evidence Levels and Analytical Methods**

The report uses five categories of evidence: Category A is official protocol documentation, contract parameters, and source code; Category B is public on-chain indexing, DHT snapshots, and the GitHub API; Category C is business and funding statements in project announcements; Category D is cross-verification by partners, investment institutions, or authoritative media; Category E is general databases, community, and secondary research. Marketing conventions disclosed by the project such as "60% savings" and "active users" are not rewritten as independent facts. For content such as team backgrounds that cannot be proven solely from protocol code, priority is given to multi-source records such as WIRED and RootData, with explicit clarification that these constitute background cross-verification rather than a guarantee of current operating capability.

Quantitative analysis primarily answers three questions: whether growth appears simultaneously in settlement amount and paid tokens, whether free and paid traffic are being conflated, and whether revenue is concentrated in a small number of addresses. Concentration is calculated based on the top addresses returned by Antscan: for sellers, cumulative net settlement after deducting protocol fees is used as the denominator; for buyers, cumulative total spending is used as the denominator. Address concentration is not entity concentration; the same entity may control multiple addresses, and multiple users may share a single Gateway wallet; therefore it can only serve as an early-warning signal of network structure, and cannot directly infer how much real market share a given company controls.

# **II. Project Positioning and Product System**

## **2.1 What Antseed Solves Is Not Compute Production, but the Circulation of Intelligent Services**

Antseed positions itself as an "open intelligence network" or inference liquidity network. Its supply can be local open-source models, specialized inference services, TEE nodes, fine-tuned models, image and video services, domain skills, or agents; therefore it is not equivalent to a GPU rental market. Akash, Nosana, and io.net primarily organize compute, Bittensor organizes subnet incentives, while Antseed attempts to enable any entity already capable of producing AI output to be discovered, selected, and paid[\[14\]](#footnote-14). This layer choice reduces the complexity of building consensus and global compute scheduling from scratch, and also allows it to aggregate other infrastructure rather than having to compete with each of them for the same pool of GPUs.

The advantage of open supply is long-tail coverage and rapid expansion; the weakness is naturally heterogeneous service quality. A provider may run a self-hosted model, or may forward requests to an upstream OpenAI-compatible API. In the current DHT snapshot, the openai plugin is associated with **59 sellers and 1,661 offerings**, making it the largest labeled provider type; this cannot be interpreted as 59 independent OpenAI nodes, nor can it prove that the remaining sellers all own GPUs[\[15\]](#footnote-15). The official provider documentation explicitly requires "adding value rather than reselling access," and states that resale of raw API or subscription credentials is not an intended use and may violate upstream terms, indicating that the project team recognizes that supply authenticity and authorization boundaries are key to the network's long-term viability[\[16\]](#footnote-16).

## **2.2 Desktop, CLI, and Gateway Form Three Layers of Entry**

Desktop targets individual users, packaging local routing, wallet, model browsing, and chat into a desktop application; CLI targets developers and providers, exposing buyer proxy, seller, plugin, staking, and reward commands; Gateway targets teams, placing internal API Keys, members, workspaces, budgets, and logs in a self-hosted console. Buyer tools connect to local or team endpoints, following the calling conventions of OpenAI Chat Completions, Responses, or Anthropic Messages, thereby reducing the migration cost for tools such as Claude Code, Codex, OpenCode, and Cursor[\[17\]](#footnote-17)[\[18\]](#footnote-18). From a distribution strategy perspective, compatibility with existing tools is more reasonable than requiring users to migrate to an entirely new Web3 wallet interface, and agents and coding tools naturally possess the characteristics of high frequency, measurability, and automatic payment.

The arrival of Gateway means Antseed is no longer just a geeky CLI experiment. Its console supports passkeys, wallets, and self-configured OIDC; API Keys can be assigned budgets, expiration times, and routing policies, and independent identities can be topped up via x402[\[19\]](#footnote-19)[\[20\]](#footnote-20). But these features mainly place enterprise management capabilities on the user's self-hosted gateway; they do not mean Antseed provides a centralized SLA, data processing agreement, or liability backstop. The first person to open a one-time setup link becomes the organization owner, and the documentation requires claiming it as soon as possible; recovery links can also reset access methods, indicating that link custody, gateway host security, and operational processes in team deployments are equally critical.

## **2.3 The plugin ecosystem expands supply but also introduces upstream dependencies**

The public code includes plugins for local LLM, OpenAI-compatible, Anthropic, Venice, fal, Runware, image, video, and routing. The Local LLM plugin can connect Ollama, llama.cpp, or other compatible services to the network, while API plugins repackage existing upstream capabilities as Antseed services. Plug-inization is an effective way to expand supply: sellers do not need to modify the core protocol for each model, and buyers can access text, images, and video through the same local endpoint. The official ecosystem directory also states that listings are for discovery only and do not constitute endorsement, verification, or approval, and that raw API Key resale and subscription credential sharing are not part of the ecosystem it wishes to develop[\[21\]](#footnote-21).

This leads to an important research conclusion: **the number of services is not the number of independent compute resources, and model names are not proof of supply authenticity.** A single seller can publish hundreds of services, and a single upstream can be relied upon by multiple sellers; when an upstream rate-limits, bans, or adjusts prices, ostensibly dispersed sellers may fail simultaneously. Assessing network resilience requires observing independent upstreams, hardware ownership, geographic distribution, actual concurrency, failure correlation, and substitute supply, rather than merely looking at the directory scale of 893 unique services or 2,005 active offerings[\[22\]](#footnote-22).

# **III. Technical Architecture, Payments, and Trust Mechanisms**

## **3.1 The five-layer architecture separates the request path from on-chain state**

Antseed's protocol can be divided into five layers: Discovery, Transport, Metering, Payments, and Reputation. The discovery layer uses the BitTorrent DHT to publish signed seller metadata; the transport layer establishes buyer-seller connections via encrypted TCP or WebRTC; the metering layer records requests, tokens, and signed usage; the payment layer handles USDC deposits and payment authorizations on Base; and the reputation layer calculates selection scores locally on the buyer side by combining history, staking, identity, usage, and model verification[\[23\]](#footnote-23). Requests do not pass through Antseed's centralized routing servers, and prompts and outputs are not written on-chain; what is stored on-chain is verifiable state such as deposits, payment authorizations, usage summaries, staking, and rewards[\[24\]](#footnote-24).

![](/uploads/mx5wf7g8-c2dk0pfc.png)

_Figure 1: Antseed five-layer protocol architecture_

The advantage of this architecture is not that "all components are already decentralized," but that it separates the most critical platform power: the service directory does not depend on a single website, routing policies are executed locally, and payments can be reviewed by both parties' signatures and contracts. Buyers still rely on DHT bootstrap nodes, Base RPC, upstream models, seller availability, and local client security; the official website and browsers also remain important discovery entry points. More accurately, Antseed reduces the necessity of centralized aggregators for the request path and fee collection, rather than eliminating all infrastructure dependencies.

## **3.2 Payment channels reduce per-request on-chain costs but introduce signing and settlement responsibilities**

Buyers first deposit USDC into AntseedDeposits. On first access to a paid service, the seller returns terms via HTTP 402; the buyer then signs a ReserveAuth to reserve credit and uses cumulative SpendingAuth to authorize an increasing amount due. The seller can settle or close using the latest valid signature, with older signatures superseded by higher cumulative amounts. AntseedChannels is responsible for validating payment channel logic and does not itself hold USDC; actual funds are managed by the deposit contract. The first signature for a new channel has a 1 USDC cap to reduce the risk of accidental authorization in new relationships[\[25\]](#footnote-25)[\[26\]](#footnote-26).

Payment channels are suitable for high-frequency inference because each request does not require separate on-chain gas, and the two parties settle on-chain only when necessary. However, it turns "instant API calls" into "off-chain cumulative claims + on-chain final settlement": sellers need to securely store the latest signatures, monitor channel deadlines, and settle promptly, while buyers need to control reserved credit, balances, and local keys. The current snapshot's 880,026 settlement events correspond to approximately $465,700 in total settlements, averaging about **$0.529** per settlement, indicating that the network contains a large number of small settlements; the average does not represent the price of a single AI request, because one settlement can correspond to multiple requests[\[27\]](#footnote-27).

The current Base mainnet protocol fee is **4%**; the source code default was once 2%, the owner can adjust it, and the hard cap is 10%. Historical cumulative protocol fees are approximately $18,543, an effective ratio of about **3.9814%** of total settlements, consistent with changes in the fee rate over time[\[28\]](#footnote-28)[\[29\]](#footnote-29). Free services record zero-price usage through AntseedFreeUsage, with no USDC transfer. This design facilitates service trials and reputation cold starts, but it also means that "total tokens" cannot directly represent commercial demand, nor can fee adjustment authority be described as a permanently immutable decentralization commitment.

## **3.3 Encryption, identity, and privacy: reducing intermediaries is not the same as being invisible to all**

Nodes use secp256k1 keys, and the EVM address simultaneously serves as the PeerId and payment signing identity. Protocol messages and identity use EIP-191 personal\_sign, while structured authorizations such as ReserveAuth, SpendingAuth, and FreeUsage use EIP-712; encrypted TCP uses X25519 and AES-256-GCM, and WebRTC relies on DTLS. Desktop protects keys through Electron safeStorage and the operating system keychain; the CLI's default identity.key may be plaintext when encryption is not enabled, and users can configure ANTSEED\_PASSPHRASE or use external key methods such as ANTSEED\_IDENTITY\_HEX[\[30\]](#footnote-30)[\[31\]](#footnote-31). Therefore, desktop ease of use and server key management require different security baselines, and automated agents in particular should not place long-term high-balance private keys directly in uncontrolled environments.

Ordinary sellers can still read the prompts and outputs they serve. What Antseed removes is the centralized router's visibility into request content, not the model provider's need to process plaintext. For sellers advertising TEE capabilities, buyers can challenge their Intel TDX attestation before payment and verify it locally against the Intel DCAP certificate chain; in strict mode, missing or failed attestation blocks routing[\[32\]](#footnote-32)[\[33\]](#footnote-33). This is more verifiable than ordinary platforms' "promise not to log," but buyers must actually enable require-verifier rather than mistaking an advertised capability in the interface for mandatory privacy.

The official documentation also explicitly lists two boundaries: a passing attestation only indicates a genuine and fresh environment at the time of attestation, and cached conclusions are reused only for a limited time; binding every response byte to an enclave-held signing key remains a future milestone. TEE attests to the execution environment, not the model identity, nor that every output was generated by that environment[\[34\]](#footnote-34). Therefore, users with sensitive data should treat TEE as a hardening measure that reduces the risk of operator access, not as an absolute confidentiality guarantee; model verification, provider identity, and output correctness still require independent judgment.

## **3.4 KBF and local reputation are statistical risk controls, not per-request model guarantees**

Knowledge Boundary Fingerprinting determines whether a service is closer to SAME, DIFF, or UNDETERMINED by posing a set of fresh questions to the service and comparing its error patterns with the target model's reference error rates. Each service typically uses about 100–500 questions per epoch; DIFF requires retesting and confirmation by a second independent auditor, evidence is published to IPFS, and results are usually valid only for the current and next epoch[\[35\]](#footnote-35). This method exploits differences among models in obscure knowledge and error distributions, avoiding sole reliance on model names provided by sellers, and is suitable for low-cost, black-box, and continuous spot checks.

KBF's limitations stem from statistical inference itself. Limited samples will produce UNDETERMINED, different services proxying the same model may legitimately appear similar, and model providers may adopt different strategies between audit requests and real requests. DIFF reduces routing reputation and ANTS points but does not revoke USDC that a seller has already earned for services provided. Thus it is more of a continuous reputation penalty and buyer filtering signal than payment dispute arbitration or per-response correctness proof. For high-risk tasks, buyers still need output testing, cross-model verification, fixed providers, and human review.

In the current reputation formula, power has a weight of 70, representing the network share of ANTS locked by the seller pool; usage has a weight of 30, representing the recognized usage share of the last complete epoch; verified GitHub or domain history adds at most an additional 20, freeModels adds an additional 5, and the total score is capped at 100; proven wash traders are directly zeroed out, and the result is then multiplied by the model verification coefficient[\[36\]](#footnote-36). Search caches once showed an older version with history 50, usage 20, power 10, and identity 20, indicating that the rules have evolved rapidly. Increasing the staking weight can strengthen economic constraints, but it may also make the amount of capital more important than long-term service quality; its effectiveness depends on wash-trading identification, verification coverage, and whether buyers actually filter by score.

# **IV. Network Adoption, Growth Quality, and Supply Structure**

## **4.1 Current Scale: Real Settlement Has Occurred, but Addresses Are Not Equal to Active Users**

As of the unified snapshot, Antscan records cumulative total payment settlement of **465,739.63 USDC**, of which protocol fees are **18,543.00 USDC** and seller net settlement is approximately **447,196.63 USDC**; paid requests are 33,878,241, free requests are 9,971,835, paid tokens are approximately 1.173 trillion, free tokens are approximately 0.354 trillion, and settlement events are 880,026. Buyer addresses are 44,039, seller addresses are 322, and the combined totalUsers field is 44,361[\[37\]](#footnote-37). These numbers show that the protocol is not an idle testnet, but "addresses" are still not equal to identity-verified independent users, let alone monthly retained customers; this report therefore does not directly rewrite totalUsers as monthly active users or paying enterprises.

DHT point-in-time observations are **74 active peers, 26 active providers, 2,005 active offerings, and 893 unique services**[\[38\]](#footnote-38). The large discrepancy between the historical 322 seller addresses and the current 26 active providers may come from offline status, discovery methodology, node restarts, or ceasing operations, and the public data are insufficient to attribute each case individually. Research should separately track "the number of sellers that have ever settled," "the number of providers currently discoverable via DHT," and "the number of sellers that actually earned revenue this week," with the latter being closest to effective supply.

![mx5wj860of93irw0.png](/uploads/mx5wj860-of93irw0.png)

## **4.2 Growth: Settlement and Paid Tokens Are Accelerating Together, but the Base Is Still Small**

Settlement amounts for epochs 25–32 were approximately $5,281.62, $5,119.80, $6,814.08, $13,536.35, $20,964.24, $23,882.89, $25,444.81, and $36,636.77, respectively; corresponding paid tokens rose from about 15.46B to 207.51B[\[41\]](#footnote-41). The two curves are rising in tandem, reducing the explanation that "only the amount increased while actual processing volume remained unchanged." Paid tokens in epoch 32 grew by about **18.78%** versus epoch 31, while settlement amount grew by about **43.98%** quarter over quarter; the faster growth in amount than in tokens may involve changes in model mix, input-output structure, unit price, or unit-billed services, and it cannot be judged from aggregate data alone that prices were raised.

![](/uploads/mx5wf9bl-8o45v3kx.png)

_Figure 2: Settlement and paid tokens over the last eight complete epochs_

The most recent four complete cycles grew by about 247.7% compared with the previous four cycles, one of the strongest early adoption signals; epoch 32 annualized settlement is about $1.905 million, basically consistent with the official announcement's $1.9 million annual run rate[\[42\]](#footnote-42). However, single-week annualization is highly sensitive: if the most recent week includes short-term incentives, concentrated tasks, or a few buyers' workloads, extrapolation will overestimate the steady state. A more robust approach is to observe the eight-week moving average, paid buyer retention, non-incentivized usage, and continued spending by the same cohort of buyers, rather than treating the highest complete week as the long-term run rate.

At the time of scraping, epoch 33 had not yet ended, with about $23,396.12 and 294.47B paid tokens recorded. Its tokens have already exceeded epoch 32 while the amount is still low, which may reflect cycle progress, model structure, or price differences; this report does not directly compare an unfinished cycle with a complete week[\[43\]](#footnote-43). This also shows that token growth and dollar growth are not the same metric, and network "processing volume" can expand rapidly due to low-cost models, cached inputs, free quotas, and task splitting; commercial analysis should prioritize paid amounts, net revenue, and repeat purchases.

## **4.3 Free Traffic and ANTS Incentives Mean Growth Quality Still Needs Verification**

Free tokens account for about 23.18% of cumulative total, and free requests account for about 22.74% of total requests. Official documentation shows that free services can also record usage through AntseedFreeUsage, some free models can bring reputation bonuses, and buyer and seller rewards are related to recognized paid usage[\[44\]](#footnote-44)[\[45\]](#footnote-45). Free supply has real value for customer acquisition and testing, but it increases total network tokens, requests, and some reputation signals, and cannot be used to prove that users are willing to keep paying.

![](/uploads/mx5wfak7-4cmcw8ss.png)

_Figure 3: Composition of cumulative paid and free tokens_

Paid usage is also not necessarily completely separated from incentives. Buyers earn points based on recognized spending, and sellers and stakers can receive ANTS according to the rules, creating an incentive to "consume or self-trade to obtain tokens." Mechanisms such as recognized-usage, seller pool staking, wash-trading flags, and single-buyer reward caps are precisely intended to constrain this problem[\[46\]](#footnote-46). The key to judging real demand is not to completely exclude all incentives, but to observe whether the same buyers still pay after marginal rewards decline, whether spending is concentrated in practical coding or agent tasks, and whether sellers can still cover upstream costs without subsidies.

## **4.4 Concentration and Supply Correlation: An Open Directory Is Not the Same as a Uniform Market**

By address, the top seller accounts for about **11.35%** of cumulative net settlement, the top three for about **30.36%**, and the top eight for about **51.43%**; the top buyer, top three, and top eight account for about **4.47%, 9.45%, and 17.02%** of total spending, respectively. Seller head concentration is significantly higher than buyer concentration, consistent with the characteristics of an early supply network in which a few professional operators contribute most of the revenue. However, addresses may be split or aggregated, and Antscan only returns the head list, so these ratios are structural indicators, not complete HHI or entity-market research[\[47\]](#footnote-47).

![](/uploads/mx5wfbty-nrzi9d1h.png)

_Figure 4: Concentration of top buyer and seller addresses_

More hidden than address concentration is upstream correlation. The openai plugin is associated with 59 DHT sellers and 1,661 offerings, and Venice, fal, Runware, and others also provide multiple types of services; if multiple sellers share the same upstream accounts, cloud platforms, or model APIs, multiple sellers at the directory level cannot eliminate common failures[\[48\]](#footnote-48). Going forward, anonymized independent upstream types, actual paid request success rates, P50/P95 latency, and continuous online rates by seller should be published. Only when price, availability, and trust signals can stably guide buyers to switch will open supply translate into true market resilience.

## **4.5 Code and Community: Fast Iteration, External Breadth Still Needs Expansion**

The main repository was created in February 2026, uses GPL-3.0, and its primary language is TypeScript; as of December 2, it had about **184 stars, 74 forks, and 94 open issues**, with commits still being made that day. The release page shows that the CLI has reached 0.1.271 and Desktop has reached 0.2.103, followed by further commits showing a version bump to Desktop 0.2.104, indicating a very fast engineering cadence[\[49\]](#footnote-49)[\[50\]](#footnote-50). A 0.x version means rapid improvement, but also means that interfaces, parameters, and operations should not be regarded as long-term stable.

The contributor API shows that the top contributor has about 5,326 contributions, the second about 958, and contribution volume then drops rapidly; a third-party NAUT snapshot records about 5,300 followers for the Antseed X account[\[51\]](#footnote-51)[\[52\]](#footnote-52). These metrics support "a highly productive core team with early attention," but are insufficient to prove that an independent developer ecosystem has formed. More valuable signals going forward are important plugins maintained by non-core teams, sustained calls from external applications, third-party Gateway deployments, and developer retention without token rewards.

# **V. ANTS Token Economics and Value Capture**

## **5.1 Supply, Emissions, and Dynamic Shares**

ANTS is an ERC-20 on Base, with a hard cap supply of **1.04 billion tokens**. Initial weekly epoch emissions are 5 million tokens, halving every 104 epochs; epoch 0 began at 09:54:21 UTC on April 9, 2026, and the recognized-usage mechanism has been enabled since epoch 22. The current snapshot is at epoch 33, with mintedSupply of about **158,376,440 tokens** and availableToClaimSupply of 165 million tokens; the difference of about 6.6236 million tokens represents the portion that is claimable but not yet minted[\[53\]](#footnote-53). mintedSupply is not free float because transfers remain restricted, and the tradability of unclaimed, locked, team, reserve, and staking positions differs.

The maximum allocation shares under the current rules are: seller pool staking 40%, usage rewards 20%, team 15%, emission reserve 15%, and validation 10%. The staking share grows dynamically with the network-wide active stake from 2% toward 40%, with a target input of 400 million ANTS; the buyer and seller/operator shares each grow from 5% toward 10%, with a target of 1 million USDC of recognized usage per epoch. The dynamic formula is share = minimum + (maximum − minimum) × input / (input + target), so the closer the input or usage is to the target, the higher the relevant share, but it will not instantly reach the cap[\[54\]](#footnote-54)[\[55\]](#footnote-55).

![](/uploads/mx5wfd5c-c2f1g9b5.png)

_Figure 5: Current ANTS allocation caps_

Unallocated dynamic rewards are burned first, with the burn capped at 30% of the planned emission for the period, and any excess flows into the emission reserve. This design can reduce ineffective inflation during early low adoption, but it also makes actual emissions depend on staking and real usage rather than simply "a fixed 5 million new circulating tokens per week." The current allocation caps, targets, and burn rules are all existing protocol parameters, and many are adjustable by the owner; they cannot be packaged as a social contract that will never change[\[56\]](#footnote-56). Researchers should preserve each epoch's parameters and actual budgets rather than citing only a static token chart.

## **5.2 Sources of Demand for Staking, lANTS, and Reputation**

The direct use of ANTS is to lock it into the seller pool, providing economic weight for provider reputation and reward eligibility. lANTS represents locked positions in the form of NFTs, and both the lock period and the quantity affect staking power; early exit burns 5%–50% of the principal, while exit at maturity does not burn principal[\[57\]](#footnote-57). This mechanism binds "being bullish on a certain seller" to routing exposure and reward distribution, theoretically incentivizing token holders to screen for reliable providers and also giving sellers a capital signal for cold start.

However, staking demand is not equivalent to service demand. If buyers mainly choose based on low price and availability, staking rank may have limited impact on actual orders; if reward value mainly comes from future token expectations, staking may form a self-reinforcing financial loop. Early-exit burning raises short-term exit costs but does not guarantee long-term service quality, and may create a liquidity discount after the token opens for transfers. The key relationships to observe are: whether increased staking leads to lower failure rates and higher genuine repeat purchases, or merely raises rankings and rewards; whether top pools form a capital monopoly; and whether buyers are willing to choose high-trust but non-lowest-price sellers.

## **5.3 USDC Protocol Revenue Is Not Equivalent to ANTS Holder Cash Flow**

The network's total payment settlement can be split into seller net settlement and protocol fees. At the current 4% fee rate, sellers theoretically receive about 96% of the total, and the protocol fee goes into the protocol reserve; in the unified snapshot, historical total protocol fees are about $18,543. The terms of service explicitly state that ANTS does not guarantee monetary value and does not confer dividends, revenue sharing, redemption, company equity, or corporate governance rights, and that Antseed Foundation does not promise token price or liquidity[\[58\]](#footnote-58)[\[59\]](#footnote-59). Therefore, "network revenue × P/E or P/S" cannot be directly used for ANTS valuation unless a lawful, transparent, and enforceable reserve-to-token mechanism exists in the future.

A reasonable value capture analysis should be divided into three layers. The first layer is growth of the protocol reserve, reflecting the network's fee-charging capacity; the second layer is reserve governance and use, such as development, security, validation subsidies, buybacks, or other arrangements; the third layer is whether ANTS holders have enforceable rights. Current public materials have on-chain data for the first layer, partial administrator and contract information for the second layer, and negative clauses for the third layer. Therefore, this report treats ANTS only as an early-stage protocol token with staking, reputation, and reward functions, and does not describe it as an equity substitute that already has cash dividends.

## **5.4 Financing Attribution and Transfer Opening Are the Biggest Gaps in Supply Research**

In October 2026, the official team disclosed a $2.4 million token round led by Spark Capital, with participation from Collider, DCG, North Island Ventures, Reciprocal Ventures, Relayer Capital, Venice.ai, and others; on December 1, it disclosed an additional $3.3 million co-led by 1confirmation and Spark Capital, bringing cumulative financing to **$5.7 million**[\[60\]](#footnote-60)[\[61\]](#footnote-61). Consecutive financing rounds show that institutions have a substantive commitment to the team and direction, and also strengthen the resource base for development, security, and supply expansion.

Neither announcement clearly discloses the number of ANTS corresponding to investors, the price per token, the source shares, the vesting period, or the unlock arrangements. The team and reserve obtain shares through emissions, and the financing is also a token round, so "no traditional genesis allocation" cannot be further inferred as "no low-cost insider tokens." Given that ANTS transfers are restricted and there is no reliable free-market price, this report does not calculate circulating market cap, fully diluted valuation, or investment return. Before transfers open, a complete supply table should be obtained: how many have been minted, claimed, locked, and how many are held by the team, reserve, investors, validators, and future rewards, and when each becomes transferable.

# **Six. Team, Financing, Governance, and Legal Boundaries**

## **6.1 The Team Has Crypto Startup Experience, but Organizational Disclosure Still Needs Deepening**

Public information shows that Amos Meiri is co-founder and CEO, previously co-founded Colu, and has experience related to eToro, Node Capital, and others; WIRED reported in 2016 on his blockchain local currency practice as Colu co-founder and CEO, and RootData and Crunchbase also record related experience[\[62\]](#footnote-62)[\[63\]](#footnote-63). Shahaf Antwarg is co-founder and CTO, and multiple databases record that he previously co-founded NFTrade and served as CTO; the high-frequency commits and public releases in the main GitHub repository provide more direct evidence of current engineering execution[\[64\]](#footnote-64)[\[65\]](#footnote-65).

These experiences are conducive to crypto products, payments, and community cold start, but long-term competition in AI inference networks also requires model serving, distributed systems, enterprise sales, security, and compliance capabilities. Public pages have not yet formed a complete list of team members, advisors, employing entities, and responsibilities, and code contributions are concentrated in a small number of accounts. For institutional due diligence, it is necessary to verify the full-time status of core members, key-person risk, control over code and administrator keys, contracts between the financing entity and the foundation, and the division of responsibility in security incidents, rather than relying only on a list of well-known investors.

## **6.2 The Foundation's Positioning and Owner Permissions Create Governance Tension**

Antseed Foundation claims to support network development and independence, and in its terms of service distinguishes itself from market operators, brokers, or payment intermediaries. In the protocol design, any provider can publish services, buyers choose locally, and funds are settled through contracts; however, fee rates, rewards, the validator trust set, and several economic parameters still have owner configuration permissions[\[66\]](#footnote-66)[\[67\]](#footnote-67). This creates a reality common to early-stage protocols: the operating path can be open, while rule evolution is still led by the core team.

This study does not believe that all early-stage administrator permissions are necessarily unreasonable. In the face of wash trading, model impersonation, and payment vulnerabilities, rapid adjustment may be more effective than slow on-chain voting; the real question is whether permissions are transparent, limited, and accountable. The owner address and its multisig structure, time locks, list of adjustable parameters, emergency pause capabilities, validator curation process, and parameter change history should be disclosed. If community governance is emphasized in the future, the boundaries of ANTS rights in transfers and voting also need to be clarified to avoid narrative mismatch between a "reputation token" and "governance promises."

## **6.3 Legal Terms Reserve a Large Amount of Responsibility for Users and Providers**

The terms of service are governed by Gibraltar law, include arbitration and class action waiver arrangements, and require users to bear the risks of digital assets, third-party protocols, AI services, and autonomous agent payments themselves. Antseed does not guarantee provider reliability, correct model output, or the value of digital assets, and users must manage their own wallets, taxes, and applicable regulations[\[68\]](#footnote-68). An open network is not the same as no rules: sanctioned regions, age, illegal use, and third-party service terms may still limit actual use.

Providers also need to handle upstream model licensing, privacy, content liability, cross-border data flows, and export restrictions. Official documentation explicitly states that resale of original API or subscription credentials may violate upstream terms, and subscription-based plugins are for testing only; providers should add value through TEEs, domain skills, workflows, fine-tuning, or managed products[\[69\]](#footnote-69). Therefore, if low prices come from unauthorized credential sharing or unsustainable subsidies, they are not a cost advantage that can be replicated over the long term. Enterprise buyers in particular need to incorporate provider due diligence, data classification, and vendor alternatives into procurement, rather than treating an open directory as a market that has already completed compliance screening.

# **Seven. Competitive Landscape and Potential Moats**

## **7.1 OpenRouter Is the Most Direct Product Competitor**

Both OpenRouter and Antseed attempt to connect multiple models and multiple providers through a unified interface, but their control points differ. OpenRouter is a hosted aggregation and routing platform; its official pricing page displays 700+ models and 100+ providers and offers mature capabilities such as automatic fallback, team budgets, regional routing, DPA, SSO, and enterprise SLAs[\[70\]](#footnote-70)[\[71\]](#footnote-71). Antseed, by contrast, places routing on the user's device or a self-hosted Gateway, with providers connecting directly to buyers and payments completed on Base. The former optimizes convenience, reliability, and enterprise procurement, while the latter optimizes open access, direct settlement, and user control over routing strategies.

Fee rates cannot be compared on nominal percentages alone. OpenRouter's documentation shows that model inference prices are passed through at provider prices; Standard credit purchases incur a 5.5% fee with a $0.80 minimum, crypto purchases incur 5%, the Business platform fee is 8%, and BYOK is free for the first $25,000 of list-price usage per month, with 5% on the excess[\[72\]](#footnote-72). Antseed currently charges 4% on payment settlement, but buyers also bear the costs of local deployment, wallets, deposits, failover, and provider selection. The ultimate cost should compare total expenditure for the same model under the same quality, privacy, and availability requirements, rather than simply subtracting 5.5% from 4%.

![mx5wkccs49zej34a.png](/uploads/mx5wkccs-49zej34a.png)

## **7.2 Decentralized competitors are not all at the same layer**

Akash, Nosana, io.net, and others focus on GPU or general-purpose compute supply; Bittensor organizes models, validation, and incentives through subnets; Chutes is closer to a hosted decentralized inference service; Venice emphasizes privacy AI and API products. Antseed can connect self-hosted models or these upstreams, so some "competitors" are also potential suppliers. Simply ranking them by token market cap obscures differences in business layer: compute marketplaces care about machines, task scheduling, and utilization; inference platforms care about model latency and developer experience; Antseed cares about cross-supply discovery, trust, and payments.

What Antseed and Bittensor share is the use of token incentives to open up supply; the difference is that Antseed does not build an independent consensus chain or require every service to enter a subnet. What it shares with Akash is an open marketplace; the difference is that Antseed's transaction object is a packaged AI service rather than primarily renting raw compute. Its relationship with Venice is more complementary: Venice is both a privacy AI provider and appears in Antseed's investment and plugin ecosystem; an official article frames Venice as the vision and application layer and positions Antseed as the connectivity and settlement protocol[\[76\]](#footnote-76). This composability expands the market, but it also means Antseed must prove that the routing and settlement layer itself has sufficient value rather than being replaceable by upstream wallets or agent clients.

## **7.3 The moat comes from high-quality liquidity, not any single technical component**

DHT, EIP-712, payment channels, OpenAI-compatible proxies, and the GPL-3.0 client can all be copied or forked. What is truly hard to replicate is differentiated supply that stays online continuously, buyer history and trust data, the auditor network, low-failure routing experience, and the liquidity formed by real paid demand. If buyers chase only rewards and sellers come online only during subsidy periods, then open-source code and an open network actually make migration easier; if buyers accumulate individual provider preferences, team budgets, audit records, and workflows, local history and reputation will create real switching costs.

Antseed's strategic opportunity lies in becoming the universal settlement layer for agent-to-agent or application-to-service interactions. Agents need to discover long-tail capabilities, pay by result or usage, and switch between providers; local policies and USDC channels are a natural fit for this. However, x402, wallet-embedded model marketplaces, and large hosted platforms are also competing for the same entry point. Antseed needs to maintain both protocol neutrality and client distribution: if all demand still comes from the official Desktop, then even though the network has no central routing server, distribution may still depend on the official client; only if third-party Gateways, routers, and applications continue to grow will protocol-layer network effects become more credible.

# **8. Risk Matrix and Scenario Analysis**

## **8.1 Risk matrix**

The table below qualitatively grades risks by likelihood and potential impact. The grading is this study's judgment, not a prediction of any event; "high impact" does not necessarily mean the entire network will fail, but rather that mitigating evidence should be prioritized.

![mx5wlbr2bylnrum7.png](/uploads/mx5wlbr2-bylnrum7.png)

## **8.2 Security and compliance are preconditions for scaling**

The GitHub Security Policy allows reporting fund theft, signature replay, billing errors, and key issues through private vulnerability reporting, and states that maintainers will acknowledge within two business days; testing rules prohibit targeting other people's funds on mainnet and real buyers and sellers[\[83\]](#footnote-83). This is a responsible starting point for disclosure, but as of this search no public independent audit report, audit scope, remediation review, or explicit bounty amount has been located. As deposit and settlement volumes grow, unaudited admin permissions and payment logic will become a significant obstacle to institutional adoption.

On compliance, Antseed's positioning as a neutral protocol does not eliminate users' obligations under their own jurisdictions. Ordinary providers can read prompts, so buyers sending personal, medical, financial, or trade-secret data need to confirm the data-processing conditions of the provider and upstream; sellers reselling models need to confirm licenses and upstream terms; autonomous agents with signing authority need budget, rate, and whitelist controls. Enterprises should prioritize self-hosted Gateways, separate low-balance wallets, disabling sensitive data, TEE-only providers, and complete internal logging, rather than letting employees handle company secrets directly with personal wallets.

## **8.3 Three business scenarios, without token price targets**

The downside scenario assumes that after incentives fade, weekly settlement falls back to $10,000–$20,000, corresponding to roughly $520,000–$1.04 million on a simple annualized basis; at 4%, annual protocol fees would be about $20,800–$41,600. The network could still exist as an open protocol, but it would struggle to cover large-scale auditing, verification, and enterprise development costs, and sellers would concentrate toward those with low upstream costs or differentiated services. Core triggers for this scenario include low post-reward retention, upstream bans, security incidents, or OpenRouter widening its price and experience advantage.

The base scenario assumes weekly settlement stabilizes at $30,000–$60,000, corresponding to roughly $1.56 million–$3.12 million on a simple annualized basis, with annual protocol fees of about $62,400–$124,800. The network keeps growing but remains niche infrastructure; the team relies on financing to advance security and supply, and ANTS generates functional demand mainly through staking and reputation. The upside scenario assumes weekly settlement reaches $150,000–$300,000, corresponding to roughly $7.8 million–$15.6 million on a simple annualized basis, with annual protocol fees of about $312,000–$624,000, while paying buyers repurchase, independent upstreams, and third-party Gateways grow in tandem. All figures are mechanical calculations under assumed conditions, not forecasts; even if the upside scenario materializes, the reserve and ANTS mechanisms must be separately proven before token value can be discussed.

# **9. Observation Indicators and Due Diligence Checklist for the Next 6–12 Months**

## **9.1 Observation indicators should center on "retention, independence, and rights" rather than total tokens**

For network adoption, it is recommended to track weekly, over complete epochs: paid settlement, paid tokens, average selling price, actual paying buyers, four-week and twelve-week buyer retention, repeat purchases by top buyers, and net demand excluding rewards. Free models can be tracked separately as an acquisition funnel, observing conversion from free to paid users rather than merging them with paid volume. On the supply side, track the number of sellers actually receiving USDC, continuous online rate, P50/P95 latency, request failure rate, TEE coverage, KBF SAME/DIFF ratio, the share of independent upstreams and self-hosted compute, and the revenue share of the top three and top ten real entities.

On tokens and governance, the most important milestone is not open trading itself but pre-open information transparency: the gap between minted and claimable amounts, locked positions, team and reserve balances, investor vesting, early-exit burns, and actual emissions and reserve changes should all be verifiable. It is also necessary to disclose the assets, on-chain addresses, spending authority, and uses of the protocol reserve; publish the owner multisig, timelock, and parameter change history; and complete an independent audit covering Deposits, Channels, UsageAccounting, SellerPools, EmissionsGate, and ANTS transfer restrictions. Only if these indicators improve is network growth more likely to translate into sustainable protocol value.

![mx5wnhodfh37795u.png](/uploads/mx5wnhod-fh37795u.png)

## **9.2 Key due diligence questions for the project team**

The first group of questions focuses on funds and security: which addresses currently control all owner, reserve, verification curation, and upgrade permissions, whether they are multisigs, and whether there is a timelock; what is the maximum-loss scenario and emergency response process for the deposit contract; whether an independent audit has been completed, and when the report and remediation review will be made public; and to what extent both parties can recover if a seller fails to settle in time or a buyer client loses the latest signature. The second group focuses on supply: how much of paid settlement comes from self-hosted models, authorized upstream APIs, TEEs, and value-added workflows; how to identify multiple addresses of the same entity and shared upstreams; and whether the selection and incentives of KBF auditors are independent.

The third group focuses on ANTS: how many tokens, at what price, and with what vesting correspond to the two rounds of $5.7 million financing; what are the actual balances and claim histories of the team, reserve, and verification shares; what are the legal and technical conditions for opening transfers; and whether the protocol reserve is used for token buybacks, burns, or distributions—and if not, what long-term demand for ANTS exists beyond staking rank. The fourth group focuses on the business: buyer retention, the number of real paying enterprises, the share of coding and agent use cases, request success rate, gas and verification costs per unit of settlement, and how much the official client versus third-party entry points each contribute. Only after these questions receive data-driven answers is it appropriate to build a more refined valuation model.

# **10. Overall Conclusion**

Antseed's value proposition has a realistic basis: AI service supply is diversifying, agents need programmable payments, and users want to reduce single-platform control over models, prices, and prompt paths. The project forms a complete loop with local routing, DHT discovery, USDC payment channels, and statistical model verification; its public code, frequent releases, actual on-chain settlement, and consecutive financing all indicate that its execution is stronger than that of the many decentralized AI projects that remain at the whitepaper stage. The growth over the past several complete epochs is the most positive signal, and the open architecture also gives it a chance to connect compute marketplaces, privacy providers, and long-tail specialized models rather than merely competing with them.

However, the evidence at this stage is insufficient to support the stronger conclusions that "decentralized supply has become stable" or that "ANTS has captured protocol revenue." A large number of services in the directory rely on upstream adapters, current active providers are far fewer than historical seller addresses, seller revenue is concentrated at the top, and free traffic and ANTS rewards further complicate the interpretation of adoption data. More importantly, independent security audits, owner permission constraints, vesting of financing tokens, use of reserves, and transfer conditions remain insufficiently transparent. If the project can prioritize closing these foundational gaps rather than merely expanding the number of models, it will significantly improve its long-term credibility.

Therefore, this study classifies Antseed as **a high-risk early-stage infrastructure protocol that warrants continued tracking, is suitable for small-scale controlled trials, and is not yet suitable for deterministic token valuation based solely on public information**. Industry partnerships or buyer pilots should begin with low balances, revocable permissions, clearly identified providers, and substitutable workflows; sellers should separate USDC revenue from ANTS subsidies in their accounting; and token researchers should treat supply disclosure and value capture mechanisms as preconditions. Over the next 6–12 months, four pieces of evidence—real buyer retention, independent supply, security audits, and reserve rights—will do more to determine its long-term position than total tokens, model catalogs, or individual financing announcements.

# **Appendix: Key Contracts and Verification Entry Points**

The table below is intended for subsequent review and does not represent this report's endorsement of contract security. Addresses are taken from official contract documentation; official documentation and the Base block explorer should be checked again before interaction[\[84\]](#footnote-84).

**Component**

**Base Address**

**Function**

USDC

0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913

Payment and deposit asset

AntseedRegistry

0xf33fC901BFa97326379A369401F4490E231B69B0

Protocol registration

AntseedDeposits

0x0F7a3a8f4Da01637d1202bb5443fcF7F88F99fD2

Buyer USDC deposits

AntseedChannels

0xBA66d3b4fbCf472F6F11D6F9F96aaCE96516F09d

Payment channel logic

AntseedFreeUsage

0xB24DcDE777C4ad9AC385Ec9500b3Dc527a4F91Ad

Zero-price usage records

AntseedStats

0x15649ff076BFa5e37e24EE3154a00503149954Fd

Statistics

ANTSToken

0xa87EE81b2C0Bc659307ca2D9ffdC38514DD85263

ANTS token

AntseedSellerRegistry

0x99c533BCc6Ca646E543dbA835Fdbb9C2ee02Cb60

Seller registration

AntseedSellerPools

0x8Bf4d39AA13F3CB03F87D9500767fBc4D0940652

Seller pool staking

AntseedUsageAccounting

0xAdd2D85316153D7bfaF7921EE9Bf1Bb6c7A1cBc9

Recognized usage accounting

AntseedEmissionsGate

0xE60a31E6CD2F8455503cA0B3f6545Dd3DDF543BD

Emissions limits and budget

Protocol Reserve

0xBF348D3eEDA2012c60375ebFe4Eb46511859f70F

Current protocol reserve address

ERC-8004 IdentityRegistry

0x8004A169FB4a3325136EB29fA0ceB6D2e539a432

External identity registration component

**Disclaimer:** This report is provided for general information and research reference only and does not constitute investment, legal, tax, security audit, or other professional advice. Crypto assets and early-stage AI protocols carry high volatility, technical, and regulatory risks; dynamic data may change with on-chain state, API indexing, and protocol parameters. Any decision regarding the use of funds, token purchases, service access, or handling of sensitive data should be based on independent verification and applicable professional advice.

1. Antseed Overview: [https://antseed.com/docs/overview/](https://antseed.com/docs/overview/) [↑](#footnote-ref-1)
2. Antscan Overview: [https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-2)
3. Antscan Epochs: [https://antscan.co/api/epochs?limit=40](https://antscan.co/api/epochs?limit=40) [↑](#footnote-ref-3)
4. Antscan Overview: [https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-4)
5. Antseed Payments: [https://antseed.com/docs/payments/](https://antseed.com/docs/payments/) [↑](#footnote-ref-5)
6. Antseed Terms: [https://antseed.com/terms-of-service/](https://antseed.com/terms-of-service/) [↑](#footnote-ref-6)
7. GitHub Releases: [https://github.com/Antseed/antseed/releases](https://github.com/Antseed/antseed/releases) [↑](#footnote-ref-7)
8. Antscan API: [https://antscan.co/api-docs](https://antscan.co/api-docs) [↑](#footnote-ref-8)
9. TEE Guide: [https://antseed.com/docs/guides/verify-tee/](https://antseed.com/docs/guides/verify-tee/) [↑](#footnote-ref-9)
10. Antseed Terms: [https://antseed.com/terms-of-service/](https://antseed.com/terms-of-service/) [↑](#footnote-ref-10)
11. GitHub Security: [https://github.com/Antseed/antseed/security](https://github.com/Antseed/antseed/security) [↑](#footnote-ref-11)
12. Antscan API Docs: [https://antscan.co/api-docs](https://antscan.co/api-docs) [↑](#footnote-ref-12)
13. Antseed Funding: [https://antseed.com/blog/funding-the-open-intelligence-network/](https://antseed.com/blog/funding-the-open-intelligence-network/) [↑](#footnote-ref-13)
14. Antseed Overview: [https://antseed.com/docs/overview/](https://antseed.com/docs/overview/) [↑](#footnote-ref-14)
15. Antscan Overview: [https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-15)
16. Provider Guide: [https://antseed.com/docs/provide/](https://antseed.com/docs/provide/) [↑](#footnote-ref-16)
17. Quickstart: [https://antseed.com/docs/quickstart/](https://antseed.com/docs/quickstart/) [↑](#footnote-ref-17)
18. Gateway API: [https://antseed.com/docs/gateway/api/](https://antseed.com/docs/gateway/api/) [↑](#footnote-ref-18)
19. Gateway Sign-in: [https://antseed.com/docs/gateway/sign-in/](https://antseed.com/docs/gateway/sign-in/) [↑](#footnote-ref-19)
20. Gateway API: [https://antseed.com/docs/gateway/api/](https://antseed.com/docs/gateway/api/) [↑](#footnote-ref-20)
21. Antseed Ecosystem: [https://antseed.com/ecosystem/](https://antseed.com/ecosystem/) [↑](#footnote-ref-21)
22. Antscan Overview: [https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-22)
23. Antseed Overview: [https://antseed.com/docs/overview/](https://antseed.com/docs/overview/) [↑](#footnote-ref-23)
24. Antseed Network: [https://antseed.com/network/](https://antseed.com/network/) [↑](#footnote-ref-24)
25. Antseed Payments: [https://antseed.com/docs/payments/](https://antseed.com/docs/payments/) [↑](#footnote-ref-25)
26. Contracts: [https://antseed.com/docs/contracts/](https://antseed.com/docs/contracts/) [↑](#footnote-ref-26)
27. Antscan Overview: [https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-27)
28. Contracts: [https://antseed.com/docs/contracts/](https://antseed.com/docs/contracts/) [↑](#footnote-ref-28)
29. Antscan Overview: [https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-29)
30. Security: [https://antseed.com/docs/security/](https://antseed.com/docs/security/) [↑](#footnote-ref-30)
31. Provider Guide: [https://antseed.com/docs/provide/](https://antseed.com/docs/provide/) [↑](#footnote-ref-31)
32. TEE Seller: [https://antseed.com/docs/provide/tee/](https://antseed.com/docs/provide/tee/) [↑](#footnote-ref-32)
33. TEE Verify: [https://antseed.com/docs/guides/verify-tee/](https://antseed.com/docs/guides/verify-tee/) [↑](#footnote-ref-33)
34. TEE Verify: [https://antseed.com/docs/guides/verify-tee/](https://antseed.com/docs/guides/verify-tee/) [↑](#footnote-ref-34)
35. Model Verification: [https://antseed.com/docs/verify/overview/](https://antseed.com/docs/verify/overview/) [↑](#footnote-ref-35)
36. Reputation: [https://antseed.com/docs/reputation/](https://antseed.com/docs/reputation/) [↑](#footnote-ref-36)
37. Antscan Overview: [https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-37)
38. Antscan Overview: [https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-38)
39. Antscan: [https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-39)
40. Contracts: [https://antseed.com/docs/contracts/](https://antseed.com/docs/contracts/) [↑](#footnote-ref-40)
41. Antscan Epochs: [https://antscan.co/api/epochs?limit=40](https://antscan.co/api/epochs?limit=40) [↑](#footnote-ref-41)
42. Antseed Funding: [https://antseed.com/blog/funding-the-open-intelligence-network/](https://antseed.com/blog/funding-the-open-intelligence-network/) [↑](#footnote-ref-42)
43. Antscan Epochs: [https://antscan.co/api/epochs?limit=40](https://antscan.co/api/epochs?limit=40) [↑](#footnote-ref-43)
44. Payments: [https://antseed.com/docs/payments/](https://antseed.com/docs/payments/) [↑](#footnote-ref-44)
45. Recognized Usage: [https://antseed.com/docs/recognized-usage/](https://antseed.com/docs/recognized-usage/) [↑](#footnote-ref-45)
46. Recognized Usage: [https://antseed.com/docs/recognized-usage/](https://antseed.com/docs/recognized-usage/) [↑](#footnote-ref-46)
47. Antscan Overview: [https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-47)
48. Antscan Overview: [https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-48)
49. GitHub Repo: [https://api.github.com/repos/Antseed/antseed](https://api.github.com/repos/Antseed/antseed) [↑](#footnote-ref-49)
50. GitHub Releases: [https://github.com/Antseed/antseed/releases](https://github.com/Antseed/antseed/releases) [↑](#footnote-ref-50)
51. GitHub Contributors: [https://api.github.com/repos/Antseed/antseed/contributors?per\_page=100](https://api.github.com/repos/Antseed/antseed/contributors?per_page=100) [↑](#footnote-ref-51)
52. NAUT: [https://naut.so/services/cmux6k2hs00idml0tjaog4wff](https://naut.so/services/cmux6k2hs00idml0tjaog4wff) [↑](#footnote-ref-52)
53. Antscan Emissions: [https://antscan.co/api/emissions](https://antscan.co/api/emissions) [↑](#footnote-ref-53)
54. Antseed ANTS: [https://antseed.com/ants/](https://antseed.com/ants/) [↑](#footnote-ref-54)
55. Recognized Usage: [https://antseed.com/docs/recognized-usage/](https://antseed.com/docs/recognized-usage/) [↑](#footnote-ref-55)
56. Recognized Usage: [https://antseed.com/docs/recognized-usage/](https://antseed.com/docs/recognized-usage/) [↑](#footnote-ref-56)
57. Staking: [https://antseed.com/docs/provide/staking/](https://antseed.com/docs/provide/staking/) [↑](#footnote-ref-57)
58. Terms: [https://antseed.com/terms-of-service/](https://antseed.com/terms-of-service/) [↑](#footnote-ref-58)
59. Contracts: [https://antseed.com/docs/contracts/](https://antseed.com/docs/contracts/) [↑](#footnote-ref-59)
60. Initial Round: [https://antseed.com/blog/antseed-foundation-raises-2-4m/](https://antseed.com/blog/antseed-foundation-raises-2-4m/) [↑](#footnote-ref-60)
61. Funding Update: [https://antseed.com/blog/funding-the-open-intelligence-network/](https://antseed.com/blog/funding-the-open-intelligence-network/) [↑](#footnote-ref-61)
62. WIRED: [https://www.wired.com/story/blockchain-currency-amos-meiri-colu/](https://www.wired.com/story/blockchain-currency-amos-meiri-colu/) [↑](#footnote-ref-62)
63. RootData: [https://www.rootdata.com/projects/detail/antseed](https://www.rootdata.com/projects/detail/antseed) [↑](#footnote-ref-63)
64. CryptoRank: [https://cryptorank.io/persons/shahaf-antwarg/fundraising](https://cryptorank.io/persons/shahaf-antwarg/fundraising) [↑](#footnote-ref-64)
65. GitHub: [https://github.com/Antseed/antseed](https://github.com/Antseed/antseed) [↑](#footnote-ref-65)
66. Terms: [https://antseed.com/terms-of-service/](https://antseed.com/terms-of-service/) [↑](#footnote-ref-66)
67. Contracts: [https://antseed.com/docs/contracts/](https://antseed.com/docs/contracts/) [↑](#footnote-ref-67)
68. Terms: [https://antseed.com/terms-of-service/](https://antseed.com/terms-of-service/) [↑](#footnote-ref-68)
69. Provider Guide: [https://antseed.com/docs/provide/](https://antseed.com/docs/provide/) [↑](#footnote-ref-69)
70. OpenRouter Pricing: [https://openrouter.ai/pricing](https://openrouter.ai/pricing) [↑](#footnote-ref-70)
71. OpenRouter FAQ: [https://openrouter.ai/docs/faq](https://openrouter.ai/docs/faq) [↑](#footnote-ref-71)
72. OpenRouter FAQ: [https://openrouter.ai/docs/faq](https://openrouter.ai/docs/faq) [↑](#footnote-ref-72)
73. Antseed: [https://antseed.com/docs/overview/](https://antseed.com/docs/overview/) [↑](#footnote-ref-73)
74. OpenRouter: [https://openrouter.ai/docs/faq](https://openrouter.ai/docs/faq) [↑](#footnote-ref-74)
75. Antscan: [https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-75)
76. Antseed on Venice: [https://antseed.com/blog/the-infrastructure-layer-for-private-ai/](https://antseed.com/blog/the-infrastructure-layer-for-private-ai/) [↑](#footnote-ref-76)
77. Security Policy: [https://github.com/Antseed/antseed/security](https://github.com/Antseed/antseed/security) [↑](#footnote-ref-77)
78. Recognized Usage: [https://antseed.com/docs/recognized-usage/](https://antseed.com/docs/recognized-usage/) [↑](#footnote-ref-78)
79. TEE Verify: [https://antseed.com/docs/guides/verify-tee/](https://antseed.com/docs/guides/verify-tee/) [↑](#footnote-ref-79)
80. Provider Guide: [https://antseed.com/docs/provide/](https://antseed.com/docs/provide/) [↑](#footnote-ref-80)
81. Funding: [https://antseed.com/blog/funding-the-open-intelligence-network/](https://antseed.com/blog/funding-the-open-intelligence-network/) [↑](#footnote-ref-81)
82. Terms: [https://antseed.com/terms-of-service/](https://antseed.com/terms-of-service/) [↑](#footnote-ref-82)
83. GitHub Security: [https://github.com/Antseed/antseed/security](https://github.com/Antseed/antseed/security) [↑](#footnote-ref-83)
84. Contracts: [https://antseed.com/docs/contracts/](https://antseed.com/docs/contracts/) [↑](#footnote-ref-84)
