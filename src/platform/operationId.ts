import { randomUUID } from 'expo-crypto';

// Operation IDs come from expo-crypto randomUUID() (on Android, Java
// UUID.randomUUID()). The value is passed through unchanged, and anything that
// is not a version 4 UUID is refused, so a broken source cannot reuse an ID.

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function newOperationId(): string {
  const id: unknown = randomUUID();
  if (typeof id !== 'string' || !UUID_V4.test(id)) {
    throw new Error('randomUUID did not return a version 4 UUID');
  }
  return id;
}
