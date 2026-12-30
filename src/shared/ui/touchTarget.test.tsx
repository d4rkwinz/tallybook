import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { entryCopy } from '../i18n/entryCopy';
import { Button, type ButtonVariant } from './Button';
import { LabelledInput } from './LabelledInput';
import { TransactionRow } from './TransactionRow';

type Node = { type: unknown; props: Record<string, unknown> };

function styleOf(node: Node): Record<string, unknown> {
  return (StyleSheet.flatten(node.props.style as Parameters<typeof StyleSheet.flatten>[0]) ?? {}) as Record<string, unknown>;
}

function pressTargets(): Node[] {
  const root = screen.root;
  if (root === null || root === undefined) {
    return [];
  }
  const all = [root, ...root.queryAll(() => true)] as Node[];
  return all.filter((node) => typeof node.props.onClick === 'function');
}

function expectAtLeast48High(node: Node): void {
  const style = styleOf(node);
  expect(style.minHeight as number).toBeGreaterThanOrEqual(48);
  for (const key of ['height', 'maxHeight']) {
    if (typeof style[key] === 'number') {
      expect(style[key] as number).toBeGreaterThanOrEqual(48);
    }
  }
}

describe('touch targets', () => {
  it('gives every control a touch target of at least 48 dp', async () => {
    for (const variant of ['primary', 'secondary', 'destructive'] as ButtonVariant[]) {
      await render(<Button label="Lưu" onPress={() => {}} variant={variant} />);
      const targets = pressTargets();
      expect(targets).toHaveLength(1);
      expectAtLeast48High(targets[0]);
      expect(styleOf(targets[0]).minWidth as number).toBeGreaterThanOrEqual(48);
    }

    await render(<LabelledInput label="Số tiền (₫)" value="" onChangeText={() => {}} />);
    expectAtLeast48High(screen.getByLabelText('Số tiền (₫)') as unknown as Node);

    await render(
      <TransactionRow
        entry={{ kind: 'expense', category: 'food', description: 'Phở', amount: 45000 }}
        language="vi"
        copy={entryCopy.vi}
        onPress={() => {}}
      />,
    );
    const rowTargets = pressTargets();
    expect(rowTargets).toHaveLength(1);
    expectAtLeast48High(rowTargets[0]);
    expect(styleOf(rowTargets[0]).minHeight).toBe(59);
  });
});
