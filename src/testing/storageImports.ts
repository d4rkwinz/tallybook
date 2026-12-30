// Test-only helper: finds imports of src/data and of database packages.
// It is never imported by index.ts, so it is never bundled.
// It reads literal specifiers only; a specifier built at run time is not found.
import { readdirSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';

export type StorageImport = { file: string; specifier: string };

export type StorageImportOptions = {
  /** Absolute path of src/data. Files inside it are not checked, and specifiers that resolve into it are flagged. */
  dataDirectory: string;
  /** Check only static forms, for index.ts. */
  staticOnly?: boolean;
};

const SOURCE_FILE = /\.(?:ts|tsx|js|jsx|mjs|cjs)$/;
const TEST_FILE = /\.test\.(?:ts|tsx|js|jsx|mjs|cjs)$/;
const DATABASE_PACKAGE = /sqlite|realm|watermelondb|mmkv/i;

const QUOTE = "'";
const DOUBLE_QUOTE = '"';
const BACKTICK = '`';
const BACKSLASH = '\\';
const MARK = '\u0000';

// Each string literal becomes MARK + its index + MARK, so the patterns below see only code.
const STATIC_FROM = /(?<![\w$.])(?:import|export)\s+(?:type\s+)?[^;\u0000]*?\bfrom\s*\u0000(\d+)\u0000/g;
const SIDE_EFFECT = /(?<![\w$.])import\s*\u0000(\d+)\u0000/g;
const DYNAMIC = /(?<![\w$.])(?:import|require)\s*\(\s*\u0000(\d+)\u0000\s*\)/g;

export function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      return sourceFiles(path);
    }
    return SOURCE_FILE.test(name) && !TEST_FILE.test(name) ? [path] : [];
  });
}

function isInside(directory: string, path: string): boolean {
  const rest = relative(directory, path);
  return rest === '' || (!rest.startsWith('..') && !isAbsolute(rest));
}

function maskStringsAndComments(source: string): { code: string; strings: string[] } {
  const strings: string[] = [];
  let code = '';
  let index = 0;
  while (index < source.length) {
    const char = source[index];
    const next = source[index + 1];
    if (char === '/' && next === '/') {
      const end = source.indexOf('\n', index);
      index = end === -1 ? source.length : end;
      continue;
    }
    if (char === '/' && next === '*') {
      const end = source.indexOf('*/', index + 2);
      index = end === -1 ? source.length : end + 2;
      code += ' ';
      continue;
    }
    if (char === QUOTE || char === DOUBLE_QUOTE || char === BACKTICK) {
      let cursor = index + 1;
      let text = '';
      while (cursor < source.length && source[cursor] !== char) {
        if (source[cursor] === BACKSLASH) {
          text += source[cursor + 1] ?? '';
          cursor += 2;
          continue;
        }
        if (source[cursor] === '\n' && char !== BACKTICK) {
          break;
        }
        text += source[cursor];
        cursor += 1;
      }
      strings.push(text);
      code += `${MARK}${strings.length - 1}${MARK}`;
      index = cursor + 1;
      continue;
    }
    code += char;
    index += 1;
  }
  return { code, strings };
}

export function storageImports(file: string, source: string, options: StorageImportOptions): StorageImport[] {
  if (isInside(options.dataDirectory, file)) {
    return [];
  }
  const { code, strings } = maskStringsAndComments(source);
  const patterns = options.staticOnly ? [STATIC_FROM, SIDE_EFFECT] : [STATIC_FROM, SIDE_EFFECT, DYNAMIC];
  const positions = new Set<number>();
  for (const pattern of patterns) {
    for (const match of code.matchAll(pattern)) {
      positions.add(Number(match[1]));
    }
  }
  return [...positions]
    .sort((left, right) => left - right)
    .map((position) => strings[position])
    .filter((specifier) =>
      specifier.startsWith('.')
        ? isInside(options.dataDirectory, resolve(dirname(file), specifier))
        : DATABASE_PACKAGE.test(specifier),
    )
    .map((specifier) => ({ file, specifier }));
}
