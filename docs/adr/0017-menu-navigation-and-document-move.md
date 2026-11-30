# ADR-0017 — ☰ menu navigation; moving documents between folders; rotating in the viewer

## Status
Accepted (2026-11-30, owner request). Revised the same day: ☰ moved from the bottom-right corner to the top-right
corner of each screen, "החלפת טיול" moved into the menu, and a rotate button added to the viewer (owner decisions).

## Context
The bottom tab bar held six items (`בית | יומן | ＋ | מסמכים | סיכום | הגדרות`). The owner asked to keep the blue "+"
on the bottom bar and move every other destination into a ☰ menu at the top right, together with the trip-switch
(arrows) button. Documents could be filed into a folder only at import time (ADR-0016); the owner made moving an
existing document a requirement. The app is locked to portrait (`app.json`), so wide documents could not be turned.

## Decision
### Navigation
- The Expo Router tabs navigator stays (same routes, same per-screen state); only its bar is replaced by a custom
  `tabBar` in `src/app/(tabs)/_layout.tsx` that shows just the central blue "+". The "+" keeps its behaviour: Add
  Action everywhere, the Documents add menu on Documents (ADR-0016).
- ☰ (`MenuButton`) sits in the photo header's top-right corner (RTL start) of Home, Journal, Documents, Summary and
  Settings. `AppMenuProvider` (`src/ui/components/AppMenu.tsx`) wraps the tabs and hosts an RN `Modal` panel from
  the right edge: בית, יומן, מסמכים, סיכום, הגדרות (current one highlighted), then "החלפת טיול". Tapping a
  destination navigates and closes; backdrop, ✕ and Android back close it. No swipe-to-open (it would clash with
  Android's edge back gesture). No new dependency.
- Trip switching: the "הטיולים שלי" sheet moved from Home into `AppMenuProvider`, so it opens from the menu on any
  tab screen; tapping the trip name on Home still opens it (`useOpenTrips`). Home's separate arrows button is
  removed; the settings gear stays at Home's top left.
- Screens and routes are unchanged; this supersedes only the bottom-navigation composition of ADR-0007, ADR-0010 and
  `docs/ui/APPROVED_UI_SPEC.md`.

### Moving documents
- Document actions gain "העברה לתיקייה": a sheet listing every place of the current trip — the top level, each
  folder followed by its sub-folders (indented) — with the current place marked and disabled.
- `DocumentService.destinations(trip)` and `moveDocument(trip, id, folder|null)`; repository `moveToFolder`.
  Trip isolation as elsewhere; the existing trigger `trg_document_folder_trip_update` (migration 0006) already
  refuses a folder of another trip at the database level. Only `folder_id` changes; the private file, name and date
  stay as they are. No migration.

### Rotating in the viewer
- The full-screen viewer (documents and receipts) has a rotate button: each press turns every page a quarter turn
  clockwise; four presses return to the original. The layout fits the turned pages to the screen width and zoom /
  pan / page counter keep working (pure geometry `rotatedSize`, `rotatedImageBox` in `src/ui/viewer/zoom.ts`). The
  turn is a view setting only: the file is not changed and the rotation is not saved.
- Chosen over real device-rotation in the viewer, which would need a native module (new APK) — owner decision.

## Consequences
- JavaScript-only: repository fingerprint (with `CT_UPDATES_CHANNEL=testing`) stays `1d71e4e4…` = TEST build 5 →
  delivered by OTA on the `testing` channel; a phone on build 4 must install build 5 first.
- Switching between screens costs two taps instead of one (owner's accepted trade-off); adding an action stays one.

## Verification
`src/ui/navigation.test.tsx` (bottom bar holds only "+", ☰ on every tab screen, menu navigates to each destination,
marks the current one, closes without navigating, "החלפת טיול" switches the trip), `src/ui/screens/DocumentsScreen.test.tsx`
(menu entry to Documents; move top level → sub-folder → top level; rotate a quarter turn and back after four),
`src/ui/viewer/zoom.test.ts` (rotation geometry), `src/application/documents/DocumentFolders.test.ts` (destinations
order, moves, trip isolation incl. the DB trigger). Device evidence in `docs/PROJECT_STATE.md`.
