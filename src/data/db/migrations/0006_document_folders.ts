import type { Migration } from '../migrate';

/**
 * Document folders (owner request, ADR-0016): folders and sub-folders (two levels) inside a trip's documents.
 * A folder and everything in it belong to one trip; folders do not move. Existing documents stay at the top level.
 */
export const m0006DocumentFolders: Migration = {
  version: 6,
  name: 'document_folders',
  up: (db) =>
    db.exec(`
CREATE TABLE document_folders (
  id         INTEGER PRIMARY KEY,
  trip_id    INTEGER NOT NULL REFERENCES trips(id),
  parent_id  INTEGER REFERENCES document_folders(id),
  name       TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 60),
  created_at TEXT NOT NULL
) STRICT;
CREATE INDEX ix_folders_trip_parent ON document_folders(trip_id, parent_id);

CREATE TRIGGER trg_folder_parent BEFORE INSERT ON document_folders
WHEN NEW.parent_id IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'folder parent belongs to another trip')
   WHERE (SELECT trip_id FROM document_folders WHERE id = NEW.parent_id) IS NOT NEW.trip_id;
  SELECT RAISE(ABORT, 'folders nest at most two levels')
   WHERE (SELECT parent_id FROM document_folders WHERE id = NEW.parent_id) IS NOT NULL;
END;

CREATE TRIGGER trg_folder_fixed_place BEFORE UPDATE OF trip_id, parent_id ON document_folders
WHEN NEW.trip_id IS NOT OLD.trip_id OR NEW.parent_id IS NOT OLD.parent_id
BEGIN SELECT RAISE(ABORT, 'folders cannot move'); END;

ALTER TABLE trip_documents ADD COLUMN folder_id INTEGER REFERENCES document_folders(id);
CREATE INDEX ix_documents_folder ON trip_documents(folder_id);

CREATE TRIGGER trg_document_folder_trip BEFORE INSERT ON trip_documents
WHEN NEW.folder_id IS NOT NULL AND (SELECT trip_id FROM document_folders WHERE id = NEW.folder_id) IS NOT NEW.trip_id
BEGIN SELECT RAISE(ABORT, 'document folder belongs to another trip'); END;

CREATE TRIGGER trg_document_folder_trip_update BEFORE UPDATE OF folder_id, trip_id ON trip_documents
WHEN NEW.folder_id IS NOT NULL AND (SELECT trip_id FROM document_folders WHERE id = NEW.folder_id) IS NOT NEW.trip_id
BEGIN SELECT RAISE(ABORT, 'document folder belongs to another trip'); END;
`),
};
