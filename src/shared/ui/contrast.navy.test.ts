import { contrastRatio } from './contrast';
import { colors, focusOutline, focusOutlineOnNavy } from './tokens';

describe('on-navy focus outline', () => {
  it('the on-navy focus outline reaches 3:1 on navy and glow', () => {
    // The colour is read from the tokens module, so a token set to the
    // white-surface outline fails here.
    expect(focusOutlineOnNavy.color).toBe(colors.focusOutlineOnNavy);
    expect(contrastRatio(colors.focusOutlineOnNavy, colors.summary)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(colors.focusOutlineOnNavy, colors.summaryGlow)).toBeGreaterThanOrEqual(3);

    // The white-surface outline does not reach 3:1 on navy.
    expect(focusOutline.color).toBe('#244EDB');
    expect(contrastRatio(focusOutline.color, colors.summary)).toBeLessThan(3);
  });
});
