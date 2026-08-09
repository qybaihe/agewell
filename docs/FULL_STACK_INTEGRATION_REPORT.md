# KakiSteps SG — Full-stack Integration Report

**整合日期：** 2026-08-09
**工作区：** `/Users/baihe/Documents/sg-age`
**权威功能来源：** `packages/domain` 共享 Zod 契约、`apps/api` Fastify 实现及 `docs/FINAL_RUN_REPORT.md`
**前端实现：** `apps/web` 中唯一一套 React 19 SPA

## 1. 整合结论

设计稿前端与完整 TypeScript 产品已经合并为同一条可运行链路。没有第二套前端、iframe、重复 domain 类型、前端本地假成功或只为截图存在的生产接口：

- React 页面只通过 `apps/web/src/lib/api-client.ts` 调用 Fastify REST，并用 `@kakisteps/domain` 解析全部响应。
- QR、WhatsApp 状态、分析状态和新告警只通过 `RealtimeEventSchema` 验证后的 WebSocket 事件进入前端。
- Manual、Guard、alerts、contacts、settings 和 destructive flows 刷新后均从 SQLite/运行状态恢复。
- 匿名 owner 可原地升级为注册账号；账号、家庭邮箱、Guard 与 alerts 在新设备登录后从同一 SQLite owner 恢复。
- 匿名访问 `/` 显示产品 Landing；注册或登录后同一路由改为个人安全主页，刷新继续根据 `session.userAccount` 跳过 Landing。
- 生产构建同源提供 standalone PWA manifest、Apple/maskable icons 和静态外壳 service worker；service worker 明确不缓存 API、health 或用户内容。
- `VITE_ENABLE_DESIGN_STATES` 只在 Playwright server 显式开启；普通 build 和 Docker production bundle 不接受 query synthetic state。
- 功能和数据边界以现有后端为准；设计稿中超出现有 contract 的能力没有在前端伪造成功。

## 2. 本轮对齐修复

| 项目             | 原不一致                                            | 联合后的行为                                                                                                            |
| ---------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| 已 unlink 的账号 | 前端仅凭 account record 判断 Guard 已配置           | `status=idle` 明确显示未连接并进入 setup；保留的 alerts/contacts 仍可读取                                               |
| 重新链接         | Name 页面允许输入新名称，但后端没有 rename contract | 展示后端保存的 account label 为只读，明确复用 Trusted Contacts，再生成新 QR                                             |
| QR 内存边界      | 页面刷新会丢失 React memory 中的 QR                 | 前端依据 REST 的 `status=qr` 重新调用既有 connect contract；fake 重发、real adapter 生成新短时 QR                       |
| Consent review   | Settings 进入 setup 后不会回到 Settings             | 已同意状态按 session summary 预选，保存后返回 Settings；仍只使用后端 versioned consent                                  |
| 中文语义         | 刷新恢复中文 copy 后 `<html lang>` 可能仍为 `en`    | session language 每次恢复都会同步到 `<html lang="zh-CN">`                                                               |
| Demo 双语        | fixture label/description 来自英文 API 样本         | 已知 fixture ID 使用 typed EN/简中展示 copy，样本内容与后端 fixture 本身不变                                            |
| 分页计数         | 5/100 条上限可能被显示成精确总数                    | 有 `nextCursor` 时显示 `5+` / `100+`，不虚构后端未返回的 total                                                          |
| 移动端记忆       | 匿名 cookie 过期后无法跨设备恢复                    | 新增 register/login/logout；注册不改变 owner id，新设备登录恢复同一 SQLite owner                                        |
| 家庭邮箱         | 只有 Web Share/clipboard                            | 账号保存固定加密邮箱；Manual result/owned alert 可主动通过 mock/Resend 发送安全摘要                                     |
| 登录后首页       | 每次返回 `/` 都重复显示完整 Landing                 | `userAccount` 存在时显示拍照优先个人主页；上传/粘贴为次级操作，下方是 Guard/提醒/家庭邮箱状态                           |
| 移动导航         | 手机依赖顶部汉堡菜单                                | 使用 safe-area 固定 Home/Camera/Guard/Settings dock，Camera 突出，Account 归入 Settings；桌面保留 top navigation        |
| 语言入口         | 顶栏长期占用一个切换按钮                            | 顶栏只保留品牌/导航；English/简体中文收入 Settings 的紧凑分段控件，仍服务端持久化                                       |
| 手机安装         | 网站没有可安装应用元数据                            | 增加 standalone manifest、4 组 app/maskable icons、Apple 元数据、camera/Guard shortcuts 和隐私边界明确的 service worker |

## 3. REST 页面对照

| 产品能力           | React route / component                         | 权威 API                                                          |
| ------------------ | ----------------------------------------------- | ----------------------------------------------------------------- |
| 匿名会话与恢复     | 全局 `SessionBoundary` / `useOwnerSession`      | `POST/GET /api/v1/session`                                        |
| Landing / 个人主页 | `/` 根据 `session.userAccount` 切换             | session summary、alerts                                           |
| 注册账号与登录     | `/account/register`、`login`、`/account`        | register/login/logout；session summary `userAccount`              |
| 家庭邮箱与发件     | Account、Manual result、alert detail            | child-email update、analysis email、owned-alert email routes      |
| Consent / settings | Analyse confirm、Guard consent、Settings        | `POST /api/v1/session/consent`；`PUT /api/v1/session/settings`    |
| 文字分析           | `/analyse/text` → confirm → progress → result   | `POST /api/v1/analyse/text`                                       |
| 图片/相机分析      | `/analyse/camera`、`/analyse/upload` → result   | `POST /api/v1/analyse/image`                                      |
| Demo 样本          | `/analyse/demo`                                 | `GET /api/v1/demo-fixtures`                                       |
| Guard 账号         | `/guard/setup/*`、`/guard`                      | account list/create/connect/pause/resume/unlink/delete routes     |
| Alerts             | `/guard/alerts`、`/guard/alerts/:id`            | list/get/dismiss/purge routes，含 cursor/risk/status query        |
| Trusted Contacts   | `/settings/trusted-contacts/*`                  | list/add/delete；response 仅含 `maskedNumber`                     |
| 清除、断开、erase  | `/settings/clear-alerts`、`disconnect`、`erase` | purge、unlink、`DELETE /api/v1/session`                           |
| 能力开关           | Guard QR/dashboard                              | `/health.demoControls`，production/real mode 不显示 fake controls |

API client 暴露的每个路径在 `apps/api/src/app.ts` 都有对应 route；请求和响应 shape 均来自同一个 `packages/domain/src/schemas/rest.ts`。

## 4. WebSocket 事件对照

| Event                                    | 前端处理                                                               |
| ---------------------------------------- | ---------------------------------------------------------------------- |
| `whatsapp.qr`                            | 只保存在 React memory；replacement/expiry/ready/unlink 时清理          |
| `whatsapp.state`                         | 同步 accounts/session query cache，并驱动 QR、dashboard、settings 状态 |
| `analysis.started`                       | 增加当前分析计数                                                       |
| `analysis.completed` / `analysis.failed` | 有下界地减少分析计数                                                   |
| `alert.created`                          | 更新 Home/Guard open-alert cache；其他 filter 显示“新告警”刷新提示     |
| `system.health`                          | 重新获取 `/health` 能力与状态                                          |

浏览器 WebSocket 与 Baileys socket 独立重连；invalid JSON 或不符合 `RealtimeEventSchema` 的 payload 在边界丢弃。

## 5. 自动化与运行验证

最终联合验证：

| 命令                                 | 结果                                                                                          |
| ------------------------------------ | --------------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile`     | Exit 0；lockfile 无漂移                                                                       |
| `pnpm lint`                          | Exit 0                                                                                        |
| `pnpm typecheck`                     | Exit 0；6 个运行 workspace                                                                    |
| `pnpm test`                          | Exit 0；Core 20 files / 115 tests；Web 11 files / 53 tests                                    |
| `pnpm build`                         | Exit 0；Web production chunks + API 157.74 KB entry                                           |
| `pnpm test:e2e`                      | Exit 0；40 passed / 2 intentional skips，mobile + desktop                                     |
| `pnpm skill:validate`                | Exit 0；4 fixtures、无 bundled secrets                                                        |
| WorkBuddy official validator/package | Exit 0；`Skill is valid!`；16-file ZIP                                                        |
| `docker compose build`               | Exit 0；image `sha256:0593546ba8752ee91ffd4772fdae906cb650ff64d620d3269b956b95d5975d8a`       |
| Docker health/static/restart         | healthy；root/deep route/asset 200；unknown API 404；fake linked account restart 后仍为 ready |

### Dev 全链路 smoke

通过 Vite 同源代理实际完成：session → consent → high-risk text analysis → account → connect → fake scan → `ready` → scam image injection → high-risk alert。结果为：

```text
health={ok:true,database:true,dataVolume:true,model:"mock",email:"mock",whatsapp:"idle",demoControls:true}
analysis={status:"ok",risk:"high",kind:"suspicious_message"}
guard={status:"ready",monitoringEnabled:true,maskedNumber:"+65****4567"}
alerts={count:1,risk:"high",category:"otp_account_takeover"}
spa_root=200 deep_route=200 unknown_api=404
```

### Docker production browser smoke

- 匿名 `/` 打开 Landing；注册或登录后 `/` 打开个人安全主页，刷新仍不回到 Landing。
- 设置页切换中文后 `<html lang="zh-CN">`，刷新仍保持。
- `/manifest.webmanifest`、`/sw.js`、any/maskable icons 均为 200；manifest 为 standalone 且首个 shortcut 直达 `/analyse/camera`。
- `/analyse/result?designState=high` 在 production build 中不会生成 synthetic high result，而是正常显示“还没有可分析的内容”。
- fake account 在容器 restart 前后均为 `ready`、`monitoringEnabled=true`、`maskedNumber=+65****4567`。

## 6. 视觉与响应式证据

- 原 46 个生产页面/状态及新增账号/登录/注册页面已映射到同一个 React router。
- `/Users/baihe/Documents/sg-age/output/playwright/frontend-fidelity/` 当前包含 133 张 PNG、48 组 reference/app comparison 和 133 条 geometry records。
- 133/133 无横向 overflow；九个核心视口从 360×800 到 1920×1080 全部通过。
- 详细几何、组件和 route 映射见 `docs/FRONTEND_FIDELITY_REPORT.md` 与 `docs/FRONTEND_DESIGN_MAPPING.md`。

## 7. WorkBuddy 交付物

- ZIP：`/Users/baihe/Documents/sg-age/dist/skills/kakisteps-workbuddy.zip`
- 当前 SHA-256：`a2fca10065243b74414634353e676b3f034f4d304ff8bcd3348396c613dbb449`
- 16 files；uncompressed 13,639 bytes。

## 8. 外部人工项

只剩三项需要外部凭证、已验证域名或真人账号：

1. 使用真实 `LLM_API_KEY` 和 model ID 调用 live provider。
2. 设置 `WHATSAPP_MODE=real` 后使用真实 WhatsApp 账号扫码、接收文字/图片并 unlink。
3. 设置 `EMAIL_MODE=resend`，提供真实 `RESEND_API_KEY` 和 verified-domain `EMAIL_FROM` 后确认真实收件箱投递。

mock/live model adapter、fake/real WhatsApp adapter、mock/Resend email adapter、共享契约、失败分支、隐私边界和被动接口均已由自动测试覆盖；这三项不影响本地完整产品链路。账号与邮件专项证据见 `docs/ACCOUNT_EMAIL_INTEGRATION_REPORT.md`。
