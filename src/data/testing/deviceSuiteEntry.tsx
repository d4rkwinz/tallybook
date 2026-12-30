import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { newOperationId } from '../../platform/operationId';
import { sha256Hex } from '../../platform/sha256';
import { openExpoDriver } from '../sqlite/expoDriver';
import { runDeviceSuite } from './deviceSuite';

// The dev-only root component of the device storage suite. index.ts requires
// it only when __DEV__ is true and EXPO_PUBLIC_STORAGE_SUITE is '1', so a
// release bundle never contains it. Lines go to logcat (tag ReactNativeJS),
// where scripts/device-storage-suite.sh follows them.

export function DeviceStorageSuite() {
  const [status, setStatus] = useState('Storage suite running');

  useEffect(() => {
    runDeviceSuite({
      env: { openDriver: openExpoDriver, hash: sha256Hex, newId: newOperationId },
      log: (line) => {
        console.log(line);
        setStatus(line);
      },
      pause: () => new Promise<never>(() => undefined),
    }).catch((error: unknown) => {
      const line = `tallybook-storage-suite fail suite: ${error instanceof Error ? error.message : String(error)}`;
      console.log(line);
      setStatus(line);
    });
  }, []);

  return (
    <View style={styles.screen}>
      <Text>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
});
