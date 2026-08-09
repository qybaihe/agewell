# KakiSteps SG — Final Run Report

**验收日期：** 2026-08-09
**工作区：** `/Users/baihe/Documents/sg-age`
**运行环境：** macOS arm64、Node.js 22.23.1、pnpm 9.15.4、Docker Engine 28.3.2

## 1. 交付结果

项目现为可运行、可演示、可部署的全 TypeScript 产品：

- `apps/web`：React/Vite 老人端 Web，完整承接原 46 个设计页面/状态并新增账号/登录/注册、家庭邮箱和统一拍照优先主页，包含精简移动导航、Manual Analysis、Guard、alerts、settings、可信联系人及所有系统状态。
- `apps/api`：Fastify、SQLite、匿名/注册 owner、scrypt 登录、多设备 session、加密家庭邮箱、mock/Resend 发件、consent、WebSocket、静态 SPA、fake/real Baileys lifecycle。
- `packages/domain`：跨 REST、WebSocket、模型边界共享的 Zod contracts。
- `packages/agent-core`：双语 Prompt、OpenAI-compatible text/vision、JSON repair、风险、allowlist、脱敏。
- `packages/whatsapp-core`：严格被动消息过滤、号码规范化、可信号码匹配、五条内存上下文。
- `packages/test-fixtures`：安全、诈骗文字、诈骗图片、预约/通知等确定性样本。
- `skills/kakisteps-workbuddy`：可验证、可打包的 WorkBuddy Skill。
- `Dockerfile` / `docker-compose.yml`：Node 22 multi-stage 同源 image 与持久 volume。
- `.github/workflows/ci.yml`：frozen install、lint、typecheck、tests、build、E2E、Skill、Docker build。

旧的空 Python skeleton 已移除；运行产品和提交物不依赖 Python。Python 仅由官方 WorkBuddy 打包脚本及 Docker 原生模块构建工具使用。

## 2. 架构与数据流

```mermaid
flowchart LR
  B["React Web"] -->|"typed REST + owner cookie"| F["Fastify API"]
  F --> Z["shared Zod contracts"]
  F --> S["SQLite: bounded summaries + state"]
  F --> M["provider-neutral model"]
  M --> O["OpenAI-compatible live or mock"]
  F --> E["Email provider: Resend or mock"]
  W["Baileys real or fake"] -->|"notify incoming text/image only"| Q["account queues + filters"]
  Q --> M
  Q --> S
  F -->|"validated owner-only WebSocket"| B
  V["/data volume"] --> S
  V --> W
```

### Manual Analysis

浏览器校验文字或 5 MB 图片 → consent → typed API → 图片去元数据/像素与字节限制 → model JSON → 提取首个 JSON → Zod validate → 至多一次 repair → 风险与安全操作 allowlist → Web 结果。timeout、provider、空响应或 repair failure 返回 `not_analyzed`，不会伪装为 safe。

### WhatsApp Guard

consent → account → owner-only 内存 QR → Linked Devices → `messages.upsert(type=notify)` → fromMe/status/system/type/可信号码过滤 → 每 account/chat 最多五条上下文 → account queue/model → 仅 medium/high 保存短摘要 → owner-only WebSocket alert。暂停状态持久化；重启只恢复有 auth state 的连接；普通 shutdown 只 end socket；明确 unlink 才 logout 并清 auth。

## 3. Web 功能与页面

- `/`：所有用户直接看到统一的拍照优先主页，不经过 Landing；上传/粘贴为次级入口，下方是 Guard、alerts、账号/家庭邮箱概览。
- `/analyse/*`：输入方式、camera capture、upload、text、demo、confirm、progress、low/medium/high/uncertain/not-analyzed。
- `/guard/setup/*`：说明、双 consent、名称、QR loading/scan/expired、connecting、success/failure。
- `/guard`：idle/listening/paused/reconnecting/disconnected/auth failure、demo injection、分页 alerts。
- `/guard/alerts/:id`：风险、证据、下一步、resolved、false alarm。
- `/settings/*`：语言、朗读、连接、可信联系人、purge、unlink、双确认 erase。
- `/account/*`：匿名会话原地注册、登录恢复、账号资料、子女/照护者邮箱、logout。
- `/error/*` 与 404：offline、rate limit、model/image/session 等可恢复状态。

英文和简体中文均来自集中 copy mapping；语言持久化到 session。结果支持 speech synthesis、停止朗读、RFC 5545 风格 `.ics`、Web Share/clipboard/用户发起的 `wa.me` fallback、ScamShield 1799 及服务端 official allowlist。

390×844 与 1280×800 使用相同 routes/components；手机显示 safe-area 固定首页/拍照/防护/设置四入口，拍照为突出的中心操作，账号纳入设置层级，语言切换只出现在设置页。匿名、注册和登录状态共用精简首页，正文为 17px，重复步骤标签与介绍段落已移除，触控区仍至少 48px。登录表单使用移动邮箱键盘和正确 autocomplete。Manifest、maskable/app icons、Apple 元数据和只缓存静态外壳的 service worker 使部署站点可从手机主屏幕 standalone 打开。Playwright 验证核心路由无横向溢出、skip link 和键盘焦点。风险及连接状态均有非颜色文字表达；QR、loading、empty、error、success、confirmation 有语义文本/live region。

联合前端以现有 Fastify/domain contract 为权威：unlink 后 `status=idle` 会回到 setup；重新链接复用后端保存的 account label 与 Trusted Contacts；刷新丢失的内存 QR 会通过既有 connect contract 获取新码；consent review 会恢复已同意状态并返回 Settings；session language 同步到 `<html lang>`。详细 route/API/event 矩阵见 `docs/FULL_STACK_INTEGRATION_REPORT.md`。

## 4. Backend、模型与状态机

- 所有 request/response/query/params 使用共享 Zod schema 或统一 error schema。
- 未 consent 时 provider 调用次数保持为零。
- OpenAI-compatible adapter 覆盖 text、vision、JSON schema、fenced JSON、空输出、HTTP error、timeout、一次 repair 成功/失败。
- prior context 真正进入 verdict user turn，最多五条；history、dedupe、false-positive、queue 按 owner/account/chat 隔离。
- 状态覆盖 idle、initializing、qr、connecting、ready、reconnecting、disconnected、auth_failure、paused。
- fake adapter 提供持久 auth marker；real adapter 使用 Baileys auth state，不共享 fake marker。
- incoming image 覆盖下载失败、字节/像素限制、normalise、vision。
- health 返回真实且不敏感的 DB/data/model/WhatsApp aggregate 状态。
- 注册密码使用 scrypt 加盐哈希；账号/家庭邮箱以 HMAC lookup + AES-256-GCM 密文保存；登录 token 只存 hash。
- Manual result 和 owned alert 只能发送到当前 user 已保存的家庭邮箱；alert 邮件不包含原消息 excerpt/可疑链接，投递表不保存收件人或正文。
- production 要求显式 cookie/pepper/account-encryption secret；production 中 demo endpoints 即使强制环境变量也不会启用。

## 5. 自动化验收

### 最终命令结果

| 命令                                            | 日期       | Exit | 结果摘要                                                                        |
| ----------------------------------------------- | ---------- | ---: | ------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile`                | 2026-08-09 |    0 | lockfile 无漂移                                                                 |
| `pnpm lint`                                     | 2026-08-09 |    0 | ESLint 全仓通过                                                                 |
| `pnpm typecheck`                                | 2026-08-09 |    0 | 6 个运行 workspace strict TS 通过                                               |
| `pnpm test`                                     | 2026-08-09 |    0 | core 20 files / 115 tests；Web 11 files / 53 tests                              |
| `pnpm test:e2e`                                 | 2026-08-09 |    0 | 40 passed / 2 intentional skips；mobile + desktop + visual evidence + 九视口    |
| `pnpm build`                                    | 2026-08-09 |    0 | Web Vite build + 157.74 KB bundled API entry                                    |
| `pnpm dev` + HTTP smoke                         | 2026-08-09 |    0 | API `:3000`、Web `:5173`、Vite `/health`/`/api` proxy 可用                      |
| `docker compose build`                          | 2026-08-09 |    0 | image `sha256:0593546ba8752ee91ffd4772fdae906cb650ff64d620d3269b956b95d5975d8a` |
| `docker compose up -d` + health/static smoke    | 2026-08-09 |    0 | healthy；`/` 200；SPA fallback 200；unknown `/api/*` 404；asset 200             |
| Docker fake link → restart → restore            | 2026-08-09 |    0 | account `ready` 前后保持；masked number 保持                                    |
| WorkBuddy fixture + official validation/package | 2026-08-09 |    0 | 4 fixtures、official validator、16-file ZIP                                     |

Docker 首次 clean build 暴露 `better-sqlite3` 在 arm64 Node 22 缺少编译工具并 exit 1；Dockerfile 随后加入 build-stage-only `python3 make g++` 和 pnpm cache mount。最终 build、run、healthcheck、静态同源和持久恢复均 exit 0。

### 测试统计与覆盖

- **Core unit/integration：115**：domain schema、REST boundaries、consent、注册/login/logout、多设备 owner 恢复、scrypt/邮箱密文、固定收件人、mock email、provider/repair、redaction、risk、history、filter、ownership、privacy migration、lifecycle、passive interface、WebSocket isolation、image failures。
- **Web unit/component/integration：53**：session recovery、账号注册/家庭邮箱、API contracts、text/image validation、low/medium/high/uncertain/failure、i18n、ICS、share、WebSocket reconnect/invalid drop/offline-online、risk/status semantics、QR/progress/forms、camera semantics、rate-limit route、safe-focus confirmations、完整 route integration。
- **Playwright：40 passed / 2 intentional skips**：20 条功能/响应式场景分别覆盖 mobile 与 desktop，另有 desktop-only visual evidence workflow；新增拍照优先主页、四级 dock、设置内语言持久化、standalone manifest/maskable icon/service worker 静态缓存边界，并继续覆盖账号注册、家庭邮箱、结果发件、刷新、logout/login、manual text/image、五类 result、consent/QR/link/refresh/relink、safe/scam realtime、全部 Guard 状态、alerts/contacts/destructive flows、键盘/dialog 和九视口 overflow。

CI/E2E 不依赖 live key、真实 WhatsApp 或人工扫码。

视觉证据位于 `/Users/baihe/Documents/sg-age/output/playwright/frontend-fidelity/`：48 张 reference、48 张 React app、37 张九视口核心页面，共 133 张 PNG；133/133 geometry records 无横向 overflow，48 组 reference/app comparison 的 topbar、container、H1 和 card radius 基准全部通过。普通 production build 已验证不会启用 query synthetic design states。

## 6. Docker 证据

最终 Compose 容器 health 为 `healthy`，`/health` 返回：DB true、data volume true、model mock ok、WhatsApp aggregate、demo controls true。React 首页、深层 `/settings/erase` fallback 和 hashed JS asset 均 200；`/api/not-real` 返回 typed JSON 404，不被 SPA 吞掉。

在容器中完成 session、consent、high-risk mock analysis、fake account connect/scan，然后 restart。restart 前后 REST 均为：`status=ready`、`monitoringEnabled=true`、`maskedNumber=+65****4567`。volume 包含 SQLite 与 account-scoped fake auth marker，证明 `/data` 持久化路径生效。

PWA 生产 smoke 还确认：`/manifest.webmanifest`、`/sw.js`、any/maskable/Apple icons 均返回正确 MIME 与 200；Chromium 中 service worker scope 为 `/` 且页面已被 controller 接管。Cache Storage 仅含 `/`、hashed JS/CSS/font、manifest 和 icons，`apiCached=false`。Docker 手机页 390px 的 `scrollWidth` 与 `clientWidth` 均为 390，拍照主入口直达 `/analyse/camera`。

## 7. WorkBuddy Skill

- 源：`/Users/baihe/Documents/sg-age/skills/kakisteps-workbuddy`
- ZIP：`/Users/baihe/Documents/sg-age/dist/skills/kakisteps-workbuddy.zip`
- 内容：16 files，uncompressed 13,639 bytes。
- SHA-256：`a2fca10065243b74414634353e676b3f034f4d304ff8bcd3348396c613dbb449`
- fixture validator：4 fixtures 通过，无 bundled secrets。
- WorkBuddy bundled `skill-creator/quick_validate.py`：`Skill is valid!`
- WorkBuddy bundled `package_skill.py`：成功生成 ZIP。

Skill 使用官方本地 bundled skill-creator 的 `SKILL.md`/package 结构；supplemental metadata 的来源写在 `manifest/FORMAT_SOURCE.md`。它复用相同 taxonomy、结构化字段、Prompt 原则和 text/image fixtures，不包含 key、cookie 或 WhatsApp auth。

## 8. 隐私与 outbound 审计

### 自动测试

- dedicated SQLite byte-scan migration test 验证 legacy plaintext 可信号码被 HMAC digest + mask 替换，并执行 secure-delete/WAL truncate/VACUUM。
- owner A 无权读取/修改 owner B 的 account、contact、QR、alert 或 WebSocket event。
- raw image、provider input、完整正文、credential、API key 不进入 errors/logs。
- 注册 user row 不含邮箱或密码明文；投递 row 不含家庭邮箱或邮件正文；请求中伪造 `to` 不会改变服务端固定收件人。
- passive source test 扫描 Baileys adapter，拒绝 send/reply/react/read/presence/relay callsites。

### 容器运行审计

向实际容器提交包含 OTP/紧急措辞的完整 manual text 并完成 fake link 后，扫描 `/data` 和完整容器日志。以下 probe 均 absent：原始正文片段、完整号码 `6591234567`、`data:image/`、QR marker、`sk-`、`Bearer `。SQLite 表列审计显示：

- `owner_sessions` 只保存 `token_hash`，不保存 cookie token；
- `whatsapp_accounts.masked_phone_number` 实值为 `+65****4567`；
- manual analysis 不落完整正文；
- QR 仅 owner WebSocket/组件内存；
- fake auth marker 位于 account-scoped auth 目录，不包含真实 credential。

日志只含 request method/path/status、短 account reference、risk/category 和 error code，不含正文或号码。

## 9. Mock/fake 演示

```bash
cd /Users/baihe/Documents/sg-age
pnpm install --frozen-lockfile
pnpm dev
```

访问 `http://127.0.0.1:5173`。Manual demo 可选择 appointment/notice/safe/scam text/image；Guard setup 可模拟扫码并注入 safe/scam text/scam image。另一种同源方式：

```bash
docker compose up --build
open http://localhost:3000
```

## 10. Live / real 实际验证状态

### Live model

- **已实测：** adapter 的 fetch-mocked text、vision、timeout、HTTP error、空响应、fenced JSON、real JSON schema、repair 成功/失败和无 secret 泄露；完整 mock HTTP/UI/Docker 链路。
- **外部调用状态：** 本次环境没有提供 live API key/model ID，因此没有向腾讯 TokenHub 或其他外部 provider 发起计费请求。
- **配置：** `MODEL_MODE=live`、`LLM_API_KEY`、`LLM_TEXT_MODEL`，以及可选 `LLM_VISION_MODEL`/`LLM_BASE_URL`；均只在服务端。

### Real WhatsApp

- **已实测：** real adapter strict TypeScript build；passive interface source audit；fake/real contract boundary；状态机、auth restore/no-auth idle、fresh QR after auth failure、creds.update、incoming text/image、download failure、bounded reconnect、graceful shutdown、unlink 的自动测试；Docker fake restart restore。
- **人工扫码状态：** 本次环境没有提供可扫码的真实 WhatsApp 账号，因此未建立外部 Linked Devices session，也未在真实账号上收取文字/图片或执行 unlink。

### Real Resend email

- **已实测：** mock adapter、双语 HTML/text 模板、固定收件人、幂等 key、analysis/owned-alert API、错误边界、加密邮箱和投递审计；浏览器完整发件交互。
- **外部投递状态：** 本次环境没有提供已验证的 Resend domain、sender 与 API key，因此没有向真实收件箱发出邮件。
- **配置：** `EMAIL_MODE=resend`、`RESEND_API_KEY`、`EMAIL_FROM`，以及可选 `EMAIL_REPLY_TO`；均只在服务端。
- **人工验证入口：** 设置 `WHATSAPP_MODE=real`、`ENABLE_DEMO_CONTROLS=false` 后从 `/guard/setup` 扫码。设计保证 shutdown 不 logout，明确 unlink 才 logout/删除 auth。

仅上述 live 模型凭证调用、真实 WhatsApp 人工扫码和真实 Resend domain/key 投递依赖外部条件；mock/fake UI、API、WebSocket、账号、SQLite、邮件链路、Docker、Skill、tests 与隐私审计均已完成。

## 11. Attribution

`THIRD_PARTY_NOTICES.md`、`docs/licenses/APACHE-2.0.txt` 和所有由 WhatsGuard 改写的源码 attribution 均保留。参考 commit 为 `cc2eb89ced7ab4e813417548b3760730bb5e77c1`；Baileys 固定为 `7.0.0-rc14`。React、Fastify、Tailwind、Zod、SQLite、sharp 等显著依赖及许可证已列入 notice。
