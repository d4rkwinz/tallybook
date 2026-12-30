# Technology choices

**Owner decision, 2026-12-29.** Use React Native for one cross-platform application. Deliver Android v1 first in Vietnamese and English. Bring iOS later. Follow the [approved architecture](ARCHITECTURE.md). No backend is required for the core loop.

## Settled constraints

These follow the [decision log](docs/context.md).

- **Current default, not an owner approval:** Expo SDK 57 with minimum Android API 24. The owner has not objected. Revisit it if the provisional device matrix below, or the owner's phone once known, requires a change.
- **Settled by owner:** The Android application ID is com.kobiqx.tallybook.
- **Settled by owner:** Amounts are VND only, at most 9,999,999,999 VND per entry. Future-dated entries are rejected.
- **Settled by owner:** Data stays on the device with no backup. Losing the device loses the data.
- **Provisional default, not an owner decision:** Limit, plan and payment fields are capped at 9,999,999,999 VND. The device matrix is Pixel_API_36 for every PR and API 24 at each milestone until the owner's phone is known. Both are [recorded defaults](docs/context.md) that the owner can overrule.

## Recommended builder defaults

| Choice | Purpose and verification |
| --- | --- |
| Strict TypeScript | Model expense versus income, calendar dates and validated money separately. Run type checking and pure rule tests before device checks. |
| Expo [development builds](https://docs.expo.dev/develop/development-builds/introduction/) | Exercise the app's native configuration. Rebuild after native dependency or configuration changes. Verify offline behavior separately in a standalone Android candidate. |
| [expo-sqlite](https://docs.expo.dev/versions/latest/sdk/sqlite/) | Persist records on device. Bind parameters and enable foreign keys per connection. **Deviation, recorded in the [decision log](docs/context.md):** writes do not use withExclusiveTransactionAsync or withTransactionAsync. `src/data` keeps one connection, one queue for every read, write and close, and its own `BEGIN IMMEDIATE` runner. withTransactionAsync sends `ROLLBACK` after a failed second `BEGIN`, so a failed save rolls back another save on the same connection; withExclusiveTransactionAsync opens a second connection with no busy timeout, so overlapping saves fail with `database is locked`. The connection uses `synchronous = EXTRA` with journal mode DELETE. Rollback and process death are checked on Android by the device storage suite ([setup](docs/setup.md#storage-suite-on-android)). |
| [expo-notifications](https://docs.expo.dev/versions/latest/sdk/notifications/) | Use local scheduling, permission queries, pending request enumeration and cancellation. No push registration or remote delivery service. Verify channel settings and actual delivery on Android. |

These choices are recommendations. Start from the current default of Expo SDK 57 with minimum Android API 24 and use its matching React Native and React versions. Check it against the provisional device matrix in the [decision log](docs/context.md), and again once the owner's phone is known. No other dependency versions are approved. Record Node, package manager, JDK, Android SDK and exact dependency versions. Install native packages with `npx expo install`, review alignment with `npx expo install --fix` and run `npx expo-doctor` per the [SDK upgrade guide](https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough/). Commit one lockfile and document reproducible setup and test commands once verified. Recheck the versioned API docs at that point. The pinned toolchain, the exact dependency versions and the verified commands are in [setup, build and checks](docs/setup.md); they keep Expo SDK 57 with minimum Android API 24 as the current default, not an owner approval.

Keep [platform-specific code](https://reactnative.dev/docs/platform-specific-code) in adapters. Exclude the database from OS backup and device transfer on Android now, and on iOS later. Before iOS delivery select compatible Apple tooling, configure permissions and storage exclusions, then repeat migration, localization, accessibility and reminder tests on iOS.
