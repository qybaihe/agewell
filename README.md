# AgeWell — KakiSteps SG

AgeWell / KakiSteps SG 是一个面向新加坡老年人及其家人的 AI 日常安全助手。它希望把难懂的消息、截图或照片，转化成一个清楚、安全、可以立即执行的下一步。

> One message or photo. One clear and safe next step.

## 核心方向

- **手动分析**：输入文字、拍照或上传截图，识别通知、预约、药品标签及可疑消息。
- **WhatsApp Guard**：通过 Baileys Linked Devices 被动监听新收到的文字和图片，并对中高风险内容生成提醒。
- **老人友好操作**：简化输入步骤，支持中英文、朗读、日历提醒和家庭分享。
- **云端模型适配**：使用 provider-neutral 接口接入 OpenAI-compatible 云端多模态模型，同时保留无密钥可运行的 mock 模式。

## 当前状态

仓库目前处于早期开发阶段，已经包含：

- pnpm + TypeScript monorepo 基础配置；
- Fastify API、SQLite、匿名 owner session 和 WebSocket 基础实现；
- 共享 Zod 数据契约；
- mock / OpenAI-compatible 模型适配器；
- WhatsApp 消息过滤、风险判断、Baileys 与 fake adapter 基础代码；
- 单元测试、API 集成测试和完整产品规划文档。

React Web、完整端到端流程、Docker 打包和 WorkBuddy Skill 仍在继续开发。

## 项目结构

```text
apps/api                 Fastify + TypeScript API
packages/domain          REST、WebSocket、模型输出共享契约
packages/agent-core      Prompt、模型适配、风险与安全逻辑
packages/whatsapp-core   WhatsApp 消息标准化、过滤和上下文
packages/test-fixtures   可重复使用的演示与测试样本
docs/                    产品方案、技术蓝图和线程交接文档
```

## 本地准备

需要 Node.js 22+ 和 pnpm 9。

```bash
pnpm install
cp .env.example .env
pnpm typecheck
pnpm test
pnpm build
```

默认 `MODEL_MODE=mock`，不需要云端 API Key。真实 WhatsApp 或云端模型连接需要在本地 `.env` 中配置，`.env`、SQLite 数据和 Baileys 凭证均不会提交到 Git。

## 开发文档

建议按以下顺序阅读：

1. [`docs/PRODUCT_PLAN.md`](docs/PRODUCT_PLAN.md)
2. [`docs/WHATSGUARD_BAILEYS_ANALYSIS.md`](docs/WHATSGUARD_BAILEYS_ANALYSIS.md)
3. [`docs/IMPLEMENTATION_BLUEPRINT.md`](docs/IMPLEMENTATION_BLUEPRINT.md)
4. [`docs/NEW_THREAD_HANDOFF_PROMPT.md`](docs/NEW_THREAD_HANDOFF_PROMPT.md)
5. [`docs/DESIGN_FUNCTION_HANDOFF_PROMPT.md`](docs/DESIGN_FUNCTION_HANDOFF_PROMPT.md)

## 安全边界

WhatsApp 连接层保持严格被动：产品接口不提供发送、回复、表情反应、标记已读或自动转发能力。完整聊天、QR、API Key、Baileys 凭证和原始图片不应写入日志或 SQLite。

第三方来源及许可证见 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)。
