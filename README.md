# Cash Travel — Repository Documentation

This repository is governed by `CLAUDE.md` and the documents under `docs/`.

## Authoritative reading order
1. `CLAUDE.md` — working constitution and execution rules.
2. `docs/PRODUCT_SPEC.md` — approved V1 product and UX.
3. `docs/FINANCIAL_DOMAIN.md` — financial semantics and invariants.
4. `docs/ARCHITECTURE.md` — technical architecture and boundaries.
5. `docs/SECURITY.md` — privacy/security requirements.
6. `docs/TESTING.md` — verification strategy.
7. `docs/MASTER_BUILD_PLAN.md` — sequential 1→N implementation plan.
8. `docs/PROJECT_STATE.md` — current execution checkpoint.
9. `docs/adr/` — long-lived technical decisions.

If documents conflict, do not guess or silently reinterpret product/financial semantics. Resolve conflicts autonomously when the authoritative precedence is clear; stop only when the conflict requires a product/security/scope decision outside the approved baseline.

## V1 status (2026-10-06)
V1 is implemented and verified through Master Build Plan Step 35 (see `docs/PROJECT_STATE.md` for the evidence log).

Owner-approved extensions after V1 (each with an ADR and device evidence in `docs/PROJECT_STATE.md`):
- OTA updates for TEST builds on the `testing` channel (ADR-0011).
- Whole-trip deletion (ADR-0012, migration 0002).
- Trip documents tab with offline viewer (ADR-0013, migration 0003).
- Optional last four card digits on card expenses (ADR-0014, migration 0004).
- Receipt import from a file — PDF/JPG/PNG/HEIC — next to camera capture (ADR-0015, migration 0005).
- Folders and sub-folders in trip documents; the tab bar "+" opens a Documents add menu on that tab (ADR-0016, migration 0006).
- ☰ menu at the top right (the bottom bar keeps only the blue "+"; trip switching in the menu), moving documents between folders, and a rotate button in the document viewer (ADR-0017, no migration).
- Sticky notes: long press a screen header, an action, a wallet, a document or a folder (or ☰ → "פתק למסך הזה") to stick a note, optionally with a due date; screen notes can be dragged anywhere on the page, resized (size chooser, pinch, corner handle) and folded; "כל הפתקים" in the ☰ menu (ADR-0018, migrations 0007–0008).
Further references:
- `docs/ui/APPROVED_UI_SPEC.md` + `docs/ui/references/` — approved visual contract; `docs/ui/ASSETS.md` — bundled asset provenance.
- `docs/ENVIRONMENT.md` — toolchain, commands, device workflow.
- `docs/release/READINESS-V1.md` — release checklist, known limitations, accepted risks.
- `docs/release/LOCAL_BUILD.md` — reproducible Android release-candidate build (ASCII-path procedure).
- `docs/security/REVIEW-2026-10-06.md` — security/privacy review.
- `CASH_TRAVEL_SENIOR_TECHNICAL_SUPERVISOR_AGENT.md` — supervision and verification protocol.

## Test build (Android)
Current TEST build 5c (1.2.0, same runtime as builds 5/5b, embeds everything through movable sticky notes; install once, then receives OTA updates on the `testing` channel; debug-signed, not a Google Play release): [testing-build-5c](https://github.com/simofe8-png/cash-travel/releases/tag/testing-build-5c) · [direct APK](https://github.com/simofe8-png/cash-travel/releases/download/testing-build-5c/app-release.apk). Earlier on the same runtime: [testing-build-5b](https://github.com/simofe8-png/cash-travel/releases/tag/testing-build-5b). Build 5 (same runtime): [testing-build-5](https://github.com/simofe8-png/cash-travel/releases/tag/testing-build-5). Earlier TEST builds: [testing-build-4](https://github.com/simofe8-png/cash-travel/releases/tag/testing-build-4), [testing-build-2](https://github.com/simofe8-png/cash-travel/releases/tag/testing-build-2).
V1.0.0 (no OTA): TEST / LOCAL release candidate — not a Google Play release, debug-signed: [v1.0.0 release](https://github.com/simofe8-png/cash-travel/releases/tag/v1.0.0) · [direct APK download](https://github.com/simofe8-png/cash-travel/releases/download/v1.0.0/app-release.apk).

## Quick start
```bash
npm install
npm run verify          # lint + typecheck + all tests (financial, SQLite, use-case, UI)
npm run test:live       # optional: contract test against the real FX endpoints (network)
npx expo start          # run in Expo Go (Android)
```
