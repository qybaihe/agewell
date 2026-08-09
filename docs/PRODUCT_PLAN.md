# KakiSteps SG — React Web MVP Plan

## 1. Product decision

**One message or photo. One clear and safe next step.**

KakiSteps SG turns a confusing letter, screenshot, or short message into:

1. what it is;
2. the single next action;
3. the relevant date, time, and place;
4. a small set of safe actions: remind me, tell family, or contact an official channel.

The elderly user should never need to understand or install a WorkBuddy Skill. The Skill is the reusable agent engine; the user-facing surface is a mobile-first React web app.

## 2. MVP scope

### Supported inputs

- Take a photo on mobile.
- Upload a screenshot or image.
- Paste/type a short message.
- Link one WhatsApp account by QR code and monitor new incoming messages continuously.
- Use one of three built-in demo samples.

### Supported scenarios

1. Medical or community appointment letter.
2. Government/community notice.
3. Suspicious payment, OTP, impersonation, or phishing message.
4. New incoming WhatsApp text or image messages that pass the privacy pre-filter.

Medication labels may be recognised, but the MVP only repeats visible instructions and never changes dosage or gives medical advice.

### Result contract

```ts
type AnalysisResult = {
  kind: 'appointment' | 'notice' | 'suspicious_message' | 'medication_label' | 'unknown'
  risk: 'low' | 'medium' | 'high'
  title: string
  simpleSummary: string
  nextStep: string
  deadline?: string
  location?: string
  riskReasons: string[]
  actions: Array<'create_reminder' | 'share_family' | 'call_1799' | 'open_official_link'>
  confidence: number
}
```

## 3. User experience

### Mobile layout

1. **Home** — every user opens directly into one compact, camera-first home with no introductory landing. The large camera action is primary, upload/text are secondary, and Guard, alerts, and account/family-email status follow below.
2. **App navigation** — mobile uses a persistent Home/Camera/Guard/Settings dock. Account is inside Settings, and language is changed only in Settings so global chrome stays quiet.
3. **Review** — preview the input and press one clear Analyse button.
4. **Thinking** — short progress copy; no technical agent logs.
5. **Result** — show “What this is”, “Do this next”, then up to three action buttons.
6. **Safety state** — for medium/high risk, lead with “Stop — do not pay or share an OTP”, followed by reasons and trusted help.

### Desktop layout

- Two-column workspace: input on the left, result/actions on the right.
- Same content order and component system as mobile; no separate desktop product.

### Accessibility rules

- No required login for the demo.
- No prompt-writing required.
- English and Simplified Chinese first.
- Readable 17px body type, high contrast, generous tap areas, and no more than three primary choices per screen.
- Read result aloud through browser speech synthesis, with an obvious replay button.
- Every uncertain or high-risk result has a human handoff.

## 4. Technical architecture

```text
React / Vite responsive web app
        |
        +-- photo, screenshot, or text -> REST API
        +-- QR/status/alerts <- WebSocket
        v
Long-running Fastify TypeScript service
        |
        +-- Baileys linked-device session and incoming-message listener
        +-- input normalisation and privacy pre-filter
        +-- TokenHub/OpenAI-compatible cloud multimodal model
        +-- shared KakiSteps risk/action core
        +-- SQLite metadata/alerts + persistent Baileys auth volume
        v
Result card + live alert + speech + reminder + family share
```

### Proposed stack

- Vite + React + TypeScript for the responsive SPA.
- Fastify + TypeScript for a long-running Node.js backend.
- Tailwind CSS for responsive layout and design tokens.
- WebSocket events for QR codes, connection state, analysis progress, and live alerts.
- Baileys 7 for passive WhatsApp linked-device monitoring.
- OpenAI-compatible cloud model adapter, with Tencent TokenHub Singapore as the preferred provider.
- Zod for input/output validation.
- SQLite for session metadata, settings, trusted contacts, and redacted alerts.
- Browser `speechSynthesis` for MVP read-aloud.
- Client-generated `.ics` reminder, avoiding calendar OAuth in version 1.
- Web Share API with a WhatsApp share-link fallback for family handoff.
- Installable PWA manifest, any/maskable icons, Apple home-screen metadata, camera/Guard shortcuts, and a static-shell-only service worker so the deployed site opens in a standalone phone window without caching API or user content.
- Anonymous application sessions remain the zero-friction default; users may optionally upgrade the current owner in place to an email/password account for multi-device recovery. Passwords are scrypt-hashed and email fields are encrypted in SQLite.
- A signed-in user may save one child/caregiver email and actively send a safe result or owned alert through the server-side mock/Resend adapter; there is no automatic forwarding and no client-selected recipient.
- One production Docker image serves the built React SPA and the API from the same origin.

### Privacy baseline

- Images are processed transiently and are not written to application storage.
- Strip image metadata and resize before upload.
- Never send full analysis history by default.
- Keep only five recent messages per chat in memory; never persist full transcripts.
- Treat Baileys auth state like a long-lived private key: private persistent storage, no logs, no frontend exposure.
- The bridge is strictly passive: no send, reply, react, or mark-as-read method.
- Never expose arbitrary phone numbers or URLs extracted from an unverified image as trusted actions.

## 5. WhatsGuard integration assessment

Source: <https://github.com/shakehandco/WhatsGuard>

WhatsGuard is an Electron/TypeScript desktop application. It links WhatsApp through Baileys and runs Gemma locally through a bundled `llama.cpp` server. Its tests currently pass (32/32 in the inspected revision).

### Reuse in the Web MVP

| WhatsGuard capability                                   | Decision              | KakiSteps use                                                                                                     |
| ------------------------------------------------------- | --------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Scam categories and descriptions                        | Port                  | Seed the Singapore risk taxonomy.                                                                                 |
| Structured `risk/category/trigger/plain_reason` verdict | Port and extend       | Add document kind, next step, actions, dates, and confidence.                                                     |
| Calibrated prompt that avoids over-flagging             | Port                  | Preserve “most messages are harmless” and evidence-based risk.                                                    |
| JSON-schema constrained output                          | Port                  | Enforce the `AnalysisResult` contract.                                                                            |
| Multilingual plain-language explanation                 | Port                  | Start with English and Chinese.                                                                                   |
| Image input support                                     | Port                  | Analyse uploaded screenshots and photographed letters.                                                            |
| Risk threshold and de-duplication                       | Adapt                 | Use per-session result IDs and medium/high safety states.                                                         |
| False-positive feedback                                 | Port                  | Persist category counters and raise noisy categories to a high-risk threshold.                                    |
| Trusted-contact safe list                               | Adapt                 | Use trusted family handoff; do not automatically mark all family messages safe.                                   |
| Baileys WhatsApp bridge                                 | Port into the backend | Preserve passive mode, QR linking, reconnect handling, message normalisation, LID resolution, and image download. |
| Local `llama.cpp`/Gemma sidecar                         | Do not port in MVP    | A 6–8 GB local model is unsuitable for a mobile web experience. Use a server-side multimodal model call.          |
| Electron renderer UI                                    | Do not port           | It is vanilla TypeScript and desktop-oriented; rebuild the UI in React.                                           |

### Code organisation

```text
apps/web/                    # Vite/React user-facing app
apps/api/                    # Fastify/Baileys/cloud-model backend
packages/agent-core/         # shared schemas, prompts, safety gate, action planner
packages/domain/             # shared events and API contracts
skills/kakisteps-workbuddy/  # WorkBuddy Skill package using the same core rules
docs/                        # plan, attribution, demo and submission notes
```

If WhatsGuard source is copied or modified, retain its Apache-2.0 licence and copyright attribution, mark modified files, and add `THIRD_PARTY_NOTICES.md`.

## 6. Agent workflow

```text
UNDERSTAND
  classify the input and extract visible facts
      ↓
SAFETY CHECK
  detect money, OTP, impersonation, suspicious links, and uncertainty
      ↓
PLAN
  produce exactly one recommended next step
      ↓
ACT
  create reminder, share a redacted family summary, or open an allowlisted official channel
      ↓
HANDOFF
  ask a trusted person or call ScamShield 1799 when needed
```

## 7. Demo script

### Demo A — appointment

1. Upload a sample polyclinic appointment letter.
2. Receive a simple Chinese explanation with date, place, and one next step.
3. Read the result aloud.
4. Download an `.ics` reminder.
5. Share a concise summary with a family member.

### Demo B — suspicious message

1. Scan the QR code and show WhatsApp Guard as connected.
2. Send a fake urgent PayNow/OTP message to the linked account.
3. Show the backend receiving and classifying it without replying or marking it read.
4. Display a real-time high-risk alert with quoted evidence.
5. Offer family handoff and the official ScamShield 1799 action.

## 8. Delivery phases

### Phase 1 — working contest MVP

- Scaffold the pnpm TypeScript monorepo, responsive React app, and Fastify backend.
- Build Home, Review, Loading, Result, and Safety states.
- Build consent, QR linking, connection status, Guard dashboard, and alert history states.
- Implement strict analysis schema and mock/demo fixtures.
- Port the useful WhatsGuard risk core and passive Baileys bridge with attribution.
- Connect one multimodal model endpoint.
- Add speech, `.ics`, family share, and 1799 actions.
- Test at common phone and desktop widths.
- Deploy a public demo.

### Phase 2 — WorkBuddy submission package

- Package the same agent workflow as a WorkBuddy Skill.
- Add three repeatable fixture tests.
- Document Skill triggers, outputs, and safety behaviour.
- Include the Skill ZIP beside the public Web link when submitting.

### Phase 3 — polish and evidence

- Run a short usability test with three older adults or family members.
- Measure time to understand the task, number of taps, and whether the next step was understood.
- Add screenshots, architecture, local evidence, safety controls, and results to the deck.

## 9. Explicit non-goals for the first version

- No automatic bank, Singpass, HealthHub, or payment actions.
- No medical diagnosis or dosage recommendation.
- No WhatsApp sending, replying, reacting, bulk messaging, or auto-forwarding.
- No complex caregiver dashboard.
- No broad “all-in-one elderly assistant”.

## 10. Immediate build order

1. Create the pnpm workspace, React SPA, Fastify service, shared packages, and Docker runtime.
2. Implement the complete manual-analysis flow against local fixtures.
3. Extract and adapt WhatsGuard’s risk schema/prompt into `packages/agent-core`.
4. Port the passive Baileys bridge behind a tested `WhatsAppClient` interface.
5. Add QR/status/alert WebSocket events and persistent session state.
6. Connect the cloud model adapter and validate every response.
7. Add safe actions, end-to-end tests, and deployment packaging.
8. Package the WorkBuddy Skill and prepare the deck.
