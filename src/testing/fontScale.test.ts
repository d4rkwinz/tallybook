import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { fontScaleLimits, nonTestSources } from './fontScale';

const repositoryRoot = join(__dirname, '..', '..');

function scan(files: readonly string[], plant?: { file: string; text: string }): string[] {
  return files.flatMap((file) => {
    const name = relative(repositoryRoot, file);
    const source = readFileSync(file, 'utf8') + (plant?.file === name ? `\n${plant.text}\n` : '');
    return fontScaleLimits(name, source);
  });
}

describe('font scale', () => {
  it('no file under src turns off or caps font scaling', () => {
    const files = [...nonTestSources(join(repositoryRoot, 'src')), join(repositoryRoot, 'index.ts')];
    expect(files).toContain(join(repositoryRoot, 'src', 'app', 'App.tsx'));
    expect(files).toContain(join(repositoryRoot, 'src', 'features', 'ledger', 'LedgerScreen.tsx'));
    expect(files.some((file) => file.endsWith('.test.ts') || file.endsWith('.test.tsx'))).toBe(false);

    expect(scan(files)).toEqual([]);

    // A limit planted in a copy of a real file is found and named.
    expect(
      scan(files, { file: 'src/features/ledger/LedgerScreen.tsx', text: 'export const Off = () => <Text allowFontScaling={false}>x</Text>;' }),
    ).toEqual(['src/features/ledger/LedgerScreen.tsx turns off font scaling']);
    expect(scan(files, { file: 'src/app/App.tsx', text: 'export const Cap = () => <Text maxFontSizeMultiplier={1.5}>x</Text>;' })).toEqual([
      'src/app/App.tsx caps font scaling',
    ]);
    expect(scan(files, { file: 'index.ts', text: 'Text.defaultProps = { allowFontScaling: false };' })).toEqual([
      'index.ts turns off font scaling',
    ]);
    expect(fontScaleLimits('src/x.tsx', '<Text allowFontScaling>x</Text>')).toEqual([]);
  });
});
