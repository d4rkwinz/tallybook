# Proposed local data model

This is a builder proposal for the [acceptance cases](docs/spec.md). Confirm [open choices](docs/context.md) before freezing migrations. Add only the tables needed for each milestone.

## SQLite schema outline

Use TEXT for stable opaque IDs, codes, dates and labels. Use INTEGER for amounts, counters, revision numbers, minute offsets and UTC timestamps in milliseconds. Fields are required unless marked ?. Enable foreign keys and restrict deletion of referenced rows. Enumerations use CHECK constraints. Category codes are the exception: the rules in `src/shared/rules` and the repository check them, not a SQLite CHECK, so the [provisional category list](docs/context.md) can change without a table rebuild.

| Table | Keys and columns |
| --- | --- |
| entry | id PK, seq UNIQUE, kind (expense or income), amount, currency, categoryCode, localDate, description, createdAt, revision |
| mutation | operationId PK, commandType, commandDigest, resultId, committedAt. No foreign key to entry: keep a receipt even after deletion. |
| budget | (month, currency) PK, amount, revision |
| plan | id PK, name, type (subscription, bill or other), categoryCode, cycle (monthly or annual), anchorDate, trialConversionDate?, estimate, currency, endedAt?, revision |
| occurrence | id PK, planId FK plan, periodKey, dueDate, estimate, currency, cycle, nameSnapshot, state (open, skipped or retired), revision. UNIQUE(planId, periodKey) |
| settlement | occurrenceId PK FK occurrence, entryId UNIQUE FK entry, origin (record or link). A settlement overrides open status to display paid. |
| reminder | planId PK FK plan, leadDays, minuteOfDay, revision. Absence means off. |
| request | occurrenceId PK FK occurrence, nativeId? UNIQUE, desiredAt?, generation, status (pending, scheduled, cancel or failed) |

## Built in migration 1 (entry storage)

Migration 1 creates `entry` and `mutation` in one transaction with `PRAGMA user_version = 1`, `quick_check` and `foreign_key_check` (`src/data/migrations.ts`). Both tables are `STRICT`, so a value of another type is refused.

- `entry`: `id` is a version 4 UUID. `seq` is `max(seq) + 1` inside the write and orders entries of one day; `createdAt` (UTC milliseconds) is for information only. The index `entry_month_order` covers `(localDate DESC, seq DESC)`. `description` is `NOT NULL`, stored as typed and `''` when empty. `revision` starts at 1.
- `CHECK` constraints cover `kind` (expense or income), the integer ranges (`amount` from 1 to 9,007,199,254,740,991 and of type integer, `seq` and `revision` from 1) and `localDate`: `localDate GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]' AND date(localDate) IS localDate AND localDate >= '0001'`, so only a real calendar day in `YYYY-MM-DD` from year 0001 is stored. Category codes, the category and kind pairing, the no-future rule and the ceiling of 9,999,999,999 VND are rules in `src/shared/rules`, checked by the repository, not `CHECK`s. A version 1 file made before the date check is refused at open with `version 1 made before the date check` and left unchanged.
- `mutation` is the receipt of one operation: `commandType` (`create-entry` now; update, delete, budget and plan commands later), `commandDigest`, `resultId` and `committedAt`. `commandDigest` is the lowercase hex SHA-256 of the command type, version, target ID, expected revision and user fields, with the description NFC-normalized for the digest only, so a receipt keeps no amount or note. It has no foreign key to `entry`, so a receipt answers a retry even after its entry changed or was deleted.
- Reads guard every integer column with a `CASE` in SQL, so a stored value out of range or of another type is reported by entry ID, never shown as a number. Month totals are folded with checked addition, never SQL `SUM`.

## Money and time

- VND only, as settled by the owner. Keep currency independent of language. Each entry is capped at 9,999,999,999 VND, as settled by the owner. Limit, plan and payment fields use the same ceiling, a [provisional default](docs/context.md) that the owner can overrule. Accept positive whole đồng. Validate the complete locale grouping grammar before stripping separators. Reject signs, fractions, exponent notation and malformed paste. Compare normalized digit length and lexical value to the ceiling before numeric conversion.
- Use integer minor units throughout. Require Number.isSafeInteger for inputs and results. Enforce SQLite CHECK(typeof(amount) = 'integer' AND amount BETWEEN 1 AND 9007199254740991) and analogous estimate checks. Inspect storage type and range before decoding imported or migrated values. [SQLite integers](https://www.sqlite.org/floatingpoint.html) can exceed the [JavaScript safe range](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/MAX_SAFE_INTEGER).
- Fold amounts with checked addition and subtraction by currency. Preflight affected totals inside the write transaction, including forecasts. Reject overflow atomically. Avoid SQL floating totals and unchecked SUM conversions. Round only display percentages. For AC-02 save 1,234,567 VND, reopen, compare the stored integer 1234567 and formatted digits in both locales. Test maximum, maximum plus one and aggregate overflow.
- Store valid Gregorian YYYY-MM-DD dates and YYYY-MM months. Never reinterpret them as UTC instants. Use device-local today for due status. Reject future-dated entries, as settled by the owner. Refresh on resume, midnight or zone change. For each slot derive the target month or year from the original anchor and clamp only that slot. Jan 31 → Feb 28 → Mar 31 in 2027. Feb 29 returns in 2032 after 2028. Use billing month or year as periodKey. Keep cycle and currency fixed per plan. Trials create one first paid slot at conversion without posting money.

## Atomic transitions · AC-04 and AC-08 through AC-12

Persist the operation ID across retries. In a serialized write, return the stored receipt for an identical retry, reject reused IDs with different payloads, check expected revisions and write the receipt with the change. Roll back all writes on failure. Increment affected revisions even on undo to reject stale forms.

Record creates an expense and settlement together. Link requires an unlinked expense in the same currency and preserves its details. Only active open slots without settlement are eligible. Check both uniqueness constraints. Block direct changes to linked entries until confirmed undo. Undo removes the settlement, deleting only an expense created by Record. Preserve manually linked entries. Reopen eligible slots only. Retire superseded or ended future slots. Never recreate a settled or skipped period during expansion. Keep past history on edits.

Count expenses once by payment month. Recurring actuals are the linked subset. Monthly recurring forecast equals that subset plus unresolved estimates due in the month, including overdue once. Exclude settled, skipped and retired estimates. A May bill paid in April affects April actuals only. Subtract only actual expenses from budget.

## Device effects and recovery · AC-13 through AC-16

Default reminders off. On opt-in suggest three days before at 09:00 local, preview the effective date and request permission only then. Use calendar subtraction. Propose the next valid minute for a missing local time and the first instance for a repeated time. Confirm acceptable delivery delay before choosing alarm precision. On denial or blocked channel keep the due list, show settings recovery and suppress scheduling. Hide financial details on the lock screen.

Persist desired changes with the ledger write. Compare pending OS requests by occurrence and generation, cancel stale or duplicate requests and schedule only future eligible ones. Retry failures visibly without changing payments. Reconcile after edits, launch, resume, clock, zone or permission changes and reboot. Verify reboot restoration before app reopen on Android. If the chosen bridge lacks a required lifecycle event, resolve the adapter gap before M4 exit.

Store data only on the device, with explicit backup and transfer exclusions, as settled by the owner. Explain that data is lost on uninstall or device loss. Avoid personal data in logs. Apply ordered transactional migrations with PRAGMA user_version, integrity and foreign-key checks before commit. Test interrupted upgrades from each supported schema. On failure preserve the original database, stop writes and offer retry or a compatible recovery build. Never wipe automatically or promise recovery from a lost device.
