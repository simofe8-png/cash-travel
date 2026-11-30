// Migration 0007 (sticky notes, ADR-0018): upgrade keeps data; constraints hold.
import { NodeSqliteDatabase } from '../../testing/NodeSqliteDatabase';
import { migrate } from './migrate';
import { MIGRATIONS } from './migrations';

const T = '2026-12-09T10:00:00.000Z';

describe('migration 0007 notes', () => {
  it('upgrades from version 6 without touching existing data', () => {
    const db = new NodeSqliteDatabase();
    migrate(db, MIGRATIONS.slice(0, 6), () => T);
    db.run(`INSERT INTO trips (id, name, start_date, end_date, created_at, updated_at) VALUES (1, 'Rome', '2026-11-01', '2026-11-10', ?, ?)`, [T, T]);
    const trips = db.all('SELECT * FROM trips');
    expect(migrate(db, MIGRATIONS, () => T).applied).toEqual([7]);
    expect(db.all('SELECT * FROM trips')).toEqual(trips);
    expect(db.all('SELECT * FROM notes')).toEqual([]);
  });

  it('constraints: screen notes have no trip, thing notes have one; text, date, colour and screen names', () => {
    const db = new NodeSqliteDatabase();
    migrate(db, MIGRATIONS, () => T);
    db.run(`INSERT INTO trips (id, name, start_date, end_date, created_at, updated_at) VALUES (1, 'Rome', '2026-11-01', '2026-11-10', ?, ?)`, [T, T]);
    const ins = (trip: number | null, type: string, key: string, text = 'x', due: string | null = null, color = 'YELLOW') =>
      db.run('INSERT INTO notes (trip_id, anchor_type, anchor_key, text, due_date, color, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [trip, type, key, text, due, color, T, T]);
    expect(() => ins(null, 'SCREEN', 'home')).not.toThrow();
    expect(() => ins(1, 'WALLET', 'THB', 'y', '2026-12-12', 'PINK')).not.toThrow();
    expect(() => ins(1, 'SCREEN', 'home')).toThrow(/CHECK/);
    expect(() => ins(null, 'WALLET', 'THB')).toThrow(/CHECK/);
    expect(() => ins(null, 'SCREEN', 'add')).toThrow(/CHECK/);
    expect(() => ins(null, 'SCREEN', 'home', '  ')).toThrow(/CHECK/);
    expect(() => ins(null, 'SCREEN', 'home', 'x', '2026-02-30')).toThrow(/CHECK/);
    expect(() => ins(null, 'SCREEN', 'home', 'x', null, 'RED')).toThrow(/CHECK/);
    expect(() => ins(9, 'WALLET', 'THB')).toThrow(/FOREIGN KEY/);
  });
});
