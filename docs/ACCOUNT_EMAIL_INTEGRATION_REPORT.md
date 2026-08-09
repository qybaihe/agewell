# KakiSteps SG — 账号、SQLite 与家庭邮箱集成报告

**日期：** 2026-08-09
**工作区：** `/Users/baihe/Documents/sg-age`

## 1. 本轮交付

本轮在不替换既有匿名产品链路、Fastify 架构、SQLite owner 隔离和被动 WhatsApp 边界的前提下，完成了：

- 移动端固定四入口导航（首页、拍照、防护、设置）；拍照图标突出并直达相机，账号作为设置子层，桌面继续使用 top navigation。
- 匿名、注册和登录状态共用 `/` 的精简安全主页，不显示 Landing；首页以大型拍照操作为唯一视觉主入口，上传/粘贴文字为次级操作，再提供 Guard、提醒、账号/家庭邮箱概览。
- 语言从全局顶栏移入 Settings；生产构建提供 standalone PWA manifest、app/maskable icons 和不缓存 API/用户内容的 service worker。
- `/account/register`、`/account/login`、`/account` 三类双语移动优先页面。
- 匿名 owner 原地升级为注册账号，既有 consent、语言、Guard、提醒和可信联系人不迁移、不丢失。
- 账号可在另一浏览器登录并恢复同一 owner 的全部服务端状态。
- 账号页设置、更新或删除一个子女/照护者邮箱。
- Manual Analysis 结果和 owner-owned WhatsApp alert 的主动发件按钮。
- provider-neutral email adapter：本地/CI `mock` 与真实 Resend HTTPS API。
- 注册账号、家庭邮箱、投递元数据、登录会话的 SQLite schema 与级联清理。
- API、组件、双视口 E2E、生产构建与 Docker 配置补齐。

## 2. 数据与认证设计

### 2.1 SQLite 表

新增表：

- `users`：一对一绑定既有 `owner_sessions`；保存邮箱 HMAC lookup、邮箱密文、scrypt salt/hash、家庭邮箱密文和时间戳。
- `login_sessions`：多设备 token hash、创建/最后访问/过期时间；原始 token 只在 Secure/HttpOnly/SameSite cookie。
- `email_deliveries`：只保存 user id、`analysis|alert`、`mock|resend`、provider delivery id 和时间；不保存收件人或邮件正文。

`users.owner_session_id` 使用 `ON DELETE CASCADE`。因此既有“清除全部数据”会继续以 owner 为唯一擦除根节点，并额外删除注册账号、所有登录会话和邮件投递元数据。

### 2.2 密码与邮箱

- 密码：Node `scrypt`，随机 16-byte salt，64-byte hash；不存在用户也执行 dummy KDF，降低邮箱枚举计时差异。
- 登录 token：随机 32 bytes，数据库只保存带服务端 pepper 的 SHA-256 hash。
- 账号邮箱 lookup：keyed HMAC，支持唯一索引和登录查询，不保存可搜索明文。
- 账号邮箱及家庭邮箱：AES-256-GCM，随机 12-byte IV 和 authentication tag；key 从服务端 `ACCOUNT_DATA_ENCRYPTION_KEY` 派生。
- production 启动强制显式设置 cookie secret、session pepper 和 account-data encryption key。

### 2.3 匿名兼容与持久账号

- 未登录用户继续使用原 72 小时匿名 owner session，原有 demo/E2E/API 完全兼容。
- 注册时绑定当前 owner，旋转并禁用旧匿名 token，将 owner 标为持久；当前 Guard 数据不会搬运或重建。
- 登录时签发新的 30 天 cookie；新浏览器回到账号的 canonical owner。
- 若当前匿名浏览器已有 WhatsApp Guard，登录另一个现有账号返回 `local_data_conflict`，避免静默丢失本地 Guard；用户可注册当前数据或先明确擦除。
- 过期清理跳过已注册 owner，只清理匿名 owner 和过期 login token。

## 3. REST 契约

所有请求和响应继续来自 `packages/domain` Zod contract：

| Method | Path                       | 作用                                         |
| ------ | -------------------------- | -------------------------------------------- |
| `POST` | `/api/v1/auth/register`    | 将当前匿名 owner 原地注册并签发 login cookie |
| `POST` | `/api/v1/auth/login`       | 验证邮箱/密码并恢复 canonical owner          |
| `POST` | `/api/v1/auth/logout`      | 仅撤销当前设备 login token                   |
| `PUT`  | `/api/v1/auth/child-email` | 设置或移除固定家庭邮箱                       |
| `POST` | `/api/v1/email/analysis`   | 向固定家庭邮箱发送 validated manual result   |
| `POST` | `/api/v1/alerts/:id/email` | 加载并验证 owner-owned alert 后发送          |

发件请求没有 `to` 字段。即使客户端额外提交该字段，Zod 会丢弃它；服务器始终解密当前 user 保存的家庭邮箱。alert 发件还会再次检查 alert → WhatsApp account → owner 关系。

登录/注册和邮件路由使用比全局限制更严格的 per-IP rate limit。邮件幂等键由 user、内容标识与五分钟时间桶哈希生成；Resend 可在重复点击或网络重试时复用同一 delivery。

## 4. Resend adapter

真实模式调用 `POST https://api.resend.com/emails`，服务端传入：

- `Authorization: Bearer RESEND_API_KEY`
- `Idempotency-Key`
- `from`、固定 `to`、`subject`、`text`、`html`，以及可选 `reply_to`

模板只包含已验证的分析结果或脱敏 alert 说明/下一步。alert 邮件刻意不包含原消息 excerpt，因此不会把可疑链接转发给家人。API key、完整收件人和正文不进入应用日志。

配置：

```dotenv
EMAIL_MODE=resend
RESEND_API_KEY=...
EMAIL_FROM=KakiSteps SG <alerts@your-verified-domain.example>
EMAIL_REPLY_TO=support@your-verified-domain.example
EMAIL_TIMEOUT_MS=10000
```

官方接口参考：

- https://resend.com/docs/api-reference/emails/send-email
- https://resend.com/docs/dashboard/domains/introduction

## 5. 移动端交互

- 390×844 下显示固定底部四入口，按钮满足 48px 触控下限并包含 safe-area inset。
- 统一主页为单列 action-first 布局；390×844 首屏可见拍照、次级输入及主要状态，且无横向 overflow。
- 登录/注册页面不显示固定底栏，避免软键盘遮挡；输入框使用 `email` input mode 与正确 autocomplete。
- 账号页可查看登录邮箱、创建日期、登录记忆和家庭邮箱。
- 结果页未登录时引导注册；已登录但未设置邮箱时引导设置；设置完成后自动返回原 result/alert route。
- `AnalyseProvider` 上移到应用级，使用户从结果页进入账号设置再返回时，当前内存结果仍在，不把分析正文写入浏览器持久存储。
- 桌面继续使用 top navigation；mobile dock 在 ≥720px 隐藏。

## 6. 自动验证

- Core：20 files / 116 tests。
- Web：11 files / 53 tests。
- Playwright：40 passed / 2 intentional skips，mobile 390×844 与 desktop 1280×800 均覆盖账号注册、家庭邮箱、mock 发件、刷新、logout/login 恢复、PWA 元数据与新的移动导航/语言层级。
- 九视口 overflow matrix 继续通过。
- `pnpm lint`、`pnpm typecheck`、`pnpm test`、`pnpm test:e2e`、`pnpm build` 均通过。

新增 backend integration tests 直接验证：

- 匿名 owner 升级后 session id、设置和 WhatsApp account 保持不变。
- logout 后旧 token 失效；新 session 登录回到原 owner 和家庭邮箱。
- 请求中注入其他 `to` 不会改变固定收件人。
- alert 邮件不包含可疑 excerpt URL。
- SQLite user row 不含邮箱明文，delivery row 不含收件人。
- 缺少家庭邮箱、错误密码、缺失用户及配置错误返回明确且一致的边界。

## 7. 外部人工验证

正式运行已经固定使用 Resend adapter；mock email 只存在于自动测试。部署激活需要提供：

1. 已验证的 Resend domain 与 `EMAIL_FROM`。
2. 有效 `RESEND_API_KEY`。
3. 设置 `EMAIL_MODE=resend` 后，使用真实收件箱确认投递、SPF/DKIM 和 spam placement。

production 缺少这些值时直接停止启动，不会记录 mock delivery 或向用户显示模拟成功。
