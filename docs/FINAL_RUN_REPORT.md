# KakiSteps SG — Final Run Report

**验收日期：** 2026-08-09

**工作区：** `/Users/baihe/Documents/sg-age`

**运行环境：** macOS arm64、Node.js 22.23.1、pnpm 9.15.4、Docker Engine 28.3.2

## 1. 最终交付

KakiSteps SG 是完整的全 TypeScript 移动优先 Web 产品：

- `apps/web`：React、Vite、PWA、React Router、TanStack Query、移动端拍照优先首页、中英文、分析结果、Guard、提醒、可信联系人、账号与设置。
- `apps/api`：Fastify、SQLite、WebSocket、同源 SPA、匿名 owner、注册登录、scrypt、加密家庭邮箱、真实模型、真实 Baileys 和真实 Resend 适配器。
- `packages/domain`：共享 Zod REST / WebSocket / 模型 contract。
- `packages/agent-core`：双语 Prompt、text/vision provider、JSON 提取、最多一次 repair、risk/allowlist/redaction。
- `packages/whatsapp-core`：严格被动接口、消息过滤、号码规范化、可信号码、五条上下文。
- Docker、Compose、CI、Vitest、Playwright、WorkBuddy Skill、PPT 与 124 张 UI 截图资产均已纳入交付。

## 2. 正式运行不存在 Mock 回退

正式 profile 固定为：

```text
NODE_ENV=production
MODEL_MODE=live
WHATSAPP_MODE=real
EMAIL_MODE=resend
ENABLE_DEMO_CONTROLS=false
COOKIE_SECURE=true
```

`apps/api/src/config.ts` 在 production 中执行 fail-closed 检查：

1. mock model、fake WhatsApp、mock email 任一出现，启动失败。
2. model key、text model、vision model、Resend key 或 sender 缺失，启动失败。
3. cookie secret、session pepper、字段加密 key 少于 32 字符或仍为占位值，启动失败。
4. `PUBLIC_ORIGIN` 不是 HTTPS 或 Secure cookie 被关闭，启动失败。
5. mode 名称非法时直接报错，不会静默映射到其他 adapter。

生产 React build 不显示 Demo 入口，也不注册 `/analyse/demo`；生产 API 的 demo fixtures、模拟扫码与消息注入均返回 404。测试替身仅由 Vitest、Playwright、截图生成和 CI 使用。

## 3. 已打通的产品链路

### Manual Analysis

相机 / 上传 / 文字 → consent → Fastify/Zod → Sharp 图片标准化 → OpenAI-compatible text/vision → JSON/Zod/repair → low/medium/high/uncertain/not_analyzed → 朗读、日历、分享、1799、官方链接或家庭发件。

provider timeout、HTTP error、空响应或 repair failure 返回 `not_analyzed`，不会产生假 low risk。

### WhatsApp Guard

consent → account → 内存 QR → Baileys Linked Devices → incoming notify text/image → fromMe/status/system/可信号码过滤 → account queue/context → model → medium/high SQLite alert → owner-only WebSocket。

公共接口没有 send、reply、react、mark read、presence 或 relay；普通 shutdown 只关闭 socket，明确 unlink 才 logout 并删除 auth。

### 账号、SQLite 与家庭邮箱

- 匿名 owner 可原地注册，保留 consent、Guard、提醒、联系人和设置。
- 密码使用 scrypt + random salt；登录 token 只以 hash 入库。
- 账号邮箱和家庭邮箱使用 AES-256-GCM；查询使用 keyed HMAC。
- Manual result 或 owned alert 只能发到当前账号服务端保存的固定家庭邮箱。
- Resend 请求包含 text/HTML、timeout 与 idempotency key；投递表不保存正文或收件人。

### 移动端与 PWA

- 登录前后共用拍照优先首页，不重复显示 Landing。
- 手机四入口 dock：主页、拍照、防护、设置。
- language 仅位于 Settings；正文 17px；触控目标至少 48px。
- standalone manifest、Apple/any/maskable icons、camera/Guard shortcuts 和只缓存静态外壳的 service worker。

## 4. 隐私与隔离

- owner A 不可访问 owner B 的 account、QR、contact、alert、email delivery 或 WebSocket event。
- queue、history、dedupe、false-positive counter 按 account/chat 隔离。
- SQLite 不保存完整号码、原消息、raw image、QR、cookie、API key、JID 或 Baileys credentials。
- 可信号码仅保存 HMAC digest 和 mask。
- 邮箱以密文保存，delivery audit 不保存 recipient/body。
- 日志只保留 method/path/status、短 reference、risk/category 和 error code。

## 5. 最终自动验证

| 命令                             | 结果                                                                                     |
| -------------------------------- | ---------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile` | lockfile 无漂移                                                                          |
| `pnpm lint`                      | 全仓通过                                                                                 |
| `pnpm typecheck`                 | 6 个运行 workspace 通过                                                                  |
| `pnpm test`                      | Core 20 files / 116 tests；Web 11 files / 53 tests                                       |
| `pnpm build`                     | React production chunks + API server/config bundles 通过                                 |
| `pnpm test:e2e`                  | 40 passed / 2 intentional skips；mobile + desktop                                        |
| `pnpm verify:production`         | live / real / resend 通过；三种 mock/fake production 配置全部被拒绝                      |
| production Docker smoke          | image `sha256:12d4e2f1bf7bb59b977606a31875df04e7e08fef9075f8fa2e731b86706889e8`；healthy |
| `pnpm skill:validate`            | 4 fixtures 通过，无 bundled secrets                                                      |

生产 bundle 静态检查确认：没有 `/analyse/demo` route，也没有 design-state 开关。API production boundary test 确认 `/api/v1/demo-fixtures`、`/api/v1/dev/simulate-scan` 返回 404。

## 6. Docker 与部署

`Dockerfile` runtime 默认 `live / real / resend`；`docker-compose.yml` 强制注入：

- 公开 HTTPS origin
- 三个独立 32+ 字符 security secret
- 真实 model key、text model、vision model
- 真实 Resend key 与 verified-domain sender

SQLite 与 Baileys auth 使用持久 `/data` volume；同一个 Node 进程提供 React static、Fastify REST、WebSocket、PWA assets 与 SPA fallback。

使用全新 project/volume 和仅用于验证的临时凭证完成 production container smoke：

- `/health`：database/data volume `true`、model mode `live`、email mode `resend`、WhatsApp `idle`、demo controls `false`。
- `/` 与深层 `/settings/data` 为 200；未知 API、demo fixtures、dev scan 均为 404。
- 将 model endpoint 指向不可用地址时，真实 analysis 返回 `not_analyzed / provider_error`，证明不会回退 mock。
- 创建 Guard account 后，真实 Baileys adapter 成功连接外部服务并进入 `qr`，随后删除临时 account/auth。
- smoke 结束后删除临时容器、volume 和临时 env 文件。

部署步骤：

```bash
cp .env.example .env
# 替换全部 REPLACE_* 值
docker compose up -d --build
curl https://YOUR_DOMAIN/health
```

## 7. 源码提交包

```bash
pnpm verify:submission
pnpm package:submission
```

`dist/submission/` 中的 ZIP 来自 Git tracked source，不包含 `.git`、`.env`、secret、node_modules、数据库、WhatsApp auth、日志或临时结果。ZIP 内附：

- `SUBMISSION_PACKAGE_MANIFEST.json`
- `PRODUCTION_PROFILE_VERIFICATION.json`
- `SOURCE_FILE_SHA256SUMS.txt`

外部同目录还生成 ZIP `.sha256` 与 `LATEST_SUBMISSION.json`。

## 8. 外部凭证激活

源码包不包含模型 API key、Resend key 或真人 WhatsApp credentials。注入真实 secret 后的部署验收顺序：

1. `/health` 确认 model `live`、email `resend`、demo controls `false`。
2. 分别分析一段真实文字与一张真实图片。
3. 真人扫描 Linked Devices QR，实际接收文字/图片并执行 unlink/relink。
4. 设置家庭邮箱并在真实收件箱确认 Resend 投递。
5. 重启容器确认 SQLite 和 Baileys auth 从 `/data` 恢复。

缺少上述凭证时 production 保持启动失败，不会回退为 mock。

## 9. 关键资产

- README：`/Users/baihe/Documents/sg-age/README.md`
- Production 审查：`/Users/baihe/Documents/sg-age/docs/REAL_VS_MOCK_AUDIT.md`
- 提交包说明：`/Users/baihe/Documents/sg-age/docs/SUBMISSION_PACKAGE_GUIDE.md`
- PPT 截图：`/Users/baihe/Documents/sg-age/docs/ppt-assets/kakisteps-ui`
- WorkBuddy ZIP：`/Users/baihe/Documents/sg-age/dist/skills/kakisteps-workbuddy.zip`
- 第三方声明：`/Users/baihe/Documents/sg-age/THIRD_PARTY_NOTICES.md`
