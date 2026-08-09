# KakiSteps WorkBuddy Skill

This WorkBuddy Skill packages the same risk taxonomy, prompt principles, output fields, and deterministic samples used by the KakiSteps SG Web product.

## Trigger examples

- “Explain this appointment letter and tell me what to do next.”
- “Is this WhatsApp message a scam?”
- “请用简单中文解释这张截图，并告诉我下一步。”
- Attach an image of a notice, medication label, or suspicious OTP request.

## Data handling

The Skill analyses only evidence supplied in the active WorkBuddy task. It does not contain an API key, cookie, WhatsApp credential, local model, message sender, or linked-device session. It does not send, reply to, react to, mark as read, or forward a WhatsApp message.

## Files

- `SKILL.md` — WorkBuddy activation metadata and workflow.
- `prompts/` — scam-verdict and artifact-analysis instructions.
- `references/contracts.md` — shared enums and JSON contracts.
- `fixtures/` — deterministic text/image samples and expected shapes.
- `scripts/validate-fixtures.mjs` — offline package/fixture validation.
- `manifest/` — submission metadata and format-source record; WorkBuddy runtime metadata remains the YAML frontmatter in `SKILL.md`.

## Validate and package

See [`PACKAGING.md`](PACKAGING.md). The output archive contains no runtime secrets.
