# ADR-0014 — Last four card digits on card expenses

## Status
Accepted (2026-11-30, owner request: "שומרים רק 4 ספרות אחרונות כדי לדעת איפה הייתה ההוצאה לביקורת").

## Context
V1 identified cards by issuer/nickname only and SECURITY.md forbade collecting the last four digits "unless a later
approved requirement genuinely needs them". The owner now needs, when checking card statements, to know which
physical card paid each expense. The owner chose to type the digits on each expense (not to store them per card).

## Decision
- **Data:** migration 0004 adds `transactions.card_last4 TEXT` with a CHECK: NULL, or exactly four ASCII digits on an
  `EXPENSE` paid by `CARD`. Existing rows stay NULL. Written only by the Ledger Engine (`SqliteLedgerRepository`),
  so it is covered by the transaction history snapshots (create/edit/delete) like every other expense field.
- **Domain:** `ExpensePayment` CARD gains optional `last4`; `validateDraft` rejects anything but four digits
  (`INVALID_CARD_LAST4`). No financial effect: cash, expense totals, card-cost estimates and reporting are unchanged.
- **UI:** Add Action → Expense → when a card tile is selected, an optional field "4 ספרות אחרונות של הכרטיס (לא חובה)"
  (digits only, max 4, number pad). Never remembered between expenses (typed each time, owner choice); an edit
  pre-fills the stored value. Shown as `••1234` (LTR-isolated) in Action Details, the Journal/Home row subtitle and the
  PDF report; Journal search also matches it.
- **Never collected:** full card number, CVV, expiry, cardholder name.

## Alternatives considered
- Per-card digits (set once per card): fewer keystrokes, but the owner chose per-expense entry.
- No digits, nickname only: does not meet the statement-checking need.

## Consequences
- Four digits are low-sensitivity (they appear on receipts) but are card-related data: they stay in the app-private
  DB, are not logged, and leave the device only inside the PDF the user explicitly shares.
- JavaScript-only change (no native runtime change): delivered by OTA; the app snapshots the DB before migrating.

## Verification
`src/data/db/cardLast4Migration.test.ts`, `src/domain/ledger/rules.test.ts`,
`src/application/expenses/ExpenseService.test.ts`, `src/ui/format.test.ts`, `src/ui/screens/AddActionScreen.test.tsx`;
device evidence in `docs/PROJECT_STATE.md`.
