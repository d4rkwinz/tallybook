import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

const srcRoot = resolve(__dirname, '..', '..');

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

function importSpecifiers(file: string): string[] {
  const text = readFileSync(file, 'utf8');
  const pattern = /(?:from\s+|import\s+|require\(\s*)['"]([^'"]+)['"]/g;
  return [...text.matchAll(pattern)].map((match) => match[1]);
}

function resolvesInto(file: string, specifier: string, area: string): boolean {
  if (!specifier.startsWith('.')) {
    return false;
  }
  const target = relative(srcRoot, resolve(dirname(file), specifier));
  return target === area || target.startsWith(area + sep);
}

const packagePattern = /^(react|react-native|expo)($|[/-])|sqlite|realm|watermelondb|mmkv/i;

describe('shared rules boundary', () => {
  it('keeps rules pure and src/app imported by nobody', () => {
    const rules = sourceFiles(join(srcRoot, 'shared', 'rules'));
    expect(rules.map((file) => relative(srcRoot, file))).toContain(join('shared', 'rules', 'language.ts'));

    const impure = rules.flatMap((file) =>
      importSpecifiers(file)
        .filter(
          (specifier) =>
            packagePattern.test(specifier) ||
            ['app', 'features', 'platform'].some((area) => resolvesInto(file, specifier, area)),
        )
        .map((specifier) => `${relative(srcRoot, file)} imports ${specifier}`),
    );
    expect(impure).toEqual([]);

    const usesDate = rules.filter((file) => /\bDate\b/.test(readFileSync(file, 'utf8')));
    expect(usesDate.map((file) => relative(srcRoot, file))).toEqual([]);

    const outside = ['shared', 'platform', 'features'].flatMap((area) => sourceFiles(join(srcRoot, area)));
    const intoApp = outside.flatMap((file) =>
      importSpecifiers(file)
        .filter((specifier) => resolvesInto(file, specifier, 'app'))
        .map((specifier) => `${relative(srcRoot, file)} imports ${specifier}`),
    );
    expect(intoApp).toEqual([]);
  });

  it('defines Language, LocalMonth and Strings outside src/app', () => {
    const declared = sourceFiles(join(srcRoot, 'app')).filter((file) =>
      /\b(type|interface)\s+(Language|LocalMonth|Strings)\b/.test(readFileSync(file, 'utf8')),
    );
    expect(declared.map((file) => relative(srcRoot, file))).toEqual([]);
  });
});
