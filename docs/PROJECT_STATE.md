# Cash Travel — Project State — Execution Checkpoint

## Execution mode
AUTONOMOUS END-TO-END.

PASS is an internal quality gate. Claude does not ask the user for permission between normal Master Build Plan steps. After a verified PASS, Claude updates this file and immediately continues to the next numbered step.

## Current status
**V1 COMPLETE** — all Master Build Plan steps 1–35 PASS (incl. governance reconciliation). Checkpoint: tag `v1.0.0` (`a368089`), published to GitHub. Owner-only items listed below.

Owner-approved extensions since V1, all PASS (sections at the end of this file): OTA testing channel (ADR-0011), trip deletion (ADR-0012), trip documents (ADR-0013), card last four digits (ADR-0014), receipt import from a file (ADR-0015), document folders (ADR-0016), ☰ menu navigation + moving documents + viewer rotation (ADR-0017), sticky notes (ADR-0018, incl. movable/resizable notes). Schema version 8.

## Authoritative next step
None — the Master Build Plan is complete. Future work requires a new product decision (`docs/ROADMAP.md`).

## Last completed build step
Step 35 — Final Repository Hygiene & Clean Verification — PASS.

## Exceptional stop conditions
Stop only when proceeding requires an exceptional gate defined in `CLAUDE.md`: unavailable credentials/secrets/human verification; a new paid action; destructive or irreversible data loss/external action; production/store publication; material scope/security/architecture change outside the approved baseline; or an unresolved blocker after the bounded five-iteration process.

## Update protocol
After every step, update this file with: last PASS step, evidence/commands actually run, important files/migrations, significant decisions/ADRs, unresolved risks, next step, Git/build checkpoint. Never mark a step PASS without evidence.

## Note on this file
The governance update of 2026-10-06 replaced this file with the planning-baseline template ("Implementation has NOT started"). That did not match the repository (Steps 1–27 committed, see `git log`), so the step log below was restored from the last committed checkpoint and the reconciliation recorded.

## Step log

### Step 1 — Bootstrap & governance — PASS (2026-10-06)
- Implemented: Expo SDK 57 blank-TypeScript scaffold (RN 0.86.3, React 19.2.3, TS 6.0); Jest (`jest-expo`), ESLint (`eslint-config-expo`, `no-console` error), strict tsconfig; scripts `lint`, `typecheck`, `test`, `verify`; Git repo (`main`, LF via `.gitattributes`); `docs/ENVIRONMENT.md`.
- Evidence: `npm run lint` → 0 problems; `npm run typecheck` → clean; `npm test` → 1/1 pass. Baseline app bundled by Metro (708 modules) and rendered on the physical Galaxy A54 (Android 16) in Expo Go 57.0.9 — screenshot inspected (static template screen). Verification level: automated + physical device (Expo Go).
- Decisions: template LICENSE/AGENTS.md/.claude not imported (CLAUDE.md governs). Native builds require an ASCII-path copy (documented in ENVIRONMENT.md, proven on this machine by a sibling project).
- Risks: low free disk (~7.5 GB) for the later native release build.

### Step 2 — Architecture skeleton — PASS (2026-10-06)
- Implemented: src/{domain,application(+ports),data,infrastructure,ui,composition}; synchronous `SqlDatabase` port; ESLint layer-boundary rules; ADR-0001.
- Evidence: violation probes (domain→react, domain→data, ui→infrastructure, ui→expo-sqlite) produced 4 `no-restricted-imports` errors; probes deleted; `npm run lint` clean; `npm run typecheck` clean. Verification level: static/automated.
- Decision: node:sqlite for tests (zero added deps), sync SQL port (ADR-0001).

### Step 3 — Money & currency foundation — PASS (2026-10-06)
- Implemented: src/domain/money/{currency,decimal,money}.ts — 36 ISO-4217 currencies with Hebrew names; safe-integer minor-unit Money; BigInt Decimal; strict parser; exact string formatting; single-rounding (half away from zero) conversion incl. cross-rate ratio; derived effective rate. ADR-0002.
- Evidence: `npm run verify` → lint clean, typecheck clean, 55/55 tests (ILS/USD/EUR/THB/JPY/KRW/JOD). grep for parseFloat/toFixed/Math.round in src/domain → none. Verification level: automated.

### Step 4 — SQLite foundation & migration framework — PASS (2026-10-06)
- Implemented: expo-sqlite (~57.0.3, config plugin) adapter `src/infrastructure/sqlite/ExpoSqliteDatabase.ts`; test adapter `src/testing/NodeSqliteDatabase.ts` (node:sqlite); `src/data/db/transaction.ts` (BEGIN IMMEDIATE/COMMIT, nested savepoints, rejects async callbacks); `src/data/db/migrate.ts` (ordered 1..N, one atomic transaction per migration incl. PRAGMA user_version + schema_migrations row, downgrade refusal, FK on + foreign_key_check); composition `openAppDatabase()` (WAL).
- Evidence: `npm run verify` → 67/67 tests incl. 12 SQLite integration tests: clean install, repeat startup on a reopened file DB, upgrade from earlier schema with data preserved, failing migration fully rolled back then fixed upgrade succeeds, downgrade refused, FK enforced, all-or-nothing transaction rollback (FK failure and thrown error), nested savepoints. Physical device (A54, Expo Go): two cold starts show `db ok: schema 0->0, fk=1`.
- Decision: Metro must not run with CI=1 during device work (disables file watching → stale bundle).

### Step 5 — Core database schema — PASS (2026-10-06)
- Implemented: migration 0001 `core_schema` (13 STRICT tables, indexes, integrity triggers, built-in category seed). ADR-0003.
- Evidence: `npm run verify` → 79/79 tests (12 schema tests). Device (Expo Go, A54): DB at schema 1 with fk=1 across two cold starts.

### Step 6 — Ledger Engine — PASS (2026-10-06)
- Implemented: src/domain/ledger (types, validateDraft, cashEffects, isExpense); LedgerRepository port; SqliteLedgerRepository (atomic record/revise/softDelete/setActualCharge, derived balances, revisioned immutable entries, history snapshots, actual charge preserved across edits, integrity audit); architecture guard test (sole writer of financial tables; no stored balance).
- Evidence: `npm run verify` → 115/115. Includes the full FINANCIAL_DOMAIN worked example, negative cash, injected failures (CHECK after entries written, 2nd FX leg I/O failure, history write failure) leaving zero effect, edits/soft delete/history, 5×60-step randomized model check of the balance equation, tamper detection. Guard probe: a file with `UPDATE ledger_entries` made the guard fail; removed.
- Correction: the guard regex initially lost its backslashes (template literal) and passed vacuously — found by the probe, fixed with String.raw.

### Step 7 — Opening balances & trip lifecycle — PASS (2026-10-06)
- Implemented: src/domain/time (local-date/occurrence helpers), src/domain/trip (validation, status, day count/number, elapsed days, default trip choice); ports Clock, UnitOfWork, TripRepository; SqliteTripRepository, SqliteUnitOfWork; TripService (createTrip atomic with openings, updateTripDetails, setOpeningBalances via ledger revisions, list/get/current/select).
- Evidence: `npm run verify` → 134/134. Trip creation atomic incl. injected mid-write failure; detail edits leave transactions & ledger entries byte-identical; opening balance changes produce EDIT/DELETE/CREATE history; current/upcoming/completed + selection + fallback; device-offset date boundary.

### Step 8 — Expense Engine — PASS (2026-10-06)
- Implemented: src/domain/expense (built-in keys, custom-category validation, icon set); ports CategoryRepository, CardRepository (no credential fields); SqliteCategoryRepository, SqliteCardRepository (archive-only); ExpenseService (add/edit, reference checks incl. archived category/card rules, per-trip fast-entry defaults); CategoryService (custom create/rename, delete with reassignment to Other or chosen category through Ledger revisions, atomic).
- Evidence: `npm run verify` → 150/150. Cash expense −wallet; credit expense no cash effect; both isExpense; negative wallet allowed; defaults remembered per trip; reassignment audited (EDIT history), no cash effect, atomic under injected failure.
- Decision: custom categories are global (shared across trips); a deleted custom category is archived so historical/soft-deleted references stay valid.

### Step 9 — FX Exchange Engine — PASS (2026-10-06)
- Implemented: src/domain/fx/exchange.ts (exchangeRateView: both directions, 8 dp, natural ≥1 display direction); FxExchangeService (exchange/editExchange via Ledger).
- Evidence: `npm run verify` → 159/159. Both wallets change atomically (2nd-leg injected failure → no change); received wallet auto-created; never isExpense; same-currency/zero/unsupported rejected; edit replaces both legs; precision across exponents (ILS/JPY/JOD/IDR).
- Decision: the actual given/received amounts are the persisted snapshot of an exchange; the effective rate is derived on read (no redundant stored rate). Reference-rate snapshots belong to Step 12.

### Step 10 — ATM Withdrawal Engine — PASS (2026-10-06)
- Implemented: src/domain/atm (atmCardDebit = principal + fee, atmFeeCost = fee only); AtmService (withdraw/editWithdrawal); every ATM withdrawal is card-funded (card optional/unspecified) and carries a card_charges row with the known local-currency debit; estimate UNAVAILABLE until the Card Cost Engine (Step 13); actual entered via setActualCharge.
- Evidence: `npm run verify` → 166/166. Principal +only its wallet (USD/ILS untouched), not isExpense, fee never touches cash, debit = principal+fee, zero fee normalized to none, actual separate and cash-neutral, edit preserves actual, invalid fee currency/amount/card rejected, soft delete removes cash.
- Decision: the local ATM fee is a trip cost (reported separately as ATM fees; reporting ADR at Step 14), never an EXPENSE transaction and never a cash effect.

### Step 11 — Cash Adjustment & reconciliation — PASS (2026-10-06)
- Implemented: ReconciliationService — adjust (signed delta), editAdjustment, difference, reconcile (counted cash → derived delta; no-op when equal).
- Evidence: `npm run verify` → 173/173. Adjustments are CASH_ADJUSTMENT ledger events with CREATE history, not expenses; reconcile fixes negative wallet to counted 0; found cash in new currency; edit/soft delete restore derived balance; repository scan finds no setBalance/updateBalance-style API; no balance column (architecture guard).

### Step 12 — FX reference provider abstraction & offline cache — PASS (2026-10-06)
- Implemented: domain fx/reference (EUR pivot, window policy, resolveQuote, convertWithQuote); ports FxRateProvider, FxRateRepository; SqliteFxRateRepository; infrastructure FrankfurterProvider (ECB, primary), CurrencyApiProvider (secondary), http helpers; FxRateService (sync quote/convert, async tolerant refresh). ADR-0004.
- Evidence: `npm run verify` → 205/205 (offline). `npm run test:live` → 2/2 against real Frankfurter + currency-api endpoints.
- Corrections: two expected values in my tests were hand-miscalculated (code correct; re-derived 7725.02); jest-expo mocks global fetch → live test uses node:https.

### Step 13 — Card Cost Engine & rule model — PASS (2026-10-06)
- Implemented: src/domain/card (rule-set model/validation, classifications, version compare, estimateCardCharge); bundled rule set 2026.10.1 (issuer fees null = unverified); CardRuleRepository + SqliteCardRuleRepository; CardService (validated card management); CardCostService (install/validate rules, offline estimate); ExpenseService (card estimate + DCC `chargedIn`) and AtmService (estimate of principal+fee) integrated. ADR-0005.
- Evidence: `npm run verify` → 228/228. Hardcoded-fee guard probe failed as expected, then restored.
- Fix found by tests: FxRateService ignored cached rates from sources not configured as providers → now preference-ordered but inclusive.
- Corrections: several hand-computed expectations replaced by exact BigInt-derived values.
- Risk: no verified issuer fee defaults; documented; users can classify cards.

### Step 14 — Reporting Engine — PASS (2026-10-06)
- Implemented: src/domain/reporting (CostItem/Total/TripSpending, summarizeSpending, exact average); ReportingQueries port + SqliteReportingQueries (SQL-aggregated cost rows, activity currencies); ReportingService (spending, wallets, approximateEquivalent, rateNeeds). ADR-0006.
- Evidence: `npm run verify` → 239/239. Scenario covers pre/during/post-trip, today, average/day (partial), categories (zero hidden, unavailable visible), cash vs card, actual>estimate, derived estimate after late rates without mutation, reporting-currency change with byte-identical financial tables, wallet negatives, no budget fields.

### Step 15 — App design system & RTL shell — PASS (2026-10-06)
- Implemented: Expo Router shell (src/app), tokens + components, Hebrew strings, LTR-isolated money/date formatting, AppProvider/useQuery, shared composition `createServices` (app + tests), device container, startup error screen, placeholder screens. ADR-0007.
- Evidence: `npm run verify` → 247/247 (incl. 8 navigation tests). `npx expo-doctor` 21/21. Physical A54 / Expo Go: redirect to Trip Setup and RTL rendering inspected via screenshot (before fix: LTR because Expo Go isRTL=false; after root direction: correct RTL).
- Issues fixed: react-dom 19.3 peer conflict (overrides pin), missing expo-asset/expo-font native peers, RNTL 14 async render vs renderRouter, intermittent cold-render timeout.
- Note: the tab bar itself is verified by automated test here; on-device tab verification happens in Step 16 once a trip can be created through the real UI.

### Step 16 — Screen 1: Trip Setup — PASS (2026-10-06)
- Implemented: TripSetupScreen (create/edit via `?tripId=`, name, RTL calendar date fields, reporting currency picker default ILS, opening-balance rows with per-row validation, approximate starting equivalent with honest "no rate yet"), pickers (CurrencyPicker, CurrencyButton, AmountInput, CalendarSheet, DateField), useRateRefresh (background, never on save path), TripService.updateTrip (atomic details + openings).
- Evidence: `npm run verify` → 255/255 incl. 4 Trip Setup UI tests (create → ledger opening balance; validation saves nothing; no-rate message; edit = audited EDIT revision). Physical A54 (Expo Go): created "Thailand" with 7,000 THB + 300 USD through the UI; live ECB refresh produced ≈ ₪1,554.87 (hand-checked: 636.18 + 918.69); app moved to the tab shell, tab order RTL.
- Fixes found: parser read "7,000" as a decimal (ADR-0002 amended: 3-digit comma groups are thousands); footer and tab bar overlapped Android navigation (bottom insets); date fields wrapped (compact month names).

### Step 17 — Screen 2: Home — PASS (2026-10-06)
- Implemented: HomeScreen (trip header + day line, contextual trip-switcher sheet with "new trip", wallet cards opening/current/≈reporting, negative-wallet banner with FX/ATM/adjustment quick actions, today and trip totals with unavailable/estimated notes, recent actions), ActionRow + presentAction, JournalQueries/JournalService (list + limit only), background rate refresh.
- Evidence: `npm run verify` → 261/261 incl. 4 Home UI tests asserting displayed values equal ReportingService/ledger outputs, negative banner + quick action → /add, trip switching, empty states. New architecture guards: UI/app never import money arithmetic or ledger/reporting computation (probe verified); no control characters in source. Physical A54: Home rendered with live-rate equivalents, RTL correct.
- Fix: a guard written through a shell `node -e` lost escapes (literal backspace chars) and passed vacuously; caught by probe, rewritten with the Write tool, plus a control-character guard.

### Step 18 — Screen 3: Add Action — PASS (2026-10-06)
- Implemented: AddActionScreen — Expense (big amount, category grid, Cash / configured cards / unspecified card, remembered defaults), FX (given/received with live derived rate), ATM (received + optional local fee + funding card), Cash Adjustment under "more actions" (counted cash → derived difference via ReconciliationService); advanced details: date (calendar) + time, description, place, note, DCC "charged in another currency" (+optional amount). Mode/currency deep-link params used by Home quick actions. TripService.nowOccurrence/offsetMinutes so UI never reads the device clock.
- Evidence: `npm run verify` → 268/268 incl. 7 Add Action UI tests (minimal expense flow = amount → category → save; card+DCC; FX two legs + rate text; ATM fee; adjustment difference; validation saves nothing; chosen local time). Physical A54: 850 THB cash food + 400 USD cash shopping entered through the UI → THB ฿6,150, USD −$100 in red with banner + quick actions, today ₪1,302.17 (hand-checked 77.25 + 1,224.92).
- Dev note: Fast Refresh keeps the composed services singleton; after changing service classes, cold-start Expo Go (seen as "undefined is not a function", gone after cold start). Not applicable to release builds.

### Step 19 — Screen 4: Journal — PASS (2026-10-06)
- Implemented: JournalFilter (search over description/place/note with literal %/_ via LIKE ESCAPE '!', category, type, payment) in SQL; JournalService.days (newest first, grouped by local date); ReportingService.dailyExpenseTotals (EXPENSE only); JournalScreen (search, filter sheet, removable active-filter chips, day sections with expense totals, `?category=` entry).
- Evidence: `npm run verify` → 278/278 incl. 7 journal application tests (order, local-day grouping incl. late-night, EXPENSE-only daily totals excluding FX/ATM principal and ATM fees, search, combinable filters, deleted excluded) and 3 Journal UI tests. Physical A54: journal day header "הוצאות: ₪1,302.17" (openings excluded), RTL rows.
- Decision: day totals are the day's full EXPENSE spending regardless of active filters (spec: daily totals count EXPENSE transactions).

### Step 20 — Screen 5: Action Details — PASS (2026-10-06)
- Implemented: ActionDetailsScreen (adaptive per type, card-charge section with estimate + fee-status explanation + rate provenance + actual-charge entry, change history, edit, soft delete with confirmation, deleted state); TransactionService (details/history, setActualCharge, delete with hook point for receipts); LedgerRepository.history; Add Action edit mode (`/add?edit=<id>`, prefilled, type immutable, keeps original occurrence unless changed, signed delta for adjustments; opening balances edit via Trip Setup).
- Evidence: `npm run verify` → 283/283 incl. 5 Action Details UI tests (details/history; edit leaves exactly one active entry set and keeps time; actual charge preferred by reporting and cash-neutral; soft delete removes from balances/journal/reports with CREATE→DELETE history; deleted state not editable). Physical A54: edited the USD expense via Details→Edit; history "נוצר/נערך", original time kept, USD wallet re-derived to $50.00.
- Deferred by plan: receipt controls are attached in Step 23 (receipt lifecycle).

### Step 21 — Screen 6: Summary — PASS (2026-10-06)
- Implemented: SummaryScreen — total trip cost, during trip, today, average/day (only once the trip started; partial flag), pre/post-trip when present, category tiles (zero-spend hidden, largest first) → `/journal?category=`, ATM-fees tile, cash vs credit bar; all values from ReportingService; no budget concept.
- Evidence: `npm run verify` → 287/287 incl. 4 Summary UI tests (every figure equals ReportingService output; zero-spend tiles hidden; no budget/remaining text in the rendered tree; tile → filtered Journal; empty state, no average before trip). Physical A54: total ₪842.82 = ₪77.25 + ₪765.57 (hand-checked).

### Step 22 — Screen 7: Settings & trip/card configuration — PASS (2026-10-06)
- Implemented: SettingsScreen (trip edit entry → Trip Setup, reporting-currency picker, new trip, card list + CardSheet [issuer, optional nickname, one fee classification UNKNOWN/NO_FOREIGN_FEE/FEE_PERCENT, billing currency, archive], CategoriesSheet [create/rename/icon, delete with reassignment to Other], privacy note). App lock and PDF entries are added by Steps 24/25.
- Evidence: `npm run verify` → 293/293 incl. 6 Settings UI tests (card row has only identity columns; invalid fee % rejected; reporting-currency change leaves transactions identical; category delete reassigns via ledger; edit-trip entry; exactly seven screen routes). Physical A54: Isracard "no FX fee" card added through the sheet, listed RTL.

### Step 23 — Receipt camera & private-file lifecycle — PASS (2026-10-06)
- Implemented: expo-image-picker + expo-file-system (SDK-matched); ports ReceiptStore/ReceiptCamera; SqliteReceiptRepository; ReceiptService (attach/replace/remove/cleanup, capture); ExpoReceiptStore + expoReceiptCamera; delete hook (after commit); startup cleanup; ReceiptSection (Action Details) and capture-before-save in Add Action; app.json image-picker plugin (no microphone) + blockedPermissions. ADR-0008.
- Evidence: `npm run verify` → 305/305 (incl. 9 lifecycle + 3 receipt UI tests). Physical A54: on-demand permission dialog, real capture, thumbnail, persistence across cold restart, preview, delete. Limitation: Expo Go is not debuggable, so private files were not listed on-device; DB/file consistency is proven by tests.

### Step 24 — Optional device authentication — PASS (2026-10-06)
- Implemented: expo-local-authentication (biometrics with device-credential fallback; no custom PIN); DeviceAuth port + expoDeviceAuth; AppLockService (enable/disable require auth; locks at cold start and after ≥60 s in background; unavailable device auth never locks the owner out); LockGate overlay in the root layout; Settings switch.
- Evidence: `npm run verify` → 315/315 incl. 7 AppLockService + 3 LockGate tests (off by default, enable needs success, cannot enable without device security, re-lock threshold, failed auth keeps lock, recovery when auth disappears, disable needs auth). Physical A54 (Expo Go): toggling showed the "no screen lock on device" explanation and the switch stayed off; `adb shell locksettings verify` confirms the phone has no secure credential, so this is the correct real behavior.
- Pending owner check (Step 30): positive unlock with the owner's real fingerprint/PIN needs the owner to set a device screen lock — not changed by Claude on a personal phone.

### Step 25 — Professional PDF trip report — PASS (2026-10-06)
- Implemented: expo-print + expo-sharing; PdfExporter port + expoPdfExporter (base64 → named cache file → share sheet; old reports cleaned before export and at startup); TripReportService; Hebrew RTL A4 template with escaping; Settings export entry. ADR-0009.
- Evidence: `npm run verify` → 319/319 (4 report tests). Physical A54: share sheet with CashTravel-Thailand.pdf (not sent to anyone). Headless-Edge rendering of the template inspected; totals/averages/daily totals/wallets hand-checked.
- Fix found on device: moving the printer output failed in Expo Go ("Missing READ permission") → write from base64 into our cache.

### Step 26 — Offline & lifecycle hardening — PASS (2026-10-06)
- Fixed: background rate refresh never retried after an offline failure → useRateRefresh now also retries on app foreground (single-flight).
- Added src/application/offline.test.ts: full workflow (trip, cash/card expense, FX, ATM, reconcile) with a failing network provider; honest unavailable reporting; restart on a reopened file DB (process death) with identical state; back online → rates + derived card estimate fill in while transactions/ledger/card_charges stay byte-identical; cached rates work offline again; timezone change mid-trip keeps day grouping, "today" follows device offset.
- Evidence: `npm run verify` → 324/324. Physical A54 in airplane mode with Wi-Fi off (ping: network unreachable; DNS fails): cold start, expense saved via UI, USD wallet −$70 with banner, totals from cached rates; connectivity then restored (airplane off, Wi-Fi on, ping OK).

### Step 27 — Security & privacy hardening — PASS (2026-10-06)
- Review: docs/security/REVIEW-2026-10-06.md (12 areas). Fixed: Android Auto Backup disabled (allowBackup=false); unused VIBRATE permission blocked. Accepted with rationale: exported launcher activity + prefill-only deep links; moderate decode-uri-component DoS (fix only in next SDK); no FLAG_SECURE.
- Evidence: introspected manifest → permissions INTERNET, USE_BIOMETRIC, USE_FINGERPRINT; allowBackup=false. Greps: no http://, secrets, eval; console only one error-message warn; SQL fully parameterized. `npm run verify` → 324/324.
- Follow-up: verify the final merged manifest (library manifests incl. CAMERA) on the RC build (Step 32).

### Step 28 — Migration & data-integrity hardening — PASS (2026-10-06)
- Implemented: pre-upgrade snapshot (`needsUpgrade` + `backupDatabase` = `VACUUM INTO`, never overwrites) taken by `openAppDatabase` before any pending migration; migration-runner support for SQLite table rebuilds (`rebuildsTables`: FKs off outside the transaction, `foreign_key_check` must be clean before commit, enforcement always restored); `IntegrityService` + `SqliteIntegrityQueries` (quick_check, FK check, ledger vs cashEffects, misplaced card charges, cross-trip entries). ADR-0003 amended.
- Evidence: `src/data/db/upgrade.test.ts` (8 tests) on a populated v1 DB (every transaction type, edits, soft delete, card charge, receipt, FX cache): add-column + table-rebuild upgrades preserve every record and balance; failing upgrade rolls back completely; orphaning rebuild refused with FKs still on; snapshot is a complete openable copy; fresh DB takes no snapshot; FX cache rebuildable; tampering detected. `npm run verify` → lint 0, typecheck clean, 338/338 tests (35 suites).

### Governance reconciliation — supervisor protocol + approved UI pack — PASS (2026-10-06)
Trigger: the user added `CASH_TRAVEL_SENIOR_TECHNICAL_SUPERVISOR_AGENT.md`, `docs/ui/APPROVED_UI_SPEC.md` + 8 reference PNGs, and UI-gate rules in CLAUDE.md / START_CLAUDE.md / MASTER_BUILD_PLAN.md / PRODUCT_SPEC.md. The updated ARCHITECTURE / FINANCIAL_DOMAIN / SECURITY / README no longer carry the implementation notes appended in earlier steps; the user's versions are kept as-is (the same facts live in ADR-0001…0010 and docs/security/REVIEW-2026-10-06.md).
- **Preserved (compliant):** all domain/financial engines, ledger, schema + migrations, repositories, services, FX/card/reporting semantics, receipts, PDF, app lock, offline behavior, seven-screen routing, RTL strategy, every behavioral test.
- **Non-compliant → corrected:** the visual system of all seven screens did not follow the approved references (beige/teal notebook look, no travel-photo headers, no flags, ".00" amounts, verbal dates). Reworked to the reference composition with no behavior change: new tokens; `PhotoHeader` (bundled CC0 photo, docs/ui/ASSETS.md); `Flag` (emoji); reference-style rows, wallet cards, mode tiles, category/payment tiles, 2×2 detail grid, conversion card, receipt tiles, category bars, grouped settings; bottom nav per spec. Display-only: exact zero-fraction trimming, `dd.mm.yyyy` dates, reference equivalents via new `ReportingService.equivalent()` / domain `quoteRate` (cached rates, never on a save path). Dead `Placeholder.tsx` removed. PDF export shared by Settings and Summary (`useReportExport`). ADR-0010; ADR-0007 amended.
- **Deliberate deviations (written spec beats old mockup content):** no budget/"remaining", no Duplicate action, no notifications/language/country rows, no card numbers/brand logos, no Summary recent list/balance card, no Journal currency strip — listed in ADR-0010.
- **Evidence:** `npm run verify` → lint 0 warnings, typecheck clean, 338/338 tests (new: display-format/flag rules, exact `equivalent()` rate). Physical Galaxy A54 (Android 16, he-IL, user font scale 1.3) via Expo Go, live data, each screen compared with its reference: Home, Journal, Add Action (expense + ATM modes), Action Details, Summary, Settings, Trip Setup (edit). Deviations found on device and fixed: truncated labels at 1.3 font scale, oversized Settings photo, bidi order in the conversion line, duplicated subtitle.
- **Git:** branch `main`, no remote; governance docs and reconciliation committed locally (see git log).

### Step 29 — Full automated regression gate — PASS (2026-10-06)
- Added `src/regression.test.ts`: the supervisor §14 matrix as one deterministic trip with exact hand-computed figures at every stage — opening THB/USD/EUR; cash vs credit expense; USD→THB exchange; card-funded THB ATM withdrawal with local fee; ±cash adjustments; negative EUR cash; edit; soft delete; pre-trip expense (total ₪2,762 vs during ₪762); VND without rate (saved, reported unavailable); later rate enrichment (+₪16, transactions/ledger/card_charges byte-identical); custom category create→use→delete-to-Other; reporting currency ILS→USD→ILS (₪2,788 ↔ $697, originals unchanged); second trip isolation and current-trip switch. Ledger consistency + IntegrityService checked after each stage.
- Evidence: `npm run verify` → lint 0 warnings, typecheck clean, 352/352 tests in 36 suites; no skipped/focused/todo tests (grep). `npm run test:live` (real ECB/Frankfurter + currency-api endpoints) → 2/2. Verification level: automated (+ live network contract test).

### Step 30 — Android physical-device acceptance QA — PASS (2026-10-06)
Physical Galaxy A54, Android 16, Hebrew/RTL, font scale 1.3, Expo Go 57.0.9 (Metro over `adb reverse`), redesigned UI. New trip "QA" driven end to end through the UI (adb taps by testID; values read from the accessibility tree):
| Scenario | Result |
| --- | --- |
| Trip setup with opening THB 5,000 / USD 200 | Home ฿5,000 / $200 |
| Cash expense 300 THB (food) | THB 4,700 |
| Credit expense 1,200 THB (Isracard) | cash unchanged ฿4,700; card estimate ₪109.06 "no FX fee", ECB source/date |
| FX: gave $100, received ฿3,200 | ฿7,900 / $100; effective rate "1 USD = 32 THB"; not in spending |
| ATM card-funded ฿2,000 + local fee ฿220 | ฿9,900 (fee not cash) |
| Negative cash: $500 cash expense | −$400 in red + guidance banner; saved |
| Cash adjustment (counted $0) | difference +$400 shown and recorded; $0 |
| Receipt | camera permission flow → real capture → thumbnail on the card expense |
| Actual card charge ₪112.40, then edit amount → ฿1,250 | actual preserved; history: created / actual / edited |
| Soft delete of the $500 expense | removed from journal; USD re-derived to $500 |
| Journal | day total ₪139.66 = expenses only (₪27.26 + actual ₪112.40) |
| Offline: airplane on + Wi-Fi off (ping unreachable), cold start, add $150 expense | saved; $350; connectivity, Wi-Fi and Bluetooth restored to prior state |
| Reporting currency ILS→USD→ILS | Summary $202.13 (categories/percent in USD), back to ILS |
| PDF | share sheet with CashTravel-QA.pdf (dismissed; nothing sent) |
| Restart | cold start: trip and balances identical |
| Optional app lock | device has no screen lock → correct explanation, switch stays off |
- Defects: none in the app. (One operator input error during editing — text inserted before the old value — was corrected through the same edit flow; it exercised edit + history.)
- **Owner-only pending check:** positive biometric/PIN unlock on a phone with a configured screen lock. The test phone is the owner's personal device without a secure lock; Claude does not change its security settings. The positive path is covered by automated AppLockService/LockGate tests (enable requires auth, relock after 60 s, failed auth keeps lock).

### Step 31 — Release-readiness audit — PASS (2026-10-06)
- Checklist and known limitations: `docs/release/READINESS-V1.md` (scope, excluded features, permissions, security, dependencies, migrations, versioning, build config, assets, docs).
- Fixed: launcher/adaptive/monochrome/favicon icons were still the Expo template art → generated Cash Travel icon (blue tile, suitcase + coin; SVG rendered with sharp run from the session scratchpad, not a project dependency); adaptive background #1565F0; explicit `android.versionCode: 1`.
- Evidence: scope grep clean; 7 screen routes; `npx expo-doctor` 21/21; `npm ls` clean; `npm audit --omit=dev` 63 advisories, all build/test tooling except accepted runtime decode-uri-component; `npx expo config` resolves versionCode 1 / new background.
- Noted for Step 35: `assets/splash-icon.png` is referenced nowhere (template leftover).

### Step 32 — Release candidate build — PASS (2026-10-06)
- Source revision: `a65917d5146d10c68febad10b393b9639075300f` (Step 31 commit; working tree clean apart from the new build doc). Built from the ASCII mirror `C:ctb` per `docs/release/LOCAL_BUILD.md`: `expo prebuild --platform android --no-install` → `gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a` → BUILD SUCCESSFUL in 1 h 18 m.
- Artifact: `app-release.apk` 46,512,900 bytes, SHA-256 `23910c388f845dbf751f265247549eeb8109805b443b802fb59d719ffc26e1a3`; package com.cashtravel.app, versionCode 1, versionName 1.0.0, compile/target SDK 36, native code arm64-v8a. Signed with the template debug key (installation testing only).
- Merged manifest (aapt2): permissions INTERNET, USE_BIOMETRIC, USE_FINGERPRINT, CAMERA (image picker, requested at runtime) + the platform's non-exported dynamic-receiver permission; allowBackup=false; only MainActivity exported; all providers/crop activities exported=false; expo-updates disabled.
- Device (A54): fresh install → native RTL first-run Trip Setup with the new icon/visual system; trip "RC" + opening ฿1,000 + ฿250 cash expense → ฿750, live ECB rate (≈ ₪22.70); `adb install -r` upgrade-in-place (lastUpdateTime changed) → data intact after relaunch.
- Not done (owner gate): production signing/upload keystore and store publication.

### Step 33 — Final V1 handoff — PASS (2026-10-06)
- Updated: README (V1 status, document map, quick start), ARCHITECTURE (implementation map), FINANCIAL_DOMAIN (implementation notes), SECURITY (implementation status + release manifest), TESTING (where each suite lives), ADR index (0001–0010). Known limitations and accepted risks: `docs/release/READINESS-V1.md`. Operations: `docs/ENVIRONMENT.md` (dev/device) and `docs/release/LOCAL_BUILD.md` (RC build). The user's governance text in these documents is unchanged; only sections were appended.
- Recovery check: a new session following CLAUDE.md's reading order reaches this file, whose step log records every decision, command and evidence; no chat history is needed.
- V1 checkpoint: the final Step 35 commit, tagged `v1.0.0` locally (not pushed).

### Step 34 — Lean Architecture Audit — PASS (2026-10-06)
- Report: `docs/release/LEAN_AUDIT-V1.md` (19 runtime deps each justified, incl. required router/icon peers; ports/services/useQuery kept with reasons; runtime checks: no background work/analytics, offline save path, bounded startup, indexed per-trip queries).
- Removed dead code: `subtract`, `negate`, `sum`, `isNegative`, `isZero`, `isPositive`, types `PaymentMethod`, `CategoryIcon` (no production references; exact-addition test kept via `add`). Dependencies removed: none (none unused).
- Evidence: dependency import/peer scan; exported-symbol reference scan; `npm run verify` → lint 0, typecheck clean, 352/352.

### Step 35 — Final Repository Hygiene & Clean Verification — PASS (2026-10-06)
**Removed (evidence-based):**
- `assets/splash-icon.png` — Expo template image referenced by no config, code or build file (app.json/src grep; prebuild has no splash plugin).
- `.expo/` — git-ignored Metro/Expo dev cache (regenerated on `expo start`).
- `C:ctb` — ASCII build mirror + Gradle/NDK intermediates (~3+ GB) created for Step 32; fully reproducible via `docs/release/LOCAL_BUILD.md`; the RC was already verified and installed.
- Temporary files outside the repo: `/tmp/ps_old.md` (state restore helper), the export test output, session scratch helpers/screenshots/sharp install (session temp dir).
- Stopped every background process started during the work (Metro instances on :8081, adb watcher); `adb reverse` mappings removed.
- Dead code (Step 34): eight unused money/ledger helpers/types; (reconciliation) `Placeholder.tsx`.

**Retained (intentionally):**
- `src/testing/**` — test harness (node:sqlite adapter, fakes, fixtures) used by the suites; excluded from the app bundle.
- `*.live.test.ts` — opt-in live FX contract test (`npm run test:live`), excluded from CI by jest config.
- `assets/favicon.png` — referenced by `app.json` (web config).
- `docs/ui/references/*.png` — approved visual contract (user-provided, authoritative).
- `docs/release/*`, `docs/security/*` — release checklist, build guide, lean audit, security review.
- Outside the repo, not ours to delete: `C:ak-sdk`, `C:ak-jdk`, `C:ak-gradle` (sibling project's toolchain; used read-mostly as build caches). On the phone: the RC app `com.cashtravel.app` (installed for owner testing; contains trip "RC") and Expo Go dev data (trips Thailand/QA) — owner's device data, left in place.

**Dependencies removed:** none (all 19 runtime + dev dependencies are used/required — Step 34).

**Final repository status:** working tree clean after commit; no known disposable development artifacts remain in the repository; `.gitignore` covers node_modules, .expo, native folders, keys/keystores and local env files.

**Post-cleanup verification:**
- `npm ci` (clean dependency install from the lockfile) → success.
- `npm run verify` → lint 0 warnings, typecheck clean, **352/352 tests in 36 suites** (financial engines, SQLite migrations/upgrades, regression matrix, offline/lifecycle, UI/navigation).
- `npx expo-doctor` → 20/21: the one failing check reports six SDK-57 patch releases published after the RC (expo 57.0.27, expo-asset 57.0.19, expo-constants 57.0.21, expo-linking 57.0.12, expo-router 57.0.25, expo-sqlite 57.0.4). Intentionally not upgraded after device/RC verification (the lockfile pins the verified versions); routine maintenance item.
- `npx expo export --platform android` → production Hermes bundle built (3.6 MB).
- Physical A54 (Expo Go) cold start of the final code → Home renders with persisted data.
- Native RC (Step 32) remains representative: no native dependency or config change since, except removing an unreferenced asset.

## Owner-only items (not blockers for V1 completion)
1. Positive app-lock unlock on a phone with a configured screen lock (automated tests cover it).
2. Production signing keystore and any store publication.

## Remote repository (2026-10-06)
- GitHub: https://github.com/simofe8-png/cash-travel (public since 2026-10-06, after a full-history scan: no keys/secrets/env/databases/receipt photos/machine paths; commit author email is the owner's public attribution) — remote `origin`, branch `main`; the remote development source of truth from now on.
- Pushed: full history of `main` (HEAD `a368089` at publication) and tag `v1.0.0`.
- Release: https://github.com/simofe8-png/cash-travel/releases/tag/v1.0.0 — pre-release "TEST / LOCAL RC (not a Google Play release)", asset `app-release.apk` (46,512,900 bytes, SHA-256 `23910c38…e1a3`, built from `a65917d`; recovered byte-identical from the verified installation on the A54 because the build mirror had been cleaned).
- Public direct APK download (no GitHub sign-in): https://github.com/simofe8-png/cash-travel/releases/download/v1.0.0/app-release.apk
- Pre-publication checks: clean tree; tag = HEAD; no key/keystore/env/db/apk/log/native/cache file in any commit (history name + content scan); post-publication: remote file list identical to `git ls-files` (211 files), remote main/tag SHA = local, release asset downloaded and hash-matched.

## OTA development workflow — EAS Update `testing` channel (2026-10-07) — PASS
- Inspection: V1.0.0 had no expo-updates/eas.json/runtimeVersion → not OTA-capable; one new native TEST build was required.
- Configured (ADR-0011): expo-updates 57.0.25; EAS project `@vr47252/cash-travel` (`7ff7a901-7dfa-4d45-b197-d4693eee800e`); channel `testing` → branch `testing` (the only channel; no production channel/build/update); runtimeVersion policy `fingerprint`; `app.config.js` enables updates + channel header only with `CT_UPDATES_CHANNEL=testing`; `checkAutomatically: ON_LOAD`, `fallbackToCacheTimeout: 0`; `npm run update:testing` guard script (clean, on main, pushed, verify, SHA in message); Settings → About → "עדכון" shows channel/update ID/runtime.
- Issue found & fixed: fingerprint computed inside the Windows build mirror differed (`android/` + Gradle output in node_modules not excluded with backslash paths) → TEST builds pass `EXPO_UPDATES_FINGERPRINT_OVERRIDE` computed from the clean repo (as EAS Build does); Gradle metaspace raised for expo-updates KSP (`docs/release/LOCAL_BUILD.md`).
- TEST build: commit `7a6149b` (tag `testing-build-2`), versionCode 2 / 1.0.1, embedded fingerprint `90b2ce20c34702405660c07ab8b5c0a5cb107e70` (= repo), APK SHA-256 `fe30d71b…6ec6`; release https://github.com/simofe8-png/cash-travel/releases/tag/testing-build-2 (pre-release, TEST, direct APK link verified anonymously).
- Device (A54): installed over 1.0.0 with `adb install -r` (data kept: trip RC ฿750); Settings showed `testing · מובנה · runtime 90b2ce20`. OTA 1 (commit `1f57615`, update group `b3868906-1c3d-471a-b3fb-1d062dc755fb`, Android update `01a1133e-a29d-74f2-9cc9-97f2abe6c552`, temporary marker) → after two cold starts Settings showed `עדכון 01a1133e … סימון בדיקת OTA`; APK lastUpdateTime unchanged (no reinstall). Offline: airplane + Wi-Fi off → cold start ran the cached update, ฿40 expense saved (฿750→฿710); connectivity restored (airplane 0, Wi-Fi 1, BT 0 as before). OTA 2 (commit `761c9b2`, group `aab4d64f-55c5-40ec-b415-93645df5567d`, Android update `01a11343-bbe9-7278-8858-59ae2d653737`) removed the marker → device shows `עדכון 01a11343`, data ฿710 intact. Phone left on the TEST build / channel `testing`.
- No Google Play, production build, production channel or production update was created or touched; tag `v1.0.0` unchanged.
- Permanent workflow: `docs/ENVIRONMENT.md` → "TEST build + OTA (EAS Update) workflow".


## Trip Documents (owner-approved scope extension, ADR-0013) — 2026-10-09 — PASS
- Scope: Documents tab (`בית | יומן | ＋ | מסמכים | סיכום | הגדרות`, font-scale-safe labels); per-trip import of PDF/JPG/PNG/HEIC (system SAF picker via `expo-file-system`, no storage permission) and camera capture; app-private storage + migration 0003 `trip_documents`; list with type/name/size/date; actions sheet (open, rename, share via Android share sheet under the display name, delete with confirmation); offline full-screen viewer (local Expo module `modules/document-render`: Android PdfRenderer/ImageDecoder/DISPLAY_NAME; zoom with gesture-handler + reanimated at SDK-57 versions; lazy page rendering); trip deletion removes the trip's documents and files only. No OCR/cloud/background work. Financial data untouched (tested).
- Automated: `npm run verify` → lint 0, typecheck clean, **402/402 tests in 42 suites** (new: domain type sniffing/names, DocumentService import/persistence/isolation/deletion/viewer/cleanup, migration 0003 upgrade + constraints, zoom geometry, Documents screen + viewer UI).
- Runtime: native change — fingerprint `90b2ce20…` (installed TEST build 2) → `3c6ad9b9302a63183281426542a5e88da34fe681`; OTA not applicable. No new permission (merged manifest checked with aapt2).
- TEST build 3 (`3c7b634`, not published) — physical A54 (Android 14, font scale 1.3) QA: tab bar readable in RTL; PDF/JPG/PNG/HEIC imported; a text file named `.pdf` rejected ("סוג הקובץ אינו נתמך"), `.txt` disabled by the picker; PDF viewer rendered 3 pages (incl. landscape), double-tap zoom 2.5× sharp, pan, zoom out, natural scrolling, lazy rendering of page 3; HEIC (`mif1`) displayed; rename persisted; share sheet offered `Boarding pass LY315.pdf` (cancelled, nothing sent); delete with confirmation; camera capture (permission prompt only on tap, granted "this time only") → `מסמך מצולם 09.10.2026 12:26`; airplane mode + Wi-Fi off + cold restart → documents listed and PDF viewable offline; connectivity restored (airplane 0, Wi-Fi 1, BT 0 as before); existing trip RC data intact (฿710). **Found:** picked files named `msf:<id>` (SAF URI id) and page counter following the top sliver.
- Fixes (`7d5e83a`): display name from the provider's `OpenableColumns.DISPLAY_NAME` (fallback "מסמך"); counter = page at the viewport center (unit-tested).
- TEST build 4 (`7d5e83a`, tag `testing-build-4`, 1.1.0 / versionCode 4, embedded fingerprint = repo): installed over build 3 with `adb install -r` (data kept); re-verified: new import named `CT-test-3pages`, counter `2 / 3` on page 2. Release: https://github.com/simofe8-png/cash-travel/releases/tag/testing-build-4 (pre-release; direct APK https://github.com/simofe8-png/cash-travel/releases/download/testing-build-4/app-release.apk downloaded anonymously, SHA-256 `5a20eac3…9c03` matches).
- Not verified on device: two-finger pinch (adb injects single-pointer input only; same transform path as double-tap, geometry unit-tested) — owner to confirm by hand; whole-trip deletion with documents (automated tests only; the device holds only the owner's trip RC).
- Left on the device for the owner: test files in `Download/CashTravelTest/` and the test documents in trip RC (deletable in the app). No Google Play, production build, channel or update touched.

## Card last four digits (owner request, ADR-0014) — 2026-11-30 — PASS
- Scope (owner decisions): optional last four digits of the card, typed on each card expense (not stored per card, not remembered); never a full number/CVV/expiry. Field under the card tiles in Add Action → Expense; shown as `••1234` in the Journal/Home row, Action Details and the PDF report; Journal search matches it. No financial effect.
- Data: migration 0004 `transactions.card_last4` (CHECK: NULL or four ASCII digits on a CARD-paid EXPENSE); written only by the Ledger Engine (history snapshots include it). Domain violation `INVALID_CARD_LAST4`.
- Automated: `npm ci` (node_modules had been removed from the working copy) → `npm run verify` → lint 0, typecheck clean, **410/410 tests in 43 suites** (new: migration 0004 upgrade + constraints, rule violations, add/edit/clear/search via ExpenseService, input helper, Add Action UI incl. invalid input blocking save).
- Runtime: JS-only — fingerprint `3c6ad9b9302a63183281426542a5e88da34fe681` = installed TEST build 4 → delivered by OTA: commit `c0768f0`, update group `0b4d9c69-8dad-4f0f-84f3-1429a21bb15a`, Android update `01a22a7b-f2ac-7756-8300-7b39d210b809`, channel `testing`.
- Device (A54, build 4): after two cold starts Settings showed `testing · עדכון 01a22a7b · runtime 3c6ad9b9`; trip RC data intact (฿710, trip cost ₪26.33). Field appears only when a card is selected; two digits → "נא להזין בדיוק 4 ספרות", nothing saved; saved card expense showed `אשראי ••2148` in the Journal and `כרטיס אשראי ••2148` in Action Details; edit pre-filled the digits and changing them to 4821 showed `••4821`. The test expense was then deleted (its amount had been corrupted by an automation keystroke during the edit test); trip totals returned to the values above. Not checked on device: the PDF line (covered by code review of `reportHtml` only).

## Receipt import from a file (ADR-0015) + document folders (ADR-0016) — 2026-11-30 — PASS
- Owner decisions: import next to receipt capture in the expense form; folders + sub-folders (two levels), created from the blue + on the Documents tab (sheet: new folder / import / capture); folder rename; folder delete removes its sub-folders and documents after a confirmation stating the contents.
- Data: migration 0005 `receipts.mime_type` (existing rows = image/jpeg); migration 0006 `document_folders` + `trip_documents.folder_id` with triggers (two levels, same trip, folders fixed in place). Trip deletion also removes the trip's folders. Viewer generalised (`ViewerSource`) for documents and receipts; shared import checks (`inspectImport`).
- Automated: `npm run verify` → lint 0, typecheck clean, **427/427 tests in 45 suites** (new: receipt import/inspection/viewing, folder service incl. isolation/depth/names/delete/trip deletion, DB triggers, migrations 0005+0006 upgrade, Documents + menu/folder UI, receipt import UI in form and Action Details).
- Runtime: JS-only — fingerprint `3c6ad9b9…` unchanged (the earlier note that a new APK would be needed was wrong) → OTA: commit `11e1538`, update group `b7e55661-37d7-4a0e-9c55-47007ff7c1b8`, Android update `01a22aa7-8608-7a9e-8b18-26cae6623434`, channel `testing`.
- Device (A54, build 4): Settings showed `עדכון 01a22aa7`. Documents tab: + opened "הוספה למסמכים" (new folder / import / capture) instead of Add Action; created `QA-Folder` (shown first, yellow, "ריקה"); inside it the path line + back arrow and "תת-תיקייה חדשה"; created `QA-Sub`; inside it no folder option (two levels); imported `CT-test-icon.png` there via the system picker (PNG · 46 KB); arrow and Android back went up a level each and stayed on the tab; parent showed "מסמך אחד · תיקייה אחת"; renamed to `QA-Renamed`; delete confirmation stated "כל מה שבתוכה יימחק: מסמך אחד · תיקייה אחת" → folder, sub-folder and file removed, the 5 existing documents untouched. Receipts: on the ฿40 expense "ייבוא קבלה מקובץ" → `CT-test-3pages.pdf` → PDF tile; viewer titled "קבלה", 3 pages, counter `1 / 3`, no share; the test receipt was then deleted. Expense form: "ייבוא קבלה מקובץ" next to "הוספת קבלה (צילום)"; `CT-test-fake.pdf` (text) → "סוג הקובץ אינו נתמך"; real PDF → listed by name; the form was closed without saving. Trip RC data unchanged (฿710, trip cost ₪26.33).
- Not checked on device: saving a new expense with an imported receipt (covered by UI test; attach-after-save is the path camera receipts already used on device).

## TEST build 5 — 2026-11-30 — PASS
- Source: commit `283ae9b` (tag `testing-build-5`; version 1.2.0 / versionCode 5; docs sweep `63c7131` before it). `npm test` → 427/427 after the version bump.
- Built per `docs/release/LOCAL_BUILD.md` (fresh ASCII mirror, `CT_UPDATES_CHANNEL=testing`, Gradle 3 GB / metaspace 1 GB, arm64-v8a): BUILD SUCCESSFUL in 53 m 43 s.
- Artifact checks: `app-release.apk` 50,423,553 bytes, SHA-256 `9b5fa94ddb03d60e7a130501cf06e48c2ccb6267266b88f089edebb21f4f11b2`; aapt2: com.cashtravel.app, versionCode 5, versionName 1.2.0, target SDK 36; permissions unchanged (INTERNET, USE_BIOMETRIC, USE_FINGERPRINT, ACCESS_NETWORK_STATE, CAMERA); embedded fingerprint `1d71e4e47426943a8acd9d2bb5c481aa2fc556d4` = repository fingerprint; signer = local Android debug key (SHA-1 `5e:8f:16…`), the same key as earlier TEST builds, so it installs over them with data kept.
- Device (A54): `adb install -r` over build 4 → versionCode 5; data intact (฿710, ₪26.33, 5 documents); Settings `1.2.0`, `testing · מובנה · runtime 1d71e4e4`; Documents "+" menu and the card last-four field present in the embedded bundle.
- Distribution: GitHub pre-release https://github.com/simofe8-png/cash-travel/releases/tag/testing-build-5 (direct APK downloaded anonymously, SHA-256 matches); owner copy `Desktop\CashTravel-test-build5-283ae9b.apk` (same SHA-256, registered in the DevCleaner manifest as test/keep) for the owner's Samsung S21.
- OTA note: future updates target runtime `1d71e4e4…`; a phone still on build 4 must install build 5 to receive them.


## ☰ menu navigation + moving documents between folders (ADR-0017) — 2026-11-30 — PASS
- Owner decisions: the blue "+" stays on the bottom bar; every other destination moves to a ☰ menu on the right; moving a document between folders is required.
- Implementation: custom `tabBar` (☰ + current screen name on the right, "+" in the centre; RN `Modal` panel from the right edge, current destination highlighted; no new dependency); `DocumentService.destinations` / `moveDocument`, repository `moveToFolder`; "העברה לתיקייה" sheet in the document actions. No migration (the 0006 trigger already enforces same-trip folders on update).
- Automated: lint 0, typecheck clean, **431/431 tests in 45 suites** (new: menu navigation to every destination, current-screen marking, close without navigating; move top level → sub-folder → top level in the UI; service moves, destinations order, trip isolation incl. the DB trigger).
- Runtime: JS-only — repository fingerprint (`CT_UPDATES_CHANNEL=testing`) `1d71e4e4…` = TEST build 5 → OTA: commit `8696e93`, update group `6efa6d02-612f-49f9-a3f4-fa5e74c40f7d`, Android update `01a22b73-585d-73b3-87a7-ec5ae5098671`, channel `testing`.
- Device (A54, build 5): Settings `1.2.0`, `testing · עדכון 01a22b73 · runtime 1d71e4e4`; Home data intact (฿710, ₪26.33). Bottom bar: ☰ "בית" on the right, "+" centred; ☰ opened the right-side panel (בית highlighted) → מסמכים opened Documents and the bar read "מסמכים"; "+" there opened "הוספה למסמכים". Move: `CT-test-3pages` → sheet listed "מסמכים (ראשי) — נמצא כאן", "טיסות", indented "אדיס" → moved into טיסות › אדיס (shown there; parent showed "מסמך אחד · תיקייה אחת") → moved back to the top level; the owner's folders were otherwise untouched.
- Not checked on device: Journal/Summary/Settings via the menu (covered by UI tests; Settings was reached through the menu during the version check).

### ADR-0017 revision (owner decisions, same day) — PASS
- Changes: ☰ moved to the photo header's top-right corner of every tab screen (bottom bar = "+" only); "החלפת טיול" (the arrows) moved into the ☰ menu — the trip switcher now lives in `AppMenuProvider`, Home's title still opens it, Home's gear stays top left; rotate button in the document/receipt viewer (quarter turns, view only; chosen over device rotation, which would need a new APK).
- Automated: `npm run verify` → lint 0, typecheck clean, **436/436 tests in 45 suites** (new: ☰ on every tab screen, trip switch from the menu, bottom bar without labels, rotation geometry, rotate a quarter turn and back after four).
- Runtime: fingerprint `1d71e4e4…` unchanged → OTA: commit `fbc3bd7`, update group `776c2212-45c6-4a45-aa67-a53ae79f5cf7`, Android update `01a22bc3-d541-79ed-bf4e-420317112542`, channel `testing`.
- Device (A54, build 5): Settings `testing · עדכון 01a22bc3 · runtime 1d71e4e4`; Home: ☰ top right, gear top left, only "+" at the bottom, data intact (฿710, ₪26.33). Menu: בית, יומן, מסמכים, סיכום, הגדרות, החלפת טיול → "הטיולים שלי" opened (trip RC; no switch made). Documents via the menu shows ☰ too. Viewer on `CT-test-3pages`: rotate 1× → pages turned 90°, short and wide, fitted to the width, counter working; 2× → 180°; 4× → upright again.

## Sticky notes (owner request, ADR-0018) — 2026-11-30 — PASS
- Owner decisions: notes stuck anywhere the owner wants (no ownership question): long press on a screen header, an action, a wallet, a document or a folder, or ☰ → "פתק למסך הזה"; optional due date; design approved from the mockup canvas (four colours, handwritten look, peel-off "בוצע").
- Data: migration 0007 `notes` (screen notes without a trip, others per trip; CHECKs); hidden when their thing is deleted, startup cleanup, removed with their trip; no financial effect (tested). Font Amatic SC Bold (OFL) bundled (`docs/ui/ASSETS.md`).
- Automated: `npm run verify` → lint 0, typecheck clean, **451/451 tests in 48 suites** (new: note domain/service, migration 0007, notes UI).
- Runtime: JS + asset only, fingerprint `1d71e4e4…` unchanged → OTA: commit `15945bb`, update group `eb38568f-7c7e-4794-b273-e302c2fe24db`, Android update `01a22cd3-1ff9-7e97-b62f-7e2980fc0900`. **Found:** the A54 first failed to download the new bundle (okhttp `StreamTimeout` from the CDN, several cold starts, although the phone measured 90/35 Mbps); about 40 minutes later the same update downloaded (`DownloadComplete`) without any change — a transient CDN delay for a fresh asset. A republish attempt did not run (the publish script's `npm run verify` failed while a Gradle build loaded the machine; it passed again afterwards).
- Device (A54, build 5 + OTA 01a22cd3): ☰ shows "פתק למסך הזה" and "כל הפתקים"; a screen note `QA-note` with due date today appeared in the Home photo as a tilted orange sticky note with tape and "היום · עד 30.11", balances uncovered; tapping opened it big ("מודבק על: מסך בית", בוצע / עריכה / מחיקה); "בוצע" peeled it off. Long press on the THB wallet → "הדבקת פתק · ארנק THB" → a "פתק" tab on the wallet; delete asked for confirmation and removed it. **Found and fixed** (`e226f23`, OTA `01a22d1f-9c39-7d53-b0a4-3802b8587372`, group `34709082-7bd5-4a20-8105-82690b87ea41`): handwritten text was left-aligned (now right, like the rest of the app) and the wallet tab was clipped by the card edge (now inside the card). Test notes removed; trip RC data unchanged (฿710, ₪26.33).
- Not checked on device: Hebrew text typed into a note (adb cannot type Hebrew; the font's Hebrew coverage was checked, 27/27 letters), notes on actions/documents/folders (UI tests).

## TEST build 5b — 2026-11-30 — PASS
- Purpose: a full APK for the owner's second phone with everything embedded (☰ menu, document moves, viewer rotation, sticky notes), on the same runtime as build 5 so every phone keeps receiving the same OTA updates. Version stays 1.2.0 / versionCode 5 (a version change would change the runtime fingerprint and split the phones).
- Built per `docs/release/LOCAL_BUILD.md` (fresh prebuild in the ASCII mirror, `CT_UPDATES_CHANNEL=testing`, `EXPO_UPDATES_FINGERPRINT_OVERRIDE=1d71e4e4…`, Gradle 3 GB / metaspace 1 GB, arm64-v8a): BUILD SUCCESSFUL; then an incremental rebuild (6 m 15 s) to embed the two device-QA fixes — source identical to commit `e226f23` (tag `testing-build-5b`).
- Artifact checks: 50,542,705 bytes, SHA-256 `63fe183495e93b4ce35e1c76c313492baa7e82a90b070b093b82f0864365548c`; aapt2 com.cashtravel.app, versionCode 5, versionName 1.2.0; permissions unchanged (INTERNET, USE_BIOMETRIC, USE_FINGERPRINT, ACCESS_NETWORK_STATE, CAMERA); embedded fingerprint = `1d71e4e4…`; the font file (156,180 bytes) and the notes strings are in the APK; same debug signing key as earlier TEST builds.
- Device (A54): `adb install -r` over build 5 → Success, data intact (฿710, ₪26.33); Settings `1.2.0`, `testing · מובנה · runtime 1d71e4e4` (running the embedded code), ☰ shows the notes entries.
- Distribution: GitHub pre-release https://github.com/simofe8-png/cash-travel/releases/tag/testing-build-5b (direct APK downloaded anonymously, SHA-256 matches); owner copy `Desktop\CashTravel-test-build5b-e226f23.apk` (same SHA-256, registered in the DevCleaner manifest, role test).

## Sticky notes revision — movable, resizable, foldable (ADR-0018 revision) — 2026-11-30 — PASS
- Owner decisions: notes "on the page" (scroll with the content), move by dragging, size chooser small/medium (default, about half of the first version)/large plus continuous resizing by pulling the corner or pinching, double tap folds, Done/Edit/Delete on the paper of the opened note.
- Data: migration 0008 `note_layout` (place fractions, scale 0.5–2.5 CHECK, folded). App root now `GestureHandlerRootView`; `Screen` scrolls with gesture-handler's `ScrollView`; notes layer on the page. No new dependency.
- Automated: lint 0, typecheck clean, **456/456 tests in 48 suites**.
- Runtime: fingerprint `1d71e4e4…` unchanged → OTA `01a22d40-655e-739b-a183-caebffb0b0c4` (commit `91e1254`), then the fix below as OTA `01a22d4c-0c8b-769a-a2a3-62a66b068603` (commit `1d6c79f`, group `41a0d5a7-aaea-437d-bf01-f2b38791f90b`).
- Device (A54): **Found and fixed:** the default place came out on the left and a drag would have moved mirrored, because Android swaps left/right inside RTL layouts → the notes layer uses physical LTR coordinates and each note is RTL again; the corner handle moved to the bottom-right. After the fix: a new note (editor showed קטן/בינוני/גדול) appeared at the right under the title; hold-and-drag (`input motionevent`, 0.6 s hold) moved it down-left with the finger while the page stayed still; pulling the corner enlarged it; after a cold restart it stayed at the same place and size; double tap folded it into a tab at the right edge ("פתק מקופל"), a tap unfolded it; tapping opened it with בוצע / עריכה / מחיקה on the paper at a moderate text size; בוצע peeled it off. Trip RC data unchanged (฿710).
- Note: reinstalling an APK over the same versionCode keeps running the last downloaded OTA update (seen: `01a22d1f` after installing build 5c's first cut); a fresh install runs the embedded code.
- Not checked on device: two-finger pinch (adb injects one pointer; same scale path as the corner handle, unit-tested).

## TEST build 5c — 2026-11-30 — PASS
- Same runtime and version as builds 5/5b (1.2.0 / versionCode 5) so every phone keeps the same OTA stream; embeds everything through commit `1d6c79f` (tag `testing-build-5c`). Incremental Gradle rebuild of the bundle in the ASCII mirror (native project unchanged): BUILD SUCCESSFUL in 5 m 4 s.
- Artifact: 50,554,705 bytes, SHA-256 `deae95b4153365e966fa6d82a115fae04b949d7e6f90f20c3ab8cac5c3a00203`; aapt2 com.cashtravel.app 5 / 1.2.0; permissions unchanged; embedded fingerprint `1d71e4e4…`; the bundle contains the RTL page-layer fix.
- Distribution: GitHub pre-release https://github.com/simofe8-png/cash-travel/releases/tag/testing-build-5c (direct APK downloaded anonymously, SHA-256 matches); owner copy `Desktop\CashTravel-test-build5c-1d6c79f.apk` (registered in the DevCleaner manifest, role test). Supersedes `Desktop\CashTravel-test-build5b-e226f23.apk` (kept; the owner may delete it).

## Notes: paper buttons in one small row — 2026-11-30 — PASS
- Owner: בוצע / עריכה / מחיקה must sit in a single row, much smaller (they wrapped to two rows). Buttons now 26 dp high, 12 sp text, 13 dp icons, no wrapping (`src/ui/components/notes.tsx`).
- Automated: typecheck and lint clean; `notes.test.tsx` 7/7.
- OTA `01a22da8-6b79-78aa-8706-1d494ece29aa` (commit `67de452`, runtime `1d71e4e4…`).
- Device (A54): after two cold starts a new note opened with the three buttons in one small row at the bottom of the paper; the test note was deleted through the confirmation; trip RC unchanged (฿710).

## All currencies in the picker — 2026-12-02 — PASS
- Owner: exchanging USD → Ethiopian birr was impossible because ETB was not in the list; "all currencies" must be available.
- `src/domain/money/currency.ts`: 36 common currencies unchanged (same order and exponents), plus every other active ISO 4217 cash currency (now 160+), sorted by Hebrew name, ISO exponents (ADR-0002 amendment). The picker search finds them by code or Hebrew name ("ביר"). Regional currencies (XAF/XOF/XCD/XPF) show no country flag; XCG shows Curaçao.
- Rates: the secondary source (currency-api) looks up any code, so ETB and the others get reference rates when online; when no rate exists the app keeps its rule (no invented rate).
- No schema change, no new dependency, fingerprint unchanged → OTA on `testing`.
- Automated: typecheck and lint clean; **463/463 tests in 48 suites** (new: ETB/CLP/XOF/KWD/TND exponents, full-list checks, USD → ETB exchange opens an ETB wallet with rate 155).
- OTA `01a23890-cd7a-7de0-a467-239524609af9` (commit `2ef6be4`). Device (A54), after two cold starts: Add Action → currency picker keeps the common currencies first (ILS, USD, EUR, THB…); searching "ETB" and typing "בי" in Hebrew each list only "ביר אתיופי" with the Ethiopian flag and `ETB Br`. Closed without saving; no data changed.
