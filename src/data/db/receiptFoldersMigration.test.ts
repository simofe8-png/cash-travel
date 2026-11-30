// Migrations 0005 (receipt file types, ADR-0015) and 0006 (document folders, ADR-0016): upgrades keep existing data.
import { NodeSqliteDatabase } from '../../testing/NodeSqliteDatabase';
import { migrate } from './migrate';
import { MIGRATIONS } from './migrations';

const T = '2026-11-30T10:00:00.000Z';

function v4WithData() {
  const db = new NodeSqliteDatabase();
  migrate(db, MIGRATIONS.slice(0, 4), () => T);
  db.run(`INSERT INTO trips (id, name, start_date, end_date, created_at, updated_at) VALUES (1, 'Rome', '2026-11-01', '2026-11-10', ?, ?)`, [T, T]);
  db.run(`INSERT INTO categories (id, builtin_key, icon, sort_order, created_at) VALUES (1, 'FOOD', 'food', 1, ?) ON CONFLICT DO NOTHING`, [T]);
  db.run(
    `INSERT INTO transactions (id, trip_id, type, occurred_at, occurred_local_date, tz_offset_min, amount_minor, currency, category_id, payment_method, revision, created_at, updated_at)
     VALUES (1, 1, 'EXPENSE', ?, '2026-11-02', 60, 500, 'EUR', 1, 'CASH', 1, ?, ?)`,
    [T, T, T],
  );
  db.run(`INSERT INTO receipts (transaction_id, file_name, created_at) VALUES (1, 'r-old.jpg', ?)`, [T]);
  db.run(
    `INSERT INTO trip_documents (trip_id, file_name, original_name, display_name, mime_type, size_bytes, created_at)
     VALUES (1, 'd-a.pdf', 'a.pdf', 'a', 'application/pdf', 10, ?)`,
    [T],
  );
  return db;
}

describe('migrations 0005 receipt_files + 0006 document_folders', () => {
  it('existing receipts become JPEG receipts; existing documents stay at the top level', () => {
    const db = v4WithData();
    const tx = db.all('SELECT * FROM transactions');
    expect(migrate(db, MIGRATIONS.slice(0, 6), () => T).applied).toEqual([5, 6]);
    expect(db.all('SELECT file_name, mime_type FROM receipts')).toEqual([{ file_name: 'r-old.jpg', mime_type: 'image/jpeg' }]);
    expect(db.all('SELECT display_name, folder_id FROM trip_documents')).toEqual([{ display_name: 'a', folder_id: null }]);
    expect(db.all('SELECT * FROM transactions')).toEqual(tx);
    expect(db.all('PRAGMA foreign_key_check')).toEqual([]);
  });

  it('receipt type and folder names are constrained', () => {
    const db = v4WithData();
    migrate(db, MIGRATIONS.slice(0, 6), () => T);
    expect(() => db.run(`UPDATE receipts SET mime_type = 'image/gif'`)).toThrow(/CHECK/);
    expect(() => db.run(`INSERT INTO document_folders (trip_id, name, created_at) VALUES (1, '  ', ?)`, [T])).toThrow(/CHECK/);
    expect(() => db.run(`INSERT INTO document_folders (trip_id, name, created_at) VALUES (99, 'x', ?)`, [T])).toThrow(/FOREIGN KEY/);
    expect(() => db.run(`UPDATE trip_documents SET folder_id = 99`)).toThrow();
  });
});
