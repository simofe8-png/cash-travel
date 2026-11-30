# ADR-0017 — ☰ menu navigation; moving documents between folders

## Status
Accepted (2026-11-30, owner request).

## Context
The bottom tab bar held six items (`בית | יומן | ＋ | מסמכים | סיכום | הגדרות`). The owner asked to keep the blue "+"
on the bottom bar and move every other destination into a ☰ menu on the right side. Separately, documents could be
filed into a folder only at import time (ADR-0016); the owner made moving an existing document a requirement.

## Decision
### Navigation
- The Expo Router tabs navigator stays (same routes, same per-screen state); only its bar is replaced by a custom
  `tabBar` in `src/app/(tabs)/_layout.tsx`. No new dependency (no drawer library): the menu is an RN `Modal`.
- Bottom bar: ☰ button with the current screen's name on the right (RTL start, within thumb reach — the photo
  header's top-right slot is already used by "switch trip" on Home), the blue "+" in the centre, nothing on the left.
  The "+" keeps its behaviour: Add Action everywhere, the Documents add menu on Documents (ADR-0016).
- ☰ opens a panel hanging from the right edge: בית, יומן, מסמכים, סיכום, הגדרות; the current one is highlighted;
  tapping a destination navigates and closes; backdrop, ✕ and Android back close it. No swipe-to-open (it would
  clash with Android's edge back gesture).
- Screens and routes are unchanged; this supersedes only the bottom-navigation composition of ADR-0007 and
  `docs/ui/APPROVED_UI_SPEC.md`.

### Moving documents
- Document actions gain "העברה לתיקייה": a sheet listing every place of the current trip — the top level, each
  folder followed by its sub-folders (indented) — with the current place marked and disabled.
- `DocumentService.destinations(trip)` and `moveDocument(trip, id, folder|null)`; repository `moveToFolder`.
  Trip isolation as elsewhere; the existing trigger `trg_document_folder_trip_update` (migration 0006) already
  refuses a folder of another trip at the database level. Only `folder_id` changes; the private file, name and date
  stay as they are. No migration.

## Consequences
- JavaScript-only: repository fingerprint (with `CT_UPDATES_CHANNEL=testing`) stays `1d71e4e4…` = TEST build 5 →
  delivered by OTA on the `testing` channel; a phone on build 4 must install build 5 first.
- Switching between screens costs two taps instead of one (owner's accepted trade-off); adding an action stays one.

## Verification
`src/ui/navigation.test.tsx` (menu lists every destination, navigates to each, marks the current one, closes without
navigating; "+" still opens Add Action), `src/ui/screens/DocumentsScreen.test.tsx` (menu entry to Documents; move
top level → sub-folder → top level), `src/application/documents/DocumentFolders.test.ts` (destinations order, moves,
trip isolation incl. the DB trigger). Device evidence in `docs/PROJECT_STATE.md`.
