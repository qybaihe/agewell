# KakiSteps SG Slide QA

## Deck-level status

- Planning files: **pass**
- Official-source verification: **pass**
- Design archive SHA-256: **pass** — `e326aaab6f39aec2410549ecd981580c554d5b6073a60dedabdb5683353e880e`
- Prompt files: **pass** — 12 independent slide prompts
- Approved slide images: **pass** — 12 complete ImageGen-rendered pages
- Native raster size: **1672x941** for every approved page
- Aspect consistency: **pass** — all pages identical; relative deviation from mathematical 16:9 is 0.053%, within strict compiler tolerance
- English-only audience copy: **pass**
- Cover/closing protagonist continuity: **pass**
- White/black/violet style continuity: **pass**
- Layout rhythm and proof-object variety: **pass**
- Contact sheet: **pass** — `contact-sheet.png`
- PDF compile: **pass** — strict compile, 12 pages, 1920x1080 target, no warnings

## Regeneration history

- Slide 02 v1 rejected: platform-like logo beside the 53.5% statistic. v2 removed the logo and retained the qualifier `messaging-platform`.
- Slide 04 v1 rejected: extra central brand wording. v2 rejected: sample-message microcopy. v3 simplified the hub and retained only approved labels.
- Slide 05 v1 rejected: copied result-screen microcopy beyond the text budget. v2 simplified the interpretation and action panels.
- Slide 06 v1 rejected: consent, QR, message, and dashboard microcopy beyond the approved copy. v2 replaced it with abstract evidence objects and preserved the passive-only boundary.
- Slide 07 v1 rejected: readable device microcopy and Chinese language-toggle characters. v2 uses abstract responsive UI with English-only labels.
- Slide 08 v1 rejected: cover metadata was carried into the trust page. v2 removed the extra footer.
- Slide 09 v1 rejected: green connectors and a platform-like logo. v2 uses violet-only connectors and an abstract linked-device icon.

## Slide 01 — Cover

- **Generation version:** v1
- **Story claim:** pass
- **Exact English text:** pass
- **Spelling and numbers:** pass
- **16:9 full-page:** pass
- **Visual style consistency:** pass
- **Dominant proof object:** pass — documentary HDB home scenario
- **Product truth:** pass
- **Human anatomy / UI quality:** pass
- **Safe margins / clipping:** pass
- **Decision:** approved
- **Reason:** Establishes the calm human-centred editorial system and protagonist with exact product positioning.

## Slide 02 — Why Now

- **Generation version:** v2
- **Story claim:** pass
- **Exact English text:** pass
- **Spelling and numbers:** pass — 20.7%, 23.9%, S$913.1M, S$37,053, 53.5%
- **16:9 full-page:** pass
- **Visual style consistency:** pass
- **Dominant proof object:** pass — official-data convergence board
- **Product truth:** pass
- **Human anatomy / UI quality:** pass
- **Safe margins / clipping:** pass
- **Decision:** approved
- **Reason:** All official numbers are legible; `messaging-platform` qualifier and source footer are present; no platform logo remains.

## Slide 03 — Human Tension

- **Generation version:** v1
- **Story claim:** pass
- **Exact English text:** pass
- **Spelling and numbers:** pass
- **16:9 full-page:** pass
- **Visual style consistency:** pass
- **Dominant proof object:** pass — connected daily-decision journey
- **Product truth:** pass
- **Human anatomy / UI quality:** pass
- **Safe margins / clipping:** pass
- **Decision:** approved
- **Reason:** Three recognisable scenarios remain connected to one calm autonomous protagonist without long fake message text.

## Slide 04 — Product Definition

- **Generation version:** v3
- **Story claim:** pass
- **Exact English text:** pass
- **Spelling and numbers:** pass
- **16:9 full-page:** pass
- **Visual style consistency:** pass
- **Dominant proof object:** pass — dual-mode product hub
- **Product truth:** pass
- **Human anatomy / UI quality:** pass
- **Safe margins / clipping:** pass
- **Decision:** approved
- **Reason:** Two inbound modes converge on one shared hub and one explanation-risk-action rail; no outbound WhatsApp path or sample microcopy.

## Slide 05 — Manual KakiSteps

- **Generation version:** v2
- **Story claim:** pass
- **Exact English text:** pass
- **Spelling and numbers:** pass — 1799 correct
- **16:9 full-page:** pass
- **Visual style consistency:** pass
- **Dominant proof object:** pass — capture-understand-act workflow
- **Product truth:** pass
- **Human anatomy / UI quality:** pass
- **Safe margins / clipping:** pass
- **Decision:** approved
- **Reason:** Cover protagonist remains consistent; the flow has one clear action and no medical claim or extra result-screen text.

## Slide 06 — WhatsApp Guard

- **Generation version:** v2
- **Story claim:** pass
- **Exact English text:** pass
- **Spelling and numbers:** pass
- **16:9 full-page:** pass
- **Visual style consistency:** pass
- **Dominant proof object:** pass — QR-to-alert passive pipeline
- **Product truth:** pass
- **Human anatomy / UI quality:** pass
- **Safe margins / clipping:** pass
- **Decision:** approved
- **Reason:** All arrows move toward the Web alert; the page clearly states `Never sends · Never replies · Never marks read`; there is no platform logo or outbound reply path.

## Slide 07 — Senior-First

- **Generation version:** v2
- **Story claim:** pass
- **Exact English text:** pass
- **Spelling and numbers:** pass — 48 px correct
- **16:9 full-page:** pass
- **Visual style consistency:** pass
- **Dominant proof object:** pass — responsive UI and accessibility path
- **Product truth:** pass
- **Human anatomy / UI quality:** pass
- **Safe margins / clipping:** pass
- **Decision:** approved
- **Reason:** Device UI is abstract and readable at thumbnail scale; all visible copy is English and the protagonist controls the phone.

## Slide 08 — Trust

- **Generation version:** v2
- **Story claim:** pass
- **Exact English text:** pass
- **Spelling and numbers:** pass
- **16:9 full-page:** pass
- **Visual style consistency:** pass
- **Dominant proof object:** pass — user-owned control boundary
- **Product truth:** pass
- **Human anatomy / UI quality:** pass
- **Safe margins / clipping:** pass
- **Decision:** approved
- **Reason:** User controls remain inside the ring and explicit non-capabilities remain outside; no certification, surveillance, or endorsement imagery.

## Slide 09 — Technology

- **Generation version:** v2
- **Story claim:** pass
- **Exact English text:** pass
- **Spelling and numbers:** pass
- **16:9 full-page:** pass
- **Visual style consistency:** pass
- **Dominant proof object:** pass — dual-input shared-core architecture
- **Product truth:** pass — WorkBuddy validation rerun passed for four fixtures
- **Human anatomy / UI quality:** pass
- **Safe margins / clipping:** pass
- **Decision:** approved
- **Reason:** Linked-device flow is inbound-only, the shared core is dominant, and no vendor/platform logo or green colour drift remains.

## Slide 10 — Demo

- **Generation version:** v1
- **Story claim:** pass
- **Exact English text:** pass
- **Spelling and numbers:** pass — 167 tests = 115 core/API + 52 Web from the fresh run
- **16:9 full-page:** pass
- **Visual style consistency:** pass
- **Dominant proof object:** pass — two-case product result comparison
- **Product truth:** pass
- **Human anatomy / UI quality:** pass
- **Safe margins / clipping:** pass
- **Decision:** approved
- **Reason:** Fresh lint, typecheck, test, and build evidence supports the working-demo claim; the slide explicitly labels reproducible mock mode and makes no live-user claim.

## Slide 11 — Impact and Roadmap

- **Generation version:** v1
- **Story claim:** pass
- **Exact English text:** pass
- **Spelling and numbers:** pass
- **16:9 full-page:** pass
- **Visual style consistency:** pass
- **Dominant proof object:** pass — autonomy-centred impact map
- **Product truth:** pass
- **Human anatomy / UI quality:** pass
- **Safe margins / clipping:** pass
- **Decision:** approved
- **Reason:** The senior remains in control; the page uses no fabricated KPI, pilot result, partner, or endorsement.

## Slide 12 — Closing

- **Generation version:** v1
- **Story claim:** pass
- **Exact English text:** pass
- **Spelling and numbers:** pass
- **16:9 full-page:** pass
- **Visual style consistency:** pass
- **Dominant proof object:** pass — resolved return to the cover scene
- **Product truth:** pass
- **Human anatomy / UI quality:** pass
- **Safe margins / clipping:** pass
- **Decision:** approved
- **Reason:** The protagonist and HDB setting return with brighter light; the family member remains supportive and does not control the device; the ask is explicit.

## Contact-sheet review

- Same template family at first glance: pass
- Cover and closing echo: pass
- Slides 02, 06, 09, and 10 show distinct proof objects: pass
- Photography, workflow, architecture, demo, and roadmap rhythm: pass
- White/black/violet palette stability: pass
- No three consecutive repeated card grids: pass
- Titles remain legible at thumbnail scale: pass
- Problem → product → trust → evidence → impact → ask chain: pass
- Random logos, watermarks, old project names, and garbled text: pass

## PDF verification

- File opens successfully: pass
- Page count: 12
- Page size: 960 x 540 pt, exact 16:9
- Page order: pass — cover first, closing last
- Strict compiler warnings: none
- First-page render: pass
- Last-page render: pass
- Visible padding, crop, letterbox, or added border: none
- Output SHA-256: `91e99629504e07b06ff1e3debab76b3d83a68dba48257ce28d5efb786d92fc0b`
