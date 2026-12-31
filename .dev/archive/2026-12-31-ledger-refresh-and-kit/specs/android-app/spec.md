# Delta for Android App

The default date of a new entry will come from local today. `useLocalToday` reads today again on a return to the foreground, but no test moves the date back, and every App test mocks the hook. An old build on the emulator once showed January 2027 on 31 December 2026, and nobody could explain it; these tests pin the behaviour. The device steps that move the emulator clock belong to record-entry-form, which needs a device session anyway.

## ADDED Requirements

### Requirement: Today moves back on return to the foreground
`useLocalToday` SHALL publish the date that `readToday()` gives on each return to the foreground, also when it is earlier than the date it holds, as after a device date set back or a zone moved west. At least one App test SHALL run the real `useLocalToday`, `today.ts` and `clock.ts`, replacing only these: `expo-localization` (`getCalendars` as the zone source, `useLocales` as the language), the database opener of `src/data/ledgerDatabase`, the jest mock of `react-native-safe-area-context`, a fake system clock set with `jest.setSystemTime`, and a spy of `AppState.addEventListener` that fires the background and active events; it SHALL have a limit of 20 s, and no timer of a minute or more SHALL run between a clock change and the foreground return, so that the minute tick cannot give the answer.

#### Scenario: Date moved back while in the background
- WHEN the hook holds 2027-01-01 in Ho Chi Minh City, the app goes to the background, the clock is set to 2026-12-31 23:55, and the app returns to the foreground
- THEN the hook returns 2027-01-01 after the background event and 2026-12-31 after the foreground event, with no timer advanced in between

#### Scenario: Whole App over a month end
- WHEN the whole App on the real hook shows "Tháng 12, 2026" at 2026-12-31 23:50, the clock moves to 2027-01-01 00:10 and then back to 2026-12-31 23:55, each with a return to the foreground
- THEN the Ledger shows "Tháng 1, 2027" and then "Tháng 12, 2026" again, and never January after the move back
