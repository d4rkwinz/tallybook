# Delta for Lam Dem UI

The field button for the form's date and the calendar dialog. It uses `MonthStepper` of ledger-month-navigation, with the prototype's round look that 3a gives it. Copy in quotes is draft copy listed in the proposal. The app's own calendar, with every past day and no future day, is an owner decision of 2026-12-31 (passed on by the coordinating agent), and so are, from the answer "Đồng ý tất cả" on the step 3 list (L4), the title "Chọn ngày", weeks from Monday, future days dimmed, one tap that chooses and closes, and "Hủy". Decided by the coordinating agent on 2026-12-31, inside what the owner approved and not an owner answer: the calendar's own ‹ › that stop at the current month, its opening on the month of the chosen day and Android back closing it without a change (C1), and the scroll at very large text with narrower cells on a very narrow screen (C5). Building it in the kit, its layout, the weekday row and the cell names, and the English drafts are lead defaults.

## ADDED Requirements

### Requirement: Field button
The kit SHALL provide `FieldButton`, a field that shows one text, uses that text as its accessible name, and calls its handler when pressed. It SHALL have the role `button`, the inset look of `LabelledInput`, a touch target of at least 48 dp and the focus outline when focused. A `disabled` state SHALL ignore presses and report `disabled: true`. An error message SHALL sit in a polite live region that stays mounted. The component SHALL forward a `ref` to its pressable node, so the form can send an accessibility focus event to it. It SHALL import nothing from `src/features`, `src/app`, `src/data` or `src/platform`.

#### Scenario: One text, one name
- WHEN the field renders with the text "Ngày: Hôm nay, 21 tháng 5" and is pressed
- THEN one text node holds that text, the role is `button`, the accessible name is that text, and the handler ran once

#### Scenario: Disabled
- WHEN the field is disabled and pressed
- THEN the handler does not run and the field reports `disabled: true`

#### Scenario: Error kept in a live region
- WHEN the field renders without an error and then with "Ngày này chưa tới. Hãy chọn ngày khác."
- THEN the same polite live region node is mounted in both renders and holds the message in the second

#### Scenario: Ref to the node
- WHEN a ref is passed to the field
- THEN the ref points to the node that has the role `button`

### Requirement: Calendar dialog
The kit SHALL provide `CalendarDialog`, a React Native `Modal` whose `onRequestClose` closes it without a choice. Its content SHALL sit in a `ScrollView`: the title "Chọn ngày" / "Choose a date"; a `MonthStepper` around the month title (`formatMonth`, a polite live region); a row of weekday names from Monday ("T2 T3 T4 T5 T6 T7 CN" / "Mon Tue Wed Thu Fri Sat Sun", hidden from accessibility); a grid of the days of the shown month, placed by `calendarMonth`; and "Hủy" / "Cancel". Each day SHALL be a cell with the role `button`, 48 dp high and one seventh of the grid wide. The grid SHALL use at most 12 dp of side space, so a cell is at least 48 dp wide on screens of 360 dp and more, and narrower below that. Each cell SHALL be named by its full date ("Thứ Sáu, 30 tháng 4, 2027" / "Friday, April 30, 2027"), report `selected: true` on the given value, and report `disabled: true` after the given latest day; such a day SHALL also be dimmed with the kit's `disabledOpacity` (L4: future days dimmed), and an enabled day SHALL have no opacity below 1. The dialog SHALL open on the earlier of the value's month and the latest day's month. Next SHALL be disabled when the shown month is the latest day's month or after it. The dialog SHALL take `value`, `latest`, `language`, `onChoose(date)` and `onClose()`, and hold only the shown month as state. Neither it, `FieldButton` nor `MonthStepper` SHALL use `Date`.

#### Scenario: Days of a month
- WHEN the dialog shows May 2027 with the value 2027-05-19 and the latest day 2027-05-21 in Vietnamese
- THEN 1 May is in the sixth column (T7), the grid holds 31 day cells, 19 May reports `selected: true`, 22 May is named "Thứ Bảy, 22 tháng 5, 2027", reports `disabled: true` and has the opacity `disabledOpacity` while 19 and 21 May have none below 1, and next is disabled

#### Scenario: Value after the latest day
- WHEN the value is 2027-05-01 and the latest day is 2027-04-30
- THEN the dialog opens on April 2027, and next is disabled

#### Scenario: Choose and close
- WHEN 18 May is tapped, and in other runs "Hủy" is pressed or the request-close event fires
- THEN `onChoose` is called once with 2027-05-18 in the first run, and in the others `onClose` is called and `onChoose` is not

#### Scenario: Back to the value's month
- WHEN the dialog is opened on May 2027, moved to March 2027, closed with "Hủy" and opened again
- THEN it shows May 2027

#### Scenario: No Date in the kit
- WHEN the sources of `CalendarDialog`, `FieldButton` and `MonthStepper` are read
- THEN none of them matches `\bDate\b`
