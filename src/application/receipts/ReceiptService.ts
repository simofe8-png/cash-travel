import { DOCUMENT_EXTENSION, isImageDocument, type DocumentMimeType } from '../../domain/document';
import { inspectImport, type ImportInspector, type ViewerContent } from '../documents/DocumentService';
import type { Clock } from '../ports/Clock';
import type { DocumentRenderer, DocumentSource, RenderedPage } from '../ports/DocumentStore';
import type { ReceiptRepository } from '../ports/ReceiptRepository';
import type { ReceiptCamera, ReceiptStore } from '../ports/ReceiptStore';
import type { UnitOfWork } from '../ports/UnitOfWork';

/** Files without a DB reference younger than this are left alone (an attach may be in progress). */
export const ORPHAN_GRACE_MS = 60 * 60 * 1000;

export interface ReceiptView {
  readonly uri: string;
  readonly mimeType: DocumentMimeType;
  /** JPEG/PNG show directly as an image; PDF and HEIC need the document renderer. */
  readonly displayableImage: boolean;
}

/** Picking a file for a receipt (shares the document picker/renderer; ADR-0015). */
export interface ReceiptFileAdapters {
  readonly inspector: ImportInspector;
  readonly source: DocumentSource;
  readonly renderer: DocumentRenderer;
}

export interface CleanupReport {
  readonly orphanFilesDeleted: number;
  readonly deletedTransactionReceipts: number;
  readonly danglingRowsRemoved: number;
}

/**
 * Receipt photo lifecycle. Order of operations keeps DB and files consistent:
 * attach = copy file → write row atomically → delete the replaced file after commit;
 * a failed row write deletes the new file. Remove = delete row → delete file.
 * Anything left behind by a crash is reconciled by `cleanup`.
 */
export class ReceiptService {
  constructor(
    private readonly repo: ReceiptRepository,
    private readonly store: ReceiptStore,
    private readonly camera: ReceiptCamera,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly files: ReceiptFileAdapters,
  ) {}

  capture(): ReturnType<ReceiptCamera['capture']> {
    return this.camera.capture();
  }

  /** System file picker (PDF/JPG/PNG/HEIC); the picked file is a temporary copy until attached. */
  pickFile(): ReturnType<DocumentSource['pickFile']> {
    return this.files.source.pickFile();
  }

  /** Validates a picked file by content before it is kept (rejected files are discarded); returns its type. */
  async inspect(tempUri: string): Promise<DocumentMimeType> {
    return (await inspectImport(this.files.inspector, tempUri)).mime;
  }

  uriFor(transactionId: number): string | null {
    return this.receipt(transactionId)?.uri ?? null;
  }

  receipt(transactionId: number): ReceiptView | null {
    const r = this.repo.get(transactionId);
    if (!r || !this.store.exists(r.fileName)) return null;
    return { uri: this.store.uriOf(r.fileName), mimeType: r.mimeType, displayableImage: r.mimeType === 'image/jpeg' || r.mimeType === 'image/png' };
  }

  viewerAvailable(): boolean {
    return this.files.renderer.isAvailable();
  }

  /** Viewer content for a PDF/HEIC receipt (rendered by the document renderer, cached under the file name). */
  async openForViewing(transactionId: number, imageMaxPx: number): Promise<ViewerContent | 'missing'> {
    const r = this.repo.get(transactionId);
    if (!r || !this.store.exists(r.fileName)) return 'missing';
    const uri = this.store.uriOf(r.fileName);
    if (isImageDocument(r.mimeType)) return { kind: 'image', page: await this.files.renderer.renderImage(uri, r.fileName, imageMaxPx) };
    return { kind: 'pdf', pages: await this.files.renderer.pdfPageSizes(uri) };
  }

  renderPdfPage(transactionId: number, page: number, widthPx: number): Promise<RenderedPage> {
    const r = this.repo.get(transactionId);
    if (!r) throw new Error(`Transaction ${transactionId} has no receipt`);
    return this.files.renderer.renderPdfPage(this.store.uriOf(r.fileName), r.fileName, page, widthPx);
  }

  /** Attaches a camera photo (JPEG) or an inspected picked file of the given type. */
  async attach(transactionId: number, tempUri: string, mimeType: DocumentMimeType = 'image/jpeg'): Promise<void> {
    const fileName = await this.store.importFrom(tempUri, DOCUMENT_EXTENSION[mimeType]);
    let previous: string | null;
    try {
      previous = this.uow.run(() => this.repo.set(transactionId, fileName, mimeType, this.clock.now()));
    } catch (e) {
      this.store.remove(fileName);
      throw e;
    }
    if (previous && previous !== fileName) this.store.remove(previous);
  }

  /** Deletes photo files whose rows were already removed in a committed transaction (best effort). */
  deleteFiles(fileNames: readonly string[]): void {
    for (const f of fileNames) {
      try {
        this.store.remove(f);
      } catch {
        // Left for `cleanup` (unreferenced files are removed after the grace period).
      }
    }
  }

  remove(transactionId: number): void {
    const previous = this.uow.run(() => this.repo.remove(transactionId));
    if (previous) this.store.remove(previous);
  }

  /**
   * Safe reconciliation (startup): deletes receipts of soft-deleted transactions, rows whose file is
   * missing, and unreferenced files older than the grace period. Never touches financial data.
   */
  cleanup(): CleanupReport {
    let deletedTransactionReceipts = 0;
    for (const r of this.repo.ofDeletedTransactions()) {
      this.remove(r.transactionId);
      deletedTransactionReceipts++;
    }
    let danglingRowsRemoved = 0;
    for (const name of this.repo.allFileNames()) {
      // A row pointing to a missing file (e.g. storage cleared) is dropped so the UI never shows a broken photo.
      if (!this.store.exists(name)) danglingRowsRemoved += this.uow.run(() => this.repo.removeByFile(name));
    }
    const now = Date.parse(this.clock.now());
    let orphanFilesDeleted = 0;
    const live = new Set(this.repo.allFileNames());
    for (const f of this.store.listFiles()) {
      if (live.has(f.name)) continue;
      if (f.modifiedMs !== null && now - f.modifiedMs < ORPHAN_GRACE_MS) continue;
      this.store.remove(f.name);
      orphanFilesDeleted++;
    }
    return { orphanFilesDeleted, deletedTransactionReceipts, danglingRowsRemoved };
  }
}
