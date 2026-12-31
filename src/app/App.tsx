import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { LedgerScreen } from '../features/ledger/LedgerScreen';
import { useDeviceLanguageCodes } from '../platform/locale';
import { useLocalToday } from '../platform/useLocalToday';
import type { EntryKind } from '../shared/rules/entry';
import type { LocalMonth } from '../shared/rules/localDate';
import { monthOf } from '../shared/rules/localDate';
import { colors } from '../shared/ui/tokens';
import { resolveLanguage } from './i18n/language';
import { ledgerStorage } from './ledgerStorage';

export default function App() {
  const language = resolveLanguage(useDeviceLanguageCodes());
  const today = useLocalToday();
  const [port] = useState(ledgerStorage);
  // null shows the month of local today and follows it across midnight.
  // Neither the month nor the kind is stored.
  const [ledgerMonth] = useState<LocalMonth | null>(null);
  const [kind, setKind] = useState<EntryKind>('expense');

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />
        <LedgerScreen
          port={port}
          month={ledgerMonth ?? monthOf(today)}
          today={today}
          language={language}
          kind={kind}
          onKindChange={setKind}
        />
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
