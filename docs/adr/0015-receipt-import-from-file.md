# ADR-0015 — Receipt import from a file

## Status
Accepted (2026-11-30, owner request: add document import next to the receipt photo in the expense form).

## Context
Receipts were camera photos only (ADR-0008; PRODUCT_SPEC excluded "PDF receipt import"). Travellers also get
receipts as files (e-mailed PDF invoices, screenshots). The owner asked for import next to capture.

## Decision
- **Where:** Add Action → Expense/other actions → advanced details: "ייבוא קבלה מקובץ" next to "הוספת קבלה (צילום)";
  Action Details → receipt section: "ייבוא קבלה מקובץ" / "החלפה בקובץ מהטלפון".
- **Picker and checks:** the trip-documents picker (`DocumentSource.pickFile`, SAF, no storage permission) and the same
  content checks (`inspectImport`: magic bytes PDF/JPEG/PNG/HEIC, non-empty, ≤ 50 MB, free space + 20 MB). A rejected
  file is discarded and explained; nothing is stored. In the form the file is checked when picked and attached right
  after the action is saved (as a captured photo already was).
- **Storage:** unchanged lifecycle (ADR-0008) in `receipts/`, now `r-<random>.<jpg|png|heic|pdf>`; migration 0005 adds
  `receipts.mime_type` (CHECK: the four types; existing rows = `image/jpeg`).
- **Viewing:** JPEG/PNG keep the simple full-screen preview; PDF/HEIC open in the document viewer (ADR-0013), now
  generalised to a `ViewerSource` (title, open, renderPdfPage) shared by documents and receipts. Receipts have no
  share action (unchanged).
- Still no OCR/parsing; receipts are not financial records and are not embedded in the PDF report.

## Consequences
- JavaScript-only (the picker and renderer already exist in the TEST binary; fingerprint unchanged) → OTA.
- Receipt renders live in the regenerable viewer cache and are removed by the startup render cleanup.

## Verification
`src/application/receipts/ReceiptService.test.ts`, `src/ui/components/ReceiptSection.test.tsx`,
`src/data/db/receiptFoldersMigration.test.ts`; device evidence in `docs/PROJECT_STATE.md`.
