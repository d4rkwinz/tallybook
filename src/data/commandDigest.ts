// The text whose SHA-256 is a create receipt's commandDigest: command type,
// version, target ID, expected revision, then the user fields in a fixed
// order. Target ID and expected revision are null for a create; update and
// delete fill them. The description is NFC-normalized here only, so the same
// text typed in NFC or NFD gives the same digest while the entry keeps it as
// typed. The receipt stores the hash, never the amount or the note.
//
// The input is structural for now; it takes the rule types when they land.

export type EntryDigestInput = {
  kind: string;
  amount: number;
  categoryCode: string;
  localDate: string;
  description: string;
};

export const CREATE_ENTRY = 'create-entry';
export const CREATE_ENTRY_VERSION = 1;

export function createEntryDigestText(command: EntryDigestInput): string {
  return JSON.stringify([
    CREATE_ENTRY,
    CREATE_ENTRY_VERSION,
    null,
    null,
    command.kind,
    command.amount,
    'VND',
    command.categoryCode,
    command.localDate,
    command.description.normalize('NFC'),
  ]);
}
