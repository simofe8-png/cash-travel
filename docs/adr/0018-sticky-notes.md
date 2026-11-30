# ADR-0018 — Sticky notes

## Status
Accepted (2026-11-30, owner request; design approved from a mockup canvas).

## Context
The owner wants reminders that wait where they matter ("להוציא ויזה עד 12 לחודש"), like sticky notes, stuck
anywhere in the app — not hidden in a menu. Free positioning on the screen was rejected: it would cover amounts and
land differently on different phones.

## Decision
- **Notes stick to things, not to screen coordinates.** A long press on a screen's photo header, an action row
  (Home / Journal), a currency wallet on Home, a document or a folder opens "הדבקת פתק" for that thing. The ☰ menu
  adds "פתק למסך הזה" (same as a long press on the header) and "כל הפתקים" (count, list, open).
- **Where they show:** screen notes as small tilted sticky notes inside that screen's photo header (never over
  content); notes on things as a small sticky corner on the item's icon (a bigger "פתק" tab on wallets), with the
  count when there are several. Tapping opens the note big: text, "מודבק על: …", due badge, "בוצע – לקלף את הפתק"
  (peel-off animation, removes it), עריכה, מחיקה (confirmation). Several notes on one thing page through.
- **Content:** text (1–500 chars, line breaks kept), optional due date (local calendar date), colour (yellow, pink,
  green, light blue). Due urgency: later → the chosen colour; ≤ 3 days (incl. today) → orange; overdue → red, with
  "היום / מחר / עוד N ימים / עבר לפני N ימים".
- **Scope of a note:** screen notes are shared by every trip (owner: notes go wherever he wants, no ownership
  question); notes on an action, document, folder or wallet belong to that trip. Not in forms (Add Action is
  transient); categories not included.
- **Data:** migration 0007 `notes` (STRICT; `trip_id` NULL exactly for screen notes; anchor type/key; CHECKs for
  text, date, colour, screen names). Not financial data: no ledger effect (tested), not in the PDF report. Queries
  hide notes whose thing is gone (deleted action / document / folder); startup cleanup deletes them; trip deletion
  removes the trip's notes in the same transaction. `NoteService` (domain helpers in `src/domain/note`),
  `SqliteNoteRepository`, UI in `src/ui/components/notes.tsx` (`NotesProvider` around the tab screens).
- **Look:** handwritten Amatic SC Bold (OFL, bundled in `assets/fonts`, Hebrew coverage checked; system font until
  it loads). No new dependency (`expo-font` was already installed).
- **No phone notifications:** a note reminds when its screen is opened. Notifications would need a new permission and
  native module (new APK) — a possible later decision.

## Consequences
- JavaScript + asset only: repository fingerprint stays `1d71e4e4…` → OTA on the `testing` channel.

## Verification
`src/application/notes/NoteService.test.ts` (domain normalisation/urgency/labels; screen vs trip notes; validation;
isolation; ordering and places; deleted things, cleanup, trip deletion; no ledger change),
`src/data/db/notesMigration.test.ts`, `src/data/db/schema.test.ts`, `src/ui/components/notes.test.tsx` (long press on
header / action / wallet / document / folder, menu entries, open, edit, peel off, delete with confirmation, paging,
overdue label). Device evidence in `docs/PROJECT_STATE.md`.

## Revision (2026-11-30, owner decisions) — movable, resizable notes
- **Screen notes live on the page** ("on the page": they scroll with the content), not in the header. Hold
  (250 ms) and drag to move — a quick swipe still scrolls the page; the place is saved as fractions (x of the page
  width, y of the window height) so it lands in a similar spot on other phones. Default place: right side, about
  17 % down. Double tap folds a note into a small tab at the right edge; tapping the tab unfolds it.
- **Size:** the editor offers קטן / בינוני / גדול (scale 0.75 / 1 / 1.4; medium is about half of the first version's
  text); on the page a pinch or the corner handle resizes it continuously (0.6–2.2). Note and text scale together;
  the opened note shows its text at the note's size.
- **Opened note:** ✓ בוצע, ✎ עריכה, 🗑 מחיקה are printed on the paper at its bottom, as one row of small buttons.
- **Data:** migration 0008 `note_layout` (`pos_x`, `pos_y`, `scale`, `collapsed` with CHECKs; existing notes become
  medium, unplaced, unfolded). Layout changes do not touch the note's `updated_at`.
- **Gestures:** react-native-gesture-handler + reanimated (already approved for the viewer). The app root is now a
  `GestureHandlerRootView` and `Screen` scrolls with gesture-handler's `ScrollView`, so an active note drag cancels
  the page scroll. No new dependency; fingerprint unchanged → OTA.
- **Verification:** `src/data/db/notesMigration.test.ts` (0008), `src/application/notes/NoteService.test.ts`
  (move/resize/fold, clamping, only screen notes move), `src/ui/components/notes.test.tsx` (tap, hold-and-drag to an
  exact place, pinch, corner handle, double-tap fold/unfold, size chooser, buttons on the paper).
