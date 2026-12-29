# Technology choices

**Owner decision, 2026-12-29.** Use React Native for one cross-platform application. Deliver Android v1 first in Vietnamese and English. Bring iOS later. Follow the [approved architecture](ARCHITECTURE.md). No backend is required for the core loop.

## Recommended builder defaults

| Choice | Purpose and verification |
| --- | --- |
| Strict TypeScript | Model expense versus income, calendar dates and validated money separately. Run type checking and pure rule tests before device checks. |
| Expo [development builds](https://docs.expo.dev/develop/development-builds/introduction/) | Exercise the app's native configuration. Rebuild after native dependency or configuration changes. Verify offline behavior separately in a standalone Android candidate. |
| [expo-sqlite](https://docs.expo.dev/versions/latest/sdk/sqlite/) | Persist records on device. Bind parameters, enable foreign keys per connection and use the transaction handle inside withExclusiveTransactionAsync for related writes. Verify rollback on Android. |
| [expo-notifications](https://docs.expo.dev/versions/latest/sdk/notifications/) | Use local scheduling, permission queries, pending request enumeration and cancellation. No push registration or remote delivery service. Verify channel settings and actual delivery on Android. |

These choices are recommendations. No dependency versions or minimum OS are approved. At implementation start choose a supported stable Expo SDK compatible with the device matrix and use its matching React Native and React versions. Record Node, package manager, JDK, Android SDK and exact dependency versions. Install native packages with `npx expo install`, review alignment with `npx expo install --fix` and run `npx expo-doctor` per the [SDK upgrade guide](https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough/). Commit one lockfile and document reproducible setup and test commands once verified. Recheck the versioned API docs at that point.

Keep [platform-specific code](https://reactnative.dev/docs/platform-specific-code) in adapters. Before iOS delivery select compatible Apple tooling, configure permissions and storage exclusions, then repeat migration, localization, accessibility and reminder tests on iOS.
