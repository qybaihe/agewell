# KakiSteps SG — 中断续作交接提示词

> 用途：把本文从“交给续作线程的完整提示词”开始的内容完整复制到新的开发任务中。本文已经基于当前工作区逐项检查，不是重新立项提示词。

---

## 当前完成度审计

审计时间：2026-08-09
工作区：`/Users/baihe/Documents/sg-age`

### 最终目标

完成一个可真实运行、可演示、可部署的 **KakiSteps SG 全 TypeScript Web 产品**：

1. 老人可以在手机或电脑浏览器中拍照、上传截图或粘贴文字，让云端多模态模型解释内容并给出一个安全的下一步。
2. 用户明确同意数据处理后，可以通过 Baileys 扫描 QR 连接 WhatsApp Linked Devices。
3. 长驻后端持续、严格被动地监听新收到的文字和图片，经过过滤、队列和云模型判断后，将中高风险内容实时显示为 Web 告警。
4. 产品提供中英文、朗读、日历提醒、家人分享、ScamShield 1799、可信联系人、暂停、恢复、解除连接和删除数据。
5. 没有外部密钥或真实 WhatsApp 账号时，`MODEL_MODE=mock`、`WHATSAPP_MODE=fake` 仍可完成全链路演示和自动化测试。
6. 最终同时交付 React Web、Fastify API、Baileys 持续监听、云模型适配器、WorkBuddy Skill、Docker Compose、自动化测试和最终运行报告。

### 已经完成的部分

- 已建立 pnpm workspace、严格 TypeScript、ESM、ESLint、Prettier、Vitest 和 Playwright 基础配置。
- 已建立 `packages/domain`，包含共享 Zod 数据结构和 REST/WebSocket/模型输出契约。
- 已建立 `packages/agent-core`，包含双语标签、诈骗分类 Prompt、手动分析 Prompt、mock provider、OpenAI-compatible provider、风险引擎、官方链接 allowlist 和 JSON 提取工具。
- 已建立 `packages/whatsapp-core`，包含号码规范化、可信号码匹配、消息过滤、消息类型映射和五条内存聊天上下文。
- 已建立 `packages/test-fixtures`，包含确定性的文字与图片演示样本。
- 已建立一套较完整的 Fastify API 代码：匿名 owner session、cookie、consent、SQLite、分析接口、WhatsApp 账号接口、告警、可信联系人、WebSocket、fake client 和 real Baileys client。
- Baileys 代码已经包含 QR、`creds.update`、`messages.upsert(type=notify)`、LID 解析、图片下载、有限重连、shutdown/unlink 区分，并保持 public interface 严格被动。
- 已保留 WhatsGuard 来源说明、Apache-2.0 文本和 `THIRD_PARTY_NOTICES.md`。
- 当前已有 10 个测试文件、70 个测试；`pnpm test` 全部通过。

### 实测命令结果

```text
pnpm typecheck  PASS
pnpm test       PASS：10 files / 70 tests
pnpm build      PASS，但只构建 packages 和 apps/api；没有 Web 项目
pnpm lint       FAIL：7 errors / 1 warning
pnpm test:e2e   FAIL：Playwright webServer 无法启动
```

API 使用真实入口启动时会立即退出：

```text
MODEL_MODE=mock WHATSAPP_MODE=fake PORT=3100 \
DATA_DIR=./data/e2e pnpm --filter @kakisteps/api start

fatal startup error: logger options only accepts a configuration object.
```

根因位于 `apps/api/src/server.ts`：Fastify 5 收到的是 Pino 实例，却使用了 `logger` 选项；应改为经过当前 Fastify 版本验证的 `loggerInstance` 用法。API integration tests 使用 `logger: false` 创建 Fastify，所以没有发现真实入口故障。

### 仍然缺失的主要交付物

- `apps/web` 完全不存在，React Web 完成度为 0。
- `e2e` 测试目录不存在。
- `Dockerfile`、Compose 文件和生产容器流程不存在。
- `skills/kakisteps-workbuddy` 不存在。
- `docs/FINAL_RUN_REPORT.md` 不存在。
- 没有 CI 配置。
- 当前 Git 仓库没有提交，所有项目文件仍为 untracked；续作时不要误删现有文件。

### 综合判断

- 规划与架构文档：基本完成。
- shared domain/agent/WhatsApp core：完成度较高，但仍有正确性缺口。
- API/backend：主体代码约完成六成，但真实启动入口目前不可用，真实 Baileys 和 live provider 尚未验证。
- React Web、浏览器交互、响应式流程：尚未开始。
- E2E、Docker、WorkBuddy、最终验收：尚未开始。
- 按最终 Definition of Done 计算，整体大约 **35%–40%**；目前属于“后端基础半成品”，还不是可提交的 Web Demo。

---

# 交给续作线程的完整提示词

你现在接手 `/Users/baihe/Documents/sg-age` 中中断的 **KakiSteps SG** 项目。上一轮已经写完一部分 shared packages 和 API/backend，但在 React Web 开始之前中断。

你的任务不是重新规划或重写脚手架，而是基于现有代码继续开发，直到完整产品、测试、Docker 和交付报告全部达到 Definition of Done。请直接编辑文件并运行验证命令，不要只输出建议、伪代码或下一步清单，也不要在每个里程碑之间等待确认。

## 一、先建立正确上下文

开始修改前依次完整读取：

1. `/Users/baihe/Documents/sg-age/docs/PRODUCT_PLAN.md`
2. `/Users/baihe/Documents/sg-age/docs/WHATSGUARD_BAILEYS_ANALYSIS.md`
3. `/Users/baihe/Documents/sg-age/docs/IMPLEMENTATION_BLUEPRINT.md`
4. `/Users/baihe/Documents/sg-age/docs/DESIGN_FUNCTION_HANDOFF_PROMPT.md`
5. `/Users/baihe/Documents/sg-age/docs/NEW_THREAD_HANDOFF_PROMPT.md`
6. `/Users/baihe/Documents/sg-age/docs/CONTINUATION_HANDOFF_PROMPT.md`

然后检查：

- 当前 Git status 和所有现有源文件；
- 根目录及上级是否存在 `AGENTS.md`；
- root 与各 workspace package scripts；
- `pnpm-lock.yaml` 中的准确依赖版本；
- 当前 lint、typecheck、test、build、runtime 和 E2E 基线。

保留现有规划文档、测试、来源声明和已经可用的实现。不要用新的空项目覆盖当前代码，不要删除测试来制造通过结果。

## 二、本次续作的唯一结果目标

交付一个手机和电脑都能使用的 React Web 产品，并通过同源 Fastify 服务连接现有 Agent Core、SQLite、WebSocket、fake/real Baileys 和 mock/live 云模型。

核心承诺保持不变：

> One message or photo. One clear and safe next step.

两个入口共享同一套 domain contracts、Prompt、风险逻辑和 fixtures：

1. **Manual KakiSteps**：拍照、上传截图、输入文字，返回内容说明、风险、一个明确的下一步和安全操作。
2. **WhatsApp Guard**：用户同意后扫描 QR，后端持续、严格被动地监听新收到的文字和图片；中高风险消息实时进入 Web Dashboard。

老人端是 React Web。WorkBuddy Skill 是比赛附加提交物，不应成为老人主要操作界面。

## 三、不可改变的边界

### 技术边界

- 全项目使用 TypeScript strict + ESM。
- 使用当前 pnpm monorepo，不改成另一个语言或框架。
- 前端：Vite、React、React Router、TanStack Query、Tailwind、原生 typed WebSocket hook。
- 后端：Node 22+、Fastify、SQLite、Baileys、Pino、sharp、p-queue。
- 所有跨边界结构继续从 `packages/domain` 的 Zod schemas 共享，前后端不得复制一套手写类型。
- 云模型使用 provider-neutral interface 和 OpenAI-compatible adapter；不接本地模型。
- 默认支持腾讯 TokenHub 新加坡 endpoint，但模型 ID 与密钥只从环境变量读取。

### WhatsApp 安全边界

- 只处理 `messages.upsert(type=notify)` 的新 incoming 消息。
- 忽略 `fromMe`、status broadcast、protocol/system/reaction/call/group-change 等内容。
- 第一版只分析 text、extended text、image + caption。
- `markOnlineOnConnect: false`、`syncFullHistory: false`。
- public service interface 以及前端 API 中不得出现 send、reply、react、mark read、presence、bulk message 或自动转发能力。
- 进程退出只能 end socket；只有用户明确执行 Disconnect/Unlink 时才能 logout 并删除 auth state。
- QR、完整 JID、完整号码、Baileys credentials 和 raw image 不得进入日志、SQLite 或浏览器持久存储。

### 产品边界

- 不做医疗诊断、自动改变药量、支付、银行操作、Singpass/HealthHub 自动操作或 WhatsApp 自动回复。
- 不要求老人编写 Prompt。
- 没有 API Key 或人工扫码时不得停止开发；继续完成 mock/fake 模式、live adapter 和全部可自动验证的部分。
- 视觉创意会在独立设计流程中完成。本线程优先实现功能、信息架构、状态、可访问性和响应式行为；组件结构与 design tokens 要便于后续替换，不要因等待视觉稿而停止。

## 四、第一步：修复当前可运行基线

在增加功能前先完成以下 P0：

1. 修复 `apps/api/src/server.ts` 的 Fastify 5 Pino 实例配置，使真实 `start`/`dev` 命令可以运行。
2. 修复当前 7 个 lint errors 和 1 个 warning；不要通过全局关闭规则规避。
3. 启动实际服务而不只是 Fastify inject 测试：

   ```bash
   MODEL_MODE=mock WHATSAPP_MODE=fake PORT=3100 \
   DATA_DIR=./data/dev pnpm --filter @kakisteps/api start
   ```

4. 用 HTTP 请求验证 `/health`、创建 session、读取 session 和 mock text analysis。
5. 在这一阶段结束时重新运行：

   ```bash
   pnpm lint
   pnpm typecheck
   pnpm test
   pnpm build
   ```

以上四项未通过前，不要把现有 backend 标记为完成。

## 五、修复已有 backend 的关键正确性缺口

逐项检查并补充自动化测试：

### 5.1 Zod 边界与 consent

- REST route 目前大量使用 `as { ... }` 直接转换 request body/query/params；改为共享 Zod schema parse/safeParse，并返回一致的 4xx error shape。
- 对 REST response、WebSocket event 和模型 output 保持 schema 验证。
- 在任何内容实际发给 live 云模型之前验证 owner consent；未同意时 provider 不得被调用。
- 前端在 Manual Analysis 和 WhatsApp Setup 两条需要云处理的流程中都提供明确 consent 路径。
- 增加测试证明未 consent 时不会调用 live/provider adapter，而不是只测试“不能创建 WhatsApp account”。

### 5.2 OpenAI-compatible provider

- 当前 `parseWithRepair` 未被调用；实现“JSON-only Prompt → 提取首个 JSON → Zod validate → 最多一次 repair request → 再 validate”。
- repair 仍失败、timeout、空响应或 provider error 时返回 `not_analyzed`，绝不伪装成 low/safe。
- 当前 `LLM_ENABLE_JSON_SCHEMA=true` 发送的是空 object schema；改成真实可用的 schema，或者在 provider 不支持时明确关闭并使用上述 repair path。
- 为 text、vision、timeout、HTTP error、空输出、fenced JSON、invalid JSON、一次 repair 成功、repair 失败分别编写 fetch-mocked tests。
- 不在错误或日志中泄露 API Key、原始正文或 base64 image。

### 5.3 对话上下文与多账号隔离

- `MessagePipeline` 已生成 `contextLines`，但 provider 当前没有使用它；确保最多五条 prior context 实际进入 verdict user turn。
- 当前 `ChatHistory` 和 `RiskEngine` 是全局单实例；按 account/chat 隔离 history、message dedupe 和 false-positive counters，避免不同 owner/account 的相同 message id、chat id 或 category 互相影响。
- false-positive counter 从 SQLite 恢复时也必须按 account 隔离。
- 增加跨 owner/account 的冲突测试。

### 5.4 WhatsApp 状态与持久化

- 当前 reconnect 分支发出 `disconnected` 而不是 contract 中的 `reconnecting`；修正状态机并测试 bounded reconnect。
- pause 目前只修改 `monitoring_enabled`，却只通过 WebSocket临时发送 `paused`；REST/刷新后的状态必须一致。
- resume 不得在 socket 实际断开时无条件宣称 `ready`。
- 当前 ready 分支可能把完整号码写入名为 `masked_phone_number` 的字段；SQLite 中只能保存 mask 后的号码。
- unlink/disconnect 后必须能够真正清除旧 masked number；当前 `COALESCE` 更新方式无法用 `null` 清空。
- `restoreAll()` 只恢复确实存在有效 auth state 的账号，不要在每次重启时为从未扫描的 idle account 自动生成 QR。
- auth failure、QR、connecting、ready、reconnecting、disconnected、paused、unlink 和 graceful shutdown 都要有 fake-adapter tests。
- 为 duplicate-socket prevention、`creds.update`、incoming image、download failure、status/fromMe/system ignore 和重启恢复增加可重复测试。

### 5.5 Ownership、可信联系人和隐私

- 删除 trusted contact 时验证 `contactId` 确实属于 URL 中的 account；不能仅验证 account 属于 owner。
- 可信号码不能接受过短数字。建立合理的最短长度和 E.164/新加坡号码规范化规则，避免三位尾号将大量发送者错误加入 safe list。
- 审查 alert excerpt、sender display name、trigger 和 evidence 的落库策略，确保只有规定的短摘要，没有完整 transcript 或敏感凭据。
- `/health` 当前把 WhatsApp 状态固定为 `idle`、data volume 固定为 `true`；返回真实但不敏感的健康状态。
- Session TTL、cookie max-age 和 config overrides 保持一致；当前 `envInt`/`envBool` 绕过 merged overrides 的问题需要修复并测试。
- 加入 security headers、同源生产配置以及 REST/WebSocket owner isolation tests。

### 5.6 安全操作

- 模型输出中的任意 URL 或电话号码不能直接成为 action。
- 当前 action Prompt 强制 `officialUrl=null`，因此 official-link action 实际无法生成。使用内部 candidate → server allowlist，或服务端确定性机构映射，使合规的官方操作真实可用，同时任意输入链接始终被拒绝。
- ScamShield 1799 必须来自服务端常量/allowlist。

## 六、实现完整 React Web

创建 `apps/web`，并加入当前 pnpm workspace。不得只生成静态展示页；所有核心控件必须接真实 API、WebSocket 和状态流。

### 6.1 基础设施

- Vite + React + strict TypeScript。
- React Router。
- TanStack Query 管理 REST server state 和 mutation invalidation。
- typed API client 从 `@kakisteps/domain` schema 解析 response。
- 原生 WebSocket hook：自动连接、断线重连、事件 Zod 校验、owner cookie 同源发送、组件卸载清理。
- Tailwind 和集中 design tokens；保持后续视觉稿容易替换。
- English / 简体中文；语言设置真实持久化到 API。
- 自动创建/恢复匿名 session，401 时只重建一次，避免循环。
- 提供可访问的 loading、empty、error、retry 和 confirmation 状态。

### 6.2 页面与多层流程

以 `/Users/baihe/Documents/sg-age/docs/DESIGN_FUNCTION_HANDOFF_PROMPT.md` 为完整功能清单，至少完成下列路由和所有子状态：

```text
/
├── Manual Analysis 入口
├── WhatsApp Guard 入口
└── Demo Fixtures 入口

/analyse
├── 选择输入方式
├── 相机拍照
├── 图片上传
├── 文字输入
├── 内容确认
├── 分析中
└── 低 / 中 / 高 / 低置信度 / not_analyzed / failure 结果

/guard
├── 未连接概览
├── 已连接 Dashboard
├── 正常监听 / 暂停 / 重连 / 断开 / 重新授权
├── 告警空状态
└── 告警列表和分页

/guard/setup
├── 数据处理说明
├── consent
├── 账号名称
├── QR 准备中 / 可扫描 / 已过期
├── connecting
└── success / failure

/guard/alerts/:id
├── 风险详情
├── 证据与下一步
├── dismiss
└── false positive

/settings
├── 语言
├── 朗读设置
├── 连接状态
├── 可信联系人列表 / 新增 / 校验 / 删除确认
├── 清空告警确认
├── disconnect/unlink 确认
└── erase all data 双重确认
```

### 6.3 手动分析能力

- 文字输入有长度与空值校验。
- 图片输入支持 `accept="image/*"`、移动端 capture、预览、重选和取消。
- 同一个 flow 支持 demo fixtures，一键跑 appointment、notice、safe chat 和 scam text/image。
- 结果显示 `title`、`simpleSummary`、`nextStep`、deadline、location、evidence、risk、confidence 和安全 actions。
- provider failure 必须显示“未完成分析/请重试”，不得显示 safe。
- 浏览器 `speechSynthesis` 可以朗读关键结果，并可停止。
- deadline 可下载合法 `.ics` 文件。
- family share 优先使用 Web Share API；fallback 到复制文本或 `wa.me`，但不得由后端自动发送。
- 高风险结果提供固定的 ScamShield 1799 操作。
- 只有 server allowlist 通过的 `officialUrl` 才能出现可点击官方链接。

### 6.4 WhatsApp Guard 能力

- setup 过程中先 consent，再创建 account，再 connect。
- QR 只保存在组件内存，不进 localStorage/sessionStorage/日志；按 `expiresAt` 显示过期并允许刷新。
- WebSocket 处理 `whatsapp.state`、`whatsapp.qr`、`analysis.started/completed/failed` 和 `alert.created`。
- 页面刷新后先用 REST 恢复持久状态，再用 WebSocket接增量事件。
- Dashboard 能真实执行 pause、resume、dismiss、false positive、purge、unlink 和 erase。
- fake mode 提供明确的 Demo 控制，能在没有真实账号时模拟扫码、注入安全样本和诈骗文字/图片；这些 dev endpoints 在 real/production mode 不可用。
- UI 中明确说明产品只读取支持的新 incoming 内容，不会回复、发送、标记已读或操作账户。

### 6.5 响应式与可访问性

- 手机端单栏、桌面端信息与结果/状态可并列，但使用相同 routes 和组件逻辑。
- 所有核心流程在 390×844 和 1280×800 视口都没有横向溢出。
- 大触控区域、可见 focus、键盘操作、语义 heading、form label、状态文字和 live region。
- 风险和连接状态不能只靠颜色表达。
- QR、错误、成功、loading、empty 和 confirmation 都有可被屏幕阅读器理解的文字。

## 七、补齐 WorkBuddy Skill

创建：

```text
skills/kakisteps-workbuddy/
├── README.md
├── manifest/配置文件
├── prompts/
├── fixtures/
└── 打包与验证说明
```

要求：

- 先从官方、当前可用的 WorkBuddy 文档或本地示例确认最新 manifest/打包格式，不要凭记忆虚构。
- 复用 `packages/domain` 的 risk taxonomy、Prompt 原则、输出字段和 fixtures。
- 支持 text/image evidence，输出与 `ScamVerdict`/`ActionAnalysisResult` 一致。
- 不包含 API Key、cookie、WhatsApp auth 或本地模型。
- README 写清触发方式、配置、数据处理和 fixture 验证步骤。
- 生成可提交的 ZIP，并记录校验命令和结果。

## 八、Docker、生产运行与工程命令

完成一个生产 image 同时运行 API、Baileys 和 React static build：

- Node.js 22 multi-stage Dockerfile。
- pnpm frozen-lockfile install。
- 构建 shared packages、Web 和 API。
- Fastify 通过 `@fastify/static` 同源提供 SPA，并正确 fallback 到 `index.html`，但不吞掉 `/api/*` 与 `/health` 的 404。
- `/data` 作为 SQLite + Baileys auth persistent volume。
- Compose 提供 mock/fake 可直接启动的默认演示配置，以及 live/real 环境变量说明。
- healthcheck 验证 `/health`。
- 生产 secrets 不写进 image、Git 或客户端 bundle。

根目录最终必须真实支持：

```bash
pnpm install --frozen-lockfile
pnpm dev
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm build
docker compose up --build
```

`pnpm dev` 必须同时启动 Web 和 API；Vite dev proxy、cookie 和 WebSocket 要实际可用。

## 九、补齐自动化测试

不要只保持现有 70 个 backend tests。至少补充：

### Unit / integration

- request/response Zod parsing；
- OpenAI-compatible provider 全部成功与失败分支；
- one-repair path；
- consent before cloud call；
- redaction helpers；
- account-scoped history/dedupe/false positives；
- trusted-contact ownership和最短号码；
- masked phone persistence/clear；
- pause/resume/status state machine；
- restore with/without auth state；
- WebSocket owner isolation；
- `.ics`、share text、i18n mapping；
- public WhatsApp interface 无任何 outbound capability。

### Frontend component tests

- session bootstrap；
- analyse form validation；
- low/medium/high/not_analyzed result；
- consent、QR、expired、ready、reconnecting、auth failure、paused；
- empty alerts、alert detail、dismiss/false positive；
- destructive confirmations；
- WebSocket reconnect 和 invalid event drop。

### Playwright E2E

在 mobile 与 desktop 两个 project 中至少覆盖：

1. 首次访问 → session → demo/manual text → 结果。
2. 图片 fixture → 分析结果。
3. consent → create account → fake QR → simulate scan → ready。
4. 注入安全消息 → 不产生告警。
5. 注入诈骗文字 → 实时告警 → detail → dismiss/false positive。
6. 诈骗图片 fixture → 实时告警。
7. pause/resume。
8. trusted contacts。
9. purge、unlink、erase。
10. 键盘和窄屏无横向溢出检查。

CI/E2E 不能依赖真实 WhatsApp、人工扫码或 live model key。

## 十、执行顺序

按以下顺序持续推进，不要在步骤之间停下来等待回复：

1. 读取现有文档与源码，复现基线。
2. 修复 API 真实启动和 lint。
3. 修复 backend P1 正确性、隐私和状态机缺口并补测试。
4. 创建 `apps/web`，先完成 session + Manual Analysis 纵向链路。
5. 完成 Guard consent + fake QR + realtime alert 纵向链路。
6. 扩展全部页面、设置、可信联系人和 destructive flows。
7. 完成 speech、`.ics`、family share、1799 和 official allowlist actions。
8. 完成 live provider 的 repair、timeout 和 vision path。
9. 验证 real Baileys adapter 的可编译性与 fake contract parity；有人工扫码条件时再做 live smoke test。
10. 完成 WorkBuddy Skill、fixtures 和 ZIP。
11. 完成 Docker/Compose、production static serving 和 healthcheck。
12. 完成 component tests、Playwright E2E 和 CI。
13. 运行全量验收，修复到通过。
14. 更新 README 并生成最终报告。

外部凭证或人工扫码是唯一允许保留为“待人工验证”的事项；它们不能成为停止 mock/fake、UI、测试、Docker 或文档开发的理由。

## 十一、最终验收标准

以下全部成立才算完成：

1. `pnpm lint`、`pnpm typecheck`、`pnpm test`、`pnpm test:e2e`、`pnpm build` 全部通过。
2. `MODEL_MODE=mock`、`WHATSAPP_MODE=fake`、无外部 secrets 时可从空数据目录启动完整产品。
3. 手机和桌面都能完成文字和图片 Manual Analysis。
4. 用户可以 consent、显示 QR、完成 fake link；real adapter 保持可运行扫码路径。
5. 有 auth state 时 backend 正常重启可以恢复连接；无 auth state 的 idle account 不会自动制造错误状态。
6. 新 incoming text 会进入持续处理 pipeline。
7. incoming image 会进入下载、normalise、vision pipeline。
8. safe fixture 不产生 medium/high alert。
9. scam text/image fixture 实时产生 alert。
10. public bridge/API 不存在发送、回复、react、mark read 或 presence 能力。
11. timeout/provider/parse/repair failure 显示 `not_analyzed`，不显示 safe。
12. 日志和 SQLite 中没有 full transcript、raw image、QR、API Key、cookie、credential、完整 JID 或完整号码。
13. pause/resume、trusted contacts、dismiss、false positive、purge、unlink 和 erase 全部可用且刷新后状态一致。
14. owner A 不能读取或修改 owner B 的 QR、account、contact 或 alert。
15. Docker Compose 可启动完整同源产品并使用 persistent `/data` volume。
16. `THIRD_PARTY_NOTICES.md` 和所有改写文件 attribution 完整。
17. WorkBuddy Skill 可打包、有 README、无 secrets、有 fixtures。
18. UI 覆盖 `DESIGN_FUNCTION_HANDOFF_PROMPT.md` 中的必需页面与关键状态。
19. README 的运行命令与实际行为一致。
20. 生成 `/Users/baihe/Documents/sg-age/docs/FINAL_RUN_REPORT.md`。

## 十二、最终报告要求

`docs/FINAL_RUN_REPORT.md` 必须记录：

- 实际实现的功能和目录；
- 架构与 data flow；
- 所有执行过的验收命令、日期、exit code 和结果摘要；
- unit/integration/component/E2E 数量；
- mobile/desktop E2E 覆盖；
- mock/fake demo 启动方式；
- live model 配置方式与实际验证状态；
- real WhatsApp 扫码、重启恢复、文字、图片、unlink 的实际验证状态；
- Docker build/run/healthcheck 证据；
- WorkBuddy ZIP 路径和验证结果；
- 日志/SQLite 隐私审计结果；
- 仅依赖外部凭证或人工扫码的剩余事项。

完成前不要把 TODO、未接线按钮、只有静态 UI、空 schema、跳过的 E2E 或“build 能过但服务起不来”当成完成。现在从复现当前基线和修复 Fastify runtime 开始，持续工作到 Definition of Done。
