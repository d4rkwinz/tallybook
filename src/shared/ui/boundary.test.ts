import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

const srcRoot = resolve(__dirname, '..', '..');
const uiRoot = join(srcRoot, 'shared', 'ui');
const tokensFile = join(uiRoot, 'tokens.ts');

const ALLOWED_PACKAGES = new Set(['react', 'react-native']);
const ALLOWED_AREAS = [join('shared', 'rules'), join('shared', 'i18n'), join('shared', 'ui')];

const HEX = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![0-9a-z_])/gi;
const FUNCTIONAL = /\b(?:rgba?|hsla?)\(/gi;
const NAMED = /(['"`])(?:white|black)\1/gi;
const FONT_SCALE_OFF = /allowFontScaling\s*(?:=\s*\{\s*false\s*\}|:\s*false)/;
const FONT_SCALE_CAP = /maxFontSizeMultiplier/;

const IMPORT_PATTERNS = [
  /(?:^|[^\w$.])(?:import|export)\s+(?:type\s+)?[^;'"]*?\bfrom\s*['"]([^'"]+)['"]/g,
  /(?:^|[^\w$.])import\s*['"]([^'"]+)['"]/g,
  /(?:^|[^\w$.])(?:require|import)\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
];

function sourceFiles(directory: string): string[] {
  if (!existsSync(directory)) {
    return [];
  }
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      return sourceFiles(path);
    }
    return /\.(ts|tsx)$/.test(name) && !/\.test\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

function colourLiterals(file: string, text: string): string[] {
  const found = [...text.matchAll(HEX), ...text.matchAll(FUNCTIONAL), ...text.matchAll(NAMED)];
  return found.map((match) => `${relative(srcRoot, file)}: ${match[0]}`);
}

function importSpecifiers(text: string): string[] {
  return IMPORT_PATTERNS.flatMap((pattern) => [...text.matchAll(pattern)].map((match) => match[1]));
}

function forbiddenImports(file: string, text: string): string[] {
  return importSpecifiers(text)
    .filter((specifier) => {
      if (!specifier.startsWith('.')) {
        return !ALLOWED_PACKAGES.has(specifier);
      }
      const target = relative(srcRoot, resolve(dirname(file), specifier));
      return !ALLOWED_AREAS.some((area) => target === area || target.startsWith(area + sep));
    })
    .map((specifier) => `${relative(srcRoot, file)} imports ${specifier}`);
}

function fontScaleLimits(file: string, text: string): string[] {
  return [
    ...(FONT_SCALE_OFF.test(text) ? [`${relative(srcRoot, file)} turns off font scaling`] : []),
    ...(FONT_SCALE_CAP.test(text) ? [`${relative(srcRoot, file)} caps font scaling`] : []),
  ];
}

describe('UI kit boundary', () => {
  it('keeps the UI kit free of screens and device APIs, stray colours and font-scale limits', () => {
    const uiFile = join(uiRoot, 'Fixture.tsx');
    const screenFile = join(srcRoot, 'features', 'ledger', 'Fixture.tsx');

    for (const literal of ['#FFF', '#FFFA', '#FFFFFF', '#FFFFFFAA', 'rgb(0,0,0)', 'rgba(0,0,0,1)', 'hsl(0,0%,0%)', 'hsla(0,0%,0%,1)', "'white'", '"black"']) {
      expect(colourLiterals(screenFile, `const c = { color: ${literal} };`)).toEqual([
        expect.stringContaining(join('features', 'ledger', 'Fixture.tsx')),
      ]);
    }
    expect(
      colourLiterals(screenFile, "const s = { color: 'transparent', whiteSpace: 1 };\n// black text on white"),
    ).toEqual([]);

    for (const line of [
      "import { getLocales } from 'expo-localization';",
      "import { readToday } from '../../platform/today';",
      "const screen = require('../../features/ledger/LedgerScreen');",
      "const app = await import('../../app/App');",
      "export { strings } from '../../app/i18n/language';",
    ]) {
      expect(forbiddenImports(uiFile, line)).toEqual([expect.stringContaining(join('shared', 'ui', 'Fixture.tsx'))]);
    }
    expect(
      forbiddenImports(
        uiFile,
        "import { View } from 'react-native';\nimport { formatAmountDigits } from '../rules/formatAmount';\nimport type { EntryCopy } from '../i18n/entryCopy';\nimport { colors } from './tokens';",
      ),
    ).toEqual([]);

    expect(fontScaleLimits(uiFile, '<Text allowFontScaling={false}>x</Text>')).toHaveLength(1);
    expect(fontScaleLimits(uiFile, 'const p = { allowFontScaling: false };')).toHaveLength(1);
    expect(fontScaleLimits(uiFile, '<Text maxFontSizeMultiplier={1.5}>x</Text>')).toHaveLength(1);
    expect(fontScaleLimits(uiFile, '<Text>x</Text>')).toEqual([]);

    const sources = sourceFiles(srcRoot);
    expect(sources).toContain(tokensFile);
    const stray = sources
      .filter((file) => file !== tokensFile)
      .flatMap((file) => colourLiterals(file, readFileSync(file, 'utf8')));
    expect(stray).toEqual([]);

    const uiSources = sourceFiles(uiRoot);
    const violations = uiSources.flatMap((file) => {
      const text = readFileSync(file, 'utf8');
      return [...forbiddenImports(file, text), ...fontScaleLimits(file, text)];
    });
    expect(violations).toEqual([]);
  });
});
