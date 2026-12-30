# Android App Specification

## Purpose

How the Android app identifies itself, which languages it ships, and what it shows on launch. The launcher name and the screen text follow the device language, with Vietnamese and English and an English fallback.

## Requirements

### Requirement: Android identity
The application ID SHALL come from the app config and SHALL be com.kobiqx.tallybook. The minimum SDK SHALL be the Expo SDK 57 default of 24, and the build check SHALL fail if it differs. The app config SHALL turn OS backup off (`android.allowBackup: false`).

#### Scenario: Debug APK carries the settled identity
- WHEN the debug APK is built from a clean checkout with the documented commands
- THEN `aapt2 dump badging` from build-tools 36.0.0 prints the line `package: name='com.kobiqx.tallybook'` (followed by its other fields) and exactly the line `minSdkVersion:'24'`

#### Scenario: Identity drift fails the check
- WHEN `scripts/verify-apk.sh` runs on the APK with an expected package, minimum SDK or Vietnamese label that differs from the APK
- THEN it exits non-zero and names the field that differs

#### Scenario: Backup off in the config
- WHEN `app.json` is read
- THEN `android.allowBackup` is `false`

### Requirement: Launcher name follows device language
The system SHALL show the launcher name Sổ Kỳ when the device language is Vietnamese and Tallybook when it is English. For any other device language it SHALL show Tallybook. The owner settled English as the fallback on 2026-12-30. For any device language list, the launcher name and the in-app text SHALL use the same language.

#### Scenario: Vietnamese launcher name
- WHEN the device language list is [vi-VN] and the launcher lists the app
- THEN the app label is "Sổ Kỳ"

#### Scenario: English launcher name
- WHEN the device language list is [en-US] and the launcher lists the app
- THEN the app label is "Tallybook"

#### Scenario: Labels present in the APK
- WHEN `aapt2 dump badging` from build-tools 36.0.0 runs on the debug APK
- THEN it prints `application-label:'Tallybook'` and `application-label-vi:'Sổ Kỳ'`, the second generated from `res/values-b+vi/strings.xml`

#### Scenario: Other device language
- WHEN the device language list is [fr-FR]
- THEN the launcher name is "Tallybook" and the visible text of the Ledger is English

#### Scenario: Launcher and screen agree on a mixed list
- WHEN the device language list is [fr-FR, vi-VN]
- THEN the launcher name and the visible text of the Ledger are in the same language

### Requirement: Supported app locales
The app config SHALL use the expo-localization config plugin with Android `supportedLocales` en and vi. The plugin limits the packaged resources to en and vi, declares a `localeConfig`, which lists Tallybook in Android's per-app language settings, and adds `locale` to the main activity's `configChanges`.

#### Scenario: Plugin configured
- WHEN `app.json` is read
- THEN its `plugins` include `expo-localization` with `supportedLocales.android` equal to ["en", "vi"]

#### Scenario: Generated native config
- WHEN `npm run android:prebuild` has run
- THEN `android/app/build.gradle` limits resources to en and vi, `AndroidManifest.xml` declares `android:localeConfig`, and the main activity's `configChanges` contains `locale`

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

### Requirement: Language resolution
The system SHALL choose the display language from the device's ordered language list. It SHALL use the first entry whose language code is `vi` or `en`. When no entry matches or the list is empty, it SHALL use English. It SHALL follow a language change made while the app runs. Because the plugin adds `locale` to `configChanges`, the activity is not recreated: `useLocales()` rerenders the same screen.

#### Scenario: Vietnamese device
- WHEN the device languages are [vi-VN]
- THEN the resolved language is Vietnamese

#### Scenario: English device
- WHEN the device languages are [en-US]
- THEN the resolved language is English

#### Scenario: Unsupported first language with a supported second one
- WHEN the device languages are [fr-FR, vi-VN]
- THEN the resolved language is Vietnamese. Task 4.1 first confirms on the AVD that Android also picks Vietnamese for the launcher name with this list. If Android picks another language, task 4.1 changes the resolver, its test and this scenario to match Android

#### Scenario: No supported language or missing language code
- WHEN the device languages are [fr-FR], or an entry has no language code, or the list is empty
- THEN the resolved language is English

#### Scenario: Language changes while running
- WHEN the device language list changes from [en-US] to [vi-VN] while the app is open
- THEN the Ledger shows Vietnamese text when the user returns to it, without the app being restarted or reopened from the launcher

### Requirement: Complete translations
The system SHALL hold one string table per language with the same keys, and no value SHALL be empty. A missing key SHALL fail the type check.

#### Scenario: Key parity
- WHEN the Vietnamese and English tables are compared
- THEN they have the same key set and every value is a non-empty string

#### Scenario: Missing key
- WHEN a key is removed from one table
- THEN `npm run typecheck` fails

### Requirement: No backup or transfer of app data
The system SHALL exclude all app data from cloud backup and device-to-device transfer, on Android 12 and later and on Android 11 and older. The app config SHALL apply a local config plugin that sets `android:allowBackup="false"`, `android:dataExtractionRules="@xml/data_extraction_rules"` and `android:fullBackupContent="@xml/full_backup_content"` on `<application>`, and writes both files under `android/app/src/main/res/xml/` in the generated source tree. The data extraction rules file SHALL hold a `<cloud-backup>` and a `<device-transfer>` section, and each section SHALL exclude every domain (root, file, database, sharedpref, external, device_root, device_file, device_database, device_sharedpref) with path `.` and include nothing. The full backup content file SHALL exclude the same domains and include nothing. Both APKs SHALL carry these attributes and resources. This SHALL hold before the first database lands. Cross-platform transfer stays off without its own section, because `allowBackup` is false and the app declares no iOS identity; an explicit section is added when iOS delivery starts.

#### Scenario: Rules exclude every domain in both sections
- WHEN the plugin's data extraction rules XML is generated
- THEN it has exactly the sections `cloud-backup` and `device-transfer`, each with one `<exclude path=".">` per domain for all nine domains and no `<include>`

#### Scenario: Older Android rule
- WHEN the plugin's full backup content XML is generated
- THEN it is a `<full-backup-content>` with one `<exclude path=".">` per domain for all nine domains and no `<include>`

#### Scenario: Manifest attributes
- WHEN the plugin is applied to a manifest whose `<application>` has `android:allowBackup="true"`
- THEN `<application>` has `android:allowBackup="false"`, `android:dataExtractionRules="@xml/data_extraction_rules"` and `android:fullBackupContent="@xml/full_backup_content"`

#### Scenario: Built APKs carry the rules
- WHEN `aapt2 dump xmltree` reads the compiled manifest of the debug APK and of the release-variant APK, and the rule files are found through `aapt2 dump resources`
- THEN both manifests show `android:allowBackup(0x01010280)=false`, both rule attributes resolve to the resources `xml/data_extraction_rules` and `xml/full_backup_content` (the file path may be shortened in the release APK), and the files those resources point to hold the sections and exclusions above

#### Scenario: Check fails when a rule is missing
- WHEN `scripts/verify-apk.sh` runs on aapt2 output whose manifest lacks `android:dataExtractionRules` or `android:fullBackupContent`, or whose rules file lacks a section or a domain exclusion
- THEN it prints a `mismatch` line naming the APK and the missing attribute, section or domain, and exits 1

#### Scenario: Plugin applied in app.json
- WHEN `app.json` is read
- THEN its `plugins` list contains the local backup plugin and `android.allowBackup` stays `false`
