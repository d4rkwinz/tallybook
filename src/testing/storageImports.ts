// Test-only helper: finds imports of src/data and of database packages.
// It is never imported by index.ts, so it is never bundled.
import { readdirSync, statSync } from 'node:fs';
import { dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';
import ts from 'typescript';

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
const METRO_REQUIRE_MEMBERS = new Set(['context', 'unstable_importMaybeSync', 'resolveWeak']);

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

function scriptKind(file: string): ts.ScriptKind {
  switch (extname(file)) {
    case '.tsx':
      return ts.ScriptKind.TSX;
    case '.jsx':
      return ts.ScriptKind.JSX;
    case '.ts':
      return ts.ScriptKind.TS;
    default:
      return ts.ScriptKind.JS;
  }
}

function unwrap(node: ts.Node): ts.Node {
  let current = node;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isTypeAssertionExpression(current) ||
    ts.isNonNullExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function literal(node: ts.Node | undefined): string | null {
  if (!node) return null;
  const inner = unwrap(node);
  return ts.isStringLiteral(inner) || ts.isNoSubstitutionTemplateLiteral(inner) ? inner.text : null;
}

function isRequire(node: ts.Node): boolean {
  return ts.isIdentifier(node) && node.text === 'require';
}

function isLoadingCall(node: ts.CallExpression): boolean {
  const callee = unwrap(node.expression);
  if (callee.kind === ts.SyntaxKind.ImportKeyword || isRequire(callee)) return true;
  return (
    ts.isPropertyAccessExpression(callee) &&
    isRequire(unwrap(callee.expression)) &&
    METRO_REQUIRE_MEMBERS.has(callee.name.text)
  );
}

function readSpecifiers(file: string, source: string, staticOnly: boolean): string[] {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, false, scriptKind(file));
  const found: string[] = [];
  const add = (specifier: string | null) => {
    if (specifier !== null) found.push(specifier);
  };
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      add(literal(node.moduleSpecifier));
    } else if (ts.isExternalModuleReference(node)) {
      add(literal(node.expression));
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      add(literal(node.argument.literal));
    } else if (!staticOnly && ts.isCallExpression(node) && isLoadingCall(node)) {
      add(literal(node.arguments[0]));
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return found;
}

export function storageImports(file: string, source: string, options: StorageImportOptions): StorageImport[] {
  if (isInside(options.dataDirectory, file)) {
    return [];
  }
  return readSpecifiers(file, source, options.staticOnly ?? false)
    .filter((specifier) =>
      specifier.startsWith('.')
        ? isInside(options.dataDirectory, resolve(dirname(file), specifier))
        : DATABASE_PACKAGE.test(specifier),
    )
    .map((specifier) => ({ file, specifier }));
}
