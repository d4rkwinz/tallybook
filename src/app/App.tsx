import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { useDeviceLanguageCodes } from '../platform/locale';
import { readToday } from '../platform/today';
import { useLocalToday } from '../platform/useLocalToday';
import { colors } from '../shared/ui/tokens';
import { AppShell } from './AppShell';
import { entryDraft } from './entryDraft';
import { resolveLanguage } from './i18n/language';
import { ledgerStorage } from './ledgerStorage';

export default function App() {
  const language = resolveLanguage(useDeviceLanguageCodes());
  const today = useLocalToday();
  const [port] = useState(ledgerStorage);
  // One draft per JavaScript context: a remount of the App finds the same one.
  const [store] = useState(entryDraft);

  return (
    <SafeAreaProvider>
      {/* The tab bar adds the bottom inset itself. */}
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />
        <AppShell port={port} store={store} language={language} today={today} readToday={readToday} />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
});
