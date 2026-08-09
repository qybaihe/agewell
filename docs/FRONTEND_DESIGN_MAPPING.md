# KakiSteps SG — Frontend design mapping

Design source: `/Users/baihe/Documents/sg-age/design/reference/agewell/`
Archive SHA-256: `e326aaab6f39aec2410549ecd981580c554d5b6073a60dedabdb5683353e880e`

`index.html` is the prototype launcher and `ia.html` is design documentation. Neither is exposed by the production router. The remaining 46 exported screens/states map to the adaptive React application below.

## Shared system

| Design source                   | React implementation                                               | Data / state                                                                    | Verification                                 |
| ------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------- | -------------------------------------------- |
| `css/tokens.css`, `css/app.css` | `apps/web/src/styles/tokens.css`, `apps/web/src/styles/app.css`    | Fixed seven-colour palette, Inter, 8px grid, 720/1024 breakpoints               | token/component tests; reference screenshots |
| Repeated top bars/footers       | `AppShell`, `TopBar`, `PrimaryNav`, `LanguageToggle`, `PageFooter` | `GET /api/v1/session`; `PUT /api/v1/session/settings`                           | language persistence; mobile/desktop nav     |
| Repeated cards/forms/status     | `apps/web/src/components/ui/`                                      | Typed props and shared domain types                                             | component tests and keyboard checks          |
| `js/app.js`                     | React hooks and controlled components                              | API settings, `speechSynthesis`, URL filters, dialog state, service `expiresAt` | integration and Playwright tests             |

## Home

| Design file | Route/state | React view | Real source                                                  | Test                                 |
| ----------- | ----------- | ---------- | ------------------------------------------------------------ | ------------------------------------ |
| `home.html` | `/`         | `HomePage` | session/account summary; first alerts page; health/demo mode | mobile/desktop home; status variants |

## Manual analysis

| Design file             | Route/state                               | React view/state                    | Real source                                            | Test                            |
| ----------------------- | ----------------------------------------- | ----------------------------------- | ------------------------------------------------------ | ------------------------------- |
| `analyze-choose.html`   | `/analyse`, `/analyse/choose`             | `AnalyseChoosePage`                 | in-memory composer                                     | choose input keyboard flow      |
| `analyze-camera.html`   | `/analyse/camera`                         | `CameraPage`                        | mobile capture input; camera-unavailable fallback      | capture/upload fallback         |
| `analyze-upload.html`   | `/analyse/upload`                         | `UploadPage`                        | selected `File`, MIME/size/read validation, object URL | image preview/errors            |
| `analyze-text.html`     | `/analyse/text`                           | `TextPage`                          | controlled text, 20–4000 character validation          | empty/short/long/clear          |
| `analyze-demo.html`     | `/analyse/demo`                           | `DemoPage`                          | `GET /api/v1/demo-fixtures`                            | each fixture selection          |
| `analyze-confirm.html`  | `/analyse/confirm`                        | `ConfirmPage`                       | actual in-memory text/image; owner consent             | consent and exact preview       |
| `analyze-progress.html` | `/analyse/progress`                       | `ProgressPage`                      | abortable text/image REST request                      | completion/cancel/late response |
| `result-low.html`       | `/analyse/result`, `ok + low`             | `ResultPage`                        | parsed `AnalysisOutcome`                               | low result/actions              |
| `result-medium.html`    | `/analyse/result`, `ok + medium`          | `ResultPage`                        | parsed `AnalysisOutcome`                               | medium result/actions           |
| `result-high.html`      | `/analyse/result`, `ok + high`            | `ResultPage`                        | parsed `AnalysisOutcome`                               | high imperative/action boundary |
| `result-uncertain.html` | `/analyse/result`, low confidence/unknown | `ResultPage` uncertain presentation | `confidence` and `kind`                                | uncertain is never called safe  |
| `result-failed.html`    | `/analyse/result`, `not_analyzed`         | `ResultPage` failed presentation    | `AnalysisOutcome.reason`                               | all four reason mappings        |

## WhatsApp Guard setup and QR

| Design file           | Route/state                            | React view/state    | Real source                      | Test                    |
| --------------------- | -------------------------------------- | ------------------- | -------------------------------- | ----------------------- |
| `guard-overview.html` | `/guard/setup` with no account         | `GuardOverviewPage` | session/account query            | unlinked overview       |
| `guard-how.html`      | `/guard/setup/how`                     | `GuardHowPage`      | product privacy contract         | keyboard navigation     |
| `guard-consent.html`  | `/guard/setup/consent`                 | `GuardConsentPage`  | `POST /api/v1/session/consent`   | two required agreements |
| `guard-name.html`     | `/guard/setup/name`                    | `GuardNamePage`     | `POST /api/v1/whatsapp/accounts` | default/custom label    |
| `qr-preparing.html`   | `/guard/setup/qr`, `initializing/idle` | `GuardQrPage`       | connect mutation + REST state    | preparing               |
| `qr-ready.html`       | `/guard/setup/qr`, QR in memory        | `GuardQrPage`       | validated `whatsapp.qr` event    | real data URL/countdown |
| `qr-expired.html`     | `/guard/setup/qr`, expired             | `GuardQrPage`       | server `expiresAt`               | expiry/replacement      |
| `qr-connecting.html`  | `/guard/setup/qr`, `connecting`        | `GuardQrPage`       | `whatsapp.state`                 | auto transition         |
| `qr-success.html`     | `/guard/setup/success`                 | `GuardSuccessPage`  | refreshed REST account           | linked summary          |
| `qr-failed.html`      | `/guard/setup/qr`, failure             | `GuardQrPage`       | state status/detail              | current reason only     |

QR payloads remain only in React memory and are cleared on replacement, expiry, ready, disconnect, or provider failure. Fake scan controls render only when the server explicitly reports demo controls.

## Guard dashboard and alerts

| Design file                         | Route/state                | React view/state     | Real source                                                        | Test                       |
| ----------------------------------- | -------------------------- | -------------------- | ------------------------------------------------------------------ | -------------------------- |
| `guard-dashboard.html`              | `/guard`, `ready`          | `GuardDashboardPage` | session/accounts, alerts, contacts, realtime analysis events       | monitoring/live alert      |
| `guard-dashboard-paused.html`       | `/guard`, `paused`         | same view            | pause/resume mutations + REST refresh                              | pause persistence          |
| `guard-dashboard-reconnecting.html` | `/guard`, `reconnecting`   | same view            | REST + realtime state                                              | reconnecting               |
| `guard-dashboard-disconnected.html` | `/guard`, `disconnected`   | same view            | REST + reconnect mutation                                          | disconnected               |
| `guard-dashboard-reauth.html`       | `/guard`, `auth_failure`   | same view            | REST + new QR path                                                 | re-authorisation           |
| `alerts.html`                       | `/guard/alerts`, non-empty | `AlertsPage`         | paginated `GET /api/v1/alerts`; URL filters; realtime invalidation | filter/pagination/insert   |
| `alerts-empty.html`                 | `/guard/alerts`, empty     | `EmptyState`         | empty parsed alert page                                            | empty state                |
| `alert-detail.html`                 | `/guard/alerts/:id`        | `AlertDetailPage`    | alert GET/dismiss; speech/share/1799                               | resolved/false alarm/share |

## Trusted Contacts

| Design file            | Route/state                                    | React view/state    | Real source                                | Test                              |
| ---------------------- | ---------------------------------------------- | ------------------- | ------------------------------------------ | --------------------------------- |
| `contacts.html`        | `/settings/trusted-contacts`, non-empty        | `ContactsPage`      | account-scoped contacts GET                | list/masking                      |
| `contacts-empty.html`  | same route, empty                              | `EmptyState`        | empty contacts response                    | empty state                       |
| `contacts-add.html`    | `/settings/trusted-contacts/add`               | `ContactAddPage`    | shared request validation + POST + refetch | validation/duplicate/server error |
| `contacts-delete.html` | `/settings/trusted-contacts/delete/:contactId` | `ContactDeletePage` | owned contact + DELETE                     | confirmation/focus                |

## Settings and destructive actions

| Design file                  | Route/state              | React view/state                   | Real source                     | Test                           |
| ---------------------------- | ------------------------ | ---------------------------------- | ------------------------------- | ------------------------------ |
| `settings.html`              | `/settings`              | `SettingsPage`                     | session/settings/account/alerts | language/voice/pause           |
| `settings-clear-alerts.html` | `/settings/clear-alerts` | `ClearAlertsPage` + `ConfirmSheet` | `DELETE /api/v1/alerts`         | lock/success/failure           |
| `settings-disconnect.html`   | `/settings/disconnect`   | `DisconnectPage` + `ConfirmSheet`  | unlink; optional alerts purge   | explicit keep/clear choice     |
| `settings-erase.html`        | `/settings/erase`        | `ErasePage` + `ConfirmSheet`       | `DELETE /api/v1/session`        | acknowledgement/double confirm |

## System states

| Design file               | Route/state                     | React view        | Trigger / source                         | Test                     |
| ------------------------- | ------------------------------- | ----------------- | ---------------------------------------- | ------------------------ |
| `error-image.html`        | `/error/image` or upload inline | `SystemStatePage` | current client validation failure only   | MIME/size/read           |
| `error-model-down.html`   | `/error/model`                  | `SystemStatePage` | provider error/health                    | never shows safe         |
| `error-offline.html`      | `/error/offline`                | `SystemStatePage` | `navigator.onLine === false`             | online retry             |
| `error-rate-limit.html`   | `/error/rate-limit`             | `SystemStatePage` | HTTP 429                                 | retry guidance           |
| `error-reconnecting.html` | `/error/reconnecting`           | `SystemStatePage` | bounded WebSocket reconnect              | reconnect state          |
| `error-session.html`      | `/error/session`                | `SystemStatePage` | controlled one-time 401 recovery failure | start fresh              |
| `404.html`                | wildcard                        | `NotFoundPage`    | React Router wildcard                    | production unknown route |

## Viewport evidence

Reference and implementation evidence is written under `output/playwright/frontend-fidelity/`. Core Home, Analyse, Result and Guard states are checked at 360×800, 390×844, 430×932, 600×960, 820×1180, 1024×768, 1366×768, 1440×900 and 1920×1080; all listed states receive 390×844 and 1440×900 checks.

The final evidence set contains 48 reference PNGs, 48 matching React PNGs, 37 core viewport PNGs, 133 geometry records and a side-by-side `index.html`. Deterministic result/dashboard/QR screenshot states are guarded by `VITE_ENABLE_DESIGN_STATES=true` in Playwright only; normal production builds do not expose query-driven state overrides. The QR visual fixture is synthetic and contains no Linked Devices credential.
