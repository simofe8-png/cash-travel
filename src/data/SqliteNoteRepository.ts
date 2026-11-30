import type { NewNote, Note, NotePlace, NoteRepository } from '../application/ports/NoteRepository';
import type { SqlDatabase } from '../application/ports/SqlDatabase';
import type { NoteAnchorType, NoteColor } from '../domain/note';

interface Row {
  id: number;
  trip_id: number | null;
  anchor_type: string;
  anchor_key: string;
  text: string;
  due_date: string | null;
  color: string;
  pos_x: number | null;
  pos_y: number | null;
  scale: number;
  collapsed: number;
  created_at: string;
  updated_at: string;
}

interface PlaceRow extends Row {
  doc_name: string | null;
  folder_name: string | null;
  tx_date: string | null;
  tx_amount: number | null;
  tx_currency: string | null;
}

const toNote = (r: Row): Note => ({
  id: r.id,
  tripId: r.trip_id,
  anchorType: r.anchor_type as NoteAnchorType,
  anchorKey: r.anchor_key,
  text: r.text,
  dueDate: r.due_date,
  color: r.color as NoteColor,
  posX: r.pos_x,
  posY: r.pos_y,
  scale: r.scale,
  collapsed: r.collapsed === 1,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

/** The anchor of `n` still exists (an active action, a document or folder of the same trip; screens/wallets always). */
const ALIVE = `(
  n.anchor_type IN ('SCREEN', 'WALLET')
  OR (n.anchor_type = 'TRANSACTION' AND EXISTS (SELECT 1 FROM transactions t WHERE t.id = CAST(n.anchor_key AS INTEGER) AND t.trip_id = n.trip_id AND t.deleted_at IS NULL))
  OR (n.anchor_type = 'DOCUMENT' AND EXISTS (SELECT 1 FROM trip_documents d WHERE d.id = CAST(n.anchor_key AS INTEGER) AND d.trip_id = n.trip_id))
  OR (n.anchor_type = 'FOLDER' AND EXISTS (SELECT 1 FROM document_folders f WHERE f.id = CAST(n.anchor_key AS INTEGER) AND f.trip_id = n.trip_id))
)`;

/** Sticky notes (ADR-0018). Not financial data. */
export class SqliteNoteRepository implements NoteRepository {
  constructor(private readonly db: SqlDatabase) {}

  add(n: NewNote): number {
    return this.db.run(
      `INSERT INTO notes (trip_id, anchor_type, anchor_key, text, due_date, color, scale, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [n.tripId, n.anchorType, n.anchorKey, n.text, n.dueDate, n.color, n.scale, n.createdAt, n.createdAt],
    ).lastInsertRowId;
  }

  get(id: number): Note | undefined {
    const r = this.db.get<Row>(`SELECT n.* FROM notes n WHERE n.id = ? AND ${ALIVE}`, [id]);
    return r ? toNote(r) : undefined;
  }

  update(id: number, f: Pick<Note, 'text' | 'dueDate' | 'color' | 'scale'>, updatedAt: string): void {
    this.db.run('UPDATE notes SET text = ?, due_date = ?, color = ?, scale = ?, updated_at = ? WHERE id = ?', [f.text, f.dueDate, f.color, f.scale, updatedAt, id]);
  }

  setLayout(id: number, l: Partial<Pick<Note, 'posX' | 'posY' | 'scale' | 'collapsed'>>): void {
    const sets: string[] = [];
    const params: (number | null)[] = [];
    const set = (column: string, value: number | null) => {
      sets.push(`${column} = ?`);
      params.push(value);
    };
    if (l.posX !== undefined) set('pos_x', l.posX);
    if (l.posY !== undefined) set('pos_y', l.posY);
    if (l.scale !== undefined) set('scale', l.scale);
    if (l.collapsed !== undefined) set('collapsed', l.collapsed ? 1 : 0);
    if (sets.length) this.db.run(`UPDATE notes SET ${sets.join(', ')} WHERE id = ?`, [...params, id]);
  }

  remove(id: number): void {
    this.db.run('DELETE FROM notes WHERE id = ?', [id]);
  }

  listVisible(tripId: number): (Note & { place: NotePlace })[] {
    return this.db
      .all<PlaceRow>(
        `SELECT n.*, d.display_name AS doc_name, f.name AS folder_name,
                t.occurred_local_date AS tx_date, t.amount_minor AS tx_amount, t.currency AS tx_currency
           FROM notes n
           LEFT JOIN trip_documents d ON n.anchor_type = 'DOCUMENT' AND d.id = CAST(n.anchor_key AS INTEGER)
           LEFT JOIN document_folders f ON n.anchor_type = 'FOLDER' AND f.id = CAST(n.anchor_key AS INTEGER)
           LEFT JOIN transactions t ON n.anchor_type = 'TRANSACTION' AND t.id = CAST(n.anchor_key AS INTEGER)
          WHERE (n.trip_id IS NULL OR n.trip_id = ?) AND ${ALIVE}
          ORDER BY n.created_at, n.id`,
        [tripId],
      )
      .map((r) => ({
        ...toNote(r),
        place: { documentName: r.doc_name, folderName: r.folder_name, transactionDate: r.tx_date, transactionAmountMinor: r.tx_amount, transactionCurrency: r.tx_currency },
      }));
  }

  listByType(tripId: number, type: NoteAnchorType): Note[] {
    const sql =
      type === 'SCREEN'
        ? `SELECT n.* FROM notes n WHERE n.anchor_type = 'SCREEN' ORDER BY n.created_at, n.id`
        : `SELECT n.* FROM notes n WHERE n.anchor_type = ? AND n.trip_id = ? AND ${ALIVE} ORDER BY n.created_at, n.id`;
    return this.db.all<Row>(sql, type === 'SCREEN' ? [] : [type, tripId]).map(toNote);
  }

  removeForTrip(tripId: number): void {
    this.db.run('DELETE FROM notes WHERE trip_id = ?', [tripId]);
  }

  removeOrphans(): number {
    return this.db.run(`DELETE FROM notes WHERE id IN (SELECT n.id FROM notes n WHERE NOT ${ALIVE})`).changes;
  }
}
