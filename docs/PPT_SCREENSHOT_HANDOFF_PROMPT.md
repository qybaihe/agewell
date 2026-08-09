# KakiSteps SG — PPT 截图资产交接提示词

把下面“可复制提示词”完整复制到负责 PPT 的任务中。

## 可复制提示词

你现在接手 KakiSteps SG 的 PPT 视觉整合。产品前端已经完成，本任务不要重新设计网站、不要重新截图，直接把现成 PNG 资产放入当前 PPT。

### 必须先读取

1. 截图资产根目录：`/Users/baihe/Documents/sg-age/docs/ppt-assets/kakisteps-ui`
2. 可视化画廊：`/Users/baihe/Documents/sg-age/docs/ppt-assets/kakisteps-ui/index.html`
3. 完整标题/路由/文件清单：`/Users/baihe/Documents/sg-age/docs/ppt-assets/kakisteps-ui/manifest.json`
4. 资产说明：`/Users/baihe/Documents/sg-age/docs/ppt-assets/kakisteps-ui/README.md`
5. 便携 ZIP：`/Users/baihe/Documents/sg-age/dist/ppt-assets/kakisteps-ui-ppt-assets.zip`
6. ZIP SHA-256：`4934edf7fbe141fff76d67b791dbda067552f57575bd1164a60d1c2b7a209198`

资产共 124 张 PNG：

- `mobile-390x844/`：62 张真实手机视口截图，优先放入手机框或并排流程图。
- `desktop-1440x900/`：62 张桌面视口截图，适合横向大图、产品总览和系统能力页。
- 全部使用固定 mock/fake 演示数据；二维码是合成码；不含真实账号、凭证或消息。

### 快速选图方案

| PPT 叙事              | 建议图片                                                                                                             |
| --------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 产品首页 / 打开即拍照 | `mobile-390x844/01-home.png`、`desktop-1440x900/01-home.png`                                                         |
| 三种输入方式          | `03-analyse-camera.png`、`04-analyse-upload.png`、`05-analyse-text.png`                                              |
| 分析完整链路          | `07-analyse-confirm.png`、`08-analyse-progress.png`、`11-result-high.png`、`12-result-high-actions.png`              |
| 风险分级              | `09-result-low.png`、`10-result-medium.png`、`11-result-high.png`、`13-result-uncertain.png`、`14-result-failed.png` |
| WhatsApp Guard        | `19-guard-qr-ready.png`、`25-guard-dashboard.png`、`29-guard-dashboard-reauth.png`                                   |
| 实时提醒              | `35-alerts-list.png`、`36-alert-detail.png`、`37-alert-detail-actions.png`                                           |
| 登录与记忆            | `55-home-signed-in.png`、`56-account-signed-in.png`                                                                  |
| 家庭邮箱 / Recipient  | `57-account-family-email.png`、`60-result-high-family-email-actions.png`、`62-alert-detail-family-email-actions.png` |
| 设置与隐私            | `39-settings-whatsapp.png`、`40-settings-data.png`、`41-settings-careful-actions.png`                                |
| 稳定性与恢复          | `48-error-image.png` 至 `54-error-not-found.png`                                                                     |

上表未写目录时，默认先从 `mobile-390x844/` 取同名文件；需要横向大图时改取 `desktop-1440x900/`。

### PPT 执行要求

1. 延续当前 PPT 的主题、字体、页码和母版，不重做整套 deck。
2. 手机截图保持 390:844 原比例，使用统一圆角手机框；不要拉伸。
3. 桌面截图保持 1440:900 原比例，可做全宽主视觉或右侧产品画面。
4. 一页最多使用 1 张桌面图或 3 张手机图；流程页可用 4 张等宽手机图。
5. 截图周围留足白边；标题和结论写在 PPT 画布上，不覆盖产品内的重要文字与按钮。
6. 中文 PPT 使用 `manifest.json` 的中文 `title` 作为图注；产品截图本身保持英文原样。
7. 需要局部功能时优先使用已经单独截好的 `*-actions`、`settings-*`、`account-family-email` 图片，不从长图里二次裁切。
8. 不把 Demo 二维码描述成真实 WhatsApp 凭据，不把 mock 发件描述成真实外部投递验证。
9. 完成后逐页检查图片清晰度、裁切、对齐和比例，并在交付说明中列出“幻灯片页码 → 使用的 PNG 文件”。

### 推荐的 8 页产品段落

1. **打开即用**：首页桌面图 + 手机首页。
2. **拍照优先**：拍照、上传、文字三个入口。
3. **一次分析**：确认 → 进度 → 高风险结论 → 安全操作。
4. **风险不会伪装成安全**：low / medium / high / uncertain / not analysed。
5. **严格被动 WhatsApp Guard**：扫码、监听、重连。
6. **实时提醒与可信联系人**：提醒列表、详情、联系人。
7. **登录记忆与家庭协助**：登录后首页、家庭邮箱、主动发件。
8. **隐私与可恢复性**：数据设置、谨慎操作、错误恢复状态。

执行完成后，保存更新后的 PPT，并输出最终文件绝对路径、页数、使用过的截图清单和视觉检查结果。
