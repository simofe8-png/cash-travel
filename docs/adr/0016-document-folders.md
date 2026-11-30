# ADR-0016 — Folders in trip documents

## Status
Accepted (2026-11-30, owner request).

## Context
Trip documents (ADR-0013) were one flat list per trip. The owner asked for folders and sub-folders so imported and
captured documents are filed better, created from the blue "+" while on the Documents tab, with rename and delete.

## Decision
- **Model:** migration 0006 `document_folders` (STRICT: trip_id FK, parent_id FK, name 1–60 chars, created_at) and
  `trip_documents.folder_id` (FK, NULL = top level; existing documents stay there). Triggers: at most two levels
  (folder → sub-folder), parent and documents in the same trip, folders never move.
- **Owner decisions:** two levels; deleting a folder deletes its sub-folders and documents after a confirmation that
  states what is inside (irreversible).
- **Service (`DocumentService`):** `browse(trip, folder)` (folder, path, sub-folders with counts, documents),
  `createFolder` (name required, unique among siblings case-insensitively, `TOO_DEEP` beyond two levels),
  `renameFolder`, `deleteFolder` (rows in one transaction, files after commit), `importFile(..., folderId)`.
  Trip isolation as for documents; trip deletion (ADR-0012) also removes the trip's folders.
- **UI:** Documents shows folders first, then documents; tapping a folder opens it (path line + back arrow; Android
  back goes up a level). The tab bar "+" on the Documents tab opens an add sheet — new folder / sub-folder (not at
  the second level), import document, capture document — instead of Add Action; elsewhere it still opens Add Action.
  Import/capture (sheet or the existing buttons) file into the open folder. Folder actions: open, rename, delete.
- Not included at first: moving documents between folders — added later by ADR-0017.

## Consequences
- JavaScript-only (fingerprint unchanged) → OTA. The app snapshots the DB before migrating (ADR-0003).

## Verification
`src/application/documents/DocumentFolders.test.ts`, `src/ui/screens/DocumentsScreen.test.tsx`,
`src/data/db/receiptFoldersMigration.test.ts`, `src/data/db/schema.test.ts`; device evidence in `docs/PROJECT_STATE.md`.
