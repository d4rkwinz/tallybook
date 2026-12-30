import { contrastRatio } from './contrast';
import { categoryColors, colors, focusOutline } from './tokens';

const textPairs: readonly (readonly [string, string, string])[] = [
  ['main text on canvas', colors.mainText, colors.canvas],
  ['main text on inset', colors.mainText, colors.inset],
  ['secondary text on canvas', colors.secondaryText, colors.canvas],
  ['secondary text on inset', colors.secondaryText, colors.inset],
  ['action on canvas', colors.action, colors.canvas],
  ['action on inset', colors.action, colors.inset],
  ['error on canvas', colors.error, colors.canvas],
  ['error on inset', colors.error, colors.inset],
  ['income on canvas', colors.income, colors.canvas],
  ['income on inset', colors.income, colors.inset],
  ['white on action', colors.onAction, colors.action],
  ...Object.entries(categoryColors).map(
    ([code, pair]) => [`${code} glyph on its fill`, pair.glyph, pair.fill] as const,
  ),
  ['summary label on navy', colors.summaryLabel, colors.summary],
  ['remaining on navy', colors.remainingOnNavy, colors.summary],
  ['over limit on navy', colors.overOnNavy, colors.summary],
  ['toggle on navy', colors.toggleOnNavy, colors.summary],
  ['accent on navy', colors.accentOnNavy, colors.summary],
  ['chart on navy', colors.chartOnNavy, colors.summary],
  ['calendar on navy', colors.calendarOnNavy, colors.summary],
  ['warning on canvas', colors.warning, colors.canvas],
  ['warning on inset', colors.warning, colors.inset],
];

describe('contrastRatio', () => {
  it('computes WCAG ratios', () => {
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 5);
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBe(1);
    expect(contrastRatio('#8993EB', '#FFFFFF')).toBeCloseTo(2.82, 2);
  });

  it('rejects a colour that is not #RRGGBB', () => {
    expect(() => contrastRatio('white', '#000000')).toThrow(RangeError);
    expect(() => contrastRatio('#FFF', '#000000')).toThrow(RangeError);
  });

  it('every text pair reaches 4.5:1 and the focus outline 3:1', () => {
    const failing = textPairs
      .map(([name, foreground, background]) => [name, contrastRatio(foreground, background)] as const)
      .filter(([, ratio]) => ratio < 4.5);
    expect(failing).toEqual([]);
    expect(textPairs.length).toBe(27);

    expect(contrastRatio(focusOutline.color, colors.canvas)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(focusOutline.color, colors.inset)).toBeGreaterThanOrEqual(3);
  });
});
