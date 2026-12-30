# Codebase Analysis: money-date-rules

Generated: 2026-12-30
Scope: pure, tested rules for VND amounts, local dates and months, and entry fields in `src/shared/rules`; the shared types moved out of `src/app`; a clock that keeps local today and the shown month current; date tests in three time zones; the coordinator's defaults recorded in the docs.

## Code Facts

### Product rules in the docs
- [Direct] VND only; each entry is capped at 9,999,999,999 VND; the bound for limit, plan and payment fields "remains open"; accept positive whole đồng; validate the complete locale grouping grammar before stripping separators; reject signs, fractions, exponent notation and malformed paste; compare normalized digit length and lexical value to the ceiling before numeric conversion — `DATA_MODEL.md:22`
- [Direct] Integer minor units, `Number.isSafeInteger` for inputs and results, checked addition and subtraction, reject overflow; AC-02 compares the stored 1234567 and the formatted digits in both locales; test maximum, maximum plus one and aggregate overflow — `DATA_MODEL.md:23-24`
- [Direct] Store valid Gregorian YYYY-MM-DD dates and YYYY-MM months, never reinterpret them as UTC instants, use device-local today, reject future-dated entries, refresh on resume, midnight or zone change — `DATA_MODEL.md:25`
- [Direct] The entry row has kind (expense or income), amount, currency, categoryCode, localDate and an optional description — `DATA_MODEL.md:11`
- [Direct] AC-02 pastes zero, negative, fractional VND, malformed grouping and an amount above the bound; blocks save without silent truncation; accepts the positive maximum; rejects checked-aggregate overflow, invalid dates and future actuals — `docs/spec.md:10`
- [Direct] AC-03: a time zone change preserves an entry's recorded calendar date — `docs/spec.md:11`
- [Direct] AC-15 localizes dates and amounts in both languages — `docs/spec.md:35`
- [Direct] The limit, plan and payment bound and the device matrix are listed as open — `TECHSTACK.md:13`, `docs/context.md:27`, `docs/delivery.md:7`
- [Direct] QA calendar checks use Asia/Ho_Chi_Minh and the local date 2027-05-21 — `docs/delivery.md:28`
- [Direct] `shared/rules` is pure TypeScript with no device, UI or database imports; `platform` owns clock, time zone and lifecycle events — `ARCHITECTURE.md:9`, `ARCHITECTURE.md:11`
- [Direct] Changes under `docs/context.md`, `docs/delivery.md`, `docs/spec.md`, `docs/prd.md`, `prototype/` and `.dev/config.yaml` are owner-review — `.orpus/config.toml:24`

### Approved prototype
- [Direct] Seven categories in this order: Ăn uống, Mua sắm, Di chuyển, Sinh hoạt, Giải trí, Khác, Thu nhập, with icon keys meal, bag, car, house, music, other, income — `prototype/lam-dem.html:112`
- [Direct] Spending excludes category index 6 (Thu nhập), and the category breakdown lists only the first six — `prototype/lam-dem.html:138`
- [Direct] The Add form hides the category select when the kind is income — searched: grep `catselect` in `prototype/lam-dem.html` (the toggle sets `.catselect` hidden for kind 1)
- [Direct] The prototype formats amounts with `toLocaleString('vi-VN')` and appends ` ₫` — `prototype/lam-dem.html:114`, `prototype/lam-dem.html:131`
- [Direct] The prototype's note field has `maxlength="38"`; the brief sets 100 characters, logged as a coordinator default (lead decision 5) — searched: grep `maxlength` in `prototype/lam-dem.html`; brief item 1

### Current code
- [Direct] `LocalMonth` is an object `{ year, month }` declared in `src/app/i18n/formatMonth.ts:3-6`
- [Direct] `Language` and `LANGUAGES` are declared in `src/app/i18n/language.ts:1-3`; `DeviceLanguageCode` at `src/app/i18n/language.ts:7`
- [Direct] `Strings` is declared in `src/app/i18n/strings.ts:3-7` next to the two tables
- [Direct] Importers of these types: `src/platform/clock.ts:1` (LocalMonth), `src/platform/locale.ts:3` (DeviceLanguageCode), `src/features/ledger/LedgerScreen.tsx:3` (Strings), `src/features/ledger/LedgerScreen.test.tsx:3-4` (Language, strings), `src/app/i18n/strings.ts:1`, `src/app/i18n/formatMonth.ts:1`, `src/app/i18n/strings.test.ts:1` — searched: grep `i18n/` in `src/`
- [Direct] `platform` and `features` import from `app` today, the reverse of the layering — `src/platform/clock.ts:1`, `src/platform/locale.ts:3`, `src/features/ledger/LedgerScreen.tsx:3`
- [Direct] `currentLocalMonth(now = new Date())` reads local getters once per render; nothing refreshes it — `src/platform/clock.ts:3-5`, `src/app/App.tsx:14`
- [Direct] `formatMonth` uses tables, no `Intl`, and throws RangeError for a month outside 1..12 — `src/app/i18n/formatMonth.ts:8-31`
- [Direct] The Ledger shows the unit after the digits in both languages: `0<Text> ₫</Text>` — `src/features/ledger/LedgerScreen.tsx:48-50`
- [Direct] No money, date or entry rule exists yet — searched: grep `parseAmount|isSafeInteger|LocalDate|categoryCode` in `src/`
- [Direct] `npm test -- --ci` passes `--ci` to Jest only and `posttest` still runs; `npm test --ignore-scripts` skips `posttest` — ran by the oracle, critique S6
- [Direct] Jest config is only `{"preset": "jest-expo"}`; `npm test` is `jest`; CI runs `npm test -- --ci` — `package.json:13-17`, `.github/workflows/ci.yml:30`
- [Direct] Node `Intl` gives "1.234.567" for vi-VN and "1,234,567" for en-US; the en-US VND currency format is "₫1,234,567" — ran: `node -e` with `Intl.NumberFormat`

### Clock and time zone on Android
- [Direct] expo-localization 57.0.2 `useCalendars()` re-reads calendars on the native `onCalendarSettingsChanged` event — `node_modules/expo-localization/src/Localization.ts:101-110`
- [Direct] On Android that event is sent from a `Notifier` observer together with the locale event — `node_modules/expo-localization/android/src/main/java/expo/modules/localization/LocalizationModule.kt:42-46`
- [Direct] On Android the only source of that event is `onConfigurationChanged`; no `TIMEZONE_CHANGED` receiver exists, and a zone change is not a configuration change — `node_modules/expo-localization/android/src/main/java/expo/modules/localization/LocalizationPackage.kt:19-30`; searched: grep `TIMEZONE_CHANGED` in `node_modules/expo-localization` (no hit)
- [Direct] Hermes keeps a cached zone offset for `Date` that the host must reset with `resetTimezoneCache` — `node_modules/react-native/ReactCommon/jsi/jsi/hermes-interfaces.h:74`; searched by the oracle in `react-native`, `expo`, `expo-modules-core` and `expo-modules-jsi`: only that header names it
- [Direct] On Pixel_API_36 after a live zone change, `Date` kept the old offset and local time, also after background and back, while `getCalendars()[0].timeZone`, `Intl` with that zone and the default zone of `Intl` showed the new zone in the same process; Hermes NFC gave the composed form — ran: device probe, 2026-12-30 (`tasks.md` Notes)
- [Direct] With `TZ=Asia/Ho_Chi_Minh`, Node 24.24.0 reports the zone name `Asia/Saigon`; the `Date` offsets are right in all three zones (January -420, 480, -840 minutes) — ran by the oracle, `.team` critique M3
- [Direct] Jest reads `--testPathIgnorePatterns` as a list, so file names after it become ignore patterns; files must come first — ran by the oracle, critique M4

### Tests
- [Direct] Existing tests: `src/app/App.test.tsx`, `src/app/appConfig.test.ts`, `src/app/i18n/{formatMonth,language,strings}.test.ts`, `src/features/ledger/LedgerScreen.test.tsx`, `src/platform/clock.test.ts` — ran: `git ls-files`
- [Direct] No template criteria directory exists, so no template criteria apply — ran: `ls .orpus/templates/`

## Execution Flow
1. **Entry**: `index.ts` registers `App`.
2. **Step**: `src/app/App.tsx:App`: resolves the language from `useDeviceLanguageCodes()` and computes `formatMonth(currentLocalMonth(), language)` on each render.
3. **Step**: `src/platform/clock.ts:currentLocalMonth`: local `getFullYear()` and `getMonth()`; no subscription, so the month changes only when something else re-renders App.
4. **Step**: `src/features/ledger/LedgerScreen.tsx`: renders the month label, Spent and 0 ₫.
5. **After this change**: App reads `useLocalToday()` from `src/platform`, derives the month with `monthOf`, formats it with `formatMonth` from `src/shared/rules`. Storage and forms (later changes) call the amount, date and entry rules.

## Affected Files
| File | Why |
|------|-----|
| `src/shared/rules/*` (new) | Amount, checked arithmetic, formatting, local date and month, entry, language rules |
| `src/shared/i18n/strings.ts` (moved) | Strings type and tables out of `src/app` |
| `src/app/i18n/*`, `src/app/App.tsx` | Imports move; App uses the refreshing clock |
| `src/platform/clock.ts`, `src/platform/useLocalToday.ts` (new), `src/platform/locale.ts` | Local today in the device zone, a minute timer and a foreground refresh; `DeviceLanguageCode` and `deviceTimeZone()` live in locale |
| `src/features/ledger/*` | Import updates only |
| `src/app/App.test.tsx` | Clock mock update |
| `package.json`, `scripts/jest-time-zones.cjs` (new) | Zone runs after `npm test`; ignore zone files in the default run |
| `docs/context.md`, `docs/delivery.md` (owner-review), `DATA_MODEL.md`, `TECHSTACK.md`, `docs/setup.md`, `.dev/project.md` | Coordinator defaults, alignment, zone runs, project state |

## Conventions to Follow
- Tests sit next to their code as `*.test.ts(x)`; tests first — `.dev/project.md` Testing
- Display formatting from tables without `Intl` — `src/app/i18n/formatMonth.ts:8-31`
- Pure functions take time as a parameter; the adapter defaults it — `src/platform/clock.ts:3`
- Exact test names are quoted in tasks and criteria — `.dev/archive/2026-12-30-bootstrap-android-app/tasks.md:43`

## Tests Covering the Flow
- `src/app/App.test.tsx`: language, month from a mocked clock, no database and no control
- `src/app/i18n/formatMonth.test.ts`: December, May, January, invalid month
- `src/platform/clock.test.ts`: local month at both ends of a month
