import type { DocumentMimeType } from '../../domain/document';

export interface TripDocument {
  readonly id: number;
  readonly tripId: number;
  /** Bare file name inside the app-private documents directory. */
  readonly fileName: string;
  /** Name of the file the user imported (or of the camera capture). */
  readonly originalName: string;
  readonly displayName: string;
  readonly mimeType: DocumentMimeType;
  readonly sizeBytes: number;
  /** ISO instant. */
  readonly createdAt: string;
  /** Folder of the same trip, or null for the top level (ADR-0016). */
  readonly folderId: number | null;
}

export type NewTripDocument = Omit<TripDocument, 'id'>;

export interface DocumentFolder {
  readonly id: number;
  readonly tripId: number;
  /** Null for a top-level folder; sub-folders sit directly under a top-level folder (two levels). */
  readonly parentId: number | null;
  readonly name: string;
  readonly createdAt: string;
}

/** Trip document metadata. Not financial data (no ledger effect). */
export interface TripDocumentRepository {
  add(doc: NewTripDocument): number;
  get(id: number): TripDocument | undefined;
  /** Newest first. */
  listForTrip(tripId: number): TripDocument[];
  /** Documents directly inside a folder (null = top level), newest first. */
  listInFolder(tripId: number, folderId: number | null): TripDocument[];
  addFolder(tripId: number, parentId: number | null, name: string, createdAt: string): number;
  getFolder(id: number): DocumentFolder | undefined;
  /** Folders directly inside a folder (null = top level), by name. */
  listFolders(tripId: number, parentId: number | null): DocumentFolder[];
  renameFolder(id: number, name: string): void;
  /** Number of documents and sub-folders anywhere inside a folder. */
  folderContents(id: number): { documents: number; folders: number };
  /** Removes a folder with its sub-folders and documents; returns the removed documents' file names. */
  removeFolder(id: number): string[];
  rename(id: number, displayName: string): void;
  /** Files a document in a folder of its trip (null = top level). */
  moveToFolder(id: number, folderId: number | null): void;
  /** Removes the row; returns its file name, if any. */
  remove(id: number): string | null;
  /** Removes every document row and folder of a trip; returns the documents' file names. */
  removeForTrip(tripId: number): string[];
  allFileNames(): string[];
}
