import { useFonts } from 'expo-font';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { Alert, Animated, Modal, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { PlacedNoteView } from '../../application/notes/NoteService';
import { money } from '../../domain/money';
import { dueLabel, MAX_NOTE_LENGTH, NOTE_COLORS, type NoteAnchor, type NoteColor, type NoteScreen } from '../../domain/note';
import { useApp, useQuery } from '../AppContext';
import { formatDateNumeric, formatMoney, ltr } from '../format';
import { he } from '../i18n/he';
import { colors, radius, rtlRoot, space } from '../theme/tokens';
import { DateField } from './pickers';
import { AppText, Button, Chip } from './primitives';
import { Sheet } from './Sheet';

/** Sticky notes (ADR-0018): long-press anything to stick a note on it; notes show where they are stuck. */

const PAPER: Record<NoteColor, string> = { YELLOW: '#FFE066', PINK: '#FF9EBB', GREEN: '#9BE7A8', BLUE: '#9FD3FF' };
const COLOR_NAME: Record<NoteColor, string> = { YELLOW: 'צהוב', PINK: 'ורוד', GREEN: 'ירוק', BLUE: 'תכלת' };
const SOON = '#FFB74D';
const OVERDUE = '#E5484D';
const INK = '#3A2A00';

export const SCREEN_NAME: Record<NoteScreen, string> = { home: he.tabs.home, journal: he.tabs.journal, documents: he.tabs.documents, summary: he.tabs.summary, settings: he.tabs.settings };

const paperOf = (n: PlacedNoteView) => (n.urgency === 'OVERDUE' ? OVERDUE : n.urgency === 'SOON' ? SOON : PAPER[n.color]);
const inkOf = (n: PlacedNoteView) => (n.urgency === 'OVERDUE' ? '#fff' : INK);
const keyOf = (a: { type: string; key: string | number }) => `${a.type}:${a.key}`;

/** What a note is stuck on, in words. */
export function placeLabel(n: PlacedNoteView): string {
  switch (n.anchorType) {
    case 'SCREEN':
      return `מסך ${SCREEN_NAME[n.anchorKey as NoteScreen] ?? ''}`;
    case 'WALLET':
      return `ארנק ${n.anchorKey}`;
    case 'DOCUMENT':
      return `מסמך: ${n.place.documentName ?? ''}`;
    case 'FOLDER':
      return `תיקייה: ${n.place.folderName ?? ''}`;
    case 'TRANSACTION': {
      const p = n.place;
      return p.transactionAmountMinor !== null && p.transactionCurrency && p.transactionDate
        ? `פעולה: ${formatMoney(money(p.transactionAmountMinor, p.transactionCurrency))} · ${formatDateNumeric(p.transactionDate)}`
        : 'פעולה';
    }
  }
}

/** Handwritten note text (Amatic SC, bundled; system font until it loads). */
function NoteText({ children, size, color, lines }: { children: string; size: number; color: string; lines?: number }) {
  const [loaded] = useFonts({ AmaticSC: require('../../../assets/fonts/AmaticSC-Bold.ttf') });
  return (
    <Text numberOfLines={lines} style={[{ color, fontSize: size, lineHeight: Math.round(size * 1.05), writingDirection: 'rtl', textAlign: 'right' }, loaded ? { fontFamily: 'AmaticSC' } : { fontWeight: '700', fontSize: Math.round(size * 0.62), lineHeight: Math.round(size * 0.85) }]}>
      {children}
    </Text>
  );
}

function DueBadge({ note, big }: { note: PlacedNoteView; big?: boolean }) {
  if (note.daysLeft === null || !note.dueDate) return null;
  const ink = inkOf(note);
  return (
    <View style={[styles.badge, note.urgency === 'OVERDUE' && styles.badgeOverdue]}>
      <Text style={[styles.badgeText, { color: ink, fontSize: big ? 14 : 11 }]} numberOfLines={1}>
        {`${dueLabel(note.daysLeft)} · עד ${ltr(`${note.dueDate.slice(8, 10)}.${note.dueDate.slice(5, 7)}`)}`}
      </Text>
    </View>
  );
}

interface NotesApi {
  /** Notes stuck on one thing (empty when none). */
  notesOn(anchor: NoteAnchor): readonly PlacedNoteView[];
  all: readonly PlacedNoteView[];
  stick(anchor: NoteAnchor, where: string): void;
  open(notes: readonly PlacedNoteView[], index?: number): void;
  openAll(): void;
}

const NotesContext = createContext<NotesApi | null>(null);
export const useNotes = (): NotesApi | null => useContext(NotesContext);

type Editor = { anchor: NoteAnchor; where: string; noteId: null } | { anchor: null; where: string; noteId: number };

export function NotesProvider({ children }: { children: ReactNode }) {
  const { services, notifyChanged } = useApp();
  const data = useQuery((s) => {
    const trip = s.tripService.currentTrip();
    return trip ? { tripId: trip.id, all: s.noteService.all(trip.id) } : null;
  });
  const [editor, setEditor] = useState<(Editor & { text: string; due: string | null; color: NoteColor }) | null>(null);
  const [viewing, setViewing] = useState<{ ids: number[]; index: number } | null>(null);
  const [allOpen, setAllOpen] = useState(false);

  const byAnchor = useMemo(() => {
    const m = new Map<string, PlacedNoteView[]>();
    for (const n of data?.all ?? []) {
      const k = keyOf({ type: n.anchorType, key: n.anchorKey });
      m.set(k, [...(m.get(k) ?? []), n]);
    }
    for (const list of m.values()) list.sort((a, b) => a.id - b.id);
    return m;
  }, [data]);

  const api = useMemo<NotesApi>(
    () => ({
      notesOn: (a) => byAnchor.get(keyOf(a)) ?? [],
      all: data?.all ?? [],
      stick: (anchor, where) => setEditor({ anchor, where, noteId: null, text: '', due: null, color: 'YELLOW' }),
      open: (notes, index = 0) => notes.length && setViewing({ ids: notes.map((n) => n.id), index }),
      openAll: () => setAllOpen(true),
    }),
    [byAnchor, data],
  );

  if (!data) return <>{children}</>;
  const tripId = data.tripId;
  const ns = services.noteService;
  const viewNotes = viewing ? viewing.ids.map((id) => data.all.find((n) => n.id === id)).filter((n): n is PlacedNoteView => !!n) : [];
  const current = viewing ? (viewNotes[Math.min(viewing.index, viewNotes.length - 1)] ?? null) : null;

  const save = () => {
    if (!editor || !editor.text.trim()) return;
    try {
      const input = { text: editor.text, dueDate: editor.due, color: editor.color };
      if (editor.noteId !== null) ns.edit(tripId, editor.noteId, input);
      else ns.stick(tripId, editor.anchor, input);
      setEditor(null);
      notifyChanged();
    } catch {
      Alert.alert('הפתק לא נשמר', 'נסו שוב.');
    }
  };

  const peel = (n: PlacedNoteView) => {
    ns.remove(tripId, n.id);
    notifyChanged();
  };

  return (
    <NotesContext.Provider value={api}>
      {children}

      <Sheet visible={editor !== null} title={editor ? `${editor.noteId !== null ? 'עריכת פתק' : 'הדבקת פתק'} · ${editor.where}` : ''} onClose={() => setEditor(null)} testID="note-editor">
        {editor ? (
          <>
            <View style={[styles.editPaper, { backgroundColor: PAPER[editor.color] }]}>
              <AppText variant="caption" color="#6B5200">
                מה לזכור?
              </AppText>
              <TextInput
                value={editor.text}
                onChangeText={(text) => setEditor({ ...editor, text })}
                multiline
                autoFocus
                maxLength={MAX_NOTE_LENGTH}
                placeholder="למשל: להוציא ויזה"
                placeholderTextColor="#8A7A40"
                style={styles.editInput}
                accessibilityLabel="טקסט הפתק"
                testID="note-text"
              />
            </View>
            {editor.due === null ? (
              <Chip label="הוספת תאריך יעד" icon="calendar-plus" onPress={() => setEditor({ ...editor, due: services.tripService.today() })} testID="note-add-due" />
            ) : (
              <View style={styles.dueRow}>
                <View style={styles.flex}>
                  <DateField label="תאריך יעד" value={editor.due} onChange={(due) => setEditor({ ...editor, due })} testID="note-due" />
                </View>
                <Chip label="ללא תאריך" onPress={() => setEditor({ ...editor, due: null })} testID="note-clear-due" />
              </View>
            )}
            <View style={styles.colors} accessibilityRole="radiogroup" accessibilityLabel="צבע הפתק">
              {NOTE_COLORS.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => setEditor({ ...editor, color: c })}
                  accessibilityRole="radio"
                  accessibilityLabel={COLOR_NAME[c]}
                  accessibilityState={{ selected: editor.color === c }}
                  testID={`note-color-${c}`}
                  style={[styles.swatch, { backgroundColor: PAPER[c] }, editor.color === c && styles.swatchOn]}
                />
              ))}
            </View>
            <Button label={editor.noteId !== null ? he.common.save : 'הדבקה'} icon="note-plus-outline" onPress={save} disabled={!editor.text.trim()} testID="note-save" />
          </>
        ) : null}
      </Sheet>

      {current ? (
        <NoteViewer
          key={current.id}
          note={current}
          position={viewNotes.length > 1 ? { index: viewNotes.indexOf(current), count: viewNotes.length } : null}
          onNext={() => setViewing((v) => (v ? { ...v, index: (viewNotes.indexOf(current) + 1) % viewNotes.length } : v))}
          onClose={() => setViewing(null)}
          onDone={() => peel(current)}
          onEdit={() => {
            setViewing(null);
            setEditor({ anchor: null, noteId: current.id, where: placeLabel(current), text: current.text, due: current.dueDate, color: current.color });
          }}
          onDelete={() =>
            Alert.alert('מחיקת פתק', 'הפתק יימחק. לא ניתן לבטל פעולה זו.', [
              { text: he.common.cancel, style: 'cancel' },
              { text: he.common.delete, style: 'destructive', onPress: () => peel(current) },
            ])
          }
        />
      ) : null}

      <Sheet visible={allOpen} title="כל הפתקים" onClose={() => setAllOpen(false)} testID="notes-all">
        {data.all.length === 0 ? (
          <AppText color={colors.inkMuted}>אין פתקים. לחיצה ארוכה על מסך, הוצאה, מסמך, תיקייה או ארנק מדביקה עליו פתק.</AppText>
        ) : (
          data.all.map((n, i) => (
            <Pressable
              key={n.id}
              onPress={() => {
                setAllOpen(false);
                setViewing({ ids: [n.id], index: 0 });
              }}
              accessibilityRole="button"
              accessibilityLabel={`${n.text}. ${placeLabel(n)}`}
              testID={`notes-all-${n.id}`}
              style={[styles.listNote, { backgroundColor: paperOf(n), transform: [{ rotate: i % 2 ? '0.8deg' : '-0.8deg' }] }]}>
              <NoteText size={24} color={inkOf(n)} lines={2}>
                {n.text}
              </NoteText>
              <View style={styles.listMeta}>
                <Text style={[styles.listPlace, { color: inkOf(n) }]} numberOfLines={1}>
                  {placeLabel(n)}
                </Text>
                <DueBadge note={n} />
              </View>
            </Pressable>
          ))
        )}
      </Sheet>
    </NotesContext.Provider>
  );
}

/** A note opened big, with Done (peels it off), Edit and Delete. */
function NoteViewer(props: {
  note: PlacedNoteView;
  position: { index: number; count: number } | null;
  onNext: () => void;
  onClose: () => void;
  onDone: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { note } = props;
  const insets = useSafeAreaInsets();
  const [peel] = useState(() => new Animated.Value(0));
  const [peeling, setPeeling] = useState(false);
  const done = () => {
    setPeeling(true);
    props.onDone();
    Animated.timing(peel, { toValue: 1, duration: 420, useNativeDriver: true }).start(() => props.onClose());
  };
  const rotate = peel.interpolate({ inputRange: [0, 1], outputRange: ['-2deg', '-28deg'] });
  const translateY = peel.interpolate({ inputRange: [0, 1], outputRange: [0, -420] });
  const opacity = peel.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] });
  return (
    <Modal visible transparent animationType="fade" onRequestClose={props.onClose} statusBarTranslucent>
      <View style={[rtlRoot, styles.viewerRoot, { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.lg }]} testID="note-viewer">
        <Pressable style={StyleSheet.absoluteFill} onPress={props.onClose} accessibilityLabel="סגירה" testID="note-viewer-close" />
        <Animated.View style={[styles.bigNote, { backgroundColor: paperOf(note), transform: [{ translateY }, { rotate }], opacity }]} pointerEvents="box-none">
          <View style={styles.tape} />
          <View style={styles.bigHead}>
            <DueBadge note={note} big />
            <Text style={[styles.bigPlace, { color: inkOf(note) }]} numberOfLines={1}>
              {`מודבק על: ${placeLabel(note)}`}
            </Text>
          </View>
          <View style={styles.bigBody}>
            <NoteText size={42} color={inkOf(note)}>
              {note.text}
            </NoteText>
          </View>
          {props.position ? (
            <Pressable onPress={props.onNext} accessibilityRole="button" accessibilityLabel="הפתק הבא" testID="note-next" style={styles.next}>
              <Text style={[styles.bigPlace, { color: inkOf(note) }]}>{`פתק ${props.position.index + 1} מתוך ${props.position.count} · הבא`}</Text>
            </Pressable>
          ) : null}
        </Animated.View>
        {!peeling ? (
          <View style={styles.actions}>
            <Button label="בוצע – לקלף את הפתק" icon="check" onPress={done} testID="note-done" />
            <View style={styles.actionRow}>
              <View style={styles.flex}>
                <Button label={he.common.edit} tone="secondary" onPress={props.onEdit} testID="note-edit" />
              </View>
              <View style={styles.flex}>
                <Button label={he.common.delete} tone="danger" onPress={props.onDelete} testID="note-delete" />
              </View>
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

/** Small sticky notes in a screen's photo header (screen notes); tap opens them. */
export function ScreenNotes({ screen }: { screen: NoteScreen }) {
  const notes = useNotes();
  const list = notes?.notesOn({ type: 'SCREEN', key: screen }) ?? [];
  if (!notes || list.length === 0) return null;
  return (
    <View style={styles.screenNotes} testID={`screen-notes-${screen}`}>
      {list.map((n, i) => (
        <Pressable
          key={n.id}
          onPress={() => notes.open(list, i)}
          accessibilityRole="button"
          accessibilityLabel={`פתק: ${n.text}`}
          testID={`note-${n.id}`}
          style={[styles.smallNote, { backgroundColor: paperOf(n), transform: [{ rotate: i % 2 ? '2.5deg' : '-3deg' }] }]}>
          <View style={styles.smallTape} />
          <NoteText size={24} color={inkOf(n)} lines={3}>
            {n.text}
          </NoteText>
          <DueBadge note={n} />
        </Pressable>
      ))}
    </View>
  );
}

/** The corner of a sticky note peeking from something that has notes; tap opens them. */
export function NoteTab({ anchor, style, big }: { anchor: NoteAnchor; style?: StyleProp<ViewStyle>; big?: boolean }) {
  const notes = useNotes();
  const list = notes?.notesOn(anchor) ?? [];
  if (!notes || list.length === 0) return null;
  const first = list[0]!;
  return (
    <Pressable
      onPress={() => notes.open(list)}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={list.length === 1 ? `פתק: ${first.text}` : `${list.length} פתקים`}
      testID={`note-tab-${anchor.type}-${anchor.key}`}
      style={[big ? styles.tabBig : styles.tab, { backgroundColor: paperOf(first) }, style]}>
      {big ? (
        <NoteText size={18} color={inkOf(first)} lines={1}>
          {list.length > 1 ? `${list.length} פתקים` : 'פתק'}
        </NoteText>
      ) : list.length > 1 ? (
        <Text style={[styles.tabCount, { color: inkOf(first) }]}>{list.length}</Text>
      ) : null}
    </Pressable>
  );
}

/** Long-press handler that opens "stick a note" on `anchor` (undefined outside the tab screens). */
export function useStickNote(anchor: NoteAnchor, where: string): (() => void) | undefined {
  const notes = useNotes();
  return notes ? () => notes.stick(anchor, where) : undefined;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  badge: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.5)', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 1 },
  badgeOverdue: { backgroundColor: 'rgba(0,0,0,0.2)' },
  badgeText: { fontWeight: '700' },
  editPaper: { padding: space.md, borderRadius: 3, borderBottomLeftRadius: 18, transform: [{ rotate: '-1deg' }], elevation: 3 },
  editInput: { minHeight: 96, fontSize: 22, fontWeight: '600', color: INK, textAlignVertical: 'top', writingDirection: 'rtl', textAlign: 'right' },
  dueRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  colors: { flexDirection: 'row', gap: space.md },
  swatch: { width: 40, height: 40, borderRadius: 20 },
  swatchOn: { borderWidth: 3, borderColor: colors.ink },
  listNote: { padding: space.md, borderRadius: 2, borderBottomLeftRadius: 12, gap: 4, elevation: 2 },
  listMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  listPlace: { fontSize: 12, flexShrink: 1 },
  viewerRoot: { flex: 1, backgroundColor: 'rgba(15,27,61,0.62)', justifyContent: 'space-between', paddingHorizontal: space.xl },
  bigNote: { marginTop: space.xl, minHeight: 300, padding: space.xl, paddingTop: space.xl + 6, borderRadius: 3, borderBottomLeftRadius: 28, elevation: 12, gap: space.lg },
  tape: { position: 'absolute', top: -12, alignSelf: 'center', width: 90, height: 24, backgroundColor: 'rgba(255,255,255,0.6)', transform: [{ rotate: '3deg' }] },
  bigHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm },
  bigPlace: { fontSize: 12, flexShrink: 1 },
  bigBody: { flex: 1 },
  next: { alignSelf: 'flex-start', paddingVertical: space.xs },
  actions: { gap: space.sm },
  actionRow: { flexDirection: 'row', gap: space.sm },
  screenNotes: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', gap: space.md, paddingHorizontal: space.lg, paddingTop: space.md },
  smallNote: { width: 168, padding: space.md, paddingTop: space.md + 2, borderRadius: 2, borderBottomLeftRadius: 14, gap: 6, elevation: 6, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
  smallTape: { position: 'absolute', top: -8, alignSelf: 'center', width: 52, height: 16, backgroundColor: 'rgba(255,255,255,0.55)', transform: [{ rotate: '4deg' }] },
  tab: { position: 'absolute', width: 20, height: 20, borderRadius: 1, borderBottomLeftRadius: 6, transform: [{ rotate: '-8deg' }], elevation: 3, alignItems: 'center', justifyContent: 'center' },
  tabBig: { position: 'absolute', minWidth: 46, height: 34, paddingHorizontal: 6, borderRadius: 2, borderBottomLeftRadius: 8, transform: [{ rotate: '6deg' }], elevation: 4, alignItems: 'center', justifyContent: 'center' },
  tabCount: { fontSize: 11, fontWeight: '800' },
});
