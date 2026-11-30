import type { Migration } from '../migrate';

/**
 * Receipts imported from a file (owner request, ADR-0015): besides camera photos (JPEG), a receipt may be a
 * PDF, PNG or HEIC picked from the phone. The type is recorded so the app knows how to show it.
 * Existing receipts are camera JPEGs.
 */
export const m0005ReceiptFiles: Migration = {
  version: 5,
  name: 'receipt_files',
  up: (db) =>
    db.exec(`
ALTER TABLE receipts ADD COLUMN mime_type TEXT NOT NULL DEFAULT 'image/jpeg'
  CHECK (mime_type IN ('application/pdf', 'image/jpeg', 'image/png', 'image/heic'));
`),
};
