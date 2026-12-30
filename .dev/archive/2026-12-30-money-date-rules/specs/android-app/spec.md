# Delta for Android App

## MODIFIED Requirements

### Requirement: Empty Ledger on launch
The system SHALL open on the Ledger screen in its empty state. It SHALL show the app mark and the month of the device's local today, the Spent label with a zero amount in ₫, and the empty-history message. It SHALL use the Lam Đêm roles: a white canvas, #162235 main text and a #10213D summary with white amounts and #D2DEEF labels. Local today SHALL be the calendar date in the device time zone, never a UTC date. The platform clock SHALL read it again when the app returns to the foreground and at least once a minute while the app is open, so that local midnight, a clock change and a time zone change show within 60 s (`DATA_MODEL.md` Money and time, lead decision 4).

#### Scenario: Vietnamese empty Ledger
- WHEN the app opens on a device in Vietnamese in December 2026
- THEN the screen shows "Tháng 12, 2026", "Đã chi", "0 ₫" and "Không có giao dịch." and no English text

#### Scenario: English empty Ledger
- WHEN the app opens on a device in English in December 2026
- THEN the screen shows the English month label, "Spent", "0 ₫" and the English empty-history message (the drafts "December 2026" and "No transactions." until the copy is approved), and no Vietnamese text

#### Scenario: Month follows the local clock
- WHEN the clock adapter reports a local date of 2027-05-21
- THEN the month label reads "Tháng 5, 2027" in Vietnamese and "May 2027" in English

#### Scenario: Month changes when local today moves on
- WHEN the Ledger shows December 2026 and local today becomes 2027-01-01
- THEN the month label reads "Tháng 1, 2027" in Vietnamese and "January 2027" in English without a restart

#### Scenario: Refresh on foreground
- WHEN the app returns to the foreground after the local date changed
- THEN the clock publishes the new date at once

#### Scenario: Midnight while open
- WHEN the app is open from 23:59:30 local time
- THEN the old date holds at 23:59:59 and the new date is published by 00:00:01

#### Scenario: Clock or zone change while open
- WHEN the clock moves forward, the clock is set back a day, or the device time zone changes so that the local date differs, while the app is open and no event arrives
- THEN the clock publishes the new date within 60 s

#### Scenario: Local date, not UTC
- WHEN the device clock is 00:30 local time in Asia/Ho_Chi_Minh or Pacific/Kiritimati, or 23:30 local time in America/Los_Angeles
- THEN local today is the local calendar date, which differs from the UTC date at that instant

#### Scenario: No storage or entry actions
- WHEN the empty Ledger is shown
- THEN no database is opened and no control on the screen adds, edits or navigates. The add action is deferred to M1
