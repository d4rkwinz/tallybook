# Design: money-date-rules

**Type**: Feature · **Change-id**: money-date-rules · **Size**: Large · **Path**: Architectural (new `shared/rules` boundary; shared types move across boundaries)

## Overview

Pure rules in `src/shared/rules` parse, check and format VND amounts, local dates and months, and entry fields. They take every input, including "today" and the ceiling, as parameters. They import nothing from React, React Native, Expo, `app`, `features`, `platform` or a database, and return typed results with a reason code, never user text. `src/platform` turns the device clock and the device time zone into a `LocalDate` and keeps it current. App shows the month of that date, so the month label changes at local midnight, on return to the foreground and after a zone change.

## Lead decisions (2026-12-30)

These answer the six open questions of the first draft. They are lead decisions, not owner decisions.

1. Paste forms: the parser removes outer U+0020 and U+00A0 and one trailing ₫ with any U+0020 or U+00A0 before it, and nothing else. Leading zeros, space or NBSP grouping and full-width digits are `malformed`.
2. `Strings` and the string tables go to `src/shared/i18n/strings.ts`.
3. The stored category codes are `food`, `shopping`, `transport`, `household`, `entertainment`, `other`, `income`, in the prototype order.
4. A zone change or clock change made while the app is open shows within at most 60 s.
5. The 100-character description limit is logged in `docs/context.md` as a coordinator default.
6. The description rule does not trim; outer spaces are counted and kept.

## Components

| Module | Exports | Notes |
|---|---|---|
| `src/shared/rules/language.ts` | `LANGUAGES`, `Language` | Moved from `src/app/i18n/language.ts:1-3` |
| `src/shared/rules/amount.ts` | `parseAmount(text, language, options?)`, `checkAmount(value, ceiling?)`, `DEFAULT_AMOUNT_CEILING = 9_999_999_999`, `AmountError`, `AmountValueError` | Text: the check order below. Number: the repository's check for a stored or computed amount |
| `src/shared/rules/checkedMath.ts` | `checkedAdd`, `checkedSubtract`, `checkedSum` | `{ ok: true, value } \| { ok: false, reason: 'overflow' \| 'unsafe-operand' }` |
| `src/shared/rules/formatAmount.ts` | `formatAmountDigits(value, language)` | Grouped digits only, from code, no `Intl`; the screen places ₫ (`LedgerScreen.tsx:48-50`) |
| `src/shared/rules/localDate.ts` | `LocalDate` (`YYYY-MM-DD`), `LocalMonth` (`YYYY-MM`), `parseLocalDate`, `parseLocalMonth`, `compareLocalDates`, `compareLocalMonths`, `monthOf`, `previousMonth`, `nextMonth`, `isFutureDate`, `checkEntryDate` | Branded strings; no `Date` anywhere in the module |
| `src/shared/rules/formatMonth.ts` | `formatMonth(month, language)` | Moved from `src/app/i18n/formatMonth.ts`, now takes `LocalMonth` |
| `src/shared/rules/entry.ts` | `ENTRY_KINDS`, `EntryKind`, `CATEGORY_CODES`, `CategoryCode`, `INCOME_CATEGORY`, `checkEntryKind`, `checkCategoryForKind`, `DESCRIPTION_MAX_CHARACTERS = 100`, `countDescriptionCharacters`, `checkDescription` | Kind and code are taken as text, so unknown values are rejected |
| `src/shared/i18n/strings.ts` | `Strings`, `strings` | Moved from `src/app/i18n/strings.ts` (lead decision 2) |
| `src/platform/locale.ts` | `DeviceLanguageCode`, `useDeviceLanguageCodes`, `deviceTimeZone()` | `DeviceLanguageCode` moves here from `src/app/i18n/language.ts:7`; `deviceTimeZone()` reads `getCalendars()[0]?.timeZone ?? undefined` at each call |
| `src/platform/clock.ts` | `localToday(now?, timeZone?)` | Replaces `currentLocalMonth`. See Clock below |
| `src/platform/useLocalToday.ts` | `useLocalToday()` | One self-renewing minute timer and AppState `active` |
| `src/app/i18n/language.ts` | `FALLBACK_LANGUAGE`, `resolveLanguage` | Imports `Language` from shared and `DeviceLanguageCode` from platform |

## Data flow

Device clock and zone → `platform/clock.localToday(new Date(), deviceTimeZone())` → `useLocalToday()` state → App → `monthOf(today)` → `formatMonth(month, language)` → `LedgerScreen`.

Forms (record-entry) may show `today` from `useLocalToday()`, which can be up to 60 s old. The save path SHALL read `localToday(new Date(), deviceTimeZone())` again and pass that value to `checkEntryDate`. The operation-ID receipt lookup still comes before validation (`DATA_MODEL.md:29`). The repository calls `checkAmount` on every amount it receives as a number, because the ceiling is not a SQLite `CHECK`.

## Amount parsing

### Check order

`G` is the grouping mark (`.` in vi, `,` in en) and `D` the decimal mark (`,` in vi, `.` in en). `WHOLE` is `0+`, `[1-9][0-9]*` or `[1-9][0-9]{0,2}(G[0-9]{3})+`, with ASCII digits only.

0. Remove U+0020 and U+00A0 from both ends. Then remove one final `₫` and any U+0020 or U+00A0 directly before it. Both steps walk the text with an index from each end, so a long run of spaces inside the text costs linear time (review item 2). Nothing else is removed: tab, newline, U+202F, `đ`, `VND`, a leading `₫` and a second `₫` stay, and are rejected below.
1. `empty`: nothing was left after the outer spaces were removed, before the `₫` step. A lone `₫` is not empty; it reaches step 5 as `malformed`.
2. `sign`: the first character is `+`, `-` or `−` (U+2212).
3. `exponent`: one or more digits, `e` or `E`, one or more digits, and nothing else.
4. `fraction`: `WHOLE`, then one `D`, then one or more digits, and nothing else.
5. `malformed`: the text is not `WHOLE`.
6. `zero`: after removing `G`, every digit is 0.
7. `too-large`: the digit string, after removing `G`, is longer than the ceiling's digit string, or as long and greater in string order. Only then is it converted with `Number`.

`WHOLE` has no leading zero except in `0+`, so step 7 needs no leading-zero step. The ceiling is a parameter, a positive safe integer; any other value throws a RangeError.

### Vietnamese (`vi`)

| Input | Result |
|---|---|
| `1234567`, `1.234.567` | 1234567 |
| `45.000`, `45000` | 45000 |
| ` 45.000 `, NBSP + `45.000` + NBSP | 45000 |
| `45.000₫`, `45.000 ₫`, `45.000` + NBSP + `₫`, ` 45.000 ₫ ` | 45000 |
| `9.999.999.999`, `9999999999` | 9999999999 (the ceiling) |
| `10.000.000.000`, `10000000000` | `too-large` |
| 400 nines | `too-large` |
| empty, `   `, NBSP only | `empty` |
| `0`, `000`, `0 ₫` | `zero` |
| `-45.000`, `+45.000`, `−45.000`, ` -45.000 ₫` | `sign` |
| `1e6`, `1E6` | `exponent` |
| `1,5`, `0,5`, `45.000,00`, `1,234`, `45,000` | `fraction` |
| `1,234,567`, `1,234.56` | `malformed` |
| `1.23.456`, `12.3456`, `.123`, `123.`, `1..234`, `0.000` | `malformed` |
| `0123`, `045.000`, `00.000` | `malformed` (leading zero) |
| `1 234 567`, `1` + NBSP + `234` + NBSP + `567`, `1` + U+202F + `234` | `malformed` |
| `１２３４` (full-width digits) | `malformed` |
| `abc`, `12a`, `₫`, `₫45.000`, `45.000₫₫`, `45.000đ`, `45.000 VND`, `45.000` + tab, `45.000` + newline | `malformed` |

### English (`en`)

| Input | Result |
|---|---|
| `1234567`, `1,234,567` | 1234567 |
| `45,000`, ` 45,000 `, `45,000 ₫`, `45,000` + NBSP + `₫` | 45000 |
| `9,999,999,999`, `9999999999` | 9999999999 |
| `10,000,000,000`, `10000000000` | `too-large` |
| empty, `   ` | `empty` |
| `0`, `000` | `zero` |
| `-45,000`, `+45,000`, `−45,000` | `sign` |
| `1e6` | `exponent` |
| `1.5`, `45,000.00`, `1.234`, `45.000` | `fraction` |
| `1.234.567`, `1.234,56` | `malformed` |
| `1,23,456`, `12,3456`, `,123`, `123,`, `0,000`, `0123`, `1 234`, `１２３４`, `abc`, `₫`, `₫45,000`, `45,000đ` | `malformed` |

### Reason order

Each row has more than one fault; the first reason of the check order wins.

| Input (vi) | Input (en) | Result |
|---|---|---|
| `-0`, `-1e6`, `-99999999999`, `-1,5` | `-0`, `-1e6`, `-99999999999`, `-1.5` | `sign` |
| `0e0`, `10000000000e1` | `0e0`, `10000000000e1` | `exponent` |
| `0,0`, `0,5`, `10000000000,5` | `0.0`, `0.5`, `10000000000.5` | `fraction` |
| `000` | `000` | `zero` |
| U+0020 `₫` U+0020 (a lone ₫ with outer spaces) | the same | `malformed` |
| only NBSP | only NBSP | `empty` |

`1.234` in English and `1,234` in Vietnamese are the dangerous pastes: a parser that took either mark as grouping would store 1234. Both are `fraction`. For every value of 1000 or more, the digits formatted in one language are rejected by the other language's parser.

### Numeric check

`checkAmount(value, ceiling = 9_999_999_999)` returns `{ ok: true, value }` or one reason, in this order: `not-safe-integer` (not `Number.isSafeInteger`), `negative`, `zero`, `too-large`. An invalid ceiling throws a RangeError.

| Value | Result |
|---|---|
| 1, 9999999999 | ok |
| 10000000000 | `too-large` |
| 0 | `zero` |
| -1 | `negative` |
| 1.5, NaN, Infinity, 2 to the power 53 | `not-safe-integer` |
| 500 with ceiling 500; 501 with ceiling 500 | ok; `too-large` |
| -1.5, -Infinity | `not-safe-integer` (checked before `negative`) |

## Checked arithmetic

`checkedAdd(a, b)` and `checkedSubtract(a, b)` return `unsafe-operand` when an operand is not a safe integer, `overflow` when the exact result is not a safe integer, else the value; subtraction may be negative. `checkedSum(values)` folds from left to right with `checkedAdd`, starting at 0, and returns the first failure: `[MAX_SAFE_INTEGER, 1, -1]` is `overflow`. The sum of an empty list is 0. The operand check comes first, before the result check:

| Call | Result |
|---|---|
| `checkedAdd(2 ** 53, -1)` | `unsafe-operand` (the exact result 2 ** 53 - 1 is safe) |
| `checkedSubtract(2 ** 53, 1)` | `unsafe-operand` |
| `checkedSum([1, 2 ** 53, -1])` | `unsafe-operand` |
| `checkedAdd(Number.MAX_SAFE_INTEGER, 2)` | `overflow` |

## Dates and months

`LocalDate` and `LocalMonth` are validated strings with a four-digit year from 0001 to 9999. String order is calendar order. `nextMonth('9999-12')` and `previousMonth('0001-01')` throw a RangeError, because the result would leave the format.

| Input | `parseLocalDate` |
|---|---|
| `2027-05-21`, `2028-02-29`, `2000-02-29`, `2032-02-29`, `2027-12-31`, `0001-01-01`, `9999-12-31` | accept |
| `2027-02-29`, `1900-02-29`, `2100-02-29`, `2027-04-31`, `2027-13-01`, `2027-00-10`, `2027-05-00` | `invalid-date` |
| `2027-5-21`, `27-05-21`, `2027/05/21`, `2027-05-21T00:00`, ` 2027-05-21`, `0000-01-01`, `10000-01-01` | `malformed` |

| Case | Expected |
|---|---|
| `parseLocalMonth`: `2027-05` | accept; `2027-00`, `2027-13`, `2027-5`, `2027-05-01` rejected |
| `monthOf('2027-05-21')` | `2027-05` |
| `previousMonth('2027-01')`, `nextMonth('2026-12')` | `2026-12`, `2027-01` |
| `nextMonth('9999-12')`, `previousMonth('0001-01')` | RangeError |
| `isFutureDate('2027-05-22', '2027-05-21')`; `'2027-05-21'` | true; false |

`checkEntryDate(date, { today, savedDate? })`: when `savedDate` is absent (create) or differs from `date`, a `date` after `today` returns `future`; when `date` equals `savedDate`, no future check runs.

| date | today | savedDate | Result |
|---|---|---|---|
| 2027-05-22 | 2027-05-21 | none | `future` |
| 2027-05-21 | 2027-05-21 | none | ok |
| 2027-05-22 | 2027-05-21 | 2027-05-22 | ok (date unchanged) |
| 2027-05-23 | 2027-05-21 | 2027-05-22 | `future` |
| 2027-05-22 | 2027-05-21 | 2027-05-23 | `future` (still in the future) |
| 2027-05-20 | 2027-05-21 | 2027-05-10 | ok |

## Entry rules

`checkEntryKind(text)` accepts `expense` and `income` only. `CATEGORY_CODES` is exactly `['food', 'shopping', 'transport', 'household', 'entertainment', 'other', 'income']` and `INCOME_CATEGORY` is `income`. `checkCategoryForKind(kind, code)` takes the code as text: an unknown code (`travel`, an empty string, `Food`) returns `unknown-category` for both kinds; income needs `income`, expense must not use it (`category-kind-mismatch`). `checkDescription(text)` counts `[...text.normalize('NFC')].length`, returns `too-long` above 100 and never changes the text; outer spaces are counted.

| Description | Count | Result |
|---|---|---|
| 100 × `a` / 101 × `a` | 100 / 101 | ok / `too-long` |
| 100 × `ệ` in NFD (`e` + U+0302 + U+0323) | 100 | ok |
| 100 × `😀` / 101 × `😀` | 100 / 101 | ok / `too-long` |
| ` ` + 99 × `a` + ` ` | 101 | `too-long`, text unchanged |

## Clock

`localToday(now = new Date(), timeZone?)` returns the calendar date of `now` in `timeZone`:
- With a zone, it reads year, month and day from `new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now)`. This is in `platform`, so the rules still use no `Intl`.
- Without a zone (no calendar zone from the device), it uses the same formatter with the default zone of `Intl`, which the probe showed is live too.
- Only when `Intl` throws (an unknown zone) or its parts do not form a valid `YYYY-MM-DD` date does it fall back to the local getters `getFullYear()`, `getMonth()` and `getDate()`, which the probe showed keep the old zone until restart (review item 1).
- It never reads a UTC date.

`useLocalToday()`:
- starts from `localToday(new Date(), deviceTimeZone())` and refreshes once when its effect starts, so a midnight between the first render and the effect is not lost;
- refreshes on AppState `active`;
- keeps one self-renewing timeout to the next whole minute, `60000 - (Date.now() % 60000)`, and schedules the next timeout before it reads the date, so one failed reading cannot stop the timer (review item 1). Every current IANA zone has a whole-minute offset, so that tick is also local midnight; a clock moved forward or back, and a zone change, show at the next tick, within 60 s;
- publishes a new value only when the date differs, and on unmount removes the AppState subscription and the timeout.

There is no `useCalendars` listener (its Android event comes only from `onConfigurationChanged`, and a zone change is not a configuration change) and no separate midnight timer.

**The device probe of 2026-12-30 confirmed this design (row A below).** Hermes caches the zone offset of `Date` until the host calls `resetTimezoneCache` (`node_modules/react-native/ReactCommon/jsi/jsi/hermes-interfaces.h:74`), and on Pixel_API_36 `Date` kept the old zone after a live zone change, also after a trip to the background. `getCalendars()`, `Intl` with that `timeZone` and the default zone of `Intl` all showed the new zone in the same process.

## Device probe (Pixel_API_36, one session)

Goal: find which zone sources are live in a running Hermes process after a zone change. The probe uses the debug APK already built from `main` and a scratch copy of this worktree for Metro; the scratch change is never committed.

1. Check that no Gradle build runs (`pgrep -fl GradleWrapperMain` prints nothing). Copy the worktree to a temporary directory, without `.git` and `android/`; reuse `node_modules` by a symlink.
2. In the scratch copy, add to `src/app/App.tsx` an effect that logs one line every 5 s and once on each AppState change:
   `console.log('TBPROBE ' + JSON.stringify({ t: Date.now(), app: AppState.currentState, off: new Date().getTimezoneOffset(), local: [d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes()].join('-'), cal: getCalendars()[0]?.timeZone ?? null, intlDefault: Intl.DateTimeFormat().resolvedOptions().timeZone, intlCal: <date and time of d formatted with timeZone cal, en-US-u-ca-gregory-nu-latn, h23>, nfc: 'e\u0302\u0323'.normalize('NFC') === '\u1ec7', nfcLen: [...'Tie\u0302\u0301ng Vie\u0323\u0302t'.normalize('NFC')].length, hermes: typeof HermesInternal }))`, with `d = new Date()`.
3. Record the emulator's zone (`adb shell getprop persist.sys.timezone`), automatic zone (`adb shell settings get global auto_time_zone`) and language (`adb shell settings get system system_locales`, `adb shell getprop persist.sys.locale`).
4. Boot Pixel_API_36. Install the APK if it is missing. Start Metro from the scratch copy; `adb reverse tcp:8081 tcp:8081`; launch the app; record `adb shell pidof com.kobiqx.tallybook`.
5. Set automatic zone off and the zone to Asia/Ho_Chi_Minh. Read three `TBPROBE` lines from `adb logcat -s ReactNativeJS:V`.
6. With the app in the foreground, change the zone to one whose local date differs at that moment, without opening Settings: `adb shell cmd alarm set-timezone <zone>`. Read three lines. Check the pid.
7. Press Home, wait 10 s, return with Recents. Read three lines. Check the pid.
8. Restore the zone, automatic zone and language from step 3. Stop Metro and the emulator by their PIDs and check that both are gone.

A live source shows the new zone's offset, date and time after steps 6 and 7; `nfc` true, `nfcLen` 10 and `hermes` `object` hold throughout.

### Probe result, 2026-12-30 (Pixel_API_36, Android 16, debug APK from main, pid 3876 throughout)

Zone Asia/Ho_Chi_Minh, then America/Los_Angeles at 05:41:08Z with the app in the foreground (the local date 2026-12-30 becomes 2026-12-29), then Home at 05:41:36Z and back at 05:41:47Z.

| Field | Before | After the foreground change | After background and back |
|---|---|---|---|
| `off` | -420 | -420 (stale) | -420 (stale) |
| `local` | 2026-12-30-12-41 | 2026-12-30-12-41 (stale) | 2026-12-30-12-41 (stale) |
| `cal` | Asia/Ho_Chi_Minh | America/Los_Angeles | America/Los_Angeles |
| `intlDefault` | Asia/Ho_Chi_Minh | America/Los_Angeles | America/Los_Angeles |
| `intlCal` | 12/30/2026, 12:41 | 12/29/2026, 21:41 | 12/29/2026, 21:41 |
| `nfc`, `nfcLen`, `hermes` | true, 10, object | same | same |

This is row A. The raw lines are in `tasks.md` Notes. Not covered: API 24, a physical phone and the automatic zone path.

### What each probe result changes

| Result after steps 6 and 7 | Design | Spec delta (`android-app`) | C28 |
|---|---|---|---|
| A. `cal` and `intlCal` are live; `off` and `local` stale | As written | As written | As written |
| B. All four are live | As written (the fallback is also right) | As written | As written |
| C. `off`, `local` or `intlDefault` is live, `cal` or `intlCal` stale | `localToday` uses the live source; one line in Clock changes | As written | As written |
| D. No source is live until restart | `localToday` keeps the zone path; the zone change takes effect at the next cold start | Remove "when the time zone changes" from the requirement and the zone half of the refresh scenario; add the known limit | Remove step 2; keep steps 1 and 3 |
| `nfc` false or `nfcLen` not 10 | No change here (the rules are proved in Node) | No change | No change; report to record-entry, which owns the device check of NFC |

## Proved in Node only; still needs Android

- Hermes NFC normalization: the probe read `true` and 10 on API 36; record-entry owns its device criterion, and API 24 is not checked.
- The clock refresh on the device: criterion C28.
- `Intl.DateTimeFormat` with a `timeZone` on Hermes: right on API 36 in the probe; API 24 at the milestone check.
- Amount formatting uses no `Intl`; the grouped digits on screen arrive with the first screen that shows a non-zero amount.
- The 1,234,567 storage round trip belongs to entry-storage (`DATA_MODEL.md:24`).
