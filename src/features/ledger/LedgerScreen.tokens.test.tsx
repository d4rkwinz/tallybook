import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { strings } from '../../shared/i18n/strings';
import { LedgerScreen } from './LedgerScreen';
import ledgerBaseline from './ledgerBaseline.json';

const MOCKED_SUMMARY = '#000001';

jest.mock('../../shared/ui/tokens', () => {
  const actual = jest.requireActual('../../shared/ui/tokens');
  return { ...actual, colors: { ...actual.colors, summary: '#000001' } };
});

type RenderedNode = {
  readonly type: string;
  readonly props: object;
  readonly children: readonly (RenderedNode | string)[] | null;
};

type HostNode = {
  readonly type: string;
  readonly props: Record<string, unknown>;
  readonly children: readonly (HostNode | string)[];
};

function hostTree(node: RenderedNode): HostNode {
  const { style, ...props } = node.props as Record<string, unknown>;
  const flattened = StyleSheet.flatten(style as Parameters<typeof StyleSheet.flatten>[0]);
  return {
    type: node.type,
    props: flattened === undefined ? props : { ...props, style: flattened },
    children: (node.children ?? []).map((child) => (typeof child === 'string' ? child : hostTree(child))),
  };
}

function backgrounds(node: HostNode): unknown[] {
  const own = (node.props.style as { backgroundColor?: unknown } | undefined)?.backgroundColor;
  const nested = node.children.flatMap((child) => (typeof child === 'string' ? [] : backgrounds(child)));
  return own === undefined ? nested : [own, ...nested];
}

describe('LedgerScreen tokens', () => {
  it('renders a different tree when the summary token changes', async () => {
    await render(<LedgerScreen strings={strings.vi} monthLabel="Tháng 12, 2026" />);
    const tree = hostTree(screen.toJSON() as RenderedNode);

    expect(tree).not.toEqual(ledgerBaseline.vi);
    expect(backgrounds(tree)).toContain(MOCKED_SUMMARY);
    expect(backgrounds(tree)).not.toContain('#10213D');
  });
});
