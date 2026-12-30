import { StyleSheet, Text, View } from 'react-native';

import type { Strings } from '../../shared/i18n/strings';

const colors = {
  canvas: '#FFFFFF',
  mainText: '#162235',
  secondaryText: '#526176',
  summary: '#10213D',
  summaryGlow: '#24467C',
  summaryAmount: '#FFFFFF',
  summaryLabel: '#D2DEEF',
  action: '#244EDB',
} as const;

export type LedgerScreenProps = {
  readonly strings: Strings;
  readonly monthLabel: string;
};

function FoldedMark() {
  return (
    <View
      testID="ledger-mark"
      style={styles.mark}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={styles.markBack} />
      <View style={styles.markFront} />
    </View>
  );
}

export function LedgerScreen({ strings, monthLabel }: LedgerScreenProps) {
  return (
    <View style={styles.screen}>
      <View style={styles.top}>
        <FoldedMark />
        <Text style={styles.month} accessibilityRole="header">
          {monthLabel}
        </Text>
      </View>

      <View style={styles.summary}>
        <View style={styles.summaryGlow} />
        <Text style={styles.summaryLabel}>{strings.spent}</Text>
        <Text style={styles.amount}>
          0<Text style={styles.unit}> ₫</Text>
        </Text>
      </View>

      <Text style={styles.empty}>{strings.emptyHistory}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.canvas,
    paddingHorizontal: 18,
    paddingTop: 12,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
  },
  mark: {
    width: 22,
    height: 22,
  },
  markBack: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 16,
    height: 16,
    borderRadius: 4,
    backgroundColor: colors.action,
    opacity: 0.35,
  },
  markFront: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 16,
    height: 16,
    borderRadius: 4,
    borderTopLeftRadius: 0,
    backgroundColor: colors.action,
  },
  month: {
    flexShrink: 1,
    color: colors.mainText,
    fontSize: 17,
    fontWeight: '700',
  },
  summary: {
    marginTop: 16,
    padding: 20,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: colors.summary,
  },
  summaryGlow: {
    position: 'absolute',
    top: -60,
    right: -60,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: colors.summaryGlow,
    opacity: 0.6,
  },
  summaryLabel: {
    color: colors.summaryLabel,
    fontSize: 14,
    fontWeight: '600',
  },
  amount: {
    marginTop: 6,
    color: colors.summaryAmount,
    fontSize: 34,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  unit: {
    fontSize: 20,
    fontWeight: '700',
  },
  empty: {
    marginTop: 28,
    color: colors.secondaryText,
    fontSize: 15,
    textAlign: 'center',
  },
});
