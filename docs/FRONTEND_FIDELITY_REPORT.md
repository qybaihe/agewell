# KakiSteps SG — Frontend fidelity report

**完成日期：** 2026-08-09
**前端工作区：** `/Users/baihe/Documents/sg-age/apps/web`
**设计包：** `/Users/baihe/Downloads/agewell.zip`
**SHA-256：** `e326aaab6f39aec2410549ecd981580c554d5b6073a60dedabdb5683353e880e`
**安全解压副本：** `/Users/baihe/Documents/sg-age/design/reference/agewell`

## 1. 结论

设计包除 `index.html`（原型目录）和 `ia.html`（信息架构文档）外的 **46 个生产页面/状态**，均已映射到同一个 React 19 应用；其上新增账号、登录、注册和家庭邮箱扩展页。应用没有 iframe、整页 HTML 注入、平行前端、前端假成功 mutation 或第二套 domain schema。REST server state 由 TanStack Query 管理，WebSocket 只传递经过共享 Zod schema 验证的增量事件。

视觉实现直接采用设计包的七色 palette、8px grid、reading/container 宽度、720/1024 断点、边框、圆角、pill 按钮和状态几何；当前移动精简轮次将正文收敛到 17px，并把 H1 相对展示稿缩小最多 6.4px，避免叙述和字号挤占首屏。Playwright 对 24 个关键状态在 390×844 与 1440×900 生成了 reference/app 成对截图，并对 Home、Analyse、Result、Guard 完成全部九个要求视口的截图与 overflow 检查。

## 2. 46 个生产状态覆盖

| 区域             |   数量 | React route / state            | 覆盖状态                                                                                          |
| ---------------- | -----: | ------------------------------ | ------------------------------------------------------------------------------------------------- |
| Home             |      1 | `/`                            | 统一拍照优先主页；session、Guard、alerts、账号与家庭邮箱状态来自真实 query                        |
| Manual Analysis  |     12 | `/analyse/*`                   | choose、camera、upload、text、demo、confirm、progress、low、medium、high、uncertain、not analysed |
| Guard setup / QR |     10 | `/guard/setup/*`               | overview、how、consent、name、preparing、ready、expired、connecting、success、failed              |
| Guard dashboard  |      5 | `/guard`                       | ready、paused、reconnecting、disconnected、auth failure                                           |
| Alerts           |      3 | `/guard/alerts/*`              | list、empty、detail                                                                               |
| Trusted Contacts |      4 | `/settings/trusted-contacts/*` | list、empty、add、delete confirmation                                                             |
| Settings         |      4 | `/settings/*`                  | settings、clear alerts、disconnect choice、erase                                                  |
| System states    |      7 | `/error/*` 与 wildcard         | image、model、offline、rate limit、reconnecting、session、404                                     |
| **总计**         | **46** |                                |                                                                                                   |

完整逐文件、route、component、API 和测试映射见 [`FRONTEND_DESIGN_MAPPING.md`](./FRONTEND_DESIGN_MAPPING.md)。`index.html`、`ia.html`、Screen map、Prototype index 和设计预览 chrome 均未进入生产 router 或导航。

## 3. 设计系统与共享组件

### Tokens

- 仅使用 `#ffffff`、`#f5f5f5`、`#000000`、`#8c8c8c`、`#dbdbdb`、`#653aff`、`#5229e6` 七色。
- Inter variable font 随前端依赖本地打包，不依赖 CDN。
- 8px baseline；8px card radius；1px 常规边框；3px 强边框；pill actions。
- `--maxw: 1120px`、`--maxw-reading: 680px`；mobile-first，720px/1024px 扩展。
- High/medium/low/uncertain/failed 均使用图形、边框、字重和文字，不只依赖颜色。
- 正文为 17px，标题使用收敛后的 responsive type scale；主要生产按钮最低触控高度为 48px；语言入口只在 Settings 中显示。

### Components

`AppShell`、`TopBar`、`BrandMark`、`PrimaryNav`、`MobileDock`、`PageSection`、`Container`、`BackLink`、`Button` variants、`Card`、`ActionCard`、`ChoiceCard`、`Chip`、`FilterChip`、`RiskBadge`、`StatusBadge`、`Notice`、`InfoList`、`ProgressSteps`、`Checklist`、表单 fields、`CharacterCount`、`ConsentCard`、`SwitchControl`、`RadioCardGroup`、`AlertList`、`AlertRow`、`QrFrame`、`QrCountdown`、`Spinner`、`ProgressBar`、`PulseDot`、`ReadAloudBar`、`ResultHero`、`AnswerBlock`、`EvidenceList`、`ConfirmSheet`、`EmptyState`、`PageFooter` 和 `SystemStatePage` 均为复用组件。

Analyse、Guard、Alerts、Contacts、Settings 和 System routes 使用 route-level lazy loading；首屏不打包全部页面逻辑。

## 4. REST、WebSocket 与真实交互

### Owner/session

- 首次加载先创建匿名 owner session，随后由 REST 恢复状态。
- 401 只执行一次受控 session recovery；不存在无限 retry。
- 语言与自动朗读设置通过 `PUT /api/v1/session/settings` 持久化。
- 所有 REST response 使用 `@kakisteps/domain` schema parse。

### Manual Analysis

- 文字有 empty、short、long、clear/refocus 和 4000 字符边界。
- 图片在发送前检查 MIME、空文件和后端一致的 5 MB 上限；显示实际 preview、文件名、大小和 replacement route。
- 只有 confirm 后才调用 `/analyse/text` 或 `/analyse/image`；语言与 UI 保持一致。
- Progress 使用 `AbortController`；取消后迟到 response 不进入结果页。
- 五类结果由真实 `AnalysisOutcome` 映射；`not_analyzed` 与 uncertain 永不显示成 safe。

### Guard / realtime

- account、pause/resume、link/unlink、alerts 和 contacts 刷新后均由 REST 恢复。
- `whatsapp.qr`、`whatsapp.state`、`analysis.*`、`alert.created`、`system.health` 由 `RealtimeEventSchema` 验证。
- WebSocket 使用 bounded backoff，并处理 browser online/offline；invalid JSON/schema event 被边界丢弃。
- QR 使用服务端 `dataUrl` 与 `expiresAt`，只存在 React memory；replacement、expiry、ready、disconnect/failure 会清除旧值。
- 刷新导致内存 QR 消失时，页面根据 REST `status=qr` 通过既有 connect contract 请求新码；unlink 后 setup 复用后端保存的 account label 与 Trusted Contacts，不伪造 rename。
- Fake scan/inject controls 只在 `/health.demoControls === true` 时显示，并明确标为 Demo。
- 新 alert 增量写入 owner/account 隔离的 query cache；当前 filter 不匹配时只更新新告警计数，不打断用户。

### Actions

- Read aloud 使用 `speechSynthesis`，支持 play、pause/resume、stop、voice/language 选择和 unmount cleanup。
- Calendar 生成并下载 RFC 5545 `.ics`。
- Share 优先 Web Share API，fallback 到 clipboard；取消分享不显示错误。
- ScamShield 使用 `tel:1799`；官方 URL 只渲染 shared result 中服务端已 allowlist 的值。
- 后端不会因前端 action 自动发送 WhatsApp、联系家人或点击原消息链接。

## 5. EN / 简体中文

- 所有静态生产 copy 及已知 Demo fixture label/description 位于 typed dictionary，产品值为 `en` / `zh-CN`；模型、用户输入和服务端动态内容保持 contract 原值。
- 语言只在 Settings 的 English/简体中文分段控件中切换；REST persistence、刷新恢复及 `<html lang>` 同步均经 Playwright 验证。
- 手机顶部只保留品牌，主导航统一放入 Home/Camera/Guard/Settings 四入口 bottom dock；Camera 以突出圆形图标直达 `/analyse/camera`，Account 作为 Settings 子层；统一主页在 320/390px 下无横向 overflow。
- 匿名与登录状态共用大型拍照操作作为唯一视觉主入口，上传和粘贴缩为两个次级按钮；主页不显示介绍性 Landing。
- 360×800 额外保存中文 Home 全页截图并检查无横向溢出。
- 标题不使用固定高度；中文按钮、状态和卡片可自然换行。

## 6. Visual evidence

证据根目录：

`/Users/baihe/Documents/sg-age/output/playwright/frontend-fidelity/`

| Evidence                       |   数量 | 路径                                               |
| ------------------------------ | -----: | -------------------------------------------------- |
| Reference screenshots          | 48 PNG | `reference/{390x844,1440x900}/`                    |
| React app screenshots          | 48 PNG | `app/{390x844,1440x900}/`                          |
| Core nine-viewport screenshots | 37 PNG | `core-viewports/`（4 页 × 9 视口 + 360 中文 Home） |
| Geometry records               |    133 | `metrics.json`                                     |
| Reference/app comparisons      |     48 | `metrics.json` 的 `comparisons`                    |
| 可浏览对照索引                 |      1 | `index.html`                                       |

24 个逐页对照状态为：home、analyze choose/confirm/progress、五类 result、guard overview/consent、QR ready/expired/success、dashboard ready/paused/reconnecting/reauth、alerts、alert detail、contacts add、settings、image error、offline。

自动几何检查结果：

- 133/133 页面记录无横向 overflow。
- 48/48 reference/app pair 的 topbar height delta 为 0。
- 48/48 pair 的首个 container width delta 为 0。
- 48/48 pair 的 H1 computed font-size delta 不超过 6.4px，为本轮明确的紧凑排版调整。
- 有 card 的 34/34 pair radius delta 为 0。
- 按钮差异主要来自生产端把设计稿 40/44px 小控件提升为最小 48px，以及真实条件控件与原型样本不同；字号只做有界收敛，触控尺寸与语义层级不变。

视觉截图中的 QR 是仅在 `VITE_ENABLE_DESIGN_STATES=true` 的 Playwright server 下使用的非秘密合成码；它避免把真实 Linked Devices 凭据写入证据。常规 build 默认关闭 design states，真实运行仍只渲染 owner WebSocket 事件中的短时 QR。

## 7. Viewport matrix

以下视口均对 Home、Analyse、High Result 和 linked Guard 运行 full-page screenshot、main visibility 和 `scrollWidth <= clientWidth`：

| Viewport  | Overflow |
| --------- | -------- |
| 360×800   | 0        |
| 390×844   | 0        |
| 430×932   | 0        |
| 600×960   | 0        |
| 820×1180  | 0        |
| 1024×768  | 0        |
| 1366×768  | 0        |
| 1440×900  | 0        |
| 1920×1080 | 0        |

720px 以下隐藏桌面主导航并显示固定 bottom dock；720px 起展开 top nav/grid 并隐藏 dock；1024px 起扩大 section，result 为 `1.5fr 1fr`。同一套 route/component 适配全部视口。

## 8. Accessibility

- Skip link 可键盘聚焦并把焦点送到 `#content`。
- 生产控件最小 48px touch target；正文保持 17px。
- 所有 input 有可见 label、hint/error relationship 和 `aria-invalid`。
- 风险、连接、loading、empty、error、success、new alert 均有文字与适当 live/status 语义。
- `ConfirmSheet` 在手机为 bottom sheet、桌面为 dialog；具备 `role=dialog`、`aria-modal`、title association、safe initial focus、focus trap、Esc close 和 focus restore。
- destructive mutation pending 时按钮锁定，success/error 都来自真实 mutation。
- `prefers-reduced-motion` 停止 spinner、pulse、wave 和 button spinner animation，但保留文字状态。
- Camera failure guidance 仅在用户主动打开帮助后显示，不在正常 camera state 虚报失败。

## 9. Tests and build

最终前端验证包括：

- **Vitest：** 11 files / 53 tests；覆盖 API recovery/schema、账号注册/家庭邮箱、invalid payload、realtime reconnect、offline/online、i18n、ICS/share、risk/status variants、forms/QR/progress、safe-focus dialog、Manual input、camera error semantics、五类结果、rate-limit route 和 route integration。
- **Playwright functional：** 20 个场景，mobile 与 desktop 双项目；覆盖 camera-first home/dock、Settings 语言持久化、standalone manifest/icons/service worker 静态缓存边界、manual text/image、五类 result、QR expiry/replacement/refresh、unlink 后 re-link、fake scan、safe/scam realtime、五种 dashboard state、filters/dismiss/false alarm、contacts、consent review、destructive operations、keyboard/dialog 和九视口。
- **Playwright visual：** 1 个 serial evidence workflow，在 desktop project 生成 133 张截图与 geometry comparison；mobile project 有意 skip 避免重复产物。
- **Build：** TypeScript strict check + Vite production build；Inter 本地 assets、route chunks 和无 source map production bundle。

| 最终命令         | Exit | 结果                                                                                             |
| ---------------- | ---: | ------------------------------------------------------------------------------------------------ |
| `pnpm lint`      |    0 | 全仓 ESLint 通过                                                                                 |
| `pnpm typecheck` |    0 | 6 个运行 workspace strict TypeScript 通过                                                        |
| `pnpm test`      |    0 | core 20 files / 115 tests；Web 11 files / 53 tests                                               |
| `pnpm build`     |    0 | 全 workspace build 通过；Web route chunks 与本地 Inter assets 生成成功                           |
| `pnpm test:e2e`  |    0 | 40 passed / 2 intentional skips；mobile/desktop 功能流、desktop visual evidence 和九视口矩阵通过 |

## 10. 有意识的设计偏差

1. **图片上限 5 MB：** 静态稿写 10 MB；当前 shared/backend contract 为 5 MB，前端以安全/服务端边界为准并同步 copy。
2. **触控高度：** 主要操作统一提升到至少 48px；语言切换收入 Settings 的两列 48px 分段控件，不再占用全局顶栏。
3. **原型 footer/nav：** Screen map、Prototype index 与设计过程入口仅保留在 reference，不发布。
4. **动态状态：** prototype 中同时展示的多种 validation/failure 变体，生产只显示当前原因；camera failure 也按需展开。
5. **Offline：** 不用 localStorage 缓存敏感 alert transcript；offline 页面只承诺重新联网后刷新。
6. **Progress：** 后端尚无 request-scoped progress event，因此四阶段为诚实的 indeterminate semantic steps，不伪造百分比。
7. **Demo UI：** fake controls 由 health capability 决定；生产截图与生产配置隐藏它们。
8. **Visual fixtures：** result/dashboard/expired QR 的确定性状态只在 Playwright 环境变量开启；常规 production build 不开放 query override。
9. **PWA 缓存：** 只缓存静态 SPA 外壳、hashed assets 和 app icons；`/api/*`、`/health`、用户上传和会话内容不进入 Cache Storage。

## 11. Non-blocking future contract extensions

当前 Definition of Done 的全部功能已经闭环。可选的未来 contract 扩展记录在 [`FRONTEND_API_GAPS.md`](./FRONTEND_API_GAPS.md)：server-side analysis cancel、独立 seen lifecycle、unlink+purge 原子操作、consent withdrawal、结构化 QR failure reason 和 request-scoped progress。它们不属于当前权威产品能力，前端也没有为这些操作显示本地假成功。

Contacts response 已只返回 `maskedNumber`，`/health` 已稳定返回 `demoControls`；这两项在实现期间闭环。
