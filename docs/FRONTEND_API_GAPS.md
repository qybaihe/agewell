# KakiSteps SG — Frontend API boundaries and future extensions

The delivered Definition of Done is fully connected. This file records optional design extensions that are **outside the authoritative current backend contract**; none is required for the completed Manual Analysis, WhatsApp Guard, alerts, contacts, settings, privacy, Docker, or WorkBuddy flows.

| Optional area               | Current endpoint or event                                                            | Possible future behaviour                                                                                                          | Smallest additive contract                                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Cancel manual analysis      | `POST /api/v1/analyse/text`, `POST /api/v1/analyse/image` are synchronous            | `AbortController` prevents a late UI result, but closing the browser request does not prove that provider work stopped server-side | Optional request ID plus `DELETE /api/v1/analyse/:requestId`, or an abort-aware handler tied to request close  |
| Alert lifecycle             | `POST /api/v1/alerts/:id/dismiss` stores dismissal and optional false-positive       | Design distinguishes New, Seen, Resolved and False alarm; current persisted contract has no separate seen timestamp/state          | Add `seenAt` or a narrow `POST /api/v1/alerts/:id/seen`; keep dismiss for resolved/false-positive              |
| Disconnect choice atomicity | `DELETE /api/v1/whatsapp/accounts/:id/link` and `DELETE /api/v1/alerts` are separate | The UI can compose keep-alerts or clear-alerts, but “unlink + clear” can partially succeed if the second call fails                | Optional `{ clearAlerts: boolean }` body/query on unlink, performed transactionally                            |
| Consent withdrawal          | `POST /api/v1/session/consent` stores one versioned bundled grant                    | Settings can review the current grant; a future product version may add withdrawal without full erase                              | Add `DELETE /api/v1/session/consent`; pause analysis before returning success                                  |
| QR failure reason           | `whatsapp.state.detail` is free text                                                 | `qr-failed` must conditionally show network, expired, declined or unknown without string matching                                  | Add a bounded `reason` enum to `WhatsAppState`, e.g. `network`, `qr_expired`, `phone_declined`, `unknown`      |
| Analysis progress           | manual analysis returns one final HTTP response                                      | Export has Uploading → Reading → Risk check → Answer stages; the UI can only show honest indeterminate semantic progress           | Optional request-scoped progress stream/events, or document that the stages are non-percent indeterminate copy |
| Password recovery           | Register/login/logout and encrypted account email are complete                       | A forgotten password currently needs operator-assisted account deletion; self-service reset requires email ownership proof         | Add short-lived single-use reset tokens plus Resend reset email, expiry, replay protection and password update |

The frontend does not expose these optional operations and never presents a local-only success state for them.

## Closed during implementation

- Trusted Contacts list/create now returns only `maskedNumber` and validates with the shared schemas; the browser never receives the normalised full number after save.
- `/health` now always provides the validated `demoControls` boolean, so fake scan/injection controls remain hidden in production.
- An unlinked but retained account is represented by `status=idle`; setup reuses the persisted label and Trusted Contacts instead of pretending to rename the account.
- A refreshed QR page uses the existing connect contract to request a replacement memory-only QR; no QR is stored in browser persistence.
- Cursor-bounded list responses display `5+` / `100+` when no exact total exists instead of inventing a total.
