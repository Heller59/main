import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationBar } from 'expo-navigation-bar';
import { useKeepAwake } from 'expo-keep-awake';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ConfigProvider, useConfig } from './src/lib/ConfigContext';
import { AdminScreen } from './src/screens/AdminScreen';
import { KioskScreen } from './src/screens/KioskScreen';
import { colors } from './src/theme';

export default function App() {
  // The tablet is mounted in the room and always powered: never sleep.
  useKeepAwake();
  const [mode, setMode] = useState<'kiosk' | 'admin'>('kiosk');

  // The Back button never leaves the app. In admin it returns to the tap screen.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setMode('kiosk');
      return true;
    });
    return () => sub.remove();
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar hidden />
      <NavigationBar hidden />
      <ConfigProvider
        fallback={
          <View style={styles.loading}>
            <ActivityIndicator color={colors.accent} size="large" />
          </View>
        }
      >
        <Screens mode={mode} setMode={setMode} />
      </ConfigProvider>
    </SafeAreaProvider>
  );
}

function Screens({ mode, setMode }: { mode: 'kiosk' | 'admin'; setMode: (mode: 'kiosk' | 'admin') => void }) {
  const { config } = useConfig();
  // Until staff choose how to open setup, the app stays on the setup screen.
  const setupRequired = config.adminAccess === null;
  // Stay on setup after the choice is made, instead of jumping to the tap screen.
  useEffect(() => {
    if (setupRequired && mode === 'kiosk') setMode('admin');
  }, [setupRequired, mode, setMode]);
  return mode === 'admin' || setupRequired ? (
    <AdminScreen setupRequired={setupRequired} onExit={() => setMode('kiosk')} />
  ) : (
    <KioskScreen onOpenAdmin={() => setMode('admin')} />
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
});
