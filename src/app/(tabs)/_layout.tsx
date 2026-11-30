import { Redirect, Tabs, router } from 'expo-router';
import { type ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useQuery } from '../../ui/AppContext';
import { AppMenuProvider } from '../../ui/components/AppMenu';
import { NotesProvider } from '../../ui/components/notes';
import { Icon } from '../../ui/components/primitives';
import { he } from '../../ui/i18n/he';
import { colors } from '../../ui/theme/tokens';

type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/** Every "+" press on Documents must change the parameter, even twice within one millisecond. */
let addRequests = 0;

/**
 * Bottom bar (ADR-0017): only the centre "+"; the destinations are in the ☰ menu at the top right of each screen.
 * The "+" adds an action everywhere except on the Documents tab, where it opens that screen's add menu
 * (new folder / import / capture, ADR-0016) through a fresh `add` route parameter.
 */
function BottomBar({ state }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const onDocuments = state.routes[state.index]?.name === 'documents';
  return (
    <View style={[styles.bar, { height: 70 + insets.bottom, paddingBottom: 4 + insets.bottom }]} testID="bottom-bar">
      <Pressable
        testID="tab-add"
        accessibilityRole="button"
        accessibilityLabel={onDocuments ? 'הוספה למסמכים' : he.tabs.add}
        onPress={() => (onDocuments ? router.setParams({ add: String(++addRequests) }) : router.push('/add'))}
        style={({ pressed }) => [styles.plus, pressed && { opacity: 0.8 }]}>
        <Icon name="plus" color={colors.primaryInk} size={34} />
      </Pressable>
    </View>
  );
}

export default function TabsLayout() {
  const hasTrip = useQuery((s) => s.tripService.currentTrip() !== undefined);
  if (!hasTrip) return <Redirect href="/trip-setup" />;
  return (
    <NotesProvider>
    <AppMenuProvider>
      <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <BottomBar {...props} />}>
        <Tabs.Screen name="index" options={{ title: he.tabs.home }} />
        <Tabs.Screen name="journal" options={{ title: he.tabs.journal }} />
        <Tabs.Screen name="plus" options={{ title: he.tabs.add }} />
        <Tabs.Screen name="documents" options={{ title: he.tabs.documents }} />
        <Tabs.Screen name="summary" options={{ title: he.tabs.summary }} />
        <Tabs.Screen name="settings" options={{ title: he.tabs.settings }} />
      </Tabs>
    </AppMenuProvider>
    </NotesProvider>
  );
}

const styles = StyleSheet.create({
  bar: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, paddingTop: 6 },
  plus: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: -22, elevation: 6, shadowColor: colors.primary, shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
});
