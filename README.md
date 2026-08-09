# KakiSteps SG

面向新加坡老人及家人的全 TypeScript 日常安全 Web 产品。

> One message or photo. One clear and safe next step.

KakiSteps SG 提供两个共用安全契约、云模型适配器和测试样本的入口：

- **Manual KakiSteps**：拍照、上传截图或粘贴文字，返回内容说明、风险级别、一个明确下一步和经服务端 allowlist 筛选的安全操作。
- **WhatsApp Guard**：用户明确同意后，通过 Baileys Linked Devices 扫描 QR；后端严格被动监听新的 incoming 文字与图片，中高风险结果通过 WebSocket 实时进入 Web 告警。

没有模型密钥或 WhatsApp 账号时，`MODEL_MODE=mock` + `WHATSAPP_MODE=fake` 可运行同一条完整链路、演示控制和全部自动化测试。

## 已实现能力

- React 19、Vite、React Router、TanStack Query、Tailwind 4、typed REST/WebSocket client。
- 英文与简体中文、响应式手机/桌面页面、键盘与屏幕阅读器语义、大触控目标。
- 文字校验、相机 capture、图片上传/预览、确定性 demo fixtures、低/中/高/低置信度/`not_analyzed` 状态。
- 浏览器朗读、合法 `.ics` 下载、Web Share/clipboard/用户发起的 WhatsApp 分享、固定 ScamShield 1799、官方域名 allowlist。
- 匿名 owner session、明确 consent、SQLite、短期 QR、实时告警、分页、暂停/恢复、dismiss、false positive、purge、unlink、erase。
- fake 与 real Baileys adapter；只接收 `messages.upsert(type=notify)` 的 incoming text/image，包含有限重连、auth restore、图片下载与标准化。
- provider-neutral 模型接口及 OpenAI-compatible text/vision adapter；JSON 提取、Zod 校验、最多一次 repair、timeout/failure 均返回 `not_analyzed`。
- Docker Compose 同源生产构建、持久 `/data` volume、healthcheck、GitHub Actions CI、WorkBuddy Skill ZIP。

## 安全与隐私边界

WhatsApp public interface 不含发送、回复、react、标记已读、presence、relay 或群发能力。`markOnlineOnConnect=false`，`syncFullHistory=false`，且只分析第一版支持的新 incoming text、extended text、image/caption。

QR、完整 JID、Baileys credentials、cookie、API Key、raw image 和完整 transcript 不进入日志或 SQLite。可信号码只保存 keyed HMAC digest 与掩码；账号只保存掩码。模型输出在落库前限制长度并脱敏。不同 owner/account 的 REST、WebSocket、历史、去重、队列与误报计数相互隔离。

产品不执行支付、银行、Singpass/HealthHub 操作，不作医疗诊断，不自动修改药量，也不自动回复 WhatsApp。

## 目录

```text
apps/web                         React Web
apps/api                         Fastify API、SQLite、WebSocket、Baileys
packages/domain                  共享 Zod REST/WebSocket/模型契约
packages/agent-core              Prompt、模型适配、repair、风险与脱敏
packages/whatsapp-core           消息过滤、号码、上下文与 passive contracts
packages/test-fixtures           确定性文字/图片样本
e2e                              mobile + desktop Playwright
skills/kakisteps-workbuddy       WorkBuddy Skill 源文件
dist/skills                      可提交 Skill ZIP
docs                             产品、架构、来源与最终运行报告
```

## 本地启动

要求：Node.js 22+、pnpm 9.15.4。

```bash
corepack enable
pnpm install --frozen-lockfile
cp .env.example .env
pnpm dev
```

- Web：<http://127.0.0.1:5173>
- API：<http://127.0.0.1:3000>
- Vite 将 `/api`、`/health` 和 WebSocket 代理到 API；cookie 保持同源行为。
- 默认 mock/fake/demo，无外部 secret，也无需人工扫码。

若只启动某一侧：

```bash
pnpm dev:api
pnpm dev:web
```

## 验证命令

```bash
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm build
pnpm skill:validate
```

Playwright 自动启动隔离的 API/Web，使用空 `data/e2e`、mock model 和 fake WhatsApp；无需真实账号或密钥。

## Docker Compose

```bash
docker compose up --build
```

打开 <http://localhost:3000>。单一 Node 进程同源提供 React static build、Fastify API、WebSocket 和 WhatsApp lifecycle；SQLite 与 auth state 位于命名 volume 的 `/data`。Compose 默认使用 mock/fake demo，并内置 healthcheck：

```bash
docker compose ps
curl http://localhost:3000/health
docker compose down
```

公开部署前，设置 `NODE_ENV=production`，用部署平台 secrets 覆盖 `COOKIE_SECRET`、`SESSION_TOKEN_PEPPER`，并设置正确的 `PUBLIC_ORIGIN`、`COOKIE_SECURE=true`、真实 model/WhatsApp mode。不要把 secret 写进 image、Compose 文件的公开版本或 Vite 变量。

## Live 云模型

默认 OpenAI-compatible endpoint 是腾讯 TokenHub 新加坡地址；模型 ID 与密钥只来自服务端环境变量：

```bash
MODEL_MODE=live
LLM_BASE_URL=https://tokenhub-intl.tencentmaas.com/v1
LLM_API_KEY=...
LLM_TEXT_MODEL=...
LLM_VISION_MODEL=...
LLM_ENABLE_JSON_SCHEMA=false
```

只有 provider 明确支持 `response_format=json_schema` 时才启用最后一项。adapter 的 text、vision、timeout、HTTP error、空输出、fenced JSON、一次 repair 成功/失败均有 fetch-mocked tests；外部凭证调用状态见最终报告。

## Real WhatsApp Linked Devices

```bash
WHATSAPP_MODE=real
ENABLE_DEMO_CONTROLS=false
```

在 Web 的 Guard setup 同意数据处理、命名连接并扫描 QR。auth state 保存在 `DATA_DIR/whatsapp-auth`；正常进程退出只 end socket，明确 Disconnect/Unlink 才 logout 并删除 auth。real adapter 的可编译性、passive source boundary 与 lifecycle contract 有自动测试；需要真人扫码的实际状态见最终报告。

## WorkBuddy Skill

源文件在 `skills/kakisteps-workbuddy`，提交包为 `dist/skills/kakisteps-workbuddy.zip`。验证及官方本地打包命令见 `skills/kakisteps-workbuddy/PACKAGING.md`。Skill 复用相同风险 taxonomy、输出字段、Prompt 原则和四个 fixtures，不包含 API Key、cookie 或 WhatsApp auth。

## 文档与来源

- [最终运行报告](docs/FINAL_RUN_REPORT.md)
- [产品方案](docs/PRODUCT_PLAN.md)
- [实现蓝图](docs/IMPLEMENTATION_BLUEPRINT.md)
- [WhatsGuard / Baileys 分析](docs/WHATSGUARD_BAILEYS_ANALYSIS.md)
- [设计功能清单](docs/DESIGN_FUNCTION_HANDOFF_PROMPT.md)
- [第三方声明](THIRD_PARTY_NOTICES.md)

改写自 WhatsGuard 的文件保留源 commit 与 Apache-2.0 attribution；完整说明及其他依赖许可证见 `THIRD_PARTY_NOTICES.md` 和 `docs/licenses/APACHE-2.0.txt`。
