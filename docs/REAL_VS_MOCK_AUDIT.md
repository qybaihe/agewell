# KakiSteps SG 生产真实运行 / 测试替身审查

**审查日期：** 2026-08-09

**审查工作区：** `/Users/baihe/Documents/sg-age`

**审查口径：** production config、Dockerfile、Compose、React production build、真实 adapter 源码、contract tests 与提交包检查

## 1. 审查结论

正式交付运行路径不使用 Mock/Fake：

```json
{
  "NODE_ENV": "production",
  "MODEL_MODE": "live",
  "WHATSAPP_MODE": "real",
  "EMAIL_MODE": "resend",
  "ENABLE_DEMO_CONTROLS": false
}
```

`apps/api/src/config.ts` 采用 fail-closed 规则。production 中只要选择 mock model、fake WhatsApp 或 mock email，进程立即终止；缺少 text/vision model、模型 API key、Resend key、已验证 sender、三个 32+ 字符 secret、HTTPS public origin 或 Secure cookie 时同样终止。不会在外部服务配置错误时回退为假结果。

## 2. 正式运行能力

| 能力           | 正式实现与数据路径                                                                             |
| -------------- | ---------------------------------------------------------------------------------------------- |
| React / PWA    | Vite production bundle、同源 API、WebSocket、service worker、manifest、移动端相机入口          |
| 账号与登录     | SQLite、scrypt salted password hash、HttpOnly/SameSite/Secure cookie、多设备 session           |
| 邮箱字段       | AES-256-GCM 加密保存；lookup 使用 keyed HMAC；浏览器不接触服务端 key                           |
| 文字分析       | OpenAI-compatible `POST /chat/completions`，Bearer auth、timeout、并发限制、JSON/Zod/repair    |
| 图片分析       | Sharp 解码/旋转/缩放/去元数据后，以 JPEG data URL 调用真实 vision model                        |
| WhatsApp Guard | Baileys Linked Devices、真实 QR、auth state、incoming text/image、媒体下载、有限重连、unlink   |
| 家庭邮件       | Resend `POST /emails`、服务端固定收件人、HTML/text、timeout、idempotency key 和 delivery audit |
| 提醒           | 中/高风险 SQLite alert、分页、dismiss、false positive、purge、owner-only WebSocket             |
| 可信联系人     | keyed HMAC digest + mask；可信号码在模型调用前过滤                                             |
| 隔离           | owner/account/alert/contact/queue/history/dedupe 全部按所属关系检查                            |

模型超时、HTTP 错误、空响应或 JSON repair 失败返回 `not_analyzed`，不会生成 mock 结论，也不会伪装为 low risk。

## 3. Production 中不可达的测试能力

以下代码只用于 Vitest、Playwright、CI 和可重复截图：

- `MockProvider`
- `FakeWhatsAppClient`
- `MockEmailProvider`
- `packages/test-fixtures`
- `/api/v1/dev/inject-message`
- `/api/v1/dev/simulate-scan`
- `/api/v1/demo-fixtures`
- `/analyse/demo`
- `VITE_ENABLE_DESIGN_STATES`

正式 API 对 dev/demo endpoint 返回 404；正式 Web build 不显示 Demo 入口且不注册 Demo route；`ENABLE_DEMO_CONTROLS` 在 production 恒为 `false`。

测试替身保留在源码中是为了验证成功、失败、超时、隔离与状态机分支，不是用户运行时功能，也不会进入提交包中的 `.env` 或持久数据。

## 4. 防回退证据

| 边界               | 自动检查                                                                |
| ------------------ | ----------------------------------------------------------------------- |
| 配置枚举           | 非法 mode 名称直接报错，不静默映射                                      |
| Production adapter | 强制 `live` / `real` / `resend`                                         |
| 模型配置           | 同时要求 API key、text model、vision model                              |
| 邮件配置           | 要求 Resend key 与非示例 verified sender                                |
| Web 安全           | 强制 HTTPS `PUBLIC_ORIGIN` 与 `COOKIE_SECURE=true`                      |
| 密钥               | 三个独立值至少 32 字符，并拒绝 change-me / replace / placeholder        |
| Demo               | production API 404；production Web 不注册 route                         |
| Docker             | Dockerfile 与 Compose 默认就是真实 profile                              |
| 提交包             | ZIP 内无 `.env`、数据库、WhatsApp credentials、node_modules、日志或缓存 |

运行验证：

```bash
pnpm build
pnpm verify:production
```

`verify:production` 会载入构建后的 API config，确认真实 profile，并分别尝试 mock/fake/mock 三种 production 配置，要求全部启动失败。

容器级 production smoke 另确认：真实 profile image 为 healthy，demo/dev endpoints 均为 404；不可用 live provider 只返回 `not_analyzed`；真实 Baileys adapter 能进入 Linked Devices `qr` 状态。临时 account、auth、volume 与验证环境文件在测试后已删除。

## 5. 外部部署验收

代码包不包含真实密钥或真人 WhatsApp credential。部署者把真实值注入 `.env` / secret manager 后执行：

1. `/health` 显示 model mode `live`、email mode `resend`、demo controls `false`。
2. 分别提交一段真实文字和一张真实图片，确认 text/vision model 返回结构化结果。
3. 手机扫描 Linked Devices QR，接收一条文字和一张图片，确认 passive alert 链路。
4. 设置家庭邮箱并主动发件，在真实收件箱确认 Resend delivery。
5. 重启容器，确认 SQLite 与 Baileys auth state 从 `/data` 恢复。

如果凭证缺失或模式不符合生产要求，服务保持未启动状态，而不是切到 mock。

## 6. 审查依据

- `apps/api/src/config.ts`
- `apps/api/src/model/model-factory.ts`
- `packages/agent-core/src/model/openai-compatible-provider.ts`
- `apps/api/src/whatsapp/baileys-whatsapp-client.ts`
- `apps/api/src/email/email-provider.ts`
- `Dockerfile`
- `docker-compose.yml`
- `.env.example`
- `scripts/verify-production-profile.mjs`
- `scripts/package-submission.mjs`
