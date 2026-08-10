# kaki.classby.cn 生产部署记录

## 部署结论

KakiSteps SG 已于 2026-08-09 首次部署到 `42.194.219.172`，并于 2026-08-10 完成确认流程精简更新。公开地址为：

- 官网：<https://kaki.classby.cn>
- 健康检查：<https://kaki.classby.cn/health>
- Git 分支：`draft`
- 当前部署 commit：`71a8df6b08ebcfa8088d5b50a1304f3eb2a7d1cc`

生产环境没有启用模型、WhatsApp 或邮件 Mock。模型使用 live provider，WhatsApp 使用 real Baileys adapter，Demo controls 关闭。由于当前没有提供 Resend 凭据，家庭邮件处于明确的 `disabled` 状态，不会用 Mock 假装投递。

本次 UX 更新保留现有 SQLite 与 Baileys `/data` volume，主要变化为：云端 consent 只询问一次；后续手动检查直接分析；取消分析直接中止；联系人删除、清空提醒和断开连接不再叠加第二个弹窗；断开默认保留提醒；erase 保留一次不可撤销勾选；已有 idle WhatsApp account 直接进入重连流程。

## 服务器拓扑

```text
Internet
  -> kaki.classby.cn:443
  -> Nginx + Let's Encrypt
  -> 127.0.0.1:8830
  -> Docker: kakisteps-kakisteps-1:3000
  -> React SPA + Fastify + WebSocket + SQLite + Baileys
```

关键路径：

| 项目                    | 路径或名称                                          |
| ----------------------- | --------------------------------------------------- |
| 应用目录                | `/opt/kakisteps`                                    |
| 非敏感部署版本标记      | `/opt/kakisteps/.deployed-commit`                   |
| 生产环境变量            | `/opt/kakisteps/.env`，权限 `0600`                  |
| Nginx 配置              | `/etc/nginx/sites-available/kaki.classby.cn`        |
| Nginx 仓库模板          | `deploy/nginx/kaki.classby.cn.conf`                 |
| SQLite / Baileys 持久化 | Docker volume `kakisteps_kakisteps-data` 的 `/data` |
| 容器重启策略            | `unless-stopped`                                    |

应用端口只绑定到服务器 loopback：`127.0.0.1:8830 -> container:3000`，不会直接暴露 Node 端口。

## 生产配置

### 模型

模型端点通过 OpenAI-compatible provider 接入；API Key 只存在服务器 `0600` 的 `.env` 中，没有进入 Git、镜像、日志或本文档。

| 用途             | 配置                                                |
| ---------------- | --------------------------------------------------- |
| Provider         | `openai-compatible`                                 |
| Base URL         | `https://sub2api.classby.cn/codebuddy/v1`           |
| 文字模型         | `deepseek-v4-flash`                                 |
| 视觉模型         | `minimax-m3`                                        |
| JSON schema      | 关闭；继续使用 JSON 提取、Zod 校验和最多一次 repair |
| Provider timeout | 60 秒                                               |

模型列表和实测结果：

- `deepseek-v4-flash`：文字请求成功。
- `minimax-m3`：PNG 视觉识别成功。
- `glm-5v-turbo`：探测时也能识图，但本次生产没有选择它。
- `glm-4.6v`：端点返回 model service unavailable，因此未使用。

### WhatsApp

服务器直连 WhatsApp 域名会超时。生产 Baileys adapter 已新增可选 `WHATSAPP_PROXY_URL`，并连接服务器现有的新加坡代理出口。代理地址属于服务器内部网络，不公开暴露。

已通过真实线上 WebSocket 收到 `whatsapp.qr` 事件，说明以下链路已经连通：

```text
Browser WSS -> Nginx -> Fastify realtime -> Baileys -> private SG proxy -> WhatsApp
```

QR 内容未打印、未写日志、未写 SQLite；冒烟账号及 auth state 已在验证后删除。真人扫码、真实收取文字/图片和最终 unlink 仍需使用实际 WhatsApp 账号完成。

### 家庭邮件

当前状态：

```dotenv
EMAIL_MODE=disabled
```

这是明确的不可用状态：发送接口返回 `503 email_unavailable`，不会生成假的成功记录。拿到 Resend 凭据和已验证发件域名后，在 `/opt/kakisteps/.env` 设置：

```dotenv
EMAIL_MODE=resend
RESEND_API_KEY=REPLACE_WITH_REAL_VALUE
EMAIL_FROM=KakiSteps SG <alerts@VERIFIED_DOMAIN>
EMAIL_REPLY_TO=support@VERIFIED_DOMAIN
```

然后执行：

```bash
cd /opt/kakisteps
sudo docker compose --env-file .env up -d --force-recreate
curl -fsS https://kaki.classby.cn/health
```

## HTTPS 与 Nginx

- Let's Encrypt ECDSA 证书域名：`kaki.classby.cn`
- 当前有效期：2026-08-09 至 2026-11-07
- `certbot.timer`：`enabled` 且 `active`
- 续期 dry-run：成功
- HTTP：301 跳转 HTTPS
- HTTPS：HTTP/2
- HSTS：`max-age=31536000`
- 上传限制：8 MiB
- WebSocket Upgrade：已配置并通过 QR 事件验证

证书续期检查：

```bash
sudo certbot renew --cert-name kaki.classby.cn --dry-run --no-random-sleep-on-renew
```

## 线上验证结果

| 检查                  | 结果                                             |
| --------------------- | ------------------------------------------------ |
| 公共 DNS A record     | `kaki.classby.cn -> 42.194.219.172`              |
| HTTP -> HTTPS         | 301                                              |
| TLS 证书/SAN          | `kaki.classby.cn`，Let's Encrypt，验证通过       |
| `/`                   | 200 React SPA                                    |
| 深层路由              | 带浏览器 `Accept: text/html` 时 200 SPA fallback |
| 未知 `/api/*`         | JSON 404，不被 SPA 吞掉                          |
| `/health`             | 200，database/data volume/model 均正常           |
| 模型文字分析          | 200，live 高风险诈骗结果通过 Zod                 |
| 模型 PNG 视觉分析     | 200，识别 OTP、恶意链接和紧迫话术                |
| 注册/退出/登录        | 通过                                             |
| 子女邮箱持久恢复      | 通过；测试账号随后已擦除                         |
| 未配置家庭邮件        | 返回 `503 email_unavailable`，没有 Mock 成功     |
| WhatsApp real adapter | 连接接口 200，并通过 WSS 收到真实 QR 事件        |
| 精简确认前端          | 新 production bundle 已发布，核心新文案已核对    |
| Demo endpoints        | production 关闭                                  |
| Docker health         | `healthy`                                        |
| Certbot 模拟续期      | 成功                                             |

本次代码验证：

- `pnpm lint`：通过
- `pnpm typecheck`：通过
- `pnpm build`：通过
- Core Vitest：20 files / 117 tests
- Web Vitest：11 files / 54 tests
- Playwright：40 passed / 2 intentional skips

## 运维命令

```bash
ssh -i /path/to/server.pem ubuntu@42.194.219.172
cd /opt/kakisteps

# 状态
sudo docker compose --env-file .env ps
curl -fsS https://kaki.classby.cn/health

# 日志；应用日志不会输出正文、图片、QR、credentials 或 API Key
sudo docker compose --env-file .env logs --tail=200 kakisteps

# 重启
sudo docker compose --env-file .env restart

# 检查 Nginx
sudo nginx -t
sudo systemctl status nginx --no-pager
```

不要执行 `docker compose down -v`，除非明确需要永久删除 SQLite 和 WhatsApp auth volume。

## 剩余真人验证

1. 使用真实 WhatsApp 手机扫描线上 QR。
2. 实际接收一条文字和一张图片，确认被动分析与告警。
3. 执行 unlink，确认手机 Linked Devices 与服务器 auth state 同时清理。
4. 提供 Resend API Key 与已验证发件域名后，完成真实家庭邮件投递、SPF/DKIM 与 spam placement 验证。
