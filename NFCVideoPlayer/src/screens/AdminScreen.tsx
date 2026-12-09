import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Application from 'expo-application';

import { Button } from '../components/ui';
import { buildFlavor } from '../lib/kiosk';
import { AccessTab } from './admin/AccessTab';
import { CardsTab } from './admin/CardsTab';
import { CornersTab } from './admin/CornersTab';
import { SettingsTab } from './admin/SettingsTab';
import { MediaTab } from './admin/MediaTab';
import { colors, radius, spacing } from '../theme';

/** Go back to the tap screen if staff walk away and leave this open. */
const IDLE_EXIT_MS = 5 * 60 * 1000;

const TABS = [
  { key: 'cards', label: 'Cards', Component: CardsTab },
  { key: 'media', label: 'Videos & pictures', Component: MediaTab },
  { key: 'corners', label: 'Corners', Component: CornersTab },
  { key: 'settings', label: 'Settings', Component: SettingsTab },
  { key: 'access', label: 'Admin access', Component: AccessTab },
] as const;

type TabKey = (typeof TABS)[number]['key'];

/**
 * setupRequired: no admin access method is chosen yet. The screen opens on the
 * Admin access tab and can't be left until one is chosen.
 */
export function AdminScreen({ onExit, setupRequired }: { onExit: () => void; setupRequired: boolean }) {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<TabKey>(setupRequired ? 'access' : 'cards');
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetIdle = () => {
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(onExit, IDLE_EXIT_MS);
  };

  useEffect(() => {
    resetIdle();
    return () => {
      if (idleTimer.current) clearTimeout(idleTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const Active = TABS.find((t) => t.key === tab)!.Component;

  return (
    <View
      style={[styles.root, { paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }]}
      onTouchStart={resetIdle}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Staff setup</Text>
          <Text style={styles.version}>
            v{Application.nativeApplicationVersion ?? '?'} · build {Application.nativeBuildVersion ?? '?'} ·{' '}
            {buildFlavor === 'kiosk' ? 'KIOSK build' : 'TEST build'}
          </Text>
        </View>
        <View style={styles.tabs}>
          {TABS.map((t) => (
            <Pressable key={t.key} onPress={() => setTab(t.key)} style={[styles.tab, tab === t.key && styles.tabActive]}>
              <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
        <Button label="Back to tap screen" variant="primary" onPress={onExit} disabled={setupRequired} />
      </View>
      {setupRequired && (
        <View style={styles.setupBanner}>
          <Text style={styles.setupText}>
            First choose how staff will open this setup screen (Admin access tab). The tap screen stays locked until
            you do.
          </Text>
        </View>
      )}
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + spacing.xl }]} keyboardShouldPersistTaps="handled">
        <Active />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  version: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  title: { color: colors.accent, fontSize: 22, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase' },
  tabs: { flex: 1, flexDirection: 'row', gap: spacing.sm },
  tab: { paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.sm },
  tabActive: { backgroundColor: colors.surfaceRaised, borderBottomWidth: 2, borderBottomColor: colors.accent },
  tabText: { color: colors.textMuted, fontSize: 17, fontWeight: '600' },
  tabTextActive: { color: colors.accent },
  body: { padding: spacing.lg },
  setupBanner: {
    backgroundColor: colors.surfaceRaised,
    borderBottomWidth: 1,
    borderBottomColor: colors.accent,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  setupText: { color: colors.accent, fontSize: 16, fontWeight: '600' },
});
