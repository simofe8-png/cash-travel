import type { Migration } from '../migrate';

/**
 * Sticky notes (owner request, ADR-0018). A note is stuck on a screen (shared by every trip, trip_id NULL) or on
 * one thing of a trip — an action, a document, a folder or a currency wallet (trip_id set). Not financial data.
 */
export const m0007Notes: Migration = {
  version: 7,
  name: 'notes',
  up: (db) =>
    db.exec(`
CREATE TABLE notes (
  id          INTEGER PRIMARY KEY,
  trip_id     INTEGER REFERENCES trips(id),
  anchor_type TEXT NOT NULL CHECK (anchor_type IN ('SCREEN', 'TRANSACTION', 'DOCUMENT', 'FOLDER', 'WALLET')),
  anchor_key  TEXT NOT NULL CHECK (length(anchor_key) BETWEEN 1 AND 40),
  text        TEXT NOT NULL CHECK (length(trim(text)) BETWEEN 1 AND 500),
  due_date    TEXT CHECK (due_date IS NULL OR date(due_date) IS due_date),
  color       TEXT NOT NULL DEFAULT 'YELLOW' CHECK (color IN ('YELLOW', 'PINK', 'GREEN', 'BLUE')),
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  CHECK ((anchor_type = 'SCREEN') = (trip_id IS NULL)),
  CHECK (anchor_type <> 'SCREEN' OR anchor_key IN ('home', 'journal', 'documents', 'summary', 'settings'))
) STRICT;
CREATE INDEX ix_notes_anchor ON notes(anchor_type, anchor_key);
CREATE INDEX ix_notes_trip ON notes(trip_id);
`),
};
