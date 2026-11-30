// Sticky notes (ADR-0018): stick on screens and things, due-date urgency, trip isolation, orphans, trip deletion.
import { money } from '../../domain/money';
import { dueLabel, normalizeNoteText, noteUrgency } from '../../domain/note';
import { SAMPLE } from '../../testing/FakeDocuments';
import { testServices } from '../../testing/services';
import { NoteError } from './NoteService';

function setup() {
  const s = testServices();
  s.clock.set('2026-12-09T08:00:00.000Z', 120); // local date 2026-12-09
  const trip = (name: string) => s.tripService.createTrip({ name, startDate: '2026-12-01', endDate: '2026-12-20', reportingCurrency: 'ILS' }, [money(100000, 'THB')]);
  const a = trip('A');
  const b = trip('B');
  return { s, a, b, ns: s.noteService };
}

const codeOf = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return e instanceof NoteError ? e.code : 'other';
  }
  return 'no error';
};

describe('note domain', () => {
  it('normalises text and keeps line breaks', () => {
    expect(normalizeNoteText('  להוציא   ויזה \r\n\r\n\r\n עד 12  ')).toBe('להוציא ויזה\n\nעד 12');
    expect(normalizeNoteText(' \n\t ')).toBeNull();
    expect([...normalizeNoteText('א'.repeat(600))!]).toHaveLength(500);
  });

  it('urgency: later, soon (≤ 3 days), overdue; labels', () => {
    expect(noteUrgency(null, '2026-12-09')).toEqual({ urgency: 'NONE', daysLeft: null });
    expect(noteUrgency('2026-12-20', '2026-12-09')).toEqual({ urgency: 'LATER', daysLeft: 11 });
    expect(noteUrgency('2026-12-12', '2026-12-09')).toEqual({ urgency: 'SOON', daysLeft: 3 });
    expect(noteUrgency('2026-12-09', '2026-12-09')).toEqual({ urgency: 'SOON', daysLeft: 0 });
    expect(noteUrgency('2026-12-05', '2026-12-09')).toEqual({ urgency: 'OVERDUE', daysLeft: -4 });
    expect([0, 1, 3, -1, -4].map(dueLabel)).toEqual(['היום', 'מחר', 'עוד 3 ימים', 'עבר לפני יום', 'עבר לפני 4 ימים']);
  });
});

describe('NoteService', () => {
  it('screen notes show in every trip; thing notes only in their trip', () => {
    const { a, b, ns } = setup();
    ns.stick(a, { type: 'SCREEN', key: 'home' }, { text: 'להוציא ויזה', dueDate: '2026-12-12' });
    ns.stick(a, { type: 'WALLET', key: 'THB' }, { text: 'לשמור 2,000 לטוק-טוק', color: 'PINK' });
    const home = ns.forAnchor(b, { type: 'SCREEN', key: 'home' });
    expect(home.map((n) => [n.text, n.urgency, n.daysLeft, n.tripId])).toEqual([['להוציא ויזה', 'SOON', 3, null]]);
    expect(ns.forAnchor(a, { type: 'WALLET', key: 'THB' }).map((n) => [n.text, n.color])).toEqual([['לשמור 2,000 לטוק-טוק', 'PINK']]);
    expect(ns.forAnchor(b, { type: 'WALLET', key: 'THB' })).toEqual([]);
    expect(ns.all(a)).toHaveLength(2);
    expect(ns.all(b)).toHaveLength(1);
  });

  it('validates text, date, colour and screen', () => {
    const { a, ns } = setup();
    expect(codeOf(() => ns.stick(a, { type: 'SCREEN', key: 'home' }, { text: '   ' }))).toBe('TEXT_EMPTY');
    expect(codeOf(() => ns.stick(a, { type: 'SCREEN', key: 'home' }, { text: 'x', dueDate: '2026-02-30' }))).toBe('BAD_DATE');
    expect(codeOf(() => ns.stick(a, { type: 'SCREEN', key: 'home' }, { text: 'x', color: 'RED' as never }))).toBe('BAD_COLOR');
    expect(codeOf(() => ns.stick(a, { type: 'SCREEN', key: 'add' as never }, { text: 'x' }))).toBe('BAD_ANCHOR');
  });

  it('edit and remove; another trip cannot reach a trip note', () => {
    const { a, b, ns } = setup();
    const id = ns.stick(a, { type: 'WALLET', key: 'THB' }, { text: 'one' });
    expect(() => ns.edit(b, id, { text: 'x' })).toThrow();
    expect(() => ns.remove(b, id)).toThrow();
    ns.edit(a, id, { text: 'two', dueDate: '2026-12-08', color: 'BLUE' });
    expect(ns.get(a, id)).toMatchObject({ text: 'two', dueDate: '2026-12-08', color: 'BLUE', urgency: 'OVERDUE', daysLeft: -1 });
    ns.remove(a, id);
    expect(ns.get(a, id)).toBeUndefined();
  });

  it('all(): due notes first (soonest), with what they are stuck on', async () => {
    const { s, a, ns } = setup();
    const doc = await s.documentService.importFile(a, s.documentStore.addSource('file:///cache/p', SAMPLE.pdf), 'passport.pdf', 'Passport');
    const folder = s.documentService.createFolder(a, null, 'Flights');
    const tx = s.ledger.openingBalances(a)[0]!.id;
    ns.stick(a, { type: 'DOCUMENT', key: doc }, { text: 'doc' });
    ns.stick(a, { type: 'FOLDER', key: folder }, { text: 'folder', dueDate: '2026-12-15' });
    ns.stick(a, { type: 'TRANSACTION', key: tx }, { text: 'tx', dueDate: '2026-12-10' });
    const all = ns.all(a);
    expect(all.map((n) => n.text)).toEqual(['tx', 'folder', 'doc']);
    expect(all[0]!.place).toMatchObject({ transactionAmountMinor: 100000, transactionCurrency: 'THB' });
    expect(all[1]!.place.folderName).toBe('Flights');
    expect(all[2]!.place.documentName).toBe('Passport');
  });

  it('notes of deleted things disappear and are cleaned up; trip deletion removes the trip notes only', async () => {
    const { s, a, b, ns } = setup();
    const doc = await s.documentService.importFile(a, s.documentStore.addSource('file:///cache/q', SAMPLE.pdf), 'q.pdf');
    ns.stick(a, { type: 'DOCUMENT', key: doc }, { text: 'gone soon' });
    ns.stick(a, { type: 'SCREEN', key: 'summary' }, { text: 'stays' });
    ns.stick(b, { type: 'WALLET', key: 'THB' }, { text: 'b stays' });
    s.documentService.delete(a, doc);
    expect(ns.all(a).map((n) => n.text)).toEqual(['stays']);
    expect(ns.cleanup()).toBe(1);
    ns.stick(a, { type: 'WALLET', key: 'THB' }, { text: 'a wallet' });
    s.tripService.deleteTrip(a);
    expect(s.db.all('SELECT text FROM notes ORDER BY id')).toEqual([{ text: 'stays' }, { text: 'b stays' }]);
  });

  it('notes never touch financial data', () => {
    const { s, a, ns } = setup();
    const before = JSON.stringify(s.db.all('SELECT * FROM ledger_entries'));
    ns.stick(a, { type: 'WALLET', key: 'THB' }, { text: 'x' });
    expect(JSON.stringify(s.db.all('SELECT * FROM ledger_entries'))).toBe(before);
  });
});

describe('note layout (move, size, fold)', () => {
  it('screen notes move (clamped fractions); size is clamped; folding; content timestamp unchanged', () => {
    const { s, a, b, ns } = setup();
    const id = ns.stick(a, { type: 'SCREEN', key: 'home' }, { text: 'move me', scale: 1.4 });
    const before = ns.get(a, id)!;
    expect(before).toMatchObject({ scale: 1.4, posX: null, posY: null, collapsed: false });
    ns.move(b, id, 0.25, 1.5); // screen notes belong to every trip
    ns.resize(a, id, 9);
    ns.setCollapsed(a, id, true);
    expect(ns.get(a, id)).toMatchObject({ posX: 0.25, posY: 1.5, scale: 2.2, collapsed: true, updatedAt: before.updatedAt });
    ns.move(a, id, -3, 99);
    ns.resize(a, id, 0.1);
    expect(ns.get(a, id)).toMatchObject({ posX: 0, posY: 20, scale: 0.6 });
    expect(s.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM notes')!.n).toBe(1);
  });

  it('only screen notes move; editing keeps place and sets size', () => {
    const { a, ns } = setup();
    const w = ns.stick(a, { type: 'WALLET', key: 'THB' }, { text: 'wallet' });
    expect(() => ns.move(a, w, 0.1, 0.1)).toThrow(NoteError);
    const id = ns.stick(a, { type: 'SCREEN', key: 'journal' }, { text: 'x' });
    ns.move(a, id, 0.5, 0.5);
    ns.edit(a, id, { text: 'y', scale: 0.75 });
    expect(ns.get(a, id)).toMatchObject({ text: 'y', scale: 0.75, posX: 0.5, posY: 0.5 });
  });
});
