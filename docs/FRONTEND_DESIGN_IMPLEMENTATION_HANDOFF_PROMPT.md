# KakiSteps SG — 前端设计稿落地与优化交接提示词

> 用途：把本文中“前端优化线程完整提示词”之后的内容复制到专门负责前端的开发任务中。另一个任务正在依据 `CONTINUATION_HANDOFF_PROMPT.md` 完成全项目，本任务只接管 React Web 的设计还原、交互接线、响应式、可访问性和前端验证。

---

## 设计包审计结果

设计包：`/Users/baihe/Downloads/agewell.zip`
SHA-256：`e326aaab6f39aec2410549ecd981580c554d5b6073a60dedabdb5683353e880e`
压缩包大小：86,668 bytes
内容：48 个 HTML 页面、2 个 CSS 文件、1 个共享 JS、设计 manifest、交接说明和设计评分。

设计稿实际产品名已经是 **KakiSteps SG**，不是另一套无关产品，因此可以直接作为当前项目的前端视觉与交互来源。

### 设计稿中的权威文件

按以下优先级解释设计：

1. `DESIGN-HANDOFF.md`：实现与视觉保真原则。
2. `DESIGN-MANIFEST.json`：页面、状态、交互和响应式视口矩阵。
3. `css/tokens.css`：不可随意替换的设计 tokens。
4. `css/app.css`：布局、组件、断点、状态和动效的像素级依据。
5. 每个 HTML 文件：该页面的结构、层级、文案和控件。
6. `js/app.js`：语言切换、朗读、筛选、字符计数、号码预览、确认层和 QR 倒计时等原型交互。
7. `critique.json`：设计质量目标，当前综合评分 4/5；清晰度与品牌一致性是最强项，不应在 React 化后退化。

### 生产页面与原型页面

- 48 个 HTML 中，`index.html` 是原型总目录，`ia.html` 是信息架构图；两者不是生产用户页面。
- 其余 46 个页面/状态都需要在 React 产品中得到真实覆盖。
- `home.html` 才是生产首页，应映射为 `/`。
- 不存在独立 landing page，也不存在 OS Widget；不要自行增加。

### 设计语言摘要

- 白底、黑色正文、浅灰 surface、灰色次要文案、灰色边框、紫色强调。
- 只使用设计包注册的七种颜色，不自行加入红、绿、黄风险色、渐变或暖色背景。
- 风险依靠形状、边框、字重、图标和文字共同表达，不只依赖颜色。
- Inter 作为 display/body；monospace 只用于 eyebrow、倒计时和 metadata。
- 8px 基线网格、8px 卡片圆角、pill 按钮、1px 常规边框、3px 强调边框。
- 最小触控区域 48px。
- 手机默认大字号；桌面只是同一产品的扩展布局，不是另一套界面。
- 无装饰性阴影、无玻璃态、无大面积渐变、无通用后台模板风格。
- 紫色 `#653aff` 只用于主动作、focus、medium risk 与少量实时状态。

---

## 给正在工作的主开发任务的同步消息

将下面这段短消息同步给主开发任务，可减少并发冲突：

```text
前端设计还原已交给独立任务，视觉来源是 /Users/baihe/Downloads/agewell.zip。
请主任务继续负责 API、domain、Baileys、模型、Docker 和全局验收；如果 apps/web 尚未开始，先不要建立另一套视觉系统。
前端任务会只在 apps/web、前端测试、前端设计文档和必要的 root 配置中工作，并把 API contract 缺口写到 docs/FRONTEND_API_GAPS.md。
请勿覆盖前端任务正在修改的 tokens、styles、components 和 routes。
```

---

# 前端优化线程完整提示词

你现在负责 `/Users/baihe/Documents/sg-age` 中 **KakiSteps SG** 的前端设计还原与体验优化。

另一个开发任务正在依据：

`/Users/baihe/Documents/sg-age/docs/CONTINUATION_HANDOFF_PROMPT.md`

继续完成 backend、Baileys、模型、Docker 和全局验收。本任务不要重做后端，也不要建立第二套独立项目。你的唯一目标是将 React Web 完整还原为 `agewell.zip` 的设计，同时接入当前真实 REST、WebSocket、domain contracts 和 mock/fake 演示链路。

不要只输出分析、组件清单或静态页面。请直接检查现有实现、编辑前端文件、运行浏览器验证并持续修复到前端验收标准通过。

## 一、并发工作规则

开始每一轮修改前先执行：

```bash
cd /Users/baihe/Documents/sg-age
git status --short
git diff -- apps/web package.json pnpm-lock.yaml playwright.config.ts
```

严格遵守：

1. 不执行 `git reset --hard`、`git clean`、回退整个工作树或删除其他任务的未提交改动。
2. 不覆盖另一个任务正在修改的 backend、database、Baileys、model provider 或 domain 文件。
3. 前端主要写入范围：

   ```text
   apps/web/
   e2e/ 中的前端与视觉测试
   docs/FRONTEND_*.md
   design/reference/agewell/（设计源文件副本）
   output/playwright/frontend-fidelity/（临时视觉证据）
   ```

4. root `package.json`、lockfile、Playwright 配置如需修改，要先读取当前最新版本并做最小增量修改，不能用旧副本覆盖。
5. 如果 `apps/web` 已由主任务创建，直接在其上还原设计，不新建 `apps/web-v2`、`frontend-new` 等平行应用。
6. 如果发现 API 不支持设计中的真实操作，不用假成功按钮或只改本地状态掩盖问题；将缺口写入：

   `/Users/baihe/Documents/sg-age/docs/FRONTEND_API_GAPS.md`

   每项记录当前 endpoint、需要的行为、建议最小 contract 和被阻塞的页面。只有确属前端接线所需且不会与主任务冲突时，才做小型 additive contract change。

7. 不对整个仓库执行全局 format，以免改写另一个任务的文件。

## 二、读取顺序

先完整读取当前最新版本：

1. `/Users/baihe/Documents/sg-age/docs/PRODUCT_PLAN.md`
2. `/Users/baihe/Documents/sg-age/docs/IMPLEMENTATION_BLUEPRINT.md`
3. `/Users/baihe/Documents/sg-age/docs/DESIGN_FUNCTION_HANDOFF_PROMPT.md`
4. `/Users/baihe/Documents/sg-age/docs/CONTINUATION_HANDOFF_PROMPT.md`
5. `/Users/baihe/Documents/sg-age/packages/domain/src/`
6. `/Users/baihe/Documents/sg-age/apps/api/src/app.ts`
7. 当前 `/Users/baihe/Documents/sg-age/apps/web/`，如果已经存在。

然后安全检查并解压设计包：

```text
/Users/baihe/Downloads/agewell.zip
SHA-256: e326aaab6f39aec2410549ecd981580c554d5b6073a60dedabdb5683353e880e
```

解压到：

```text
/Users/baihe/Documents/sg-age/design/reference/agewell/
```

解压前验证不存在绝对路径和 `..` 路径穿越。不要直接把静态 HTML 当作生产 Web 发布，也不要把设计原型 JS 直接注入 React。

解压后依次读取：

1. `DESIGN-HANDOFF.md`
2. `DESIGN-MANIFEST.json`
3. `css/tokens.css`
4. `css/app.css`
5. `home.html`
6. `ia.html`
7. `js/app.js`
8. 其余每个页面 HTML。

在编码前写一份简短映射到：

`/Users/baihe/Documents/sg-age/docs/FRONTEND_DESIGN_MAPPING.md`

它应列出设计文件、React route、React component/state、真实 API 数据源和测试用例。完成映射后继续编码，不要停下来等待确认。

## 三、发生冲突时的权威顺序

1. 数据安全、隐私、被动 WhatsApp 边界：以项目 blueprint、domain 和 backend contract 为准。
2. 页面功能和状态覆盖：以 `DESIGN_FUNCTION_HANDOFF_PROMPT.md` 为准。
3. 视觉、空间、响应式、组件形态和可见交互：以 `agewell.zip` 为准。
4. 静态示例数据只用于 mock/demo；生产页面必须使用真实 API 数据。
5. 静态原型中明显用于展示“所有变体”的内容，要改成按真实状态条件显示，不能把所有错误同时展示给用户。

具体示例：

- `contacts-add.html` 中“Every way this form can push back”用于展示验证状态；生产表单只显示当前触发的错误。
- `qr-failed.html` 中列出的四类原因要根据实际 failure 显示对应原因，不能默认全部出现。
- `result-failed.html` 的多种失败原因要由真实 `not_analyzed.reason` 映射。
- `error-image.html` 只显示当前图片失败原因；可保留简短的重新拍摄建议。
- `index.html`、`ia.html`、`Screen map`、`Prototype index` 和设计过程说明不进入生产导航。
- `data-od-id` 可以在还原阶段保留作为视觉映射标识，但不是用户可见内容。

## 四、视觉系统必须精确落地

不要用 Tailwind 默认主题或通用组件库外观近似。先把设计 token 固定下来，再写组件。

### 4.1 颜色

精确使用：

```css
--bg: #ffffff;
--surface: #f5f5f5;
--fg: #000000;
--muted: #8c8c8c;
--border: #dbdbdb;
--accent: #653aff;
--accent-secondary: #5229e6;
```

要求：

- 不添加设计包之外的常规 UI 色。
- High risk 使用黑底白字与强命令文案。
- Medium risk 使用紫色 2px outline。
- Low risk 使用白底黑字、灰色 1px border。
- Uncertain 使用浅灰 surface、灰色 dashed border。
- Failed 使用浅灰 surface、灰色实线和明确“Not analysed”。
- 不使用红色等同 high、黄色等同 medium、绿色等同 low。
- 不使用渐变、玻璃态、彩色大面积 banner 或默认成功绿色。

### 4.2 字体与字号

```css
--font-display: 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif;
--font-body: 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif;
--font-mono: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;

--fs-hero: clamp(2rem, 5.4vw, 3.25rem);
--fs-display: clamp(1.6rem, 4.2vw, 2.25rem);
--fs-title: clamp(1.3rem, 3.2vw, 1.6rem);
--fs-lead: 1.25rem;
--fs-body: 1.125rem;
--fs-ui: 1rem;
--fs-caption: 0.875rem;
--lh-tight: 1.18;
--lh-body: 1.55;
```

- 将 Inter 本地打包或使用可靠本地依赖，不依赖评审现场一定能访问第三方字体 CDN。
- Heading 700、紧凑行高；正文保持大字号和宽松行高。
- Eyebrow 为 uppercase monospace、0.14em letter spacing、muted。
- 中英文都要在 360px 宽度下检查换行，不使用固定高度截断标题。

### 4.3 空间、边框和容器

```css
--radius: 8px;
--radius-pill: 999px;
--bw: 1px;
--bw-strong: 3px;
--s1: 8px;
--s2: 16px;
--s3: 24px;
--s4: 32px;
--s5: 40px;
--s6: 48px;
--s7: 64px;
--s8: 96px;
--maxw: 1120px;
--maxw-reading: 680px;
--tap: 48px;
```

- Card 使用 8px radius、1px `--border`、24px padding。
- Primary/secondary buttons 是 pill，不改为小圆角矩形。
- 不自行增加 card shadow；设计主要依靠边框、留白和 section separator。
- `container` 最大 1120px；阅读页默认 680px，桌面可扩展到 760px。
- Topbar sticky、64px 最小高度、1px bottom border。
- Section 默认上下 48px；≥1024px 为 64px；相邻 section 有 1px separator。

### 4.4 响应式断点

- Mobile-first。
- `<720px`：主导航隐藏，单栏，按钮通常 full width。
- `720px–1023px`：可出现双栏 grid，主导航显示，按钮行可横排。
- `≥1024px`：section 扩大；home/dashboard 使用双栏；result 使用 `1.5fr 1fr`。
- 不做“手机页面一套、桌面页面另一套”的重复业务逻辑。
- 允许使用 container query 改善组件，但最终视觉不得偏离设计包。

必须验证下列全部视口无横向滚动：

```text
360×800
390×844
430×932
600×960
820×1180
1024×768
1366×768
1440×900
1920×1080
```

## 五、建立可复用的 React 组件系统

不要把 46 个页面复制成 46 份独立 JSX。按设计 CSS 抽取组件，同时保持页面几何一致。

至少建立：

```text
AppShell
TopBar
BrandMark
PrimaryNav
LanguageToggle
PageSection
Container / ReadingContainer
BackLink
Eyebrow
Button variants
Card / ActionCard
ChoiceCard
Chip / FilterChip
RiskBadge
ConnectionStatusBadge
Notice / AlertNotice
InfoList
ProgressSteps
Checklist
Field / TextInput / TextArea / CharacterCount
ConsentCard
Switch
RadioCardGroup
AlertList / AlertRow
QrFrame / QrCountdown
Spinner / ProgressBar / PulseDot
ReadAloudBar
ResultHero
AnswerBlock
EvidenceList
SafeActionPanel
ConfirmSheet
EmptyState
PageFooter
SystemStatePage
```

要求：

- Props 使用 shared domain types 或明确的局部 view model，不使用 `any`。
- 不在 component body 内定义新 component。
- 不把 API fetch、WebSocket 和视觉 component 混在同一个超大文件。
- 用 TanStack Query 管理 REST server state；WebSocket 只负责增量事件并更新/invalidate query cache。
- 不复制 backend/domain schema；response 继续使用 `@kakisteps/domain` Zod parse。
- 大型/低频能力按 route lazy-load，避免首屏 bundle 包含所有页面。
- 保留清晰 focus-visible、disabled、loading、pressed、hover、empty、error 和 success 状态。

## 六、设计文件到生产路由的完整映射

### 6.1 首页

| 设计文件     | React 路由/状态  |
| ------------ | ---------------- |
| `home.html`  | `/`              |
| `index.html` | 原型目录，不发布 |
| `ia.html`    | 设计文档，不发布 |

首页必须使用真实 session/account/alert 数据决定 Guard status 和 Recent alerts，不能永远显示设计样本。

### 6.2 Manual Analysis

建议使用 nested routes；也可以使用同等可回退的显式 state machine，但浏览器后退必须正确：

| 设计文件                | React 路由/状态                                       |
| ----------------------- | ----------------------------------------------------- |
| `analyze-choose.html`   | `/analyse` 或 `/analyse/choose`                       |
| `analyze-camera.html`   | `/analyse/camera`                                     |
| `analyze-upload.html`   | `/analyse/upload`                                     |
| `analyze-text.html`     | `/analyse/text`                                       |
| `analyze-demo.html`     | `/analyse/demo`                                       |
| `analyze-confirm.html`  | `/analyse/confirm`                                    |
| `analyze-progress.html` | `/analyse/progress`                                   |
| `result-low.html`       | `/analyse/result` + `status=ok,risk=low`              |
| `result-medium.html`    | `/analyse/result` + `status=ok,risk=medium`           |
| `result-high.html`      | `/analyse/result` + `status=ok,risk=high`             |
| `result-uncertain.html` | `/analyse/result` + low confidence / unreadable input |
| `result-failed.html`    | `/analyse/result` + `status=not_analyzed`             |

必须把真实 `ActionAnalysisResult` 映射到设计结果结构：

- risk badge；
- imperative headline；
- simple summary；
- “What is this?”；
- “What to do now”；
- deadline/location/details；
- evidence；
- read-aloud；
- safe actions；
- re-analyse/home。

### 6.3 Guard setup 与 QR

| 设计文件              | React 路由/状态                  |
| --------------------- | -------------------------------- |
| `guard-overview.html` | `/guard/setup` 未连接概览        |
| `guard-how.html`      | `/guard/setup/how`               |
| `guard-consent.html`  | `/guard/setup/consent`           |
| `guard-name.html`     | `/guard/setup/name`              |
| `qr-preparing.html`   | `/guard/setup/qr` + initializing |
| `qr-ready.html`       | `/guard/setup/qr` + qr           |
| `qr-expired.html`     | `/guard/setup/qr` + expired      |
| `qr-connecting.html`  | `/guard/setup/qr` + connecting   |
| `qr-success.html`     | `/guard/setup/success`           |
| `qr-failed.html`      | `/guard/setup/qr` + failure      |

QR 页面使用 WebSocket 返回的真实 `dataUrl` 与 `expiresAt`：

- QR 只存在 React memory，不写 localStorage、sessionStorage、IndexedDB、日志或截图产物。
- countdown 从服务端 `expiresAt` 计算，不使用固定 58 秒。
- ready/expired/replacement 时及时清除旧 QR。
- scan 后自动进入 connecting，不让用户点击伪造“已扫码”。
- fake mode 可以通过明确标注的 Demo 操作调用 simulate-scan；real mode 不显示该控制。

### 6.4 Guard dashboard

| 设计文件                            | React 路由/状态             |
| ----------------------------------- | --------------------------- |
| `guard-dashboard.html`              | `/guard` + ready/monitoring |
| `guard-dashboard-paused.html`       | `/guard` + paused           |
| `guard-dashboard-reconnecting.html` | `/guard` + reconnecting     |
| `guard-dashboard-disconnected.html` | `/guard` + disconnected     |
| `guard-dashboard-reauth.html`       | `/guard` + auth_failure     |

这些不是硬编码页面链接，而是同一个 dashboard 根据 REST 恢复状态和 WebSocket 增量状态渲染。

### 6.5 Alerts

| 设计文件            | React 路由/状态        |
| ------------------- | ---------------------- |
| `alerts.html`       | `/guard/alerts` 有数据 |
| `alerts-empty.html` | `/guard/alerts` 空数据 |
| `alert-detail.html` | `/guard/alerts/:id`    |

Alert filters、Load older、dismiss、false alarm、read-aloud 和 family share 都要真实工作。设计样本姓名、号码、日期和消息只能在 demo fixtures 中出现。

### 6.6 Trusted Contacts

| 设计文件               | React 路由/状态                     |
| ---------------------- | ----------------------------------- |
| `contacts.html`        | `/settings/trusted-contacts` 有数据 |
| `contacts-empty.html`  | `/settings/trusted-contacts` 空数据 |
| `contacts-add.html`    | `/settings/trusted-contacts/add`    |
| `contacts-delete.html` | 删除 confirmation route/sheet       |

号码预览和验证使用 backend 最新规则。不要只在 UI 假格式化；保存成功后重新读取服务端数据。

### 6.7 Settings 与破坏性操作

| 设计文件                     | React 路由/状态          |
| ---------------------------- | ------------------------ |
| `settings.html`              | `/settings`              |
| `settings-clear-alerts.html` | `/settings/clear-alerts` |
| `settings-disconnect.html`   | `/settings/disconnect`   |
| `settings-erase.html`        | `/settings/erase`        |

断开页必须保留“保留告警 / 同时清除告警”的显式选择。如果当前 API 只支持断开并自动清空告警，将其记录为 frontend API gap，并与主任务对齐，不能让 UI 承诺“保留”却实际删除。

### 6.8 System states

| 设计文件                  | React 路由/状态             |
| ------------------------- | --------------------------- |
| `error-image.html`        | 图片验证错误 component/page |
| `error-model-down.html`   | provider unavailable        |
| `error-offline.html`      | browser offline             |
| `error-rate-limit.html`   | HTTP 429                    |
| `error-reconnecting.html` | WebSocket/API reconnecting  |
| `error-session.html`      | owner session expired       |
| `404.html`                | React Router wildcard       |

不要声称离线时能读取浏览器未缓存的数据。若产品没有经过隐私评审的 alert persistence，不要为了匹配静态 copy 把敏感 alert 写进 localStorage；调整为真实可用的内存/query-cache行为，并在 mapping 文档记录。

## 七、把原型交互改造成真实产品交互

### 7.1 Language

- Topbar 保留 EN / 中文 pill toggle。
- 使用产品值 `en` / `zh-CN`，不是原型里的 `zh`。
- 调用 session settings API 持久化。
- 所有可见 UI 文案进入 typed i18n dictionary，不在几十个 component 中散落字符串。
- 英文文案以设计稿为基础；补齐完整、自然、老人易懂的简体中文。
- AI 请求语言与 UI 当前语言保持一致。

### 7.2 Read aloud

- 使用真实 `speechSynthesis`。
- 支持播放、暂停/继续、停止、页面卸载清理和语言 voice 选择。
- label 与 `aria-pressed` 随状态更新。
- 自动朗读设置服从 session settings；用户仍可手动播放。
- 无 voice 或浏览器不支持时显示平静、可操作的 fallback，不报技术堆栈。

### 7.3 Manual composer

- 字符计数实时更新。
- 空内容、过短、过长分别给出明确提示。
- Clear text 后重新聚焦。
- 图片选择后显示真实预览、文件名/大小、重新选择和取消。
- camera/upload 失败映射到当前真实原因。
- Confirm 页面只用于首次云端分析授权，必须展示实际待发送内容；授权保存后，后续输入直接进入 Progress。
- Progress cancellation 使用 AbortController；点击取消后直接中止，且不渲染迟到的结果。

### 7.4 Filters

- Alert chips 使用 URL search params 或稳定 component state。
- 筛选不能丢失分页数据或实时新告警。
- 新 WebSocket alert 到达时，当前筛选不匹配则更新计数但不强制打断用户。

### 7.5 Review pages 与必要授权

- 手机为 bottom sheet；≥720px 居中 dialog。
- 有 `role=dialog`、`aria-modal`、标题关联、focus trap、Esc 关闭和关闭后 focus restore。
- clear alerts、disconnect 和 delete contact 在单一 review page 核对影响后直接执行。
- erase 保留一次不可撤销 acknowledgement；cancel analysis 直接中止，不再追加弹窗。
- mutation 进行中锁定按钮防止重复提交，成功/失败都给出真实结果。

### 7.6 Safe actions

- Calendar 使用真实 `.ics` 下载。
- Family share 优先 Web Share API，fallback 为复制或用户主动打开 `wa.me`。
- ScamShield 1799 使用 `tel:1799`。
- 官方站点按钮只接受 API 已 allowlist 的 URL。
- 后端永远不自动发送 WhatsApp 或自动联系家人。

## 八、真实数据接线规则

前端不得维护另一套假接口。至少建立：

```text
src/lib/api-client.ts
src/lib/query-client.ts
src/lib/realtime.ts
src/hooks/use-owner-session.ts
src/hooks/use-realtime.ts
src/hooks/use-speech.ts
src/features/analyse/
src/features/guard/
src/features/alerts/
src/features/contacts/
src/features/settings/
src/components/ui/
src/styles/tokens.css
src/styles/app.css
src/i18n/
```

要求：

- 首次启动自动创建/恢复 owner session。
- 401 只执行一次受控 session recovery，不进入无限重试。
- 所有 REST response 用 shared Zod schema 解析。
- `whatsapp.qr`、`whatsapp.state`、`analysis.*`、`alert.created` 用 `RealtimeEventSchema` 解析。
- WebSocket reconnect 使用 bounded backoff，online 恢复时重新读取 session/account/alerts。
- Query keys 稳定、按 owner/account 隔离。
- 页面刷新从 REST 恢复持久状态，不能仅依赖上一次 WebSocket event。
- 不把 cookie、QR、raw image、完整消息或完整号码写入 console。
- Production UI 不出现 fake 控件；mock/fake demo 明确标注为 Demo。

## 九、可访问性与老人使用体验

必须保持设计中的 senior-friendly 特征：

- 最小 48px touch target。
- 正文默认 18–20px。
- 一屏一个主要任务。
- 高风险先给 imperative stop action，再解释原因。
- 所有风险和连接状态都有文字，不只靠色点。
- 所有 input 有可见 label、hint 和 error relationship。
- 结果、错误、连接变化和新告警使用适当 live region，但避免重复朗读整页。
- Keyboard 可以完成从首页到分析、Guard setup、告警处理和设置的全部流程。
- Focus 顺序与视觉顺序一致。
- `prefers-reduced-motion` 时 spinner/pulse/wave 的 motion 缩短或停止，但保留文字状态。
- QR 提供扫描步骤的文字说明。
- 中英文按钮不会在 360px 下被裁切。
- 不把关键操作只放在 hover 中。

## 十、视觉验证流程

不要凭肉眼看一两个页面就宣布完成。必须建立 reference 与 implementation 的同视口对比。

### 10.1 Reference screenshots

从解压后的静态 HTML 生成 reference screenshots。至少覆盖：

```text
home
analyze-choose
analyze-confirm
analyze-progress
result-low
result-medium
result-high
result-uncertain
result-failed
guard-overview
guard-consent
qr-ready
qr-expired
qr-success
guard-dashboard
guard-dashboard-paused
guard-dashboard-reconnecting
guard-dashboard-reauth
alerts
alert-detail
contacts-add
settings
error-image
error-offline
```

### 10.2 App screenshots

使用对应 mock/fake fixture 将 React app 放入同一状态，在相同 viewport 截图。证据放在：

```text
/Users/baihe/Documents/sg-age/output/playwright/frontend-fidelity/
```

至少比较 390×844 与 1440×900；核心 home/analyse/result/guard 页面再覆盖全部九个 viewport。

### 10.3 比较项目

- 页面 max width 与左右 gutter；
- topbar 高度、sticky 行为、nav 显示断点；
- heading 字号、字重、行高、换行；
- section 高度与 separator；
- card 尺寸、padding、边框、圆角；
- button 高度、pill、排列和 disabled；
- risk/status badge；
- result desktop `1.5fr 1fr`；
- QR 280px frame 与 countdown；
- bottom sheet/dialog；
- mobile 无横向 overflow；
- Chinese copy reflow；
- focus、hover、pressed、loading、empty、error 和 success。

动态数据可不同，但几何、层级和组件状态必须一致。每次重大调整后重新截图，不以“看起来差不多”作为验收。

## 十一、测试要求

### Component / integration

- Topbar/nav/language toggle；
- 所有 risk badge variants；
- button variants 与 disabled/loading；
- Manual choose/text/upload/confirm/progress/cancel/result；
- speech controls；
- Guard setup 全步骤；
- QR expiry 与 replacement；
- Dashboard 五种状态；
- alerts empty/list/filter/pagination/realtime insert；
- alert detail/dismiss/false alarm/share；
- contacts empty/add/validation/delete；
- settings save/voice/pause/disconnect/erase；
- offline/rate-limit/model/session/image/404；
- invalid REST/WS payload 被安全拒绝。

### Playwright

至少覆盖：

1. 手机与桌面首页。
2. 文字 manual flow 到五类结果中的可控 fixtures。
3. 图片选择、预览、确认、分析和图片失败。
4. consent → name → fake QR → fake scan → success → dashboard。
5. safe message 不报警；scam text/image 实时报警。
6. alerts filters、detail、dismiss、false alarm。
7. pause/resume、reconnecting、disconnected、reauth。
8. trusted contact validation 和单页 delete review。
9. clear alerts 单页执行、disconnect 默认保留提醒及 erase 单次不可撤销勾选。
10. EN/中文切换与刷新后的持久化。
11. keyboard navigation、visible focus、不可逆操作锁定。
12. 九个 viewport 的无横向 overflow。

### React 质量检查

- 无 effect 派生 state；能在 render 推导的值不另存 state。
- 避免 request waterfalls；独立请求并行。
- 稳定 query keys 与 event listeners。
- 低频 route 和重型能力 lazy load。
- 不将大张 base64 图片长期保存在全局 store。
- 无 `any`、无 duplicate schema、无 console 泄密。
- 组件不是单文件数千行。

## 十二、明确禁止的实现捷径

- 不把静态 HTML 放进 iframe。
- 不把 48 个 HTML 原样复制到 `public/` 作为最终页面。
- 不在 React 中通过 `dangerouslySetInnerHTML` 注入整页设计。
- 不保留 prototype index、IA map、Screen map、preview labels 或 Open Design chrome。
- 不使用默认 shadcn/MUI/Bootstrap 主题替代设计。
- 不增加蓝紫渐变、大圆角玻璃卡、emoji 图标、彩色风险卡或营销插画。
- 不用硬编码假 session、假 QR、假号码、假告警冒充后端接线完成。
- 不让按钮点击后只改前端 state，却没有真实 mutation。
- 不用 localStorage 保存 QR、raw image、alert transcript 或 WhatsApp auth。
- 不因后端正在修改而覆盖其文件。
- 不为通过截图测试隐藏溢出内容或缩小老人字号。

## 十三、完成顺序

1. 检查并发 Git 状态和当前 `apps/web`。
2. 安全解压并固定设计源文件。
3. 写 `FRONTEND_DESIGN_MAPPING.md`。
4. 落地 exact tokens、base CSS 与 AppShell。
5. 建立共享 components。
6. 还原 Home 与 Manual Analysis 全链路。
7. 还原五类结果与 safe actions。
8. 还原 Guard setup 与全部 QR 状态。
9. 还原 Guard dashboard 五种状态。
10. 还原 Alerts、Trusted Contacts 和 Settings。
11. 还原 destructive confirmations 与 system states。
12. 完成中英文、speech、responsive 和 accessibility。
13. 完成 component/integration tests。
14. 完成 Playwright functional 与 visual checks。
15. 修复所有前端 lint/typecheck/test/build/E2E 问题。
16. 写最终前端保真报告。

不要在组件骨架、只完成首页、只完成 mobile 或只复制 CSS 后停止。

## 十四、前端 Definition of Done

以下全部成立才算本任务完成：

1. `agewell.zip` 的 46 个生产页面/状态全部在 React 中有真实映射。
2. `index.html` 和 `ia.html` 没有进入生产导航。
3. 七色 palette、type scale、8px grid、radius、border、buttons、badges 与布局匹配设计。
4. 390px 与 1440px 的 reference/app 截图完成逐页比较，核心页通过九视口检查。
5. 所有视口无横向 overflow，且未缩小老人字号掩盖问题。
6. English 与简体中文均完整，不只是切换按钮状态。
7. Manual text/image/camera/demo/confirm/progress/result 使用真实 API 和 fixtures。
8. 五类结果与 `not_analyzed` 状态准确映射，失败绝不显示 safe。
9. Guard consent/QR/connecting/success/failure 和 dashboard 状态由真实 REST/WS 驱动。
10. Alerts、contacts、settings 和 destructive mutations 真实工作。
11. Speech、`.ics`、share、1799、allowlisted official URL 真实工作。
12. QR、raw image、敏感 alerts、cookie 和完整号码没有被不当持久化或记录。
13. Keyboard、focus、dialog、live regions 和 reduced motion 通过检查。
14. Frontend lint、typecheck、tests、build 与相关 Playwright tests 通过。
15. 没有 iframe、静态 HTML 替代、第二套 schema 或假按钮。
16. 与 backend 的剩余 contract 问题已在 `FRONTEND_API_GAPS.md` 清楚记录并尽量闭环。
17. 生成：

`/Users/baihe/Documents/sg-age/docs/FRONTEND_FIDELITY_REPORT.md`

## 十五、前端保真报告

`FRONTEND_FIDELITY_REPORT.md` 至少记录：

- 使用的设计包路径与 SHA-256；
- 设计文件到 route/state 的最终映射；
- 共享 token/component 清单；
- 46 个生产状态覆盖情况；
- API/WebSocket 接线情况；
- EN/中文覆盖；
- speech/calendar/share 状态；
- component test 与 Playwright 数量；
- 九个视口检查结果；
- reference/app screenshot 路径；
- accessibility 检查结果；
- 尚未解决的 API gaps 或与设计稿有意识的偏差及原因。

现在从读取当前 Git 状态、检查 `apps/web` 和安全解压 `agewell.zip` 开始。保持对正在运行的主开发任务友好，只接管前端范围，并将所有生产前端页面完整还原到这份设计稿。
