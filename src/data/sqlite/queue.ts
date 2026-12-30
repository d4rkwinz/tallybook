// One FIFO queue per connection. A job starts only after the previous job has
// settled, whatever its result, so two jobs never share the connection's one
// transaction. Closing the connection is a job like any other.

export type Queue = {
  run<T>(job: () => Promise<T>): Promise<T>;
};

export function createQueue(): Queue {
  let tail: Promise<unknown> = Promise.resolve();
  return {
    run<T>(job: () => Promise<T>): Promise<T> {
      const result = tail.then(() => job());
      tail = result.catch(() => undefined);
      return result;
    },
  };
}
