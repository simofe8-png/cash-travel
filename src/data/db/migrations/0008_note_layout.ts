import type { Migration } from '../migrate';

/**
 * Sticky-note layout (owner request, ADR-0018 revision): where a screen note sits on its page (fractions of the
 * page width and of the window height; NULL = default place), its size (scale, 1 = medium) and whether it is folded.
 */
export const m0008NoteLayout: Migration = {
  version: 8,
  name: 'note_layout',
  up: (db) =>
    db.exec(`
ALTER TABLE notes ADD COLUMN pos_x REAL CHECK (pos_x IS NULL OR (pos_x >= 0 AND pos_x <= 1));
ALTER TABLE notes ADD COLUMN pos_y REAL CHECK (pos_y IS NULL OR (pos_y >= 0 AND pos_y <= 20));
ALTER TABLE notes ADD COLUMN scale REAL NOT NULL DEFAULT 1 CHECK (scale >= 0.5 AND scale <= 2.5);
ALTER TABLE notes ADD COLUMN collapsed INTEGER NOT NULL DEFAULT 0 CHECK (collapsed IN (0, 1));
`),
};
