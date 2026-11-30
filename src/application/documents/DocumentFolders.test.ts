// Document folders (ADR-0016): two levels, trip isolation, import into a folder, delete with contents, trip deletion.
import { money } from '../../domain/money';
import { SAMPLE } from '../../testing/FakeDocuments';
import { testServices } from '../../testing/services';
import { FolderError } from './DocumentService';

function setup() {
  const s = testServices();
  s.clock.set('2026-11-03T05:00:00.000Z', 420);
  const trip = (name: string) => s.tripService.createTrip({ name, startDate: '2026-11-01', endDate: '2026-11-10', reportingCurrency: 'ILS' }, [money(100000, 'THB')]);
  const a = trip('A');
  const b = trip('B');
  let n = 0;
  const source = (data: Uint8Array = SAMPLE.pdf) => s.documentStore.addSource(`file:///cache/src-${++n}`, data);
  const ds = s.documentService;
  return { s, a, b, source, ds };
}

const codeOf = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return e instanceof FolderError ? e.code : 'other';
  }
  return 'no error';
};

describe('Document folders', () => {
  it('creates folders and sub-folders (two levels) and imports into them', async () => {
    const { a, source, ds } = setup();
    const flights = ds.createFolder(a, null, '  Flights ');
    const outbound = ds.createFolder(a, flights, 'Outbound');
    expect(codeOf(() => ds.createFolder(a, outbound, 'Too deep'))).toBe('TOO_DEEP');

    await ds.importFile(a, source(), 'top.pdf');
    await ds.importFile(a, source(), 'in flights.pdf', undefined, flights);
    await ds.importFile(a, source(SAMPLE.jpeg), 'boarding.jpg', 'Boarding', outbound);

    const top = ds.browse(a, null);
    expect(top.folder).toBeNull();
    expect(top.canCreateFolder).toBe(true);
    expect(top.folders.map((f) => [f.name, f.documentCount, f.folderCount])).toEqual([['Flights', 2, 1]]);
    expect(top.documents.map((d) => d.displayName)).toEqual(['top']);

    const inFlights = ds.browse(a, flights);
    expect(inFlights.folder?.name).toBe('Flights');
    expect(inFlights.path).toEqual([]);
    expect(inFlights.canCreateFolder).toBe(true);
    expect(inFlights.folders.map((f) => f.name)).toEqual(['Outbound']);
    expect(inFlights.documents.map((d) => d.displayName)).toEqual(['in flights']);

    const inOutbound = ds.browse(a, outbound);
    expect(inOutbound.path.map((p) => p.name)).toEqual(['Flights']);
    expect(inOutbound.canCreateFolder).toBe(false);
    expect(inOutbound.documents.map((d) => [d.displayName, d.folderId])).toEqual([['Boarding', outbound]]);
    // The flat list still has everything.
    expect(ds.list(a)).toHaveLength(3);
  });

  it('names: required, unique among siblings (case-insensitive), renamable', () => {
    const { a, ds } = setup();
    const f = ds.createFolder(a, null, 'Hotels');
    expect(codeOf(() => ds.createFolder(a, null, '   '))).toBe('NAME_EMPTY');
    expect(codeOf(() => ds.createFolder(a, null, 'hotels'))).toBe('NAME_TAKEN');
    const g = ds.createFolder(a, null, 'Insurance');
    expect(codeOf(() => ds.renameFolder(a, g, 'HOTELS'))).toBe('NAME_TAKEN');
    ds.renameFolder(a, f, 'Hotels'); // same name on itself is fine
    ds.renameFolder(a, f, 'Accommodation');
    expect(ds.browse(a, null).folders.map((x) => x.name)).toEqual(['Accommodation', 'Insurance']);
    // The same name may exist under another parent.
    expect(() => ds.createFolder(a, f, 'Insurance')).not.toThrow();
  });

  it('a folder of another trip is unreachable and cannot receive documents', async () => {
    const { a, b, source, ds, s } = setup();
    const f = ds.createFolder(a, null, 'A only');
    expect(() => ds.browse(b, f)).toThrow();
    expect(() => ds.createFolder(b, f, 'x')).toThrow();
    expect(() => ds.renameFolder(b, f, 'x')).toThrow();
    expect(() => ds.deleteFolder(b, f)).toThrow();
    const src = source();
    await expect(ds.importFile(b, src, 'x.pdf', undefined, f)).rejects.toThrow();
    expect(s.documentStore.sources.has(src)).toBe(false);
    expect(ds.list(b)).toEqual([]);
  });

  it('deleting a folder removes its sub-folders and documents (rows and files) only', async () => {
    const { a, source, ds, s } = setup();
    const keep = ds.createFolder(a, null, 'Keep');
    const gone = ds.createFolder(a, null, 'Gone');
    const sub = ds.createFolder(a, gone, 'Sub');
    await ds.importFile(a, source(), 'k.pdf', undefined, keep);
    await ds.importFile(a, source(), 'top.pdf');
    await ds.importFile(a, source(), 'g.pdf', undefined, gone);
    await ds.importFile(a, source(), 's.pdf', undefined, sub);
    expect(s.documentStore.files.size).toBe(4);

    ds.deleteFolder(a, gone);
    expect(ds.browse(a, null).folders.map((f) => f.name)).toEqual(['Keep']);
    expect(ds.list(a).map((d) => d.displayName).sort()).toEqual(['k', 'top']);
    expect(s.documentStore.files.size).toBe(2);
    expect(s.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM document_folders')!.n).toBe(1);
  });

  it('deleting a trip removes its folders too; the other trip keeps its own', async () => {
    const { a, b, source, ds, s } = setup();
    const fa = ds.createFolder(a, null, 'A');
    ds.createFolder(a, fa, 'A sub');
    await ds.importFile(a, source(), 'a.pdf', undefined, fa);
    const fb = ds.createFolder(b, null, 'B');
    await ds.importFile(b, source(), 'b.pdf', undefined, fb);

    s.tripService.deleteTrip(a);
    expect(s.db.all('SELECT name FROM document_folders')).toEqual([{ name: 'B' }]);
    expect(ds.browse(b, fb).documents.map((d) => d.displayName)).toEqual(['b']);
    expect(s.documentStore.files.size).toBe(1);
  });

  it('moves a document between places of its own trip only; lists every destination', async () => {
    const { a, b, source, ds, s } = setup();
    const f = ds.createFolder(a, null, 'F');
    const g = ds.createFolder(a, f, 'G');
    const e = ds.createFolder(a, null, 'E');
    const fb = ds.createFolder(b, null, 'B');
    const doc = await ds.importFile(a, source(), 'x.pdf');
    const file = ds.get(a, doc)!.fileName;

    expect(ds.destinations(a).map((d) => [d.id, d.name, d.depth])).toEqual([
      [null, 'מסמכים', 0],
      [e, 'E', 1],
      [f, 'F', 1],
      [g, 'G', 2],
    ]);

    ds.moveDocument(a, doc, g);
    expect(ds.browse(a, g).documents.map((d) => d.id)).toEqual([doc]);
    expect(ds.browse(a, null).documents).toEqual([]);
    ds.moveDocument(a, doc, e);
    expect(ds.browse(a, g).documents).toEqual([]);
    expect(ds.browse(a, e).documents.map((d) => d.id)).toEqual([doc]);
    ds.moveDocument(a, doc, null);
    expect(ds.get(a, doc)).toMatchObject({ folderId: null, fileName: file });

    // Trip isolation: not into another trip's folder, not another trip's document.
    expect(() => ds.moveDocument(a, doc, fb)).toThrow();
    expect(() => ds.moveDocument(b, doc, fb)).toThrow();
    expect(() => s.db.run('UPDATE trip_documents SET folder_id = ? WHERE id = ?', [fb, doc])).toThrow(/another trip/);
    expect(ds.get(a, doc)?.folderId).toBeNull();
    expect(s.documentStore.files.size).toBe(1);
  });

  it('the database itself refuses a third level, a cross-trip parent and moving a folder', () => {
    const { a, b, ds, s } = setup();
    const f = ds.createFolder(a, null, 'F');
    const g = ds.createFolder(a, f, 'G');
    const T = '2026-11-03T05:00:00.000Z';
    expect(() => s.db.run('INSERT INTO document_folders (trip_id, parent_id, name, created_at) VALUES (?, ?, ?, ?)', [a, g, 'H', T])).toThrow(/two levels/);
    expect(() => s.db.run('INSERT INTO document_folders (trip_id, parent_id, name, created_at) VALUES (?, ?, ?, ?)', [b, f, 'X', T])).toThrow(/another trip/);
    expect(() => s.db.run('UPDATE document_folders SET parent_id = NULL WHERE id = ?', [g])).toThrow(/cannot move/);
  });
});
