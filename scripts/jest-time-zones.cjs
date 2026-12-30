#!/usr/bin/env node
'use strict';

const { spawnSync } = require('node:child_process');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');

const ZONES = ['Asia/Ho_Chi_Minh', 'America/Los_Angeles', 'Pacific/Kiritimati'];
const ZONE_TEST_FILE = 'src/platform/clock.zones.test.ts';
const EXPECTED_TESTS = 4;

const root = resolve(__dirname, '..');
const jestBin = require.resolve('jest/bin/jest', { paths: [root] });

function runZone(zone, outputFile) {
  const child = spawnSync(
    process.execPath,
    [jestBin, ZONE_TEST_FILE, '--ci', '--json', '--outputFile', outputFile, '--testPathIgnorePatterns', '/node_modules/'],
    { cwd: root, stdio: 'inherit', env: { ...process.env, TZ: zone, EXPECTED_TZ: zone } },
  );
  if (child.error) {
    console.error(`zone run ${zone} could not start: ${child.error.message}`);
    return 1;
  }
  if (child.status !== 0) {
    console.error(`zone run ${zone} failed with exit code ${child.status ?? child.signal}`);
    return child.status || 1;
  }
  let report;
  try {
    report = JSON.parse(readFileSync(outputFile, 'utf8'));
  } catch (error) {
    console.error(`zone run ${zone} wrote no readable Jest report: ${error.message}`);
    return 1;
  }
  if (report.numPassedTests !== EXPECTED_TESTS || report.numTotalTests !== EXPECTED_TESTS) {
    console.error(
      `zone run ${zone} passed ${report.numPassedTests} of ${report.numTotalTests} tests, expected ${EXPECTED_TESTS} of ${EXPECTED_TESTS}: a zone test was skipped, removed or added`,
    );
    return 1;
  }
  return 0;
}

function main() {
  const directory = mkdtempSync(join(tmpdir(), 'tallybook-zones-'));
  try {
    for (const zone of ZONES) {
      const code = runZone(zone, join(directory, `${zone.replace('/', '-')}.json`));
      if (code !== 0) {
        return code;
      }
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
  console.log(`zone runs passed: ${ZONES.join(', ')}`);
  return 0;
}

process.exitCode = main();
