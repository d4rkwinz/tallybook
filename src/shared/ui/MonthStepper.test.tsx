import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';

import { MonthStepper } from './MonthStepper';
import { colors, disabledOpacity, focusOutline } from './tokens';

type HostNode = { readonly type: unknown; readonly props: Record<string, unknown>; readonly children: readonly (HostNode | string)[] };

const NAMES = ['Tháng trước', 'Tháng sau'] as const;

function styleOf(node: HostNode): Record<string, unknown> {
  return (StyleSheet.flatten(node.props.style as Parameters<typeof StyleSheet.flatten>[0]) ?? {}) as Record<string, unknown>;
}

function textNodes(node: HostNode): string[] {
  return node.children.flatMap((child) => (typeof child === 'string' ? [child] : textNodes(child)));
}

function Stepper({ onPrevious = jest.fn(), onNext = jest.fn(), nextDisabled = false }: { onPrevious?: () => void; onNext?: () => void; nextDisabled?: boolean }) {
  return (
    <MonthStepper previousLabel={NAMES[0]} nextLabel={NAMES[1]} onPrevious={onPrevious} onNext={onNext} previousDisabled={false} nextDisabled={nextDisabled}>
      <Text>Tháng 5, 2027</Text>
    </MonthStepper>
  );
}

const target = (name: string) => screen.getByRole('button', { name });
const button = (name: string) => target(name) as unknown as HostNode;

describe('MonthStepper', () => {
  it('names each button only in its label and hides the glyphs', async () => {
    await render(<Stepper />);
    const buttons = screen.getAllByRole('button') as unknown as HostNode[];
    expect(buttons).toHaveLength(2);
    expect(buttons.map((node) => node.props.accessibilityLabel)).toEqual([...NAMES]);
    for (const node of buttons) {
      const style = styleOf(node);
      expect(style.minHeight as number).toBeGreaterThanOrEqual(48);
      expect(style.minWidth as number).toBeGreaterThanOrEqual(48);
    }

    // No text node holds a name; the glyphs are the buttons' only text, hidden from accessibility.
    for (const name of NAMES) expect(screen.queryByText(name, { exact: false })).toBeNull();
    const root = screen.toJSON() as unknown as HostNode;
    expect(textNodes(root).join('')).not.toMatch(/Tháng trước|Tháng sau/);
    for (const glyph of ['‹', '›']) {
      const node = screen.getByText(glyph, { includeHiddenElements: true }) as unknown as HostNode;
      expect(node.props.importantForAccessibility).toBe('no');
      expect(node.props.accessibilityElementsHidden).toBe(true);
    }

    // Focus draws the kit's outline; blur removes it.
    for (const name of NAMES) {
      expect(styleOf(button(name)).outlineWidth).toBeUndefined();
      await fireEvent(target(name), 'focus');
      expect(styleOf(button(name))).toMatchObject({ outlineColor: focusOutline.color, outlineWidth: focusOutline.width, outlineOffset: focusOutline.offset });
      await fireEvent(target(name), 'blur');
      expect(styleOf(button(name)).outlineWidth).toBeUndefined();
    }
  });

  it("draws each button as the prototype's round button inside its touch target", async () => {
    await render(<Stepper />);
    for (const glyph of ['‹', '›']) {
      const text = screen.getByText(glyph, { includeHiddenElements: true }) as unknown as HostNode & { parent: HostNode | null };
      // The glyph sits in a 42 dp circle with the soft fill (the prototype's .round: 42 px, 50 %, --soft).
      const circle = styleOf(text.parent!);
      expect(circle).toMatchObject({ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.inset });
      expect(styleOf(text).color).toBe(colors.mainText);
    }
    for (const name of NAMES) {
      const style = styleOf(button(name));
      expect(style.minWidth as number).toBeGreaterThanOrEqual(42);
      expect(style.minHeight as number).toBeGreaterThanOrEqual(48);
    }
  });

  it('ignores a disabled button', async () => {
    const onPrevious = jest.fn();
    const onNext = jest.fn();
    await render(<Stepper onPrevious={onPrevious} onNext={onNext} nextDisabled />);
    await fireEvent.press(target(NAMES[1]));
    expect(onNext).not.toHaveBeenCalled();
    expect(button(NAMES[1]).props.accessibilityState).toMatchObject({ disabled: true });
    expect(styleOf(button(NAMES[1])).opacity).toBe(disabledOpacity);

    expect(styleOf(button(NAMES[0])).opacity ?? 1).toBe(1);
    await fireEvent.press(target(NAMES[0]));
    expect(onPrevious).toHaveBeenCalledTimes(1);
  });
});
