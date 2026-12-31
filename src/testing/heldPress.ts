import { act } from '@testing-library/react-native';

type Host = { props: Record<string, unknown> };

/**
 * Drives the responder handlers that Pressable puts on its host view, as a
 * finger does: down (grant) now, up (release) later. Between the two the test
 * may re-render, for example to lock the control while the finger is down.
 * React Native checks `disabled` when a touch starts, not on release.
 */
export async function holdPress(find: () => Host): Promise<() => Promise<void>> {
  const target = { measure: () => undefined };
  const event = () => ({
    persist: () => undefined,
    currentTarget: target,
    nativeEvent: { pageX: 10, pageY: 10, locationX: 10, locationY: 10, timestamp: 0, touches: [], changedTouches: [] },
  });
  const call = (name: string) => {
    const handler = find().props[name];
    if (typeof handler !== 'function') throw new Error(`no ${name} on the host view`);
    handler(event());
  };
  await act(async () => {
    if (find().props.onStartShouldSetResponder instanceof Function) {
      const start = find().props.onStartShouldSetResponder as () => boolean;
      if (!start()) throw new Error('the control refused the touch at its start');
    }
    call('onResponderGrant');
  });
  return async () => {
    await act(async () => call('onResponderRelease'));
  };
}
