import { useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, Pressable, StyleSheet, View } from 'react-native';

import { DocumentImportError, type DocumentImportErrorCode } from '../../application/documents/DocumentService';
import { useApp, useQuery } from '../AppContext';
import { colors, radius, rtlRoot, space } from '../theme/tokens';
import { DocumentViewer } from './DocumentViewer';
import { AppText, Button, Card, Icon, SectionTitle } from './primitives';

const DENIED = 'כדי לצלם קבלה צריך לאשר גישה למצלמה. אפשר לאשר בהגדרות המכשיר.';

export const RECEIPT_IMPORT_ERRORS: Record<DocumentImportErrorCode, [string, string]> = {
  UNSUPPORTED: ['סוג הקובץ אינו נתמך', 'אפשר לצרף קובץ PDF או תמונה (JPG, PNG, HEIC).'],
  EMPTY: ['הקובץ ריק', 'בחרו קובץ אחר.'],
  TOO_LARGE: ['הקובץ גדול מדי', 'אפשר לצרף קבצים עד 50MB.'],
  NO_SPACE: ['אין מספיק מקום במכשיר', 'פנו מקום באחסון ונסו שוב.'],
  COPY_FAILED: ['הקבלה לא נשמרה', 'לא ניתן היה להעתיק את הקובץ. נסו שוב.'],
};

/** Alert for a failed receipt import (unsupported/empty/oversized file, full disk, copy failure). */
export function alertReceiptImportError(e: unknown): void {
  const [title, body] = e instanceof DocumentImportError ? RECEIPT_IMPORT_ERRORS[e.code] : ['הקבלה לא נשמרה', 'נסו שוב.'];
  Alert.alert(title, body);
}

/** Full-screen preview of a receipt photo. */
export function ReceiptPreview({ uri, onClose }: { uri: string; onClose: () => void }) {
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[rtlRoot, styles.preview]} testID="receipt-preview">
        <Image source={{ uri }} style={styles.full} resizeMode="contain" accessibilityLabel="תמונת קבלה" />
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="סגירה" style={styles.close} testID="receipt-preview-close">
          <Icon name="close" color="#fff" size={28} />
        </Pressable>
      </View>
    </Modal>
  );
}

/** Receipt controls in Action Details: capture or import from a file, preview, replace, delete. */
export function ReceiptSection({ transactionId }: { transactionId: number }) {
  const { services, notifyChanged } = useApp();
  const receipt = useQuery((s) => s.receiptService.receipt(transactionId), [transactionId]);
  const uri = receipt?.uri ?? null;
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const rs = services.receiptService;

  const importFile = async () => {
    setBusy(true);
    try {
      const r = await rs.pickFile();
      if (r.status !== 'picked') return;
      const mime = await rs.inspect(r.uri);
      await rs.attach(transactionId, r.uri, mime);
      notifyChanged();
    } catch (e) {
      alertReceiptImportError(e);
    } finally {
      setBusy(false);
    }
  };

  const capture = async () => {
    setBusy(true);
    try {
      const r = await services.receiptService.capture();
      if (r.status === 'denied') Alert.alert('אין גישה למצלמה', DENIED);
      if (r.status === 'captured') {
        await services.receiptService.attach(transactionId, r.uri);
        notifyChanged();
      }
    } catch {
      Alert.alert('הקבלה לא נשמרה', 'נסו שוב.');
    } finally {
      setBusy(false);
    }
  };

  const remove = () =>
    Alert.alert('מחיקת קבלה', 'הקבלה תימחק מהמכשיר.', [
      { text: 'ביטול', style: 'cancel' },
      {
        text: 'מחיקה',
        style: 'destructive',
        onPress: () => {
          services.receiptService.remove(transactionId);
          notifyChanged();
        },
      },
    ]);

  return (
    <Card testID="receipt-section">
      <SectionTitle title="קבלה / תמונה" icon="image-outline" />
      <View style={styles.tiles}>
        {uri ? (
          <Pressable onPress={() => setPreview(true)} accessibilityRole="imagebutton" accessibilityLabel="הצגת הקבלה" testID="receipt-thumb" style={styles.tile}>
            {receipt?.displayableImage ? (
              <Image source={{ uri }} style={styles.thumb} resizeMode="cover" />
            ) : (
              <View style={styles.fileTile}>
                <Icon name={receipt?.mimeType === 'application/pdf' ? 'file-pdf-box' : 'file-image-outline'} color={receipt?.mimeType === 'application/pdf' ? colors.danger : colors.primary} size={48} />
                <AppText variant="label" color={colors.inkMuted}>
                  {receipt?.mimeType === 'application/pdf' ? 'PDF' : 'HEIC'}
                </AppText>
              </View>
            )}
          </Pressable>
        ) : null}
        <Pressable onPress={capture} disabled={busy} accessibilityRole="button" accessibilityLabel={uri ? 'החלפת הקבלה' : 'צילום קבלה'} testID={uri ? 'receipt-replace' : 'receipt-capture'} style={({ pressed }) => [styles.tile, styles.add, pressed && { opacity: 0.7 }]}>
          {busy ? <ActivityIndicator color={colors.primary} /> : <Icon name={uri ? 'camera-retake-outline' : 'plus-circle'} color={colors.primary} size={36} />}
          <AppText variant="label" color={colors.primary} center>
            {uri ? 'החלפה' : 'הוספת תמונה'}
          </AppText>
        </Pressable>
      </View>
      <Button compact tone="soft" icon="file-upload-outline" label={uri ? 'החלפה בקובץ מהטלפון' : 'ייבוא קבלה מקובץ'} onPress={importFile} disabled={busy} testID="receipt-import" />
      {uri ? <Button compact tone="ghost" icon="trash-can-outline" label="מחיקת הקבלה" onPress={remove} testID="receipt-delete" /> : null}
      <AppText variant="caption" color={colors.inkMuted}>
        הקבלה נשמרת רק באפליקציה, במכשיר הזה.
      </AppText>
      {uri && preview && receipt?.displayableImage ? <ReceiptPreview uri={uri} onClose={() => setPreview(false)} /> : null}
      {uri && preview && !receipt?.displayableImage ? (
        <DocumentViewer
          source={{
            key: uri,
            title: 'קבלה',
            available: rs.viewerAvailable(),
            open: (maxPx) => rs.openForViewing(transactionId, maxPx),
            renderPdfPage: (page, width) => rs.renderPdfPage(transactionId, page, width),
          }}
          onClose={() => setPreview(false)}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', gap: space.md },
  tile: { width: '47%', aspectRatio: 1, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surfaceMuted },
  add: { alignItems: 'center', justifyContent: 'center', gap: space.xs, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#9DBCF7', backgroundColor: colors.surface },
  thumb: { width: '100%', height: '100%' },
  fileTile: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xs },
  preview: { backgroundColor: '#000', justifyContent: 'center' },
  full: { flex: 1 },
  close: { position: 'absolute', top: space.xxl + space.lg, left: space.lg, padding: space.sm },
});
