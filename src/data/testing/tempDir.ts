import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export type TempDir = {
  path: string;
  file(name: string): string;
  remove(): void;
};

/** A fresh directory under the system temporary directory, for one test. */
export function makeTempDir(): TempDir {
  const path = mkdtempSync(join(tmpdir(), 'tallybook-data-'));
  return {
    path,
    file: (name) => join(path, name),
    remove: () => rmSync(path, { recursive: true, force: true }),
  };
}
