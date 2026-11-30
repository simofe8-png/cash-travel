import type { SqlDatabase } from '../application/ports/SqlDatabase';
import type { DocumentFolder, NewTripDocument, TripDocument, TripDocumentRepository } from '../application/ports/TripDocumentRepository';
import type { DocumentMimeType } from '../domain/document';

interface Row {
  id: number;
  trip_id: number;
  file_name: string;
  original_name: string;
  display_name: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
  folder_id: number | null;
}

interface FolderRow {
  id: number;
  trip_id: number;
  parent_id: number | null;
  name: string;
  created_at: string;
}

const toFolder = (r: FolderRow): DocumentFolder => ({ id: r.id, tripId: r.trip_id, parentId: r.parent_id, name: r.name, createdAt: r.created_at });
/** A folder and its sub-folders (two levels). */
const SUBTREE = 'SELECT id FROM document_folders WHERE id = ? OR parent_id = ?';

const toDoc = (r: Row): TripDocument => ({
  id: r.id,
  tripId: r.trip_id,
  fileName: r.file_name,
  originalName: r.original_name,
  displayName: r.display_name,
  mimeType: r.mime_type as DocumentMimeType,
  sizeBytes: r.size_bytes,
  createdAt: r.created_at,
  folderId: r.folder_id,
});

/** Trip document metadata. Documents are not financial records (no ledger effect). */
export class SqliteTripDocumentRepository implements TripDocumentRepository {
  constructor(private readonly db: SqlDatabase) {}

  add(d: NewTripDocument): number {
    return this.db.run(
      `INSERT INTO trip_documents (trip_id, file_name, original_name, display_name, mime_type, size_bytes, created_at, folder_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [d.tripId, d.fileName, d.originalName, d.displayName, d.mimeType, d.sizeBytes, d.createdAt, d.folderId],
    ).lastInsertRowId;
  }

  get(id: number): TripDocument | undefined {
    const r = this.db.get<Row>('SELECT * FROM trip_documents WHERE id = ?', [id]);
    return r ? toDoc(r) : undefined;
  }

  listForTrip(tripId: number): TripDocument[] {
    return this.db.all<Row>('SELECT * FROM trip_documents WHERE trip_id = ? ORDER BY created_at DESC, id DESC', [tripId]).map(toDoc);
  }

  listInFolder(tripId: number, folderId: number | null): TripDocument[] {
    return this.db
      .all<Row>('SELECT * FROM trip_documents WHERE trip_id = ? AND folder_id IS ? ORDER BY created_at DESC, id DESC', [tripId, folderId])
      .map(toDoc);
  }

  addFolder(tripId: number, parentId: number | null, name: string, createdAt: string): number {
    return this.db.run('INSERT INTO document_folders (trip_id, parent_id, name, created_at) VALUES (?, ?, ?, ?)', [tripId, parentId, name, createdAt]).lastInsertRowId;
  }

  getFolder(id: number): DocumentFolder | undefined {
    const r = this.db.get<FolderRow>('SELECT * FROM document_folders WHERE id = ?', [id]);
    return r ? toFolder(r) : undefined;
  }

  listFolders(tripId: number, parentId: number | null): DocumentFolder[] {
    return this.db
      .all<FolderRow>('SELECT * FROM document_folders WHERE trip_id = ? AND parent_id IS ? ORDER BY name COLLATE NOCASE, id', [tripId, parentId])
      .map(toFolder);
  }

  renameFolder(id: number, name: string): void {
    this.db.run('UPDATE document_folders SET name = ? WHERE id = ?', [name, id]);
  }

  folderContents(id: number): { documents: number; folders: number } {
    const documents = this.db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM trip_documents WHERE folder_id IN (${SUBTREE})`, [id, id])!.n;
    const folders = this.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM document_folders WHERE parent_id = ?', [id])!.n;
    return { documents, folders };
  }

  removeFolder(id: number): string[] {
    const files = this.db.all<{ file_name: string }>(`SELECT file_name FROM trip_documents WHERE folder_id IN (${SUBTREE})`, [id, id]).map((r) => r.file_name);
    this.db.run(`DELETE FROM trip_documents WHERE folder_id IN (${SUBTREE})`, [id, id]);
    this.db.run('DELETE FROM document_folders WHERE parent_id = ?', [id]);
    this.db.run('DELETE FROM document_folders WHERE id = ?', [id]);
    return files;
  }

  rename(id: number, displayName: string): void {
    this.db.run('UPDATE trip_documents SET display_name = ? WHERE id = ?', [displayName, id]);
  }

  moveToFolder(id: number, folderId: number | null): void {
    this.db.run('UPDATE trip_documents SET folder_id = ? WHERE id = ?', [folderId, id]);
  }

  remove(id: number): string | null {
    const f = this.db.get<{ file_name: string }>('SELECT file_name FROM trip_documents WHERE id = ?', [id])?.file_name ?? null;
    this.db.run('DELETE FROM trip_documents WHERE id = ?', [id]);
    return f;
  }

  removeForTrip(tripId: number): string[] {
    const files = this.db.all<{ file_name: string }>('SELECT file_name FROM trip_documents WHERE trip_id = ?', [tripId]).map((r) => r.file_name);
    this.db.run('DELETE FROM trip_documents WHERE trip_id = ?', [tripId]);
    this.db.run('DELETE FROM document_folders WHERE trip_id = ? AND parent_id IS NOT NULL', [tripId]);
    this.db.run('DELETE FROM document_folders WHERE trip_id = ?', [tripId]);
    return files;
  }

  allFileNames(): string[] {
    return this.db.all<{ file_name: string }>('SELECT file_name FROM trip_documents').map((r) => r.file_name);
  }
}
