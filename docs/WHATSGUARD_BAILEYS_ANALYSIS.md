# WhatsGuard / Baileys Deep Integration Analysis

## 1. Inspection baseline

- Upstream repository: <https://github.com/shakehandco/WhatsGuard>
- Inspected revision: `cc2eb89ced7ab4e813417548b3760730bb5e77c1`
- Revision date: 2026-07-15
- Upstream licence: Apache License 2.0
- Upstream stack: Electron, TypeScript, Baileys 7, `llama.cpp`, Gemma
- Verification: the inspected source passed all 32 existing Vitest tests locally.

Official Baileys references used for the integration decision:

- Introduction: <https://baileys.wiki/docs/intro/>
- Repository and current package: <https://github.com/WhiskeySockets/Baileys>
- Authentication/event example: <https://github.com/WhiskeySockets/Baileys/blob/master/README.md>
- Security guidance: <https://github.com/WhiskeySockets/Baileys/security>

## 2. What WhatsGuard already solves well

### 2.1 Strictly passive WhatsApp bridge

`src/main/whatsapp-bridge.ts` exposes no send, reply, react, or mark-as-read method. It also sets:

```ts
markOnlineOnConnect: false
syncFullHistory: false
```

The bridge listens only to `messages.upsert` events with type `notify`, skips the linked user's own outgoing messages, and skips status broadcasts. This passive invariant should be copied into KakiSteps as an interface-level restriction, not just a UI promise.

### 2.2 Correct linked-device lifecycle

The upstream flow already handles:

- QR generation from `connection.update`;
- credential updates through `creds.update`;
- ready, disconnected, and authentication-failure states;
- bounded reconnect attempts;
- permanent unlink through `logout()`;
- temporary service shutdown through socket `end()` without unlinking the phone;
- persistence of the linked phone number.

### 2.3 Useful message normalisation

The bridge:

- unwraps ephemeral, view-once, and edited message envelopes;
- maps WhatsApp content types to a small internal vocabulary;
- extracts text from normal, extended-text, image-caption, and video-caption messages;
- resolves `@lid` senders back to a phone-number JID when possible;
- downloads image bytes for multimodal analysis;
- degrades to text analysis when media download fails.

### 2.4 Privacy-conscious analysis pipeline

WhatsGuard's application pipeline provides a strong starting point:

1. trusted-sender check;
2. in-memory rolling chat context;
3. message-type and minimum-length pre-filter;
4. LLM classification;
5. threshold and de-duplication;
6. persistence of only flagged verdicts and a short excerpt.

The current `ChatHistory` keeps five messages per chat in memory and does not persist them.

### 2.5 Calibrated fraud classification

The upstream prompt explicitly avoids flagging every unusual message. It asks the model to judge the requested action, identity mismatch, urgency, secrecy, money, credentials, links, and conversation trajectory. This is better than keyword-only classification and should remain the foundation of the cloud model prompt.

The output is structured as:

```ts
type Verdict = {
  risk: 'low' | 'medium' | 'high'
  category: ScamCategory
  trigger: string
  plain_reason: string
}
```

KakiSteps will extend this with a safe next action, confidence, evidence, and official handoff options.

## 3. Baileys facts that shape the Web architecture

### 3.1 It belongs in a long-running Node service

Baileys is currently Node-oriented, WebSocket-based, asynchronous, and event-driven. It connects through WhatsApp's Linked Devices mechanism; it is not the WhatsApp Business API. A browser-only React build cannot own the production connection lifecycle.

Therefore:

- React owns onboarding, QR display, status, settings, and alerts.
- A long-running TypeScript backend owns the Baileys socket.
- The backend must keep process memory alive, support outbound WebSockets, and use persistent storage.
- Serverless request functions are not the primary runtime for the Baileys process.

### 3.2 Auth state is a long-lived credential

Baileys documentation and security guidance treat the auth-state directory as equivalent to a long-lived private credential. It must never be:

- committed to Git;
- embedded in an image;
- returned to the browser;
- printed in logs;
- pasted into support messages or AI prompts.

The backend will store it under a private persistent data directory and expose only connection state and QR data to the owner session.

### 3.3 `useMultiFileAuthState` is an MVP adapter, not the final abstraction

The official guide labels `useMultiFileAuthState` inefficient and intended as a demonstration/reference implementation. KakiSteps should:

1. place it behind an `AuthStateStore` interface;
2. use it for the first working vertical slice and single-instance contest deployment;
3. keep its folder on a private persistent volume with restrictive permissions;
4. leave the interface ready for an encrypted SQLite/PostgreSQL key store without touching the bridge or UI.

This sequence preserves build speed without coupling the product to one persistence format.

### 3.4 Pin the Baileys version

Baileys 7 is the supported major line, and current releases still change protocol details. The project must pin one exact tagged 7.x version in the lockfile rather than use `latest`, `master`, or a floating caret range. Upgrades require the bridge unit/integration suite to pass before changing the lockfile.

## 4. KakiSteps target architecture for WhatsApp

```text
WhatsApp account
      |
      | Linked Devices WebSocket
      v
Baileys WhatsAppClient (apps/api)
      |
      +-- connection events -> RealtimeHub -> React status/QR
      |
      +-- incoming messages
              |
              +-- envelope normaliser
              +-- fromMe/status/system filter
              +-- trusted-sender filter
              +-- per-chat rolling context (memory only)
              +-- image download/resize/metadata strip
              +-- bounded analysis queue
              +-- cloud LLM adapter
              +-- Zod validation/repair
              +-- RiskEngine
                      |
                      +-- medium/high -> redacted AlertStore
                      +-- realtime alert -> React dashboard
```

## 5. Port/adapt/rewrite decision

### Port with limited changes

- Domain risk levels and scam categories.
- Message-type mapping.
- `normalizeNumber` and trusted-number matching.
- `filterMessage` behaviour.
- Five-message in-memory `ChatHistory`.
- `meetsThreshold` and false-positive threshold raising.
- Calibrated system-prompt principles.
- JSON extraction fallback.
- Tests for classifier, risk engine, filter, downloader, and chat history.

### Adapt for a hosted TypeScript service

- `WhatsAppBridge` becomes `BaileysWhatsAppClient` and removes every Electron import.
- Electron callbacks become typed domain events through `RealtimeHub`.
- Electron `app.getPath()` becomes `DATA_DIR` configuration.
- Electron store becomes repositories backed by SQLite and the private data volume.
- `randomUUID` remains server-side Node crypto.
- Local `llama-server` classifier becomes a cloud `ModelProvider` interface.
- Activity logs must be redacted; the upstream activity logger stores message bodies and is not suitable for a hosted service.
- Upstream account manager becomes `WhatsAppSessionManager` with per-owner isolation.

### Rewrite

- Renderer UI: rebuild with React components and responsive layouts.
- Onboarding: replace model download with cloud-processing consent and QR linking.
- IPC bridge: replace Electron IPC with REST and WebSocket contracts.
- Model manager/downloader/supervisor: remove completely.
- Local tray/background lifecycle: replace with container/process lifecycle and health checks.

## 6. Session lifecycle specification

### States

```ts
type WhatsAppConnectionStatus =
  | 'idle'
  | 'initializing'
  | 'qr'
  | 'connecting'
  | 'ready'
  | 'reconnecting'
  | 'disconnected'
  | 'auth_failure'
```

### Create and link

1. Browser creates or restores an anonymous owner session.
2. User reads and accepts cloud-processing/WhatsApp-monitoring consent.
3. Browser asks the API to start WhatsApp linking.
4. Backend creates the Baileys auth store and socket.
5. Backend emits a short-lived QR image through the owner-only realtime channel.
6. User scans it from WhatsApp Linked Devices.
7. Backend receives `connection=open`, records the phone number, clears the QR from memory, and emits `ready`.

### Restart and reconnect

- On process start, restore only owner sessions with consent and existing auth state.
- Use bounded exponential backoff with jitter.
- Never recursively create duplicate sockets for one account.
- Guard connection changes with a per-account mutex.
- A logged-out state becomes `auth_failure` and requires a new QR.
- A normal service shutdown ends the socket without calling `logout()`.

### Disconnect and erase

- Explicit Disconnect calls `logout()` when possible, ends the socket, removes auth state, clears in-memory chat buffers, and records the account as unlinked.
- Erase My Data additionally deletes alerts, safe-list data, subscriptions, and owner-session metadata.

## 7. Incoming-message processing specification

### Accepted first-version inputs

- plain conversation text;
- extended text;
- image message with optional caption.

### Ignored first-version inputs

- the user's own outgoing messages;
- status broadcasts;
- protocol, reaction, call-log, security, group-membership, and notification frames;
- stickers, documents, audio, video, and voice notes unless they contain a usable text caption;
- safe-listed senders;
- non-media text shorter than the configured minimum;
- duplicate message IDs.

### Context

- Keep up to five recent messages per chat in memory.
- Include only the current chat's context.
- Do not persist the buffer.
- Clear it on disconnect, purge, restart, or TTL expiration.

### Image handling

- Set a strict download-size cap.
- Accept only supported image MIME types.
- Decode in memory.
- Resize and strip metadata with `sharp`.
- Send the reduced image to the cloud model.
- Release the buffer immediately after classification.
- Do not write message images to disk.

### Queue and resilience

- One bounded queue per linked account.
- Low concurrency to respect model limits and avoid burst costs.
- De-duplicate before enqueueing.
- Set model timeout and one controlled retry.
- On timeout, parse failure, or provider outage, record `not_analyzed`; never convert failure into a low-risk/safe result.
- Drop or defer overflow with a visible health event instead of growing memory without bounds.

## 8. Cloud model replacement

The local Gemma/`llama.cpp` path is removed. The backend exposes:

```ts
interface ModelProvider {
  analyseWhatsAppMessage(input: MessageAnalysisInput): Promise<ScamVerdict>
  analyseArtifact(input: ArtifactAnalysisInput): Promise<ActionAnalysisResult>
  healthCheck(): Promise<ModelHealth>
}
```

Preferred provider configuration:

- Tencent TokenHub Singapore.
- OpenAI-compatible base URL: `https://tokenhub-intl.tencentmaas.com/v1`.
- Vision model configured through `LLM_VISION_MODEL` rather than hard-coded.
- Text model configured through `LLM_TEXT_MODEL`.
- The official TokenHub API currently documents `hy-vision-2.0-instruct` and `hunyuan-t1-vision-20250916` as image-understanding options.

Provider-neutral environment variables:

```dotenv
LLM_BASE_URL=https://tokenhub-intl.tencentmaas.com/v1
LLM_API_KEY=
LLM_TEXT_MODEL=
LLM_VISION_MODEL=hy-vision-2.0-instruct
LLM_TIMEOUT_MS=30000
LLM_MAX_CONCURRENCY=2
```

The provider adapter must validate model output with Zod. If strict JSON-schema response formatting is unavailable, extract the first JSON object, validate it, and perform at most one repair request.

Official TokenHub references:

- API and Singapore endpoint: <https://cloud.tencent.com/document/product/1823/130078>
- Multimodal models: <https://cloud.tencent.com/document/product/1823/130988>

## 9. Data handling and logging decisions

### Persist

- owner-session metadata and consent timestamp;
- linked-account label and masked phone number;
- preferred language and monitoring state;
- trusted numbers;
- medium/high alerts containing a short excerpt and structured verdict;
- false-positive counters;
- Baileys auth state in the private auth store.

### Memory only

- QR payload;
- recent chat context;
- raw image buffers;
- full message bodies used during classification;
- in-flight model prompts and responses after validation.

### Never log

- QR strings or images;
- Baileys credentials/keys;
- API keys or cookies;
- full message bodies;
- raw image/base64 content;
- complete JIDs or phone numbers.

System logs may include a correlation ID, account ID hash, message type, processing decision, risk level, latency, and provider error code.

## 10. Functional boundaries

The first version is a detection and explanation product. It does not:

- send or reply to WhatsApp messages;
- react to messages;
- mark messages as read;
- broadcast presence;
- forward content automatically to relatives;
- perform payments or account actions;
- sync full WhatsApp history;
- analyse outbound messages;
- keep full transcripts.

The user explicitly triggers any family share or official call from the Web UI.

## 11. Licence and attribution plan

When source code is copied or adapted from WhatsGuard:

1. retain the upstream Apache-2.0 licence text;
2. add a source header to substantially derived files;
3. state that the file was modified for KakiSteps SG;
4. add `THIRD_PARTY_NOTICES.md` with the upstream repository and inspected commit;
5. retain relevant upstream copyright notices;
6. retain Baileys' MIT licence notice through dependency metadata and notices.

Suggested file header:

```ts
// Adapted from shakehandco/WhatsGuard at
// cc2eb89ced7ab4e813417548b3760730bb5e77c1.
// Copyright 2026 ShakeHand. Modified for KakiSteps SG.
// Licensed under the Apache License, Version 2.0.
```

## 12. Final integration verdict

Baileys WhatsApp linking and continuous monitoring belong in the first functional release because they create the strongest live-demo moment and turn the product from a manual checker into a proactive safety agent. The correct implementation is not “run WhatsGuard in the browser”; it is “port WhatsGuard's passive bridge and calibrated classifier into a long-running TypeScript backend, retain React as the accessible user surface, and replace the local model with a provider-neutral cloud multimodal adapter.”
