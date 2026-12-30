import { StyleSheet } from 'react-native';

import { colors, fontSize, fontWeight, spacing } from './tokens';

export const textStyles = StyleSheet.create({
  buttonLabel: {
    fontSize: fontSize.field,
    fontWeight: fontWeight.semibold,
  },
  fieldLabel: {
    color: colors.secondaryText,
    fontSize: fontSize.label,
    fontWeight: fontWeight.medium,
  },
  fieldText: {
    color: colors.mainText,
    fontSize: fontSize.field,
    fontWeight: fontWeight.medium,
  },
  amountInput: {
    fontSize: fontSize.amountInput,
    fontWeight: fontWeight.semibold,
  },
  errorMessage: {
    color: colors.error,
    fontSize: fontSize.body,
  },
  rowTitle: {
    color: colors.mainText,
    fontSize: fontSize.row,
    fontWeight: fontWeight.semibold,
  },
  rowCaption: {
    marginTop: spacing.captionGap,
    color: colors.secondaryText,
    fontSize: fontSize.caption,
    fontWeight: fontWeight.regular,
  },
  rowAmount: {
    fontSize: fontSize.row,
    fontWeight: fontWeight.semibold,
    fontVariant: ['tabular-nums'],
  },
  rowUnit: {
    fontSize: fontSize.caption,
    fontWeight: fontWeight.semibold,
  },
});
