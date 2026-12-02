---
title: "ANTSEED 开放 AI 推理流动性网络"
date: "2026-12-02"
category: "essay"
excerpt: ""
tags:
  - "研究报告"
draft: false
---

# **执行摘要**

Antseed 是一个运行在 Base 之上的点对点 AI 服务发现、路由与结算网络，而不是一条新的独立公链。买家在本地运行路由代理，通过 BitTorrent DHT 发现服务，与卖家建立加密连接，再以 USDC 支付通道结算；提示词和模型输出不写入区块链。该项目试图把 OpenRouter 一类平台所控制的供给准入、请求路由和收费关口，拆分为开放服务目录、本地策略和链上支付协议[\[1\]](#footnote-1)。这一设计具有清晰的问题意识：当模型与 agent 数量增加时，路由层本身会成为高价值基础设施，而中心化聚合器同时也形成供给审查、数据可见性和平台收费的单点。

本研究的核心判断是：**Antseed 已越过“只有概念和代币”的阶段，但仍处于产品、规则和供给结构快速变化的高风险早期。** GPL-3.0 主仓库、Desktop、CLI、团队 Gateway、OpenAI/Anthropic 兼容接口、Intel TDX 验证和 Base 主网结算均已公开存在；截至数据快照，Antscan 记录累计总支付结算约 **465,739.63 USDC**、协议费约 **18,543.00 USDC**、44,039 个买家地址和 322 个卖家地址，付费输入与输出合计约 **1.173 万亿 token**[\[2\]](#footnote-2)。这些证据支持“网络已被真实使用”，但不能自动证明所有地址都是独立用户、所有服务都是自托管算力，或当前增长在激励下降后仍能持续。

增长斜率值得重视。最近四个完整周期，即 epoch 29–32，合计结算约 **106,928.70 美元**，较 epoch 25–28 的约 30,751.85 美元增长 **247.7%**；最近完整 epoch 32 的结算额为 **36,636.77 美元**，简单乘以 52 得到约 **190.5 万美元**年化结算规模[\[3\]](#footnote-3)。该年化只是把单周机械外推，不是收入预测。与此同时，免费 token 约占累计总量的 **23.2%**，付费请求与奖励积分又可能受到 ANTS 排放刺激；当前快照只有 26 个 DHT active providers，而历史卖家地址为 322 个，说明历史参与、当前在线和持续创收是三种不同口径[\[4\]](#footnote-4)。

ANTS 的价值捕获是本项目最容易被误读的部分。当前主网支付协议费为 4%，费用进入 protocol reserve；服务条款同时明确，ANTS 不赋予持有人分红、收入分成、赎回、公司所有权或公司治理权利，且转账仍受限制[\[5\]](#footnote-5)[\[6\]](#footnote-6)。因此，USDC 结算增长可以证明协议使用，却不能直接等同于 ANTS 持有人现金流。代币的研究重点应从“何时上涨”转为四个可核验问题：储备资产最终由谁控制、是否形成透明且可持续的代币机制、转账开放的条件是什么、两轮融资对应的 ANTS 数量和解锁安排是什么。

综合评估如下。评分属于本研究的主观框架，5 分代表同类早期项目中较成熟，不代表投资评级。

![mx5whx1vov4laoyx.png](/uploads/mx5whx1v-ov4laoyx.png)


对产业观察者而言，Antseed 最值得跟踪的不是“去中心化 OpenRouter”这一标签，而是它能否把开放供给转化为稳定、可验证、具有价格优势的服务。对潜在卖家而言，USDC 净收入、上游成本、在线率和 ANTS 奖励应分别计算，不能把补贴当作永久毛利。对潜在买家而言，小额试用、预算限制、提供方固定、TEE-only 策略和敏感数据分级比单纯比较标价更重要。对 ANTS 研究者而言，在转让机制、融资归属和储备用途透明之前，任何基于流通市值或协议费倍数的估值都缺乏足够公开依据。

# **一、研究范围、方法与证据边界**

## **1.1 资料范围与数据口径**

本研究覆盖 Antseed 官网与文档、公开 GitHub 代码和发布记录、Base 合约说明、Antscan 公共 API、官方融资公告、服务条款、团队公开履历、竞品官方资料及可检索的第三方报道。动态网络数据统一采用 2026 年 12 月 2 日的 Antscan 快照，主要包括 overview、daily、epochs 和 emissions 接口；API 文档说明其数据来自链上索引与本地 DHT 采集，因此本报告把结算、费用和地址数据视为可复核的链上索引口径，把在线 peer、offering 和服务数视为时点网络观测，而不是永久状态[\[12\]](#footnote-12)。

研究过程中，官网页面、搜索缓存和不同统计站曾出现 epoch 23、25、28 与 33 等不一致状态。为避免把不同日期拼成同一组结论，正文趋势与集中度均使用同一快照；官方 2026 年 12 月 1 日融资公告中的“40k+ 用户、1.4 万亿 token、3.64 万美元周结算”只作为项目方自报口径，与随后抓取的 API 数据交叉检查[\[13\]](#footnote-13)。本研究未直接运行完整桌面客户端进行长期服务质量测试，也未对全部合约字节码逐笔重建，因此不对实际延迟、失败率和所有地址的资金完整性作超出资料的保证。

## **1.2 证据等级与分析方法**

报告采用五类证据：A 类为官方协议文档、合约参数和源代码；B 类为公共链上索引、DHT 快照和 GitHub API；C 类为项目方公告中的业务与融资陈述；D 类为合作方、投资机构或权威媒体的交叉印证；E 类为一般数据库、社区与二手研究。项目方披露的“节省 60%”“活跃用户”等营销口径不会被改写成独立事实。对团队履历等无法仅从协议代码证明的内容，优先寻找 WIRED、RootData 等多源记录，并明确其属于履历交叉验证而非对当前经营能力的保证。

量化分析主要回答三个问题：增长是否同时出现在结算额与付费 token 上，免费与付费流量是否被混用，收入是否集中于少数地址。集中度按 Antscan 返回的头部地址计算：卖方以扣除协议费后的累计净结算为分母，买方以累计总支出为分母。地址集中度不是实体集中度，同一主体可控制多个地址，多个用户也可能共用一个 Gateway 钱包；因此它只能作为网络结构的预警信号，不能直接推断某一公司控制了多少真实市场份额。

# **二、项目定位与产品体系**

## **2.1 Antseed 解决的不是算力生产，而是智能服务流通**

Antseed 把自身定位为“open intelligence network”或推理流动性网络。其供给可以是本地开源模型、专业推理服务、TEE 节点、微调模型、图像与视频服务、领域技能或 agent；因此它并不等同于 GPU 租赁市场。Akash、Nosana 和 io.net 主要组织算力，Bittensor 组织子网激励，Antseed 则试图让任何已经能够产生 AI 输出的主体被发现、被选择并获得付款[\[14\]](#footnote-14)。这一层级选择降低了自建共识和全球算力调度的复杂度，也使它可以聚合其他基础设施，而不是必须与其逐一争夺同一批 GPU。

开放供给的优势是长尾与快速扩展，弱点是服务质量天然异质。一个提供方可能运行自托管模型，也可能把请求转发给上游 OpenAI-compatible API。当前 DHT 快照中，openai 插件关联 **59 个卖家与 1,661 个 offerings**，是最大的已标注提供方类型；这不能被解读为 59 个独立 OpenAI 节点，也不能证明其余卖家都自有 GPU[\[15\]](#footnote-15)。官方提供方文档明确要求“增加价值而非转售访问”，并称原始 API 或订阅凭证转售不是预期用途、可能违反上游条款，这说明项目方已认识到供给真实性与授权边界是网络长期成立的关键[\[16\]](#footnote-16)。

## **2.2 Desktop、CLI 与 Gateway 构成三层入口**

Desktop 面向个人用户，把本地路由、钱包、模型浏览和聊天封装为桌面应用；CLI 面向开发者和提供方，暴露 buyer proxy、seller、插件、质押和奖励命令；Gateway 面向团队，将内部 API Key、成员、工作区、预算与日志放在自托管控制台。买家工具连接本地或团队端点，沿用 OpenAI Chat Completions、Responses 或 Anthropic Messages 的调用习惯，从而降低 Claude Code、Codex、OpenCode、Cursor 等工具的迁移成本[\[17\]](#footnote-17)[\[18\]](#footnote-18)。从分发策略看，兼容现有工具比要求用户迁入全新 Web3 钱包界面更合理，agent 和编码工具也天然具有高频、可计量和自动支付的特征。

Gateway 的出现使 Antseed 不再只是极客 CLI 实验。其控制台支持 passkey、钱包和自配置 OIDC，API Key 可设置预算、到期时间与路由策略，还可通过 x402 为独立身份充值[\[19\]](#footnote-19)[\[20\]](#footnote-20)。但这些功能主要把企业管理能力放在用户自托管网关上，不等于 Antseed 提供中心化 SLA、数据处理协议或责任兜底。首次打开一次性 setup link 的人会成为组织 owner，文档要求尽快认领；恢复链接也可重置访问方式，说明团队部署中的链接保管、网关主机安全和运维流程同样关键。

## **2.3 插件生态扩大供给，也引入上游依赖**

公开代码包含 local LLM、OpenAI-compatible、Anthropic、Venice、fal、Runware、图像、视频和路由等插件。Local LLM 插件可以把 Ollama、llama.cpp 或其他兼容服务接入网络，API 插件则把已有上游能力重新包装为 Antseed 服务。插件化是供给扩张的有效方式：卖家不必为每个模型修改核心协议，买家也能通过同一本地端点访问文本、图像和视频。官方生态目录同时声明，列表仅用于发现，不构成背书、验证或批准，原始 API Key 转售和订阅凭证共享不属于其希望发展的生态[\[21\]](#footnote-21)。

由此形成一个重要研究结论：**服务数量不是独立算力数量，模型名称也不是供给真实性证明。** 一个卖家可发布数百个服务，一个上游也可被多个卖家依赖；当上游限流、封禁或调整价格时，表面上分散的卖家可能同时失效。评估网络韧性需要观察独立上游、硬件所有权、地理分布、实际并发、故障相关性和替代供给，而不能只看 893 个 unique services 或 2,005 个 active offerings 的目录规模[\[22\]](#footnote-22)。

# **三、技术架构、支付与信任机制**

## **3.1 五层架构把请求路径与链上状态分开**

Antseed 的协议可分为 Discovery、Transport、Metering、Payments 和 Reputation 五层。发现层利用 BitTorrent DHT 发布签名卖方元数据；传输层通过加密 TCP 或 WebRTC 建立买家与卖家连接；计量层记录请求、token 和签名用量；支付层在 Base 上处理 USDC 存款与支付授权；声誉层在买家本地结合历史、质押、身份、用量和模型验证计算选择分数[\[23\]](#footnote-23)。请求不经过 Antseed 的中心化路由服务器，提示词和输出也不上链；链上保存的是存款、支付授权、用量汇总、质押和奖励等可验证状态[\[24\]](#footnote-24)。

![](/uploads/mx5wf7g8-c2dk0pfc.png)

_图 1：Antseed 五层协议架构_

这一架构的优势不是“所有环节都已去中心化”，而是把最关键的平台权力拆开了：服务目录不依赖单一网站，路由策略在本地执行，付款依据可由双方签名和合约复核。买家仍然依赖 DHT 引导节点、Base RPC、上游模型、卖家在线情况和本地客户端安全；官网和浏览器也仍是重要发现入口。更准确的说法是，Antseed 降低了中心化聚合器对请求路径和收费的必要性，而不是消除了所有基础设施依赖。

## **3.2 支付通道降低逐请求上链成本，但引入签名与结算责任**

买家先把 USDC 存入 AntseedDeposits。首次访问付费服务时，卖家通过 HTTP 402 返回条款；买家随后签署 ReserveAuth 以预留额度，并用累计 SpendingAuth 授权不断增加的应付金额。卖家可以凭最新有效签名 settle 或 close，旧签名被更高累计额度替代。AntseedChannels 负责验证支付通道逻辑，本身不持有 USDC；实际资金由存款合约管理。新通道首次签名设有 1 USDC 上限，用于降低新关系中的意外授权风险[\[25\]](#footnote-25)[\[26\]](#footnote-26)。

支付通道适合高频推理，因为每次请求不必分别支付链上 gas，双方只在必要时链上结算。不过，它把“即时 API 调用”变成“链下累计债权＋链上最终结算”：卖家需要安全保存最新签名、监控通道期限并及时结算，买家需要控制预留额度、余额和本地密钥。当前快照的 880,026 次结算事件对应约 46.57 万美元总结算，平均每次约 **0.529 美元**，显示网络包含大量小额结算；平均值并不代表单次 AI 请求价格，因为一次结算可对应多笔请求[\[27\]](#footnote-27)。

当前 Base 主网协议费为 **4%**，源码默认值曾为 2%，owner 可以调整且硬上限为 10%；历史累计协议费约 18,543 美元，对总结算的有效比例约 **3.9814%**，与费率曾变化相容[\[28\]](#footnote-28)[\[29\]](#footnote-29)。免费服务通过 AntseedFreeUsage 记录零价格用量，不发生 USDC 转移。这个设计有利于服务试用和声誉冷启动，但也意味着“token 总量”不能直接代表商业需求，费用调整权限也不能被描述为永久不变的去中心化承诺。

## **3.3 加密、身份与隐私：减少中间人，不等于无人可见**

节点使用 secp256k1 密钥，EVM 地址同时承担 PeerId 和支付签名身份。协议消息与身份使用 EIP-191 personal\_sign，ReserveAuth、SpendingAuth 和 FreeUsage 等结构化授权使用 EIP-712；加密 TCP 使用 X25519 与 AES-256-GCM，WebRTC 依赖 DTLS。Desktop 通过 Electron safeStorage 和操作系统钥匙串保护密钥；CLI 默认 identity.key 在未启用加密时可能为明文，用户可配置 ANTSEED\_PASSPHRASE 或使用 ANTSEED\_IDENTITY\_HEX 等外部密钥方式[\[30\]](#footnote-30)[\[31\]](#footnote-31)。因此桌面易用性与服务器密钥管理需要采用不同安全基线，自动化 agent 尤其不应把长期高余额私钥直接放进不受控环境。

普通卖家仍能读取其所服务的提示词和输出。Antseed 移除的是中心化路由方对请求内容的可见性，而不是模型提供方处理明文的需求。对于广告 TEE 能力的卖家，买家可在付款前挑战其 Intel TDX 证明，并在本地依据 Intel DCAP 证书链验证；严格模式下，缺失或失败会阻止路由[\[32\]](#footnote-32)[\[33\]](#footnote-33)。这比普通平台“承诺不记录”更具可验证性，但买家必须实际开启 require-verifier，而不是把界面上的广告能力误认为强制隐私。

官方还明确列出两个边界：通过的证明只说明 attestation 时点的真实且 fresh 环境，缓存结论只在有限时间内复用；把每个响应字节绑定到 enclave 持有签名密钥仍是后续里程碑。TEE 证明执行环境，不证明模型身份，也不证明每次输出均由该环境生成[\[34\]](#footnote-34)。因此，敏感数据用户应把 TEE 视为降低运营商读取风险的强化措施，而不是绝对保密保证；模型验证、提供方身份和输出正确性仍需独立判断。

## **3.4 KBF 与本地声誉是统计风控，不是逐次模型保证**

Knowledge Boundary Fingerprinting 通过向服务提出一组新鲜问题，并比较其错误模式与目标模型参考错误率，判断服务更接近 SAME、DIFF 或 UNDETERMINED。每个服务每 epoch 通常使用约 100–500 个问题；DIFF 需要第二个独立审计者复测确认，证据发布到 IPFS，结果通常只在当前和下一 epoch 有效[\[35\]](#footnote-35)。该方法利用不同模型在冷门知识与错误分布上的差异，避免单纯信任卖家填写的模型名称，适合低成本、黑盒和持续抽查。

KBF 的局限来自统计推断本身。样本有限会产生 UNDETERMINED，代理同一模型的不同服务可能合理相似，模型提供方也可能在审计请求和真实请求之间采取不同策略。DIFF 会降低路由声誉与 ANTS 积分，但不会撤销卖家此前已提供服务所取得的 USDC。因而它更像持续声誉惩罚和买家过滤信号，而不是支付争议仲裁或逐响应正确性证明。对高风险任务，买家仍需采用输出测试、交叉模型验证、固定提供方和人工复核。

当前声誉公式中，power 权重为 70，表示卖方池锁定 ANTS 的网络份额；usage 权重为 30，表示上一完整 epoch 的认可用量份额；已验证 GitHub 或域名历史最多额外增加 20，freeModels 额外增加 5，总分封顶 100，已证明刷量者直接归零，再乘模型验证系数[\[36\]](#footnote-36)。搜索缓存曾出现 history 50、usage 20、power 10、identity 20 的旧版本，说明规则演进很快。质押权重提高可以强化经济约束，却也可能使资本多寡比长期服务质量更重要；其有效性取决于刷量识别、验证覆盖和买家是否真正按分数过滤。

# **四、网络采用、增长质量与供给结构**

## **4.1 当前规模：真实结算已发生，地址不等于活跃用户**

截至统一快照，Antscan 记录累计总支付结算 **465,739.63 USDC**，其中协议费 **18,543.00 USDC**，卖家净结算约 **447,196.63 USDC**；付费请求 33,878,241 次，免费请求 9,971,835 次，付费 token 约 1.173 万亿，免费 token 约 0.354 万亿，结算事件 880,026 次。买家地址为 44,039，卖家地址为 322，合计字段 totalUsers 为 44,361[\[37\]](#footnote-37)。这些数字表明协议不是空转测试网，但“地址”仍不等于经过身份验证的独立用户，更不等于当月留存客户；本报告因此不把 totalUsers 直接改写为月活或付费企业数。

DHT 时点观测为 **74 个 active peers、26 个 active providers、2,005 个 active offerings 和 893 个 unique services**[\[38\]](#footnote-38)。历史 322 个卖家地址与当前 26 个 active providers 的巨大差异，可能来自离线、发现口径、节点重启或不再经营，公开数据不足以逐一归因。研究上应把“曾经结算的卖家数”“当前可被 DHT 发现的提供方数”“本周实际获得收入的卖家数”分开跟踪，后者才最接近有效供给。

![mx5wj860of93irw0.png](/uploads/mx5wj860-of93irw0.png)

## **4.2 增长：结算与付费 token 同向加速，但基数仍小**

epoch 25–32 的结算额依次约为 5,281.62、5,119.80、6,814.08、13,536.35、20,964.24、23,882.89、25,444.81 和 36,636.77 美元；对应付费 token 从约 15.46B 增至 207.51B[\[41\]](#footnote-41)。两条曲线同步上行，降低了“只有金额上升而实际处理量不变”的解释。epoch 32 付费 token 较 epoch 31 增长约 **18.78%**，结算额环比增长约 **43.98%**；金额增速高于 token 增速，可能涉及模型组合、输入输出结构、单价或单位计费服务变化，不能仅凭汇总数据判断涨价。

![](/uploads/mx5wf9bl-8o45v3kx.png)

_图 2：最近八个完整 epoch 的结算与付费 token_

最近四个完整周期较之前四个周期增长约 247.7%，是最强的早期采用信号之一；epoch 32 年化结算约 190.5 万美元，与官方公告的 190 万美元 annual run rate 基本一致[\[42\]](#footnote-42)。但单周年化高度敏感：若最近一周包含短期激励、集中任务或少数买家工作负载，外推会高估稳定状态。更稳健的做法是观察八周移动平均、付费买家留存、无奖励用量和同一批买家的持续支出，而不是把最高完整周当作长期 run rate。

抓取时 epoch 33 尚未结束，已记录约 23,396.12 美元和 294.47B 付费 token。其 token 已超过 epoch 32，而金额尚低，可能反映周期进度、模型结构或价格差异；本报告不把未结束周期与完整周直接比较[\[43\]](#footnote-43)。这也说明 token 增长与美元增长不是同一指标，网络“处理量”可以因低价模型、缓存输入、免费额度和任务拆分而迅速扩大，商业分析应优先看付费金额、净收入和重复购买。

## **4.3 免费流量与 ANTS 激励使增长质量仍需验证**

免费 token 约占累计总量的 23.18%，免费请求约占总请求的 22.74%。官方文档显示，免费服务也可通过 AntseedFreeUsage 记录用量，部分免费模型还能带来声誉加分，而买家和卖家奖励又与认可付费用量相关[\[44\]](#footnote-44)[\[45\]](#footnote-45)。免费供给对获客和测试有实际价值，但它会提高网络总 token、请求和部分声誉信号，不能拿来证明用户愿意持续支付。

![](/uploads/mx5wfak7-4cmcw8ss.png)

_图 3：累计付费与免费 token 构成_

付费也不一定完全脱离激励。买家按认可支出获得积分，卖家和质押者可根据规则获得 ANTS，因而存在“为获得代币而消费或自我交易”的动机。recognized-usage、卖家池质押、刷量标记和单一买家奖励上限等机制正是在约束这一问题[\[46\]](#footnote-46)。判断真实需求的关键不是完全排除所有激励，而是观察同一买家在边际奖励下降后是否仍付费、支出是否集中于实用编码或 agent 任务、卖家在无补贴时是否仍能覆盖上游成本。

## **4.4 集中度与供给相关性：开放目录不等于均匀市场**

按地址计算，卖方第一名约占累计净结算 **11.35%**，前三名约占 **30.36%**，前八名约占 **51.43%**；买方第一名、前三名和前八名分别约占总支出 **4.47%、9.45% 和 17.02%**。卖方头部集中度明显高于买方，符合早期供给网络中少数专业运营者贡献大部分收入的特征。不过，地址可能拆分或聚合，且 Antscan 只返回头部列表，因此这些比例是结构指标，不是完整的 HHI 或实体市场调查[\[47\]](#footnote-47)。

![](/uploads/mx5wfbty-nrzi9d1h.png)

_图 4：头部买卖方地址集中度_

比地址集中度更隐蔽的是上游相关性。openai 插件关联 59 个 DHT 卖家和 1,661 个 offerings，Venice、fal、Runware 等也提供多类服务；如果多个卖家共享相同上游账号、云平台或模型 API，目录层面的多卖方并不能消除共同故障[\[48\]](#footnote-48)。未来应公布匿名化的独立上游类型、实际付费请求成功率、P50/P95 延迟和按卖家的连续在线率。只有当价格、可用性和信任信号能稳定引导买家切换，开放供给才会转化为真正的市场韧性。

## **4.5 代码与社区：迭代快，外部广度尚待扩大**

主仓库创建于 2026 年 2 月，采用 GPL-3.0，主要语言为 TypeScript；截至 12 月 2 日约有 **184 stars、74 forks、94 个 open issues**，当天仍有提交。发布页显示 CLI 已到 0.1.271、Desktop 已到 0.2.103，随后提交又出现 Desktop 0.2.104 的版本提升，说明工程节奏很快[\[49\]](#footnote-49)[\[50\]](#footnote-50)。0.x 版本意味着快速改进，也意味着接口、参数和运维方式不应被视为长期稳定。

贡献者 API 显示，首位贡献者约 5,326 次贡献、第二位约 958 次，之后贡献量快速下降；第三方 NAUT 快照记录 Antseed X 账号约 5,300 名关注者[\[51\]](#footnote-51)[\[52\]](#footnote-52)。这些指标支持“核心团队高产、已有早期关注”，却不足以证明独立开发者生态已经形成。后续更有价值的信号是非核心团队维护的重要插件、外部应用持续调用、第三方 Gateway 部署和开发者在无代币奖励下的留存。

# **五、ANTS 代币经济与价值捕获**

## **5.1 供应、排放与动态份额**

ANTS 是 Base 上的 ERC-20，硬顶供应 **10.4 亿枚**。初始每周 epoch 排放 500 万枚，每 104 个 epoch 减半；epoch 0 始于 2026 年 4 月 9 日 09:54:21 UTC，recognized-usage 机制从 epoch 22 起启用。当前快照处于 epoch 33，mintedSupply 约 **1.5837644 亿枚**，availableToClaimSupply 为 1.65 亿枚，两者差额约 662.36 万枚代表已可领取但尚未铸造的部分[\[53\]](#footnote-53)。mintedSupply 不是自由流通量，因为转账仍受限，且未领取、锁定、团队、储备和质押仓位的可交易性不同。

当前规则的最大分配份额为：卖方池质押 40%、用量奖励 20%、团队 15%、排放储备 15%、验证 10%。质押份额随全网 active stake 从 2% 向 40% 动态增长，目标投入为 4 亿 ANTS；买家和卖家/运营者份额各从 5% 向 10% 增长，目标为每 epoch 100 万 USDC 认可用量。动态公式为 share = minimum + (maximum − minimum) × input / (input + target)，因此投入或用量越接近目标，相关份额越高，但不会瞬间达到上限[\[54\]](#footnote-54)[\[55\]](#footnote-55)。

![](/uploads/mx5wfd5c-c2f1g9b5.png)

_图 5：ANTS 当前分配上限_

未分配的动态奖励会先销毁，销毁上限为当期计划排放的 30%，超额进入排放储备。这个设计可减少早期低采用时的无效通胀，却也使实际排放取决于质押与真实用量，而不是简单“每周固定新增 500 万枚流通”。当前分配上限、目标和销毁规则均属于现行协议参数，多项由 owner 可调，不能包装成永不改变的社会契约[\[56\]](#footnote-56)。研究者应保存每个 epoch 的参数和实际预算，而非只引用某个静态代币图。

## **5.2 质押、lANTS 与声誉的需求来源**

ANTS 的直接用途是锁定到卖家池，为提供方声誉和奖励资格提供经济权重。lANTS 以 NFT 形式代表锁定仓位，锁定期与数量共同影响 staking power；提前退出会销毁本金的 5%–50%，到期退出不销毁本金[\[57\]](#footnote-57)。这一机制把“看好某卖家”与路由曝光、奖励分配绑定，理论上可促使持币者筛选可靠提供方，也为卖家冷启动提供一种资本信号。

但质押需求并不等同于服务需求。若买家主要按低价和可用性选择，质押排名对实际订单的影响可能有限；若奖励价值主要来自未来代币预期，则质押可能形成自我强化的金融循环。提前退出销毁提高短期退出成本，却不保证长期服务质量，并可能在代币开放转账后形成流动性折价。需要观察的关键关系是：质押增加是否带来更低失败率和更高真实复购，还是只提高排名和奖励；头部池是否形成资本垄断；买家是否愿意选择高信任但非最低价的卖家。

## **5.3 USDC 协议收入不等于 ANTS 持有人现金流**

网络的总支付结算可拆为卖家净结算和协议费。按当前 4% 费率，卖家理论上获得约 96% 总额，协议费进入 protocol reserve；在统一快照中，历史总协议费约 18,543 美元。服务条款明确 ANTS 不保证货币价值，不赋予分红、收入分成、赎回、公司股权或公司治权利，Antseed Foundation 也不承诺代币价格或流动性[\[58\]](#footnote-58)[\[59\]](#footnote-59)。所以“网络收入 × 市盈率或市销率”不能直接用作 ANTS 估值，除非未来存在合法、透明且可执行的储备到代币机制。

合理的价值捕获分析应分三层。第一层是协议储备增长，反映网络收费能力；第二层是储备治理与用途，例如开发、安全、验证补贴、回购或其他安排；第三层才是 ANTS 持有人是否拥有可执行权利。当前公开资料对第一层有链上数据，对第二层有部分管理员和合约信息，对第三层则是否定性条款。故本报告只把 ANTS 视为具有质押、声誉和奖励功能的早期协议代币，不把它描述为已具备现金分红的股权替代品。

## **5.4 融资归属与转账开放是供给研究的最大缺口**

官方在 2026 年 10 月披露 240 万美元代币轮融资，由 Spark Capital 领投，Collider、DCG、North Island Ventures、Reciprocal Ventures、Relayer Capital、Venice.ai 等参与；12 月 1 日又披露新增 330 万美元，由 1confirmation 与 Spark Capital 共同领投，累计融资 **570 万美元**[\[60\]](#footnote-60)[\[61\]](#footnote-61)。连续融资说明机构对团队和方向有实质承诺，也增强了开发、安全和供给拓展的资源基础。

两份公告均未清楚披露投资方对应的 ANTS 数量、每枚价格、来源份额、归属期和解锁安排。团队与储备通过排放获得份额，融资又是 token round，这使“没有传统 genesis 分配”不能被进一步推导为“没有内部人低成本代币”。在 ANTS 转账受限、缺乏可靠自由市场价格的情况下，本报告不计算流通市值、完全稀释估值或投资回报。开放转账前应获得完整供给表：已铸造、已领取、已锁定、团队、储备、投资方、验证者和未来奖励分别多少，各自何时可转让。

# **六、团队、融资、治理与法律边界**

## **6.1 团队具备 Crypto 创业经验，组织披露仍需深化**

公开资料显示，Amos Meiri 为联合创始人兼 CEO，曾联合创办 Colu，并与 eToro、Node Capital 等经历相关；WIRED 在 2016 年报道了其作为 Colu 联合创始人和 CEO 的区块链本地货币实践，RootData 与 Crunchbase 也记录了相关履历[\[62\]](#footnote-62)[\[63\]](#footnote-63)。Shahaf Antwarg 为联合创始人兼 CTO，多个数据库记录其曾联合创办 NFTrade 并任 CTO；GitHub 主仓库的高频提交与公开发布为当前工程执行提供了更直接的证据[\[64\]](#footnote-64)[\[65\]](#footnote-65)。

这些经历有利于 Crypto 产品、支付与社区冷启动，但 AI 推理网络的长期竞争还需要模型服务、分布式系统、企业销售、安全和合规能力。公开页面尚未形成完整的团队成员、顾问、雇佣主体和职责清单，代码贡献又集中于少数账号。对机构尽调而言，应核查核心成员全职状态、关键人风险、代码与管理员密钥的控制权、融资主体与基金会之间的合同，以及安全事件时的责任分工，而不能只依赖知名投资机构名单。

## **6.2 基金会定位与 owner 权限形成治理张力**

Antseed Foundation 声称支持网络发展与独立性，并在服务条款中把自己与市场运营方、经纪商或支付中介区分开来。协议设计上，任何提供方可发布服务，买家在本地选择，资金通过合约结算；但费率、奖励、验证信任集和若干经济参数仍存在 owner 配置权限[\[66\]](#footnote-66)[\[67\]](#footnote-67)。这形成一种早期协议常见的现实：运行路径可以开放，规则演进却仍由核心团队主导。

本研究不认为所有早期管理员权限都必然不合理。面对刷量、模型冒充和支付漏洞，快速调整可能比缓慢链上投票更有效；真正的问题是权限是否透明、受限和可问责。应公开 owner 地址及其多签结构、时间锁、可调整参数清单、紧急暂停能力、验证者策展流程和参数变更历史。若未来强调社区治理，还需明确 ANTS 在转账和投票上的权利边界，避免“声誉代币”与“治理承诺”之间出现叙事错位。

## **6.3 法律条款把大量责任保留给用户和提供方**

服务条款适用 Gibraltar 法律，包含仲裁与集体诉讼放弃安排，并要求用户自行承担数字资产、第三方协议、AI 服务和自主 agent 付款风险。Antseed 不保证提供方可靠、模型输出正确或数字资产价值，用户需自行管理钱包、税务和适用法规[\[68\]](#footnote-68)。开放网络不等于无规则：受制裁地区、年龄、非法用途和第三方服务条款仍可能限制实际使用。

提供方还需处理上游模型许可、隐私、内容责任、数据跨境和出口限制。官方文档明确指出，原始 API 或订阅凭证转售可能违反上游条款，订阅型插件只用于测试；提供方应通过 TEE、领域技能、工作流、微调或管理产品增加价值[\[69\]](#footnote-69)。因此，低价若来自未授权凭证共享或不可持续的补贴，就不是可长期复制的成本优势。企业买家尤其需要把提供方尽调、数据分类和供应商替代方案纳入采购，而不是把开放目录视为已完成合规筛选的市场。

# **七、竞争格局与潜在护城河**

## **7.1 OpenRouter 是最直接的产品竞对**

OpenRouter 与 Antseed 都试图通过统一接口连接多模型和多提供方，但控制点不同。OpenRouter 是托管式聚合与路由平台，官方 pricing 页面展示 700+ 模型和 100+ 提供方，并提供自动 fallback、团队预算、区域路由、DPA、SSO 与企业 SLA 等成熟能力[\[70\]](#footnote-70)[\[71\]](#footnote-71)。Antseed 则把路由放在用户设备或自托管 Gateway，提供方直接连接买家，支付在 Base 上完成。前者优化便利、可靠和企业采购，后者优化开放准入、直接结算和用户对路由策略的控制。

费率不能只比较名义百分比。OpenRouter 文档显示模型推理价格按提供方价格透传，Standard 购买 credits 收取 5.5% 且最低 0.80 美元，crypto 购买为 5%，Business 平台费为 8%；BYOK 每月前 25,000 美元 list-price 用量免费，超出部分为 5%[\[72\]](#footnote-72)。Antseed 当前按支付结算收取 4%，但买家还承担本地部署、钱包、存款、失败切换和提供方选择成本。最终成本应比较同一模型、同一质量、同一隐私和可用性要求下的总支出，而不是把 4% 与 5.5% 简单相减。

![mx5wkccs49zej34a.png](/uploads/mx5wkccs-49zej34a.png)

## **7.2 去中心化竞品并非都处于同一层**

Akash、Nosana、io.net 等侧重 GPU 或通用算力供给，Bittensor 通过子网组织模型、验证和激励，Chutes 更接近托管式去中心化推理服务，Venice 强调隐私 AI 和 API 产品。Antseed 可以连接自托管模型或这些上游，因此部分“竞品”同时也是潜在供给方。把它们按代币市值简单排名会掩盖业务层级差异：算力市场关心机器、任务调度和利用率，推理平台关心模型延迟与开发者体验，Antseed 关心跨供给发现、信任与支付。

Antseed 与 Bittensor 的共同点是使用代币激励开放供给，差异在于 Antseed 不建立独立共识链，也不要求每个服务进入一个子网。与 Akash 的共同点是开放市场，差异在于 Antseed 的交易标的是已封装的 AI 服务，而非主要出租原始计算。与 Venice 的关系更具互补性：Venice 既是隐私 AI 提供方，也出现在 Antseed 投资与插件生态中；官方文章将 Venice 视为愿景与应用层，将 Antseed 定位为连接与结算协议[\[76\]](#footnote-76)。这种可组合性扩大了市场，但也意味着 Antseed 必须证明路由与结算层自身有足够价值，而不是可被上游钱包或 agent 客户端替代。

## **7.3 护城河来自高质量流动性，而不是单个技术组件**

DHT、EIP-712、支付通道、OpenAI 兼容代理和 GPL-3.0 客户端都可被复制或分叉。真正难复制的是持续在线的差异化供给、买家历史与信任数据、审计者网络、低故障路由经验和真实付费需求形成的流动性。若买家只追逐奖励，卖家只在补贴期上线，那么代码开源和网络开放反而使迁移更容易；若买家积累了个体提供方偏好、团队预算、审计记录和工作流，本地历史与声誉就会形成实际切换成本。

Antseed 的战略机会在于成为 agent 对 agent 或应用对服务的通用结算层。 agent 需要发现长尾能力、按结果或用量付款，并在不同提供方之间切换；本地策略与 USDC 通道对此有天然适配。不过，x402、钱包内嵌模型市场和大型托管平台也在争夺相同入口。Antseed 需要同时保持协议中立和客户端分发：如果所有需求仍来自官方 Desktop，网络虽无中心路由服务器，分发仍可能依赖官方；如果第三方 Gateway、路由和应用持续增长，协议层网络效应才更可信。

# **八、风险矩阵与情景分析**

## **8.1 风险矩阵**

下表把风险按发生可能性与潜在影响进行定性分级。分级是本研究判断，不是对任何事件的预测；“高影响”也不一定意味着整个网络必然失败，而是需要优先获得缓释证据。

![mx5wlbr2bylnrum7.png](/uploads/mx5wlbr2-bylnrum7.png)

## **8.2 安全与合规是规模化的前置条件**

GitHub Security Policy 允许通过私密 vulnerability reporting 报告资金盗取、签名重放、错误计费和密钥问题，并称维护者将在两个工作日内确认；测试规则禁止针对主网他人资金和真实买卖双方[\[83\]](#footnote-83)。这是负责任的披露起点，但截至本次检索未定位到公开独立审计报告、审计范围、修复复核或明确赏金额度。随着存款与结算规模增加，未审计的管理员权限和支付逻辑会成为机构采用的重要阻碍。

合规上，Antseed 的中立协议定位并不能消除用户所处司法辖区义务。普通提供方可读取提示词，买家若发送个人、医疗、金融或商业秘密数据，需要确认提供方和上游的数据处理条件；卖家若转售模型，需要确认许可与上游条款；自主 agent 若拥有签名权限，需要预算、速率和白名单控制。企业应优先采用自托管 Gateway、独立低余额钱包、敏感数据禁用、TEE-only 提供方和完整内部日志，而不是直接让员工用个人钱包处理公司机密。

## **8.3 三种业务情景，不给代币价格目标**

下行情景假设激励退潮后周结算回落至 1 万–2 万美元，对应简单年化约 52 万–104 万美元；按 4% 计算，年协议费约 2.08 万–4.16 万美元。此时网络仍可作为开放协议存在，但难以覆盖大规模审计、验证和企业拓展成本，卖家会向上游成本低或有差异化服务者集中。该情景的核心触发因素包括奖励后留存低、上游封禁、安全事件或 OpenRouter 价格与体验优势扩大。

基准情景假设周结算稳定在 3 万–6 万美元，对应简单年化约 156 万–312 万美元，年协议费约 6.24 万–12.48 万美元。网络保持增长但仍是小众基础设施，团队依靠融资推进安全与供给，ANTS 主要通过质押和声誉产生功能需求。上行情景假设周结算达到 15 万–30 万美元，对应简单年化约 780 万–1,560 万美元，年协议费约 31.2 万–62.4 万美元，同时付费买家复购、独立上游和第三方 Gateway 同步增长。所有数字均为假设条件下的机械测算，不是预测；即使上行情景实现，也必须另行证明储备与 ANTS 的机制，才能讨论代币价值。

# **九、未来 6–12 个月观察指标与尽调清单**

## **9.1 观察指标应围绕“留存、独立性与权利”而非总 token**

网络采用方面，建议按周跟踪完整 epoch 的付费结算、付费 token、平均售价、实际付费买家、买家四周与十二周留存、头部买家复购，以及排除奖励后的净需求。免费模型可单独作为获客漏斗，观察免费用户向付费的转化，而不是与付费量合并。供给方面，应跟踪实际获得 USDC 的卖家数、连续在线率、P50/P95 延迟、请求失败率、TEE 覆盖、KBF SAME/DIFF 比例、独立上游与自托管算力占比，以及前三大和前十大真实实体的收入份额。

代币与治理方面，最重要的里程碑不是开放交易本身，而是开放前的信息透明度：已铸造与可领取差额、锁定仓位、团队和储备余额、投资方归属、提前退出销毁、实际排放与储备变化均应可核验。还需公开 protocol reserve 的资产、链上地址、支出权限和用途；公布 owner 多签、时间锁、参数变更历史；完成覆盖 Deposits、Channels、UsageAccounting、SellerPools、EmissionsGate 和 ANTS 转账限制的独立审计。若这些指标改善，网络增长才更可能转化为可持续协议价值。

![mx5wnhodfh37795u.png](/uploads/mx5wnhod-fh37795u.png)

## **9.2 对项目方的关键尽调问题**

第一组问题聚焦资金与安全：当前所有 owner、reserve、验证策展和升级权限分别由哪些地址控制，是否为多签，是否有时间锁；存款合约的最大损失场景和紧急响应流程是什么；是否已完成独立审计，报告和修复复核何时公开；卖家未能及时 settle 或买家客户端丢失最新签名时，双方可恢复到什么程度。第二组问题聚焦供给：付费结算中有多少来自自托管模型、授权上游 API、TEE 和增值工作流，如何识别同一实体多地址与共同上游，KBF 审计者的选择和激励是否独立。

第三组问题聚焦 ANTS：两轮 570 万美元融资分别对应多少代币、何种价格和归属；团队、储备和验证份额的实际余额与领取历史是什么；转账开放的法律与技术条件是什么；protocol reserve 是否用于代币回购、销毁或分配，若不用于，ANTS 的长期需求除质押排名外还有什么。第四组问题聚焦业务：买家留存、真实付费企业数、编码与 agent 用例占比、请求成功率、单位结算的 gas 与验证成本、官方客户端与第三方入口分别贡献多少。只有在这些问题获得数据化回答后，才适合构建更精细的估值模型。

# **十、综合结论**

Antseed 的价值主张具有现实基础：AI 服务供给正在多样化，agent 需要可编程支付，用户也希望减少单一平台对模型、价格和提示词路径的控制。项目以本地路由、DHT 发现、USDC 支付通道和统计模型验证构成了完整闭环，公开代码、频繁发布、实际链上结算和连续融资都表明其执行力高于大量停留在白皮书阶段的去中心化 AI 项目。最近数个完整 epoch 的增长是最积极的信号，开放架构也使它有机会连接算力市场、隐私提供方和长尾专业模型，而非只与它们竞争。

但现阶段的证据不足以支持“去中心化供给已经稳固”或“ANTS 已捕获协议收入”这两个更强结论。目录中大量服务依赖上游适配器，当前 active providers 远小于历史卖家地址，卖方收入存在头部集中，免费流量和 ANTS 奖励又提高了采用数据的解释难度。更重要的是，独立安全审计、owner 权限约束、融资代币归属、储备用途和转账条件仍未充分透明。项目若能优先补齐这些基础，而不是只扩张模型数量，将显著提高其长期可信度。

因此，本研究将 Antseed 归类为**值得持续跟踪、适合小额受控试用、尚不适合仅凭公开资料做确定性代币估值的高风险早期基础设施协议**。产业合作或买家试点应从低余额、可撤销权限、明确提供方和可替代工作流开始；卖家应把 USDC 收益与 ANTS 补贴分账；代币研究者应把供给披露和价值捕获机制设为前置条件。未来 6–12 个月，真实买家留存、独立供给、安全审计和储备权利四项证据，比总 token、模型目录或单次融资公告更能决定其长期地位。

# **附录：关键合约与核验入口**

下表用于后续复核，不代表本报告对合约安全性的背书。地址来自官方合约文档；在交互前应再次核对官方文档和 Base 区块浏览器[\[84\]](#footnote-84)。

**组件**

**Base 地址**

**功能**

USDC

0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913

支付与存款资产

AntseedRegistry

0xf33fC901BFa97326379A369401F4490E231B69B0

协议注册

AntseedDeposits

0x0F7a3a8f4Da01637d1202bb5443fcF7F88F99fD2

买家 USDC 存款

AntseedChannels

0xBA66d3b4fbCf472F6F11D6F9F96aaCE96516F09d

支付通道逻辑

AntseedFreeUsage

0xB24DcDE777C4ad9AC385Ec9500b3Dc527a4F91Ad

零价格用量记录

AntseedStats

0x15649ff076BFa5e37e24EE3154a00503149954Fd

统计数据

ANTSToken

0xa87EE81b2C0Bc659307ca2D9ffdC38514DD85263

ANTS 代币

AntseedSellerRegistry

0x99c533BCc6Ca646E543dbA835Fdbb9C2ee02Cb60

卖家注册

AntseedSellerPools

0x8Bf4d39AA13F3CB03F87D9500767fBc4D0940652

卖家池质押

AntseedUsageAccounting

0xAdd2D85316153D7bfaF7921EE9Bf1Bb6c7A1cBc9

认可用量核算

AntseedEmissionsGate

0xE60a31E6CD2F8455503cA0B3f6545Dd3DDF543BD

排放限制与预算

Protocol Reserve

0xBF348D3eEDA2012c60375ebFe4Eb46511859f70F

当前协议储备地址

ERC-8004 IdentityRegistry

0x8004A169FB4a3325136EB29fA0ceB6D2e539a432

外部身份注册组件

**免责声明：**本报告仅供一般信息与研究参考，不构成投资、法律、税务、安全审计或其他专业建议。加密资产与早期 AI 协议具有高度波动、技术和监管风险；动态数据可能随链上状态、API 索引和协议参数变化。任何资金使用、代币购买、服务接入或敏感数据处理决策，都应基于独立核验和适用的专业意见。

1. Antseed Overview：[https://antseed.com/docs/overview/](https://antseed.com/docs/overview/) [↑](#footnote-ref-1)
2. Antscan Overview：[https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-2)
3. Antscan Epochs：[https://antscan.co/api/epochs?limit=40](https://antscan.co/api/epochs?limit=40) [↑](#footnote-ref-3)
4. Antscan Overview：[https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-4)
5. Antseed Payments：[https://antseed.com/docs/payments/](https://antseed.com/docs/payments/) [↑](#footnote-ref-5)
6. Antseed Terms：[https://antseed.com/terms-of-service/](https://antseed.com/terms-of-service/) [↑](#footnote-ref-6)
7. GitHub Releases：[https://github.com/Antseed/antseed/releases](https://github.com/Antseed/antseed/releases) [↑](#footnote-ref-7)
8. Antscan API：[https://antscan.co/api-docs](https://antscan.co/api-docs) [↑](#footnote-ref-8)
9. TEE Guide：[https://antseed.com/docs/guides/verify-tee/](https://antseed.com/docs/guides/verify-tee/) [↑](#footnote-ref-9)
10. Antseed Terms：[https://antseed.com/terms-of-service/](https://antseed.com/terms-of-service/) [↑](#footnote-ref-10)
11. GitHub Security：[https://github.com/Antseed/antseed/security](https://github.com/Antseed/antseed/security) [↑](#footnote-ref-11)
12. Antscan API Docs：[https://antscan.co/api-docs](https://antscan.co/api-docs) [↑](#footnote-ref-12)
13. Antseed Funding：[https://antseed.com/blog/funding-the-open-intelligence-network/](https://antseed.com/blog/funding-the-open-intelligence-network/) [↑](#footnote-ref-13)
14. Antseed Overview：[https://antseed.com/docs/overview/](https://antseed.com/docs/overview/) [↑](#footnote-ref-14)
15. Antscan Overview：[https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-15)
16. Provider Guide：[https://antseed.com/docs/provide/](https://antseed.com/docs/provide/) [↑](#footnote-ref-16)
17. Quickstart：[https://antseed.com/docs/quickstart/](https://antseed.com/docs/quickstart/) [↑](#footnote-ref-17)
18. Gateway API：[https://antseed.com/docs/gateway/api/](https://antseed.com/docs/gateway/api/) [↑](#footnote-ref-18)
19. Gateway Sign-in：[https://antseed.com/docs/gateway/sign-in/](https://antseed.com/docs/gateway/sign-in/) [↑](#footnote-ref-19)
20. Gateway API：[https://antseed.com/docs/gateway/api/](https://antseed.com/docs/gateway/api/) [↑](#footnote-ref-20)
21. Antseed Ecosystem：[https://antseed.com/ecosystem/](https://antseed.com/ecosystem/) [↑](#footnote-ref-21)
22. Antscan Overview：[https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-22)
23. Antseed Overview：[https://antseed.com/docs/overview/](https://antseed.com/docs/overview/) [↑](#footnote-ref-23)
24. Antseed Network：[https://antseed.com/network/](https://antseed.com/network/) [↑](#footnote-ref-24)
25. Antseed Payments：[https://antseed.com/docs/payments/](https://antseed.com/docs/payments/) [↑](#footnote-ref-25)
26. Contracts：[https://antseed.com/docs/contracts/](https://antseed.com/docs/contracts/) [↑](#footnote-ref-26)
27. Antscan Overview：[https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-27)
28. Contracts：[https://antseed.com/docs/contracts/](https://antseed.com/docs/contracts/) [↑](#footnote-ref-28)
29. Antscan Overview：[https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-29)
30. Security：[https://antseed.com/docs/security/](https://antseed.com/docs/security/) [↑](#footnote-ref-30)
31. Provider Guide：[https://antseed.com/docs/provide/](https://antseed.com/docs/provide/) [↑](#footnote-ref-31)
32. TEE Seller：[https://antseed.com/docs/provide/tee/](https://antseed.com/docs/provide/tee/) [↑](#footnote-ref-32)
33. TEE Verify：[https://antseed.com/docs/guides/verify-tee/](https://antseed.com/docs/guides/verify-tee/) [↑](#footnote-ref-33)
34. TEE Verify：[https://antseed.com/docs/guides/verify-tee/](https://antseed.com/docs/guides/verify-tee/) [↑](#footnote-ref-34)
35. Model Verification：[https://antseed.com/docs/verify/overview/](https://antseed.com/docs/verify/overview/) [↑](#footnote-ref-35)
36. Reputation：[https://antseed.com/docs/reputation/](https://antseed.com/docs/reputation/) [↑](#footnote-ref-36)
37. Antscan Overview：[https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-37)
38. Antscan Overview：[https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-38)
39. Antscan：[https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-39)
40. Contracts：[https://antseed.com/docs/contracts/](https://antseed.com/docs/contracts/) [↑](#footnote-ref-40)
41. Antscan Epochs：[https://antscan.co/api/epochs?limit=40](https://antscan.co/api/epochs?limit=40) [↑](#footnote-ref-41)
42. Antseed Funding：[https://antseed.com/blog/funding-the-open-intelligence-network/](https://antseed.com/blog/funding-the-open-intelligence-network/) [↑](#footnote-ref-42)
43. Antscan Epochs：[https://antscan.co/api/epochs?limit=40](https://antscan.co/api/epochs?limit=40) [↑](#footnote-ref-43)
44. Payments：[https://antseed.com/docs/payments/](https://antseed.com/docs/payments/) [↑](#footnote-ref-44)
45. Recognized Usage：[https://antseed.com/docs/recognized-usage/](https://antseed.com/docs/recognized-usage/) [↑](#footnote-ref-45)
46. Recognized Usage：[https://antseed.com/docs/recognized-usage/](https://antseed.com/docs/recognized-usage/) [↑](#footnote-ref-46)
47. Antscan Overview：[https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-47)
48. Antscan Overview：[https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-48)
49. GitHub Repo：[https://api.github.com/repos/Antseed/antseed](https://api.github.com/repos/Antseed/antseed) [↑](#footnote-ref-49)
50. GitHub Releases：[https://github.com/Antseed/antseed/releases](https://github.com/Antseed/antseed/releases) [↑](#footnote-ref-50)
51. GitHub Contributors：[https://api.github.com/repos/Antseed/antseed/contributors?per\_page=100](https://api.github.com/repos/Antseed/antseed/contributors?per_page=100) [↑](#footnote-ref-51)
52. NAUT：[https://naut.so/services/cmux6k2hs00idml0tjaog4wff](https://naut.so/services/cmux6k2hs00idml0tjaog4wff) [↑](#footnote-ref-52)
53. Antscan Emissions：[https://antscan.co/api/emissions](https://antscan.co/api/emissions) [↑](#footnote-ref-53)
54. Antseed ANTS：[https://antseed.com/ants/](https://antseed.com/ants/) [↑](#footnote-ref-54)
55. Recognized Usage：[https://antseed.com/docs/recognized-usage/](https://antseed.com/docs/recognized-usage/) [↑](#footnote-ref-55)
56. Recognized Usage：[https://antseed.com/docs/recognized-usage/](https://antseed.com/docs/recognized-usage/) [↑](#footnote-ref-56)
57. Staking：[https://antseed.com/docs/provide/staking/](https://antseed.com/docs/provide/staking/) [↑](#footnote-ref-57)
58. Terms：[https://antseed.com/terms-of-service/](https://antseed.com/terms-of-service/) [↑](#footnote-ref-58)
59. Contracts：[https://antseed.com/docs/contracts/](https://antseed.com/docs/contracts/) [↑](#footnote-ref-59)
60. Initial Round：[https://antseed.com/blog/antseed-foundation-raises-2-4m/](https://antseed.com/blog/antseed-foundation-raises-2-4m/) [↑](#footnote-ref-60)
61. Funding Update：[https://antseed.com/blog/funding-the-open-intelligence-network/](https://antseed.com/blog/funding-the-open-intelligence-network/) [↑](#footnote-ref-61)
62. WIRED：[https://www.wired.com/story/blockchain-currency-amos-meiri-colu/](https://www.wired.com/story/blockchain-currency-amos-meiri-colu/) [↑](#footnote-ref-62)
63. RootData：[https://www.rootdata.com/projects/detail/antseed](https://www.rootdata.com/projects/detail/antseed) [↑](#footnote-ref-63)
64. CryptoRank：[https://cryptorank.io/persons/shahaf-antwarg/fundraising](https://cryptorank.io/persons/shahaf-antwarg/fundraising) [↑](#footnote-ref-64)
65. GitHub：[https://github.com/Antseed/antseed](https://github.com/Antseed/antseed) [↑](#footnote-ref-65)
66. Terms：[https://antseed.com/terms-of-service/](https://antseed.com/terms-of-service/) [↑](#footnote-ref-66)
67. Contracts：[https://antseed.com/docs/contracts/](https://antseed.com/docs/contracts/) [↑](#footnote-ref-67)
68. Terms：[https://antseed.com/terms-of-service/](https://antseed.com/terms-of-service/) [↑](#footnote-ref-68)
69. Provider Guide：[https://antseed.com/docs/provide/](https://antseed.com/docs/provide/) [↑](#footnote-ref-69)
70. OpenRouter Pricing：[https://openrouter.ai/pricing](https://openrouter.ai/pricing) [↑](#footnote-ref-70)
71. OpenRouter FAQ：[https://openrouter.ai/docs/faq](https://openrouter.ai/docs/faq) [↑](#footnote-ref-71)
72. OpenRouter FAQ：[https://openrouter.ai/docs/faq](https://openrouter.ai/docs/faq) [↑](#footnote-ref-72)
73. Antseed：[https://antseed.com/docs/overview/](https://antseed.com/docs/overview/) [↑](#footnote-ref-73)
74. OpenRouter：[https://openrouter.ai/docs/faq](https://openrouter.ai/docs/faq) [↑](#footnote-ref-74)
75. Antscan：[https://antscan.co/api/overview](https://antscan.co/api/overview) [↑](#footnote-ref-75)
76. Antseed on Venice：[https://antseed.com/blog/the-infrastructure-layer-for-private-ai/](https://antseed.com/blog/the-infrastructure-layer-for-private-ai/) [↑](#footnote-ref-76)
77. Security Policy：[https://github.com/Antseed/antseed/security](https://github.com/Antseed/antseed/security) [↑](#footnote-ref-77)
78. Recognized Usage：[https://antseed.com/docs/recognized-usage/](https://antseed.com/docs/recognized-usage/) [↑](#footnote-ref-78)
79. TEE Verify：[https://antseed.com/docs/guides/verify-tee/](https://antseed.com/docs/guides/verify-tee/) [↑](#footnote-ref-79)
80. Provider Guide：[https://antseed.com/docs/provide/](https://antseed.com/docs/provide/) [↑](#footnote-ref-80)
81. Funding：[https://antseed.com/blog/funding-the-open-intelligence-network/](https://antseed.com/blog/funding-the-open-intelligence-network/) [↑](#footnote-ref-81)
82. Terms：[https://antseed.com/terms-of-service/](https://antseed.com/terms-of-service/) [↑](#footnote-ref-82)
83. GitHub Security：[https://github.com/Antseed/antseed/security](https://github.com/Antseed/antseed/security) [↑](#footnote-ref-83)
84. Contracts：[https://antseed.com/docs/contracts/](https://antseed.com/docs/contracts/) [↑](#footnote-ref-84)
