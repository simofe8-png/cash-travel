import type { Migration } from '../migrate';
import { m0001CoreSchema } from './0001_core_schema';
import { m0002TripPurge } from './0002_trip_purge';
import { m0003TripDocuments } from './0003_trip_documents';
import { m0004CardLast4 } from './0004_card_last4';
import { m0005ReceiptFiles } from './0005_receipt_files';
import { m0006DocumentFolders } from './0006_document_folders';
import { m0007Notes } from './0007_notes';
import { m0008NoteLayout } from './0008_note_layout';

/** Ordered schema migrations. Append only; never edit a shipped migration. */
export const MIGRATIONS: readonly Migration[] = [m0001CoreSchema, m0002TripPurge, m0003TripDocuments, m0004CardLast4, m0005ReceiptFiles, m0006DocumentFolders, m0007Notes, m0008NoteLayout];
