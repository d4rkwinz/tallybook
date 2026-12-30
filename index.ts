import { registerRootComponent } from 'expo';

import App from './src/app/App';

// The device storage suite runs only in a development build whose Metro was
// started with EXPO_PUBLIC_STORAGE_SUITE=1. It is required inside the
// condition, so nothing is hoisted and a release bundle never contains it.
if (__DEV__ && process.env.EXPO_PUBLIC_STORAGE_SUITE === '1') {
  const { DeviceStorageSuite } = require('./src/data/testing/deviceSuiteEntry');
  registerRootComponent(DeviceStorageSuite);
} else {
  registerRootComponent(App);
}
