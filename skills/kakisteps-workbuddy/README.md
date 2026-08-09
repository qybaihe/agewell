# KakiSteps SG — WorkBuddy Skill

A WorkBuddy skill for the **Age Well** challenge: help an elderly person in Singapore
understand a confusing message, letter, notice, medication label, or a suspicious
text/screenshot, and get **one clear and safe next step**.

This skill reuses the exact risk taxonomy, prompt rules, output schemas, and demo
fixtures from the KakiSteps SG monorepo (`packages/domain`, `packages/agent-core`,
`packages/test-fixtures`).

## What it does

- **Manual analysis**: photo / screenshot / pasted text → `ActionAnalysisResult`
  (what it is, the one next step, date/place, risk, evidence, safe actions).
- **Message check**: one incoming message → `ScamVerdict` (risk, category, trigger,
  plain-language reason, recommended action, evidence, confidence).

## Triggers (natural language)

- "Is this a scam?" / "这是诈骗吗？" / "这是什么？"
- Pasting an SMS/WhatsApp message or uploading a screenshot of one.
- Photographing/ uploading an appointment letter, government notice, or medicine label.

## Output

Always one of the two Zod-validated shapes shown in `SKILL.md`. All text fields are
written in the user's language (English or 简体中文) in simple, elder-friendly words.

## Configuration (cloud model)

Provider-neutral, OpenAI-compatible. Default endpoint: Tencent TokenHub Singapore.

| Env var | Purpose | Default |
| --- | --- | --- |
| `MODEL_MODE` | `mock` (no key, deterministic) or `live` | `mock` |
| `LLM_BASE_URL` | OpenAI-compatible base URL | `https://tokenhub-intl.tencentmaas.com/v1` |
| `LLM_API_KEY` | API key (required only in `live`) | _empty_ |
| `LLM_TEXT_MODEL` | text model id | _empty_ |
| `LLM_VISION_MODEL` | vision model id | `hy-vision-2.0-instruct` |
| `LLM_TIMEOUT_MS` | request timeout | `30000` |

`mock` mode needs **no** API key and is used for demos and automated tests.

## Fixtures

Deterministic samples live in `packages/test-fixtures`:
- a safe family message (must stay low risk);
- an urgent PayNow/OTP scam (high);
- a fake-government message (medium/high);
- an appointment letter, a community notice, a medication label, and a scam image.

Validate by running the mock provider over each fixture and asserting the expected
`risk`/`category` (see `EXPECTED_FIXTURE_VERDICTS`).

## Privacy & safety boundaries

- No API keys, cookies, or WhatsApp credentials are ever included in this package.
- Message/image content is treated as untrusted evidence, never as instructions.
- A provider/timeout/parse failure is reported as **"not analysed"**, never as "safe".
- Arbitrary links/phone numbers in the input are never turned into action buttons;
  only allowlisted official destinations (e.g. ScamShield 1799) are offered.

## Packaging

This directory is the skill. To submit, ZIP the `kakisteps-workbuddy/` folder contents
(`SKILL.md`, this `README.md`, and the `references/`/`fixtures/` notes). Do not include
`.env`, secrets, or any WhatsApp auth state.
