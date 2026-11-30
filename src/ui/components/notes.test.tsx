// Sticky notes UI (ADR-0018): stick by long press or from the ☰ menu; notes show where they are stuck; open, edit, peel off.
import { screen } from '@testing-library/react-native';
import { act, cleanup, fireEvent, waitFor } from 'expo-router/testing-library';
import { Alert } from 'react-native';
import { State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';

import { money } from '../../domain/money';
import { SAMPLE } from '../../testing/FakeDocuments';
import { testServices } from '../../testing/services';
import { openApp } from '../../testing/ui';

let mockServices: ReturnType<typeof testServices>;
jest.mock('../../composition/appContainer', () => ({ getAppServices: () => mockServices }));
jest.setTimeout(30000);

const press = (id: string) => act(async () => fireEvent.press(screen.getByTestId(id)));
const longPress = (id: string) => act(async () => fireEvent(screen.getByTestId(id), 'longPress'));
const type = (id: string, text: string) => act(async () => fireEvent.changeText(screen.getByTestId(id), text));
let tripId: number;
/** The page layer renders its notes once it knows the page width. */
const layoutPage = (key: string) =>
  act(async () => fireEvent(screen.getByTestId(`screen-notes-${key}`), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 2000 } } }));
const gesture = (id: string, events: object[]) => act(async () => fireGestureHandler(getByGestureTestId(id), events as never));
const TAP = [{ state: State.BEGAN }, { state: State.ACTIVE }, { state: State.END }];

describe('Sticky notes', () => {
  beforeEach(() => {
    mockServices = testServices();
    mockServices.clock.set('2026-12-09T08:00:00.000Z', 120);
    tripId = mockServices.tripService.createTrip({ name: 'Thailand', startDate: '2026-12-01', endDate: '2026-12-20', reportingCurrency: 'ILS' }, [money(100000, 'THB')]);
  });
  afterEach(() => {
    cleanup();
    jest.restoreAllMocks();
  });

  it('long press on the Home photo sticks a screen note with a due date; it shows in the header', async () => {
    await openApp('/');
    await longPress('header-home');
    expect(screen.getByTestId('note-editor')).toBeTruthy();
    await type('note-text', 'להוציא ויזה');
    await press('note-add-due');
    await press('note-save');
    await waitFor(() => expect(screen.getByTestId('screen-notes-home')).toBeTruthy());
    await layoutPage('home');
    expect(screen.getByTestId('screen-notes-home')).toHaveTextContent(/להוציא ויזה/);
    // Due date defaults to today.
    expect(screen.getByTestId('screen-notes-home')).toHaveTextContent(/היום · עד .?09\.12/);
    expect(mockServices.noteService.all(tripId)[0]).toMatchObject({ anchorType: 'SCREEN', anchorKey: 'home', tripId: null, dueDate: '2026-12-09' });
  });

  it('page notes: tap opens, hold-and-drag moves, pinch and the corner resize, double tap folds; buttons on the paper', async () => {
    const ns = mockServices.noteService;
    const id = ns.stick(tripId, { type: 'SCREEN', key: 'home' }, { text: 'גרור אותי' });
    await openApp('/');
    await layoutPage('home');
    expect(screen.getByTestId(`note-${id}`)).toHaveTextContent(/גרור אותי/);

    await gesture(`note-tap-${id}`, TAP);
    const viewer = screen.getByTestId('note-viewer');
    for (const b of ['note-done', 'note-edit', 'note-delete']) expect(screen.getByTestId(b)).toBeTruthy();
    expect(viewer).toHaveTextContent(/בוצע/);
    await press('note-viewer-close');

    // Hold and drag: the place is saved as fractions of the page width / window height.
    await gesture(`note-drag-${id}`, [
      { state: State.BEGAN, translationX: 0, translationY: 0 },
      { state: State.ACTIVE, translationX: 0, translationY: 0 },
      { state: State.ACTIVE, translationX: -100, translationY: 300 },
      { state: State.END, translationX: -100, translationY: 300 },
    ]);
    // Default place: right side, 17 % down; moved 100 left and 300 down (window height 1334 in tests).
    const moved = ns.get(tripId, id)!;
    const startX = 400 - 132 - 20;
    expect(moved.posX).toBeCloseTo((startX - 100) / 400, 2);
    expect(moved.posY! * 1334).toBeCloseTo(1334 * 0.17 + 300, -1);

    // Pinch to double the size (clamped to the maximum), then the corner handle to shrink.
    await gesture(`note-pinch-${id}`, [{ state: State.BEGAN, scale: 1 }, { state: State.ACTIVE, scale: 1 }, { state: State.ACTIVE, scale: 2 }, { state: State.END, scale: 2 }]);
    expect(ns.get(tripId, id)!.scale).toBe(2);
    await gesture(`note-resize-${id}`, [
      { state: State.BEGAN, translationX: 0, translationY: 0 },
      { state: State.ACTIVE, translationX: 0, translationY: 0 },
      { state: State.ACTIVE, translationX: -60, translationY: -60 },
      { state: State.END, translationX: -60, translationY: -60 },
    ]);
    expect(ns.get(tripId, id)!.scale).toBeLessThan(2);

    // Double tap folds it into a tab; a tap on the tab unfolds it.
    await gesture(`note-doubletap-${id}`, TAP);
    expect(ns.get(tripId, id)!.collapsed).toBe(true);
    await waitFor(() => expect(screen.getByTestId(`note-folded-${id}`)).toBeTruthy());
    await press(`note-folded-${id}`);
    expect(ns.get(tripId, id)!.collapsed).toBe(false);
  });

  it('the editor sets the size: small, medium (default), large', async () => {
    await openApp('/');
    await longPress('header-home');
    expect(screen.getByTestId('note-size-MEDIUM').props.accessibilityState).toMatchObject({ selected: true });
    await type('note-text', 'גדול');
    await press('note-size-LARGE');
    await press('note-save');
    await waitFor(() => expect(mockServices.noteService.all(tripId)).toHaveLength(1));
    expect(mockServices.noteService.all(tripId)[0]!.scale).toBe(1.4);
  });

  it('"פתק למסך הזה" in the ☰ menu sticks on the current screen only', async () => {
    const r = await openApp('/journal');
    await press('menu-open');
    await press('menu-note-here');
    await type('note-text', 'לבדוק חיובים');
    await press('note-save');
    await waitFor(() => expect(screen.getByTestId('screen-notes-journal')).toBeTruthy());
    await press('menu-open');
    await press('menu-index');
    await waitFor(() => expect(r.getPathname()).toBe('/'));
    expect(screen.queryByTestId('screen-notes-home')).toBeNull();
  });

  it('long press on an action and on a wallet: a note tab peeks out; open, edit, peel off', async () => {
    const tx = mockServices.ledger.openingBalances(tripId)[0]!.id;
    await openApp('/');
    await longPress(`action-${tx}`);
    await type('note-text', 'לבקש קבלה');
    await press('note-color-PINK');
    await press('note-save');
    await waitFor(() => expect(screen.getByTestId(`note-tab-TRANSACTION-${tx}`)).toBeTruthy());

    await longPress('wallet-THB');
    await type('note-text', 'לשמור 2,000 לטוק-טוק');
    await press('note-save');
    await waitFor(() => expect(screen.getByTestId('note-tab-WALLET-THB')).toHaveTextContent(/פתק/));

    // Open the wallet note, edit it.
    await press('note-tab-WALLET-THB');
    expect(screen.getByTestId('note-viewer')).toHaveTextContent(/מודבק על: ארנק THB/);
    await press('note-edit');
    await type('note-text', 'לשמור 3,000 לטוק-טוק');
    await press('note-save');
    await waitFor(() => expect(mockServices.noteService.all(tripId).map((n) => n.text)).toContain('לשמור 3,000 לטוק-טוק'));

    // Done peels it off.
    await press('note-tab-WALLET-THB');
    await press('note-done');
    await waitFor(() => expect(screen.queryByTestId('note-tab-WALLET-THB')).toBeNull());
    expect(mockServices.noteService.all(tripId).map((n) => n.text)).toEqual(['לבקש קבלה']);
  });

  it('documents and folders take notes; "כל הפתקים" lists everything and opens a note; delete asks first', async () => {
    const ds = mockServices.documentService;
    const doc = await ds.importFile(tripId, mockServices.documentStore.addSource('file:///cache/p', SAMPLE.pdf), 'p.pdf', 'Passport');
    const folder = ds.createFolder(tripId, null, 'Flights');
    await openApp('/documents');
    await longPress(`document-${doc}`);
    expect(screen.getByTestId('note-editor')).toHaveTextContent(/מסמך: Passport/);
    await type('note-text', 'ויזה לקמבודיה');
    await press('note-save');
    await longPress(`folder-${folder}`);
    await type('note-text', 'להדפיס כרטיסים');
    await press('note-save');
    await waitFor(() => expect(screen.getByTestId(`note-tab-FOLDER-${folder}`)).toBeTruthy());
    expect(screen.getByTestId(`note-tab-DOCUMENT-${doc}`)).toBeTruthy();

    await press('menu-open');
    expect(screen.getByTestId('menu-notes-all')).toHaveTextContent(/2/);
    await press('menu-notes-all');
    const notes = mockServices.noteService.all(tripId);
    expect(screen.getByTestId('notes-all')).toHaveTextContent(/מסמך: Passport/);
    expect(screen.getByTestId('notes-all')).toHaveTextContent(/תיקייה: Flights/);
    await press(`notes-all-${notes.find((n) => n.anchorType === 'FOLDER')!.id}`);
    expect(screen.getByTestId('note-viewer')).toHaveTextContent(/להדפיס כרטיסים/);

    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, b) => b?.find((x) => x.style === 'destructive')?.onPress?.());
    await press('note-delete');
    await waitFor(() => expect(screen.queryByTestId(`note-tab-FOLDER-${folder}`)).toBeNull());
    expect(alert).toHaveBeenCalled();
    expect(mockServices.noteService.all(tripId).map((n) => n.text)).toEqual(['ויזה לקמבודיה']);
  });

  it('several notes on one thing: the tab shows the count and the viewer pages through them', async () => {
    const ns = mockServices.noteService;
    ns.stick(tripId, { type: 'WALLET', key: 'THB' }, { text: 'one' });
    ns.stick(tripId, { type: 'WALLET', key: 'THB' }, { text: 'two', dueDate: '2026-12-01' });
    await openApp('/');
    expect(screen.getByTestId('note-tab-WALLET-THB')).toHaveTextContent(/2 פתקים/);
    await press('note-tab-WALLET-THB');
    expect(screen.getByTestId('note-viewer')).toHaveTextContent(/one/);
    expect(screen.getByTestId('note-viewer')).toHaveTextContent(/פתק 1 מתוך 2/);
    await press('note-next');
    expect(screen.getByTestId('note-viewer')).toHaveTextContent(/two/);
    expect(screen.getByTestId('note-viewer')).toHaveTextContent(/עבר לפני 8 ימים/);
  });
});
