import type { CategoryCode } from '../rules/entry';

export const colors = {
  canvas: '#FFFFFF',
  inset: '#F1F5FB',
  divider: '#E5EBF2',
  mainText: '#162235',
  secondaryText: '#526176',
  summary: '#10213D',
  summaryGlow: '#24467C',
  summaryAmount: '#FFFFFF',
  summaryLabel: '#D2DEEF',
  action: '#244EDB',
  onAction: '#FFFFFF',
  remainingOnNavy: '#99F2DF',
  overOnNavy: '#FFC2B7',
  error: '#B42332',
  income: '#12684F',
  warning: '#894900',
  toggleOnNavy: '#C0CDE3',
  accentOnNavy: '#79E6D3',
  chartOnNavy: '#84A8ED',
  calendarOnNavy: '#7994B8',
  focusOutlineOnNavy: '#8993EB',
} as const;

export type CategoryColor = { readonly fill: string; readonly glyph: string };

export const categoryColors: Readonly<Record<CategoryCode, CategoryColor>> = {
  food: { fill: '#FFF0DF', glyph: '#A44916' },
  shopping: { fill: '#EEE9FF', glyph: '#6643C2' },
  transport: { fill: '#E5EDFF', glyph: '#2957C3' },
  household: { fill: '#E0F5ED', glyph: '#197058' },
  entertainment: { fill: '#FFE7EF', glyph: '#B53C68' },
  other: { fill: '#F0F1F5', glyph: '#51566A' },
  income: { fill: '#E1F4EB', glyph: '#17734C' },
};

export const focusOutline = { color: colors.action, width: 2, offset: 2 } as const;

/** The focus outline of a control on the navy summary (the prototype's colour). */
export const focusOutlineOnNavy = { color: colors.focusOutlineOnNavy, width: 2, offset: 2 } as const;

export const spacing = {
  screenSide: 18,
  rowGap: 13,
  rowPaddingVertical: 8,
  captionGap: 3,
  labelGap: 15,
  fieldGap: 6,
  fieldPadding: 14,
  actionMargin: 10,
  summaryPaddingTop: 16,
  summaryPaddingHorizontal: 18,
  summaryPaddingBottom: 14,
  buttonPaddingHorizontal: 16,
  spinnerGap: 5,
} as const;

export const radius = {
  summary: 24,
  field: 15,
  badge: 15,
  button: 15,
  centralAction: 18,
  toggle: 13,
  toggleItem: 10,
} as const;

export const size = {
  touchTarget: 48,
  rowMinHeight: 59,
  fieldMinHeight: 48,
  badge: 42,
  centralAction: 52,
  focusedBorder: 2,
} as const;

export const fontSize = {
  caption: 12,
  label: 13,
  body: 14,
  row: 15,
  field: 16,
  sectionTitle: 17,
  monthTitle: 21,
  amountInput: 32,
  headlineMin: 26,
  headlineMax: 34,
} as const;

export const fontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

export const pressedScale = 0.966;

export const disabledOpacity = 0.38;
