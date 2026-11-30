import { router, usePathname } from 'expo-router';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useApp, useQuery } from '../AppContext';
import { formatRange } from '../format';
import { he } from '../i18n/he';
import { colors, radius, rtlRoot, shadow, space } from '../theme/tokens';
import { SCREEN_NAME, useNotes } from './notes';
import { HeaderButton } from './PhotoHeader';
import { AppText, Button, Icon, type IconName } from './primitives';
import { Sheet } from './Sheet';

/** The destinations behind the ☰ menu (ADR-0017): every tab except the "+". */
export const MENU: readonly { href: string; route: string; label: string; icon: IconName; active: IconName }[] = [
  { href: '/', route: 'index', label: he.tabs.home, icon: 'home-outline', active: 'home' },
  { href: '/journal', route: 'journal', label: he.tabs.journal, icon: 'notebook-outline', active: 'notebook' },
  { href: '/documents', route: 'documents', label: he.tabs.documents, icon: 'file-document-multiple-outline', active: 'file-document-multiple' },
  { href: '/summary', route: 'summary', label: he.tabs.summary, icon: 'chart-bar', active: 'chart-bar' },
  { href: '/settings', route: 'settings', label: he.tabs.settings, icon: 'cog-outline', active: 'cog' },
];

interface AppMenuApi {
  openMenu: () => void;
  /** The trip switcher ("הטיולים שלי"), from the menu or the Home trip title. */
  openTrips: () => void;
}

const MenuContext = createContext<AppMenuApi | null>(null);

/** Opens the trip switcher; a no-op outside the tab screens. */
export function useOpenTrips(): () => void {
  return useContext(MenuContext)?.openTrips ?? noop;
}
const noop = () => undefined;

/** Hosts the ☰ panel for the tab screens; their headers open it through `MenuButton`. */
export function AppMenuProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const { services, notifyChanged } = useApp();
  const notes = useNotes();
  const [open, setOpen] = useState(false);
  const [tripsOpen, setTripsOpen] = useState(false);
  const api = useMemo<AppMenuApi>(() => ({ openMenu: () => setOpen(true), openTrips: () => setTripsOpen(true) }), []);
  const trips = useQuery((s) => ({ list: s.tripService.listTrips(), current: s.tripService.currentTrip()?.id }));
  const current = MENU.find((m) => m.href === pathname)?.route;
  const go = (m: (typeof MENU)[number]) => {
    setOpen(false);
    if (m.route !== current) router.navigate(m.href);
  };
  return (
    <MenuContext.Provider value={api}>
      {children}
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <View style={rtlRoot}>
          <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="סגירה" />
          <View style={[styles.panel, { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg }]} testID="menu-panel">
            <View style={styles.head}>
              <Text style={styles.title}>תפריט</Text>
              <Pressable onPress={() => setOpen(false)} accessibilityRole="button" accessibilityLabel="סגירה" hitSlop={12} testID="menu-close">
                <Icon name="close" color={colors.inkMuted} />
              </Pressable>
            </View>
            {MENU.map((m) => {
              const active = m.route === current;
              return (
                <Pressable
                  key={m.route}
                  testID={`menu-${m.route}`}
                  accessibilityRole="button"
                  accessibilityLabel={m.label}
                  accessibilityState={{ selected: active }}
                  onPress={() => go(m)}
                  style={({ pressed }) => [styles.item, active && styles.itemActive, pressed && { opacity: 0.7 }]}>
                  <Icon name={active ? m.active : m.icon} color={active ? colors.primary : colors.ink} size={26} />
                  <Text style={[styles.label, active && styles.labelActive]} numberOfLines={1}>
                    {m.label}
                  </Text>
                </Pressable>
              );
            })}
            <View style={styles.divider} />
            {notes && current ? (
              <Pressable
                testID="menu-note-here"
                accessibilityRole="button"
                accessibilityLabel="פתק למסך הזה"
                onPress={() => {
                  setOpen(false);
                  const screen = current === 'index' ? 'home' : (current as 'journal' | 'documents' | 'summary' | 'settings');
                  notes.stick({ type: 'SCREEN', key: screen }, `מסך ${SCREEN_NAME[screen]}`);
                }}
                style={({ pressed }) => [styles.item, pressed && { opacity: 0.7 }]}>
                <Icon name="note-plus-outline" color={colors.ink} size={26} />
                <Text style={styles.label} numberOfLines={1}>
                  פתק למסך הזה
                </Text>
              </Pressable>
            ) : null}
            {notes ? (
              <Pressable
                testID="menu-notes-all"
                accessibilityRole="button"
                accessibilityLabel={`כל הפתקים, ${notes.all.length}`}
                onPress={() => {
                  setOpen(false);
                  notes.openAll();
                }}
                style={({ pressed }) => [styles.item, pressed && { opacity: 0.7 }]}>
                <Icon name="note-multiple-outline" color={colors.ink} size={26} />
                <Text style={[styles.label, styles.flexLabel]} numberOfLines={1}>
                  כל הפתקים
                </Text>
                {notes.all.length ? <Text style={styles.count}>{notes.all.length}</Text> : null}
              </Pressable>
            ) : null}
            <Pressable
              testID="menu-switch-trip"
              accessibilityRole="button"
              accessibilityLabel="החלפת טיול"
              onPress={() => {
                setOpen(false);
                setTripsOpen(true);
              }}
              style={({ pressed }) => [styles.item, pressed && { opacity: 0.7 }]}>
              <Icon name="swap-horizontal" color={colors.ink} size={26} />
              <Text style={styles.label} numberOfLines={1}>
                החלפת טיול
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Sheet visible={tripsOpen} title="הטיולים שלי" onClose={() => setTripsOpen(false)} testID="trip-switcher">
        {trips.list.map((t) => (
          <Pressable
            key={t.id}
            testID={`switch-trip-${t.id}`}
            accessibilityRole="button"
            onPress={() => {
              services.tripService.selectTrip(t.id);
              setTripsOpen(false);
              notifyChanged();
            }}
            style={[styles.tripOption, t.id === trips.current && styles.tripSelected]}>
            <AppText variant="heading">{t.name}</AppText>
            <AppText variant="caption" color={colors.inkMuted}>
              {`${formatRange(t.startDate, t.endDate)} · ${t.status === 'CURRENT' ? 'עכשיו' : t.status === 'UPCOMING' ? 'עתידי' : 'הסתיים'}`}
            </AppText>
          </Pressable>
        ))}
        <Button
          label="טיול חדש"
          icon="plus"
          tone="soft"
          testID="new-trip"
          onPress={() => {
            setTripsOpen(false);
            router.push('/trip-setup');
          }}
        />
      </Sheet>
    </MenuContext.Provider>
  );
}

/** ☰ in the photo header's top-right corner (RTL start) of every tab screen. */
export function MenuButton() {
  const api = useContext(MenuContext);
  if (!api) return null;
  return <HeaderButton icon="menu" label="תפריט" onPress={api.openMenu} testID="menu-open" />;
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay },
  // RTL: the start edge is the right one, so the panel hangs from the right side of the screen.
  panel: { position: 'absolute', top: 0, bottom: 0, start: 0, width: '74%', maxWidth: 320, backgroundColor: colors.paper, paddingHorizontal: space.lg, gap: space.xs, borderTopEndRadius: radius.lg, borderBottomEndRadius: radius.lg, ...shadow },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.md },
  title: { fontSize: 22, fontWeight: '800', color: colors.ink },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52, paddingHorizontal: space.md, borderRadius: radius.md },
  itemActive: { backgroundColor: colors.primarySoft },
  label: { fontSize: 18, fontWeight: '500', color: colors.ink },
  labelActive: { fontWeight: '700', color: colors.primary },
  flexLabel: { flex: 1 },
  count: { minWidth: 24, textAlign: 'center', fontSize: 12, fontWeight: '800', color: '#fff', backgroundColor: '#FF8A00', borderRadius: 12, paddingHorizontal: 6, overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginVertical: space.sm },
  tripOption: { padding: space.md, borderRadius: radius.sm, gap: 2, backgroundColor: colors.surface },
  tripSelected: { borderWidth: 1, borderColor: colors.primary },
});
