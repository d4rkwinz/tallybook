import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { Language } from '../../shared/rules/language';
import { strings } from '../../shared/i18n/strings';
import { LedgerScreen } from './LedgerScreen';
import ledgerBaseline from './ledgerBaseline.json';

type HostNode = {
  readonly type: string;
  readonly props: Record<string, unknown>;
  readonly children: readonly (HostNode | string)[];
};

type RenderedNode = {
  readonly type: string;
  readonly props: object;
  readonly children: readonly (RenderedNode | string)[] | null;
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

const monthLabels: Record<Language, string> = { vi: 'Tháng 12, 2026', en: 'December 2026' };

async function renderedTree(language: Language): Promise<HostNode> {
  await render(<LedgerScreen strings={strings[language]} monthLabel={monthLabels[language]} />);
  const json = screen.toJSON();
  if (json === null || Array.isArray(json)) {
    throw new Error('LedgerScreen must render one root host node');
  }
  return hostTree(json as RenderedNode);
}

describe('LedgerScreen baseline', () => {
  it('renders the recorded tree of the base commit in Vietnamese and English', async () => {
    expect(await renderedTree('vi')).toEqual(ledgerBaseline.vi);
    expect(await renderedTree('en')).toEqual(ledgerBaseline.en);
  });
});
