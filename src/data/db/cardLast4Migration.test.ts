// Migration 0004 (card last four digits, ADR-0014): upgrade from schema v3 keeps existing data; constraints hold.
import { NodeSqliteDatabase } from '../../testing/NodeSqliteDatabase';
import { migrate } from './migrate';
import { MIGRATIONS } from './migrations';

const T = '2026-11-30T10:00:00.000Z';
const expense = (fields: Record<string, string | number | null>) => {
  const base: Record<string, string | number | null> = {
    trip_id: 1, type: 'EXPENSE', occurred_at: T, occurred_local_date: '2026-11-30', tz_offset_min: 120, amount_minor: 1000,
    currency: 'EUR', category_id: 1, payment_method: 'CARD', revision: 1, created_at: T, updated_at: T, ...fields,
  };
  const cols = Object.keys(base);
  return [`INSERT INTO transactions (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, cols.map((c) => base[c]!)] as const;
};

function v3WithExpense() {
  const db = new NodeSqliteDatabase();
  migrate(db, MIGRATIONS.slice(0, 3), () => T);
  db.run(`INSERT INTO trips (id, name, start_date, end_date, created_at, updated_at) VALUES (1, 'Rome', '2026-11-01', '2026-11-10', ?, ?)`, [T, T]);
  db.run(`INSERT INTO categories (id, builtin_key, icon, sort_order, created_at) VALUES (1, 'FOOD', 'food', 1, ?) ON CONFLICT DO NOTHING`, [T]);
  db.run(...expense({}));
  return db;
}

describe('migration 0004 card_last4', () => {
  it('upgrades a v3 database without touching existing rows', () => {
    const db = v3WithExpense();
    const before = db.all('SELECT * FROM transactions');
    expect(migrate(db, MIGRATIONS.slice(0, 4), () => T).applied).toEqual([4]);
    expect(db.all('SELECT * FROM transactions')).toEqual(before.map((r) => ({ ...(r as object), card_last4: null })));
    expect(db.all('PRAGMA foreign_key_check')).toEqual([]);
  });

  it('accepts only four digits, and only on a card expense', () => {
    const db = v3WithExpense();
    migrate(db, MIGRATIONS, () => T);
    db.run(...expense({ card_last4: '0042' }));
    for (const bad of ['123', '12345', '12a4', '１２３４', ' 123']) expect(() => db.run(...expense({ card_last4: bad }))).toThrow(/CHECK/);
    expect(() => db.run(...expense({ payment_method: 'CASH', card_last4: '1234' }))).toThrow(/CHECK/);
    expect(() =>
      db.run(...expense({ type: 'ATM_WITHDRAWAL', category_id: null, payment_method: null, card_last4: '1234' })),
    ).toThrow(/CHECK/);
  });
});
