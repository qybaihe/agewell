# KakiSteps SG — ImageGen 全图型英文路演 Deck 交接提示词

> 用途：将本文中“新线程完整提示词”之后的内容复制到新的生图任务。该任务应使用 ImageGen 一页一页生成完整 16:9 幻灯片，最后组合为 PDF；如确有需要，再把同一批全页图片包装成 image-only PPTX。

---

## 已完成的 Deck 策略分析

### 推荐交付形态

- 主交付：12 页、全英文、16:9、ImageGen 全页渲染的 PDF。
- 可选交付：同一批 12 张全页图片组成的 PPTX；每页只放一张 full-bleed slide image，不重新排版。
- 推荐文件名：

  ```text
  KakiSteps-SG-Pitch-Deck.pdf
  KakiSteps-SG-Pitch-Deck.pptx
  ```

- 推荐画布：1920×1080。
- 生成方式：每页一次独立 ImageGen 调用，生成后立即检查；失败页先重写 Prompt 并整页重生，再继续下一页。

### 为什么选择 12 页

该项目当前最强的证据不是商业营收或团队履历，而是：

1. 清晰而真实的新加坡老人使用场景；
2. Manual Check 与 WhatsApp Guard 两条可演示产品链路；
3. 严格被动、最小数据和明确 consent 的信任设计；
4. React Web、Baileys、云端多模态模型和共享 Agent Core 的技术可行性；
5. senior-first 的双语、朗读、大字号和安全操作体验。

因此采用紧凑的产品竞赛故事线：

```text
情景钩子
→ 新加坡为什么现在需要它
→ 老人的真实决策压力
→ 一句话方案
→ 两条产品体验
→ senior-first 体验
→ 信任与隐私
→ 技术可行性
→ Demo 证据
→ 社会价值与落地
→ 愿景收束
```

不设置没有内容价值的普通目录页，不虚构 team、合作机构、用户量、营收、试点、奖项或影响数据。

### 官方背景证据

仅使用以下已核验的新加坡官方来源：

1. **Population in Brief 2025**
   - 2025 年，新加坡公民中 65 岁及以上占 20.7%。
   - 2030 年预计约为 23.9%，接近每四名公民中一名。
   - 来源：`https://www.population.gov.sg/files/media-centre/publications/Population_in_Brief_2025.pdf`

2. **Singapore Police Force — Annual Scam and Cybercrime Brief 2025**
   - 2025 年诈骗损失总额为 S$913.1 million。
   - 老年受害者平均损失 S$37,053，为各年龄组最高。
   - 在 messaging-platform scam contacts 中，WhatsApp 占 53.5%。
   - 来源：`https://www.police.gov.sg/-/media/SPF/Media-Room/Statistics/Annual-Scams-and-Cybercrime-Brief-2025/Annual-Scam-and-Cybercrime-Brief-2025.pdf`

3. **ScamShield official site**
   - 官方 ScamShield Helpline 为 1799。
   - 来源：`https://www.scamshield.gov.sg/about-scamshield/what-is-scamshield/`

统计数据只放在第 2 页，并以简短、准确的限定语呈现。不得将“53.5% of messaging-platform scam contacts”误写成“53.5% of all scams”。

### 推荐视觉方向

自定义风格名称：

> `calm-safety-purple` — Singapore Human-Centred Safety Editorial

风格来源于 KakiSteps SG 已完成的 Web 设计系统，而不是套用通用 AI 路演模板：

- 人物情景摄影为主要情绪入口；
- 高对比白、黑、浅灰与 safety violet；
- 编辑型留白、清晰粗体标题、monospace section tag；
- 8px 小圆角、细边框、pill controls 和紫色焦点线；
- Body 页以一个主证据对象为中心，不使用重复的四卡片网格；
- 技术存在感通过清晰 pipeline、设备画面和 UI evidence 表达，不使用深色科幻 HUD 或 AI 能量球。

拒绝的风格：

- `dark-emerald-ai`：过度科幻，会削弱老人信任和生活感。
- `medtech-light-blue`：产品不是医疗诊断工具，不能医疗化。
- 通用渐变 SaaS：与已完成的高对比前端设计不一致。
- 悲情公益海报：老人应表现为有能力、自主、值得被支持，而不是无助对象。

### 封面情景方向

封面使用真实生活场景，而不是设备孤立展示：

- 一位虚构的新加坡年长女性，约 70–75 岁；
- 银灰色短发，沉着、有自主感；
- 坐在明亮的 HDB 家中餐桌旁；
- 手中拿着智能手机，桌面同时有诊所预约通知；
- 画面暗示“日常消息可能需要安全判断”，但手机内不渲染长段假文字；
- 温暖自然日光，现代新加坡居住环境；
- 人物位于右侧或中右，为左侧标题保留干净留白；
- 不做恐惧、受害、哭泣或廉价诈骗海报表情。

封面主人公可以在第 3、5、12 页继续出现，以形成故事连续性。后续场景页应引用已批准的封面图，尽量保持人物身份、服装和摄影语言一致。

---

# 新线程完整提示词

你现在负责为 `/Users/baihe/Documents/sg-age` 中的 **KakiSteps SG** 制作一套完整的英文项目路演 Deck。

使用本机已安装的：

- `auto-ppt-image-pdf` skill 作为完整工作流；
- 内置 `image_gen` 作为唯一最终幻灯片图像生成方式。

这不是普通可编辑 PPT。每一页最终幻灯片必须是一张由 ImageGen 一次性生成的完整 16:9 bitmap，图中已经包含背景、摄影、排版、标题、标签、图表、流程、UI mockup 和全部可见文字。

不要只生成背景后用 PowerPoint、HTML/CSS、SVG、Canvas、Pillow、Keynote 或其他本地工具叠加文字、截图、Logo、图表、箭头或页码。文字有误时必须缩短 Prompt 或整页重新生成，不得本地修字。

## 一、最终目标

生成：

```text
/Users/baihe/Documents/sg-age/pitch-deck/kakisteps-sg/final/KakiSteps-SG-Pitch-Deck.pdf
```

可选生成：

```text
/Users/baihe/Documents/sg-age/pitch-deck/kakisteps-sg/final/KakiSteps-SG-Pitch-Deck.pptx
```

核心规格：

- 12 slides；
- 全部 audience-facing visible copy 使用 English；
- 16:9 landscape；
- 目标尺寸 1920×1080；
- 一页一个清晰判断任务；
- 一页一个主证据对象；
- 场景型封面与场景型收尾；
- 产品、隐私、技术与 Demo 形成完整证据链；
- 视觉与当前 KakiSteps SG Web 设计系统一致。

不要在生成过程中停下来逐页询问确认。先完成规划文件，生成并检查封面锁定风格，然后按照顺序逐页生成、检查、必要时重生，直到完整 PDF 通过 QA。

## 二、先读取项目真实信息

开始前依次读取最新版本：

1. `/Users/baihe/Documents/sg-age/docs/PRODUCT_PLAN.md`
2. `/Users/baihe/Documents/sg-age/docs/WHATSGUARD_BAILEYS_ANALYSIS.md`
3. `/Users/baihe/Documents/sg-age/docs/IMPLEMENTATION_BLUEPRINT.md`
4. `/Users/baihe/Documents/sg-age/docs/DESIGN_FUNCTION_HANDOFF_PROMPT.md`
5. `/Users/baihe/Documents/sg-age/docs/CONTINUATION_HANDOFF_PROMPT.md`
6. `/Users/baihe/Documents/sg-age/docs/FRONTEND_DESIGN_IMPLEMENTATION_HANDOFF_PROMPT.md`
7. `/Users/baihe/Documents/sg-age/docs/FINAL_RUN_REPORT.md`，如果届时已经存在。
8. `/Users/baihe/Documents/sg-age/README.md`
9. `/Users/baihe/Downloads/agewell.zip`

设计包校验值：

```text
e326aaab6f39aec2410549ecd981580c554d5b6073a60dedabdb5683353e880e
```

安全解压 `agewell.zip` 后重点查看：

- `DESIGN-HANDOFF.md`
- `DESIGN-MANIFEST.json`
- `css/tokens.css`
- `css/app.css`
- `home.html`
- `result-low.html`
- `result-high.html`
- `guard-dashboard.html`
- `qr-ready.html`
- `alert-detail.html`

为这些静态页面或已经完成的 React 页面生成 reference screenshots，并在使用前通过 `view_image` 检查。它们只作为产品 UI、色彩和组件语言的参考，不直接本地拼贴进最终 slide。

## 三、真实性检查

在写 Slide 10 的 Demo/Validation 内容前，实际检查项目当前状态：

```bash
git status --short
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

如果 `docs/FINAL_RUN_REPORT.md` 存在，优先使用其中有命令证据的结果。

规则：

- 测试数量只写实际最新通过数量。
- “Working prototype”只能在 Web flow 实际可运行时使用。
- “Live WhatsApp link verified”只能在真实人工扫码被记录为通过时使用。
- WorkBuddy Skill 只有在目录存在且验证通过时才出现。
- 没有验证的内容改写为 `Designed for...`、`Built to...` 或直接省略。
- 不虚构用户数、pilot、accuracy、saved losses、partners、endorsements、awards、revenue、funding 或 team credentials。
- 不把 mock result 说成真实用户验证。

## 四、必须建立的 Deck 工作区

创建：

```text
/Users/baihe/Documents/sg-age/pitch-deck/kakisteps-sg/
├── brief.md
├── storyline.md
├── style-selection.md
├── design-system.md
├── storyboard.md
├── sources.md
├── assets/
│   ├── product-reference/
│   └── scene-reference/
├── prompts/
│   ├── slide-01.md
│   └── ... slide-12.md
├── slides/
│   ├── slide-01-cover.png
│   └── ... slide-12-closing.png
├── rejected/
├── qa/
│   ├── qa.md
│   ├── contact-sheet.png
│   └── compile-report.json
└── final/
    ├── KakiSteps-SG-Pitch-Deck.pdf
    └── KakiSteps-SG-Pitch-Deck.pptx（可选）
```

任何最终 slide 生成之前，必须先完成：

1. `brief.md`
2. `storyline.md`
3. `style-selection.md`
4. `design-system.md`
5. `storyboard.md`
6. `sources.md`

## 五、内容事实与官方来源

将以下来源写入 `sources.md`：

### Singapore ageing

Source:

`https://www.population.gov.sg/files/media-centre/publications/Population_in_Brief_2025.pdf`

Allowed facts:

```text
20.7% of Singapore citizens were aged 65+ in 2025.
23.9% are projected to be aged 65+ by 2030.
```

### Scam impact

Source:

`https://www.police.gov.sg/-/media/SPF/Media-Room/Statistics/Annual-Scams-and-Cybercrime-Brief-2025/Annual-Scam-and-Cybercrime-Brief-2025.pdf`

Allowed facts:

```text
S$913.1M was lost to scams in 2025.
The average amount scammed was S$37,053 per elderly victim.
53.5% of messaging-platform scam contacts were via WhatsApp.
```

The WhatsApp sentence must retain the qualifier `messaging-platform`.

### ScamShield

Source:

`https://www.scamshield.gov.sg/about-scamshield/what-is-scamshield/`

Allowed fact:

```text
ScamShield Helpline: 1799
```

第 2 页底部可渲染一个很短的 source footer：

```text
Sources: Population in Brief 2025 · Singapore Police Force, 2025
```

不要让 ImageGen 渲染长 URL。完整 URL 只保存在 `sources.md`；如果生成 image-only PPTX，则把 URL 放入对应 slide 的 speaker notes。

## 六、锁定 Deck 视觉系统

### Style ID

```text
calm-safety-purple
Singapore Human-Centred Safety Editorial
```

### Shared palette

UI、chrome 和 infographic 使用：

```text
Canvas white           #FFFFFF
Soft surface           #F5F5F5
Ink black              #000000
Muted grey             #8C8C8C
Fine border            #DBDBDB
Safety violet          #653AFF
Deep violet            #5229E6
```

场景摄影允许自然肤色、木材、衣服与新加坡日光色，但所有文字和信息图层保持上述产品 palette。

### Typography direction

- Bold modern grotesk / Inter-like sans serif。
- Huge English claim titles。
- Short monospace uppercase chapter tags。
- Strong black/white contrast。
- One violet emphasis line or phrase per page。
- No handwritten font, no brush calligraphy, no condensed techno font。
- No tiny paragraphs。

### Page chrome

每页保持同一家族感：

- top-left 可使用小型黑色方块 `KS` mark；
- 细灰色 top rule 或 section rule；
- 小型 monospace chapter label；
- 紫色短线、边框或 focus accent；
- 8px small-radius evidence panel；
- pill-shaped proof badges；
- 充足 safe margins；
- body 页必须有一个占画面约 45%–60% 的主证据对象。

不要在每一页都重复相同 4-card grid。使用情景摄影、数据证据板、central product hub、workflow rail、privacy shield、architecture stack、demo comparison 和 timeline 等不同 silhouette。

### Photography direction

- Contemporary Singapore, HDB interiors, neighbourhood clinic, ordinary family environments。
- Seniors look capable, alert and autonomous。
- Natural daylight, credible documentary/editorial photography。
- Diverse Singapore context; do not depict every senior as the same stereotype。
- Cover protagonist continuity：虚构年长女性，约 70–75，银灰短发，沉着表情，浅紫或中性色上衣。
- Avoid pity, tears, helplessness, hospital beds, white-coat doctors, wheelchair stereotypes and exaggerated fear。
- Hands、smartphone 和 faces 必须自然；畸形则整页重生。

### Product UI direction

从 `agewell.zip` 继承：

- black/white/violet；
- large bold headings；
- 8px cards；
- pill buttons；
- high risk = black solid badge；
- medium risk = violet outline；
- low risk = white with grey border；
- uncertain = grey dashed；
- clear “one next step” hierarchy。

不要生成绿色 low-risk、黄色 medium-risk、红色 high-risk 的普通 dashboard。

## 七、全 Deck 禁止内容

### Forbidden visible words

除非真实来源明确需要，否则禁止出现：

```text
AgeWell
WhatsGuard
Open Design
Prototype Index
Screen Map
ChatGPT
100% safe
guaranteed protection
medical diagnosis
automatic reply
full chat history
```

项目名始终是：

```text
KakiSteps SG
```

### Forbidden motifs

- dark neon cyberpunk；
- AI orb as the main product；
- robots、factory arms、crop fields、medical devices；
- red danger gradients；
- generic blue SaaS dashboard；
- WhatsApp auto-reply arrows；
- bank transaction screens；
- fake government, Meta, SPF, hospital or partner logos；
- random awards, certificates or laurel wreaths；
- fake charts with unsupported precision；
- pity-driven senior imagery；
- dense paragraphs or tiny footnotes；
- watermarks、random glyphs、garbled UI text。

## 八、统一 ImageGen Prompt 头部

每个 `prompts/slide-XX.md` 都从下面的英文结构开始，并加入对应 slide 内容：

```text
Create one complete 16:9 presentation slide image, exactly 1920x1080 landscape.

Deck style: calm-safety-purple — Singapore Human-Centred Safety Editorial.

Shared visual system: premium social-impact innovation pitch deck; contemporary Singapore documentary photography combined with crisp editorial infographic design; white canvas, ink black typography, soft grey surfaces, fine grey borders, safety violet #653AFF accents, deep violet #5229E6; bold Inter-like English sans serif; small uppercase monospace chapter tags; 8px-radius evidence panels; pill proof badges; generous safe margins; one dominant proof object occupying 45–60% of the slide; clear senior-friendly hierarchy; polished enough for a Singapore innovation competition final.

All audience-facing text must be English. Render only the exact visible text listed below. Do not add random words, fake logos, fake statistics, or filler text.

The entire final slide — photography, background, layout, typography, UI, labels, arrows, charts and page chrome — must be rendered inside this one image.

Quality constraints: all text large and readable at presentation size; exact spelling; no clipped title; no tiny paragraphs; no distorted hands, face or smartphone; no malformed UI; no watermark; no local-edit placeholders; keep every object inside a generous 16:9 safe area.

Negative prompt: generic corporate template, repeated four-card grid, dark sci-fi HUD, neon AI orb, glassmorphism, red-yellow-green risk dashboard, medical device imagery, hospital scene, helpless senior stereotype, fake WhatsApp logo, fake government logo, random symbols, illegible microcopy, cropped text, style drift.
```

每页只渲染 storyboard 中列出的 exact visible text。Prompt 内部说明不应出现在画面上。

## 九、12 页 Storyboard

### Slide 01 — Cover

Filename:

```text
slide-01-cover.png
```

Judging question：这是什么，第一眼是否真实、可信、与新加坡老人有关？

Exact visible text：

```text
KAKISTEPS SG
AI Safety Companion for Everyday Life
One message or photo. One clear and safe next step.
Singapore · Web + WhatsApp Guard
```

Composition：

- Cinematic editorial scene。
- Cover protagonist seated at an HDB dining table, smartphone in hand, clinic appointment notice on table。
- Person on right/mid-right, clean bright negative space on left。
- Huge title left, subtitle and tagline below。
- Small KS square mark and one violet rule。
- No UI panels beyond one subtle phone glow。

Main evidence object：human scenario。

QA risks：face/hands、Singapore setting、title spelling、too much text、pity expression。

生成并检查本页后，将批准的 cover 作为后续 scene slide 的人物与风格 reference。封面不过关时不要继续。

### Slide 02 — Why Now

Filename:

```text
slide-02-why-now.png
```

Judging question：为什么新加坡现在需要这个产品？

Exact visible text：

```text
WHY NOW
Singapore is ageing. Digital risk is rising.
20.7%
Citizens aged 65+ in 2025
23.9%
Projected by 2030
S$913.1M
Lost to scams in 2025
S$37,053
Average loss per elderly victim
53.5%
Of messaging-platform scam contacts were via WhatsApp
Safety must arrive before the next tap.
Sources: Population in Brief 2025 · Singapore Police Force, 2025
```

Composition：

- Evidence-led editorial data slide, not plain cards。
- One large upward demographic arc and one phone-message risk stream converge on a central older user silhouette。
- Four large numeric proof objects; WhatsApp statistic as a violet callout。
- Claim band near bottom。

Main evidence object：official data convergence board。

QA risks：数字错字、53.5% 限定语丢失、source footer 太小、图表制造额外数字。

### Slide 03 — Human Tension

Filename:

```text
slide-03-human-tension.png
```

Judging question：老人具体在哪些日常时刻需要帮助？

Exact visible text：

```text
THE HUMAN PROBLEM
Everyday messages can become high-stakes decisions.
Is this appointment real?
Should I tap this delivery link?
Can I share this OTP?
Help today is fragmented, reactive or too complex.
```

Composition：

- Three connected scenario moments, not three generic cards。
- Clinic appointment notice, parcel message, bank impersonation message。
- Cover protagonist at the centre of the journey, calmly uncertain rather than frightened。
- Purple decision points connect the three moments。

Main evidence object：one-day user journey with three decision pins。

QA risks：fake long phone text、American home、exaggerated fear、medical diagnosis symbolism。

### Slide 04 — Product Definition

Filename:

```text
slide-04-solution.png
```

Judging question：一句话到底做什么？

Exact visible text：

```text
THE SOLUTION
Not another chatbot. A calm next step.
MANUAL CHECK
Photo · Screenshot · Text
WHATSAPP GUARD
New incoming messages
Plain explanation
Risk level
One safe action
```

Composition：

- Central KakiSteps product hub inspired by the actual black/white/violet Web UI。
- Manual Check enters from left; WhatsApp Guard enters from right。
- One output rail exits below: explanation → risk → action。
- Use two large mode objects, not six tiny feature cards。

Main evidence object：central dual-mode product hub。

QA risks：looks like generic chat app、implies auto reply、too much UI microcopy。

### Slide 05 — Manual KakiSteps Experience

Filename:

```text
slide-05-manual-flow.png
```

Judging question：用户怎样从困惑走到行动？

Exact visible text：

```text
MANUAL KAKISTEPS
From confusion to action in seconds.
1  CAPTURE
2  UNDERSTAND
3  ACT SAFELY
Take a photo, upload a screenshot or paste text.
Plain-language explanation
One clear next step
Reminder · Share with family · Call 1799
```

Composition：

- Left: protagonist captures clinic appointment notice。
- Centre: compact AI interpretation core with no sci-fi orb。
- Right: large low-risk result inspired by `result-low.html` with calendar action。
- Three numbered steps dominate the slide。

Main evidence object：input → interpretation → safe action workflow。

QA risks：distorted UI text、medical advice implication、too many arrows、long body text。

### Slide 06 — WhatsApp Guard

Filename:

```text
slide-06-whatsapp-guard.png
```

Judging question：WhatsApp 持续保护如何运行，同时保持严格被动？

Exact visible text：

```text
WHATSAPP GUARD
Quiet protection for new incoming messages.
1  CONSENT
2  SCAN QR
3  PASSIVE CHECK
4  REAL-TIME ALERT
Text + images
Medium / High risk only
Never sends · Never replies · Never marks read
```

Composition：

- Horizontal four-step rail。
- Realistic QR-linked-device phone on left, passive filter in centre, high-risk Web alert on right。
- Use actual KakiSteps QR/dashboard design language as reference。
- A black “passive only” trust band grounds the page。

Main evidence object：QR-to-alert passive pipeline。

QA risks：fake WhatsApp reply arrow、brand logo distortion、implies reading full history、invalid QR as functional code。

### Slide 07 — Senior-First Experience

Filename:

```text
slide-07-senior-first.png
```

Judging question：为什么老人真的能用，而不是只给技术用户？

Exact visible text：

```text
SENIOR-FIRST BY DESIGN
Designed for seniors, not power users.
Large text
English + Simplified Chinese
Read aloud
48 px touch targets
Mobile + desktop
No prompt writing
```

Composition：

- One dominant responsive product experience: mobile screen foreground, desktop screen behind。
- Left or lower edge shows a senior using the interface comfortably。
- Six short usability proof labels arranged along one curved accessibility path, not a card grid。

Main evidence object：responsive UI + accessibility proof rail。

QA risks：tiny device UI、generic accessibility icons、Chinese characters accidentally rendered despite all-English requirement。

### Slide 08 — Trust and Privacy

Filename:

```text
slide-08-trust.png
```

Judging question：为什么用户和家人可以信任它？

Exact visible text：

```text
TRUST BY DESIGN
Trust is a product feature.
Explicit consent
Minimum data
Allowlisted actions
Pause · Unlink · Erase
No full chat history
No automatic forwarding
No banking actions
```

Composition：

- Central senior/user-owned control ring, not a cybersecurity padlock cliché。
- Four user controls close to the person。
- Three “never” boundaries outside the ring。
- Black/white/violet safety system; no red alarm styling。

Main evidence object：user-control privacy boundary map。

QA risks：implies encryption certification、government endorsement、surveillance imagery、too many locks。

### Slide 09 — Technology

Filename:

```text
slide-09-technology.png
```

Judging question：这个方案为什么在技术上可执行并具有差异？

Exact visible text：

```text
HOW IT WORKS
One shared safety engine across every entry point.
React Web
Fastify API
Shared Agent Core
Cloud Multimodal Model
Baileys Linked Device
Filter + Queue
Risk Engine
Real-time Alert
Strict TypeScript · Shared Zod contracts · Mock mode
```

Composition：

- Layered architecture board, bright editorial style, no dark HUD。
- Top: Manual Web and WhatsApp Linked Device as two inputs。
- Centre hero: Shared Agent Core with Prompt, Schema, Safety logic suggested visually but not added as extra text。
- Bottom/right: cloud model and real-time result path。
- One highlighted violet safety engine layer。

Main evidence object：dual-input shared-core architecture stack。

QA risks：too many labels、tiny connectors、invented vendor logos、local-model icon、data flowing back into WhatsApp as reply。

如果 WorkBuddy Skill 已真实完成并验证，可在本页增加一个小型 `WorkBuddy Skill` output badge；否则不出现。

### Slide 10 — Demo and Validation

Filename:

```text
slide-10-demo.png
```

Judging question：它是不是已经能演示，而不是概念？

Base exact visible text：

```text
WORKING DEMO
Two moments. Two clear next steps.
CLINIC APPOINTMENT
LOW RISK
Add calendar reminder
BANK IMPERSONATION
HIGH RISK
Stop · Do not share OTP · Call 1799
Reproducible mock mode
```

Verified evidence line：

- 从 `FINAL_RUN_REPORT.md` 和实际命令中选择一条最强、最短、真实的证据。
- 例如实际通过后才可加入：`[N] automated tests passing`。
- 未验证时不渲染该 badge，不保留 `[N]` 占位符。

Composition：

- Split-screen before/after demo wall。
- Left large low-risk result inspired by `result-low.html`。
- Right large high-risk result inspired by `result-high.html`。
- Bottom short reproducibility strip。
- UI must look like KakiSteps, but keep only short readable labels。

Main evidence object：two-case product result comparison。

QA risks：invented test count、UI gibberish、low/high risk color drift、fake real-user quote。

### Slide 11 — Impact and Roadmap

Filename:

```text
slide-11-impact-roadmap.png
```

Judging question：社会价值是什么，下一步如何落地？

Exact visible text：

```text
IMPACT
Safety that preserves autonomy.
SENIORS
Clearer decisions · Less fear
FAMILIES
Reassurance without surveillance
SINGAPORE
Safer digital participation
MVP DEMO → COMMUNITY PILOT → MULTILINGUAL EXPANSION
```

Composition：

- One central autonomy circle with senior in control。
- Three impact arcs for seniors, families and Singapore。
- Bottom milestone rail with three phases。
- Do not add fake KPI numbers。

Main evidence object：impact map + executable three-stage roadmap。

QA risks：claims measured impact without evidence、pity framing、government endorsement、crowded timeline。

### Slide 12 — Closing

Filename:

```text
slide-12-closing.png
```

Judging question：评委最后应记住什么，并支持什么下一步？

Exact visible text：

```text
KAKISTEPS SG
Every senior deserves a safe next step.
Calm help, right when it matters.
PILOT · VALIDATE · SCALE
```

Composition：

- Return to the cover protagonist in the same HDB environment, now confident and relaxed using the phone。
- A family member may be nearby but not taking control of the device。
- Brighter, optimistic natural light。
- Product mark and final slogan on left, scene on right。
- No generic “Thank You” title。

Main evidence object：resolved human scene and clear next-step ask。

QA risks：character identity drift、family member controlling phone、gratuitous happiness stock photo、misspelled slogan。

## 十、逐页生成规则

1. 使用内置 `image_gen`，不使用外部图片生成 CLI，除非用户另外明确要求。
2. 每个 slide 使用一次独立 ImageGen 调用；不要把 12 个页面当成一个 batch prompt。
3. Slide 01 为 brand/style gate：
   - 生成；
   - 保存到 workspace；
   - `view_image` 原图检查；
   - 不合格则重写 Prompt 并重生；
   - 通过后才能生成 Slide 02。
4. 场景页 Slide 03、05、12 使用已批准 cover 作为 reference image，要求保持主人公身份、服装和摄影语言。
5. UI 页使用 `agewell.zip` 或最新 React app 的参考截图；生成前先 `view_image`。
6. 当所有 reference 都有本地路径时使用 `referenced_image_paths`；不要同时使用 `num_last_images_to_include`。
7. 新生成且没有 reference 的页面省略两种 image-reference 参数。
8. 每次生成完成后，将选择的最终图从 `$CODEX_HOME/generated_images/...` 复制到 `slides/`；不要让项目最终引用只留在 `$CODEX_HOME`。
9. 使用 `identify` 或同等工具检查尺寸与比例。
10. 如果不是 16:9，不得本地裁切、加边或拉伸；整页重生。
11. 如果出现一个拼错单词、乱码、小字不可读、人物手指畸形、UI 错乱、Logo 幻觉或内容越界，整页重生。
12. 不用本地工具覆盖/修正文字、数字、箭头、Logo 或标签。
13. 可以使用本地工具创建 QA contact sheet，因为 contact sheet 不是最终 slide。

## 十一、文字预算

每页限制：

- 一个 chapter tag；
- 一个主标题；
- 一个主 claim；
- 3–7 个短标签或数据点；
- 最多一个短 footer group。

不得自行扩写 storyboard 中的文字。ImageGen 文字失败时优先：

1. 删除不必要标签；
2. 缩短 claim；
3. 放大主证据对象；
4. 减少 panel；
5. 重生整页。

不要缩成 tiny text。

## 十二、逐页 QA

在 `qa/qa.md` 中为每页记录：

```text
Slide:
Generation version:
Story claim: pass / fail
Exact English text: pass / fail
Spelling and numbers: pass / fail
16:9 full-page: pass / fail
Visual style consistency: pass / fail
Dominant proof object: pass / fail
Product truth: pass / fail
Human anatomy / UI quality: pass / fail
Safe margins / clipping: pass / fail
Decision: approved / regenerate
Reason:
```

重点核查：

- KakiSteps SG 拼写一致；
- Slide 02 四个数字准确；
- `messaging-platform` 限定语存在；
- Slide 06 没有 send/reply/read 能力暗示；
- Slide 08 没有“100% safe”或安全认证幻觉；
- Slide 09 数据流没有指向 WhatsApp outbound；
- Slide 10 的测试证据来自实际运行；
- 所有页面都是 English；
- 封面与 closing 主人公一致；
- Body slide 与 cover 属于同一 premium template family；
- 相邻页面不重复同一 grid；
- 无随机 Logo、乱码、水印或旧项目词汇。

## 十三、Deck 级 QA

完成 12 页后生成：

```text
qa/contact-sheet.png
```

缩略图检查：

- 第一眼能看出是同一套 KakiSteps SG Deck；
- cover 与 closing 有情景呼应；
- Slide 02、06、09、10 的证据对象明显；
- 情景页、流程页、架构页和 Demo 页有节奏变化；
- 白/黑/紫 palette 稳定；
- 没有某一页突然变成深色科幻或医疗蓝；
- 没有连续三页相同 card grid；
- 标题在缩略图仍可辨认；
- 12 页顺序形成问题 → 产品 → 信任 → 证据 → 影响 → 请求的链路。

逐张 `view_image` 原图检查，contact sheet 不能代替 full-size review。

## 十四、编译 PDF

全部页面 approved 后使用：

```bash
python /Users/baihe/Documents/auto-app-skill/auto-ppt-image-pdf/scripts/compile_slide_images_to_pdf.py \
  /Users/baihe/Documents/sg-age/pitch-deck/kakisteps-sg/slides \
  /Users/baihe/Documents/sg-age/pitch-deck/kakisteps-sg/final/KakiSteps-SG-Pitch-Deck.pdf \
  --strict \
  --report /Users/baihe/Documents/sg-age/pitch-deck/kakisteps-sg/qa/compile-report.json
```

验证：

- 12 pages；
- filename 顺序正确；
- 每页同一 16:9 比例；
- 没有 padding、crop、letterbox 或额外边框；
- PDF 可以正常打开；
- 第一页是 cover，最后一页是 closing。

## 十五、可选 image-only PPTX

只有用户需要 PPTX 或提交系统明确要求时再生成。

规则：

- 使用同一批 approved PNG；
- 每页放一张 full-bleed image；
- 不新增本地文字、页码、Logo 或形状；
- 不更改画面比例；
- 给包含外部事实的 Slide 02 在 speaker notes 中记录完整官方 URLs；
- 输出：

  `/Users/baihe/Documents/sg-age/pitch-deck/kakisteps-sg/final/KakiSteps-SG-Pitch-Deck.pptx`

## 十六、完成标准

以下全部满足才算完成：

1. 六个规划/来源文件已生成。
2. 12 个 slide Prompt 单独保存。
3. 12 张最终 slide 均为 ImageGen 一次性全页生成。
4. 全部页面为清晰 English。
5. 每页为真实 16:9，不靠本地裁切或补边修复。
6. 封面为新加坡老人日常情景，不是普通科技背景。
7. Body 页延续同一视觉系统并拥有主证据对象。
8. 所有数字、产品能力和验证结果真实。
9. 没有 fake logos、fake stats、乱码、拼写错误、畸形人物或错误 UI。
10. `qa/qa.md` 每页为 approved。
11. Contact sheet 完成 Deck 级检查。
12. Strict PDF compile 通过且为 12 页。
13. 最终 PDF 保存到指定绝对路径。
14. 如生成 PPTX，内容仅为 approved full-page slide images，来源 notes 完整。

现在从读取项目文档、建立 Deck 工作区和写 `brief.md` 开始。完成所有规划文件后，先生成并锁定情景型封面，再按 storyboard 一页一页调用 ImageGen，完成逐页 QA、contact sheet 和最终 PDF。
