import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, BackHandler, Pressable, StyleSheet, View } from 'react-native';

import { DocumentImportError, FolderError, type DocumentImportErrorCode, type FolderView, type TripDocumentView } from '../../application/documents/DocumentService';
import { localTimeOf } from '../../domain/time';
import { useApp, useQuery } from '../AppContext';
import { DocumentViewer } from '../components/DocumentViewer';
import { NoteTab, ScreenNotes, useStickNote } from '../components/notes';
import { MenuButton } from '../components/AppMenu';
import { PhotoHeader } from '../components/PhotoHeader';
import { AppText, Button, Card, EmptyState, Field, Icon, IconTile, Row, Screen, type IconName } from '../components/primitives';
import { Sheet } from '../components/Sheet';
import { formatDateNumeric, formatFileSize, ltr } from '../format';
import { he } from '../i18n/he';
import { colors, space, touch } from '../theme/tokens';

const IMPORT_ERRORS: Record<DocumentImportErrorCode, [string, string]> = {
  UNSUPPORTED: ['סוג הקובץ אינו נתמך', 'אפשר לייבא קובץ PDF או תמונה (JPG, PNG, HEIC).'],
  EMPTY: ['הקובץ ריק', 'בחרו קובץ אחר.'],
  TOO_LARGE: ['הקובץ גדול מדי', 'אפשר לייבא קבצים עד 50MB.'],
  NO_SPACE: ['אין מספיק מקום במכשיר', 'פנו מקום באחסון ונסו שוב.'],
  COPY_FAILED: ['המסמך לא נשמר', 'לא ניתן היה להעתיק את הקובץ. נסו שוב.'],
};

const TYPE_LABEL: Record<string, string> = { 'application/pdf': 'PDF', 'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/heic': 'HEIC' };

const FOLDER_COLOR = '#E8A317';

/** "3 מסמכים · תיקייה אחת" — what a folder holds. */
function folderSummary(f: FolderView): string {
  const docs = f.documentCount === 1 ? 'מסמך אחד' : `${f.documentCount} מסמכים`;
  if (f.folderCount === 0) return f.documentCount === 0 ? 'ריקה' : docs;
  const folders = f.folderCount === 1 ? 'תיקייה אחת' : `${f.folderCount} תיקיות`;
  return f.documentCount === 0 ? folders : `${docs} · ${folders}`;
}

function FolderRow({ folder, last, onOpen, onMore }: { folder: FolderView; last: boolean; onOpen: () => void; onMore: () => void }) {
  const stick = useStickNote({ type: 'FOLDER', key: folder.id }, `תיקייה: ${folder.name}`);
  return (
    <View style={[styles.row, !last && styles.rowDivider]}>
      <Pressable onPress={onOpen} onLongPress={stick} delayLongPress={450} accessibilityRole="button" accessibilityLabel={`פתיחת התיקייה ${folder.name}`} testID={`folder-${folder.id}`} style={({ pressed }) => [styles.rowMain, pressed && { opacity: 0.7 }]}>
        <View>
          <IconTile icon="folder" color={FOLDER_COLOR} />
          <NoteTab anchor={{ type: 'FOLDER', key: folder.id }} style={styles.tab} />
        </View>
        <View style={styles.flex}>
          <AppText style={styles.name} numberOfLines={2}>
            {folder.name}
          </AppText>
          <AppText variant="caption" color={colors.inkMuted}>
            {folderSummary(folder)}
          </AppText>
        </View>
      </Pressable>
      <Pressable onPress={onMore} accessibilityRole="button" accessibilityLabel={`פעולות עבור התיקייה ${folder.name}`} hitSlop={6} testID={`folder-more-${folder.id}`} style={styles.more}>
        <Icon name="dots-vertical" color={colors.inkMuted} />
      </Pressable>
    </View>
  );
}

function DocumentRow({ doc, last, onOpen, onMore }: { doc: TripDocumentView; last: boolean; onOpen: () => void; onMore: () => void }) {
  const stick = useStickNote({ type: 'DOCUMENT', key: doc.id }, `מסמך: ${doc.displayName}`);
  return (
    <View style={[styles.row, !last && styles.rowDivider]}>
      <Pressable
        onPress={onOpen}
        onLongPress={stick}
        delayLongPress={450}
        accessibilityRole="button"
        accessibilityLabel={`פתיחת ${doc.displayName}`}
        testID={`document-${doc.id}`}
        style={({ pressed }) => [styles.rowMain, pressed && { opacity: 0.7 }]}>
        <View>
          <IconTile icon={doc.isImage ? 'file-image-outline' : 'file-pdf-box'} color={doc.isImage ? colors.primary : colors.danger} />
          <NoteTab anchor={{ type: 'DOCUMENT', key: doc.id }} style={styles.tab} />
        </View>
        <View style={styles.flex}>
          <AppText style={styles.name} numberOfLines={2}>
            {doc.displayName}
          </AppText>
          {doc.available ? (
            <AppText variant="caption" color={colors.inkMuted}>
              {`${ltr(TYPE_LABEL[doc.mimeType] ?? '')} · ${formatFileSize(doc.sizeBytes)} · ${formatDateNumeric(doc.createdLocalDate)}`}
            </AppText>
          ) : (
            <AppText variant="caption" color={colors.danger} testID={`document-missing-${doc.id}`}>
              הקובץ חסר במכשיר
            </AppText>
          )}
        </View>
      </Pressable>
      <Pressable onPress={onMore} accessibilityRole="button" accessibilityLabel={`פעולות עבור ${doc.displayName}`} hitSlop={6} testID={`document-more-${doc.id}`} style={styles.more}>
        <Icon name="dots-vertical" color={colors.inkMuted} />
      </Pressable>
    </View>
  );
}

function ActionRow({ icon, label, onPress, testID, danger }: { icon: IconName; label: string; onPress: () => void; testID: string; danger?: boolean }) {
  const color = danger ? colors.danger : colors.ink;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} testID={testID} style={({ pressed }) => [styles.action, pressed && { opacity: 0.7 }]}>
      <Icon name={icon} color={danger ? colors.danger : colors.primary} />
      <AppText color={color}>{label}</AppText>
    </Pressable>
  );
}

/**
 * Trip documents: tickets, bookings, insurance… kept privately on the device, available offline (ADR-0013),
 * organised in folders and sub-folders (ADR-0016). The tab bar's "+" opens this screen's add menu here.
 */
export function DocumentsScreen() {
  const { services, notifyChanged } = useApp();
  const params = useLocalSearchParams<{ add?: string }>();
  const [folderId, setFolderId] = useState<number | null>(null);
  const data = useQuery(
    (s) => {
      const trip = s.tripService.currentTrip();
      if (!trip) return null;
      let listing;
      try {
        listing = s.documentService.browse(trip.id, folderId);
      } catch {
        // The open folder is gone (deleted, or another trip is current): show the top level.
        listing = s.documentService.browse(trip.id, null);
      }
      return { trip, listing };
    },
    [folderId],
  );
  const [busy, setBusy] = useState<'pick' | 'capture' | null>(null);
  const [addMenu, setAddMenu] = useState(false);
  const [menu, setMenu] = useState<TripDocumentView | null>(null);
  const [folderMenu, setFolderMenu] = useState<FolderView | null>(null);
  const [renaming, setRenaming] = useState<{ doc: TripDocumentView; name: string } | null>(null);
  const [moving, setMoving] = useState<TripDocumentView | null>(null);
  const [naming, setNaming] = useState<{ folder: FolderView | null; name: string } | null>(null);
  const [viewing, setViewing] = useState<TripDocumentView | null>(null);

  const openFolder = data?.listing.folder ?? null;
  const parentOfOpen = openFolder?.parentId ?? null;

  // The tab bar's "+" sets a fresh `add` parameter while this tab is focused.
  const [seenAdd, setSeenAdd] = useState(params.add);
  if (params.add !== seenAdd) {
    setSeenAdd(params.add);
    if (params.add) setAddMenu(true);
  }

  // Android back goes up one folder before leaving the tab.
  useEffect(() => {
    if (openFolder === null) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setFolderId(parentOfOpen);
      return true;
    });
    return () => sub.remove();
  }, [openFolder, parentOfOpen]);

  if (!data) return null;
  const { trip, listing } = data;
  const ds = services.documentService;

  const add = async (kind: 'pick' | 'capture') => {
    setAddMenu(false);
    setBusy(kind);
    try {
      const r = kind === 'pick' ? await ds.pickFile() : await ds.capturePhoto();
      if (r.status === 'denied') Alert.alert('אין גישה למצלמה', 'כדי לצלם מסמך צריך לאשר גישה למצלמה. אפשר לאשר בהגדרות המכשיר.');
      if (r.status !== 'picked') return;
      let name: string | undefined;
      if (kind === 'capture') {
        const now = services.tripService.nowOccurrence();
        const [y, m, d] = now.occurredLocalDate.split('-');
        name = `מסמך מצולם ${d}.${m}.${y} ${localTimeOf(now)}`;
      }
      await ds.importFile(trip.id, r.uri, r.name, name, listing.folder?.id ?? null);
      notifyChanged();
    } catch (e) {
      const [title, body] = e instanceof DocumentImportError ? IMPORT_ERRORS[e.code] : ['המסמך לא נשמר', 'נסו שוב.'];
      Alert.alert(title, body);
    } finally {
      setBusy(null);
    }
  };

  const open = (doc: TripDocumentView) => {
    setMenu(null);
    if (!doc.available) {
      Alert.alert('הקובץ לא נמצא', 'הקובץ של המסמך הזה כבר לא נמצא במכשיר. אפשר למחוק את הרשומה.');
      return;
    }
    setViewing(doc);
  };

  const share = async (doc: TripDocumentView) => {
    setMenu(null);
    try {
      const r = await ds.share(trip.id, doc.id);
      if (r === 'sharing_unavailable') Alert.alert('לא ניתן לשתף', 'שיתוף קבצים אינו זמין במכשיר הזה.');
      if (r === 'missing') Alert.alert('הקובץ לא נמצא', 'הקובץ של המסמך הזה כבר לא נמצא במכשיר.');
    } catch {
      Alert.alert('השיתוף נכשל', 'נסו שוב.');
    }
  };

  const remove = (doc: TripDocumentView) => {
    setMenu(null);
    Alert.alert('מחיקת מסמך', `"${doc.displayName}" יימחק מהמכשיר. לא ניתן לבטל פעולה זו.`, [
      { text: he.common.cancel, style: 'cancel' },
      {
        text: he.common.delete,
        style: 'destructive',
        onPress: () => {
          if (viewing?.id === doc.id) setViewing(null);
          ds.delete(trip.id, doc.id);
          notifyChanged();
        },
      },
    ]);
  };

  const saveRename = () => {
    if (!renaming) return;
    if (!ds.rename(trip.id, renaming.doc.id, renaming.name)) return;
    setRenaming(null);
    notifyChanged();
  };

  const moveTo = (folder: number | null) => {
    if (!moving) return;
    try {
      if (folder !== moving.folderId) ds.moveDocument(trip.id, moving.id, folder);
      setMoving(null);
      notifyChanged();
    } catch {
      Alert.alert('המסמך לא הועבר', 'נסו שוב.');
    }
  };

  const saveFolderName = () => {
    if (!naming) return;
    try {
      if (naming.folder) ds.renameFolder(trip.id, naming.folder.id, naming.name);
      else ds.createFolder(trip.id, listing.folder?.id ?? null, naming.name);
      setNaming(null);
      notifyChanged();
    } catch (e) {
      if (e instanceof FolderError && e.code === 'NAME_TAKEN') Alert.alert('השם כבר תפוס', 'כבר יש כאן תיקייה בשם הזה. בחרו שם אחר.');
      else if (!(e instanceof FolderError && e.code === 'NAME_EMPTY')) Alert.alert('התיקייה לא נשמרה', 'נסו שוב.');
    }
  };

  const removeFolder = (f: FolderView) => {
    setFolderMenu(null);
    const inside = f.documentCount === 0 && f.folderCount === 0 ? 'התיקייה ריקה.' : `כל מה שבתוכה יימחק: ${folderSummary(f)}.`;
    Alert.alert('מחיקת תיקייה', `התיקייה "${f.name}" תימחק. ${inside} לא ניתן לבטל פעולה זו.`, [
      { text: he.common.cancel, style: 'cancel' },
      {
        text: he.common.delete,
        style: 'destructive',
        onPress: () => {
          ds.deleteFolder(trip.id, f.id);
          // Never keep pointing at a deleted folder (its id may be reused).
          if (folderId === f.id) setFolderId(null);
          notifyChanged();
        },
      },
    ]);
  };

  const empty = listing.folders.length === 0 && listing.documents.length === 0;
  const rows = listing.folders.length + listing.documents.length;

  return (
    <Screen testID="screen-documents" overlay={<ScreenNotes screen="documents" />} header={<PhotoHeader compact screen="documents" start={<MenuButton />} title={he.tabs.documents} subtitle="כרטיסים, הזמנות ומסמכים לטיול" />}>
      {listing.folder ? (
        <Row gap={space.sm} style={styles.crumbs}>
          <Pressable onPress={() => setFolderId(listing.folder?.parentId ?? null)} accessibilityRole="button" accessibilityLabel="חזרה לתיקייה הקודמת" hitSlop={8} testID="documents-up" style={styles.up}>
            <Icon name="arrow-right" color={colors.primary} />
          </Pressable>
          <View style={styles.flex}>
            <AppText variant="caption" color={colors.inkMuted} numberOfLines={1}>
              {[he.tabs.documents, ...listing.path.map((p) => p.name)].join(' › ')}
            </AppText>
            <AppText variant="heading" numberOfLines={1} testID="documents-folder-title">
              {listing.folder.name}
            </AppText>
          </View>
        </Row>
      ) : null}

      <Row gap={space.md}>
        <View style={styles.flex}>
          <Button label="ייבוא קובץ" icon="file-upload-outline" onPress={() => add('pick')} busy={busy === 'pick'} disabled={busy !== null} testID="documents-import" />
        </View>
        <View style={styles.flex}>
          <Button label="צילום מסמך" tone="soft" icon="camera-outline" onPress={() => add('capture')} busy={busy === 'capture'} disabled={busy !== null} testID="documents-capture" />
        </View>
      </Row>

      {empty ? (
        listing.folder ? (
          <EmptyState icon="folder-open-outline" title="התיקייה ריקה" body="אפשר להוסיף כאן מסמכים או תיקייה עם כפתור ה-＋." />
        ) : (
          <EmptyState icon="file-document-multiple-outline" title="אין עדיין מסמכים לטיול" body="אפשר לשמור כאן כרטיסי טיסה, הזמנות, ביטוח ועוד — קובץ PDF או תמונה. ליצירת תיקייה לחצו על ה-＋." />
        )
      ) : (
        <Card style={styles.list} testID="documents-list">
          {listing.folders.map((f, i) => (
            <FolderRow key={`f${f.id}`} folder={f} last={i === rows - 1} onOpen={() => setFolderId(f.id)} onMore={() => setFolderMenu(f)} />
          ))}
          {listing.documents.map((d, i) => (
            <DocumentRow key={d.id} doc={d} last={listing.folders.length + i === rows - 1} onOpen={() => open(d)} onMore={() => setMenu(d)} />
          ))}
        </Card>
      )}
      <AppText variant="caption" color={colors.inkMuted}>
        המסמכים נשמרים רק באפליקציה, במכשיר הזה, וזמינים גם בלי אינטרנט.
      </AppText>

      <Sheet visible={addMenu} title={listing.folder ? `הוספה ל"${listing.folder.name}"` : 'הוספה למסמכים'} onClose={() => setAddMenu(false)} testID="documents-add-menu">
        <View>
          {listing.canCreateFolder ? (
            <ActionRow icon="folder-plus-outline" label={listing.folder ? 'תת-תיקייה חדשה' : 'תיקייה חדשה'} onPress={() => (setAddMenu(false), setNaming({ folder: null, name: '' }))} testID="documents-add-folder" />
          ) : null}
          <ActionRow icon="file-upload-outline" label="ייבוא מסמך" onPress={() => add('pick')} testID="documents-add-import" />
          <ActionRow icon="camera-outline" label="צילום מסמך" onPress={() => add('capture')} testID="documents-add-capture" />
        </View>
      </Sheet>

      <Sheet visible={folderMenu !== null} title={folderMenu?.name ?? ''} onClose={() => setFolderMenu(null)} testID="folder-actions">
        {folderMenu ? (
          <View>
            <ActionRow icon="folder-open-outline" label="פתיחה" onPress={() => (setFolderMenu(null), setFolderId(folderMenu.id))} testID="folder-action-open" />
            <ActionRow icon="pencil-outline" label="שינוי שם" onPress={() => (setFolderMenu(null), setNaming({ folder: folderMenu, name: folderMenu.name }))} testID="folder-action-rename" />
            <ActionRow icon="trash-can-outline" label="מחיקה" onPress={() => removeFolder(folderMenu)} testID="folder-action-delete" danger />
          </View>
        ) : null}
      </Sheet>

      <Sheet visible={naming !== null} title={naming?.folder ? 'שינוי שם התיקייה' : listing.folder ? 'תת-תיקייה חדשה' : 'תיקייה חדשה'} onClose={() => setNaming(null)} testID="folder-name">
        {naming ? (
          <>
            <Field label="שם התיקייה" value={naming.name} onChangeText={(name) => setNaming({ ...naming, name })} autoFocus maxLength={60} placeholder="למשל: טיסות" testID="folder-name-input" />
            <Button label={he.common.save} onPress={saveFolderName} disabled={!naming.name.trim()} testID="folder-name-save" />
          </>
        ) : null}
      </Sheet>

      <Sheet visible={menu !== null} title={menu?.displayName ?? ''} onClose={() => setMenu(null)} testID="document-actions">
        {menu ? (
          <View>
            <ActionRow icon="eye-outline" label="פתיחה" onPress={() => open(menu)} testID="document-action-open" />
            <ActionRow icon="pencil-outline" label="שינוי שם" onPress={() => (setMenu(null), setRenaming({ doc: menu, name: menu.displayName }))} testID="document-action-rename" />
            <ActionRow icon="folder-move-outline" label="העברה לתיקייה" onPress={() => (setMenu(null), setMoving(menu))} testID="document-action-move" />
            <ActionRow icon="share-variant-outline" label="שיתוף" onPress={() => share(menu)} testID="document-action-share" />
            <ActionRow icon="trash-can-outline" label="מחיקה" onPress={() => remove(menu)} testID="document-action-delete" danger />
          </View>
        ) : null}
      </Sheet>

      <Sheet visible={moving !== null} title={moving ? `העברת "${moving.displayName}"` : ''} onClose={() => setMoving(null)} testID="document-move">
        {moving ? (
          <View>
            {ds.destinations(trip.id).map((d) => {
              const here = d.id === moving.folderId;
              return (
                <Pressable
                  key={d.id ?? 'top'}
                  onPress={() => moveTo(d.id)}
                  disabled={here}
                  accessibilityRole="button"
                  accessibilityLabel={here ? `${d.name}, המיקום הנוכחי` : `העברה אל ${d.name}`}
                  accessibilityState={{ disabled: here, selected: here }}
                  testID={`document-move-${d.id ?? 'top'}`}
                  style={({ pressed }) => [styles.action, { paddingStart: space.xs + d.depth * space.lg }, pressed && { opacity: 0.7 }]}>
                  <Icon name={d.id === null ? 'file-document-multiple-outline' : d.depth === 2 ? 'folder-outline' : 'folder'} color={d.id === null ? colors.primary : FOLDER_COLOR} />
                  <AppText style={styles.flex} color={here ? colors.inkMuted : colors.ink} numberOfLines={1}>
                    {d.id === null ? 'מסמכים (ראשי)' : d.name}
                  </AppText>
                  {here ? (
                    <AppText variant="caption" color={colors.inkMuted}>
                      נמצא כאן
                    </AppText>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </Sheet>

      <Sheet visible={renaming !== null} title="שינוי שם" onClose={() => setRenaming(null)} testID="document-rename">
        {renaming ? (
          <>
            <Field label="שם המסמך" value={renaming.name} onChangeText={(name) => setRenaming({ ...renaming, name })} autoFocus maxLength={120} testID="document-rename-input" />
            <Button label={he.common.save} onPress={saveRename} disabled={!renaming.name.trim()} testID="document-rename-save" />
          </>
        ) : null}
      </Sheet>

      {viewing ? (
        <DocumentViewer
          source={{
            key: `document-${viewing.id}`,
            title: viewing.displayName,
            available: ds.viewerAvailable(),
            open: (maxPx) => ds.openForViewing(trip.id, viewing.id, maxPx),
            renderPdfPage: (page, width) => ds.renderPdfPage(trip.id, viewing.id, page, width),
          }}
          onClose={() => setViewing(null)}
          onShare={() => share(viewing)}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  crumbs: { alignItems: 'center' },
  up: { width: touch, height: touch, alignItems: 'center', justifyContent: 'center' },
  list: { paddingVertical: space.xs, paddingHorizontal: space.md },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: touch + 16 },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  name: { fontWeight: '600' },
  tab: { top: -6, start: -6 },
  more: { width: touch, height: touch, alignItems: 'center', justifyContent: 'center' },
  action: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: touch + 4, paddingHorizontal: space.xs },
});
