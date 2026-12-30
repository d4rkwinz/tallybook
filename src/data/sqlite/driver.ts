// The one interface between `data` and a SQLite engine. Every call is async,
// and nothing here imports expo or Node, so the same code runs on expo-sqlite
// on the device and on node:sqlite in Jest.

export type SqlValue = string | number | null;

export type SqlRow = Record<string, unknown>;

export type RunResult = {
  changes: number;
  lastInsertRowId: number;
};

export interface SqlDriver {
  /** Runs one or more statements without parameters and returns no rows. */
  exec(sql: string): Promise<void>;
  run(sql: string, params?: readonly SqlValue[]): Promise<RunResult>;
  /** The first row, or null when there is none. */
  get<Row extends SqlRow = SqlRow>(sql: string, params?: readonly SqlValue[]): Promise<Row | null>;
  all<Row extends SqlRow = SqlRow>(sql: string, params?: readonly SqlValue[]): Promise<Row[]>;
  /** True while the connection has an open transaction. */
  inTransaction(): Promise<boolean>;
  close(): Promise<void>;
}

/** Opens a new driver on one fixed database name. */
export type OpenDriver = () => Promise<SqlDriver>;
