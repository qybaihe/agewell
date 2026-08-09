# KakiSteps SG 源码提交包说明

## 交付目标

提交一个可复现、可校验、无本地敏感状态的完整源码 ZIP。正式运行只选择：

- `MODEL_MODE=live`
- `WHATSAPP_MODE=real`
- `EMAIL_MODE=resend`
- `ENABLE_DEMO_CONTROLS=false`

测试代码保留确定性替身，用于 CI 覆盖外部失败与状态机分支；production config 会拒绝这些模式，正式 Web/API 也不暴露 Demo 入口。

## 一键验证与打包

```bash
cd /Users/baihe/Documents/sg-age
pnpm install --frozen-lockfile
pnpm verify:submission
pnpm package:submission
```

输出位于：

```text
/Users/baihe/Documents/sg-age/dist/submission/
```

目录包含：

- `KakiSteps-SG-v1.0.0-source-COMMIT.zip`
- 同名 `.sha256`
- `LATEST_SUBMISSION.json`
- `production-profile-verification.json`

ZIP 根目录额外包含：

- `SUBMISSION_PACKAGE_MANIFEST.json`
- `PRODUCTION_PROFILE_VERIFICATION.json`
- `SOURCE_FILE_SHA256SUMS.txt`

## 包含范围

- React / Vite Web 与 PWA
- Fastify / SQLite / WebSocket API
- 真实 OpenAI-compatible text/vision adapter
- 真实 Baileys Linked Devices adapter
- 真实 Resend email adapter
- 共享 Zod contracts
- 自动化测试、Playwright、CI
- Dockerfile、production Compose、环境变量模板
- WorkBuddy Skill、产品文档、PPT 和 UI 截图资产
- lockfile 与第三方许可证声明

## 自动排除

- `.git`
- `.env` 与真实 secret
- `node_modules`
- SQLite / WAL / SHM
- WhatsApp auth state 与 QR
- 浏览器 cookie、API key、原始消息或图片
- 日志、缓存、Playwright 临时结果
- 本机未纳入 Git 的文件

## 部署还原

```bash
unzip KakiSteps-SG-v1.0.0-source-COMMIT.zip
cd kakisteps-sg
corepack enable
pnpm install --frozen-lockfile
cp .env.example .env
# 替换全部 REPLACE_* 值并配置公开 HTTPS 域名
docker compose up -d --build
```

启动后 `/health` 应显示 model mode `live`、email mode `resend`、demo controls `false`。WhatsApp 初始为 idle，用户在 Guard setup 中扫描真实 Linked Devices QR 后进入 ready。
