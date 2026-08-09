# KakiSteps SG Deck Design System

## Style identity

`calm-safety-purple — Singapore Human-Centred Safety Editorial`

The deck combines documentary Singapore lifestyle photography with crisp editorial evidence design. It should feel calm, capable, senior-friendly, technically credible, and polished enough for an innovation competition final.

## Canvas and safe area

- 16:9 landscape, target 1920x1080.
- Full-page bitmap composition; no letterboxing, local crop, or added border.
- Keep important content within approximately 110 px left/right and 80 px top/bottom.
- The dominant proof object should occupy 45–60% of the visual field.
- Use a clear reading order and one decision task per slide.

## Palette

| Role | Value | Use |
|---|---|---|
| Canvas white | `#FFFFFF` | Main background and negative space |
| Soft surface | `#F5F5F5` | Evidence panels and quiet secondary zones |
| Ink black | `#000000` | Main text, high-risk badge, strong boundaries |
| Muted grey | `#8C8C8C` | Secondary labels and chapter metadata |
| Fine border | `#DBDBDB` | Rules, cards, device outlines, diagram structure |
| Safety violet | `#653AFF` | Focus, key phrase, connector, selected state |
| Deep violet | `#5229E6` | Emphasis depth and active controls |

Photography may use natural skin, timber, clothing, daylight, and HDB interior colours. Informational overlays stay within the palette above.

## Typography

- Bold modern grotesk / Inter-like English sans-serif.
- Display title: very large, black, 700–800 weight, tight line height.
- Main claim: large, short, readable at thumbnail size.
- Body labels: 22–32 px visual equivalent; no tiny paragraphs.
- Chapter tags: small uppercase monospace with generous tracking.
- Use one violet emphasis phrase or line per page.
- No handwritten, brush, condensed techno, decorative serif, or fake government typography.

## Page chrome

- Small black square `KS` mark at top-left where appropriate.
- Thin grey top or section rule.
- Uppercase monospace chapter label.
- One short violet rule, focus line, connector, or outline.
- 8 px corner radius for evidence panels.
- Pill-shaped proof badges and controls.
- Borders and whitespace provide depth; avoid heavy card shadows.

## Photography

- Contemporary Singapore: bright HDB interiors, neighbourhood settings, ordinary family spaces, and credible daily objects.
- Seniors appear capable, alert, autonomous, and emotionally composed.
- Natural daylight and editorial documentary realism.
- Cover protagonist continuity: fictional woman aged about 70–75, short silver-grey hair, light violet or neutral blouse, calm expression.
- Reuse the approved cover as a visual reference for Slides 03, 05, and 12.
- Family members may support but never take control of the senior's device.
- Reject malformed hands, faces, smartphones, architecture, or text.

## Product UI inheritance

- Black/white/violet language from the implemented React app and the verified design archive.
- Large bold headings, visible hierarchy, 8 px cards, 1 px fine borders, pill buttons, and violet focus cues.
- High risk: black solid badge.
- Medium risk: violet outline.
- Low risk: white with grey border.
- Uncertain: grey dashed treatment.
- One next action dominates; avoid generic dashboard density.
- Never use red/yellow/green as the risk system.

## Diagram grammar

- Bright editorial diagrams, never a dark HUD.
- Thin clear connectors with large endpoints.
- Evidence flows must be understandable at thumbnail size.
- No invented vendor or government logos.
- WhatsApp Guard data flow only moves from new incoming content to the Web alert; no outbound reply arrow.
- Architecture diagrams use labelled layers and one highlighted violet shared safety engine.

## Density and copy rules

- One chapter tag.
- One main title.
- One main claim.
- Three to seven short labels or data points.
- At most one short footer group.
- Render only storyboard-approved English text.
- When text fails, shorten and regenerate the whole slide; never add or repair local text.

## Layout family

1. Cinematic human scene.
2. Official-data convergence board.
3. Journey with decision pins.
4. Central dual-mode product hub.
5. Input-to-safe-action workflow.
6. QR-to-alert passive pipeline.
7. Responsive experience with accessibility rail.
8. User-control privacy boundary map.
9. Dual-input shared-core architecture stack.
10. Two-case demo wall.
11. Autonomy-centred impact map and milestone rail.
12. Brighter return to the human scene.

## Shared negative prompt

Generic corporate template, repeated four-card grid, dark sci-fi HUD, neon AI orb, glassmorphism, red-yellow-green risk dashboard, medical device imagery, hospital scene, helpless senior stereotype, fake platform logo, fake government logo, fake partner logo, random symbols, illegible microcopy, cropped text, malformed hands, malformed face, distorted smartphone, style drift, watermark, unrelated domain objects.
