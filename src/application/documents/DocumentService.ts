import {
  DOCUMENT_EXTENSION,
  DOCUMENT_SNIFF_BYTES,
  MAX_DOCUMENT_BYTES,
  displayNameFromFileName,
  isImageDocument,
  normalizeDocumentName,
  sniffDocumentType,
  type DocumentMimeType,
} from '../../domain/document';
import { localDateOf } from '../../domain/time';
import type { Clock } from '../ports/Clock';
import type { DocumentRenderer, DocumentSource, DocumentStore, RenderedPage } from '../ports/DocumentStore';
import type { DocumentFolder, TripDocument, TripDocumentRepository } from '../ports/TripDocumentRepository';
import type { UnitOfWork } from '../ports/UnitOfWork';

/** Files without a DB reference younger than this are left alone (an import may be in progress). */
export const DOCUMENT_ORPHAN_GRACE_MS = 60 * 60 * 1000;
/** Free space kept after an import so the database and the OS can still write. */
export const DOCUMENT_STORAGE_RESERVE = 20 * 1024 * 1024;

export type DocumentImportErrorCode = 'UNSUPPORTED' | 'EMPTY' | 'TOO_LARGE' | 'NO_SPACE' | 'COPY_FAILED';

export class DocumentImportError extends Error {
  constructor(readonly code: DocumentImportErrorCode, cause?: unknown) {
    super(`Document import failed: ${code}`, cause === undefined ? undefined : { cause });
    this.name = 'DocumentImportError';
  }
}

/** Longest folder name (the database allows the same). */
export const MAX_FOLDER_NAME_LENGTH = 60;

export type FolderErrorCode = 'NAME_EMPTY' | 'NAME_TAKEN' | 'TOO_DEEP';

export class FolderError extends Error {
  constructor(readonly code: FolderErrorCode) {
    super(`Folder operation failed: ${code}`);
    this.name = 'FolderError';
  }
}

export interface FolderView extends DocumentFolder {
  /** Documents and sub-folders anywhere inside the folder. */
  readonly documentCount: number;
  readonly folderCount: number;
  /** Whether a sub-folder can be created inside it (two levels at most). */
  readonly canHaveSubfolders: boolean;
}

/** A place a document can be moved to: the top level (id null) or a folder, with its depth (0 = top level). */
export interface FolderDestination {
  readonly id: number | null;
  readonly name: string;
  readonly depth: 0 | 1 | 2;
}

/** One level of the documents tree: where we are, what is above, and what is inside. */
export interface FolderListing {
  /** The open folder, or null at the top level. */
  readonly folder: FolderView | null;
  /** Ancestors from the top level down to the open folder (excluded). */
  readonly path: readonly DocumentFolder[];
  readonly folders: readonly FolderView[];
  readonly documents: readonly TripDocumentView[];
  /** Whether "new folder" is offered here. */
  readonly canCreateFolder: boolean;
}

const folderName = (input: string): string | null => {
  const s = input.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return s ? [...s].slice(0, MAX_FOLDER_NAME_LENGTH).join('').trim() : null;
};

/** The temporary-file checks shared by document and receipt imports. */
export type ImportInspector = Pick<DocumentStore, 'readHead' | 'sizeOf' | 'availableBytes' | 'discardSource'>;

/**
 * Validates a picked/captured temporary file by content: supported type (magic bytes), not empty, not oversized,
 * enough free space. A rejected file's temporary copy is discarded.
 */
export async function inspectImport(files: ImportInspector, sourceUri: string): Promise<{ mime: DocumentMimeType; size: number }> {
  let mime: DocumentMimeType | null;
  let size: number;
  try {
    mime = sniffDocumentType(await files.readHead(sourceUri, DOCUMENT_SNIFF_BYTES));
    size = files.sizeOf(sourceUri);
  } catch (e) {
    files.discardSource(sourceUri);
    throw new DocumentImportError('COPY_FAILED', e);
  }
  const reject = (code: DocumentImportErrorCode) => {
    files.discardSource(sourceUri);
    return new DocumentImportError(code);
  };
  if (size <= 0) throw reject('EMPTY');
  if (!mime) throw reject('UNSUPPORTED');
  if (size > MAX_DOCUMENT_BYTES) throw reject('TOO_LARGE');
  const free = files.availableBytes();
  if (free !== null && size + DOCUMENT_STORAGE_RESERVE > free) throw reject('NO_SPACE');
  return { mime, size };
}

export interface TripDocumentView extends TripDocument {
  /** Local calendar date the document was added (device offset). */
  readonly createdLocalDate: string;
  readonly isImage: boolean;
  /** False when the private file is gone (e.g. app storage cleared); the row stays so the user sees it. */
  readonly available: boolean;
}

export type ViewerContent =
  | { kind: 'pdf'; pages: { width: number; height: number }[] }
  | { kind: 'image'; page: RenderedPage };

/**
 * Trip document lifecycle (ADR-0013). Order of operations keeps DB and files consistent:
 * import = validate → copy into private storage → write row (a failed write deletes the copy);
 * delete = remove row → delete file. Documents never touch financial data.
 */
export class DocumentService {
  constructor(
    private readonly repo: TripDocumentRepository,
    private readonly store: DocumentStore,
    private readonly source: DocumentSource,
    private readonly renderer: DocumentRenderer,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  list(tripId: number): TripDocumentView[] {
    return this.repo.listForTrip(tripId).map((d) => this.view(d));
  }

  /** The contents of one folder (null = top level) of a trip. */
  browse(tripId: number, folderId: number | null): FolderListing {
    const folder = folderId === null ? null : this.requireFolder(tripId, folderId);
    const path: DocumentFolder[] = [];
    for (let p = folder?.parentId ?? null; p !== null; ) {
      const f = this.requireFolder(tripId, p);
      path.unshift(f);
      p = f.parentId;
    }
    return {
      folder: folder ? this.folderView(folder) : null,
      path,
      folders: this.repo.listFolders(tripId, folderId).map((f) => this.folderView(f)),
      documents: this.repo.listInFolder(tripId, folderId).map((d) => this.view(d)),
      canCreateFolder: folder === null || folder.parentId === null,
    };
  }

  /** Creates a folder at the top level or inside a top-level folder (two levels). */
  createFolder(tripId: number, parentId: number | null, name: string): number {
    const n = folderName(name);
    if (!n) throw new FolderError('NAME_EMPTY');
    if (parentId !== null && this.requireFolder(tripId, parentId).parentId !== null) throw new FolderError('TOO_DEEP');
    this.assertNameFree(tripId, parentId, n, null);
    return this.uow.run(() => this.repo.addFolder(tripId, parentId, n, this.clock.now()));
  }

  renameFolder(tripId: number, id: number, name: string): void {
    const f = this.requireFolder(tripId, id);
    const n = folderName(name);
    if (!n) throw new FolderError('NAME_EMPTY');
    this.assertNameFree(tripId, f.parentId, n, id);
    this.repo.renameFolder(id, n);
  }

  /** Deletes a folder with everything inside it (rows atomically, then the files). */
  deleteFolder(tripId: number, id: number): void {
    this.requireFolder(tripId, id);
    const files = this.uow.run(() => this.repo.removeFolder(id));
    this.deleteFiles(files);
  }

  /** Every place in the trip a document can be filed: the top level, then each folder followed by its sub-folders. */
  destinations(tripId: number): FolderDestination[] {
    const out: FolderDestination[] = [{ id: null, name: 'מסמכים', depth: 0 }];
    for (const f of this.repo.listFolders(tripId, null)) {
      out.push({ id: f.id, name: f.name, depth: 1 });
      for (const g of this.repo.listFolders(tripId, f.id)) out.push({ id: g.id, name: g.name, depth: 2 });
    }
    return out;
  }

  /** Moves a document to another folder of the same trip (null = top level). The file itself stays where it is. */
  moveDocument(tripId: number, id: number, folderId: number | null): void {
    this.require(tripId, id);
    if (folderId !== null) this.requireFolder(tripId, folderId);
    this.repo.moveToFolder(id, folderId);
  }

  get(tripId: number, id: number): TripDocumentView | undefined {
    const d = this.repo.get(id);
    return d && d.tripId === tripId ? this.view(d) : undefined;
  }

  pickFile(): ReturnType<DocumentSource['pickFile']> {
    return this.source.pickFile();
  }

  capturePhoto(): ReturnType<DocumentSource['capturePhoto']> {
    return this.source.capturePhoto();
  }

  /**
   * Imports a picked/captured temporary file into the trip. The type comes from the file content;
   * unsupported, empty or oversized files and a full disk are rejected before anything is stored.
   */
  async importFile(tripId: number, sourceUri: string, originalName: string, displayName?: string, folderId: number | null = null): Promise<number> {
    if (folderId !== null) {
      try {
        this.requireFolder(tripId, folderId);
      } catch (e) {
        this.store.discardSource(sourceUri);
        throw e;
      }
    }
    const { mime, size } = await inspectImport(this.store, sourceUri);

    let fileName: string;
    try {
      fileName = await this.store.importFrom(sourceUri, DOCUMENT_EXTENSION[mime]);
    } catch (e) {
      this.store.discardSource(sourceUri);
      throw new DocumentImportError('COPY_FAILED', e);
    }
    // A picker that cannot tell the file's name yields "": the document is then simply called "מסמך".
    const original = normalizeDocumentName(originalName) ?? `מסמך.${DOCUMENT_EXTENSION[mime]}`;
    const name = (displayName !== undefined ? normalizeDocumentName(displayName) : null) ?? displayNameFromFileName(original) ?? original;
    try {
      return this.uow.run(() =>
        this.repo.add({ tripId, fileName, originalName: original, displayName: name, mimeType: mime, sizeBytes: size, createdAt: this.clock.now(), folderId }),
      );
    } catch (e) {
      this.store.remove(fileName);
      throw e;
    }
  }

  /** Returns false when the name is empty after normalisation (nothing changes). */
  rename(tripId: number, id: number, displayName: string): boolean {
    const name = normalizeDocumentName(displayName);
    if (!name) return false;
    this.require(tripId, id);
    this.repo.rename(id, name);
    return true;
  }

  delete(tripId: number, id: number): void {
    this.require(tripId, id);
    const file = this.uow.run(() => this.repo.remove(id));
    if (file) this.deleteFiles([file]);
  }

  async share(tripId: number, id: number): Promise<'shared' | 'sharing_unavailable' | 'missing'> {
    const d = this.require(tripId, id);
    if (!this.store.exists(d.fileName)) return 'missing';
    const ext = DOCUMENT_EXTENSION[d.mimeType];
    return this.store.share(d.fileName, `${d.displayName}.${ext}`, d.mimeType);
  }

  /** Deletes files whose rows were already removed in a committed transaction (best effort). */
  deleteFiles(fileNames: readonly string[]): void {
    for (const f of fileNames) {
      try {
        this.store.remove(f);
      } catch {
        // Left for `cleanup` (unreferenced files are removed after the grace period).
      }
    }
  }

  viewerAvailable(): boolean {
    return this.renderer.isAvailable();
  }

  /** What the viewer shows: PDF page sizes (pages render lazily) or the image's display copy. */
  async openForViewing(tripId: number, id: number, imageMaxPx: number): Promise<ViewerContent | 'missing'> {
    const d = this.require(tripId, id);
    if (!this.store.exists(d.fileName)) return 'missing';
    const uri = this.store.uriOf(d.fileName);
    if (isImageDocument(d.mimeType)) return { kind: 'image', page: await this.renderer.renderImage(uri, d.fileName, imageMaxPx) };
    return { kind: 'pdf', pages: await this.renderer.pdfPageSizes(uri) };
  }

  renderPdfPage(tripId: number, id: number, page: number, widthPx: number): Promise<RenderedPage> {
    const d = this.require(tripId, id);
    return this.renderer.renderPdfPage(this.store.uriOf(d.fileName), d.fileName, page, widthPx);
  }

  /**
   * Safe reconciliation (startup): deletes stored files no row references (older than the grace
   * period) and temporary share copies/renders. Rows whose file is missing are kept and shown as
   * missing, so the user decides. Never touches financial data.
   */
  cleanup(): { orphanFilesDeleted: number } {
    this.store.cleanupTemporary();
    const live = new Set(this.repo.allFileNames());
    const now = Date.parse(this.clock.now());
    let orphanFilesDeleted = 0;
    for (const f of this.store.listFiles()) {
      if (live.has(f.name)) continue;
      if (f.modifiedMs !== null && now - f.modifiedMs < DOCUMENT_ORPHAN_GRACE_MS) continue;
      this.store.remove(f.name);
      orphanFilesDeleted++;
    }
    return { orphanFilesDeleted };
  }

  private require(tripId: number, id: number): TripDocument {
    const d = this.repo.get(id);
    // Trip isolation: a document is only reachable through its own trip.
    if (!d || d.tripId !== tripId) throw new Error(`Document ${id} not found in trip ${tripId}`);
    return d;
  }

  private requireFolder(tripId: number, id: number): DocumentFolder {
    const f = this.repo.getFolder(id);
    // Trip isolation, as for documents.
    if (!f || f.tripId !== tripId) throw new Error(`Folder ${id} not found in trip ${tripId}`);
    return f;
  }

  private assertNameFree(tripId: number, parentId: number | null, name: string, exceptId: number | null): void {
    const key = name.toLocaleLowerCase();
    if (this.repo.listFolders(tripId, parentId).some((f) => f.id !== exceptId && f.name.toLocaleLowerCase() === key)) throw new FolderError('NAME_TAKEN');
  }

  private folderView(f: DocumentFolder): FolderView {
    const c = this.repo.folderContents(f.id);
    return { ...f, documentCount: c.documents, folderCount: c.folders, canHaveSubfolders: f.parentId === null };
  }

  private view(d: TripDocument): TripDocumentView {
    return {
      ...d,
      createdLocalDate: localDateOf(d.createdAt, this.clock.offsetMinutes()),
      isImage: isImageDocument(d.mimeType),
      available: this.store.exists(d.fileName),
    };
  }
}
