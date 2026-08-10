# KakiSteps SG

面向新加坡老人及家人的全 TypeScript 日常安全 Web 产品。

> One message or photo. One clear and safe next step.

KakiSteps SG 把拍照、文字解释、WhatsApp 被动风险提醒、账号恢复和家庭邮箱协助整合在同一个移动优先 Web App 中。正式交付配置只启用真实模型、真实 Baileys Linked Devices 和 Resend；生产启动时如果出现 `mock` / `fake`、占位凭证、不安全域名或缺失密钥会直接终止，不会静默降级。

## 当前交付状态

| 交付面         | 状态       | 说明                                                                                                |
| -------------- | ---------- | --------------------------------------------------------------------------------------------------- |
| React Web      | 已完成     | Manual Analysis、WhatsApp Guard、提醒、可信联系人、账号、家庭邮箱、设置、中英文和所有恢复/错误状态  |
| 移动端         | 已完成     | 打开即是拍照优先统一首页；首页/拍照/防护/设置四入口底栏；320px 起无横向溢出                         |
| PWA            | 已完成     | standalone manifest、Apple/any/maskable icons、拍照/Guard shortcuts、静态外壳 service worker        |
| Fastify API    | 已完成     | 匿名会话、注册登录、SQLite、WebSocket、Zod 边界、同源 SPA、健康检查和错误边界                       |
| 模型链路       | 已完成     | 真实 OpenAI-compatible 文字/视觉请求、JSON 提取、Zod 验证、最多一次 repair、失败返回 `not_analyzed` |
| WhatsApp Guard | 已完成     | 真实 Baileys adapter、QR、恢复、暂停/恢复、incoming text/image、提醒、unlink 和清理                 |
| 家庭邮箱       | 已完成     | 固定加密收件人、Manual result / owned alert 主动 Resend 发件和幂等审计                              |
| 隐私与隔离     | 已完成     | owner/account 隔离、号码 HMAC、邮箱字段加密、严格被动接口和敏感内容不落日志/SQLite                  |
| Docker / CI    | 已完成     | 同源 production image、持久 `/data`、healthcheck、SPA fallback、GitHub Actions                      |
| 自动验证       | 已通过     | Core 116、Web 53、Playwright 40 passed / 2 intentional skips、9 视口矩阵                            |
| 外部验收       | 凭证后执行 | 在部署域名填写模型/Resend 凭证并用真人 WhatsApp 扫码；代码与生产配置不会回退到替身                  |

## 内容导航

- [产品能力](#产品能力)
- [移动端与 PWA](#移动端与-pwa)
- [系统架构](#系统架构)
- [模型分析链路](#模型分析链路)
- [WhatsApp Guard](#whatsapp-guard)
- [账号、SQLite 与家庭邮箱](#账号sqlite-与家庭邮箱)
- [安全与隐私边界](#安全与隐私边界)
- [生产真实运行与测试替身](#生产真实运行与测试替身)
- [项目目录](#项目目录)
- [本地开发](#本地开发)
- [Docker 与生产部署](#docker-与生产部署)
- [环境变量](#环境变量)
- [主要 API](#主要-api)
- [自动化验证](#自动化验证)
- [源码提交包](#源码提交包)
- [WorkBuddy Skill 与演示材料](#workbuddy-skill-与演示材料)
- [PPT 截图资产](#ppt-截图资产)
- [文档索引](#文档索引)

## 产品能力

### 1. Manual KakiSteps

用户可以通过三种真实输入方式发起分析：

1. **拍照**：移动端 `<input capture="environment">` 优先打开后置相机。
2. **上传图片**：支持 JPEG、PNG、HEIC、HEIF、WebP，前端预览并执行 5 MB 边界校验。
3. **输入或粘贴文字**：检查空值、过短和过长内容，再发起分析。

首次使用会保留一次必要的云端分析授权；授权保存后，之后选择照片、图片、文字或样本都会直接开始分析，不再重复经过内容确认页：

```text
首次：选择输入 → 本地校验/预览 → 一次云端 consent → 服务端分析 → 结构化结果
后续：选择输入 → 本地校验/预览 → 服务端分析 → 结构化结果
```

分析中的“取消”会立即中止当前请求并返回输入页，不再弹出第二次确认。

结果明确区分：

- `low`：低风险，但不会宣称“100% 安全”。
- `medium`：需要谨慎，展示证据和安全下一步。
- `high`：首先显示停止付款、不要分享 OTP 等明确阻断文案。
- `uncertain`：模型置信度不足，要求联系可信的人或官方渠道核实。
- `not_analyzed`：provider timeout、错误、空输出或 repair 失败；不会伪装成低风险。

结果页支持：

- 浏览器 `speechSynthesis` 朗读、暂停/恢复和停止。
- 生成 RFC 5545 `.ics` 日历文件。
- Web Share，失败时回退 clipboard。
- 用户主动打开 WhatsApp `wa.me` 分享；服务器不会替用户发送。
- 固定 `tel:1799` ScamShield 拨号入口。
- 只显示经过服务端 allowlist 的官方 URL。
- 已登录且设置家庭邮箱后，主动发送安全摘要。

测试资产还包含预约信、社区通知、安全聊天、诈骗文字、诈骗图片和药品标签等确定性 fixtures。它们只供自动化和截图任务使用，正式 Web 构建不显示 Demo 入口，生产 API 也不会开放 fixture endpoint。

### 2. WhatsApp Guard

用户在说明页明确同意数据处理后：

1. 为连接命名。
2. 扫描 Linked Devices QR。
3. 进入 connecting / ready / reconnecting / paused / disconnected / auth failure 状态机。
4. 只监听新的 incoming 文字和图片。
5. 中高风险结果写入脱敏提醒，并通过 owner-only WebSocket 实时显示。

已完成的 Guard 操作包括：

- QR loading、刷新、过期、替换、扫码成功和失败恢复。
- 正常重启后的 auth state 恢复和有限重连。
- 暂停、恢复和手动 reconnect。
- 告警分页、风险筛选、已处理筛选、dismiss 和 false positive。
- 可信联系人添加、号码掩码、删除和重新添加。
- 清空提醒、unlink 和可信联系人删除均在单一说明页核对后直接执行。
- unlink 默认保留提醒；用户仍可主动选择同时删除。erase 保留一次不可撤销勾选，不再追加弹窗。
- safe fixture 不产生提醒；scam text/image 实时产生提醒。

### 3. 账号与家庭协助

匿名用户无需先注册即可使用 Manual Analysis 和本地 Demo。需要跨设备记忆时，可以把当前匿名 owner 原地升级为账号：

- `/account/register`：注册当前 owner，不迁移、不复制、不丢失已有数据。
- `/account/login`：新设备恢复同一个 canonical owner。
- `/account`：查看账号、管理子女/照护者邮箱、退出当前设备。
- 30 天登录 cookie；账号数据一直保留到用户执行“清除全部数据”。

匿名和登录用户访问 `/` 都会直接进入同一个精简首页，不再显示产品 Landing 或重复介绍；登录状态只负责恢复账号与服务端数据。首页优先级为：

1. 大型拍照分析入口。
2. 上传图片与粘贴文字两个次级入口。
3. Guard 状态。
4. 最近提醒。
5. 账号与家庭邮箱状态。

首页只保留可操作信息：拍照、上传、粘贴、Guard、提醒、账号和低调的 Demo 入口。分析、登录、设置、Guard setup、提醒与可信联系人页面也移除了重复的步骤标签和说明段落；consent、数据处理边界、风险证据、错误原因及破坏性操作确认仍完整保留。全局正文由 20px 收敛到 17px，标题、区块间距与手机卡片同步缩小，但主要触控区继续保持至少 48px。

家庭邮箱只能由当前账号在设置中保存。浏览器发件请求没有任意 `to` 能力，服务器始终解密当前账号保存的固定收件人。

## 移动端与 PWA

### 移动端导航

720px 以下使用固定 safe-area 底栏：

| 入口 | 路由              | 行为                                   |
| ---- | ----------------- | -------------------------------------- |
| 首页 | `/`               | 统一拍照优先主页及实时状态             |
| 拍照 | `/analyse/camera` | 突出的圆形相机图标，直接打开拍照流程   |
| 防护 | `/guard`          | Guard setup、状态和提醒                |
| 设置 | `/settings`       | 账号、语言、朗读、WhatsApp、数据和清理 |

账号归入 Settings 层级；访问 `/account/*` 时 Settings 仍保持当前导航语义。语言切换也只存在于 Settings，不再占据全局顶部栏。

### 可安装 PWA

生产构建包含：

- `apps/web/public/manifest.webmanifest`
- 32 / 180 / 192 / 512 图标
- any 与 maskable app icons
- Apple mobile web app 元数据
- `viewport-fit=cover` 和 safe-area 布局
- 拍照、WhatsApp Guard 两个应用快捷入口
- `apps/web/public/sw.js`

Service worker 的缓存边界是刻意收窄的：

- 缓存 `/` 静态 SPA 外壳、hashed `/assets/*`、manifest 和 icons。
- 不缓存 `/api/*`、`/health`、cookie、会话响应、用户上传图片或消息内容。
- 导航请求优先网络，离线时只回退静态外壳。

部署到 HTTPS 后：

- Android Chrome：选择“安装应用”。
- iPhone Safari：选择“分享 → 添加到主屏幕”。
- 安装后以 `display: standalone` 独立窗口打开。

### 响应式与可访问性

- 同一套 route/component 覆盖手机和桌面，不维护第二套前端。
- 320、360、390、430、600、820、1024、1366、1440、1920 宽度均已验证。
- 主要触控区至少 48px。
- 浏览器断网时保留当前页面并显示双语顶部离线提示；恢复连接后自动收起，正在提交的分析仍进入专用恢复状态。
- Skip link、可见 label、错误关联、live region、dialog focus trap 和安全初始焦点。
- 风险和连接状态均有文字、形状和语义，不依赖颜色表达。
- `prefers-reduced-motion` 下停止 spinner、pulse 和朗读波形动画。
- 英文和简体中文来自同一个 typed copy dictionary；session 恢复时同步 `<html lang>`。

## 系统架构

```mermaid
flowchart LR
  U["Mobile / Desktop Browser"] --> W["React + Vite SPA"]
  W -->|"Typed REST"| A["Fastify API"]
  A --> D["SQLite /data"]
  W <-->|"Owner-only WebSocket"| A
  A --> P["Agent Core"]
  P --> M["Mock or Live Multimodal Model"]
  A --> G["Fake or Real Baileys Adapter"]
  G --> WA["WhatsApp Linked Devices"]
  A --> E["Mock or Resend Email Adapter"]
  A --> S["Same-origin React static files / PWA"]
```

技术栈：

| 层       | 实现                                                                 |
| -------- | -------------------------------------------------------------------- |
| Web      | React 19、Vite、React Router、TanStack Query、Tailwind 4、typed i18n |
| API      | Fastify、WebSocket、rate limit、same-origin static serving           |
| Contract | `@kakisteps/domain` 共享 Zod REST、WebSocket 和模型 schema           |
| Model    | provider-neutral agent core、OpenAI-compatible text/vision adapter   |
| WhatsApp | Baileys 7、fake/real adapter、严格被动 public interface              |
| Storage  | `better-sqlite3`、WAL、持久 Docker `/data` volume                    |
| Image    | Sharp 解码、旋转、尺寸限制、resize 和去元数据                        |
| Email    | provider-neutral mock/Resend adapter                                 |
| Test     | Vitest、Testing Library、Playwright mobile/desktop                   |

## 模型分析链路

Manual 和 Guard 共用以下服务端管线：

```text
输入边界校验
→ 图片标准化 / 文字最小长度检查
→ provider prompt
→ text 或 vision 请求
→ 提取首个 JSON
→ shared Zod schema 验证
→ 最多一次 repair
→ 风险与 action allowlist
→ 长度限制和脱敏
→ typed response / alert
```

模型 adapter 支持：

- `MODEL_MODE=mock`：无网络、确定性结果，但仍经过同一 JSON/Zod/risk 管线。
- `MODEL_MODE=live`：OpenAI-compatible `/chat/completions` text/vision 请求。
- provider timeout、HTTP error、空响应、fenced JSON 和 repair failure。
- 可选 `response_format=json_schema`；只在 provider 明确支持时开启。
- 全局并发和队列边界，防止 Guard 消息无限堆积。

## WhatsApp Guard

### 严格被动接口

public interface 没有以下能力：

- send / reply / forward
- react
- mark as read
- presence
- relay
- 自动联系家人

real adapter 使用：

```text
markOnlineOnConnect=false
syncFullHistory=false
```

只处理 `messages.upsert(type=notify)`，并忽略：

- `fromMe`
- status broadcast
- system / protocol / reaction / call
- 不支持的消息类型
- 已配置的可信号码

每个 account/chat 的短期上下文、dedupe、false-positive counter 和分析队列彼此隔离。完整聊天记录不会写入 SQLite。

## 账号、SQLite 与家庭邮箱

### SQLite 数据

| 表                        | 保存内容                          | 隐私处理                               |
| ------------------------- | --------------------------------- | -------------------------------------- |
| `owner_sessions`          | 匿名/账号 owner 根、过期时间      | 原始 token 不入库                      |
| `users`                   | 账号绑定、密码材料、邮箱字段      | scrypt；邮箱 HMAC lookup + AES-256-GCM |
| `login_sessions`          | 多设备登录会话                    | 只保存 peppered token hash             |
| `settings`                | 语言、朗读等                      | owner scoped                           |
| `whatsapp_accounts`       | label、状态、掩码号码             | 不保存完整号码/JID/credentials         |
| `trusted_contacts`        | 标签、号码摘要                    | keyed HMAC digest + 掩码               |
| `alerts`                  | 风险、短摘要、下一步              | 不保存完整消息或 raw image             |
| `false_positive_counters` | account/category 误报计数         | account scoped                         |
| `email_deliveries`        | kind、provider、delivery id、时间 | 不保存收件人或邮件正文                 |

Baileys auth state 位于 `DATA_DIR/whatsapp-auth`，与 SQLite 一起挂载到私有 `/data` volume。QR 始终只存在于 owner WebSocket / React memory，不写日志、数据库或浏览器持久存储。

### 家庭邮件

发件能力只出现在：

- 当前 Manual Analysis result。
- 当前 owner 拥有的 WhatsApp alert。

邮件实现包含：

- 固定服务端收件人。
- text + HTML 安全模板。
- 五分钟幂等键。
- alert 邮件不复制可疑原消息链接。
- mock 模式完整运行模板、约束和审计，但不访问外部网络。
- resend 模式调用 Resend HTTPS API。

## 安全与隐私边界

### 不进入日志或 SQLite 的数据

- QR payload
- 完整 WhatsApp JID / 电话号码
- Baileys credentials
- cookie / 原始登录 token
- API Key
- raw uploaded image
- 完整聊天 transcript
- 完整账号或家庭邮箱明文
- 邮件正文和收件人

### 隔离规则

- owner A 不能读取 owner B 的账号、QR、联系人、提醒或 WebSocket event。
- history、dedupe、queue 和 false-positive counter 按 account/chat 隔离。
- REST params/query/body/response、WebSocket event 和模型结果均通过 shared Zod schema。
- provider failure 返回 `not_analyzed`，绝不伪装成 safe。
- production 强制显式设置 cookie secret、session pepper 和账号字段加密 key。
- production 中 Dev fake endpoints 与 demo fixtures 均返回 404，正式 Web 构建不注册 Demo 页面。
- “清除全部数据”以 owner 为根级联删除账号、登录会话、Guard、提醒、联系人和投递审计。

产品不执行支付、银行、Singpass/HealthHub 操作，不作医疗诊断，不自动修改药量，也不自动回复 WhatsApp。

## 生产真实运行与测试替身

`Dockerfile`、`docker-compose.yml` 和 [`.env.example`](.env.example) 统一使用真实生产 profile：

```json
{
  "NODE_ENV": "production",
  "MODEL_MODE": "live",
  "WHATSAPP_MODE": "real",
  "EMAIL_MODE": "resend",
  "ENABLE_DEMO_CONTROLS": false
}
```

生产边界由 `apps/api/src/config.ts` 强制：任何 mock model、fake WhatsApp、mock email、占位 secret、HTTP public origin 或缺失 text/vision/email 凭证都会使进程启动失败。`MockProvider`、fake Baileys 和 mock email 仅由 Vitest、Playwright、截图资产及本地 fixture 测试使用，不属于正式运行路径。

## 项目目录

```text
apps/
  web/                           React Web、PWA、typed API client
  api/                           Fastify API、SQLite、WebSocket、Baileys、Email
packages/
  domain/                        共享 Zod REST/WebSocket/模型契约
  agent-core/                    Prompt、provider、JSON repair、风险与脱敏
  whatsapp-core/                 消息过滤、号码、上下文、passive contracts
  test-fixtures/                 确定性文字和图片样本
e2e/                             Playwright mobile/desktop/visual tests
skills/kakisteps-workbuddy/      WorkBuddy Skill 源文件
dist/skills/                     可提交 WorkBuddy ZIP
pitch-deck/kakisteps-sg/         12 页演示 deck、PDF、slides、prompts 和 QA
docs/                            产品、设计、架构、审查和最终报告
Dockerfile                       多阶段 production image
docker-compose.yml               本地同源生产运行配置
scripts/verify-production-profile.mjs  真实 adapter profile 验证
scripts/package-submission.mjs          可复现源码交付包生成器
```

## 本地开发

### 要求

- Node.js 22+
- pnpm 9.15.4
- Docker Desktop（仅 Docker 路径需要）

### 安装与启动

```bash
corepack enable
pnpm install --frozen-lockfile
cp .env.example .env
${EDITOR:-vi} .env
set -a; source .env; set +a
pnpm dev
```

开发地址：

- Web：[http://127.0.0.1:5173](http://127.0.0.1:5173)
- API：[http://127.0.0.1:3000](http://127.0.0.1:3000)
- Health：[http://127.0.0.1:3000/health](http://127.0.0.1:3000/health)

Vite 会把 `/api`、`/health` 和 WebSocket 代理到 API，保持 cookie 的同源行为。

只启动某一侧：

```bash
pnpm dev:api
pnpm dev:web
```

正式环境固定使用：

```text
MODEL_MODE=live
WHATSAPP_MODE=real
EMAIL_MODE=disabled 或 resend
ENABLE_DEMO_CONTROLS=false
```

`EMAIL_MODE=disabled` 会明确返回邮件服务不可用，不会回退到 Mock；拿到真实 Resend 凭据后再切换为 `resend`。本地开发若要调用完整外部链路，需要填写真实模型与 Resend 凭证，并通过手机扫描真实 Linked Devices QR。自动化测试自己注入隔离的 test profile，不读取 `.env` 中的生产凭证。

## Docker 与生产部署

### 本地同源 production build

```bash
cp .env.example .env
# 填写 HTTPS 域名、三个独立随机 secret 和真实模型凭证
# 如果需要家庭邮件，再填写 Resend 凭据并设置 EMAIL_MODE=resend
docker compose build
docker compose up -d
docker compose ps
curl https://YOUR_DOMAIN/health
```

由 HTTPS reverse proxy 把公开域名转发到容器 `3000` 端口。单一 Node 进程提供：

- React production static files
- Fastify REST API
- owner-only WebSocket
- WhatsApp lifecycle
- manifest、icons 和 service worker

SQLite 和 Baileys auth 使用命名 volume 的 `/data`：

```bash
docker compose restart
docker compose down
# 只有明确需要删除本地持久数据时才执行：docker compose down -v
```

已验证：

- 容器 `healthy`。
- `/` 和带 `Accept: text/html` 的深层路由返回 SPA。
- 未知 `/api/*` 返回 JSON 404，不被 SPA fallback 吞掉。
- SQLite `integrity_check = ok`。
- real Baileys auth state 保存在持久 volume，正常重启不会主动 unlink。
- PWA service worker scope 为 `/`，Cache Storage 中 `apiCached=false`。

### 生产检查清单

1. 使用 HTTPS 和正确的 `PUBLIC_ORIGIN`。
2. 设置 `NODE_ENV=production`、`COOKIE_SECURE=true`。
3. 用 secrets manager 注入三个不同的长随机值：
   - `COOKIE_SECRET`
   - `SESSION_TOKEN_PEPPER`
   - `ACCOUNT_DATA_ENCRYPTION_KEY`
4. 挂载持久、私有、加密备份的 `/data` volume。
5. 保持 `MODEL_MODE=live`、`WHATSAPP_MODE=real`、`ENABLE_DEMO_CONTROLS=false`；邮件只能为明确禁用的 `disabled` 或真实 `resend`，生产代码拒绝 mock/fake。
6. 在 `/health` 确认 model 为 `live`、email 为预期的 `disabled`/`resend`、demo controls 为 `false`。
7. 不把任何服务端 secret 暴露为 `VITE_*`。
8. 在真实域名验证 PWA 安装、cookie、WebSocket 和 deep-route fallback。

## 环境变量

完整模板见 [`.env.example`](.env.example)。

### Runtime 与存储

| 变量                      | 作用                   | 默认/示例                |
| ------------------------- | ---------------------- | ------------------------ |
| `NODE_ENV`                | runtime 模式           | 正式交付为 `production`  |
| `HOST` / `PORT`           | API 监听地址           | `0.0.0.0` / `3000`       |
| `PUBLIC_ORIGIN`           | 对外同源地址           | 必须为公开 HTTPS URL     |
| `DATA_DIR`                | SQLite + WhatsApp auth | `./data`，容器为 `/data` |
| `OWNER_SESSION_TTL_HOURS` | 匿名 owner TTL         | `72`                     |
| `LOGIN_SESSION_TTL_DAYS`  | 登录 cookie TTL        | `30`                     |
| `COOKIE_SECURE`           | Secure cookie          | production 强制 `true`   |

### 安全 secret

| 变量                          | 作用                                |
| ----------------------------- | ----------------------------------- |
| `COOKIE_SECRET`               | 匿名/登录 cookie 签名               |
| `SESSION_TOKEN_PEPPER`        | session/login token hash            |
| `ACCOUNT_DATA_ENCRYPTION_KEY` | 账号与家庭邮箱 AES-256-GCM 字段加密 |

### 模型

```dotenv
MODEL_MODE=live
LLM_PROVIDER=openai-compatible
LLM_BASE_URL=https://tokenhub-intl.tencentmaas.com/v1
LLM_API_KEY=...
LLM_TEXT_MODEL=...
LLM_VISION_MODEL=hy-vision-2.0-instruct
LLM_TIMEOUT_MS=30000
LLM_MAX_CONCURRENCY=2
LLM_ENABLE_JSON_SCHEMA=false
```

只有 provider 明确支持 `response_format=json_schema` 时才开启 `LLM_ENABLE_JSON_SCHEMA`。

### WhatsApp

```dotenv
WHATSAPP_MODE=real
WHATSAPP_PROXY_URL=
ENABLE_DEMO_CONTROLS=false
```

real mode 会生成真实 Linked Devices QR，并把 auth state 保存在 `DATA_DIR/whatsapp-auth`。服务器不能直连 WhatsApp 时，可给 `WHATSAPP_PROXY_URL` 设置私有 HTTP(S) 代理。正常 shutdown 只结束 socket；明确 unlink 才 logout 并删除 auth。

### 家庭邮件

```dotenv
EMAIL_MODE=resend
RESEND_API_KEY=...
EMAIL_FROM=KakiSteps SG <alerts@your-verified-domain.example>
EMAIL_REPLY_TO=support@your-verified-domain.example
EMAIL_TIMEOUT_MS=10000
```

`EMAIL_FROM` 必须属于 Resend 已验证域名。浏览器永远不会接触 `RESEND_API_KEY`。

没有 Resend 凭据时设置 `EMAIL_MODE=disabled`；服务会返回 `503 email_unavailable`，不会用 Mock 制造成功投递。

### 分析边界

| 变量                 |    默认值 |
| -------------------- | --------: |
| `MAX_IMAGE_BYTES`    | `5242880` |
| `MAX_ANALYSIS_QUEUE` |      `50` |
| `MIN_TEXT_LENGTH`    |       `6` |
| `RATE_LIMIT_MAX`     |      `60` |

## 主要 API

所有请求和响应继续以 `packages/domain` 中的 Zod schema 为权威。

### Session、账号与设置

| Method   | Path                       | 作用                                     |
| -------- | -------------------------- | ---------------------------------------- |
| `POST`   | `/api/v1/session`          | 建立匿名 owner session                   |
| `GET`    | `/api/v1/session`          | 恢复 consent、语言、账号和 Guard summary |
| `POST`   | `/api/v1/session/consent`  | 保存 versioned consent                   |
| `PUT`    | `/api/v1/session/settings` | 保存语言/朗读                            |
| `DELETE` | `/api/v1/session`          | 擦除当前 owner 全部数据                  |
| `POST`   | `/api/v1/auth/register`    | 当前匿名 owner 原地注册                  |
| `POST`   | `/api/v1/auth/login`       | 恢复 canonical owner                     |
| `POST`   | `/api/v1/auth/logout`      | 撤销当前设备 login token                 |
| `PUT`    | `/api/v1/auth/child-email` | 设置/删除固定家庭邮箱                    |

### Analysis 与邮件

| Method | Path                       | 作用                          |
| ------ | -------------------------- | ----------------------------- |
| `POST` | `/api/v1/analyse/text`     | 文字分析                      |
| `POST` | `/api/v1/analyse/image`    | 图片/视觉分析                 |
| `GET`  | `/api/v1/demo-fixtures`    | 仅 test profile 的确定性样本  |
| `POST` | `/api/v1/email/analysis`   | 向固定家庭邮箱发送当前 result |
| `POST` | `/api/v1/alerts/:id/email` | 发送当前 owner 的 alert 摘要  |

### Guard、提醒与联系人

| Method            | Path                                             | 作用                             |
| ----------------- | ------------------------------------------------ | -------------------------------- |
| `GET/POST`        | `/api/v1/whatsapp/accounts`                      | 查询/创建 Guard account          |
| `POST`            | `/api/v1/whatsapp/accounts/:id/connect`          | 连接或生成 QR                    |
| `POST`            | `/api/v1/whatsapp/accounts/:id/pause`            | 暂停监听                         |
| `POST`            | `/api/v1/whatsapp/accounts/:id/resume`           | 恢复监听                         |
| `DELETE`          | `/api/v1/whatsapp/accounts/:id/link`             | unlink Linked Device             |
| `DELETE`          | `/api/v1/whatsapp/accounts/:id`                  | 删除 account 及关联数据          |
| `GET`             | `/api/v1/alerts`                                 | 分页/筛选提醒                    |
| `GET`             | `/api/v1/alerts/:id`                             | owner-scoped alert detail        |
| `POST`            | `/api/v1/alerts/:id/dismiss`                     | resolved / false positive        |
| `DELETE`          | `/api/v1/alerts`                                 | 清空提醒                         |
| `GET/POST/DELETE` | `/api/v1/whatsapp/accounts/:id/trusted-contacts` | 管理可信联系人                   |
| `GET (WS)`        | `/api/v1/realtime`                               | owner-only QR/state/alert events |

`/api/v1/dev/inject-message` 和 `/api/v1/dev/simulate-scan` 只在 non-production + fake + demo controls 条件同时满足时开放。

## 自动化验证

### 命令

```bash
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm build
pnpm verify:production
pnpm skill:validate
```

### 当前结果

| 验证                | 结果                                                                         |
| ------------------- | ---------------------------------------------------------------------------- |
| ESLint              | 全仓通过                                                                     |
| TypeScript          | 6 个运行 workspace strict check 通过                                         |
| Core Vitest         | 20 files / 117 tests                                                         |
| Web Vitest          | 11 files / 54 tests                                                          |
| Playwright          | 40 passed / 2 intentional skips                                              |
| Playwright projects | mobile 390×844 + desktop 1280×800                                            |
| Viewport matrix     | 360×800 至 1920×1080，全部无横向 overflow                                    |
| Production build    | Web route chunks + API bundle 通过                                           |
| Production profile  | live model + real WhatsApp + disabled/Resend email，mock/fake 启动被拒绝     |
| Docker              | real profile build/healthy、Baileys 到达 QR、无效 provider 返回 not_analyzed |
| WorkBuddy           | 4 fixtures、validator、无 bundled secrets                                    |

Playwright 覆盖：

- Manual text/image、consent、五类结果。
- fake QR、scan、refresh、expiry、replacement、unlink/relink。
- safe/scam text/image realtime。
- ready、paused、reconnecting、disconnected、reauth。
- alerts filters、dismiss、false positive、contacts、purge、erase。
- 注册、登录、退出、刷新恢复、家庭邮箱和 mock delivery。
- Settings 内语言切换与 `<html lang>` 持久化。
- PWA manifest/icons/service worker cache boundary。
- keyboard skip link、不可逆操作锁定和九视口 overflow。

视觉证据：

- `output/playwright/frontend-fidelity/`：reference/app 对照和九视口矩阵（本地生成，默认忽略）。
- `output/playwright/app-shell/`：最终 mobile/PWA/Docker 截图（本地生成，默认忽略）。
- `docs/ppt-assets/kakisteps-ui/`：124 张可直接进入 PPT 的手机/桌面 PNG、manifest 和本地画廊（进入 Git）。
- 详细统计见 [`docs/FRONTEND_FIDELITY_REPORT.md`](docs/FRONTEND_FIDELITY_REPORT.md)。

## 源码提交包

完整验证并打包：

```bash
pnpm verify:submission
pnpm package:submission
```

打包器只读取 Git tracked source，并在 ZIP 内附加：

- `SUBMISSION_PACKAGE_MANIFEST.json`：版本、commit、文件数和 production runtime profile。
- `PRODUCTION_PROFILE_VERIFICATION.json`：真实 adapter 与 fail-closed 检查结果。
- `SOURCE_FILE_SHA256SUMS.txt`：每个源码/资产文件的 SHA-256。

输出目录为 `dist/submission/`。压缩包排除 `.git`、`.env`、密钥、`node_modules`、SQLite、WhatsApp auth、日志、缓存和测试临时输出；`.env.example` 只包含明确占位符。

## WorkBuddy Skill 与演示材料

### WorkBuddy Skill

- 源目录：`skills/kakisteps-workbuddy`
- ZIP：`dist/skills/kakisteps-workbuddy.zip`
- SHA-256：`a2fca10065243b74414634353e676b3f034f4d304ff8bcd3348396c613dbb449`
- 内容：16 files、4 fixtures、无 bundled secrets

Skill 复用相同风险 taxonomy、输出字段、Prompt 原则和 fixtures，但不是 Web 请求链路中的隐藏云服务。

### Pitch deck

完整 12 页演示材料位于：

```text
pitch-deck/kakisteps-sg/
  final/KakiSteps-SG-Pitch-Deck.pdf
  slides/                         12 张最终页面
  prompts/                        每页生成提示词
  assets/product-reference/       产品截图参考
  qa/                             contact sheet、render、compile/QA 记录
  rejected/                       被拒绝版本及原因
```

## PPT 截图资产

最终界面另有一套可重复生成的演示资产：

```bash
pnpm assets:ppt
```

命令会用独立的 mock/fake 数据目录启动应用，分别在 390×844 和 1440×900 视口抓取 62 个页面/状态，共 124 张 PNG。资产位于 `docs/ppt-assets/kakisteps-ui/`；`manifest.json` 提供中文标题、路由和文件映射，`index.html` 可快速浏览选图。PPT 任务的可复制交接提示词见 [`docs/PPT_SCREENSHOT_HANDOFF_PROMPT.md`](docs/PPT_SCREENSHOT_HANDOFF_PROMPT.md)。

## 外部人工验证

`kaki.classby.cn` 生产部署已经完成 live text、live PNG vision、HTTPS、登录持久化和 real Baileys QR 验证。详细记录见 [`docs/DEPLOYMENT_KAKI_CLASSBY_CN.md`](docs/DEPLOYMENT_KAKI_CLASSBY_CN.md)。

当前只剩以下依赖真人账号或邮件凭据的验证：

1. 真人扫描线上 WhatsApp QR，实际收取文字/图片并验证重启恢复和 unlink。
2. 设置 `EMAIL_MODE=resend`、已验证发件域名和 API Key，在真实收件箱确认投递、SPF/DKIM 与 spam placement。

对应 adapter、状态机、超时、错误分支和 contract tests 已完成。

## 文档索引

- [最终运行报告](docs/FINAL_RUN_REPORT.md)
- [前后端联合集成报告](docs/FULL_STACK_INTEGRATION_REPORT.md)
- [账号、SQLite 与家庭邮箱集成报告](docs/ACCOUNT_EMAIL_INTEGRATION_REPORT.md)
- [真实实现 / Mock 功能审查](docs/REAL_VS_MOCK_AUDIT.md)
- [前端设计还原与视觉证据](docs/FRONTEND_FIDELITY_REPORT.md)
- [前端 route / contract 映射](docs/FRONTEND_DESIGN_MAPPING.md)
- [产品方案](docs/PRODUCT_PLAN.md)
- [实现蓝图](docs/IMPLEMENTATION_BLUEPRINT.md)
- [WhatsGuard / Baileys 分析](docs/WHATSGUARD_BAILEYS_ANALYSIS.md)
- [前端 API 可选扩展](docs/FRONTEND_API_GAPS.md)
- [Pitch deck 交接说明](docs/IMAGEGEN_PITCH_DECK_HANDOFF_PROMPT.md)
- [PPT 截图资产交接提示词](docs/PPT_SCREENSHOT_HANDOFF_PROMPT.md)
- [源码提交包说明](docs/SUBMISSION_PACKAGE_GUIDE.md)
- [kaki.classby.cn 生产部署记录](docs/DEPLOYMENT_KAKI_CLASSBY_CN.md)
- [第三方声明](THIRD_PARTY_NOTICES.md)

改写自 WhatsGuard 的文件保留源 commit 与 Apache-2.0 attribution；完整说明及其他依赖许可证见 `THIRD_PARTY_NOTICES.md` 和 `docs/licenses/APACHE-2.0.txt`。
