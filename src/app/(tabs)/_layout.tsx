import { Redirect, Tabs, router } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useQuery } from '../../ui/AppContext';
import { Icon, type IconName } from '../../ui/components/primitives';
import { he } from '../../ui/i18n/he';
import { colors, radius, rtlRoot, shadow, space } from '../../ui/theme/tokens';

/** The destinations behind the ☰ menu (ADR-0017): every tab except the "+". */
export const MENU: readonly { route: string; label: string; icon: IconName; active: IconName }[] = [
  { route: 'index', label: he.tabs.home, icon: 'home-outline', active: 'home' },
  { route: 'journal', label: he.tabs.journal, icon: 'notebook-outline', active: 'notebook' },
  { route: 'documents', label: he.tabs.documents, icon: 'file-document-multiple-outline', active: 'file-document-multiple' },
  { route: 'summary', label: he.tabs.summary, icon: 'chart-bar', active: 'chart-bar' },
  { route: 'settings', label: he.tabs.settings, icon: 'cog-outline', active: 'cog' },
];

type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const href = (route: string) => (route === 'index' ? '/' : `/${route}`);

/** Every "+" press on Documents must change the parameter, even twice within one millisecond. */
let addRequests = 0;

/**
 * Bottom bar (ADR-0017): the ☰ menu button on the right (RTL start) with the current screen's name, and the centre
 * "+". The "+" adds an action everywhere except on the Documents tab, where it opens that screen's add menu
 * (new folder / import / capture, ADR-0016) through a fresh `add` route parameter.
 */
function BottomBar({ state }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const current = state.routes[state.index]?.name ?? 'index';
  const here = MENU.find((m) => m.route === current) ?? MENU[0]!;
  const onDocuments = current === 'documents';
  const go = (route: string) => {
    setOpen(false);
    if (route !== current) router.navigate(href(route));
  };
  return (
    <View style={[styles.bar, { height: 70 + insets.bottom, paddingBottom: 4 + insets.bottom }]} testID="bottom-bar">
      <Pressable
        testID="menu-open"
        accessibilityRole="button"
        accessibilityLabel={`תפריט. מסך נוכחי: ${here.label}`}
        onPress={() => setOpen(true)}
        hitSlop={8}
        style={({ pressed }) => [styles.side, styles.menuButton, pressed && { opacity: 0.7 }]}>
        <Icon name="menu" color={colors.ink} size={28} />
        <Text style={styles.current} numberOfLines={1} maxFontSizeMultiplier={1.4}>
          {here.label}
        </Text>
      </Pressable>
      <View style={styles.plusWrap}>
        <Pressable
          testID="tab-add"
          accessibilityRole="button"
          accessibilityLabel={onDocuments ? 'הוספה למסמכים' : he.tabs.add}
          onPress={() => (onDocuments ? router.setParams({ add: String(++addRequests) }) : router.push('/add'))}
          style={({ pressed }) => [styles.plus, pressed && { opacity: 0.8 }]}>
          <Icon name="plus" color={colors.primaryInk} size={34} />
        </Pressable>
      </View>
      <View style={styles.side} />

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <View style={rtlRoot}>
          <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="סגירה" />
          <View style={[styles.panel, { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg }]} testID="menu-panel">
            <View style={styles.panelHead}>
              <Text style={styles.panelTitle}>תפריט</Text>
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
                  onPress={() => go(m.route)}
                  style={({ pressed }) => [styles.item, active && styles.itemActive, pressed && { opacity: 0.7 }]}>
                  <Icon name={active ? m.active : m.icon} color={active ? colors.primary : colors.ink} size={26} />
                  <Text style={[styles.itemLabel, active && styles.itemLabelActive]} numberOfLines={1}>
                    {m.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>
    </View>
  );
}

export default function TabsLayout() {
  const hasTrip = useQuery((s) => s.tripService.currentTrip() !== undefined);
  if (!hasTrip) return <Redirect href="/trip-setup" />;
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <BottomBar {...props} />}>
      <Tabs.Screen name="index" options={{ title: he.tabs.home }} />
      <Tabs.Screen name="journal" options={{ title: he.tabs.journal }} />
      <Tabs.Screen name="plus" options={{ title: he.tabs.add }} />
      <Tabs.Screen name="documents" options={{ title: he.tabs.documents }} />
      <Tabs.Screen name="summary" options={{ title: he.tabs.summary }} />
      <Tabs.Screen name="settings" options={{ title: he.tabs.settings }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, paddingTop: 6, paddingHorizontal: space.md },
  side: { flex: 1 },
  menuButton: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48 },
  current: { fontSize: 15, fontWeight: '700', color: colors.ink, flexShrink: 1 },
  plusWrap: { alignItems: 'center', justifyContent: 'center' },
  plus: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: -22, elevation: 6, shadowColor: colors.primary, shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay },
  // RTL: the first edge is the right one, so the panel hangs from the right side of the screen.
  panel: { position: 'absolute', top: 0, bottom: 0, start: 0, width: '74%', maxWidth: 320, backgroundColor: colors.paper, paddingHorizontal: space.lg, gap: space.xs, borderTopStartRadius: 0, borderTopEndRadius: radius.lg, borderBottomEndRadius: radius.lg, ...shadow },
  panelHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.md },
  panelTitle: { fontSize: 22, fontWeight: '800', color: colors.ink },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52, paddingHorizontal: space.md, borderRadius: radius.md },
  itemActive: { backgroundColor: colors.primarySoft },
  itemLabel: { fontSize: 18, fontWeight: '500', color: colors.ink },
  itemLabelActive: { fontWeight: '700', color: colors.primary },
});
