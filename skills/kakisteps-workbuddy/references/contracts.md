# Shared KakiSteps contracts

These values mirror `packages/domain` and `packages/agent-core` in the KakiSteps SG repository.

## Enums

- Language: `en | zh-CN`
- Risk: `low | medium | high`
- Category: `none | urgency_money | gift_card_crypto_wire | fake_friend_new_number | fake_government_or_bank | otp_account_takeover | phishing_link | parcel_delivery | investment | romance | other`
- Artifact kind: `appointment | notice | suspicious_message | medication_label | unknown`
- Safe action: `create_reminder | share_family | call_1799 | open_official_link`

## ScamVerdict

```json
{
  "risk": "low | medium | high",
  "category": "category enum",
  "trigger": "specific phrase or element, max 240 characters",
  "plainReason": "simple explanation, 1–600 characters",
  "recommendedAction": "one next step, 1–400 characters",
  "evidence": ["up to four short quotes, each max 240 characters"],
  "confidence": 0.0
}
```

## ActionAnalysisResult

```json
{
  "kind": "artifact kind enum",
  "risk": "low | medium | high",
  "title": "1–160 characters",
  "simpleSummary": "1–800 characters",
  "nextStep": "one step, 1–400 characters",
  "deadline": "ISO-8601 date-time or null",
  "location": "visible place or null",
  "evidence": ["up to six short visible facts"],
  "actions": ["up to three safe-action enum values"],
  "officialUrl": null,
  "confidence": 0.0
}
```

## Failure

```json
{
  "status": "not_analyzed",
  "reason": "timeout | provider_error | parse_failure | invalid_input"
}
```

Never return a low-risk result as a substitute for failure.
