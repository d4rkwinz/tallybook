import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { LedgerScreen } from '../features/ledger/LedgerScreen';
import { useDeviceLanguageCodes } from '../platform/locale';
import { useLocalToday } from '../platform/useLocalToday';
import { formatMonth } from '../shared/rules/formatMonth';
import { monthOf } from '../shared/rules/localDate';
import { resolveLanguage } from './i18n/language';
import { strings } from '../shared/i18n/strings';
import { colors } from '../shared/ui/tokens';

export default function App() {
  const language = resolveLanguage(useDeviceLanguageCodes());
  const monthLabel = formatMonth(monthOf(useLocalToday()), language);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />
        <LedgerScreen strings={strings[language]} monthLabel={monthLabel} />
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
