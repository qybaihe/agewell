# ---------------------------------------------------------------------------
# KakiSteps SG — Third-party notices and attribution
# ---------------------------------------------------------------------------

KakiSteps SG reuses and adapts code from the following open-source projects.
Modified-file attribution headers are kept in the source files themselves
(such files start with a `// Adapted from shakehandco/WhatsGuard at <commit>` block).

## shakehandco/WhatsGuard

- Repository: https://github.com/shakehandco/WhatsGuard
- Reference commit: `cc2eb89ced7ab4e813417548b3760730bb5e77c1`
- Revision date: 2026-07-15
- License: Apache License 2.0 (LICENSE file retained alongside this project; see below)

WhatsGuard is an Apache-2.0 licensed Electron/TypeScript desktop application
that links WhatsApp through Baileys and runs Gemma locally. KakiSteps SG:

- **Ports / adapts** (with attribution headers): the strictly passive WhatsApp
  bridge lifecycle (QR, `creds.update`, connection state, bounded reconnect,
  `messages.upsert(type=notify)`, envelope normalisation, LID resolution,
  image download, logout/shutdown distinction); phone-number normalisation and
  trusted-number matching; the message pre-filter; the 5-message in-memory chat
  history; risk threshold / de-duplication / false-positive threshold raising;
  the calibrated classification prompt principles and structured verdict shape;
  and the relevant Vitest tests.
- **Does not port**: the Electron UI/IPC/tray layer, the local `llama.cpp`
  model downloader/supervisor, and the upstream activity-logger behaviour that
  records full message bodies.

The full Apache-2.0 license text is provided in
`docs/licenses/APACHE-2.0.txt` (from the WHATWG-compatible Apache 2.0 text
distributed with the WhatsGuard repository).

## WhiskeySockets/Baileys

- Repository: https://github.com/WhiskeySockets/Baileys
- Package: `baileys` on npm, pinned exactly to `7.0.0-rc14` in the lockfile.
- License: MIT License.

Baileys is used as a runtime dependency for the passive WhatsApp Linked
Devices protocol implementation. Its license and copyright are preserved in
its package metadata (`node_modules/baileys/LICENSE`).

## Other notable dependencies and licenses

| Package | License |
| --- | --- |
| Fastify and @fastify/* plugins | MIT |
| React / React DOM / React Router | MIT |
| Vite / Vitest / Playwright (dev) | MIT |
| TypeScript (dev) | Apache-2.0 |
| Zod | MIT |
| Tailwind CSS | MIT |
| p-queue | MIT |
| qrcode | MIT |
| sharp | Apache-2.0 |
| better-sqlite3 | MIT |
| pino | MIT |
| TanStack Query | MIT |

All third-party license texts are available through the npm registry metadata
for each package.
