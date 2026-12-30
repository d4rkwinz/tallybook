# Delta for Android App

## ADDED Requirements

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
