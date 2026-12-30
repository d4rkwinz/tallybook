const SCHEMA_VERSION = 1;

export const MIGRATION_1_BEFORE_DATE_CHECK: readonly string[] = [
  `CREATE TABLE entry (
  id TEXT PRIMARY KEY NOT NULL,
  seq INTEGER NOT NULL UNIQUE CHECK (typeof(seq) = 'integer' AND seq >= 1),
  kind TEXT NOT NULL CHECK (kind IN ('expense', 'income')),
  amount INTEGER NOT NULL CHECK (typeof(amount) = 'integer' AND amount BETWEEN 1 AND 9007199254740991),
  currency TEXT NOT NULL,
  categoryCode TEXT NOT NULL,
  localDate TEXT NOT NULL,
  description TEXT NOT NULL,
  createdAt INTEGER NOT NULL,
  revision INTEGER NOT NULL CHECK (typeof(revision) = 'integer' AND revision >= 1)
) STRICT`,
  'CREATE INDEX entry_month_order ON entry (localDate DESC, seq DESC)',
  `CREATE TABLE mutation (
  operationId TEXT PRIMARY KEY NOT NULL,
  commandType TEXT NOT NULL,
  commandDigest TEXT NOT NULL,
  resultId TEXT NOT NULL,
  committedAt INTEGER NOT NULL
) STRICT`,
  `PRAGMA user_version = ${SCHEMA_VERSION}`,
];
