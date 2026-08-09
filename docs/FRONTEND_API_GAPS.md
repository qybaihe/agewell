# KakiSteps SG — Frontend API gaps

This file records only contract gaps that affect the design implementation. It does not duplicate backend work already underway.

| Area / blocked state        | Current endpoint or event                                                            | Required behaviour                                                                                                                 | Suggested smallest additive contract                                                                           |
| --------------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Cancel manual analysis      | `POST /api/v1/analyse/text`, `POST /api/v1/analyse/image` are synchronous            | `AbortController` prevents a late UI result, but closing the browser request does not prove that provider work stopped server-side | Optional request ID plus `DELETE /api/v1/analyse/:requestId`, or an abort-aware handler tied to request close  |
| Alert lifecycle             | `POST /api/v1/alerts/:id/dismiss` stores dismissal and optional false-positive       | Design distinguishes New, Seen, Resolved and False alarm; current persisted contract has no separate seen timestamp/state          | Add `seenAt` or a narrow `POST /api/v1/alerts/:id/seen`; keep dismiss for resolved/false-positive              |
| Disconnect choice atomicity | `DELETE /api/v1/whatsapp/accounts/:id/link` and `DELETE /api/v1/alerts` are separate | The UI can compose keep-alerts or clear-alerts, but “unlink + clear” can partially succeed if the second call fails                | Optional `{ clearAlerts: boolean }` body/query on unlink, performed transactionally                            |
| Consent withdrawal          | `POST /api/v1/session/consent` only grants consent                                   | Settings promises that monitoring/cloud consent can be reviewed and withdrawn                                                      | Add `DELETE /api/v1/session/consent`; pause analysis before returning success                                  |
| QR failure reason           | `whatsapp.state.detail` is free text                                                 | `qr-failed` must conditionally show network, expired, declined or unknown without string matching                                  | Add a bounded `reason` enum to `WhatsAppState`, e.g. `network`, `qr_expired`, `phone_declined`, `unknown`      |
| Analysis progress           | manual analysis returns one final HTTP response                                      | Export has Uploading → Reading → Risk check → Answer stages; the UI can only show honest indeterminate semantic progress           | Optional request-scoped progress stream/events, or document that the stages are non-percent indeterminate copy |

The frontend treats unsupported operations as failures and does not present a local-only success state.

## Closed during implementation

- Trusted Contacts list/create now returns only `maskedNumber` and validates with the shared schemas; the browser never receives the normalised full number after save.
- `/health` now always provides the validated `demoControls` boolean, so fake scan/injection controls remain hidden in production.
