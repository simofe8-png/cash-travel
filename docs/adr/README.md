# Architecture Decision Records

Create ADRs only for significant long-lived technical choices. Suggested naming: `0001-title.md`, `0002-title.md`.

Each ADR contains: Status; Context; Decision; Alternatives considered; Consequences; Verification/links where relevant.

Expected early ADRs include money/decimal representation, SQLite schema/migration strategy, FX provider abstraction/selection, card-rule update architecture, receipt private-storage lifecycle and PDF generation approach.

## Index
| ADR | Decision |
| --- | --- |
| 0001 | Layering and dependency direction (lint-enforced) |
| 0002 | Money and decimal representation |
| 0003 | SQLite schema, migrations, upgrade safety, integrity check |
| 0004 | FX reference providers (ECB primary) and rate policy |
| 0005 | Card cost rules and estimates |
| 0006 | Reporting semantics |
| 0007 | UI shell, navigation and RTL |
| 0008 | Receipt private-storage lifecycle |
| 0009 | PDF trip report |
| 0010 | Approved UI visual system (reconciliation with docs/ui) |
| 0011 | OTA updates (EAS Update) for TEST builds on the `testing` channel |
| 0012 | Whole-trip deletion |
| 0013 | Trip documents: import, private storage, in-app viewer (approved scope extension) |
| 0014 | Optional last four card digits on card expenses (owner request) |
| 0015 | Receipt import from a file (PDF/JPG/PNG/HEIC) next to camera capture |
| 0016 | Folders and sub-folders in trip documents; Documents-tab "+" add menu |
| 0017 | ☰ menu at the top right (bottom bar keeps only "+"; trip switch in the menu); moving documents between folders; rotate button in the viewer |
| 0018 | Sticky notes: stuck on screens and things (long press / ☰), due dates; movable/resizable/foldable page notes (migrations 0007–0008) |
