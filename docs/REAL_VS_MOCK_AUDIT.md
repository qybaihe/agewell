# KakiSteps SG 真实实现 / Mock 审查

**审查日期：** 2026-08-09
**审查工作区：** `/Users/baihe/Documents/sg-age`
**审查口径：** 源码、共享契约、自动测试、Docker Compose 配置与当前容器 `/health`

## 1. 结论

KakiSteps SG 不是纯前端原型。React、Fastify、SQLite、登录、数据隔离、图片处理、WebSocket、告警和设置等产品基础设施均为真实实现。

当前 Docker 实例是**完整 demo 运行态**，三个外部能力使用替身：

```json
{
  "database": true,
  "dataVolume": true,
  "model": { "mode": "mock", "ok": true, "provider": "mock" },
  "email": { "mode": "mock", "configured": true },
  "whatsapp": "ready",
  "demoControls": true
}
```

其中 `whatsapp: "ready"` 表示 fake adapter 的连接状态，不代表已连接真实 WhatsApp。真实模型、真实 Baileys 和 Resend adapter 均已有实现，但尚未在本次环境使用外部凭证或真人账号完成端到端验证。

## 2. 当前真实运行的能力

| 能力               | 当前状态       | 审查结果                                                                                                                          |
| ------------------ | -------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| React 页面与路由   | 真实           | 首页、检查、Guard、提醒、可信联系人、设置、账号等均为实际 React 页面，不是静态设计截图。                                          |
| 移动端适配         | 真实           | 响应式布局、safe-area、Home/Camera/Guard/Settings 底部导航、拍照优先首页、触控尺寸和移动表单均由生产 CSS/组件实现。               |
| 可安装 PWA         | 真实           | 生产构建含 standalone manifest、Apple/any/maskable icons、camera/Guard shortcuts 和 service worker；静态缓存跳过 API 与用户内容。 |
| 中英文             | 真实           | 集中 copy、`<html lang>` 更新和 SQLite session 设置持久化；语言只在 Settings 的紧凑分段控件中切换。                               |
| Fastify REST API   | 真实           | 浏览器请求真实 API；request/response/params/query 经过共享 Zod contract。                                                         |
| SQLite             | 真实           | `better-sqlite3` + WAL；Docker 使用持久 `/data` volume，容器重建后保留数据。                                                      |
| 注册、登录和退出   | 真实           | 密码使用 scrypt 加盐哈希；登录 token 只以 hash 入库；HttpOnly/SameSite cookie；支持多设备 session。                               |
| 账号与家庭邮箱     | 真实           | 账号邮箱和子女/照护者邮箱使用 AES-256-GCM 字段加密；邮箱 lookup 使用 keyed HMAC。                                                 |
| 匿名会话升级       | 真实           | 注册会把现有 owner 原地升级，保留 consent、Guard、提醒、可信联系人和设置。                                                        |
| Owner/account 隔离 | 真实           | REST、WebSocket、WhatsApp account、alerts、contacts、queue/history/dedupe 均按 owner/account 检查。                               |
| 文字与图片入口     | 真实           | 浏览器选择/拍摄文件，API 校验，Sharp 解码、旋转、缩放、去元数据后才进入 provider。                                                |
| Consent            | 真实           | 未同意时服务端拒绝分析，且不会调用模型 provider。                                                                                 |
| 风险结果约束       | 真实           | JSON 提取、Zod 校验、最多一次 repair、官方 URL allowlist；失败返回 `not_analyzed`。                                               |
| 告警生命周期       | 真实           | 中/高风险才产生 SQLite 告警；支持分页、dismiss、false positive、purge，并通过 WebSocket 实时更新。                                |
| 可信联系人         | 真实           | 号码仅保存 HMAC digest 和掩码；命中可信联系人会在模型调用前过滤。                                                                 |
| 被动边界           | 真实           | WhatsApp public interface 没有发送、回复、react、标记已读、presence 或 relay 方法。                                               |
| 浏览器朗读         | 真实浏览器能力 | 调用 `speechSynthesis`；实际声音与可用 voice 取决于设备浏览器。                                                                   |
| 分享               | 真实浏览器能力 | 优先 Web Share，再 clipboard，最后由用户主动打开 `wa.me`；不是服务器自动发送 WhatsApp。                                           |
| 日历提醒           | 真实本地文件   | 生成并下载 `.ics`；是否加入日历由用户在设备上确认。                                                                               |
| ScamShield 1799    | 真实跳转       | 使用 `tel:1799` 打开系统拨号器；没有代替用户自动拨号。                                                                            |
| Docker/health/SPA  | 真实           | React 与 API 同源服务、deep-route fallback、JSON API 404、healthcheck 和持久 volume 已实际运行。                                  |

## 3. 已有真实 adapter、但当前没有连接外部服务

| 能力           | 已实现的真实代码                                                                             | 当前运行方式         | 尚缺的外部实测                                 |
| -------------- | -------------------------------------------------------------------------------------------- | -------------------- | ---------------------------------------------- |
| AI 文字分析    | OpenAI-compatible `/chat/completions`、Bearer auth、timeout、JSON schema 可选、Zod + repair  | `MODEL_MODE=mock`    | 使用真实 API key/model ID 发起一次 live 请求   |
| AI 图片分析    | 把标准化后的 JPEG data URL 发送给 vision model                                               | `MODEL_MODE=mock`    | 用真实 vision model 分析实际照片/截图          |
| WhatsApp Guard | Baileys Linked Devices、真实 QR、auth state、incoming text/image、媒体下载、有限重连、unlink | `WHATSAPP_MODE=fake` | 真人扫码、真实收取文字/图片、重启恢复与 unlink |
| 家庭邮件       | Resend `POST /emails`、固定服务端收件人、HTML/text、timeout、幂等键                          | `EMAIL_MODE=mock`    | 已验证发件域名、API key 和真实收件箱投递       |

这些 adapter 不是空函数：它们都能构造真实网络请求并有 fetch-mocked contract/failure tests。这里把“真实代码存在”和“已连接外部生产服务”分开记录，避免把 adapter 完成误报成外部端到端完成。

## 4. 当前明确属于 Mock / Fake / Demo 的能力

| 项目          | 当前行为                                                                | 与真实模式的差异                                                                                |
| ------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Mock 模型     | 通过关键词返回确定性 low/medium/high 结果                               | 不调用外部模型；对任意上传图片没有真正视觉理解，图片在 mock 模式通常依赖 caption/fixture text。 |
| Fake WhatsApp | 生成不可扫码的占位 QR、固定掩码号码，模拟 QR → ready → reconnect/unlink | 不连接 WhatsApp 网络，也不会收到真人账号消息。                                                  |
| Dev 注入消息  | `/api/v1/dev/inject-message` 注入 safe/scam text/image fixture          | 仅 non-production + fake + demo controls 开启时存在；real/production 返回 404。                 |
| Dev 模拟扫码  | `/api/v1/dev/simulate-scan` 把 fake client 推进到 ready                 | 不代表手机完成真实 Linked Devices 扫码。                                                        |
| Mock 邮件     | 生成完整模板、校验固定收件人和幂等，然后记录 mock delivery id           | 不向外部 SMTP/Resend 发送；“已创建演示邮件”不等于收件箱已收到。                                 |
| Demo 样本     | `/api/v1/demo-fixtures` 返回已签入仓库的预约、通知、安全聊天和诈骗样本  | 样本用于演示完整流程，不是用户真实数据。                                                        |
| Design states | `VITE_ENABLE_DESIGN_STATES=true` 时可用 query 参数生成特定视觉状态      | 普通 production build 不启用，不会伪造真实分析结果。                                            |
| 自动化测试    | CI/E2E 使用 mock model、fake WhatsApp、mock email                       | 验证本地全链路和边界，不等价于三个外部服务的人工验收。                                          |

## 5. 目前没有实现或没有宣称完成的能力

- 没有邮箱验证码、账号邮箱验证、找回密码或双因素认证。
- 家庭邮件目前由用户在分析结果或告警详情中**主动点击发送**；没有后台自动发件、定时摘要或升级通知规则。
- Resend 只记录 API 接受返回的 delivery id；没有 webhook、送达/退信/投诉状态同步。
- 没有本地 OCR。真实图片理解依赖 live vision model；mock 模式不识别任意图片里的文字。
- 不会自动给子女发送 WhatsApp，不会自动回复、已读或改变用户 WhatsApp 内容。
- Manual Analysis 结果只保存在当前 React 内存中，不写入分析历史；Guard alerts 才写入 SQLite。
- WorkBuddy Skill 是独立可打包产物，不是当前 Web 请求链路中的隐藏云服务。

## 6. 切换到真实外部模式所需配置

```bash
# 真实模型
MODEL_MODE=live
LLM_API_KEY=...
LLM_TEXT_MODEL=...
LLM_VISION_MODEL=...

# 真实 WhatsApp
WHATSAPP_MODE=real
ENABLE_DEMO_CONTROLS=false

# 真实邮件
EMAIL_MODE=resend
RESEND_API_KEY=...
EMAIL_FROM=KakiSteps SG <alerts@已验证域名>
```

公开部署还应设置 `NODE_ENV=production`、`COOKIE_SECURE=true`，并使用部署 secrets 覆盖 cookie、session pepper 和账号字段加密密钥。

## 7. 审查依据

- 模式配置：`apps/api/src/config.ts`
- 模型：`packages/agent-core/src/model/mock-provider.ts`、`openai-compatible-provider.ts`
- WhatsApp：`apps/api/src/whatsapp/fake-whatsapp-client.ts`、`baileys-whatsapp-client.ts`
- 邮件：`apps/api/src/email/email-provider.ts`、`email-content.ts`
- 数据：`apps/api/src/db/database.ts`
- 登录与字段加密：`apps/api/src/auth/user-account-service.ts`、`cookie-auth.ts`
- 分析与告警：`apps/api/src/analysis/artifact-pipeline.ts`、`message-pipeline.ts`
- 当前 demo 部署：`docker-compose.yml`
