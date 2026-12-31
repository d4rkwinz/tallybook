/**
 * @jest-environment node
 */

// Run only by the limit-holds and limit-needed criteria of test-time-limit,
// in a Jest process started by hand with --testMatch; npm test never matches
// this file. Neither test sets a limit of its own, so both run under the
// testTimeout of the Jest configuration in package.json.

it('waits 6 s of real time and passes', async () => {
  await new Promise((resolve) => setTimeout(resolve, 6000));
  expect(true).toBe(true);
});

it('never ends and fails at the configured limit', async () => {
  await new Promise(() => {});
});
