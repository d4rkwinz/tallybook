import type { OpenDriver, RunResult, SqlDriver, SqlRow, SqlValue } from '../sqlite/driver';

// Wraps a driver so a test can make one statement or inTransaction() fail.
// A statement fault throws before running it, throws after running it, or
// resolves without running it ('noop'). Every call is logged in `calls`.

export type FaultMode = 'before' | 'after' | 'noop';

export class InjectedFault extends Error {
  constructor(what: string) {
    super(`injected fault: ${what}`);
    this.name = 'InjectedFault';
  }
}

type Matcher = string | RegExp;

type StatementFault = { match: Matcher; mode: FaultMode; left: number; error?: () => unknown };
type InTransactionFault = { answer: 'throw' | boolean; left: number };
type Answer = { match: Matcher; row: SqlRow };

export type FiredFault =
  | { kind: 'statement'; match: Matcher; mode: FaultMode; sql: string }
  | { kind: 'inTransaction'; answer: 'throw' | boolean }
  | { kind: 'close' };

export type FaultDriver = SqlDriver & {
  readonly calls: string[];
  readonly closed: boolean;
  readonly fired: FiredFault[];
  /**
   * Fails the next `times` statements that match (all of them by default),
   * with InjectedFault or with the error that `error` returns.
   */
  failOn(match: Matcher, mode?: FaultMode, times?: number, error?: () => unknown): void;
  /** Makes the next `times` inTransaction() calls throw or return a fixed answer. */
  inTransactionFault(answer: 'throw' | boolean, times?: number): void;
  /** Makes get() return `row` for a matching statement, without running it. */
  answer(match: Matcher, row: SqlRow): void;
  failClose(times?: number): void;
  clearFaults(): void;
};

const normalize = (sql: string) => sql.trim().replace(/\s+/g, ' ');

function matches(match: Matcher, sql: string): boolean {
  const text = normalize(sql);
  return typeof match === 'string' ? text.toUpperCase().startsWith(match.toUpperCase()) : match.test(text);
}

export function withFaults(inner: SqlDriver): FaultDriver {
  const calls: string[] = [];
  const fired: FiredFault[] = [];
  let statementFaults: StatementFault[] = [];
  let inTransactionFaults: InTransactionFault[] = [];
  let answers: Answer[] = [];
  let failingCloses = 0;
  let closed = false;

  const takeStatementFault = (sql: string): StatementFault | null => {
    const fault = statementFaults.find((f) => f.left > 0 && matches(f.match, sql));
    if (!fault) return null;
    fault.left -= 1;
    fired.push({ kind: 'statement', match: fault.match, mode: fault.mode, sql: normalize(sql) });
    return fault;
  };

  async function statement<T>(sql: string, skipped: T, run: () => Promise<T>): Promise<T> {
    calls.push(normalize(sql));
    const fault = takeStatementFault(sql);
    const failure = () => (fault?.error ? fault.error() : new InjectedFault(sql));
    if (fault?.mode === 'before') throw failure();
    if (fault?.mode === 'noop') return skipped;
    const result = await run();
    if (fault?.mode === 'after') throw failure();
    return result;
  }

  const noRun: RunResult = { changes: 0, lastInsertRowId: 0 };

  return {
    calls,
    fired,
    get closed() {
      return closed;
    },
    exec: (sql) => statement(sql, undefined, () => inner.exec(sql)),
    run: (sql, params?: readonly SqlValue[]) => statement(sql, noRun, () => inner.run(sql, params)),
    async get<Row extends SqlRow>(sql: string, params?: readonly SqlValue[]) {
      const answer = answers.find((a) => matches(a.match, sql));
      if (answer) {
        calls.push(normalize(sql));
        return { ...answer.row } as Row;
      }
      return statement<Row | null>(sql, null, () => inner.get<Row>(sql, params));
    },
    all: <Row extends SqlRow>(sql: string, params?: readonly SqlValue[]) =>
      statement<Row[]>(sql, [], () => inner.all<Row>(sql, params)),
    async inTransaction() {
      calls.push('inTransaction');
      const fault = inTransactionFaults.find((f) => f.left > 0);
      if (fault) {
        fault.left -= 1;
        fired.push({ kind: 'inTransaction', answer: fault.answer });
        if (fault.answer === 'throw') throw new InjectedFault('inTransaction');
        return fault.answer;
      }
      return inner.inTransaction();
    },
    async close() {
      calls.push('close');
      closed = true;
      await inner.close();
      if (failingCloses > 0) {
        failingCloses -= 1;
        fired.push({ kind: 'close' });
        throw new InjectedFault('close');
      }
    },
    failOn(match, mode = 'before', times = Infinity, error) {
      statementFaults.push({ match, mode, left: times, error });
    },
    inTransactionFault(answer, times = Infinity) {
      inTransactionFaults.push({ answer, left: times });
    },
    answer(match, row) {
      answers.push({ match, row });
    },
    failClose(times = 1) {
      failingCloses += times;
    },
    clearFaults() {
      statementFaults = [];
      inTransactionFaults = [];
      answers = [];
      failingCloses = 0;
    },
  };
}

export type FaultFactory = {
  open: () => Promise<FaultDriver>;
  /** Every driver opened so far, oldest first. */
  readonly drivers: FaultDriver[];
  readonly failedOpens: number;
  /** Makes the next `times` opens throw before opening anything. */
  failOpens(times?: number): void;
  /** Called with each new driver before it is returned, to arm faults on it. */
  onOpen(arm: ((driver: FaultDriver, index: number) => void) | null): void;
};

export function createFaultFactory(open: OpenDriver): FaultFactory {
  const drivers: FaultDriver[] = [];
  let failingOpens = 0;
  let failedOpens = 0;
  let arm: ((driver: FaultDriver, index: number) => void) | null = null;
  return {
    drivers,
    get failedOpens() {
      return failedOpens;
    },
    async open() {
      if (failingOpens > 0) {
        failingOpens -= 1;
        failedOpens += 1;
        throw new InjectedFault('open');
      }
      const driver = withFaults(await open());
      drivers.push(driver);
      arm?.(driver, drivers.length - 1);
      return driver;
    },
    failOpens(times = 1) {
      failingOpens += times;
    },
    onOpen(next) {
      arm = next;
    },
  };
}
